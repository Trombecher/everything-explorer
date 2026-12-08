import z from "zod";

import {ObjectType, type EverythingObject} from "@/model";
import type {Atom} from "@/model/atoms";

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
 * The result of evaluating an object.
 *
 * A lazy set is represented by a server-side iterator. Use
 * {@link LazyObjectIterator.next} to fetch its values page by page.
 */
export type EvaluationResult =
    | {readonly kind: "object"; readonly object: EverythingObject}
    | {readonly kind: "iterator"; readonly iterator: LazyObjectIterator};

export type LazyObjectIteratorPage = {
    readonly objects: EverythingObject[];
    readonly exhausted: boolean;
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
     */
    public async next(
        limit: number,
        skip = 0,
    ): Promise<LazyObjectIteratorPage> {
        const response = await fetch(`${this.url}/api/v1/iteratorValues`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({token: this.token, skip, limit}),
        });

        if (!response.ok) {
            throw new Error(
                `failed to fetch iterator values (${response.status}): ${await response.text()}`,
            );
        }

        const page = jsonIteratorPageSchema.parse(await response.json());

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
     */
    public async delete(options?: {keepalive?: boolean}): Promise<void> {
        const response = await fetch(`${this.url}/api/v1/deleteIterator`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            keepalive: options?.keepalive ?? false,
            body: JSON.stringify({token: this.token}),
        });

        if (!response.ok) {
            throw new Error(
                `failed to delete iterator (${response.status}): ${await response.text()}`,
            );
        }
    }
}

export class ConnectionClient {
    public readonly url: string;

    public constructor(url: string) {
        this.url = url;
    }

    public async knownAtoms(limit: number): Promise<Atom[]> {
        const response = await fetch(
            `${this.url}/api/v1/knownAtoms?limit=${limit}`,
        );

        if (!response.ok) throw new Error("error while fetching known atoms");

        return knownAtomsEndpointResponse
            .parse(await response.json())
            .map(atomString => ({
                type: ObjectType.Atom,
                // The response schema validates the decimal integer format.
                value: BigInt(atomString),
            }));
    }

    /**
     * Returns the properties of the given object in the knowledge base.
     */
    public async propertiesOfObject(
        object: EverythingObject,
    ): Promise<EverythingObject[]> {
        const response = await fetch(`${this.url}/api/v1/valuesOf`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(objectToJsonObject(object)),
        });

        if (!response.ok) {
            throw new Error(
                `failed to query properties of object (${response.status}): ${await response.text()}`,
            );
        }

        return jsonObjectsSchema
            .parse(await response.json())
            .map(jsonObjectToObject);
    }

    /**
     * Returns all values `x` such that `constructor x` is a value of `object`.
     */
    public async constructionValuesOfObject(
        object: EverythingObject,
        constructor: EverythingObject,
    ): Promise<EverythingObject[]> {
        const response = await fetch(`${this.url}/api/v1/constructionValues`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                object: objectToJsonObject(object),
                constructor: objectToJsonObject(constructor),
            }),
        });

        if (!response.ok) {
            throw new Error(
                `failed to query construction values (${response.status}): ${await response.text()}`,
            );
        }

        return jsonObjectsSchema
            .parse(await response.json())
            .map(jsonObjectToObject);
    }

    /**
     * Evaluates the given object in the knowledge base.
     *
     * If the result is a lazy set, the server returns a token instead of
     * materializing the set. The returned iterator can then be paged through.
     */
    public async evaluateObject(
        object: EverythingObject,
    ): Promise<EvaluationResult> {
        const response = await fetch(`${this.url}/api/v1/evaluate`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(objectToJsonObject(object)),
        });

        if (!response.ok) {
            throw new Error(
                `failed to evaluate object (${response.status}): ${await response.text()}`,
            );
        }

        const result = jsonEvaluateResponseSchema.parse(await response.json());

        switch (result.kind) {
            case "object":
                return {
                    kind: "object",
                    object: jsonObjectToObject(result.object),
                };
            case "iterator":
                return {
                    kind: "iterator",
                    iterator: new LazyObjectIterator(this.url, result.token),
                };
        }
    }

    /**
     * Changes the values of the given atom in one batch.
     *
     * The removed objects are applied before the added objects. If the same
     * canonical object occurs in both lists, it remains a value of the atom.
     */
    public async changeStatements(
        atom: Atom,
        changes: {
            readonly add: readonly EverythingObject[];
            readonly remove: readonly EverythingObject[];
        },
    ): Promise<void> {
        const body: JsonChangeStatementsRequest = {
            atom: atom.value.toString(),
            add: changes.add.map(objectToJsonObject),
            remove: changes.remove.map(objectToJsonObject),
        };

        const response = await fetch(`${this.url}/api/v1/changeStatements`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            throw new Error(
                `failed to change statements (${response.status}): ${await response.text()}`,
            );
        }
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
     */
    public async addBaseKnowledge(withNames: boolean): Promise<void> {
        const body: JsonAddBaseKnowledgeRequest = {withNames};

        const response = await fetch(`${this.url}/api/v1/addBaseKnowledge`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            throw new Error(
                `failed to add base knowledge (${response.status}): ${await response.text()}`,
            );
        }
    }

    /**
     * Validates that every statement is consistent with the declarations of the
     * knowledge.
     *
     * The server streams progress events followed by the result, so
     * `onProgress` is called for every received progress event. An invalid
     * knowledge is a successful validation with a negative verdict, so this
     * only throws when the request itself fails or the stream ends early.
     *
     * Servers without streamed validation respond with a single JSON result,
     * which is still supported.
     */
    public async validateKnowledge(
        onProgress?: (validated: number, total: number) => void,
    ): Promise<KnowledgeValidationResult> {
        const response = await fetch(`${this.url}/api/v1/validate`, {
            method: "POST",
        });

        if (!response.ok) {
            throw new Error(
                `failed to validate knowledge (${response.status}): ${await response.text()}`,
            );
        }

        const contentType = response.headers.get("content-type") ?? "";

        if (!contentType.includes("application/x-ndjson")) {
            return knowledgeValidationResultFromJson(
                jsonValidationResponseSchema.parse(await response.json()),
            );
        }

        if (!response.body) {
            throw new Error("the validation response has no body");
        }

        const handleEvent = (
            line: string,
        ): KnowledgeValidationResult | undefined => {
            if (line.length === 0) return undefined;

            const event = jsonValidationEventSchema.parse(JSON.parse(line));

            switch (event.kind) {
                case "progress":
                    onProgress?.(event.validated, event.total);
                    return undefined;
                case "finished":
                    return knowledgeValidationResultFromJson(event.result);
            }
        };

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        for (;;) {
            const {done, value} = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, {stream: true});

            for (
                let newline = buffer.indexOf("\n");
                newline >= 0;
                newline = buffer.indexOf("\n")
            ) {
                const result = handleEvent(buffer.slice(0, newline).trim());
                buffer = buffer.slice(newline + 1);

                if (result) {
                    await reader.cancel();
                    return result;
                }
            }
        }

        buffer += decoder.decode();

        const result = handleEvent(buffer.trim());
        if (result) return result;

        throw new Error("the validation stream ended before the result");
    }

    /**
     * Compacts the knowledge base, dropping the change log.
     */
    public async compact(): Promise<void> {
        const response = await fetch(`${this.url}/api/v1/compact`, {
            method: "POST",
        });

        if (!response.ok) {
            throw new Error(
                `failed to compact knowledge base (${response.status}): ${await response.text()}`,
            );
        }
    }

    /**
     * Removes every statement from the knowledge base.
     */
    public async clearKnowledge(): Promise<void> {
        const response = await fetch(`${this.url}/api/v1/clear`, {
            method: "POST",
        });

        if (!response.ok) {
            throw new Error(
                `failed to clear knowledge base (${response.status}): ${await response.text()}`,
            );
        }
    }

    /**
     * Returns the path of the knowledge base file the server is serving.
     */
    public async servingPath(): Promise<string> {
        return (await fetch(`${this.url}/api/v1/servingPath`)).text();
    }

    /**
     * Uploads a blob and returns its id.
     *
     * Blobs are content-addressed, so uploading the same bytes twice yields the
     * same id.
     */
    public async putBlob(data: Uint8Array): Promise<JsonBlobId> {
        const response = await fetch(`${this.url}/api/v1/blobs`, {
            method: "POST",
            headers: {"Content-Type": "application/octet-stream"},
            // The DOM types only spell the non-shared case, but `fetch`
            // accepts any binary view.
            body: data as Uint8Array<ArrayBuffer>,
        });

        if (!response.ok) {
            throw new Error(
                `failed to upload blob (${response.status}): ${await response.text()}`,
            );
        }

        return jsonBlobUploadResponseSchema.parse(await response.json()).id;
    }

    /**
     * Downloads the bytes of a blob.
     */
    public async getBlob(id: JsonBlobId): Promise<Uint8Array> {
        const response = await fetch(this.blobUrl(id));

        if (!response.ok) {
            throw new Error(
                `failed to fetch blob (${response.status}): ${await response.text()}`,
            );
        }

        return new Uint8Array(await response.arrayBuffer());
    }

    /**
     * Returns the URL of a blob.
     *
     * The id must come from the server and is validated against
     * {@link jsonBlobIdSchema}. Never build it from raw user text, because it is
     * placed directly into the URL path.
     */
    public blobUrl(id: JsonBlobId): string {
        return `${this.url}/api/v1/blobs/${id}`;
    }

    /**
     * Returns the ids of all stored blobs.
     */
    public async blobIds(): Promise<JsonBlobId[]> {
        const response = await fetch(`${this.url}/api/v1/blobs`);

        if (!response.ok) {
            throw new Error(
                `failed to list blobs (${response.status}): ${await response.text()}`,
            );
        }

        return z.array(jsonBlobIdSchema).parse(await response.json());
    }
}
