import {ConnectionState} from "@/state/app/connectionState";
import type {InitialAppStates} from "@/state/app/initialStates";

import * as v1 from "./v1";
import * as v2 from "./v2";

export type {PersistedAppStates} from "./v2";

const CURRENT_VERSION = "2";

export type StoredAppState = {
    version: typeof CURRENT_VERSION;
} & v2.StoredAppState;

const storedVersion = (stored: unknown): unknown => {
    if (typeof stored !== "object" || stored === null) return undefined;

    return (stored as {version?: unknown}).version;
};

/**
 * Converts versioned stored app state into the initial app states.
 *
 * Falls back to an empty connection state if the version is unknown or the
 * stored value is invalid. The provider fills in the remaining defaults; a v1
 * file has no documents, so the provider also fills in an empty document list.
 */
export const deserializeAppState = (stored: unknown): InitialAppStates => {
    switch (storedVersion(stored)) {
        case "1":
            return v1.deserializeAppState(stored);
        case "2":
            return v2.deserializeAppState(stored);
        default:
            return {connectionState: ConnectionState.empty()};
    }
};

/**
 * Converts the current app states into the current versioned stored
 * representation.
 */
export const serializeAppState = (
    state: v2.PersistedAppStates,
): StoredAppState => ({
    version: CURRENT_VERSION,
    ...v2.serializeAppState(state),
});

export const localStorageAppStateKey = "appState";
