import type {InitialAppStates} from "@/state/app/initialStates";
import {Workspace} from "@/state/app/workspaceState";
import {isRecord} from "@/util";

import * as v1 from "./v1";
import * as v2 from "./v2";
import * as v3 from "./v3";

export type {PersistedAppStates} from "./v3";

const CURRENT_VERSION = "3";

export type StoredAppState = {
    version: typeof CURRENT_VERSION;
} & v3.StoredAppState;

const storedVersion = (stored: unknown): unknown =>
    isRecord(stored) ? stored.version : undefined;

/**
 * Converts versioned stored app state into the initial app states.
 *
 * Falls back to an empty workspace if the version is unknown or the stored
 * value is invalid. Older versions are migrated by generating connection and
 * tab page ids for their entries.
 */
export const deserializeAppState = (stored: unknown): InitialAppStates => {
    switch (storedVersion(stored)) {
        case "1":
            return v1.deserializeAppState(stored);
        case "2":
            return v2.deserializeAppState(stored);
        case "3":
            return v3.deserializeAppState(stored);
        default:
            return {workspace: Workspace.empty()};
    }
};

/**
 * Converts the current app states into the current versioned stored
 * representation.
 */
export const serializeAppState = (
    state: v3.PersistedAppStates,
): StoredAppState => ({
    version: CURRENT_VERSION,
    ...v3.serializeAppState(state),
});

export const localStorageAppStateKey = "appState";
