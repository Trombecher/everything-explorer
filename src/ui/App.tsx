import {useCurrentPage, useLayoutState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {InvalidPanelWidth} from "@/state/app";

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
    const translate = useTranslate();

    const {setContainer, maximumClipboardPanelWidth} =
        createClipboardPanelResize();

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

                <ResizeSeparator
                    label={translate(Phrase.ResizeClipboardPanel, undefined)}
                    width={() => layout().clipboardPanelWidth}
                    setWidth={width => {
                        setLayout(current => {
                            const next = current.withClipboardPanelWidth(width);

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
            </div>
        </>
    );
};
