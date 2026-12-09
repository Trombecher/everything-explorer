import {createEffect, onSettled, untrack} from "solid-js";

import {useActiveConnectionClient, useWorkspaceState} from "@/context";

/**
 * Owns the lifetimes of tab page runtimes that are not triggered by a tab page
 * action.
 *
 * A tab page that leaves the workspace disposes its runtime. A changed active
 * client invalidates results and iterators, and unloading or tearing down the
 * app releases every outstanding iterator.
 */
export const createTabPageLifetimes = () => {
    const [workspace] = useWorkspaceState();
    const connectionClient = useActiveConnectionClient();

    const allPages = () => untrack(workspace).openTabPages;

    createEffect(
        () => workspace().openTabPages,
        (pages, previousPages) => {
            // Closing a tab page, closing all tab pages of a connection and
            // removing a connection all drop pages from the workspace. Disposing
            // here also covers a transition that ends up not removing a page:
            // then the page is still in `pages` and is left alone.
            if (previousPages === undefined) return;

            const current = new Set(pages);

            for (const page of previousPages) {
                if (!current.has(page)) page.runtime.dispose();
            }
        },
    );

    createEffect(
        () => connectionClient(),
        (client, previous) => {
            // The first run only seeds the memo. A reconnect, a disconnect or a
            // switch to another knowledge base invalidates every result.
            if (client === previous) return;

            for (const page of allPages()) page.runtime.clearResult();
        },
    );

    onSettled(() => {
        const disposeAll = () => {
            for (const page of allPages()) {
                page.runtime.dispose({keepalive: true});
            }
        };

        const handlePageHide = (event: PageTransitionEvent) => {
            // Entering the back/forward cache keeps the page and its iterators
            // alive; only a real unload needs the sweep.
            if (event.persisted) return;

            disposeAll();
        };

        window.addEventListener("pagehide", handlePageHide);

        return () => {
            window.removeEventListener("pagehide", handlePageHide);
            disposeAll();
        };
    });
};
