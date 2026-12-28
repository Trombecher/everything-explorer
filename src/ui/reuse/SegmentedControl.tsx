import {SegmentedControl} from "@kobalte/core/segmented-control";
import {type Element, For} from "solid-js";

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

    const onChange = (value: string) => {
        if (value.length === 0) return;

        const option = props.options[Number(value)];
        if (option !== undefined) props.onChange(option.value);
    };

    return (
        <SegmentedControl
            value={idForValue(props.value)}
            onChange={onChange}
            disabled={props.disabled}
            aria-label={props.ariaLabel}
            class={[
                "inline-flex flex-wrap items-center gap-0.5 rounded-2xl bg-surface-control p-0.5",
                props.class,
            ]}
        >
            <For each={props.options}>
                {(option, index) => (
                    <SegmentedControl.Item
                        value={String(index())}
                        class="relative flex cursor-pointer items-center rounded-xl px-2.5 py-1 text-sm font-medium text-fg-muted transition-colors select-none hover:text-fg data-checked:bg-surface-panel data-checked:text-fg-strong data-checked:shadow-sm data-disabled:cursor-not-allowed data-disabled:opacity-60"
                    >
                        <SegmentedControl.ItemInput />
                        <SegmentedControl.ItemLabel class="flex cursor-pointer items-center gap-1">
                            {option.label}
                        </SegmentedControl.ItemLabel>
                    </SegmentedControl.Item>
                )}
            </For>
        </SegmentedControl>
    );
};
