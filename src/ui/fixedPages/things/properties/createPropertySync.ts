import {
    type Accessor,
    createEffect,
    createMemo,
    createSignal,
    onSettled,
    untrack,
} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {
    isRequestFailure,
    isRetiredFailure,
    type RequestFailure,
} from "@/connect/errors";
import {useIsWorkspaceBusy, useWorkspaceState} from "@/context";
import {type EverythingObject, normalizeObject} from "@/model";
import type {Atom} from "@/model/atoms";
import {ObjectHistory} from "@/ui/objects/history";

import {statementChange} from "./statementChange";

export const createPropertySync = (
    selectedAtom: () => Atom,
    properties: Accessor<readonly EverythingObject[]>,
) => {
    const [workspace] = useWorkspaceState();
    const isWorkspaceBusy = useIsWorkspaceBusy();

    const clientAndAtom = () => {
        const connectionClient = workspace().connectionClient;
        return (
            connectionClient && {connectionClient, selectedAtom: selectedAtom()}
        );
    };

    /**
     * All properties share one selection and one edit history.
     *
     * Selection paths start with the property index, so at most one property
     * can be selected at a time.
     *
     * The history follows the loaded properties: a changed source starts a
     * fresh history seeded with the new objects, while edits, undo/redo and
     * selection changes operate on the same instance between loads.
     *
     * Seeding normalizes once, so freshly loaded knowledge is shown in its best
     * representation. Later edits replace individual objects and never
     * normalize, so a raw object stays raw while it is edited.
     */
    const history = createMemo(
        () =>
            new ObjectHistory(
                properties().map(object => normalizeObject(object)),
            ),
    );

    /**
     * The error of the last failed sync together with the history it belongs
     * to.
     *
     * A replaced history hides the error, so a source reload needs no clearing
     * write.
     */
    const [lastError, setLastError] = createSignal<
        | {readonly history: ObjectHistory; readonly failure: RequestFailure}
        | undefined
    >();

    const syncError = (): RequestFailure | undefined => {
        const current = lastError();

        return current !== undefined && current.history === history()
            ? current.failure
            : undefined;
    };

    /**
     * The object list that is known to match the server. Used to derive the
     * statements that must be added or removed after every edit.
     */
    let syncedObjects: readonly EverythingObject[] = [];

    /**
     * The latest object list that still has to be sent to the server, or
     * `undefined` if the server is up to date.
     *
     * Only the latest list is kept: if the user edits again while a sync is
     * running, the older intermediate state is skipped. Syncing the latest
     * state is enough because the diff is always computed against
     * `syncedObjects`.
     */
    let pendingSync: readonly EverythingObject[] | undefined;

    /**
     * The client that `pendingSync` was queued against.
     *
     * A pending edit must only be sent to the connection it was made on. When
     * the client identity changes (a switch, reconnect or disconnect), the new
     * source reload reseeds the history and the pending edit is dropped instead
     * of being applied to another knowledge base.
     */
    let pendingClient: ConnectionClient | undefined;

    let syncInProgress = false;

    /**
     * Set by the component cleanup. The loop checks it after every await and
     * stops without writing signals, so a late response from a disposed panel
     * cannot resurrect the sync or show an error.
     */
    let disposed = false;

    const clearPending = () => {
        pendingSync = undefined;
        pendingClient = undefined;
    };

    /**
     * Reconciles the server with `pendingSync`.
     *
     * All requests are serialized through this single async loop. Running them
     * concurrently would interleave add and remove requests, which can leave
     * the server with the wrong statements after rapid edit/undo/redo.
     */
    const syncProperties = (generation: ObjectHistory) => {
        if (disposed || syncInProgress) return;

        // Snapshot the active connection and atom: the sync is imperative and
        // must not make the effect that starts it depend on them.
        const current = untrack(clientAndAtom);
        if (!current) {
            clearPending();
            return;
        }

        // Never start a knowledge request while a connection transition is in
        // flight. The edit stays pending; the idle effect below retries it once
        // the new client identity has landed.
        if (untrack(() => workspace().isBusy())) return;

        // A pending edit belongs to the client it was made on. A changed client
        // means the old one was retired and the source reload will reseed the
        // history, so do not apply the edit to a different knowledge base.
        if (
            pendingSync !== undefined
            && pendingClient !== current.connectionClient
        ) {
            clearPending();
            return;
        }

        const {connectionClient, selectedAtom} = current;
        syncInProgress = true;

        void (async () => {
            try {
                while (!disposed && pendingSync) {
                    const target = pendingSync;
                    pendingSync = undefined;

                    if (target === syncedObjects) continue;

                    const previous = syncedObjects;
                    const {add, remove} = statementChange(previous, target);

                    if (add.length > 0 || remove.length > 0) {
                        const failure = await connectionClient.changeStatements(
                            selectedAtom,
                            {add, remove},
                        );

                        if (isRetiredFailure(failure)) {
                            // The client was retired by a connection switch, so
                            // this pass is stale work. Drop the pending edit
                            // instead of showing an error; the source reload
                            // after the switch reseeds the history.
                            clearPending();
                            return;
                        }

                        if (isRequestFailure(failure)) {
                            // Stop this pass. `syncedObjects` still names the
                            // last state that the server confirmed, so the next
                            // attempt recomputes the whole diff.
                            if (!disposed) {
                                setLastError({history: generation, failure});
                            }
                            return;
                        }
                    }

                    syncedObjects = target;
                }

                // The server now matches the editor again.
                if (!disposed) setLastError(undefined);
            } finally {
                syncInProgress = false;

                // An edit that arrived while the failed sync was running is
                // still pending. Try to sync it instead of dropping it.
                if (
                    !disposed
                    && pendingSync !== undefined
                    && pendingSync !== syncedObjects
                ) {
                    syncProperties(generation);
                }
            }
        })();
    };

    /**
     * Retries the failed sync with the current editor state.
     */
    const retrySync = () => {
        if (disposed) return;

        const current = history();

        setLastError(undefined);
        pendingSync = current.objects();
        pendingClient = clientAndAtom()?.connectionClient;
        syncProperties(current);
    };

    onSettled(() => () => {
        // Stop the loop after its current request. Signal writes are guarded by
        // `disposed`; there is no server-side resource to release here.
        disposed = true;
        clearPending();
    });

    /**
     * Distinguishes a source reload from an editor change.
     *
     * A reload replaces the history with one seeded from the server, so its
     * objects are already in sync. An edit keeps the history and must be sent.
     */
    let lastHistory: ObjectHistory | undefined;
    createEffect(
        () => {
            const current = history();

            return {history: current, objects: current.objects()};
        },
        ({history: current, objects}) => {
            const sourceChanged = current !== lastHistory;
            lastHistory = current;

            if (sourceChanged) {
                syncedObjects = objects;
                clearPending();
                return;
            }

            if (objects === syncedObjects) return;

            pendingSync = objects;
            pendingClient = untrack(() => workspace().connectionClient);

            if (untrack(() => workspace().isBusy())) return;

            syncProperties(current);
        },
    );

    /**
     * Retries a queued edit once the connection transition settled.
     *
     * The compute only tracks the busy flag; the apply callback is untracked
     * and starts the sync imperatively. A pending edit from another client is
     * dropped here because that client has been retired.
     */
    createEffect(
        () => isWorkspaceBusy(),
        busy => {
            if (busy || disposed || pendingSync === undefined) return;

            if (pendingClient !== untrack(() => workspace().connectionClient)) {
                clearPending();
                return;
            }

            syncProperties(history());
        },
    );

    return {history, error: syncError, retrySync};
};
