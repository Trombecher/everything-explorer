import {onSettled} from "solid-js";

import {useCurrentPage, useWorkspaceState} from "@/context";
import {tabPageIndexOf} from "@/state/app";

import {useCloseTabPage} from "./tabPageActions";

/**
 * Installs the tab page shortcuts:
 *
 * - `Ctrl/Cmd+T` shows Home, the launcher for new tab pages.
 * - `Ctrl/Cmd+W` closes the current tab page; it is a no-op when the current page
 *   is not a tab page.
 *
 * Browser chrome may intercept `Ctrl+T`/`Ctrl+W` in a plain browser, but the
 * desktop app can handle them (it defines no menu accelerator). Every action
 * also has a mouse path, so the app does not depend on these chords.
 */
export const createTabPageShortcuts = () => {
    const [, setWorkspace] = useWorkspaceState();
    const closeTabPage = useCloseTabPage();
    const currentPage = useCurrentPage();

    onSettled(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (
                event.repeat
                || event.altKey
                || !(event.ctrlKey || event.metaKey)
            ) {
                return;
            }

            switch (event.code) {
                case "KeyT":
                    event.preventDefault();
                    setWorkspace(current => current.withHomePage());
                    return;
                case "KeyW": {
                    const index = tabPageIndexOf(currentPage());
                    if (index === undefined) return;

                    event.preventDefault();
                    closeTabPage(index);
                    return;
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    });
};
