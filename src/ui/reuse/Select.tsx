import {Select} from "@kobalte/core/select";
import CheckIcon from "@lucide/solid/icons/check";
import ChevronsUpDownIcon from "@lucide/solid/icons/chevrons-up-down";
import {type Element, Show} from "solid-js";

export namespace SelectVariant {
    export const Pill = Symbol();
    export const Field = Symbol();
    export const Filter = Symbol();
    export const SmallField = Symbol();
}

export type SelectVariant =
    | typeof SelectVariant.Pill
    | typeof SelectVariant.Field
    | typeof SelectVariant.Filter
    | typeof SelectVariant.SmallField;

const triggerClasses: Record<SelectVariant, string> = {
    [SelectVariant.Pill]:
        "flex max-w-80 min-w-48 rounded-full border border-line-subtle bg-surface-sunken p-1 text-left data-expanded:bg-surface-active",
    [SelectVariant.Field]:
        "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-2xl border border-line-subtle bg-surface-sunken px-3 py-2 text-left text-base text-fg data-disabled:cursor-not-allowed data-disabled:opacity-60 data-expanded:bg-surface-active",
    [SelectVariant.Filter]:
        "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-2xl border border-line-subtle bg-surface-sunken px-3 py-2 text-left text-sm text-fg data-disabled:cursor-not-allowed data-disabled:opacity-60 data-expanded:bg-surface-active",
    [SelectVariant.SmallField]:
        "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-line-subtle bg-surface-sunken px-2 py-1 text-left text-sm text-fg data-disabled:cursor-not-allowed data-disabled:opacity-60 data-expanded:bg-surface-active",
};

const valueClasses: Record<SelectVariant, string> = {
    [SelectVariant.Pill]: "min-w-0 truncate pl-2",
    [SelectVariant.Field]: "min-w-0 grow truncate",
    [SelectVariant.Filter]: "min-w-0 grow truncate",
    [SelectVariant.SmallField]: "min-w-0 grow truncate",
};

export default <T, I extends string>(props: {
    readonly options: readonly T[];
    readonly value: T;
    readonly onChange: (newValue: T) => void;
    readonly idFromValue: (value: T) => I;
    readonly idToValue: (id: I) => T;
    readonly class?: string;
    readonly stringifyValue: (value: T) => string;
    readonly description?: Element;
    readonly placeholder?: string;
    readonly ariaLabel?: string;
    readonly variant?: SelectVariant;
    readonly disabled?: boolean;
    readonly autoFocus?: boolean;
}) => {
    const variant = () => props.variant ?? SelectVariant.Pill;

    return (
        <Select<I>
            class={props.class}
            options={props.options.map(props.idFromValue)}
            value={props.idFromValue(props.value)}
            onChange={newValue => {
                if (newValue === null) return;

                props.onChange(props.idToValue(newValue));
            }}
            disallowEmptySelection
            disabled={props.disabled}
            placeholder={props.placeholder}
            itemComponent={itemProps => {
                const label = props.stringifyValue(
                    props.idToValue(itemProps.item.rawValue),
                );

                return (
                    <Select.Item
                        item={itemProps.item}
                        class="group flex items-center gap-2 rounded-xl px-2 py-1 select-none hover:bg-surface-hover"
                        title={label}
                    >
                        <Select.ItemLabel class="min-w-0 truncate">
                            {label}
                        </Select.ItemLabel>
                        <Select.Icon class="ml-auto hidden shrink-0 group-data-selected:block">
                            <CheckIcon />
                        </Select.Icon>
                    </Select.Item>
                );
            }}
        >
            <Show when={variant() === SelectVariant.Pill}>
                <div>
                    <Select.Label />
                    <Select.Description>{props.description}</Select.Description>
                </div>
            </Show>
            <Show when={variant() !== SelectVariant.Pill && props.ariaLabel}>
                {label => (
                    <Select.Label class="sr-only">{label()}</Select.Label>
                )}
            </Show>
            <Select.Trigger
                class={triggerClasses[variant()]}
                title={props.stringifyValue(props.value)}
                ref={element => {
                    if (!props.autoFocus) return;

                    queueMicrotask(() => element.focus());
                }}
            >
                <Select.Value<I> class={valueClasses[variant()]}>
                    {selected => (
                        <>
                            {props.stringifyValue(
                                props.idToValue(selected.selectedOption()),
                            )}
                        </>
                    )}
                </Select.Value>
                <Select.Icon class="ml-auto shrink-0">
                    <ChevronsUpDownIcon class="size-4 text-fg-muted" />
                </Select.Icon>
            </Select.Trigger>

            <Select.Portal>
                <Select.Content class="z-50 max-w-80 rounded-3xl border border-line-subtle bg-surface-panel p-2 shadow-raised select-none">
                    <Show when={props.description !== undefined}>
                        <h3 class="px-2 py-1 text-sm font-medium text-fg-muted">
                            {props.description}
                        </h3>
                    </Show>
                    <Select.Listbox class="max-h-72 overflow-y-auto" />
                </Select.Content>
            </Select.Portal>
        </Select>
    );
};
