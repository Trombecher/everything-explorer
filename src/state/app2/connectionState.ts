import * as backend from "@/backend/api";
import {ConnectionClient} from "@/connect";

class LocalConnection {
    public constructor(
        public readonly name: string,
        public readonly filePath: string,
    ) {}

    public withName(newName: string) {
        return new LocalConnection(newName, this.filePath);
    }
}

class RemoteConnection {
    public constructor(
        public readonly name: string,
        public readonly url: string,
    ) {}

    public withName(newName: string) {
        return new RemoteConnection(newName, this.url);
    }
}

type Connection = LocalConnection | RemoteConnection;

class ConnectionState {
    public readonly connectionClient: ConnectionClient | undefined;
    public readonly connections: readonly Connection[];
    private readonly lastUsedConnectionIndex: number | undefined;

    public static create(
        connectionClient: ConnectionClient | undefined,
        connections: readonly Connection[],
        lastUsedConnectionIndex: number | undefined,
    ) {
        // Check invariants

        if (
            lastUsedConnectionIndex !== undefined
            && connections[lastUsedConnectionIndex] === undefined
        )
            return undefined;

        // TODO: check invariant "no double URLs"

        return new ConnectionState(
            connectionClient,
            connections,
            lastUsedConnectionIndex,
        );
    }

    private constructor(
        connectionClient: ConnectionClient | undefined,
        connections: readonly Connection[],
        lastUsedConnectionIndex: number | undefined,
    ) {
        this.connectionClient = connectionClient;
        this.connections = connections;
        this.lastUsedConnectionIndex = lastUsedConnectionIndex;
    }

    public withConnectionName(connectionIndex: number, newName: string) {
        if (this.connections[connectionIndex] === undefined) return;

        // Fast-path
        return new ConnectionState(
            this.connectionClient,
            this.connections.map((connection, i) =>
                i !== connectionIndex
                    ? connection
                    : connection.withName(newName),
            ),
            this.lastUsedConnectionIndex,
        );
    }

    public async connect(
        connectionIndex: number,
    ): Promise<undefined | ConnectionState> {
        const selected = this.connections[connectionIndex];
        if (selected === undefined) return;

        if (selected instanceof LocalConnection) {
            if (!backend.isApp()) {
                return;
            }

            // Spin up the server.
            const port = await backend.servePath(selected.filePath);

            return ConnectionState.create(
                new ConnectionClient(`http://localhost:${port}`),
                this.connections,
                connectionIndex,
            );
        } else {
            // Remote connection -> just connect directly.

            return ConnectionState.create(
                new ConnectionClient(selected.url),
                this.connections,
                connectionIndex,
            );
        }
    }
}
