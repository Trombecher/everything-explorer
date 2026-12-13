import {describe, expect, it, vi} from "vitest";

import {
    ConnectionClient,
    EvaluationResult,
    LazyObjectIterator,
} from "@/connect";
import {RequestFailure} from "@/connect/errors";
import {
    construction,
    defaultObject,
    type EverythingObject,
    ObjectType,
    objectsEqual,
} from "@/model";
import {Atom} from "@/model/atoms";

import {
    EvaluateRuntime,
    EvaluateState,
    LazyResultRuntime,
} from "./evaluateRuntime";

const retiredClient = (): ConnectionClient => {
    const client = new ConnectionClient("http://localhost:1");
    client.retire();
    return client;
};

const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});

/**
 * A raw canonical integer composite, i.e. the expanded form of `1`.
 *
 * Its specialized representation is an integer object, so it shows whether a
 * boundary normalized its input.
 */
const rawIntegerComposite = (): EverythingObject =>
    composite(construction(Atom.SuccessorOf, Atom.Zero));

/**
 * Lets the runtime's promise continuations run.
 *
 * The runtime only awaits one promise, but a second turn also covers a
 * continuation that itself waits for another microtask.
 */
const settle = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
};

describe("EvaluateRuntime constructor", () => {
    it("starts with the normalized representation of the initial object", () => {
        const runtime = new EvaluateRuntime(rawIntegerComposite());

        const object = runtime.currentObject();
        expect(object.type).toBe(ObjectType.Integer);
        expect(objectsEqual(object, rawIntegerComposite())).toBe(true);

        runtime.dispose();
    });
});

describe("EvaluateRuntime.evaluate", () => {
    it("returns to idle when the evaluation is stale because the client was retired", async () => {
        const runtime = new EvaluateRuntime(defaultObject);

        runtime.evaluate(retiredClient());
        await settle();

        expect(runtime.state()).toEqual({kind: EvaluateState.Idle});
        runtime.dispose();
    });

    it("normalizes a non-lazy result once before storing it", async () => {
        const client = new ConnectionClient("http://localhost:1");
        vi.spyOn(client, "evaluateObject").mockResolvedValue({
            kind: EvaluationResult.Object,
            object: rawIntegerComposite(),
        });

        const runtime = new EvaluateRuntime(defaultObject);
        runtime.evaluate(client);
        await settle();

        const state = runtime.state();
        expect(state.kind).toBe(EvaluateState.Object);

        if (state.kind !== EvaluateState.Object) {
            // Unreachable: the assertion above just checked the variant.
            throw new Error(
                "there is a bug in the test; the evaluation state is not an object",
            );
        }

        expect(state.object.type).toBe(ObjectType.Integer);
        expect(objectsEqual(state.object, rawIntegerComposite())).toBe(true);

        runtime.dispose();
    });
});

describe("LazyResultRuntime.loadMore", () => {
    it("ignores a retired failure and keeps the loaded page state", async () => {
        const iterator = new LazyObjectIterator("http://localhost:1", 1);
        vi.spyOn(iterator, "next").mockResolvedValue({
            kind: RequestFailure.Retired,
        });
        vi.spyOn(iterator, "delete").mockResolvedValue(undefined);

        const runtime = new LazyResultRuntime(iterator);
        await settle();

        expect(runtime.error()).toBeUndefined();
        expect(runtime.objects()).toEqual([]);
        expect(runtime.loading()).toBe(false);

        runtime.dispose();
    });

    it("still records a non-retired request failure", async () => {
        const iterator = new LazyObjectIterator("http://localhost:1", 1);
        const failure = {
            kind: RequestFailure.Network,
            cause: "offline",
        } as const;
        vi.spyOn(iterator, "next").mockResolvedValue(failure);
        vi.spyOn(iterator, "delete").mockResolvedValue(undefined);

        const runtime = new LazyResultRuntime(iterator);
        await settle();

        expect(runtime.error()).toEqual(failure);
        expect(runtime.loading()).toBe(false);

        runtime.dispose();
    });

    it("normalizes each incoming page object once", async () => {
        const iterator = new LazyObjectIterator("http://localhost:1", 1);
        vi.spyOn(iterator, "next").mockResolvedValue({
            objects: [rawIntegerComposite()],
            exhausted: true,
        });
        vi.spyOn(iterator, "delete").mockResolvedValue(undefined);

        const runtime = new LazyResultRuntime(iterator);
        await settle();

        const objects = runtime.objects();
        expect(objects).toHaveLength(1);
        expect(objects[0]?.type).toBe(ObjectType.Integer);
        expect(runtime.exhausted()).toBe(true);
        expect(runtime.loading()).toBe(false);

        runtime.dispose();
    });
});
