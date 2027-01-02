import {DropdownMenu} from "@kobalte/core/dropdown-menu";
import FlaskConicalIcon from "@lucide/solid/icons/flask-conical";
import PlusIcon from "@lucide/solid/icons/plus";
import {createMemo, flush, For, Show} from "solid-js";

import {
    useActiveConnectionClient,
    useCurrentPage,
    useTabPagesOfActiveConnection,
    useTranslate,
    useWorkspaceState,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {tabPageIdOf, type TabPageId} from "@/state/app";
import {formatAtomNames} from "@/ui/objects/atoms/formatAtomNames";

import {
    useActivateTabPage,
    useCloseAllTabPages,
    useCloseOtherTabPages,
    useCloseTabPage,
    useOpenEvaluateTabPage,
    useReorderTabPage,
} from "./tabPageActions";
import {tabPageTabId} from "./tabPageElementIds";
import {useTabPageLauncherState} from "./tabPageLauncher";
import TabPageRow from "./TabPageRow";
import {tabPageTitle} from "./tabPageTitle";

/**
 * The tab page list of the active connection.
 *
 * The list is the only scrolling sidebar group. Its `+` button opens the
 * new-tab popover.
 */
export default (props: {readonly compact?: boolean}) => {
    const translate = useTranslate();
    const connectionClient = useActiveConnectionClient();
    const tabPages = useTabPagesOfActiveConnection();
    const currentPage = useCurrentPage();
    const [workspace] = useWorkspaceState();
    const launcher = useTabPageLauncherState();
    const openEvaluateTabPage = useOpenEvaluateTabPage();
    const activateTabPage = useActivateTabPage();
    const closeTabPage = useCloseTabPage();
    const closeOtherTabPages = useCloseOtherTabPages();
    const closeAllTabPages = useCloseAllTabPages();
    const reorderTabPage = useReorderTabPage();

    let addButton: HTMLButtonElement | undefined;

    const ids = (): readonly TabPageId[] => tabPages().map(page => page.id);

    const activeTabPageId = (): TabPageId | undefined =>
        tabPageIdOf(currentPage());

    /**
     * One title per open tab page of the active connection.
     *
     * The atom names are read here so the titles update when a name is
     * resolved; the title function itself stays pure. Reading the runtime's
     * current object also makes the title react to expression edits.
     */
    const titles = createMemo(() => {
        const byId = new Map<TabPageId, string>();
        const client = connectionClient();
        const atomName = (value: bigint) => {
            const names = client?.cachedAtomNameValues(value);
            return names?.length
                ? formatAtomNames(
                      names,
                      translate(Phrase.ObjectPlaceholder, undefined),
                  )
                : undefined;
        };

        for (const page of tabPages()) {
            const title =
                tabPageTitle(page.runtime.currentObject(), atomName)
                ?? translate(Phrase.Evaluate, undefined);

            byId.set(page.id, title);
        }

        return byId;
    });

    const tabbableId = (): TabPageId | undefined => {
        const active = activeTabPageId();
        const tabPageIds = ids();

        return active !== undefined && tabPageIds.includes(active)
            ? active
            : tabPageIds[0];
    };

    const focusTab = (id: TabPageId) => {
        document.getElementById(tabPageTabId(id))?.focus();
    };

    const closeAndFocus = (id: TabPageId) => {
        const tabPageIds = ids();
        const index = tabPageIds.indexOf(id);
        const active = activeTabPageId();
        const wasActive = active === id;

        closeTabPage(id);

        const remaining = tabPageIds.filter(candidate => candidate !== id);
        const focusTarget = wasActive
            ? (remaining[index] ?? remaining[index - 1])
            : (active ?? remaining[0]);

        // Apply the close (and the neighbour activation) before moving focus.
        flush();

        if (focusTarget === undefined) {
            addButton?.focus();
            return;
        }

        focusTab(focusTarget);
    };

    const closeOthersAndFocus = (id: TabPageId) => {
        closeOtherTabPages(id);

        // The row survives, but re-run the update before moving focus.
        flush();
        focusTab(id);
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
    const reorderAndFocus = (id: TabPageId, targetIndex: number) => {
        reorderTabPage(id, targetIndex);

        // Apply the new order before moving focus in the DOM.
        flush();
        focusTab(id);
    };

    /**
     * The id of the tab page that contains the focused element, if any.
     */
    const focusedTabPageId = (
        target: EventTarget | null,
    ): TabPageId | undefined => {
        const focusedTab =
            target instanceof Element ? target.closest('[role="tab"]') : null;

        const prefix = "tab-page-tab-";
        if (focusedTab?.id.startsWith(prefix) !== true) return undefined;

        const id = focusedTab.id.slice(prefix.length);

        return id.length === 0 ? undefined : id;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
        const tabPageIds = ids();
        if (tabPageIds.length === 0) return;

        const active = activeTabPageId();
        const currentIndex =
            active === undefined ? 0 : tabPageIds.indexOf(active);
        const index = currentIndex === -1 ? 0 : currentIndex;
        const focused = focusedTabPageId(event.target) ?? active;

        // Move instead of navigate. Handled before the plain arrow cases so
        // Ctrl+Shift+Arrow never falls through to automatic activation.
        if (
            event.ctrlKey
            && event.shiftKey
            && (event.key === "ArrowUp" || event.key === "ArrowDown")
        ) {
            event.preventDefault();

            if (focused === undefined) return;

            const focusedIndex = tabPageIds.indexOf(focused);
            const targetIndex =
                focusedIndex + (event.key === "ArrowUp" ? -1 : 1);

            // Ignore the ends instead of wrapping.
            if (
                focusedIndex === -1
                || targetIndex < 0
                || targetIndex >= tabPageIds.length
            ) {
                return;
            }

            reorderAndFocus(focused, targetIndex);
            return;
        }

        switch (event.key) {
            case "ArrowDown": {
                event.preventDefault();

                const next = tabPageIds[(index + 1) % tabPageIds.length];
                if (next === undefined) return;

                activateTabPage(next);
                focusTab(next);
                return;
            }
            case "ArrowUp": {
                event.preventDefault();

                const previous =
                    tabPageIds[
                        (index - 1 + tabPageIds.length) % tabPageIds.length
                    ];
                if (previous === undefined) return;

                activateTabPage(previous);
                focusTab(previous);
                return;
            }
            case "Home": {
                event.preventDefault();

                const first = tabPageIds[0];
                if (first === undefined) return;

                activateTabPage(first);
                focusTab(first);
                return;
            }
            case "End": {
                event.preventDefault();

                const last = tabPageIds[tabPageIds.length - 1];
                if (last === undefined) return;

                activateTabPage(last);
                focusTab(last);
                return;
            }
            case "Delete": {
                const id = focusedTabPageId(event.target) ?? active;
                if (id === undefined) return;

                event.preventDefault();
                closeAndFocus(id);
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
                <DropdownMenu
                    open={launcher.open()}
                    onOpenChange={launcher.setOpen}
                >
                    <DropdownMenu.Trigger
                        ref={element => (addButton = element)}
                        class="flex shrink-0 cursor-pointer items-center justify-center rounded-2xl p-2 text-fg transition select-none hover:bg-surface-raised active:scale-97 data-disabled:cursor-not-allowed data-disabled:opacity-60 data-expanded:bg-surface-raised"
                        disabled={workspace().isBusy()}
                        title={translate(Phrase.NewTab, undefined)}
                        aria-label={translate(Phrase.NewTab, undefined)}
                    >
                        <PlusIcon />
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                        <DropdownMenu.Content class="z-50 mt-2 rounded-3xl border border-surface-raised-line bg-surface-raised p-2 shadow-raised select-none">
                            <DropdownMenu.Item
                                disabled={workspace().isBusy()}
                                onClick={openEvaluateTabPage}
                                class={[
                                    "flex gap-1 rounded-xl py-1 pr-3 pl-1",
                                    workspace().isBusy()
                                        ? "cursor-not-allowed text-fg-subtle"
                                        : "hover:bg-primary hover:text-on-primary active:scale-97",
                                ]}
                            >
                                <FlaskConicalIcon />
                                {translate(Phrase.NewEvaluationTab, undefined)}
                            </DropdownMenu.Item>
                        </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                </DropdownMenu>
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
                        {(page, index) => (
                            <TabPageRow
                                id={page.id}
                                title={
                                    titles().get(page.id)
                                    ?? translate(Phrase.Evaluate, undefined)
                                }
                                index={index()}
                                active={page.id === activeTabPageId()}
                                tabIndex={page.id === tabbableId() ? 0 : -1}
                                compact={props.compact}
                                onActivate={() => activateTabPage(page.id)}
                                onClose={() => closeAndFocus(page.id)}
                                onCloseOthers={() =>
                                    closeOthersAndFocus(page.id)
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
