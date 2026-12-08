import {createSignal, onSettled} from "solid-js";

import {useLayoutState} from "@/context";
import {InvalidPanelWidth} from "@/state/app";

export const MIN_CLIPBOARD_PANEL_WIDTH = 260;

/**
 * The main content is never squeezed below this width when resizing the
 * clipboard panel.
 */
export const MIN_MAIN_CONTENT_WIDTH = 420;

const maximumWidthFor = (containerWidth: number) =>
    Math.max(
        MIN_CLIPBOARD_PANEL_WIDTH,
        containerWidth - MIN_MAIN_CONTENT_WIDTH,
    );

const clampWidthFor = (width: number, containerWidth: number) =>
    Math.min(
        Math.max(width, MIN_CLIPBOARD_PANEL_WIDTH),
        maximumWidthFor(containerWidth),
    );

export const createClipboardPanelResize = () => {
    const [, setLayout] = useLayoutState();

    let container: HTMLDivElement | undefined;

    /**
     * The measured width of the container. The observer feeds it so the maximum
     * is reactive (it drives `aria-valuemax`).
     */
    const [containerWidth, setContainerWidth] = createSignal(0);

    const maximumClipboardPanelWidth = () => maximumWidthFor(containerWidth());

    const clampClipboardPanelWidth = (width: number) =>
        clampWidthFor(width, containerWidth());

    onSettled(() => {
        if (!container) return;

        setContainerWidth(container.getBoundingClientRect().width);

        const observer = new ResizeObserver(() => {
            if (!container) return;

            const width = container.getBoundingClientRect().width;

            setContainerWidth(width);
            setLayout(current => {
                const next = current.withClipboardPanelWidth(
                    clampWidthFor(current.clipboardPanelWidth, width),
                );

                if (next === InvalidPanelWidth) {
                    // Proven unreachable: `clampWidthFor` returns
                    // `Math.min(Math.max(width, MIN), Math.max(MIN, containerWidth - MIN_MAIN))`.
                    // `width` is a validated finite positive panel width,
                    // `containerWidth` is `getBoundingClientRect().width`
                    // (finite), and both `Math.max` arms are at least `MIN`,
                    // so the result is finite and `>= MIN`. `MIN` is a valid
                    // panel width.
                    throw new Error(
                        "there is a bug in the code; invariant `clampWidthFor yields a finite width >= MIN_CLIPBOARD_PANEL_WIDTH` is violated",
                    );
                }

                return next;
            });
        });

        observer.observe(container);

        return () => observer.disconnect();
    });

    const setContainer = (el: HTMLDivElement) => {
        container = el;
    };

    return {setContainer, maximumClipboardPanelWidth, clampClipboardPanelWidth};
};
