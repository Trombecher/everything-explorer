import {createContext, useContext} from "solid-js";

import type {ConnectionClient} from "@/connect";

import type {SignalStateHandle} from "./stateHandle";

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
 * The connection index/key does not refer to a connection.
 */
export const ConnectionDoesNotExist = Symbol();

/**
 * A connection with the same key is already present.
 */
export const ConnectionAlreadyExists = Symbol();

/**
 * The value would violate a {@link ConnectionState} invariant.
 */
export const InvalidConnectionState = Symbol();

/**
 * Every reason a {@link ConnectionState} transition can be rejected.
 */
export type ConnectionStateError =
    | typeof ConnectionDoesNotExist
    | typeof ConnectionAlreadyExists
    | typeof InvalidConnectionState;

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
    ): ConnectionState | ConnectionStateError {
        const keys = new Set<string>();

        for (const connection of connections) {
            const key = connectionKey(connection);

            if (keys.has(key)) return ConnectionAlreadyExists;
            keys.add(key);
        }

        if (
            lastUsedConnectionIndex !== undefined
            && (!Number.isSafeInteger(lastUsedConnectionIndex)
                || lastUsedConnectionIndex < 0
                || connections[lastUsedConnectionIndex] === undefined)
        ) {
            return ConnectionDoesNotExist;
        }

        if (
            connectionClient !== undefined
            && lastUsedConnectionIndex === undefined
        ) {
            return InvalidConnectionState;
        }

        return new ConnectionState(
            [...connections],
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
            unique,
            rememberedIndex === -1 ? undefined : rememberedIndex,
            undefined,
        );
    }

    public static empty(): ConnectionState {
        return new ConnectionState([], undefined, undefined);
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
    ): ConnectionState | typeof ConnectionDoesNotExist {
        if (this.connections[connectionIndex] === undefined) {
            return ConnectionDoesNotExist;
        }

        const next = ConnectionState.create(
            client,
            this.connections,
            connectionIndex,
        );

        if (
            next === ConnectionAlreadyExists
            || next === ConnectionDoesNotExist
            || next === InvalidConnectionState
        ) {
            // Proven unreachable: `this` satisfies the no-duplicate invariant,
            // `connectionIndex` is an existing array index, and a client was
            // supplied together with that index.
            throw new Error("there is a bug in ConnectionState (!)");
        }

        return next;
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
    ): ConnectionState | typeof ConnectionDoesNotExist {
        const connection = this.connections[connectionIndex];
        if (connection === undefined) {
            return ConnectionDoesNotExist;
        }

        const renamed = connection.withName(newName);
        if (renamed === connection) return this;

        const next = ConnectionState.create(
            this.connectionClient,
            this.connections.map((candidate, index) =>
                index === connectionIndex ? renamed : candidate,
            ),
            this.lastUsedConnectionIndex,
        );

        if (
            next === ConnectionAlreadyExists
            || next === ConnectionDoesNotExist
            || next === InvalidConnectionState
        ) {
            // Proven unreachable: renaming preserves the connection key, the
            // list keeps its length, and `this` satisfies the no-duplicate,
            // remembered-index and client invariants.
            throw new Error("there is a bug in ConnectionState (!)");
        }

        return next;
    }

    /**
     * Prepends a connection.
     *
     * Returns {@link ConnectionAlreadyExists} when the connection is already in
     * the list. Callers that want "add or select the existing one" should look
     * the key up first; an invalid state is never published.
     */
    public withAddedConnection(
        connection: Connection,
    ): ConnectionState | typeof ConnectionAlreadyExists {
        if (this.indexOfConnection(connection) !== undefined) {
            return ConnectionAlreadyExists;
        }

        const lastUsedConnectionIndex =
            this.lastUsedConnectionIndex === undefined
                ? undefined
                : this.lastUsedConnectionIndex + 1;

        const next = ConnectionState.create(
            this.connectionClient,
            [connection, ...this.connections],
            lastUsedConnectionIndex,
        );

        if (
            next === ConnectionAlreadyExists
            || next === ConnectionDoesNotExist
            || next === InvalidConnectionState
        ) {
            // Proven unreachable: the duplicate was rejected above, the
            // remembered index is shifted by the prepended connection, and a
            // client always comes with a remembered index.
            throw new Error("there is a bug in ConnectionState (!)");
        }

        return next;
    }

    /**
     * Removes a connection.
     *
     * Removing the active connection also drops the active client. Stopping a
     * local server is the caller's job: the state itself cannot await.
     */
    public withRemovedConnection(
        connectionIndex: number,
    ): ConnectionState | typeof ConnectionDoesNotExist {
        if (this.connections[connectionIndex] === undefined) {
            return ConnectionDoesNotExist;
        }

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

        const next = ConnectionState.create(
            client,
            this.connections.filter((_, index) => index !== connectionIndex),
            nextLastUsed,
        );

        if (
            next === ConnectionAlreadyExists
            || next === ConnectionDoesNotExist
            || next === InvalidConnectionState
        ) {
            // Proven unreachable: removing cannot introduce duplicates, the
            // remembered index is adjusted for the removal, and the client is
            // cleared when its connection is removed.
            throw new Error("there is a bug in ConnectionState (!)");
        }

        return next;
    }
}

/**
 * The accessor/setter pair for the connection state.
 *
 * The value is held in a signal rather than a store: the transitions always
 * produce a whole new immutable `ConnectionState`, and the state is small
 * enough that re-running its readers on change is cheaper and simpler than
 * mirroring the transitions into a store draft.
 *
 * There is intentionally no module-level store wrapper or action object:
 * consumers read the current value and return the next immutable
 * `ConnectionState` themselves.
 */
export const ConnectionStateContext =
    createContext<SignalStateHandle<ConnectionState>>();

export const useConnectionState = () => useContext(ConnectionStateContext);

/**
 * The key of the connected knowledge base, or `undefined` while disconnected.
 */
export const activeConnectionKey = (
    state: ConnectionState,
): string | undefined => {
    const connection = state.activeConnection();

    return connection === undefined ? undefined : connectionKey(connection);
};
