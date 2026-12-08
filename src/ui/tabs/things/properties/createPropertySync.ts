import {
    type Accessor,
    createEffect,
    createSignal,
    onSettled,
    untrack,
} from "solid-js";

import {isRequestFailure, type RequestFailure} from "@/connect/errors";
import {useConnectionState} from "@/context";
import {objectsEqual, type EverythingObject} from "@/model";
import type {Atom} from "@/model/atoms";
import {ObjectHistory} from "@/ui/objects/history";

export const createPropertySync = (
    selectedAtom: () => Atom,
    properties: Accessor<readonly EverythingObject[]>,
) => {
    const [connections] = useConnectionState();

    const clientAndAtom = () => {
        const connectionClient = connections().connectionClient;
        return (
            connectionClient && {connectionClient, selectedAtom: selectedAtom()}
        );
    };

    /**
     * All properties share one selection and one edit history.
     *
     * Selection paths start with the property index, so at most one property
     * can be selected at a time.
     */
    const initialObjects: readonly EverythingObject[] = [];
    const history = new ObjectHistory(initialObjects);

    /**
     * The error of the last failed sync, if the server and the editor still
     * disagree.
     */
    const [syncError, setSyncError] = createSignal<
        RequestFailure | undefined
    >();

    /**
     * The object list that is known to match the server. Used to derive the
     * statements that must be added or removed after every edit.
     */
    let syncedObjects = initialObjects;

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
    const syncProperties = () => {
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
                            if (!disposed) setSyncError(failure);
                            return;
                        }
                    }

                    syncedObjects = target;
                }

                // The server now matches the editor again.
                if (!disposed) setSyncError(undefined);
            } finally {
                syncInProgress = false;

                // An edit that arrived while the failed sync was running is
                // still pending. Try to sync it instead of dropping it.
                if (
                    !disposed
                    && pendingSync !== undefined
                    && pendingSync !== syncedObjects
                ) {
                    syncProperties();
                }
            }
        })();
    };

    /**
     * Retries the failed sync with the current editor state.
     */
    const retrySync = () => {
        if (disposed) return;

        setSyncError(undefined);
        pendingSync = history.objects();
        syncProperties();
    };

    onSettled(() => () => {
        // Stop the loop after its current request. Signal writes are guarded by
        // `disposed`; there is no server-side resource to release here.
        disposed = true;
        pendingSync = undefined;
    });

    createEffect(
        () => properties(),
        loadedProperties => {
            syncedObjects = loadedProperties;
            history.reset(loadedProperties);
            setSyncError(undefined);
        },
    );

    createEffect(
        () => history.objects(),
        objects => {
            pendingSync = objects;
            syncProperties();
        },
        // The reset effect above runs first; without `defer` this effect would
        // sync the pre-reset empty history against the loaded properties and
        // remove them all before re-adding them.
        {defer: true},
    );

    return {history, error: syncError, retrySync};
};
