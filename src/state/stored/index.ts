import {ConnectionState} from "@/state/app2/connectionState";
import type {InitialAppStates} from "@/state/app2/initialStates";

import * as v1 from "./v1";
import type {PersistedAppStates} from "./v1";

export type {PersistedAppStates} from "./v1";

const CURRENT_VERSION = "1";

export type StoredAppState = {
    version: typeof CURRENT_VERSION;
} & v1.StoredAppState;

const storedVersion = (stored: unknown): unknown => {
    if (typeof stored !== "object" || stored === null) return undefined;

    return (stored as {version?: unknown}).version;
};

/**
 * Converts versioned stored app state into the initial app states.
 *
 * Falls back to an empty connection state if the version is unknown or the
 * stored value is invalid. The provider fills in the remaining defaults.
 */
export const deserializeAppState = (stored: unknown): InitialAppStates => {
    switch (storedVersion(stored)) {
        case "1":
            return v1.deserializeAppState(stored);
        default:
            return {connectionState: ConnectionState.empty()};
    }
};

/**
 * Converts the current app states into the current versioned stored
 * representation.
 */
export const serializeAppState = (
    state: PersistedAppStates,
): StoredAppState => ({
    version: CURRENT_VERSION,
    ...v1.serializeAppState(state),
});

export const localStorageAppStateKey = "appState";
