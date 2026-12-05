import type {InternalAppState} from "@/state/app/types";
import {ConnectionType} from "@/state/app/types";

import {Clipboard} from "./clipboardState";
import {
    ConnectionState,
    LocalConnection,
    RemoteConnection,
} from "./connectionState";
import type {InitialAppStates} from "./initialStates";
import {Navigation} from "./navigationState";
import {Preferences} from "./preferencesState";

/**
 * The parts of the app state that are written to disk.
 *
 * Keep this list explicit: runtime-only state (the active client, search text,
 * validation, panel sizes, browser language) must never be serialized.
 */
export type PersistedAppStates = {
    readonly connectionState: ConnectionState;
    readonly preferences: Preferences;
    readonly clipboard: Clipboard;
};

/**
 * Converts the current states into the old internal app state shape.
 *
 * The old `serializeAppState`/`deserializeAppState` functions can then be
 * reused while the UI migrates module by module. Once all consumers use `app2`,
 * this adapter can be replaced by one serializer per module.
 */
export const toInternalAppState = (
    states: PersistedAppStates,
    currentTab: InternalAppState["currentTab"],
): InternalAppState => ({
    languageSetting: states.preferences.languageSetting,
    currentTab,
    connections: states.connectionState.connections.map(connection =>
        connection instanceof LocalConnection
            ? {
                  type: ConnectionType.Local,
                  filePath: connection.filePath,
                  name: connection.name,
              }
            : {
                  type: ConnectionType.Remote,
                  url: connection.url,
                  name: connection.name,
              },
    ),
    themeSetting: states.preferences.themeSetting,
    lastUsedConnectionIndex: states.connectionState.lastUsedConnectionIndex,
    clipboard: states.clipboard.slots.map(slot => ({
        name: slot.name,
        object: slot.object,
    })),
});

/**
 * Builds initial states from the old internal app state.
 *
 * The connection state is restored (not created strictly), so stored duplicate
 * connections and invalid remembered indices are repaired instead of throwing
 * away all connections.
 */
export const fromInternalAppState = (
    state: InternalAppState,
): InitialAppStates => {
    const connections = state.connections.map(connection =>
        connection.type === ConnectionType.Local
            ? new LocalConnection(connection.name, connection.filePath)
            : new RemoteConnection(connection.name, connection.url),
    );

    return {
        connectionState: ConnectionState.restore(
            connections,
            state.lastUsedConnectionIndex,
        ),
        preferences: new Preferences(state.languageSetting, state.themeSetting),
        navigation: new Navigation(state.currentTab, false),
        clipboard: Clipboard.restore(state.clipboard),
    };
};
