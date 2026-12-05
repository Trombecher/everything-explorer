import {type AtomSearchState, createAtomSearchState} from "./atomSearchState";
import {
    type Clipboard,
    type ClipboardState,
    createClipboardState,
} from "./clipboardState";
import {
    type ConnectionState,
    type ConnectionStateStore,
    createConnectionState,
} from "./connectionState";
import {createEvaluateState, type EvaluateState} from "./evaluateState";
import {
    createLayoutState,
    type LayoutState,
    type PanelLayout,
} from "./layoutState";
import {
    defaultNavigation,
    type Navigation,
    type NavigationState,
    createNavigationState,
} from "./navigationState";
import {
    createPreferencesState,
    defaultPreferences,
    type Preferences,
    type PreferencesState,
} from "./preferencesState";
import {createValidationState, type ValidationState} from "./validationState";

export * from "./atomSearchState";
export * from "./clipboardState";
export * from "./connectionState";
export * from "./evaluateState";
export * from "./layoutState";
export * from "./navigationState";
export * from "./persistence";
export * from "./preferencesState";
export * from "./validationState";

/**
 * The initial values of the app modules.
 *
 * Persisted modules have an initial value here. Runtime-only modules (search
 * text, validation, the active client) start empty and derive from the
 * connection state. `layout` is runtime-only today but accepts a seed so it can
 * be persisted later without changing the composition root.
 */
export type InitialAppModules = {
    readonly connectionState: ConnectionState;
    readonly preferences?: Preferences;
    readonly navigation?: Navigation;
    readonly clipboard?: Clipboard;
    readonly layout?: PanelLayout;
};

/**
 * The app's feature modules.
 *
 * This is a composition root, not a global store: every field is an independent
 * module with its own invariant-enforcing value type and its own store. Modules
 * may derive from modules they depend on (navigation, search and validation
 * read the connection state), but they never write into each other.
 */
export type AppModules = {
    readonly connections: ConnectionStateStore;
    readonly preferences: PreferencesState;
    readonly navigation: NavigationState;
    readonly atomSearch: AtomSearchState;
    readonly validation: ValidationState;
    readonly clipboard: ClipboardState;
    readonly evaluate: EvaluateState;
    readonly layout: LayoutState;
};

/**
 * Creates all app modules.
 *
 * Must be called inside a reactive owner (the app root), because the modules
 * register effects and listeners.
 */
export const createAppModules = (initial: InitialAppModules): AppModules => {
    const connections = createConnectionState(initial.connectionState);

    // Order matters only for readability: the derived modules need the
    // connection store, which exists first.
    const preferences = createPreferencesState(
        initial.preferences ?? defaultPreferences(),
    );

    const navigation = createNavigationState(
        initial.navigation ?? defaultNavigation(),
        connections,
    );

    const atomSearch = createAtomSearchState(connections);
    const validation = createValidationState(connections);

    const clipboard = createClipboardState(initial.clipboard);
    const evaluate = createEvaluateState();
    const layout = createLayoutState(initial.layout);

    return {
        connections,
        preferences,
        navigation,
        atomSearch,
        validation,
        clipboard,
        evaluate,
        layout,
    };
};
