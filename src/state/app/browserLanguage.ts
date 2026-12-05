import {createContext, useContext} from "solid-js";

import {Language} from "@/i18n";

import type {SignalStateHandle} from "./stateHandle";

export type BrowserLanguage = Language | undefined;

export const detectBrowserLanguage = (): BrowserLanguage => {
    switch (navigator.language.split("-")[0]) {
        case "en":
            return Language.English;
        case "de":
            return Language.German;
        default:
            return undefined;
    }
};

export const BrowserLanguageContext =
    createContext<SignalStateHandle<BrowserLanguage>>();

export const useBrowserLanguage = () => useContext(BrowserLanguageContext);
