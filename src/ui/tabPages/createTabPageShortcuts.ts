import {onSettled} from "solid-js";

import {useCurrentPage} from "@/context";
import {tabPageIdOf} from "@/state/app";
import {FixedPage} from "@/state/common";

import {useCloseTabPage, useShowFixedPage} from "./tabPageActions";

/**
 * Installs the tab page shortcuts:
 *
 * - `Ctrl/Cmd+T` shows `FixedPage.Home`, the launcher for new tab pages.
 * - `Ctrl/Cmd+W` closes the current tab page; it is a no-op when the current page
 *   is not a tab page.
 *
 * Browser chrome may intercept `Ctrl+T`/`Ctrl+W` in a plain browser, but the
 * desktop app can handle them (it defines no menu accelerator). Every action
 * also has a mouse path, so the app does not depend on these chords.
 *
 * Must be called below `TabPageRuntimesContext`, because closing a tab page
 * disposes its runtime.
 */
export const createTabPageShortcuts = () => {
    const showFixedPage = useShowFixedPage();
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
                    showFixedPage(FixedPage.Home);
                    return;
                case "KeyW": {
                    const id = tabPageIdOf(currentPage());
                    if (id === undefined) return;

                    event.preventDefault();
                    closeTabPage(id);
                    return;
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    });
};
