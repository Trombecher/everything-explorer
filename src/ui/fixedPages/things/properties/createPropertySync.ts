import {
    type Accessor,
    createEffect,
    createMemo,
    createSignal,
    onSettled,
} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {isRetiredFailure, type RequestFailure} from "@/connect/errors";
import {useActiveConnectionClient, useIsWorkspaceBusy} from "@/context";
import {type EverythingObject, normalizeObject} from "@/model";
import type {Atom} from "@/model/atoms";
import {
    type ObjectHistoryChangeListener,
    ObjectHistory,
} from "@/ui/objects/history";

import {statementChange} from "./statementChange";

type Properties = readonly EverythingObject[];

type PropertyEditor = {
    readonly history: ObjectHistory;
    readonly client: ConnectionClient;
    readonly atom: Atom;
    observed: Properties;
    confirmed: Properties;
    pending?: Properties;
    writing: boolean;
};

const writesByClient = new WeakMap<
    ConnectionClient,
    Map<bigint, Promise<void>>
>();

/**
 * Reopening the panel must read after any edits still draining from the
 * previous editor. A different atom or client can load independently.
 */
export const waitForPropertyWrites = async (
    client: ConnectionClient,
    atom: Atom,
) => {
    const writes = writesByClient.get(client);
    let writing = writes?.get(atom.value);
    while (writing !== undefined) {
        await writing;
        writing = writes?.get(atom.value);
    }
};

export const createPropertySync = (
    selectedAtom: Accessor<Atom>,
    properties: Accessor<Properties>,
    onObjectsChange?: ObjectHistoryChangeListener,
) => {
    const connectionClient = useActiveConnectionClient();
    const isWorkspaceBusy = useIsWorkspaceBusy();

    // A changed source starts a fresh history. Normalize only the loaded
    // properties so edits retain their chosen representation.
    const history = createMemo(
        () =>
            new ObjectHistory(
                properties().map(object => normalizeObject(object)),
                onObjectsChange,
            ),
    );

    const [lastError, setLastError] = createSignal<
        | {readonly editor: PropertyEditor; readonly failure: RequestFailure}
        | undefined
    >();

    let editor: PropertyEditor | undefined;
    let disposed = false;

    const drain = (current: PropertyEditor) => {
        if (current.writing || current.pending === undefined) return;

        current.writing = true;
        const {client, atom} = current;
        let writes = writesByClient.get(client);
        if (writes === undefined) {
            writes = new Map();
            writesByClient.set(client, writes);
        }

        const tracked = Promise.resolve(writes.get(atom.value)).then(
            async () => {
                try {
                    let failure: RequestFailure | undefined;

                    while (current.pending !== undefined) {
                        const target = current.pending;
                        current.pending = undefined;

                        // Compare with the last acknowledged value after the preceding
                        // write. An undo to that write's starting value may still need
                        // a compensating request.
                        const changes = statementChange(
                            current.confirmed,
                            target,
                        );
                        if (
                            changes.add.length === 0
                            && changes.remove.length === 0
                        ) {
                            failure = undefined;
                            continue;
                        }

                        failure =
                            (await client.changeStatements(atom, changes))
                            ?? undefined;
                        if (isRetiredFailure(failure)) {
                            current.pending = undefined;
                            return;
                        }

                        if (failure === undefined) current.confirmed = target;
                    }

                    if (!disposed && editor === current) {
                        setLastError(
                            failure === undefined
                                ? undefined
                                : {editor: current, failure},
                        );
                    }
                } finally {
                    current.writing = false;
                    if (writes.get(atom.value) === tracked)
                        writes.delete(atom.value);
                }
            },
        );
        writes.set(atom.value, tracked);
    };

    createEffect(
        () => {
            const current = history();
            return {
                history: current,
                objects: current.objects(),
                client: connectionClient(),
                atom: selectedAtom(),
                busy: isWorkspaceBusy(),
            };
        },
        ({history: current, objects, client, atom, busy}) => {
            if (client === undefined) return;

            if (editor?.history !== current) {
                editor = {
                    history: current,
                    client,
                    atom,
                    observed: objects,
                    confirmed: objects,
                    writing: false,
                };
                return;
            }

            // A switch can retain the old property list while the new query
            // loads. Those edits still belong to the client that loaded it.
            if (editor.client !== client || editor.atom.value !== atom.value)
                return;

            if (objects !== editor.observed) {
                editor.observed = objects;
                editor.pending = objects;
            }

            if (!busy) drain(editor);
        },
    );

    onSettled(() => () => {
        disposed = true;
        // Accepted edits retain their original target after the editor closes.
        // A retired client rejects any further writes to that target.
        if (editor !== undefined) drain(editor);
    });

    const retrySync = () => {
        const current = editor;
        if (disposed || current === undefined || current.history !== history())
            return;
        if (connectionClient() !== current.client) return;

        setLastError(undefined);
        current.pending = current.history.objects();
        if (!isWorkspaceBusy()) drain(current);
    };

    const error = () => {
        const current = lastError();
        return current?.editor.history === history()
            ? current.failure
            : undefined;
    };

    return {history, error, retrySync};
};
