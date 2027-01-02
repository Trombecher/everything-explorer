import {createMemo, createSignal, createStore, onSettled} from "solid-js";
import type {ParentComponent} from "solid-js";

import {BrowserLanguageContext, detectBrowserLanguage} from "./browserLanguage";
import {Clipboard, ClipboardStateContext} from "./clipboardState";
import {CompactLayoutContext, compactLayoutMediaQuery} from "./compactLayout";
import type {InitialAppStates} from "./initialStates";
import {PanelLayout, LayoutStateContext} from "./layoutState";
import {defaultPreferences, PreferencesStateContext} from "./preferencesState";
import {
    SystemThemeContext,
    systemThemeMediaQuery,
    systemThemeOf,
} from "./systemTheme";
import {Validation, ValidationStateContext} from "./validationState";
import {WorkspaceStateContext} from "./workspaceState";
import type {WorkspaceHandle} from "./workspaceTransition";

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
    workspace: WorkspaceHandle;
}> = props => {
    // The workspace is one immutable value with user-driven connection, page
    // and tab page transitions. The controller owns its signal and setter (the
    // signal keeps the value unproxied, so the `ConnectionClient` identity used
    // by validation and caches stays intact and the tab page runtimes inside it
    // keep their signal identity).
    // Share these memos so selecting a thing doesn't rerun two workspace
    // subscriptions for every atom name in the list and property editor.
    const workspace = () => props.workspace[0]();
    const client = createMemo(() => workspace().connectionClient);
    const busy = createMemo(() => workspace().isBusy());

    const [preferences, setPreferences] = createStore(
        props.initial.preferences ?? defaultPreferences(),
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

    const compactLayoutMediaQueryList = window.matchMedia(
        compactLayoutMediaQuery,
    );
    const [compactLayout, setCompactLayout] = createSignal(
        compactLayoutMediaQueryList.matches,
    );

    onSettled(() => {
        const updateCompactLayout = () => {
            setCompactLayout(compactLayoutMediaQueryList.matches);
        };

        compactLayoutMediaQueryList.addEventListener(
            "change",
            updateCompactLayout,
        );

        return () => {
            compactLayoutMediaQueryList.removeEventListener(
                "change",
                updateCompactLayout,
            );
        };
    });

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

    return (
        <WorkspaceStateContext value={{handle: props.workspace, client, busy}}>
            <PreferencesStateContext
                value={[() => preferences, setPreferences]}
            >
                <BrowserLanguageContext
                    value={[browserLanguage, setBrowserLanguage]}
                >
                    <SystemThemeContext value={[systemTheme, setSystemTheme]}>
                        <ValidationStateContext
                            value={[validation, setValidation]}
                        >
                            <ClipboardStateContext
                                value={[() => clipboard, setClipboard]}
                            >
                                <LayoutStateContext
                                    value={[() => layout, setLayout]}
                                >
                                    <CompactLayoutContext value={compactLayout}>
                                        {props.children}
                                    </CompactLayoutContext>
                                </LayoutStateContext>
                            </ClipboardStateContext>
                        </ValidationStateContext>
                    </SystemThemeContext>
                </BrowserLanguageContext>
            </PreferencesStateContext>
        </WorkspaceStateContext>
    );
};
