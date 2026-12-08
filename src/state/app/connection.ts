/**
 * A local knowledge base file.
 *
 * Instances are immutable. Every change returns a new instance, so a connection
 * can never be edited in place.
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
