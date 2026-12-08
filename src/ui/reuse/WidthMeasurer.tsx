import type {Accessor, Element} from "solid-js";
import {createSignal, onSettled} from "solid-js";

/**
 * Measures the width of its container and passes an accessor for it to
 * `children`.
 *
 * The accessor is stable, so `children` is only called once. Call it where the
 * width is needed to avoid recreating the children on every resize.
 *
 * Use this to measure a whole list once instead of measuring every item.
 */
export default (props: {
    readonly class?: string;
    readonly children: (widthInPixels: Accessor<number>) => Element;
}) => {
    // Start "wide" (Infinity) so the first paint uses the row layout instead of
    // flashing a column. The first measurement in `onSettled` then commits the
    // real width and may reflow once. Measuring sooner is not reliable: the ref
    // has no layout yet, and starting at 0 would only flip the flash to the
    // other direction.
    const [width, setWidth] = createSignal(Number.POSITIVE_INFINITY);

    let container: HTMLDivElement | undefined;

    onSettled(() => {
        if (!container) return;

        const updateWidth = () => {
            const width = container?.getBoundingClientRect().width ?? 0;

            if (width > 0) setWidth(width);
        };

        updateWidth();

        const resizeObserver = new ResizeObserver(updateWidth);
        resizeObserver.observe(container);

        return () => resizeObserver.disconnect();
    });

    return (
        <div
            class={props.class}
            ref={el => {
                container = el;
            }}
        >
            {props.children(width)}
        </div>
    );
};
