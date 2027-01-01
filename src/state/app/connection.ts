import {generateId, type Id} from "@/state/id";

export type ConnectionId = Id;

/**
 * A local knowledge base file.
 *
 * Instances are immutable. Every change returns a new instance, so a connection
 * can never be edited in place.
 */
export class LocalConnection {
    public static create(name: string, filePath: string): LocalConnection {
        return new LocalConnection(generateId(), name, filePath);
    }

    public constructor(
        public readonly id: ConnectionId,
        public readonly name: string,
        public readonly filePath: string,
    ) {}

    public withName(newName: string) {
        if (newName === this.name) return this;

        return new LocalConnection(this.id, newName, this.filePath);
    }
}

/**
 * A knowledge base served over HTTP(S).
 *
 * Instances are immutable. See {@link LocalConnection}.
 */
export class RemoteConnection {
    public static create(name: string, url: string): RemoteConnection {
        return new RemoteConnection(generateId(), name, url);
    }

    public constructor(
        public readonly id: ConnectionId,
        public readonly name: string,
        public readonly url: string,
    ) {}

    public withName(newName: string) {
        if (newName === this.name) return this;

        return new RemoteConnection(this.id, newName, this.url);
    }
}

export type Connection = LocalConnection | RemoteConnection;

export const isLocalConnection = (
    connection: Connection,
): connection is LocalConnection => connection instanceof LocalConnection;

export const isRemoteConnection = (
    connection: Connection,
): connection is RemoteConnection => connection instanceof RemoteConnection;

export const connectionPath = (connection: Connection) =>
    connection instanceof LocalConnection
        ? connection.filePath
        : connection.url;
