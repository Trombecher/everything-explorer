import type {EverythingObject} from "@/model";
import type {Clipboard, StoreStateSetter} from "@/state/app";

/**
 * Maps a physical digit key to a clipboard slot index. `0` addresses the tenth
 * slot.
 */
const slotIndexFromKey = (event: KeyboardEvent): number | undefined => {
    const match = /^(?:Digit|Numpad)([0-9])$/.exec(event.code);
    const digit = match
        ? Number(match[1])
        : /^[0-9]$/.test(event.key)
          ? Number(event.key)
          : undefined;

    if (digit === undefined) return undefined;

    return digit === 0 ? 9 : digit - 1;
};

const isTextInputTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;

    // Read-only fields cannot edit text, so clipboard shortcuts can still act
    // on the object they display.
    if (
        target instanceof HTMLInputElement
        || target instanceof HTMLTextAreaElement
    ) {
        return !target.readOnly;
    }

    return target.tagName === "SELECT" || target.isContentEditable;
};

const handled = (event: KeyboardEvent) => {
    event.preventDefault();
    event.stopPropagation();

    return true;
};

/**
 * Handles the clipboard shortcuts of an object view.
 *
 * The object view owns these shortcuts because it already knows the focused
 * object and how to replace it. The clipboard itself does not know anything
 * about selections.
 */
export const handleClipboardKeyDown = (options: {
    readonly event: KeyboardEvent;
    readonly object: EverythingObject;
    readonly setObject:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
    readonly clipboard: Clipboard;
    readonly setClipboard: StoreStateSetter<Clipboard>;
}): boolean => {
    const {event, clipboard, setClipboard} = options;

    if (
        !event.altKey
        || event.metaKey
        || event.shiftKey
        || event.repeat
        || isTextInputTarget(event.target)
    )
        return false;

    if (event.ctrlKey) {
        if (event.code === "KeyN" || event.key.toLowerCase() === "n") {
            setClipboard(current => current.withCopiedObject(options.object));
            return handled(event);
        }

        return false;
    }

    // Replace the focused object with the object of a slot.
    const index = slotIndexFromKey(event);
    if (index === undefined) return false;

    const slot = clipboard.slots[index];
    if (!slot || !options.setObject) return false;

    options.setObject(slot.object);
    return handled(event);
};
