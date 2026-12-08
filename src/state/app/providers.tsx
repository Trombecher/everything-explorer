import {createSignal, createStore, onSettled} from "solid-js";
import type {ParentComponent} from "solid-js";

import {AtomSearch, AtomSearchStateContext} from "./atomSearchState";
import {BrowserLanguageContext, detectBrowserLanguage} from "./browserLanguage";
import {Clipboard, ClipboardStateContext} from "./clipboardState";
import type {InitialAppStates} from "./initialStates";
import {PanelLayout, LayoutStateContext} from "./layoutState";
import {defaultPreferences, PreferencesStateContext} from "./preferencesState";
import {signalStateHandle, storeStateHandle} from "./stateHandle";
import {
    SystemThemeContext,
    systemThemeMediaQuery,
    systemThemeOf,
} from "./systemTheme";
import {Validation, ValidationStateContext} from "./validationState";
import {WorkspaceStateContext} from "./workspaceState";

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
    // The workspace is one immutable value with user-driven connection, page
    // and payload transitions. A signal keeps the value unproxied, so the
    // `ConnectionClient` identity used by validation and caches stays intact.
    const [workspace, setWorkspace] = createSignal(props.initial.workspace);

    const [preferences, setPreferences] = createStore(
        props.initial.preferences ?? defaultPreferences(),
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

    const workspaceHandle = signalStateHandle(workspace, setWorkspace);

    const preferencesHandle = storeStateHandle(
        () => preferences,
        setPreferences,
    );

    const atomSearchHandle = storeStateHandle(() => atomSearch, setAtomSearch);

    const validationHandle = signalStateHandle(validation, setValidation);

    const clipboardHandle = storeStateHandle(() => clipboard, setClipboard);

    const layoutHandle = storeStateHandle(() => layout, setLayout);

    const browserLanguageHandle = signalStateHandle(
        browserLanguage,
        setBrowserLanguage,
    );

    const systemThemeHandle = signalStateHandle(systemTheme, setSystemTheme);

    return (
        <WorkspaceStateContext value={workspaceHandle}>
            <PreferencesStateContext value={preferencesHandle}>
                <BrowserLanguageContext value={browserLanguageHandle}>
                    <SystemThemeContext value={systemThemeHandle}>
                        <AtomSearchStateContext value={atomSearchHandle}>
                            <ValidationStateContext value={validationHandle}>
                                <ClipboardStateContext value={clipboardHandle}>
                                    <LayoutStateContext value={layoutHandle}>
                                        {props.children}
                                    </LayoutStateContext>
                                </ClipboardStateContext>
                            </ValidationStateContext>
                        </AtomSearchStateContext>
                    </SystemThemeContext>
                </BrowserLanguageContext>
            </PreferencesStateContext>
        </WorkspaceStateContext>
    );
};
