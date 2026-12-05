import {createContext, useContext} from "solid-js";

import {Theme} from "@/state/theme";

import type {SignalStateHandle} from "./stateHandle";

export const systemThemeMediaQuery = "(prefers-color-scheme: dark)";

export const systemThemeOf = (mediaQuery: MediaQueryList): Theme =>
    mediaQuery.matches ? Theme.Dark : Theme.Light;

export const SystemThemeContext = createContext<SignalStateHandle<Theme>>();

export const useSystemTheme = () => useContext(SystemThemeContext);
