import {createContext, useContext} from "solid-js";

import type {AppState} from "./state/app";

export const AppStateContext = createContext<AppState>();

export const useAppState = () => useContext(AppStateContext);

/**
 * The connections to knowledge bases and the client of the active connection.
 */
export const useConnections = () => useAppState().connections;

/**
 * The language and theme preferences.
 */
export const usePreferences = () => useAppState().preferences;

/**
 * The virtual clipboard.
 */
export const useClipboard = () => useAppState().clipboard;

/**
 * The current tab and sidebar state.
 */
export const useNavigation = () => useAppState().navigation;
