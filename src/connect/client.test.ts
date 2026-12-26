import {flush} from "solid-js";
import {afterEach, describe, expect, it, vi} from "vitest";

import {ObjectType, type EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";

import {
    describeRequestFailure,
    isRequestFailure,
    isRetiredFailure,
    RequestFailure,
    RequestFailureDescription,
    requestFailureDetail,
} from "./errors";
import {ConnectionClient, type BlobId} from "./index";

const baseUrl = "http://knowledge.test";

const textObject: EverythingObject = {type: ObjectType.Text, text: "value"};

const validBlobId = "0123456789abcdef".repeat(4);

/**
 * Obtains a branded blob id through the client's own validating parser.
 *
 * `BlobId` is only produced by the client, so the test must not build one by
 * hand.
 */
const obtainBlobId = async (): Promise<BlobId> => {
    vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(JSON.stringify([validBlobId]))),
    );

    const ids = await new ConnectionClient(baseUrl).blobIds();

    vi.unstubAllGlobals();

    if (isRequestFailure(ids)) {
        throw new Error("test setup: fetching the blob ids failed");
    }

    const [id] = ids;
    if (id === undefined) {
        throw new Error("test setup: the blob id list was empty");
    }

    return id;
};

type RequestCall = {
    readonly name: string;
    readonly call: (client: ConnectionClient) => Promise<unknown>;
};

const requestCalls = (blobId: BlobId): readonly RequestCall[] => [
    {name: "knownAtoms", call: client => client.knownAtoms(1)},
    {
        name: "propertiesOfObject",
        call: client => client.propertiesOfObject(textObject),
    },
    {
        name: "constructionValuesOfObject",
        call: client =>
            client.constructionValuesOfObject(textObject, textObject),
    },
    {
        name: "loadAtomNameValues",
        call: client => client.loadAtomNameValues(Atom.Zero.value),
    },
    {name: "evaluateObject", call: client => client.evaluateObject(textObject)},
    {
        name: "changeStatements",
        call: client =>
            client.changeStatements(Atom.Zero, {add: [], remove: []}),
    },
    {name: "addBaseKnowledge", call: client => client.addBaseKnowledge(false)},
    {name: "validateKnowledge", call: client => client.validateKnowledge()},
    {name: "compact", call: client => client.compact()},
    {name: "clearKnowledge", call: client => client.clearKnowledge()},
    {name: "servingPath", call: client => client.servingPath()},
    {name: "putBlob", call: client => client.putBlob(new Uint8Array([1, 2]))},
    {name: "getBlob", call: client => client.getBlob(blobId)},
    {name: "blobIds", call: client => client.blobIds()},
];

describe("ConnectionClient retirement", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("fails every request method fast after an idempotent retire", async () => {
        const blobId = await obtainBlobId();
        const client = new ConnectionClient(baseUrl);

        client.retire();
        client.retire();

        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);

        for (const {name, call} of requestCalls(blobId)) {
            const result = await call(client);

            expect(result, name).toEqual({kind: RequestFailure.Retired});
            expect(isRetiredFailure(result), name).toBe(true);
        }

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("does not cancel a request that already passed the guard", async () => {
        const client = new ConnectionClient(baseUrl);

        let resolveResponse: ((response: Response) => void) | undefined;
        const response = new Promise<Response>(resolve => {
            resolveResponse = resolve;
        });

        const fetchMock = vi.fn(() => response);
        vi.stubGlobal("fetch", fetchMock);

        const request = client.servingPath();

        await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

        client.retire();

        if (resolveResponse === undefined) {
            // The promise executor assigns the resolver synchronously when the
            // promise is constructed above.
            throw new Error("test bug: the response resolver was not assigned");
        }

        resolveResponse(new Response("/tmp/knowledge.everything"));

        await expect(request).resolves.toBe("/tmp/knowledge.everything");

        // A request that starts after the retirement still fails fast.
        await expect(client.servingPath()).resolves.toEqual({
            kind: RequestFailure.Retired,
        });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });
});

describe("ConnectionClient atom names", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("shares pending requests and caches empty results per client instance", async () => {
        const fetchMock = vi.fn(async () => new Response("[]"));
        vi.stubGlobal("fetch", fetchMock);
        const client = new ConnectionClient(baseUrl);
        const reconnected = new ConnectionClient(baseUrl);

        const request = client.loadAtomNameValues(Atom.Zero.value);
        expect(client.loadAtomNameValues(Atom.Zero.value)).toBe(request);
        await expect(request).resolves.toEqual([]);
        flush();

        expect(client.cachedAtomNameValues(Atom.Zero.value)).toEqual([]);
        await expect(
            client.loadAtomNameValues(Atom.Zero.value),
        ).resolves.toEqual([]);
        expect(
            reconnected.cachedAtomNameValues(Atom.Zero.value),
        ).toBeUndefined();
        await expect(
            reconnected.loadAtomNameValues(Atom.Zero.value),
        ).resolves.toEqual([]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("keeps a local name removal when an older lookup resolves", async () => {
        const client = new ConnectionClient(baseUrl);
        let resolveValues: (
            values: readonly EverythingObject[],
        ) => void = () => {
            throw new Error("test setup: no response resolver");
        };
        const serverValues = new Promise<readonly EverythingObject[]>(
            resolve => {
                resolveValues = resolve;
            },
        );
        vi.spyOn(client, "constructionValuesOfObject").mockReturnValue(
            serverValues,
        );

        const request = client.loadAtomNameValues(Atom.Zero.value);
        client.setAtomNameValues(Atom.Zero.value, []);
        await expect(
            client.loadAtomNameValues(Atom.Zero.value),
        ).resolves.toEqual([]);
        flush();
        resolveValues([textObject]);
        await request;
        flush();

        expect(client.cachedAtomNameValues(Atom.Zero.value)).toEqual([]);
    });

    it("keeps the cached array when publishing equal name values", () => {
        const client = new ConnectionClient(baseUrl);

        client.setAtomNameValues(Atom.Zero.value, [textObject]);
        flush();
        const cached = client.cachedAtomNameValues(Atom.Zero.value);

        client.setAtomNameValues(Atom.Zero.value, [
            {type: ObjectType.Text, text: "value"},
        ]);
        flush();

        expect(cached).toEqual([textObject]);
        expect(client.cachedAtomNameValues(Atom.Zero.value)).toBe(cached);
    });

    it("retries a failed lookup", async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(new Response(null, {status: 503}))
            .mockResolvedValueOnce(
                new Response('[{"type":"text","text":"value"}]'),
            );
        vi.stubGlobal("fetch", fetchMock);
        const client = new ConnectionClient(baseUrl);

        expect(
            isRequestFailure(await client.loadAtomNameValues(Atom.Zero.value)),
        ).toBe(true);
        expect(client.cachedAtomNameValues(Atom.Zero.value)).toBeUndefined();
        await expect(
            client.loadAtomNameValues(Atom.Zero.value),
        ).resolves.toEqual([textObject]);
        flush();
        expect(client.cachedAtomNameValues(Atom.Zero.value)).toEqual([
            textObject,
        ]);
    });
});

describe("retired request failure formatting", () => {
    const retired: RequestFailure = {kind: RequestFailure.Retired};

    it("recognizes the retired failure", () => {
        expect(isRequestFailure(retired)).toBe(true);
        expect(isRetiredFailure(retired)).toBe(true);

        expect(isRetiredFailure({kind: RequestFailure.Network, cause: 1})).toBe(
            false,
        );
        // Wire-like strings and unrelated values are not failures.
        expect(isRetiredFailure({kind: "retired"})).toBe(false);
        expect(isRetiredFailure(undefined)).toBe(false);
    });

    it("describes the retired failure", () => {
        expect(describeRequestFailure(retired)).toEqual({
            kind: RequestFailureDescription.Retired,
        });
    });

    it("formats the retired failure detail", () => {
        expect(requestFailureDetail(retired)).toBe(
            "the connection client has been retired",
        );
    });
});
