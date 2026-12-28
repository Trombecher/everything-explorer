import {expect, it} from "vitest";

import {createSerialWriteQueue} from "./serialWriteQueue";

it("waits for the previous write and preserves each caller's result", async () => {
    const queue = createSerialWriteQueue();

    const events: string[] = [];
    const first = queue(async () => {
        events.push("start");
        await Promise.resolve();
        events.push("finish");
        throw new Error("failed write");
    });
    const second = queue(async () => {
        events.push("next");
        return 42;
    });
    await Promise.resolve();
    expect(events).toEqual(["start"]);

    await expect(first).rejects.toThrow("failed write");
    await expect(second).resolves.toBe(42);
    expect(events).toEqual(["start", "finish", "next"]);
});
