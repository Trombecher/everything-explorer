import {createMemo, createRoot, flush} from "solid-js";
import {afterEach, describe, expect, it, vi} from "vitest";

import {ConnectionClient} from "@/connect";
import {networkFailure, type RequestFailure} from "@/connect/errors";
import {useActiveConnectionClient, useIsWorkspaceBusy} from "@/context";
import type {EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";

import {createPropertySync, waitForPropertyWrites} from "./createPropertySync";

// Use Solid's client reactivity without mounting any components.
vi.mock("solid-js", async () => {
    const clientBuild = "../../../../../node_modules/solid-js/dist/solid.js";
    return await import(/* @vite-ignore */ clientBuild);
});

vi.mock("@/context", () => ({
    useActiveConnectionClient: vi.fn(),
    useIsWorkspaceBusy: vi.fn(),
}));

const original = [Atom.Name];
const edited = [Atom.Contains];
const latest = [Atom.Name, Atom.Contains];

const deferredWrite = () => {
    let resolve: ((result: void | RequestFailure) => void) | undefined;
    const promise = new Promise<void | RequestFailure>(complete => {
        resolve = complete;
    });
    return {promise, resolve: (result?: RequestFailure) => resolve?.(result)};
};

const disposers: (() => void)[] = [];

afterEach(() => {
    for (const dispose of disposers.splice(0)) dispose();
    vi.resetAllMocks();
});

const setup = (
    onObjectsChange?: (objects: readonly EverythingObject[]) => void,
) => {
    const client = new ConnectionClient("http://localhost");
    const firstWrite = deferredWrite();
    const changeStatements = vi
        .spyOn(client, "changeStatements")
        .mockReturnValueOnce(firstWrite.promise)
        .mockResolvedValue(undefined);
    const sync = createRoot(dispose => {
        vi.mocked(useActiveConnectionClient).mockReturnValue(
            createMemo(() => client),
        );
        vi.mocked(useIsWorkspaceBusy).mockReturnValue(createMemo(() => false));
        disposers.push(dispose);
        return {
            ...createPropertySync(
                () => Atom.Name,
                () => original,
                onObjectsChange,
            ),
            dispose,
        };
    });

    flush();
    return {client, changeStatements, firstWrite, ...sync};
};

describe("property synchronization", () => {
    it("notifies about local edits but not the initial load", () => {
        const changes: (readonly EverythingObject[])[] = [];
        const {history} = setup(objects => changes.push(objects));

        expect(changes).toEqual([]);

        history().pushObjects(edited);
        flush();
        history().undo();
        flush();

        expect(changes).toEqual([edited, original]);
    });

    it("saves an undo back to the original value while the edit is in flight", async () => {
        const {client, changeStatements, firstWrite, history} = setup();
        history().pushObjects(edited);
        flush();
        await Promise.resolve();
        expect(changeStatements).toHaveBeenCalledExactlyOnceWith(Atom.Name, {
            add: edited,
            remove: original,
        });

        history().undo();
        flush();
        expect(changeStatements).toHaveBeenCalledTimes(1);

        firstWrite.resolve();
        await waitForPropertyWrites(client, Atom.Name);

        expect(changeStatements).toHaveBeenCalledTimes(2);
        expect(changeStatements).toHaveBeenLastCalledWith(Atom.Name, {
            add: original,
            remove: edited,
        });
    });

    it("finishes a queued edit after closing the panel and before its next load", async () => {
        const {client, changeStatements, firstWrite, history, dispose} =
            setup();
        const lastWrite = deferredWrite();
        changeStatements.mockReturnValueOnce(lastWrite.promise);

        history().pushObjects(edited);
        flush();
        await Promise.resolve();
        history().pushObjects(latest);
        flush();
        dispose();

        const reload = vi.fn();
        const loading = waitForPropertyWrites(client, Atom.Name).then(reload);
        firstWrite.resolve();
        await Promise.resolve();

        expect(changeStatements).toHaveBeenCalledTimes(2);
        expect(changeStatements).toHaveBeenLastCalledWith(Atom.Name, {
            add: original,
            remove: [],
        });
        expect(reload).not.toHaveBeenCalled();

        lastWrite.resolve();
        await loading;
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it("diffs a newer edit against the last acknowledged value after a failure", async () => {
        const {client, changeStatements, firstWrite, history, error} = setup();
        history().pushObjects(edited);
        flush();
        await Promise.resolve();
        history().pushObjects(latest);
        flush();

        firstWrite.resolve(networkFailure("connection interrupted"));
        await waitForPropertyWrites(client, Atom.Name);
        flush();

        expect(changeStatements).toHaveBeenCalledTimes(2);
        expect(changeStatements).toHaveBeenLastCalledWith(Atom.Name, {
            add: edited,
            remove: [],
        });
        expect(error()).toBeUndefined();
    });
});
