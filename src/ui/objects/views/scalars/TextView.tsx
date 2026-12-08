import {TextField} from "@kobalte/core/text-field";
import {createEffect, createSignal} from "solid-js";

import {ObjectType, type TextObject} from "@/model";

export default (props: {
    readonly text: TextObject;
    readonly setText: ((newText: TextObject) => void) | undefined;
}) => {
    const [text, setText] = createSignal("");
    const [editing, setEditing] = createSignal(false);

    const displayedText = () => (editing() ? text() : props.text.text);

    createEffect(
        () => ({editing: editing(), text: props.text.text}),
        ({editing, text}) => {
            if (editing) return;

            setText(text);
        },
    );

    return (
        <TextField
            as="span"
            value={displayedText()}
            onChange={setText}
            readOnly={!props.setText}
            class="flex items-center"
        >
            <span>"</span>
            <TextField.Input
                spellcheck={false}
                onFocus={() => {
                    if (!props.setText) return;

                    setText(props.text.text);
                    setEditing(true);
                }}
                onKeyDown={e => {
                    if (e.key === "Enter") {
                        e.currentTarget.blur();
                    }
                }}
                onBlur={() => {
                    if (props.setText) {
                        const newText = text();

                        if (newText !== props.text.text) {
                            props.setText({
                                type: ObjectType.Text,
                                text: newText,
                            });
                        }
                    }

                    setEditing(false);
                }}
                class="block field-sizing-content focus:min-w-16"
            />
            <span>"</span>
        </TextField>
    );
};
