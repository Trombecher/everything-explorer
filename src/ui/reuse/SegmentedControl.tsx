import {createEffect, createUniqueId, type Element, For} from "solid-js";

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
    const name = createUniqueId();
    let root!: HTMLDivElement;
    let indicator!: HTMLDivElement;

    const layout = (selectedIndex: number) => {
        const items = Array.from(
            root.querySelectorAll<HTMLElement>("[data-segment]"),
        );

        // Inline controls stay pill-shaped, while wrapped ones use the app's
        // ordinary corner rounding so they do not turn oval.
        const firstTop = items[0]?.getBoundingClientRect().top;
        const wrapped =
            firstTop !== undefined
            && items.some(
                element =>
                    Math.abs(element.getBoundingClientRect().top - firstTop)
                    > 0.5,
            );
        if (wrapped) root.dataset.multiline = "";
        else delete root.dataset.multiline;

        const item = items[selectedIndex];
        indicator.hidden = !item;
        if (!item) return;

        const bounds = root.getBoundingClientRect();
        const rect = item.getBoundingClientRect();
        indicator.style.width = `${rect.width}px`;
        indicator.style.height = `${rect.height}px`;
        indicator.style.transform = `translate(${rect.left - bounds.left}px, ${rect.top - bounds.top}px)`;
    };

    createEffect(
        () => ({
            selectedIndex: props.options.findIndex(
                option => option.value === props.value,
            ),
            options: props.options,
        }),
        ({selectedIndex}) => {
            layout(selectedIndex);

            const items = Array.from(
                root.querySelectorAll<HTMLElement>("[data-segment]"),
            );
            const observer = new ResizeObserver(() => layout(selectedIndex));
            observer.observe(root);
            for (const element of items) observer.observe(element);

            // Enable transitions only after the initial position has painted,
            // otherwise the indicator slides in from the top-left corner.
            const readyFrame =
                indicator.dataset.ready === undefined
                    ? requestAnimationFrame(() => {
                          indicator.dataset.ready = "";
                      })
                    : undefined;

            return () => {
                observer.disconnect();
                if (readyFrame !== undefined) cancelAnimationFrame(readyFrame);
            };
        },
    );

    const select = (value: T) => {
        if (props.disabled || props.value === value) return;
        props.onChange(value);
    };

    return (
        <div
            ref={element => (root = element)}
            role="radiogroup"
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
                    <label
                        data-segment={index()}
                        class="relative flex cursor-default items-center rounded-full px-3.5 py-1 text-sm font-medium text-fg-muted transition-colors select-none hover:text-fg has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-primary data-checked:text-fg-strong data-disabled:cursor-not-allowed data-disabled:opacity-60"
                        data-checked={
                            props.value === option.value ? "" : undefined
                        }
                        data-disabled={props.disabled ? "" : undefined}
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

                            select(option.value);
                        }}
                    >
                        <input
                            type="radio"
                            name={name}
                            class="sr-only"
                            checked={props.value === option.value}
                            disabled={props.disabled}
                            onChange={() => select(option.value)}
                        />
                        <span class="flex items-center gap-1">
                            {option.label}
                        </span>
                    </label>
                )}
            </For>
        </div>
    );
};
