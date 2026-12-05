/* @refresh reload */
import {render} from "@solidjs/web";

import * as backend from "@/backend/api";

import Root from "./Root";

import "./global.css";
import {deserializeAppState, localStorageAppStateKey} from "./state/stored";

const loadAppState = async (): Promise<object> => {
    const string = backend.isApp()
        ? await backend.getAppSettings()
        : localStorage.getItem(localStorageAppStateKey);

    try {
        return JSON.parse(string ?? "");
    } catch {
        return {};
    }
};

const loadingAppState = loadAppState();

const elementsToRemove = document.querySelectorAll("[data-loading]");

// Block until initial app state is loaded.
const initialState = deserializeAppState(await loadingAppState);

document.body.style = "";
elementsToRemove.forEach(element => element.remove());

render(() => <Root initialState={initialState} />, document.body);
