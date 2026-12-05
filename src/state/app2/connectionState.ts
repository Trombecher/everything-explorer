import type {Accessor} from "solid-js";
import {createStore, markRaw} from "solid-js";

import * as backend from "@/backend/api";
import {ConnectionClient} from "@/connect";

/**
 * A connection client is a service object, not reactive data. Keeping it raw
 * preserves its identity (it is used as a `WeakMap` key and compared with
 * `===`) and avoids proxying every method call.
 */
markRaw(ConnectionClient);

/**
 * A local knowledge base file.
 *
 * Instances are immutable. Every change returns a new instance, so a
 * `ConnectionState` can never contain a connection that was edited in place.
 */
export class LocalConnection {
    public constructor(
        public readonly name: string,
        public readonly filePath: string,
    ) {}

    public withName(newName: string) {
        if (newName === this.name) return this;

        return new LocalConnection(newName, this.filePath);
    }
}

/**
 * A knowledge base served over HTTP(S).
 *
 * Instances are immutable. See {@link LocalConnection}.
 */
export class RemoteConnection {
    public constructor(
        public readonly name: string,
        public readonly url: string,
    ) {}

    public withName(newName: string) {
        if (newName === this.name) return this;

        return new RemoteConnection(newName, this.url);
    }
}

export type Connection = LocalConnection | RemoteConnection;

export const isLocalConnection = (
    connection: Connection,
): connection is LocalConnection => connection instanceof LocalConnection;

export const isRemoteConnection = (
    connection: Connection,
): connection is RemoteConnection => connection instanceof RemoteConnection;

/**
 * A stable identity for a connection.
 *
 * The URI is unique by invariant, so it can be used as a key for state that
 * belongs to one knowledge base (search text, cached validation, …). Unlike an
 * index, the key survives insertions and removals of other connections.
 *
 * The tag prevents a local file path and a remote URL with the same text from
 * being treated as the same connection.
 */
export const connectionKey = (connection: Connection): string =>
    isLocalConnection(connection)
        ? `local:${connection.filePath}`
        : `remote:${connection.url}`;

/**
 * The complete connection state of the app.
 *
 * Invariants:
 *
 * - `connections` contains no two connections with the same
 *   {@link connectionKey}.
 * - If `lastUsedConnectionIndex` is defined, it is a safe non-negative integer
 *   and a valid index into `connections`.
 * - If `connectionClient` is defined, `lastUsedConnectionIndex` is defined. A
 *   connection client without a remembered connection could not be displayed or
 *   reconnected.
 *
 * `ConnectionState` deliberately keeps the active client and the remembered
 * index together: they are changed by the same asynchronous operation and
 * separating them would allow a state where the UI is connected to one
 * connection but highlights another.
 *
 * `connectionClient` is runtime-only. It is never serialized.
 */
export class ConnectionState {
    /**
     * Creates a state if-and-only-if all invariants hold.
     *
     * This factory is for values the app produces itself. Use {@link restore}
     * for untrusted data (for example, data loaded from disk), where an invalid
     * input should be repaired instead of throwing the whole state away.
     */
    public static create(
        connectionClient: ConnectionClient | undefined,
        connections: readonly Connection[],
        lastUsedConnectionIndex: number | undefined,
    ): ConnectionState | undefined {
        const keys = new Set<string>();

        for (const connection of connections) {
            const key = connectionKey(connection);

            if (keys.has(key)) return undefined;
            keys.add(key);
        }

        if (
            lastUsedConnectionIndex !== undefined
            && (!Number.isSafeInteger(lastUsedConnectionIndex)
                || lastUsedConnectionIndex < 0
                || connections[lastUsedConnectionIndex] === undefined)
        ) {
            return undefined;
        }

        if (
            connectionClient !== undefined
            && lastUsedConnectionIndex === undefined
        ) {
            return undefined;
        }

        return new ConnectionState(
            Object.freeze([...connections]),
            lastUsedConnectionIndex,
            connectionClient,
        );
    }

    /**
     * Restores a state from untrusted data.
     *
     * Duplicate connections are dropped, the remembered connection is resolved
     * by its key (so dropping a duplicate before it cannot silently select a
     * different connection), and an invalid remembered index is forgotten. The
     * restored state is never connected.
     */
    public static restore(
        connections: readonly Connection[],
        lastUsedConnectionIndex: number | undefined,
    ): ConnectionState {
        const remembered =
            lastUsedConnectionIndex !== undefined
            && Number.isSafeInteger(lastUsedConnectionIndex)
            && lastUsedConnectionIndex >= 0
                ? connections[lastUsedConnectionIndex]
                : undefined;

        const unique: Connection[] = [];
        const keys = new Set<string>();

        for (const connection of connections) {
            const key = connectionKey(connection);
            if (keys.has(key)) continue;

            keys.add(key);
            unique.push(connection);
        }

        const rememberedIndex =
            remembered === undefined
                ? undefined
                : unique.findIndex(
                      connection =>
                          connectionKey(connection)
                          === connectionKey(remembered),
                  );

        return new ConnectionState(
            Object.freeze(unique),
            rememberedIndex === -1 ? undefined : rememberedIndex,
            undefined,
        );
    }

    public static empty(): ConnectionState {
        return new ConnectionState(Object.freeze([]), undefined, undefined);
    }

    private constructor(
        public readonly connections: readonly Connection[],
        public readonly lastUsedConnectionIndex: number | undefined,
        public readonly connectionClient: ConnectionClient | undefined,
    ) {}

    public isConnected(): boolean {
        return this.connectionClient !== undefined;
    }

    public connectionAt(connectionIndex: number): Connection | undefined {
        return this.connections[connectionIndex];
    }

    public indexOfConnection(connection: Connection): number | undefined {
        return this.indexOfConnectionKey(connectionKey(connection));
    }

    public indexOfConnectionKey(key: string): number | undefined {
        const index = this.connections.findIndex(
            connection => connectionKey(connection) === key,
        );

        return index === -1 ? undefined : index;
    }

    public lastUsedConnection(): Connection | undefined {
        const index = this.lastUsedConnectionIndex;

        return index === undefined ? undefined : this.connections[index];
    }

    public activeConnection(): Connection | undefined {
        // The "client implies an index" invariant makes this check enough.
        if (this.connectionClient === undefined) return undefined;

        return this.lastUsedConnection();
    }

    /**
     * Connects to the connection at `connectionIndex`.
     *
     * The caller is responsible for creating the client (spinning up the local
     * server or constructing an HTTP client). This transition only records the
     * result and re-checks the invariants.
     */
    public withActiveConnection(
        connectionIndex: number,
        client: ConnectionClient,
    ): ConnectionState | undefined {
        if (this.connections[connectionIndex] === undefined) return undefined;

        return ConnectionState.create(
            client,
            this.connections,
            connectionIndex,
        );
    }

    /**
     * Disconnects but remembers the last used connection so the sidebar can
     * offer to reconnect to it.
     */
    public withoutActiveConnection(): ConnectionState {
        if (this.connectionClient === undefined) return this;

        return new ConnectionState(
            this.connections,
            this.lastUsedConnectionIndex,
            undefined,
        );
    }

    public withRenamedConnection(
        connectionIndex: number,
        newName: string,
    ): ConnectionState | undefined {
        const connection = this.connections[connectionIndex];
        if (connection === undefined) return undefined;

        const renamed = connection.withName(newName);
        if (renamed === connection) return this;

        return ConnectionState.create(
            this.connectionClient,
            this.connections.map((candidate, index) =>
                index === connectionIndex ? renamed : candidate,
            ),
            this.lastUsedConnectionIndex,
        );
    }

    /**
     * Prepends a connection.
     *
     * Returns `undefined` when the connection is already in the list. Callers
     * that want "add or select the existing one" should look the key up first;
     * an invalid state is never published.
     */
    public withAddedConnection(
        connection: Connection,
    ): ConnectionState | undefined {
        if (this.indexOfConnection(connection) !== undefined) return undefined;

        const lastUsedConnectionIndex =
            this.lastUsedConnectionIndex === undefined
                ? undefined
                : this.lastUsedConnectionIndex + 1;

        return ConnectionState.create(
            this.connectionClient,
            Object.freeze([connection, ...this.connections]),
            lastUsedConnectionIndex,
        );
    }

    /**
     * Removes a connection.
     *
     * Removing the active connection also drops the active client. Stopping a
     * local server is the caller's job: the state itself cannot await.
     */
    public withRemovedConnection(
        connectionIndex: number,
    ): ConnectionState | undefined {
        if (this.connections[connectionIndex] === undefined) return undefined;

        const lastUsed = this.lastUsedConnectionIndex;

        let nextLastUsed: number | undefined;
        let client = this.connectionClient;

        if (lastUsed === connectionIndex) {
            nextLastUsed = undefined;
            client = undefined;
        } else if (lastUsed !== undefined && lastUsed > connectionIndex) {
            nextLastUsed = lastUsed - 1;
        } else {
            nextLastUsed = lastUsed;
        }

        return ConnectionState.create(
            client,
            this.connections.filter((_, index) => index !== connectionIndex),
            nextLastUsed,
        );
    }
}

/**
 * The reactive connection module.
 *
 * The class instance lives in one store, so every reader sees the same
 * fine-grained transitions. Asynchronous operations (starting a local server,
 * switching connections) live here rather than on {@link ConnectionState}: they
 * must re-read the current state after an `await`, because the class instance
 * they started from is only a snapshot.
 */
export type ConnectionStateStore = {
    /**
     * The reactive state. Treat it as read-only; use the methods below to
     * transition it. The store only publishes states that passed
     * {@link ConnectionState.create}.
     */
    readonly state: ConnectionState;

    readonly list: Accessor<readonly Connection[]>;
    readonly connectionClient: Accessor<ConnectionClient | undefined>;
    readonly lastUsedConnectionIndex: Accessor<number | undefined>;

    isConnected(): boolean;
    activeConnection(): Connection | undefined;
    lastUsedConnection(): Connection | undefined;

    /**
     * Returns the connection at the given index.
     *
     * Throws for an invalid index. This is a programmer error, not a state
     * transition that can be rejected.
     */
    connection(connectionIndex: number): Connection;

    indexOfConnectionKey(key: string): number | undefined;

    /**
     * Connects to the connection at the given index.
     *
     * Local connections ask the Tauri backend to serve the file, which may
     * switch the backend's currently served knowledge base. Concurrent calls
     * are serialized by a generation counter: only the latest call may publish
     * its client.
     */
    connect(connectionIndex: number): Promise<void>;

    disconnect(): Promise<void>;

    tryReconnectToLocalServer(): Promise<void>;

    /**
     * Adds a connection at the beginning of the list, unless it is already
     * present.
     *
     * @returns The index of the added or existing connection.
     */
    addConnection(connection: Connection): number;

    /**
     * Removes the connection at the given index. If it is the active
     * connection, the app disconnects (and stops a local server) first.
     */
    removeConnection(connectionIndex: number): Promise<void>;

    setConnectionName(connectionIndex: number, newName: string): void;

    /**
     * A state value for persistence. The runtime `connectionClient` is absent,
     * because a client is never restored from disk.
     */
    snapshot(): ConnectionState;
};

export const createConnectionState = (
    initial: ConnectionState = ConnectionState.empty(),
): ConnectionStateStore => {
    const [state, setState] = createStore(initial);

    /**
     * Cancels a pending operation. Every asynchronous operation increments it
     * before waiting and checks it after; a newer intent therefore wins even if
     * an older backend call resolves later.
     */
    let generation = 0;

    /**
     * Serializes connection operations.
     *
     * The backend has one embedded server, so `servePath`, `stopServer` and a
     * reconnect must not interleave. The queue also makes "connect then
     * disconnect" stop the server that the connect eventually started, instead
     * of stopping nothing and leaving a server behind.
     */
    let operationQueue: Promise<unknown> = Promise.resolve();

    const runExclusive = <T>(operation: () => Promise<T>): Promise<T> => {
        const result = operationQueue.then(operation, operation);

        // The queue itself must not become rejected; callers see the error on
        // the returned promise.
        operationQueue = result.then(
            () => undefined,
            () => undefined,
        );

        return result;
    };

    const connection = (connectionIndex: number): Connection => {
        const value = state.connections[connectionIndex];
        if (value === undefined) {
            throw new Error(`invalid connection index ${connectionIndex}`);
        }

        return value;
    };

    const publishClient = (key: string, client: ConnectionClient) => {
        setState(current => {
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
            // Even a failed server shutdown must not leave the UI believing it
            // is still connected to a server that may be gone.
            setState(current => current.withoutActiveConnection());
        }
    };

    const connect = (connectionIndex: number): Promise<void> => {
        const selected = connection(connectionIndex);
        const key = connectionKey(selected);

        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation) return;

            // The list may have changed while this operation waited. Resolve
            // the connection by key instead of reusing the old index.
            const currentIndex = state.indexOfConnectionKey(key);
            if (currentIndex === undefined) return;

            const current = state.connections[currentIndex];
            if (current === undefined) return;

            if (isLocalConnection(current)) {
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

    const tryReconnectToLocalServer = (): Promise<void> => {
        if (!backend.isApp()) {
            console.warn("`tryReconnectToLocalServer` called when not in app");
            return Promise.resolve();
        }

        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation || state.isConnected()) return;

            const port = await backend.serverIsRunningOnPort();
            if (request !== generation || port === null) return;

            const client = new ConnectionClient(`http://localhost:${port}`);

            // `servingPath` is only available once a server runs. A reconnect
            // without it would add an unidentifiable connection.
            const servingPath = await client.servingPath();
            if (request !== generation) return;

            setState(current => {
                const existingIndex = current.connections.findIndex(
                    candidate =>
                        isLocalConnection(candidate)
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

    const addConnection = (value: Connection): number => {
        const existingIndex = state.indexOfConnection(value);

        // Duplicates are invalid. Report the existing connection instead of
        // silently adding a second row for the same knowledge base.
        if (existingIndex !== undefined) return existingIndex;

        setState(current => current.withAddedConnection(value) ?? current);

        return 0;
    };

    const setConnectionName = (
        connectionIndex: number,
        newName: string,
    ): void => {
        setState(
            current =>
                current.withRenamedConnection(connectionIndex, newName)
                ?? current,
        );
    };

    const removeConnection = (connectionIndex: number): Promise<void> => {
        const key = connectionKey(connection(connectionIndex));
        const request = ++generation;

        return runExclusive(async () => {
            if (request !== generation) return;

            const currentIndex = state.indexOfConnectionKey(key);
            if (currentIndex === undefined) return;

            const wasActive =
                state.lastUsedConnectionIndex === currentIndex
                && state.isConnected();

            let disconnectError: unknown;

            if (wasActive) {
                try {
                    await stopServerAndClear();
                } catch (cause) {
                    // Removing the row is still useful; the caller decides
                    // whether the shutdown failure should be shown.
                    disconnectError = cause;
                }
            }

            setState(current => {
                const index = current.indexOfConnectionKey(key);

                return index === undefined
                    ? current
                    : (current.withRemovedConnection(index) ?? current);
            });

            if (disconnectError !== undefined) throw disconnectError;
        });
    };

    return {
        state,

        list: () => state.connections,
        connectionClient: () => state.connectionClient,
        lastUsedConnectionIndex: () => state.lastUsedConnectionIndex,

        isConnected: () => state.connectionClient !== undefined,
        activeConnection: () => state.activeConnection(),
        lastUsedConnection: () => state.lastUsedConnection(),
        connection,

        indexOfConnectionKey: key => state.indexOfConnectionKey(key),

        connect,
        disconnect,
        tryReconnectToLocalServer,

        addConnection,
        removeConnection,
        setConnectionName,

        snapshot: () =>
            ConnectionState.restore(
                state.connections,
                state.lastUsedConnectionIndex,
            ),
    };
};
