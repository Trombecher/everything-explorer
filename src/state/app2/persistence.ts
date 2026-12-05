import type {InternalAppState} from "@/state/app/types";
import {ConnectionType} from "@/state/app/types";

import {Clipboard} from "./clipboardState";
import {
    ConnectionState,
    LocalConnection,
    RemoteConnection,
} from "./connectionState";
import type {AppModules, InitialAppModules} from "./index";
import {Navigation} from "./navigationState";
import {Preferences} from "./preferencesState";

/**
 * The parts of {@link AppModules} that are written to disk.
 *
 * Keep this list explicit: runtime-only state (the active client, search text,
 * validation, browser language) must never be serialized.
 */
export type PersistedAppModules = {
    readonly connections: ConnectionState;
    readonly preferences: Preferences;
    readonly clipboard: Clipboard;
};

/**
 * Converts the current modules into the old internal app state shape.
 *
 * The old `serializeAppState`/`deserializeAppState` functions can then be
 * reused while the UI migrates module by module. Once all consumers use `app2`,
 * this adapter can be replaced by one serializer per module.
 */
export const toInternalAppState = (
    modules: PersistedAppModules,
    currentTab: InternalAppState["currentTab"],
): InternalAppState => ({
    languageSetting: modules.preferences.languageSetting,
    currentTab,
    connections: modules.connections.connections.map(connection =>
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
    themeSetting: modules.preferences.themeSetting,
    lastUsedConnectionIndex: modules.connections.lastUsedConnectionIndex,
    clipboard: modules.clipboard.slots.map(slot => ({
        name: slot.name,
        object: slot.object,
    })),
});

/**
 * Builds initial modules from the old internal app state.
 *
 * The connection state is restored (not created strictly), so stored duplicate
 * connections and invalid remembered indices are repaired instead of throwing
 * away all connections.
 */
export const fromInternalAppState = (
    state: InternalAppState,
): InitialAppModules => {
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

/**
 * Extracts exactly the persisted modules from a composition root.
 *
 * The returned values are the live stores, not snapshots. A persistence effect
 * should read the fields it serializes so that it tracks them.
 */
export const persistedModules = (modules: AppModules): PersistedAppModules => ({
    connections: modules.connections.state,
    preferences: modules.preferences.state,
    clipboard: modules.clipboard.state,
});
