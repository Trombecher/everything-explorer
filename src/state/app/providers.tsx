import {createSignal, createStore, onSettled} from "solid-js";
import type {ParentComponent} from "solid-js";

import {View} from "@/state/common";

import {AtomSearch, AtomSearchStateContext} from "./atomSearchState";
import {BrowserLanguageContext, detectBrowserLanguage} from "./browserLanguage";
import {Clipboard, ClipboardStateContext} from "./clipboardState";
import {ConnectionStateContext} from "./connectionState";
import {Documents, DocumentsStateContext} from "./documentState";
import type {InitialAppStates} from "./initialStates";
import {PanelLayout, LayoutStateContext} from "./layoutState";
import {defaultNavigation, NavigationStateContext} from "./navigationState";
import {defaultPreferences, PreferencesStateContext} from "./preferencesState";
import {signalStateHandle, storeStateHandle} from "./stateHandle";
import {
    SystemThemeContext,
    systemThemeMediaQuery,
    systemThemeOf,
} from "./systemTheme";
import {Validation, ValidationStateContext} from "./validationState";

/**
 * Creates one independent store (or signal) per state module and provides the
 * accessor/setter pairs through the module contexts.
 *
 * This is a composition root, not a global state object: consumers get the
 * state they need from the corresponding context and return the next immutable
 * value themselves.
 */
export const AppStateProvider: ParentComponent<{
    initial: InitialAppStates;
}> = props => {
    const [connectionState, setConnectionState] = createStore(
        props.initial.connectionState,
    );

    const [preferences, setPreferences] = createStore(
        props.initial.preferences ?? defaultPreferences(),
    );

    const [navigation, setNavigation] = createStore(
        // Debug is the starting view only in dev builds; release builds start
        // on Home.
        props.initial.navigation
            ?? defaultNavigation(import.meta.env.DEV ? View.Debug : View.Home),
    );

    const [atomSearch, setAtomSearch] = createStore(
        props.initial.atomSearch ?? AtomSearch.empty(),
    );

    const [validation, setValidation] = createStore(
        props.initial.validation ?? Validation.idle(),
    );

    const [clipboard, setClipboard] = createStore(
        props.initial.clipboard ?? Clipboard.empty(),
    );

    const [layout, setLayout] = createStore(
        props.initial.layout ?? PanelLayout.default(),
    );

    const [documents, setDocuments] = createStore(
        props.initial.documents ?? Documents.empty(),
    );

    const [browserLanguage, setBrowserLanguage] = createSignal(
        detectBrowserLanguage(),
    );

    const systemThemeMediaQueryList = window.matchMedia(systemThemeMediaQuery);
    const [systemTheme, setSystemTheme] = createSignal(
        systemThemeOf(systemThemeMediaQueryList),
    );

    onSettled(() => {
        const updateBrowserLanguage = () => {
            setBrowserLanguage(detectBrowserLanguage());
        };

        const updateSystemTheme = () => {
            setSystemTheme(systemThemeOf(systemThemeMediaQueryList));
        };

        window.addEventListener("languagechange", updateBrowserLanguage);
        systemThemeMediaQueryList.addEventListener("change", updateSystemTheme);

        return () => {
            window.removeEventListener("languagechange", updateBrowserLanguage);
            systemThemeMediaQueryList.removeEventListener(
                "change",
                updateSystemTheme,
            );
        };
    });

    const connectionHandle = storeStateHandle(
        () => connectionState,
        setConnectionState,
    );

    const preferencesHandle = storeStateHandle(
        () => preferences,
        setPreferences,
    );

    const navigationHandle = storeStateHandle(() => navigation, setNavigation);

    const atomSearchHandle = storeStateHandle(() => atomSearch, setAtomSearch);

    const validationHandle = storeStateHandle(() => validation, setValidation);

    const clipboardHandle = storeStateHandle(() => clipboard, setClipboard);

    const layoutHandle = storeStateHandle(() => layout, setLayout);

    const documentsHandle = storeStateHandle(() => documents, setDocuments);

    const browserLanguageHandle = signalStateHandle(
        browserLanguage,
        setBrowserLanguage,
    );

    const systemThemeHandle = signalStateHandle(systemTheme, setSystemTheme);

    return (
        <ConnectionStateContext value={connectionHandle}>
            <PreferencesStateContext value={preferencesHandle}>
                <BrowserLanguageContext value={browserLanguageHandle}>
                    <SystemThemeContext value={systemThemeHandle}>
                        <NavigationStateContext value={navigationHandle}>
                            <AtomSearchStateContext value={atomSearchHandle}>
                                <ValidationStateContext
                                    value={validationHandle}
                                >
                                    <ClipboardStateContext
                                        value={clipboardHandle}
                                    >
                                        <LayoutStateContext
                                            value={layoutHandle}
                                        >
                                            <DocumentsStateContext
                                                value={documentsHandle}
                                            >
                                                {props.children}
                                            </DocumentsStateContext>
                                        </LayoutStateContext>
                                    </ClipboardStateContext>
                                </ValidationStateContext>
                            </AtomSearchStateContext>
                        </NavigationStateContext>
                    </SystemThemeContext>
                </BrowserLanguageContext>
            </PreferencesStateContext>
        </ConnectionStateContext>
    );
};
