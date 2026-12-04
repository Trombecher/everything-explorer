import type {DeepReadonly} from "@/util";

import {ConnectionType, type Connection, type InternalAppState} from "./types";

export const connectionsShareURI = (
    connection: DeepReadonly<Connection>,
    connection2: DeepReadonly<Connection>,
): boolean => {
    if (
        connection2.type === ConnectionType.Local
        && connection.type === ConnectionType.Local
    ) {
        return connection.filePath === connection2.filePath;
    }

    if (
        connection.type === ConnectionType.Remote
        && connection2.type === ConnectionType.Remote
    ) {
        return connection.url === connection2.url;
    }

    return false;
};

/**
 * Modifies the given `appState` such that all invariants are good.
 */
export const enforceInvariants = (appState: InternalAppState) => {
    // Filter out doubles. Only mutate when something changed, so that commits
    // for unrelated fields do not touch the connection list (and therefore do
    // not trigger unnecessary persistence writes).
    for (let i = appState.connections.length - 1; i >= 0; i--) {
        const connection = appState.connections[i];
        if (connection === undefined) continue;

        const isDuplicate = appState.connections.some(
            (connection2, j) =>
                j < i && connectionsShareURI(connection, connection2),
        );

        if (isDuplicate) appState.connections.splice(i, 1);
    }

    if (
        appState.lastUsedConnectionIndex !== undefined
        && (!Number.isSafeInteger(appState.lastUsedConnectionIndex)
            || appState.lastUsedConnectionIndex < 0
            || !appState.connections[appState.lastUsedConnectionIndex])
    ) {
        appState.lastUsedConnectionIndex = undefined;
    }
};
