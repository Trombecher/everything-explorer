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
    type ConnectionId,
    type Workspace,
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    InvalidWorkspace,
    LocalConnection,
    PageType,
    isCurrentPageError,
} from "@/state/app";
import type {SignalStateHandle} from "@/state/app";
import {assertNever, errorMessage} from "@/util";

/**
 * An expected failure of a connection operation.
 *
 * The operations are triggered from event handlers, so a failure is a resolved
 * value instead of a rejection. `NotInApp` covers operations that require the
 * desktop backend, `ConnectionDoesNotExist` covers an id that no longer refers
 * to a connection, `BackendRequestFailed` wraps a rejected Tauri command and
 * `ServingPathFailed` carries the request failure of the server probe.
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
        connectionId: ConnectionId,
    ): Promise<void | ConnectionOperationFailure>;
    disconnect(): Promise<void | ConnectionOperationFailure>;
    remove(
        connectionId: ConnectionId,
    ): Promise<void | ConnectionOperationFailure>;
    add(connection: Connection): ConnectionId;
    rename(connectionId: ConnectionId, newName: string): void;
    tryReconnectToLocalServer(): Promise<void | ConnectionOperationFailure>;
};

/**
 * Creates the imperative connection operations.
 *
 * This is deliberately outside the state modules: it owns the backend calls,
 * the operation queue and the generation counter that prevents stale async
 * results from publishing a client. Every mutation still goes through the
 * workspace setter and returns a new immutable `Workspace`.
 */
export const createConnectionOperations = ([
    workspace,
    setWorkspace,
]: SignalStateHandle<Workspace>): ConnectionOperations => {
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
        connectionId: ConnectionId,
    ): Connection | typeof ConnectionDoesNotExist => {
        const value = workspace().connectionById(connectionId);

        return value === undefined ? ConnectionDoesNotExist : value;
    };

    const publishClient = (
        connectionId: ConnectionId,
        client: ConnectionClient,
    ) => {
        setWorkspace(current => {
            if (current.connectionById(connectionId) === undefined) {
                return current;
            }

            const next = current.withActiveConnection(connectionId, client);

            if (next === ConnectionDoesNotExist) {
                // Proven unreachable: the connection was found above.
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
        connectionId: ConnectionId,
    ): Promise<void | ConnectionOperationFailure> => {
        const selected = connection(connectionId);
        if (selected === ConnectionDoesNotExist) {
            return Promise.resolve(selected);
        }

        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation) return;

            const current = workspace().connectionById(connectionId);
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
                    connectionId,
                    new ConnectionClient(`http://localhost:${port}`),
                );

                return;
            }

            if (request !== generation) return;

            publishClient(connectionId, new ConnectionClient(current.url));
        });
    };

    const disconnect = (): Promise<void | ConnectionOperationFailure> => {
        ++generation;

        return runExclusive(stopServerAndClear);
    };

    const add = (value: Connection): ConnectionId => {
        setWorkspace(current => {
            const next = current.withAddedConnection(value);

            return next === ConnectionAlreadyExists ? current : next;
        });

        return value.id;
    };

    const rename = (connectionId: ConnectionId, newName: string): void => {
        setWorkspace(current => {
            const next = current.withRenamedConnection(connectionId, newName);

            if (next === ConnectionDoesNotExist) return current;

            return next;
        });
    };

    const remove = (
        connectionId: ConnectionId,
    ): Promise<void | ConnectionOperationFailure> => {
        const selected = connection(connectionId);
        if (selected === ConnectionDoesNotExist) {
            return Promise.resolve(selected);
        }

        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation) return;

            const current = workspace().connectionById(connectionId);
            if (current === undefined) return;

            const wasActive =
                workspace().lastUsedConnectionId === connectionId
                && workspace().isConnected();

            let disconnectFailure: ConnectionOperationFailure | undefined;

            if (wasActive) {
                disconnectFailure = await stopServerAndClear();
            }

            setWorkspace(currentWorkspace => {
                if (
                    currentWorkspace.connectionById(connectionId) === undefined
                ) {
                    return currentWorkspace;
                }

                const next =
                    currentWorkspace.withRemovedConnection(connectionId);

                if (next === ConnectionDoesNotExist) {
                    // Proven unreachable: the connection was found above.
                    throw new Error("there is a bug in remove (!)");
                }

                if (next === InvalidWorkspace) {
                    // The current page needs a connection, but removing the
                    // connection disconnects it. Show Home in the same
                    // transition so the removal still succeeds.
                    const home = currentWorkspace.withCurrentPage({
                        type: PageType.Home,
                    });
                    if (isCurrentPageError(home)) {
                        // Proven unreachable: Home is a fixed page that
                        // requires no connection.

                        throw new Error(
                            "there is a bug in remove; Home requires no connection (!)",
                        );
                    }

                    const retry = home.withRemovedConnection(connectionId);
                    if (retry === InvalidWorkspace) return currentWorkspace;

                    return retry === ConnectionDoesNotExist
                        ? currentWorkspace
                        : retry;
                }

                return next;
            });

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
                    const existing = current.connections.find(
                        candidate =>
                            candidate instanceof LocalConnection
                            && candidate.filePath === servingPath,
                    );

                    if (existing !== undefined) {
                        const next = current.withActiveConnection(
                            existing.id,
                            client,
                        );

                        if (next === ConnectionDoesNotExist) {
                            // Proven unreachable: `existing` came from this
                            // state.
                            throw new Error(
                                "there is a bug in tryReconnectToLocalServer (!)",
                            );
                        }

                        return next;
                    }

                    const connection = LocalConnection.create("", servingPath);
                    const added = current.withAddedConnection(connection);

                    if (added === ConnectionAlreadyExists) {
                        // Proven unreachable: no local connection has this path.
                        throw new Error(
                            "there is a bug in tryReconnectToLocalServer (!)",
                        );
                    }

                    const connected = added.withActiveConnection(
                        connection.id,
                        client,
                    );

                    if (connected === ConnectionDoesNotExist) {
                        // Proven unreachable: the connection was just added.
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
