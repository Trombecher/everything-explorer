import type {Accessor} from "solid-js";
import {createSignal, onSettled} from "solid-js";

/**
 * Px the resized pane grows or shrinks per arrow key press.
 */
const DEFAULT_KEYBOARD_STEP = 16;

/**
 * Vertical drag handle that resizes the pane next to it.
 *
 * Dragging with the mouse and pressing the arrow keys are both supported. The
 * handle is focusable and announced as a separator to screen readers.
 */
export default (props: {
    /**
     * Label announced by screen readers.
     */
    readonly label: string;

    /**
     * Current width of the resized pane in px.
     */
    readonly width: Accessor<number>;

    /**
     * Called with the new width in px whenever the user resizes.
     */
    readonly setWidth: (width: number) => void;

    /**
     * Lower bound of the width in px.
     */
    readonly minWidth: number;

    /**
     * Upper bound of the width in px. May be reactive.
     */
    readonly maxWidth: number | Accessor<number>;

    /**
     * The side of the separator that the resized pane is on. A pane on the
     * `end` side grows when the separator is dragged left.
     */
    readonly resizedSide?: "start" | "end";

    /**
     * Width change in px per arrow key press.
     */
    readonly keyboardStep?: number;

    readonly class?: string;
}) => {
    const [resizing, setResizing] = createSignal(false);

    let dragOrigin:
        | {
              readonly pointerId: number;
              readonly pointerX: number;
              readonly width: number;
              readonly userSelect: string;
          }
        | undefined;

    const maximumWidth = () =>
        typeof props.maxWidth === "function"
            ? props.maxWidth()
            : props.maxWidth;

    const applyWidth = (width: number) => {
        props.setWidth(
            Math.min(
                Math.max(width, props.minWidth),
                Math.max(props.minWidth, maximumWidth()),
            ),
        );
    };

    const releaseSelection = () => {
        if (!dragOrigin) return;

        document.body.style.userSelect = dragOrigin.userSelect;
        dragOrigin = undefined;
    };

    onSettled(() => releaseSelection);

    const stopResizing = (event: PointerEvent) => {
        if (dragOrigin?.pointerId !== event.pointerId) return;
        releaseSelection();
        setResizing(false);
    };

    return (
        <div
            class={[
                "group flex w-2 shrink-0 cursor-col-resize touch-none items-center justify-center",
                props.class,
            ]}
            role="separator"
            aria-orientation="vertical"
            aria-label={props.label}
            aria-valuemin={props.minWidth}
            aria-valuemax={Math.max(props.minWidth, maximumWidth())}
            aria-valuenow={Math.round(props.width())}
            tabindex={0}
            onPointerDown={event => {
                if (dragOrigin || event.button !== 0) return;

                event.preventDefault();
                dragOrigin = {
                    pointerId: event.pointerId,
                    pointerX: event.clientX,
                    width: props.width(),
                    userSelect: document.body.style.userSelect,
                };
                document.body.style.userSelect = "none";
                setResizing(true);
                event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={event => {
                if (dragOrigin?.pointerId !== event.pointerId) return;

                const pointerDelta = event.clientX - dragOrigin.pointerX;

                applyWidth(
                    dragOrigin.width
                        + (props.resizedSide === "start"
                            ? pointerDelta
                            : -pointerDelta),
                );
            }}
            onPointerUp={event => {
                stopResizing(event);

                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                }
            }}
            onPointerCancel={stopResizing}
            onLostPointerCapture={stopResizing}
            onKeyDown={event => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                    return;

                event.preventDefault();

                const pointerDelta =
                    (event.key === "ArrowLeft" ? -1 : 1)
                    * (props.keyboardStep ?? DEFAULT_KEYBOARD_STEP);

                applyWidth(
                    props.width()
                        + (props.resizedSide === "start"
                            ? pointerDelta
                            : -pointerDelta),
                );
            }}
        >
            <div
                class={[
                    "h-full w-1 rounded-full",
                    resizing()
                        ? "bg-primary"
                        : "bg-transparent group-hover:bg-primary/60 group-focus-visible:bg-primary/60",
                ]}
            />
        </div>
    );
};
