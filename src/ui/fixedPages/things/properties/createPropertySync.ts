import {
    type Accessor,
    createEffect,
    createMemo,
    createSignal,
    onSettled,
    untrack,
} from "solid-js";

import {isRequestFailure, type RequestFailure} from "@/connect/errors";
import {useWorkspaceState} from "@/context";
import {objectsEqual, type EverythingObject} from "@/model";
import type {Atom} from "@/model/atoms";
import {ObjectHistory} from "@/ui/objects/history";

export const createPropertySync = (
    selectedAtom: () => Atom,
    properties: Accessor<readonly EverythingObject[]>,
) => {
    const [workspace] = useWorkspaceState();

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
     */
    const history = createMemo(() => new ObjectHistory(properties()));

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
    let syncInProgress = false;

    /**
     * Set by the component cleanup. The loop checks it after every await and
     * stops without writing signals, so a late response from a disposed panel
     * cannot resurrect the sync or show an error.
     */
    let disposed = false;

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
            pendingSync = undefined;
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
                    const add = target.filter(
                        object =>
                            !previous.some(other =>
                                objectsEqual(other, object),
                            ),
                    );
                    const remove = previous.filter(
                        object =>
                            !target.some(other => objectsEqual(other, object)),
                    );

                    if (add.length > 0 || remove.length > 0) {
                        const failure = await connectionClient.changeStatements(
                            selectedAtom,
                            {add, remove},
                        );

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
        syncProperties(current);
    };

    onSettled(() => () => {
        // Stop the loop after its current request. Signal writes are guarded by
        // `disposed`; there is no server-side resource to release here.
        disposed = true;
        pendingSync = undefined;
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
                pendingSync = undefined;
                return;
            }

            if (objects === syncedObjects) return;

            pendingSync = objects;
            syncProperties(current);
        },
    );

    return {history, error: syncError, retrySync};
};
