import {createContext, useContext} from "solid-js";

import * as backend from "@/backend/api";
import {ConnectionClient} from "@/connect";
import {
    isRequestFailure,
    requestFailureDetail,
    type RequestFailure,
} from "@/connect/errors";
import {
    type Connection,
    type Workspace,
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    InvalidWorkspace,
    LocalConnection,
    PageType,
    connectionKey,
    isCurrentPageError,
} from "@/state/app";
import type {SignalStateHandle} from "@/state/app";
import type {TabPageRuntimes} from "@/ui/tabPages/tabPageRuntimes";
import {assertNever, errorMessage} from "@/util";

/**
 * An expected failure of a connection operation.
 *
 * The operations are triggered from event handlers, so a failure is a resolved
 * value instead of a rejection. `NotInApp` covers operations that require the
 * desktop backend, `ConnectionDoesNotExist` covers an index that no longer
 * refers to a connection, `BackendRequestFailed` wraps a rejected Tauri command
 * and `ServingPathFailed` carries the request failure of the server probe.
 */
export namespace ConnectionOperationFailure {
    export const NotInApp = Symbol();
    export const BackendRequestFailed = Symbol();
    export const ServingPathFailed = Symbol();
}

export type ConnectionOperationFailure =
    | typeof ConnectionOperationFailure.NotInApp
    | typeof ConnectionDoesNotExist
    | {
          readonly kind: typeof ConnectionOperationFailure.BackendRequestFailed;
          readonly cause: unknown;
      }
    | {
          readonly kind: typeof ConnectionOperationFailure.ServingPathFailed;
          readonly failure: RequestFailure;
      };

/**
 * Formats a connection-operation failure as a technical detail for display.
 *
 * Like `requestFailureDetail`, this is not a user-facing phrase: the view shows
 * it under a translated title.
 */
export const describeConnectionOperationFailure = (
    failure: ConnectionOperationFailure,
): string => {
    if (failure === ConnectionOperationFailure.NotInApp) {
        return "this operation requires the desktop app";
    }

    if (failure === ConnectionDoesNotExist) {
        return "the connection does not exist";
    }

    switch (failure.kind) {
        case ConnectionOperationFailure.BackendRequestFailed:
            return `the backend request failed: ${errorMessage(failure.cause)}`;
        case ConnectionOperationFailure.ServingPathFailed:
            return `the path of the local server could not be read: ${requestFailureDetail(
                failure.failure,
            )}`;
        default:
            return assertNever(failure);
    }
};

export type ConnectionOperations = {
    connect(
        connectionIndex: number,
    ): Promise<void | ConnectionOperationFailure>;
    disconnect(): Promise<void | ConnectionOperationFailure>;
    remove(connectionIndex: number): Promise<void | ConnectionOperationFailure>;
    add(connection: Connection): number;
    rename(connectionIndex: number, newName: string): void;
    tryReconnectToLocalServer(): Promise<void | ConnectionOperationFailure>;
};

/**
 * The tab page runtime registry the connection operations need on removal.
 *
 * It is passed in instead of being read from its context because the component
 * that creates the operations also provides that context, and a context is only
 * visible to descendants.
 */
export type ConnectionOperationsTabPages = {
    readonly tabPageRuntimes: TabPageRuntimes;
};

/**
 * Creates the imperative connection operations.
 *
 * This is deliberately outside the state modules: it owns the backend calls,
 * the operation queue and the generation counter that prevents stale async
 * results from publishing a client. Every mutation still goes through the
 * workspace setter and returns a new immutable `Workspace`.
 */
export const createConnectionOperations = (
    [workspace, setWorkspace]: SignalStateHandle<Workspace>,
    {tabPageRuntimes}: ConnectionOperationsTabPages,
): ConnectionOperations => {
    let generation = 0;
    let operationQueue: Promise<unknown> = Promise.resolve();

    const runExclusive = <T>(operation: () => Promise<T>): Promise<T> => {
        const result = operationQueue.then(operation, operation);

        operationQueue = result.then(
            () => undefined,
            () => undefined,
        );

        return result;
    };

    const connection = (
        connectionIndex: number,
    ): Connection | typeof ConnectionDoesNotExist => {
        const value = workspace().connections[connectionIndex];

        return value === undefined ? ConnectionDoesNotExist : value;
    };

    const publishClient = (key: string, client: ConnectionClient) => {
        setWorkspace(current => {
            const currentIndex = current.indexOfConnectionKey(key);
            if (currentIndex === undefined) return current;

            const next = current.withActiveConnection(currentIndex, client);

            if (next === ConnectionDoesNotExist) {
                // Proven unreachable: `currentIndex` came from this state.
                throw new Error("there is a bug in publishClient (!)");
            }

            return next;
        });
    };

    /**
     * Disconnects the active connection, falling back to Home when the current
     * page is not valid without a connection.
     */
    const disconnectWorkspace = (current: Workspace): Workspace => {
        const disconnected = current.withoutActiveConnection();
        if (disconnected !== InvalidWorkspace) return disconnected;

        const home = current.withCurrentPage({type: PageType.Home});
        if (isCurrentPageError(home)) {
            // Proven unreachable: Home is a fixed page that requires no
            // connection.
            throw new Error(
                "there is a bug in disconnectWorkspace; Home requires no connection (!)",
            );
        }

        const disconnectedFromHome = home.withoutActiveConnection();
        if (disconnectedFromHome === InvalidWorkspace) {
            // Proven unreachable: Home is valid while disconnected.
            throw new Error(
                "there is a bug in disconnectWorkspace; Home is valid without a connection (!)",
            );
        }

        return disconnectedFromHome;
    };

    const stopServerAndClear = async (): Promise<
        ConnectionOperationFailure | undefined
    > => {
        let failure: ConnectionOperationFailure | undefined;

        if (backend.isApp()) {
            try {
                await backend.stopServer();
            } catch (cause) {
                failure = {
                    kind: ConnectionOperationFailure.BackendRequestFailed,
                    cause,
                };
            }
        }

        // The active connection is cleared even when stopping the server
        // failed: the client can no longer be used either way. The workspace
        // transition also forgets the connection's displayed tab page; if the
        // current page requires a connection, fall back to Home first.
        setWorkspace(disconnectWorkspace);

        return failure;
    };

    const connect = (
        connectionIndex: number,
    ): Promise<void | ConnectionOperationFailure> => {
        const selected = connection(connectionIndex);
        if (selected === ConnectionDoesNotExist) {
            return Promise.resolve(selected);
        }

        const key = connectionKey(selected);
        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation) return;

            const currentIndex = workspace().indexOfConnectionKey(key);
            if (currentIndex === undefined) return;

            const current = workspace().connections[currentIndex];
            if (current === undefined) return;

            if (current instanceof LocalConnection) {
                if (!backend.isApp()) {
                    return ConnectionOperationFailure.NotInApp;
                }

                let port: number;
                try {
                    port = await backend.servePath(current.filePath);
                } catch (cause) {
                    return {
                        kind: ConnectionOperationFailure.BackendRequestFailed,
                        cause,
                    };
                }

                if (request !== generation) return;

                publishClient(
                    key,
                    new ConnectionClient(`http://localhost:${port}`),
                );

                return;
            }

            if (request !== generation) return;

            publishClient(key, new ConnectionClient(current.url));
        });
    };

    const disconnect = (): Promise<void | ConnectionOperationFailure> => {
        ++generation;

        return runExclusive(stopServerAndClear);
    };

    const add = (value: Connection): number => {
        const existingIndex = workspace().indexOfConnection(value);
        if (existingIndex !== undefined) return existingIndex;

        setWorkspace(current => {
            const next = current.withAddedConnection(value);

            if (next === ConnectionAlreadyExists) return current;

            return next;
        });

        return 0;
    };

    const rename = (connectionIndex: number, newName: string): void => {
        setWorkspace(current => {
            const next = current.withRenamedConnection(
                connectionIndex,
                newName,
            );

            if (next === ConnectionDoesNotExist) return current;

            return next;
        });
    };

    const remove = (
        connectionIndex: number,
    ): Promise<void | ConnectionOperationFailure> => {
        const selected = connection(connectionIndex);
        if (selected === ConnectionDoesNotExist) {
            return Promise.resolve(selected);
        }

        const key = connectionKey(selected);
        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation) return;

            const currentIndex = workspace().indexOfConnectionKey(key);
            if (currentIndex === undefined) return;

            const wasActive =
                workspace().lastUsedConnectionIndex === currentIndex
                && workspace().isConnected();

            let disconnectFailure: ConnectionOperationFailure | undefined;

            if (wasActive) {
                disconnectFailure = await stopServerAndClear();
            }

            // Dispose only this connection's runtimes. Collect the ids before
            // the transition drops the tab pages. `dispose` is idempotent, so
            // this is a no-op for runtimes that the active-client sweep already
            // released.
            const tabPageIds = workspace().tabPageIdsFor(key);

            setWorkspace(current => {
                const index = current.indexOfConnectionKey(key);
                if (index === undefined) return current;

                const next = current.withRemovedConnection(index);

                if (next === ConnectionDoesNotExist) {
                    // Proven unreachable: `index` came from this state.
                    throw new Error("there is a bug in remove (!)");
                }

                if (next === InvalidWorkspace) {
                    // The current page needs a connection, but removing the
                    // connection disconnects it. Show Home in the same
                    // transition so the removal still succeeds.
                    const home = current.withCurrentPage({type: PageType.Home});
                    if (isCurrentPageError(home)) {
                        // Proven unreachable: Home is a fixed page that
                        // requires no connection.

                        throw new Error(
                            "there is a bug in remove; Home requires no connection (!)",
                        );
                    }

                    const retry = home.withRemovedConnection(index);
                    if (retry === InvalidWorkspace) return current;

                    return retry === ConnectionDoesNotExist ? current : retry;
                }

                return next;
            });

            for (const id of tabPageIds) {
                tabPageRuntimes.dispose(id);
            }

            return disconnectFailure;
        });
    };

    const tryReconnectToLocalServer =
        (): Promise<void | ConnectionOperationFailure> => {
            if (!backend.isApp()) {
                return Promise.resolve(ConnectionOperationFailure.NotInApp);
            }

            const request = ++generation;

            return runExclusive(async () => {
                if (request !== generation || workspace().isConnected()) return;

                let port: number | null;
                try {
                    port = await backend.serverIsRunningOnPort();
                } catch (cause) {
                    return {
                        kind: ConnectionOperationFailure.BackendRequestFailed,
                        cause,
                    };
                }

                if (request !== generation || port === null) return;

                const client = new ConnectionClient(`http://localhost:${port}`);
                const servingPath = await client.servingPath();
                if (request !== generation) return;

                if (isRequestFailure(servingPath)) {
                    return {
                        kind: ConnectionOperationFailure.ServingPathFailed,
                        failure: servingPath,
                    };
                }

                setWorkspace(current => {
                    const existingIndex = current.connections.findIndex(
                        candidate =>
                            candidate instanceof LocalConnection
                            && candidate.filePath === servingPath,
                    );

                    if (existingIndex !== -1) {
                        const next = current.withActiveConnection(
                            existingIndex,
                            client,
                        );

                        if (next === ConnectionDoesNotExist) {
                            // Proven unreachable: `existingIndex` came from this
                            // state.
                            throw new Error(
                                "there is a bug in tryReconnectToLocalServer (!)",
                            );
                        }

                        return next;
                    }

                    const added = current.withAddedConnection(
                        new LocalConnection("", servingPath),
                    );

                    if (added === ConnectionAlreadyExists) {
                        // Proven unreachable: no local connection has this path.
                        throw new Error(
                            "there is a bug in tryReconnectToLocalServer (!)",
                        );
                    }

                    const connected = added.withActiveConnection(0, client);

                    if (connected === ConnectionDoesNotExist) {
                        // Proven unreachable: the connection was just prepended.
                        throw new Error(
                            "there is a bug in tryReconnectToLocalServer (!)",
                        );
                    }

                    return connected;
                });
            });
        };

    return {
        connect,
        disconnect,
        remove,
        add,
        rename,
        tryReconnectToLocalServer,
    };
};

export const ConnectionOperationsContext =
    createContext<ConnectionOperations>();

export const useConnectionOperations = () =>
    useContext(ConnectionOperationsContext);
