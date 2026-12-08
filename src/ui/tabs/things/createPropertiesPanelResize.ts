import {createSignal, onSettled} from "solid-js";

import {useLayoutState} from "@/context";
import {InvalidPanelWidth} from "@/state/app";

export const MIN_PROPERTIES_PANEL_WIDTH = 240;

/**
 * The atom list is never squeezed below this width when resizing the properties
 * panel.
 */
export const MIN_ATOM_LIST_WIDTH = 280;

const maximumWidthFor = (containerWidth: number) =>
    Math.max(MIN_PROPERTIES_PANEL_WIDTH, containerWidth - MIN_ATOM_LIST_WIDTH);

const clampWidthFor = (width: number, containerWidth: number) =>
    Math.min(
        Math.max(width, MIN_PROPERTIES_PANEL_WIDTH),
        maximumWidthFor(containerWidth),
    );

export const createPropertiesPanelResize = () => {
    const [, setLayout] = useLayoutState();

    let container: HTMLDivElement | undefined;

    /**
     * The measured width of the container. The observer feeds it so the maximum
     * is reactive (it drives `aria-valuemax`).
     */
    const [containerWidth, setContainerWidth] = createSignal(0);

    const maximumPropertiesPanelWidth = () => maximumWidthFor(containerWidth());

    const clampPropertiesPanelWidth = (width: number) =>
        clampWidthFor(width, containerWidth());

    onSettled(() => {
        if (!container) return;

        setContainerWidth(container.getBoundingClientRect().width);

        const observer = new ResizeObserver(() => {
            if (!container) return;

            const width = container.getBoundingClientRect().width;

            setContainerWidth(width);
            setLayout(current => {
                const next = current.withPropertiesPanelWidth(
                    clampWidthFor(current.propertiesPanelWidth, width),
                );

                if (next === InvalidPanelWidth) {
                    // Proven unreachable: `clampWidthFor` returns
                    // `Math.min(Math.max(width, MIN), Math.max(MIN, containerWidth - MIN_ATOM_LIST))`.
                    // `width` is a validated finite positive panel width,
                    // `containerWidth` is `getBoundingClientRect().width`
                    // (finite), and both `Math.max` arms are at least `MIN`,
                    // so the result is finite and `>= MIN`. `MIN` is a valid
                    // panel width.
                    throw new Error(
                        "there is a bug in the code; invariant `clampWidthFor yields a finite width >= MIN_PROPERTIES_PANEL_WIDTH` is violated",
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

    return {
        setContainer,
        maximumPropertiesPanelWidth,
        clampPropertiesPanelWidth,
    };
};
