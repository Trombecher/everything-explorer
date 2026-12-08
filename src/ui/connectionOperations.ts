import {createContext, useContext} from "solid-js";
import type {Accessor} from "solid-js";

import * as backend from "@/backend/api";
import {ConnectionClient} from "@/connect";
import {
    isRequestFailure,
    requestFailureDetail,
    type RequestFailure,
} from "@/connect/errors";
import {
    type Connection,
    type ConnectionState,
    type Documents,
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    LocalConnection,
    connectionKey,
} from "@/state/app";
import type {SignalStateHandle, StoreStateSetter} from "@/state/app";
import type {DocumentRuntimes} from "@/ui/documents/documentRuntimes";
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
 * The document handles the connection operations need on removal.
 *
 * They are passed in instead of being read from their contexts because the
 * component that creates the operations also provides those contexts, and a
 * context is only visible to descendants.
 */
export type ConnectionOperationsDocuments = {
    readonly documents: Accessor<Documents>;
    readonly setDocuments: StoreStateSetter<Documents>;
    readonly documentRuntimes: DocumentRuntimes;
};

/**
 * Creates the imperative connection operations.
 *
 * This is deliberately outside the state modules: it owns the backend calls,
 * the operation queue and the generation counter that prevents stale async
 * results from publishing a client. Every mutation still goes through the
 * connection state setter and returns a new immutable `ConnectionState`.
 */
export const createConnectionOperations = (
    [connections, setConnections]: SignalStateHandle<ConnectionState>,
    {documents, setDocuments, documentRuntimes}: ConnectionOperationsDocuments,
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
        const value = connections().connections[connectionIndex];

        return value === undefined ? ConnectionDoesNotExist : value;
    };

    const publishClient = (key: string, client: ConnectionClient) => {
        setConnections(current => {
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

        // Read the connection before clearing it: `withoutActiveConnection`
        // keeps the remembered index but drops the client, so the state can no
        // longer name an active connection afterwards.
        const active = connections().activeConnection();

        // The active connection is cleared even when stopping the server
        // failed: the client can no longer be used either way.
        setConnections(current => current.withoutActiveConnection());

        // A disconnect must show the document list again on the next connect,
        // while a switch between two connections keeps each connection's
        // remembered document. Forgetting the active document belongs to the
        // disconnect that causes it, not to a reaction to the state change.
        if (active !== undefined) {
            const key = connectionKey(active);

            setDocuments(current => current.withActiveDocument(key, undefined));
        }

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

            const currentIndex = connections().indexOfConnectionKey(key);
            if (currentIndex === undefined) return;

            const current = connections().connections[currentIndex];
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
        const existingIndex = connections().indexOfConnection(value);
        if (existingIndex !== undefined) return existingIndex;

        setConnections(current => {
            const next = current.withAddedConnection(value);

            if (next === ConnectionAlreadyExists) return current;

            return next;
        });

        return 0;
    };

    const rename = (connectionIndex: number, newName: string): void => {
        setConnections(current => {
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

            const currentIndex = connections().indexOfConnectionKey(key);
            if (currentIndex === undefined) return;

            const wasActive =
                connections().lastUsedConnectionIndex === currentIndex
                && connections().isConnected();

            let disconnectFailure: ConnectionOperationFailure | undefined;

            if (wasActive) {
                disconnectFailure = await stopServerAndClear();
            }

            setConnections(current => {
                const index = current.indexOfConnectionKey(key);
                if (index === undefined) return current;

                const next = current.withRemovedConnection(index);

                if (next === ConnectionDoesNotExist) {
                    // Proven unreachable: `index` came from this state.
                    throw new Error("there is a bug in remove (!)");
                }

                return next;
            });

            // Dispose only this connection's runtimes, then drop its documents.
            // `dispose` is idempotent, so this is a no-op for runtimes that the
            // active-client sweep already released.
            for (const id of documents().documentIdsFor(key)) {
                documentRuntimes.dispose(id);
            }

            setDocuments(current => current.withoutConnection(key));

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
                if (request !== generation || connections().isConnected())
                    return;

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

                setConnections(current => {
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
