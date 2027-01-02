import {createEffect, createMemo, createSignal, Show} from "solid-js";

import {
    useCompactLayout,
    useCurrentPage,
    useLayoutState,
    usePreferencesState,
    useTranslate,
    useWorkspaceState,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {
    fixedPageIsOptional,
    fixedPageOf,
    InvalidPanelWidth,
    PageType,
    TransitionType,
} from "@/state/app";

import ClipboardPanel from "./clipboard/ClipboardPanel";
import {
    MIN_CLIPBOARD_PANEL_WIDTH,
    createClipboardPanelResize,
} from "./clipboard/createClipboardPanelResize";
import CompactPanel from "./compact/CompactPanel";
import CompactTopBar from "./compact/CompactTopBar";
import KeybindsPanel from "./keybinds/KeybindsPanel";
import PageContent from "./PageContent";
import ResizeSeparator from "./reuse/ResizeSeparator";
import SideBar from "./sidebar/SideBar";

namespace CompactDrawer {
    export const Sidebar = Symbol();
    export const Clipboard = Symbol();
    export const Keybinds = Symbol();
}

type CompactDrawer =
    | typeof CompactDrawer.Sidebar
    | typeof CompactDrawer.Clipboard
    | typeof CompactDrawer.Keybinds;

export default () => {
    const [layout, setLayout] = useLayoutState();
    const compact = useCompactLayout();
    const currentPage = useCurrentPage();
    const [preferences] = usePreferencesState();
    const [, requestTransition] = useWorkspaceState();
    const translate = useTranslate();

    const [compactDrawer, setCompactDrawer] = createSignal<
        CompactDrawer | undefined
    >();

    const toggleCompactDrawer = (drawer: CompactDrawer) => {
        setCompactDrawer(current => (current === drawer ? undefined : drawer));
    };

    const closeCompactDrawer = () => {
        setCompactDrawer(undefined);
    };

    // A drawer is temporary: navigating or leaving the compact layout dismisses
    // it instead of letting it reappear unexpectedly.
    createEffect(
        () => ({page: currentPage(), compact: compact()}),
        () => {
            setCompactDrawer(undefined);
        },
    );

    // A disabled optional page must not stay visible, e.g. after the setting is
    // turned off or a stale request reaches the workspace. Core pages are
    // always available and a disconnected workspace already falls back to Home
    // inside the workspace itself.
    createEffect(
        () => {
            const page = fixedPageOf(currentPage());

            return (
                page !== undefined
                && fixedPageIsOptional(page.type)
                && !preferences().isOptionalViewEnabled(page.type)
            );
        },
        disabled => {
            if (!disabled) return;

            void requestTransition({type: TransitionType.ShowHome});
        },
    );

    const {setContainer, maximumClipboardPanelWidth} =
        createClipboardPanelResize();

    // The calendar has its own auxiliary day panel and uses the full page
    // width, so the shared clipboard/keybinds panel is hidden there.
    const sidePanelVisible = createMemo(
        () => fixedPageOf(currentPage())?.type !== PageType.Calendar,
    );

    const closeCompactPanel = (open: boolean) => {
        if (!open) closeCompactDrawer();
    };

    return (
        <div class="flex min-h-0 min-w-0 grow flex-col lg:flex-row">
            <Show when={compact()}>
                <CompactTopBar
                    sidebarOpen={compactDrawer() === CompactDrawer.Sidebar}
                    clipboardOpen={compactDrawer() === CompactDrawer.Clipboard}
                    keybindsOpen={compactDrawer() === CompactDrawer.Keybinds}
                    showSidePanels={sidePanelVisible()}
                    onToggleSidebar={() =>
                        toggleCompactDrawer(CompactDrawer.Sidebar)
                    }
                    onToggleClipboard={() =>
                        toggleCompactDrawer(CompactDrawer.Clipboard)
                    }
                    onToggleKeybinds={() =>
                        toggleCompactDrawer(CompactDrawer.Keybinds)
                    }
                />
            </Show>

            <Show when={!compact()}>
                <SideBar />
            </Show>

            <div
                class={[
                    "flex min-h-0 min-w-0 grow gap-2",
                    compact() ? "px-2" : undefined,
                ]}
                ref={element => setContainer(element)}
            >
                <div class="flex min-h-0 min-w-0 grow">
                    <PageContent page={currentPage()} />
                </div>

                <Show when={!compact() && sidePanelVisible()}>
                    <ResizeSeparator
                        label={translate(
                            Phrase.ResizeClipboardPanel,
                            undefined,
                        )}
                        width={() => layout().clipboardPanelWidth}
                        setWidth={width => {
                            setLayout(current => {
                                const next =
                                    current.withClipboardPanelWidth(width);

                                if (next === InvalidPanelWidth) {
                                    console.error(
                                        "invalid clipboard panel width",
                                        width,
                                    );

                                    return current;
                                }

                                return next;
                            });
                        }}
                        minWidth={MIN_CLIPBOARD_PANEL_WIDTH}
                        maxWidth={maximumClipboardPanelWidth}
                        resizedSide="end"
                        class="-mx-2"
                    />

                    <aside
                        class="flex min-h-0 shrink-0 flex-col gap-2 py-2"
                        aria-label={translate(Phrase.SidePanel, undefined)}
                        style={{width: `${layout().clipboardPanelWidth}px`}}
                    >
                        <div class="min-h-0 flex-1">
                            <ClipboardPanel />
                        </div>
                        <div class="min-h-0 flex-1">
                            <KeybindsPanel />
                        </div>
                    </aside>
                </Show>
            </div>

            <Show when={compact() && compactDrawer() === CompactDrawer.Sidebar}>
                <CompactPanel
                    open
                    onOpenChange={closeCompactPanel}
                    side="start"
                    label={translate(Phrase.SidePanel, undefined)}
                    class="w-[min(20rem,calc(100vw-2rem))]"
                >
                    <SideBar
                        mobile
                        onClose={closeCompactDrawer}
                        onNavigate={closeCompactDrawer}
                    />
                </CompactPanel>
            </Show>

            <Show
                when={compact() && compactDrawer() === CompactDrawer.Clipboard}
            >
                <CompactPanel
                    open
                    onOpenChange={closeCompactPanel}
                    side="end"
                    label={translate(Phrase.Clipboard, undefined)}
                    class="w-[min(24rem,calc(100vw-1rem))] p-2"
                >
                    <ClipboardPanel onClose={closeCompactDrawer} />
                </CompactPanel>
            </Show>

            <Show
                when={compact() && compactDrawer() === CompactDrawer.Keybinds}
            >
                <CompactPanel
                    open
                    onOpenChange={closeCompactPanel}
                    side="end"
                    label={translate(Phrase.Keybinds, undefined)}
                    class="w-[min(24rem,calc(100vw-1rem))] p-2"
                >
                    <KeybindsPanel onClose={closeCompactDrawer} />
                </CompactPanel>
            </Show>
        </div>
    );
};
