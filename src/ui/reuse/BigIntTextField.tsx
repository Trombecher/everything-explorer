import {TextField} from "@kobalte/core/text-field";
import {createSignal, flush} from "solid-js";

const DECIMAL_INTEGER_PATTERN = /^[+-]?\d+$/;

const parseDecimalInteger = (
    text: string,
    isValid: ((value: bigint) => boolean) | undefined,
): bigint | undefined => {
    const trimmed = text.trim();

    if (!DECIMAL_INTEGER_PATTERN.test(trimmed)) return undefined;

    try {
        const value = BigInt(trimmed);
        return isValid && !isValid(value) ? undefined : value;
    } catch {
        return undefined;
    }
};

export default (props: {
    readonly value: bigint;
    readonly setValue: ((newValue: bigint) => void) | undefined;

    /**
     * Text shown while the field is not being edited. Defaults to the decimal
     * representation of the value.
     */
    readonly formatValue?: (value: bigint) => string;

    /**
     * Additional validation applied after parsing. Invalid input is shown with
     * a red outline and is not committed.
     */
    readonly isValid?: (value: bigint) => boolean;

    readonly title?: string;
    readonly inputClass?: string;
    readonly widthInPixels?: number;
}) => {
    const [editing, setEditing] = createSignal(false);
    const [invalid, setInvalid] = createSignal(false);

    // Writable derived signal: while not editing it shows the formatted value,
    // and while editing it keeps the drafted text. A write from a handler
    // below becomes the value that a later value change re-derives from.
    const formatValue = () =>
        props.formatValue?.(props.value) ?? String(props.value);

    const [text, setText] = createSignal<string>(prev =>
        editing() ? (prev ?? formatValue()) : formatValue(),
    );

    const updateValidation = (newText: string) => {
        setInvalid(parseDecimalInteger(newText, props.isValid) === undefined);
    };

    return (
        <TextField
            value={text()}
            onChange={newText => {
                setText(newText);
                updateValidation(newText);
            }}
            validationState={invalid() ? "invalid" : undefined}
            readOnly={!props.setValue}
            class={
                props.widthInPixels === undefined
                    ? "block min-w-0"
                    : "block shrink-0"
            }
            style={
                props.widthInPixels === undefined
                    ? undefined
                    : {width: `${props.widthInPixels}px`}
            }
        >
            <TextField.Input
                spellcheck={false}
                title={props.title}
                onFocus={() => {
                    if (!props.setValue) return;

                    setText(String(props.value));
                    setInvalid(false);
                    setEditing(true);
                }}
                onKeyDown={e => {
                    if (e.key === "Enter") {
                        // Focus object.
                        e.currentTarget.parentElement?.parentElement?.focus();
                    } else if (e.key === "Escape") {
                        setText(formatValue());
                        setInvalid(false);
                        flush();
                        e.currentTarget.blur();
                    }
                }}
                onBlur={() => {
                    const value = parseDecimalInteger(text(), props.isValid);

                    if (
                        value !== undefined
                        && props.setValue
                        && value !== props.value
                    ) {
                        props.setValue(value);
                    }

                    setEditing(false);
                    setInvalid(false);
                }}
                class={[
                    "block data-invalid:outline-2 data-invalid:outline-danger",
                    props.widthInPixels === undefined
                        ? "field-sizing-content"
                        : "w-full truncate focus:text-clip",
                    props.inputClass,
                ]}
            />
        </TextField>
    );
};
