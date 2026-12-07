import type {AtomSearch} from "./atomSearchState";
import type {Clipboard} from "./clipboardState";
import type {ConnectionState} from "./connectionState";
import type {Documents} from "./documentState";
import type {PanelLayout} from "./layoutState";
import type {Navigation} from "./navigationState";
import type {Preferences} from "./preferencesState";
import type {Validation} from "./validationState";

/**
 * The initial values of the app state modules.
 *
 * The provider creates one store per class below. Runtime-only modules start
 * empty and derive from the connection state. `layout` is runtime-only today
 * but accepts a seed so it can be persisted later without changing the
 * provider.
 */
export type InitialAppStates = {
    readonly connectionState: ConnectionState;
    readonly preferences?: Preferences;
    readonly navigation?: Navigation;
    readonly atomSearch?: AtomSearch;
    readonly validation?: Validation;
    readonly clipboard?: Clipboard;
    readonly layout?: PanelLayout;
    readonly documents?: Documents;
};
