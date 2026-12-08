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
    // The connection state is a single immutable value with rare, user-driven
    // transitions. A signal keeps it unproxied and every consumer reads the
    // same value; the store's per-leaf tracking would buy almost nothing here.
    const [connectionState, setConnectionState] = createSignal(
        props.initial.connectionState,
    );

    const [preferences, setPreferences] = createStore(
        props.initial.preferences ?? defaultPreferences(),
    );

    const [navigation, setNavigation] = createStore(
        // Home is the starting view in every build.
        props.initial.navigation ?? defaultNavigation(View.Home),
    );

    const [atomSearch, setAtomSearch] = createStore(
        props.initial.atomSearch ?? AtomSearch.empty(),
    );

    // Validation is one immutable value with rare transitions, and its
    // snapshot is tagged with the client instance that produced it. A signal
    // keeps the value unproxied so that tagging identity stays intact; a store
    // would wrap `client` and make every identity check fail.
    const [validation, setValidation] = createSignal(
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

    const connectionHandle = signalStateHandle(
        connectionState,
        setConnectionState,
    );

    const preferencesHandle = storeStateHandle(
        () => preferences,
        setPreferences,
    );

    const navigationHandle = storeStateHandle(() => navigation, setNavigation);

    const atomSearchHandle = storeStateHandle(() => atomSearch, setAtomSearch);

    const validationHandle = signalStateHandle(validation, setValidation);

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
