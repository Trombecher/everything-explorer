import {createSignal, createStore, onSettled} from "solid-js";
import type {ParentComponent} from "solid-js";

import {AtomSearch, AtomSearchStateContext} from "./atomSearchState";
import {detectBrowserLanguage} from "./browserLanguage";
import {Clipboard, ClipboardStateContext} from "./clipboardState";
import {ConnectionStateContext} from "./connectionState";
import {
    createInitialEvaluateHistory,
    EvaluateHistoryContext,
} from "./evaluateState";
import type {InitialAppStates} from "./initialStates";
import {PanelLayout, LayoutStateContext} from "./layoutState";
import {defaultNavigation, NavigationStateContext} from "./navigationState";
import {
    defaultPreferences,
    BrowserLanguageContext,
    PreferencesStateContext,
} from "./preferencesState";
import {signalStateHandle, storeStateHandle} from "./stateHandle";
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
        props.initial.navigation ?? defaultNavigation(),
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

    const [browserLanguage, setBrowserLanguage] = createSignal(
        detectBrowserLanguage(),
    );

    const evaluateHistory = createInitialEvaluateHistory();

    onSettled(() => {
        const updateBrowserLanguage = () => {
            setBrowserLanguage(detectBrowserLanguage());
        };

        window.addEventListener("languagechange", updateBrowserLanguage);

        return () => {
            window.removeEventListener("languagechange", updateBrowserLanguage);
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

    const browserLanguageHandle = signalStateHandle(
        browserLanguage,
        setBrowserLanguage,
    );

    return (
        <ConnectionStateContext value={connectionHandle}>
            <PreferencesStateContext value={preferencesHandle}>
                <BrowserLanguageContext value={browserLanguageHandle}>
                    <NavigationStateContext value={navigationHandle}>
                        <AtomSearchStateContext value={atomSearchHandle}>
                            <ValidationStateContext value={validationHandle}>
                                <ClipboardStateContext value={clipboardHandle}>
                                    <LayoutStateContext value={layoutHandle}>
                                        <EvaluateHistoryContext
                                            value={evaluateHistory}
                                        >
                                            {props.children}
                                        </EvaluateHistoryContext>
                                    </LayoutStateContext>
                                </ClipboardStateContext>
                            </ValidationStateContext>
                        </AtomSearchStateContext>
                    </NavigationStateContext>
                </BrowserLanguageContext>
            </PreferencesStateContext>
        </ConnectionStateContext>
    );
};
