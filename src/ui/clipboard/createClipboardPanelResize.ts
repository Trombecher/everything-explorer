import {createPanelResize} from "@/ui/reuse/createPanelResize";

export const MIN_CLIPBOARD_PANEL_WIDTH = 260;

/**
 * The main content is never squeezed below this width when resizing the
 * clipboard panel.
 */
export const MIN_MAIN_CONTENT_WIDTH = 420;

export const createClipboardPanelResize = () => {
    const {setContainer, maximumPanelWidth, clampPanelWidth} =
        createPanelResize({
            minPanelWidth: MIN_CLIPBOARD_PANEL_WIDTH,
            minContentWidth: MIN_MAIN_CONTENT_WIDTH,
            readWidth: layout => layout.clipboardPanelWidth,
            withWidth: (layout, width) => layout.withClipboardPanelWidth(width),
        });

    return {
        setContainer,
        maximumClipboardPanelWidth: maximumPanelWidth,
        clampClipboardPanelWidth: clampPanelWidth,
    };
};
