import PlusIcon from "@lucide/solid/icons/plus";
import {createMemo, flush, For, Show} from "solid-js";

import {
    useCurrentPage,
    useTabPagesOfActiveConnection,
    useTranslate,
    useWorkspaceState,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {tabPageIndexOf, type TabPageIndex} from "@/state/app";
import {useAtomNames} from "@/ui/objects/atoms/atomNames";

import {
    useActivateTabPage,
    useCloseAllTabPages,
    useCloseOtherTabPages,
    useCloseTabPage,
    useReorderTabPage,
} from "./tabPageActions";
import {tabPageTabId} from "./tabPageElementIds";
import TabPageRow from "./TabPageRow";
import {tabPageTitle} from "./tabPageTitle";

/**
 * The tab page list of the active connection.
 *
 * The list is the only scrolling sidebar group. Its `+` button shows `Home`,
 * which is both the landing page and the launcher for new tab pages.
 */
export default (props: {readonly compact?: boolean}) => {
    const translate = useTranslate();
    const atomNames = useAtomNames();
    const tabPages = useTabPagesOfActiveConnection();
    const currentPage = useCurrentPage();
    const [, setWorkspace] = useWorkspaceState();
    const activateTabPage = useActivateTabPage();
    const closeTabPage = useCloseTabPage();
    const closeOtherTabPages = useCloseOtherTabPages();
    const closeAllTabPages = useCloseAllTabPages();
    const reorderTabPage = useReorderTabPage();

    let addButton: HTMLButtonElement | undefined;

    const activeTabPageIndex = (): TabPageIndex | undefined =>
        tabPageIndexOf(currentPage());

    /**
     * One title per open tab page of the active connection.
     *
     * The atom names are read here so the titles update when a name is
     * resolved; the title function itself stays pure. Reading the runtime's
     * current object also makes the title react to expression edits.
     */
    const titles = createMemo(() =>
        tabPages().map(
            page =>
                tabPageTitle(page.runtime.currentObject(), atomNames.name)
                ?? translate(Phrase.Evaluate, undefined),
        ),
    );

    const tabbableIndex = (): TabPageIndex | undefined => {
        const active = activeTabPageIndex();
        const count = tabPages().length;

        return active !== undefined && active < count
            ? active
            : count > 0
              ? 0
              : undefined;
    };

    const focusTab = (index: TabPageIndex) => {
        document.getElementById(tabPageTabId(index))?.focus();
    };

    const closeAndFocus = (index: TabPageIndex) => {
        const count = tabPages().length;
        const active = activeTabPageIndex();
        const wasActive = active === index;

        closeTabPage(index);

        const remainingCount = count - 1;
        const focusTarget = wasActive
            ? index < remainingCount
                ? index
                : remainingCount - 1
            : active === undefined
              ? remainingCount > 0
                  ? 0
                  : undefined
              : active > index
                ? active - 1
                : active;

        // Apply the close (and the neighbour activation) before moving focus.
        flush();

        if (focusTarget === undefined || focusTarget < 0) {
            addButton?.focus();
            return;
        }

        focusTab(focusTarget);
    };

    const closeOthersAndFocus = (index: TabPageIndex) => {
        closeOtherTabPages(index);

        // The kept row survives, but it moves to the front.
        flush();
        focusTab(0);
    };

    const closeAllAndFocus = () => {
        closeAllTabPages();

        flush();
        addButton?.focus();
    };

    /**
     * Moves a tab page to a target index and keeps focus on it, so a keyboard
     * reorder does not have to be re-found after the DOM moved.
     */
    const reorderAndFocus = (index: TabPageIndex, targetIndex: number) => {
        reorderTabPage(index, targetIndex);

        // Apply the new order before moving focus in the DOM.
        flush();
        focusTab(targetIndex);
    };

    /**
     * The index of the tab page that contains the focused element, if any.
     */
    const focusedTabPageIndex = (
        target: EventTarget | null,
    ): TabPageIndex | undefined => {
        const focusedTab =
            target instanceof Element ? target.closest('[role="tab"]') : null;

        const prefix = "tab-page-tab-";
        if (focusedTab?.id.startsWith(prefix) !== true) return undefined;

        const index = Number(focusedTab.id.slice(prefix.length));

        return Number.isSafeInteger(index) && index >= 0 ? index : undefined;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
        const count = tabPages().length;
        if (count === 0) return;

        const active = activeTabPageIndex();
        const index = active !== undefined && active < count ? active : 0;
        const focused = focusedTabPageIndex(event.target) ?? active;

        // Move instead of navigate. Handled before the plain arrow cases so
        // Ctrl+Shift+Arrow never falls through to automatic activation.
        if (
            event.ctrlKey
            && event.shiftKey
            && (event.key === "ArrowUp" || event.key === "ArrowDown")
        ) {
            event.preventDefault();

            if (focused === undefined) return;

            const targetIndex = focused + (event.key === "ArrowUp" ? -1 : 1);

            // Ignore the ends instead of wrapping.
            if (targetIndex < 0 || targetIndex >= count) return;

            reorderAndFocus(focused, targetIndex);
            return;
        }

        switch (event.key) {
            case "ArrowDown": {
                event.preventDefault();

                const next = (index + 1) % count;

                activateTabPage(next);
                focusTab(next);
                return;
            }
            case "ArrowUp": {
                event.preventDefault();

                const previous = (index - 1 + count) % count;

                activateTabPage(previous);
                focusTab(previous);
                return;
            }
            case "Home": {
                event.preventDefault();

                activateTabPage(0);
                focusTab(0);
                return;
            }
            case "End": {
                event.preventDefault();

                const last = count - 1;

                activateTabPage(last);
                focusTab(last);
                return;
            }
            case "Delete": {
                const target = focusedTabPageIndex(event.target) ?? active;
                if (target === undefined) return;

                event.preventDefault();
                closeAndFocus(target);
                return;
            }
        }
    };

    return (
        <section
            aria-label={translate(Phrase.OpenTabs, undefined)}
            class="flex min-h-0 flex-1 flex-col"
        >
            <div
                class={[
                    "flex items-center gap-2 py-1",
                    props.compact ? "justify-center" : "justify-between px-2",
                ]}
            >
                <h2
                    id="tab-pages-heading"
                    class={props.compact ? "sr-only" : "font-semibold"}
                >
                    {translate(Phrase.Tabs, undefined)}
                </h2>
                <button
                    type="button"
                    ref={element => (addButton = element)}
                    class="flex shrink-0 cursor-pointer items-center justify-center rounded-2xl p-2 text-fg hover:bg-surface-hover active:scale-97"
                    title={translate(Phrase.Home, undefined)}
                    aria-label={translate(Phrase.Home, undefined)}
                    onClick={() =>
                        setWorkspace(current => current.withHomePage())
                    }
                >
                    <PlusIcon />
                </button>
            </div>
            <Show
                when={tabPages().length > 0}
                fallback={
                    <Show when={!props.compact}>
                        <p class="m-2 text-sm text-fg-muted">
                            {translate(Phrase.NoOpenTabs, undefined)}
                        </p>
                    </Show>
                }
            >
                <div
                    role="tablist"
                    aria-orientation="vertical"
                    aria-labelledby="tab-pages-heading"
                    class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto"
                    onKeyDown={handleKeyDown}
                >
                    <For each={tabPages()}>
                        {(_page, index) => (
                            <TabPageRow
                                title={
                                    titles()[index()]
                                    ?? translate(Phrase.Evaluate, undefined)
                                }
                                index={index()}
                                active={index() === activeTabPageIndex()}
                                tabIndex={index() === tabbableIndex() ? 0 : -1}
                                compact={props.compact}
                                onActivate={() => activateTabPage(index())}
                                onClose={() => closeAndFocus(index())}
                                onCloseOthers={() =>
                                    closeOthersAndFocus(index())
                                }
                                onCloseAll={closeAllAndFocus}
                                onReorder={reorderAndFocus}
                            />
                        )}
                    </For>
                </div>
            </Show>
        </section>
    );
};
