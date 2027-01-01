import {TextField} from "@kobalte/core/text-field";
import DivideIcon from "@lucide/solid/icons/divide";
import {createSignal, flush} from "solid-js";

import {
    formatRational,
    type EverythingObject,
    type FractionObject,
    parseRationalText,
    rationalObject,
} from "@/model";

export default (props: {
    readonly fraction: FractionObject;
    readonly setFraction: ((newObject: EverythingObject) => void) | undefined;
}) => {
    const [text, setText] = createSignal("");
    const [editing, setEditing] = createSignal(false);
    const [invalid, setInvalid] = createSignal(false);

    const currentRational = () => ({
        numerator: props.fraction.numerator,
        denominator: props.fraction.denominator,
    });
    const displayedText = () =>
        editing() ? text() : formatRational(currentRational());

    return (
        <>
            <DivideIcon class="shrink-0" />
            <TextField
                as="span"
                value={displayedText()}
                onChange={newText => {
                    setText(newText);
                    setInvalid(parseRationalText(newText) === undefined);
                }}
                validationState={invalid() ? "invalid" : undefined}
                readOnly={!props.setFraction}
                class="flex items-center"
            >
                <TextField.Input
                    spellcheck={false}
                    autocomplete="off"
                    title={formatRational(currentRational())}
                    onFocus={event => {
                        if (!props.setFraction) return;

                        setText(formatRational(currentRational()));
                        setInvalid(false);
                        setEditing(true);
                        event.currentTarget.select();
                    }}
                    onKeyDown={event => {
                        if (event.isComposing) return;

                        if (event.key === "Enter") {
                            event.currentTarget.blur();
                        } else if (event.key === "Escape") {
                            setText(formatRational(currentRational()));
                            setInvalid(false);
                            flush();
                            event.currentTarget.blur();
                        }
                    }}
                    onBlur={() => {
                        const rational = parseRationalText(text());

                        if (
                            rational !== undefined
                            && props.setFraction
                            && (rational.numerator !== props.fraction.numerator
                                || rational.denominator
                                    !== props.fraction.denominator)
                        ) {
                            props.setFraction(rationalObject(rational));
                        }

                        setEditing(false);
                        setInvalid(false);
                    }}
                    class="block field-sizing-content pr-2 text-center focus:min-w-16 data-invalid:outline-2 data-invalid:outline-danger"
                />
            </TextField>
        </>
    );
};
