import {createUniqueId, type Element, For, onSettled} from "solid-js";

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

    onSettled(() => {
        const update = () => {
            const items = Array.from(root.children) as HTMLElement[];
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
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(root);
        return () => observer.disconnect();
    });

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
            <For each={props.options}>
                {option => (
                    <label
                        class="relative flex cursor-pointer items-center rounded-full px-3.5 py-1 text-sm font-medium text-fg-muted transition-colors select-none hover:text-fg has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-primary data-checked:bg-surface-raised-strong data-checked:text-fg-strong data-checked:shadow-sm data-disabled:cursor-not-allowed data-disabled:opacity-60"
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
