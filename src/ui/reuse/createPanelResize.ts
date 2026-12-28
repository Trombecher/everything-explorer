import {type Accessor, createSignal, onSettled} from "solid-js";

import {useLayoutState} from "@/context";
import {InvalidPanelWidth, type PanelLayout} from "@/state/app";

export type PanelResizeOptions = {
    /**
     * The panel is never made narrower than this width in px.
     */
    readonly minPanelWidth: number;

    /**
     * The content next to the panel is never squeezed below this width in px.
     */
    readonly minContentWidth: number;

    /**
     * Reads the panel width from the layout.
     */
    readonly readWidth: (layout: PanelLayout) => number;

    /**
     * Applies a panel width to the layout.
     */
    readonly withWidth: (
        layout: PanelLayout,
        width: number,
    ) => PanelLayout | typeof InvalidPanelWidth;
};

export type PanelResize = {
    readonly setContainer: (element: HTMLDivElement) => void;

    /**
     * The largest panel width in px that keeps the remaining content at least
     * `minContentWidth` wide. Reactive to the measured container width.
     */
    readonly maximumPanelWidth: Accessor<number>;

    /**
     * Clamps a panel width in px to the bounds for the measured container.
     */
    readonly clampPanelWidth: (width: number) => number;
};

const maximumWidthFor = (
    containerWidth: number,
    minPanelWidth: number,
    minContentWidth: number,
) => Math.max(minPanelWidth, containerWidth - minContentWidth);

export const createPanelResize = (options: PanelResizeOptions): PanelResize => {
    const [, setLayout] = useLayoutState();
    let container: HTMLDivElement | undefined;

    /**
     * The measured width of the container. The observer feeds it so the maximum
     * is reactive (it drives `aria-valuemax`).
     */
    const [containerWidth, setContainerWidth] = createSignal(0);

    const maximumWidthForContainer = (width: number) =>
        maximumWidthFor(width, options.minPanelWidth, options.minContentWidth);

    const clampWidthForContainer = (width: number, observedWidth: number) =>
        Math.min(
            Math.max(width, options.minPanelWidth),
            maximumWidthForContainer(observedWidth),
        );

    const maximumPanelWidth = () => maximumWidthForContainer(containerWidth());

    const clampPanelWidth = (width: number) =>
        clampWidthForContainer(width, containerWidth());

    onSettled(() => {
        if (!container) return;

        setContainerWidth(container.getBoundingClientRect().width);

        const observer = new ResizeObserver(() => {
            if (!container) return;

            const width = container.getBoundingClientRect().width;

            setContainerWidth(width);

            // A hidden container has zero width. Clamping against it would
            // overwrite the stored panel width with the minimum, so wait for a
            // visible measurement before updating the layout.
            if (width <= 0) return;

            setLayout(current => {
                const currentWidth = options.readWidth(current);
                const nextWidth = clampWidthForContainer(currentWidth, width);

                if (nextWidth === currentWidth) return current;

                const next = options.withWidth(current, nextWidth);

                if (next === InvalidPanelWidth) {
                    // Proven unreachable: `clampWidthForContainer` returns
                    // `Math.min(Math.max(width, minPanelWidth), Math.max(minPanelWidth, observedWidth - minContentWidth))`.
                    // `options.readWidth` returns a validated finite positive
                    // panel width, `observedWidth` is
                    // `getBoundingClientRect().width` (finite), and both
                    // `Math.max` arms are at least `minPanelWidth`, so the
                    // result is finite and `>= minPanelWidth`. `minPanelWidth`
                    // is a valid panel width.
                    throw new Error(
                        "there is a bug in the code; invariant `clampWidthFor yields a finite width >= minPanelWidth` is violated",
                    );
                }

                return next;
            });
        });

        observer.observe(container);

        return () => observer.disconnect();
    });

    const setContainer = (element: HTMLDivElement) => {
        container = element;
    };

    return {setContainer, maximumPanelWidth, clampPanelWidth};
};
