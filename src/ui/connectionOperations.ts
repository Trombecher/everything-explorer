import {createContext, useContext} from "solid-js";

import * as backend from "@/backend/api";
import {ConnectionClient} from "@/connect";
import {
    type Connection,
    type ConnectionState,
    LocalConnection,
    connectionKey,
} from "@/state/app2";
import type {StoreStateHandle} from "@/state/app2";

export type ConnectionOperations = {
    connect(connectionIndex: number): Promise<void>;
    disconnect(): Promise<void>;
    remove(connectionIndex: number): Promise<void>;
    add(connection: Connection): number;
    rename(connectionIndex: number, newName: string): void;
    tryReconnectToLocalServer(): Promise<void>;
};

/**
 * Creates the imperative connection operations.
 *
 * This is deliberately outside the state modules: it owns the backend calls,
 * the operation queue and the generation counter that prevents stale async
 * results from publishing a client. Every mutation still goes through the
 * connection state setter and returns a new immutable `ConnectionState`.
 */
export const createConnectionOperations = ([
    connections,
    setConnections,
]: StoreStateHandle<ConnectionState>): ConnectionOperations => {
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

    const connection = (connectionIndex: number) => {
        const value = connections().connections[connectionIndex];
        if (value === undefined) {
            throw new Error(`invalid connection index ${connectionIndex}`);
        }

        return value;
    };

    const publishClient = (key: string, client: ConnectionClient) => {
        setConnections(current => {
            const currentIndex = current.indexOfConnectionKey(key);

            return currentIndex === undefined
                ? current
                : (current.withActiveConnection(currentIndex, client)
                      ?? current);
        });
    };

    const stopServerAndClear = async () => {
        try {
            if (backend.isApp()) await backend.stopServer();
        } finally {
            setConnections(current => current.withoutActiveConnection());
        }
    };

    const connect = (connectionIndex: number): Promise<void> => {
        const selected = connection(connectionIndex);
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
                    throw new Error(
                        "a local knowledge base can only be opened in the app",
                    );
                }

                const port = await backend.servePath(current.filePath);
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

    const disconnect = (): Promise<void> => {
        ++generation;

        return runExclusive(stopServerAndClear);
    };

    const add = (value: Connection): number => {
        const existingIndex = connections().indexOfConnection(value);
        if (existingIndex !== undefined) return existingIndex;

        setConnections(
            current => current.withAddedConnection(value) ?? current,
        );

        return 0;
    };

    const rename = (connectionIndex: number, newName: string): void => {
        setConnections(
            current =>
                current.withRenamedConnection(connectionIndex, newName)
                ?? current,
        );
    };

    const remove = (connectionIndex: number): Promise<void> => {
        const key = connectionKey(connection(connectionIndex));
        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation) return;

            const currentIndex = connections().indexOfConnectionKey(key);
            if (currentIndex === undefined) return;

            const wasActive =
                connections().lastUsedConnectionIndex === currentIndex
                && connections().isConnected();

            let disconnectError: unknown;

            if (wasActive) {
                try {
                    await stopServerAndClear();
                } catch (cause) {
                    disconnectError = cause;
                }
            }

            setConnections(current => {
                const index = current.indexOfConnectionKey(key);

                return index === undefined
                    ? current
                    : (current.withRemovedConnection(index) ?? current);
            });

            if (disconnectError !== undefined) throw disconnectError;
        });
    };

    const tryReconnectToLocalServer = (): Promise<void> => {
        if (!backend.isApp()) {
            console.warn("`tryReconnectToLocalServer` called when not in app");
            return Promise.resolve();
        }

        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation || connections().isConnected()) return;

            const port = await backend.serverIsRunningOnPort();
            if (request !== generation || port === null) return;

            const client = new ConnectionClient(`http://localhost:${port}`);
            const servingPath = await client.servingPath();
            if (request !== generation) return;

            setConnections(current => {
                const existingIndex = current.connections.findIndex(
                    candidate =>
                        candidate instanceof LocalConnection
                        && candidate.filePath === servingPath,
                );

                if (existingIndex !== -1) {
                    return (
                        current.withActiveConnection(existingIndex, client)
                        ?? current
                    );
                }

                const added = current.withAddedConnection(
                    new LocalConnection("", servingPath),
                );

                return added?.withActiveConnection(0, client) ?? current;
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
