import {describe, expect, it, vi} from "vitest";

import {ConnectionClient, LazyObjectIterator} from "@/connect";
import {RequestFailure} from "@/connect/errors";
import {defaultObject} from "@/model";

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

describe("EvaluateRuntime.evaluate", () => {
    it("returns to idle when the evaluation is stale because the client was retired", async () => {
        const runtime = new EvaluateRuntime(defaultObject);

        runtime.evaluate(retiredClient());
        await settle();

        expect(runtime.state()).toEqual({kind: EvaluateState.Idle});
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
});
