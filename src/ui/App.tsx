import {createEffect, createMemo, Show} from "solid-js";

import {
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
import KeybindsPanel from "./keybinds/KeybindsPanel";
import PageContent from "./PageContent";
import ResizeSeparator from "./reuse/ResizeSeparator";
import SideBar from "./sidebar/SideBar";

export default () => {
    const [layout, setLayout] = useLayoutState();
    const currentPage = useCurrentPage();
    const [preferences] = usePreferencesState();
    const [, requestTransition] = useWorkspaceState();
    const translate = useTranslate();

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

    return (
        <>
            <SideBar />
            <div
                class="flex min-h-0 min-w-0 grow gap-2"
                ref={element => setContainer(element)}
            >
                <div class="flex min-h-0 min-w-0 grow">
                    <PageContent page={currentPage()} />
                </div>

                <Show when={sidePanelVisible()}>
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
        </>
    );
};
