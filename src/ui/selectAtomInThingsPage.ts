import {useWorkspaceState} from "@/context";
import type {Atom} from "@/model/atoms";
import {InvalidWorkspace} from "@/state/app";

/**
 * Selects an atom in the things page and switches to that page.
 *
 * The atom search field is the things page's single source of truth for the
 * selected atom (see `ThingsPage`), so writing the id there is enough to both
 * select the atom and open its properties panel once the page is shown.
 */
export const useSelectAtomInThingsPage = () => {
    const [workspace, setWorkspace] = useWorkspaceState();

    return (atom: Atom) => {
        if (workspace().activeConnectionKey() === undefined) return;

        setWorkspace(current => {
            const next = current.withAtomSearchText(atom.value.toString());

            return next === InvalidWorkspace ? current : next;
        });
    };
};
