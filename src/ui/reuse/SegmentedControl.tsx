import {RadioGroup} from "@kobalte/core/radio-group";
import {type Element, createEffect, For} from "solid-js";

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

    // Kobalte's SegmentedControl reads the initial value outside a tracking
    // scope. Use its underlying radio group and track the selection here.
    let indicator!: HTMLDivElement;
    createEffect(
        () => idForValue(props.value),
        id => {
            const root = indicator.parentElement;
            const item = root?.querySelector<HTMLElement>(
                `[data-segment="${id}"]`,
            );
            indicator.hidden = !item;
            if (!root || !item) return;

            const items = Array.from(
                root.querySelectorAll<HTMLElement>("[data-segment]"),
            );
            const position = () => {
                const bounds = root.getBoundingClientRect();
                const rect = item.getBoundingClientRect();
                indicator.style.width = `${rect.width}px`;
                indicator.style.height = `${rect.height}px`;
                indicator.style.transform = `translate(${rect.left - bounds.left}px, ${rect.top - bounds.top}px)`;

                // Inline controls stay pill-shaped, while wrapped ones use the
                // app's ordinary corner rounding so they do not turn oval.
                const firstTop = items[0]?.getBoundingClientRect().top;
                const wrapped =
                    firstTop !== undefined
                    && items.some(
                        element =>
                            Math.abs(
                                element.getBoundingClientRect().top - firstTop,
                            ) > 0.5,
                    );
                if (wrapped) root.dataset.multiline = "";
                else delete root.dataset.multiline;
            };
            position();
            // Enable transitions only after the initial position has painted,
            // otherwise the indicator slides in from the top-left corner.
            const readyFrame =
                indicator.dataset.ready === undefined
                    ? requestAnimationFrame(() => {
                          indicator.dataset.ready = "";
                      })
                    : undefined;
            const observer = new ResizeObserver(position);
            observer.observe(root);
            for (const element of items) observer.observe(element);
            return () => {
                observer.disconnect();
                if (readyFrame !== undefined) cancelAnimationFrame(readyFrame);
            };
        },
    );

    const onChange = (value: string) => {
        if (value.length === 0) return;

        const option = props.options[Number(value)];
        if (option !== undefined && option.value !== props.value)
            props.onChange(option.value);
    };

    return (
        <RadioGroup
            orientation="horizontal"
            value={idForValue(props.value)}
            onChange={onChange}
            disabled={props.disabled}
            aria-label={props.ariaLabel}
            class={[
                "relative inline-flex flex-wrap items-center gap-0.5 rounded-full border border-surface-raised-line bg-surface-raised p-1 data-multiline:rounded-2xl",
                props.class,
            ]}
        >
            <div
                ref={element => (indicator = element)}
                role="presentation"
                class="pointer-events-none absolute -top-px -left-px rounded-full bg-surface-raised-strong shadow-sm transition-none data-ready:transition-[transform,width] data-ready:duration-200 data-ready:ease-out"
            />
            <For each={props.options}>
                {(option, index) => (
                    <RadioGroup.Item
                        value={String(index())}
                        data-segment={index()}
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
                        <RadioGroup.ItemInput />
                        <RadioGroup.ItemLabel class="flex items-center gap-1">
                            {option.label}
                        </RadioGroup.ItemLabel>
                    </RadioGroup.Item>
                )}
            </For>
        </RadioGroup>
    );
};
