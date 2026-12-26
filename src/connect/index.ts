import {createSignal, type Accessor, type Setter} from "solid-js";
import z from "zod";

import {
    ObjectType,
    objectRepresentationsEqual,
    type EverythingObject,
} from "@/model";
import {Atom} from "@/model/atoms";
import {assertNever} from "@/util";

import {
    httpStatusFailure,
    isRequestFailure,
    malformedResponse,
    networkFailure,
    parseJsonLine,
    parseJsonResponse,
    readResponseBytes,
    readResponseText,
    requestResponse,
    RequestFailure,
} from "./errors";
import {
    knowledgeValidationResultFromJson,
    type KnowledgeValidationResult,
} from "./validation";
import {
    decimalIntegerStringSchema,
    jsonBlobIdSchema,
    jsonBlobUploadResponseSchema,
    jsonEvaluateResponseSchema,
    jsonIteratorPageSchema,
    jsonObjectToObject,
    jsonObjectsSchema,
    jsonValidationEventSchema,
    jsonValidationResponseSchema,
    objectToJsonObject,
    type JsonAddBaseKnowledgeRequest,
    type JsonBlobId,
    type JsonChangeStatementsRequest,
} from "./wire";

export {
    KnowledgeIssue,
    KnowledgeValidationResult,
    ObjectIssue,
    PropertyIssue,
} from "./validation";

const knownAtomsEndpointResponse = z.array(decimalIntegerStringSchema);

/**
 * Reads one chunk of a response body, translating a transport failure.
 */
const readChunk = async <T>(
    reader: ReadableStreamDefaultReader<T>,
): Promise<ReadableStreamReadResult<T> | RequestFailure> => {
    try {
        return await reader.read();
    } catch (error) {
        return networkFailure(error);
    }
};

export namespace EvaluationResult {
    export const Object = Symbol();
    export const Iterator = Symbol();
}

/**
 * The result of evaluating an object.
 *
 * A lazy set is represented by a server-side iterator. Use
 * {@link LazyObjectIterator.next} to fetch its values page by page.
 */
export type EvaluationResult =
    | {
          readonly kind: typeof EvaluationResult.Object;
          readonly object: EverythingObject;
      }
    | {
          readonly kind: typeof EvaluationResult.Iterator;
          readonly iterator: LazyObjectIterator;
      };

export type LazyObjectIteratorPage = {
    readonly objects: readonly EverythingObject[];
    readonly exhausted: boolean;
};

/**
 * A blob id that has been validated at the client boundary.
 *
 * Blob ids are placed directly into URL paths, so an arbitrary string must
 * never be used as one. The brand keeps raw strings (for example user text)
 * from being passed where a validated id is required; values are produced only
 * from a {@link JsonBlobId} that passed {@link jsonBlobIdSchema}.
 */
export type BlobId = string & {readonly BlobIdBrand: unique symbol};

/**
 * Brands a schema-validated wire blob id as an internal {@link BlobId}.
 */
const blobIdFromJson = (id: JsonBlobId): BlobId => {
    // `jsonBlobIdSchema` validated every id that reaches this function (the
    // upload response and the blob list both use it), so the value is the
    // expected 64-character hexadecimal string and the brand is erased at
    // runtime.
    return id as BlobId;
};

/**
 * A lazy set iterator that lives on the knowledge server.
 *
 * The iterator captures the knowledge it was created from, so changing the
 * knowledge base does not affect an ongoing iteration. It is deleted on the
 * server when it is exhausted or when {@link delete} is called.
 */
export class LazyObjectIterator {
    public constructor(
        private readonly url: string,
        private readonly token: number,
    ) {}

    /**
     * Fetches up to `limit` values, discarding `skip` values first.
     *
     * When the returned page reports `exhausted`, the iterator has been deleted
     * on the server and the token must not be used again.
     *
     * Returns a {@link RequestFailure} if the page could not be fetched.
     */
    public async next(
        limit: number,
        skip = 0,
    ): Promise<LazyObjectIteratorPage | RequestFailure> {
        const response = await requestResponse(
            `${this.url}/api/v1/iteratorValues`,
            {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({token: this.token, skip, limit}),
            },
        );

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const page = await parseJsonResponse(response, jsonIteratorPageSchema);

        if (isRequestFailure(page)) return page;

        return {
            objects: page.objects.map(jsonObjectToObject),
            exhausted: page.exhausted,
        };
    }

    /**
     * Deletes the iterator on the server.
     *
     * This is idempotent: deleting an already deleted iterator succeeds.
     *
     * `keepalive` lets the request outlive the document during page unload. The
     * body is tiny, so the 64 KiB keepalive limit is irrelevant.
     *
     * Returns a {@link RequestFailure} if the request failed.
     */
    public async delete(options?: {
        keepalive?: boolean;
    }): Promise<void | RequestFailure> {
        const response = await requestResponse(
            `${this.url}/api/v1/deleteIterator`,
            {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                keepalive: options?.keepalive ?? false,
                body: JSON.stringify({token: this.token}),
            },
        );

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);
    }
}

type AtomNameValues = readonly EverythingObject[];
type AtomNameRequest = Promise<AtomNameValues | RequestFailure>;

const atomNameValuesEqual = (
    left: AtomNameValues | undefined,
    right: AtomNameValues,
): boolean =>
    left === right
    || (left !== undefined
        && left.length === right.length
        && left.every((value, i) =>
            objectRepresentationsEqual(value, right[i]!),
        ));

type AtomNameEntry = {
    readonly values: Accessor<AtomNameValues | undefined>;
    readonly setValues: Setter<AtomNameValues | undefined>;
    request?: AtomNameRequest;
};

export class ConnectionClient {
    public readonly url: string;

    private retired = false;
    private readonly atomNames = new Map<bigint, AtomNameEntry>();

    public constructor(url: string) {
        this.url = url;
    }

    /**
     * Retires the client.
     *
     * Retirement is terminal and idempotent. Requests that start afterwards
     * fail fast with {@link RequestFailure.Retired} instead of touching the
     * network; requests that already started are not cancelled.
     */
    public retire(): void {
        this.retired = true;
    }

    /**
     * The failure for requests that start after retirement, or `undefined`
     * while the client is active.
     */
    private retiredFailure(): RequestFailure | undefined {
        return this.retired ? {kind: RequestFailure.Retired} : undefined;
    }

    private atomNameEntry(value: bigint): AtomNameEntry {
        let entry = this.atomNames.get(value);
        if (entry === undefined) {
            const [values, setValues] = createSignal<
                AtomNameValues | undefined
            >();
            entry = {values, setValues};
            this.atomNames.set(value, entry);
        }
        return entry;
    }

    /**
     * Reads cached values reactively without requesting them.
     */
    public cachedAtomNameValues(value: bigint): AtomNameValues | undefined {
        return this.atomNameEntry(value).values();
    }

    /**
     * Shares one request per atom. Failed requests can be retried.
     */
    public loadAtomNameValues(value: bigint): AtomNameRequest {
        const retired = this.retiredFailure();
        if (retired !== undefined) return Promise.resolve(retired);

        const entry = this.atomNameEntry(value);
        if (entry.request !== undefined) return entry.request;

        const atom: Atom = {type: ObjectType.Atom, value};
        const request = this.constructionValuesOfObject(atom, Atom.Name).then(
            values => {
                if (entry.request === request) {
                    if (isRequestFailure(values)) {
                        entry.request = undefined;
                    } else {
                        entry.setValues(previous =>
                            atomNameValuesEqual(previous, values)
                                ? previous
                                : values,
                        );
                    }
                }
                return values;
            },
        );
        entry.request = request;
        return request;
    }

    /**
     * Publishes local property edits and supersedes any older request.
     */
    public setAtomNameValues(value: bigint, values: AtomNameValues): void {
        if (this.retired) return;

        const entry = this.atomNameEntry(value);
        entry.request = Promise.resolve(values);
        entry.setValues(previous =>
            atomNameValuesEqual(previous, values) ? previous : values,
        );
    }

    public async knownAtoms(
        limit: number,
    ): Promise<readonly Atom[] | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(
            `${this.url}/api/v1/knownAtoms?limit=${limit}`,
        );

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const atomStrings = await parseJsonResponse(
            response,
            knownAtomsEndpointResponse,
        );

        if (isRequestFailure(atomStrings)) return atomStrings;

        return atomStrings.map(atomString => ({
            type: ObjectType.Atom,
            // The response schema validates the decimal integer format.
            value: BigInt(atomString),
        }));
    }

    /**
     * Returns the properties of the given object in the knowledge base.
     *
     * Returns a {@link RequestFailure} if the properties could not be fetched.
     */
    public async propertiesOfObject(
        object: EverythingObject,
    ): Promise<readonly EverythingObject[] | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(`${this.url}/api/v1/valuesOf`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(objectToJsonObject(object)),
        });

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const jsonObjects = await parseJsonResponse(
            response,
            jsonObjectsSchema,
        );

        if (isRequestFailure(jsonObjects)) return jsonObjects;

        return jsonObjects.map(jsonObjectToObject);
    }

    /**
     * Returns all values `x` such that `constructor x` is a value of `object`.
     *
     * Returns a {@link RequestFailure} if the values could not be fetched.
     */
    public async constructionValuesOfObject(
        object: EverythingObject,
        constructor: EverythingObject,
    ): Promise<readonly EverythingObject[] | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(
            `${this.url}/api/v1/constructionValues`,
            {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({
                    object: objectToJsonObject(object),
                    constructor: objectToJsonObject(constructor),
                }),
            },
        );

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const jsonObjects = await parseJsonResponse(
            response,
            jsonObjectsSchema,
        );

        if (isRequestFailure(jsonObjects)) return jsonObjects;

        return jsonObjects.map(jsonObjectToObject);
    }

    /**
     * Evaluates the given object in the knowledge base.
     *
     * If the result is a lazy set, the server returns a token instead of
     * materializing the set. The returned iterator can then be paged through.
     *
     * Returns a {@link RequestFailure} if the object could not be evaluated.
     */
    public async evaluateObject(
        object: EverythingObject,
    ): Promise<EvaluationResult | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(`${this.url}/api/v1/evaluate`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(objectToJsonObject(object)),
        });

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const result = await parseJsonResponse(
            response,
            jsonEvaluateResponseSchema,
        );

        if (isRequestFailure(result)) return result;

        switch (result.kind) {
            case "object":
                return {
                    kind: EvaluationResult.Object,
                    object: jsonObjectToObject(result.object),
                };
            case "iterator":
                return {
                    kind: EvaluationResult.Iterator,
                    iterator: new LazyObjectIterator(this.url, result.token),
                };
            default:
                return assertNever(result);
        }
    }

    /**
     * Changes the values of the given atom in one batch.
     *
     * The removed objects are applied before the added objects. If the same
     * canonical object occurs in both lists, it remains a value of the atom.
     *
     * Returns a {@link RequestFailure} if the change was not applied.
     */
    public async changeStatements(
        atom: Atom,
        changes: {
            readonly add: readonly EverythingObject[];
            readonly remove: readonly EverythingObject[];
        },
    ): Promise<void | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const body: JsonChangeStatementsRequest = {
            atom: atom.value.toString(),
            add: changes.add.map(objectToJsonObject),
            remove: changes.remove.map(objectToJsonObject),
        };

        const response = await requestResponse(
            `${this.url}/api/v1/changeStatements`,
            {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify(body),
            },
        );

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);
    }

    /**
     * Adds base knowledge to the knowledge base.
     *
     * `withNames` selects the optional base knowledge that also names every
     * built-in atom; without it the minimal base knowledge that is required for
     * a valid knowledge base is added.
     *
     * Existing statements are kept, and statements that are already present are
     * not added again, so this is idempotent.
     *
     * Returns a {@link RequestFailure} if the knowledge was not added.
     */
    public async addBaseKnowledge(
        withNames: boolean,
    ): Promise<void | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const body: JsonAddBaseKnowledgeRequest = {withNames};

        const response = await requestResponse(
            `${this.url}/api/v1/addBaseKnowledge`,
            {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify(body),
            },
        );

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);
    }

    /**
     * Validates that every statement is consistent with the declarations of the
     * knowledge.
     *
     * The server streams progress events followed by the result, so
     * `onProgress` is called for every received progress event. An invalid
     * knowledge is a successful validation with a negative verdict, so this
     * only returns a {@link RequestFailure} when the request itself fails, the
     * response is malformed, or the stream ends before the result.
     *
     * Servers without streamed validation respond with a single JSON result,
     * which is still supported.
     */
    public async validateKnowledge(
        onProgress?: (validated: number, total: number) => void,
    ): Promise<KnowledgeValidationResult | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(`${this.url}/api/v1/validate`, {
            method: "POST",
        });

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const contentType = response.headers.get("content-type") ?? "";

        if (!contentType.includes("application/x-ndjson")) {
            const json = await parseJsonResponse(
                response,
                jsonValidationResponseSchema,
            );

            if (isRequestFailure(json)) return json;

            return knowledgeValidationResultFromJson(json);
        }

        if (!response.body) {
            return malformedResponse("the validation response has no body");
        }

        const handleEvent = (
            line: string,
        ): KnowledgeValidationResult | RequestFailure | undefined => {
            if (line.length === 0) return undefined;

            const event = parseJsonLine(line, jsonValidationEventSchema);

            if (isRequestFailure(event)) return event;

            switch (event.kind) {
                case "progress":
                    onProgress?.(event.validated, event.total);
                    return undefined;
                case "finished":
                    return knowledgeValidationResultFromJson(event.result);
                default:
                    return assertNever(event);
            }
        };

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const cancel = async (): Promise<void> => {
            try {
                await reader.cancel();
            } catch {
                // Cancelling stops the rest of the stream, but the result is
                // already known, so a cancellation failure is best-effort and
                // must not change the outcome.
            }
        };

        for (;;) {
            const chunk = await readChunk(reader);

            if (isRequestFailure(chunk)) return chunk;
            if (chunk.done) break;

            buffer += decoder.decode(chunk.value, {stream: true});

            let newline = buffer.indexOf("\n");
            while (newline >= 0) {
                const result = handleEvent(buffer.slice(0, newline).trim());
                buffer = buffer.slice(newline + 1);

                if (result !== undefined) {
                    await cancel();
                    return result;
                }

                newline = buffer.indexOf("\n");
            }
        }

        buffer += decoder.decode();

        const result = handleEvent(buffer.trim());
        if (result === undefined) {
            return malformedResponse(
                "the validation stream ended before the result",
            );
        }

        return result;
    }

    /**
     * Compacts the knowledge base, dropping the change log.
     *
     * Returns a {@link RequestFailure} if the knowledge base was not compacted.
     */
    public async compact(): Promise<void | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(`${this.url}/api/v1/compact`, {
            method: "POST",
        });

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);
    }

    /**
     * Removes every statement from the knowledge base.
     *
     * Returns a {@link RequestFailure} if the knowledge base was not cleared.
     */
    public async clearKnowledge(): Promise<void | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(`${this.url}/api/v1/clear`, {
            method: "POST",
        });

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);
    }

    /**
     * Returns the path of the knowledge base file the server is serving.
     *
     * Returns a {@link RequestFailure} if the path could not be fetched.
     */
    public async servingPath(): Promise<string | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(
            `${this.url}/api/v1/servingPath`,
        );

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        return readResponseText(response);
    }

    /**
     * Uploads a blob and returns its id.
     *
     * Blobs are content-addressed, so uploading the same bytes twice yields the
     * same id.
     *
     * Returns a {@link RequestFailure} if the blob was not uploaded.
     */
    public async putBlob(data: Uint8Array): Promise<BlobId | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(`${this.url}/api/v1/blobs`, {
            method: "POST",
            headers: {"Content-Type": "application/octet-stream"},
            // `data` is only read, and `fetch` accepts any binary view. The DOM
            // types only spell the non-shared case, so the cast widens the
            // buffer type without changing the runtime value.
            body: data as Uint8Array<ArrayBuffer>,
        });

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const upload = await parseJsonResponse(
            response,
            jsonBlobUploadResponseSchema,
        );

        if (isRequestFailure(upload)) return upload;

        return blobIdFromJson(upload.id);
    }

    /**
     * Downloads the bytes of a blob.
     *
     * Returns a {@link RequestFailure} if the blob could not be downloaded.
     */
    public async getBlob(id: BlobId): Promise<Uint8Array | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(this.blobUrl(id));

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const buffer = await readResponseBytes(response);

        if (isRequestFailure(buffer)) return buffer;

        return new Uint8Array(buffer);
    }

    /**
     * Returns the URL of a blob.
     *
     * The id must come from the server and is validated against
     * {@link jsonBlobIdSchema}; it is represented as a {@link BlobId} in this
     * module. Never build it from raw user text, because it is placed directly
     * into the URL path.
     */
    public blobUrl(id: BlobId): string {
        return `${this.url}/api/v1/blobs/${id}`;
    }

    /**
     * Returns the ids of all stored blobs.
     *
     * Returns a {@link RequestFailure} if the ids could not be fetched.
     */
    public async blobIds(): Promise<readonly BlobId[] | RequestFailure> {
        const retired = this.retiredFailure();
        if (retired !== undefined) return retired;

        const response = await requestResponse(`${this.url}/api/v1/blobs`);

        if (isRequestFailure(response)) return response;
        if (!response.ok) return httpStatusFailure(response);

        const ids = await parseJsonResponse(
            response,
            z.array(jsonBlobIdSchema),
        );

        if (isRequestFailure(ids)) return ids;

        return ids.map(blobIdFromJson);
    }
}
