import {SegmentedControl} from "@kobalte/core/segmented-control";
import {type Element, createSignal, For, onSettled} from "solid-js";

export type SegmentedControlOption<T> = {
    readonly value: T;
    readonly label: Element;
};

/**
 * A single-choice pill group used for tabs and other radio-style selections.
 */
export default <T,>(props: {
    readonly options: readonly SegmentedControlOption<T>[];
    readonly value: T;
    readonly onChange: (newValue: T) => void;
    readonly ariaLabel?: string;
    readonly disabled?: boolean;
    readonly class?: string;
}) => {
    const idForValue = (value: T) => {
        const index = props.options.findIndex(option => option.value === value);
        return index === -1 ? undefined : String(index);
    };

    // Disable the indicator transition for the first paint so a non-first
    // selected option does not slide in from the start when mounted.
    const [animate, setAnimate] = createSignal(false);
    onSettled(() => {
        const frame = requestAnimationFrame(() => setAnimate(true));
        return () => cancelAnimationFrame(frame);
    });

    const onChange = (value: string) => {
        if (value.length === 0) return;

        const option = props.options[Number(value)];
        if (option !== undefined && option.value !== props.value)
            props.onChange(option.value);
    };

    return (
        <SegmentedControl
            value={idForValue(props.value)}
            onChange={onChange}
            disabled={props.disabled}
            aria-label={props.ariaLabel}
            class={[
                "relative inline-flex flex-wrap items-center gap-0.5 rounded-full border border-line-subtle bg-surface-sunken p-1",
                props.class,
            ]}
        >
            <SegmentedControl.Indicator
                class={[
                    // Kobalte positions the indicator relative to the padding
                    // box, so offset it by the root's 1px border to line up
                    // with the items' border-box coordinates.
                    "pointer-events-none absolute -top-px -left-px rounded-full bg-surface-active shadow-sm",
                    animate()
                        ? "transition-[transform,width] duration-200 ease-out"
                        : "",
                ]}
            />
            <For each={props.options}>
                {(option, index) => (
                    <SegmentedControl.Item
                        value={String(index())}
                        onPointerDown={event => {
                            // Mouse presses commit right away, so switching
                            // feels responsive. Touch and pen presses can turn
                            // into a scroll gesture (in which case no click is
                            // emitted), so they are handled on click. Keyboard
                            // selection also goes through the native radio
                            // input's change event.
                            if (
                                event.pointerType !== "mouse"
                                || event.button !== 0
                            )
                                return;
                            if (props.disabled || option.value === props.value)
                                return;

                            props.onChange(option.value);
                        }}
                        class="relative flex items-center rounded-full px-3.5 py-1 text-sm font-medium text-fg-muted select-none hover:text-fg data-checked:text-fg-strong data-disabled:cursor-not-allowed data-disabled:opacity-60"
                    >
                        <SegmentedControl.ItemInput />
                        <SegmentedControl.ItemLabel class="flex items-center gap-1">
                            {option.label}
                        </SegmentedControl.ItemLabel>
                    </SegmentedControl.Item>
                )}
            </For>
        </SegmentedControl>
    );
};
