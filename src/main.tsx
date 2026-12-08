/* @refresh reload */
import {render} from "@solidjs/web";

import * as backend from "@/backend/api";

import Root from "./Root";

import "./global.css";
import {deserializeAppState, localStorageAppStateKey} from "./state/stored";

/**
 * The app state to restore when the stored settings cannot be read.
 *
 * `deserializeAppState` treats this as "nothing stored" and falls back to the
 * empty initial states.
 */
const emptyStoredAppState: unknown = {};

const loadAppState = async (): Promise<unknown> => {
    let stored: string | null;

    if (backend.isApp()) {
        try {
            stored = await backend.getAppSettings();
        } catch {
            // A failing `get_app_settings` must not stop startup. The IPC
            // boundary already validated the result shape, so a rejection here
            // means the command itself failed (for example the settings file is
            // unreadable); an empty state lets the user continue.
            return emptyStoredAppState;
        }
    } else {
        stored = localStorage.getItem(localStorageAppStateKey);
    }

    try {
        return JSON.parse(stored ?? "");
    } catch {
        return emptyStoredAppState;
    }
};

const loadingAppState = loadAppState();

const elementsToRemove = document.querySelectorAll("[data-loading]");

// Block until initial app state is loaded.
const initialState = deserializeAppState(await loadingAppState);

document.body.style = "";
elementsToRemove.forEach(element => element.remove());

render(() => <Root initialState={initialState} />, document.body);
