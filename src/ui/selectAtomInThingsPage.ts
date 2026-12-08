import {useAtomSearchState, useWorkspaceState} from "@/context";
import type {Atom} from "@/model/atoms";
import {FixedPage} from "@/state/common";

/**
 * Selects an atom in the things page and switches to that page.
 *
 * The atom search field is the things page's single source of truth for the
 * selected atom (see `ThingsPage`), so writing the id there is enough to both
 * select the atom and open its properties panel once the page is shown.
 */
export const useSelectAtomInThingsPage = () => {
    const [, setSearch] = useAtomSearchState();
    const [workspace, setWorkspace] = useWorkspaceState();

    return (atom: Atom) => {
        const key = workspace().activeConnectionKey();
        if (key === undefined) return;

        setSearch(current => current.withText(key, atom.value.toString()));
        setWorkspace(current => current.withFixedPage(FixedPage.Things));
    };
};
