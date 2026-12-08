import type {AtomSearch} from "./atomSearchState";
import type {Clipboard} from "./clipboardState";
import type {PanelLayout} from "./layoutState";
import type {Preferences} from "./preferencesState";
import type {Validation} from "./validationState";
import type {Workspace} from "./workspaceState";

/**
 * The initial values of the app state modules.
 *
 * The provider creates one store per class below. Runtime-only modules start
 * empty and derive from the workspace state. `layout` is runtime-only today but
 * accepts a seed so it can be persisted later without changing the provider.
 */
export type InitialAppStates = {
    readonly workspace: Workspace;
    readonly preferences?: Preferences;
    readonly atomSearch?: AtomSearch;
    readonly validation?: Validation;
    readonly clipboard?: Clipboard;
    readonly layout?: PanelLayout;
};
