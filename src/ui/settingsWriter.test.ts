import {describe, expect, it, vi} from "vitest";

import type {StoredAppState} from "@/state/stored";

import {createSettingsWriter} from "./settingsWriter";

const snapshot = (id: string): StoredAppState => ({
    version: "3",
    lastUsedConnectionId: id,
});

const deferredWrite = () => {
    let resolve: (() => void) | undefined;
    let reject: ((cause: unknown) => void) | undefined;
    const promise = new Promise<void>((complete, fail) => {
        resolve = complete;
        reject = fail;
    });
    return {
        promise,
        resolve: () => resolve?.(),
        reject: (cause: unknown) => reject?.(cause),
    };
};

describe("createSettingsWriter", () => {
    it("keeps the newest pending snapshot behind the active write", async () => {
        const firstWrite = deferredWrite();
        const write = vi
            .fn<(state: StoredAppState) => Promise<void>>()
            .mockReturnValueOnce(firstWrite.promise)
            .mockResolvedValue(undefined);
        const enqueue = createSettingsWriter(write, vi.fn());

        enqueue(snapshot("coalesced"));
        enqueue(snapshot("first"));
        await Promise.resolve();
        enqueue(snapshot("intermediate"));
        enqueue(snapshot("latest"));
        await Promise.resolve();

        expect(write.mock.calls).toEqual([[snapshot("first")]]);

        firstWrite.resolve();
        await Promise.resolve();
        expect(write.mock.calls).toEqual([
            [snapshot("first")],
            [snapshot("latest")],
        ]);
    });

    it("reports a failed write and still persists the pending snapshot", async () => {
        const firstWrite = deferredWrite();
        const reportFailure = vi.fn();
        const write = vi
            .fn<(state: StoredAppState) => Promise<void>>()
            .mockReturnValueOnce(firstWrite.promise)
            .mockResolvedValue(undefined);
        const enqueue = createSettingsWriter(write, reportFailure);
        const failure = new Error("settings write failed");

        enqueue(snapshot("first"));
        await Promise.resolve();
        enqueue(snapshot("latest"));
        firstWrite.reject(failure);
        await Promise.resolve();

        expect(reportFailure).toHaveBeenCalledExactlyOnceWith(failure);
        expect(write).toHaveBeenLastCalledWith(snapshot("latest"));
        expect(write).toHaveBeenCalledTimes(2);
    });
});
