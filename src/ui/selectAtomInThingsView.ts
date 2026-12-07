import {
    useAtomSearchState,
    useConnectionState,
    useNavigationState,
} from "@/context";
import type {Atom} from "@/model/atoms";
import {activeConnectionKey} from "@/state/app";
import {View} from "@/state/common";

/**
 * Selects an atom in the things view and switches to that view.
 *
 * The atom search field is the things view's single source of truth for the
 * selected atom (see `ThingsView`), so writing the id there is enough to both
 * select the atom and open its properties panel once the view is shown.
 */
export const useSelectAtomInThingsView = () => {
    const [, setSearch] = useAtomSearchState();
    const [, setNavigation] = useNavigationState();
    const [connections] = useConnectionState();

    return (atom: Atom) => {
        const key = activeConnectionKey(connections());
        if (key === undefined) return;

        setSearch(current => current.withText(key, atom.value.toString()));
        setNavigation(current => current.withRequestedView(View.Things));
    };
};
