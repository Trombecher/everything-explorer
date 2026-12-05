import type {Accessor} from "solid-js";
import {createStore} from "solid-js";

import type {EverythingObject} from "@/model";

/**
 * An object stored in the virtual clipboard.
 *
 * Slots are addressed by their position; the first ten slots additionally have
 * number-key shortcuts in the object views.
 */
export type ClipboardSlot = {
    readonly name: string;
    readonly object: EverythingObject;
};

const defaultSlotName = (slots: readonly ClipboardSlot[]): string => {
    const names = new Set(slots.map(slot => slot.name));

    let number = 1;
    while (names.has(`Slot ${number}`)) number++;

    return `Slot ${number}`;
};

/**
 * The virtual clipboard as a value.
 *
 * Invariant: every slot name is non-empty (and has no surrounding whitespace).
 * Names are not required to be unique: the old app allowed renaming a slot to a
 * name that another slot already used, and nothing in the UI depends on
 * uniqueness.
 */
export class Clipboard {
    /**
     * Creates a clipboard if-and-only-if the slots satisfy the invariant.
     *
     * Use {@link restore} for untrusted data, where invalid slots should be
     * dropped instead of rejecting the whole clipboard.
     */
    public static create(
        slots: readonly ClipboardSlot[],
    ): Clipboard | undefined {
        for (const slot of slots) {
            if (slot.name.trim().length === 0) return undefined;
        }

        return new Clipboard(
            Object.freeze(
                slots.map(slot => ({name: slot.name, object: slot.object})),
            ),
        );
    }

    /**
     * Restores a clipboard from untrusted data, dropping invalid slots and
     * trimming names.
     */
    public static restore(slots: readonly ClipboardSlot[]): Clipboard {
        const restored: ClipboardSlot[] = [];

        for (const slot of slots) {
            const name = slot.name.trim();
            if (name.length === 0) continue;

            restored.push({name, object: slot.object});
        }

        return new Clipboard(Object.freeze(restored));
    }

    public static empty(): Clipboard {
        return new Clipboard(Object.freeze([]));
    }

    private constructor(public readonly slots: readonly ClipboardSlot[]) {}

    public withCopiedObject(object: EverythingObject): Clipboard {
        return new Clipboard(
            Object.freeze([
                {name: defaultSlotName(this.slots), object},
                ...this.slots,
            ]),
        );
    }

    public withRenamedSlot(slotIndex: number, newName: string): Clipboard {
        const slot = this.slots[slotIndex];
        if (slot === undefined) return this;

        const name = newName.trim();
        if (name.length === 0 || name === slot.name) return this;

        return new Clipboard(
            Object.freeze(
                this.slots.map((candidate, index) =>
                    index === slotIndex
                        ? {name, object: candidate.object}
                        : candidate,
                ),
            ),
        );
    }

    public withDeletedSlot(slotIndex: number): Clipboard {
        if (this.slots[slotIndex] === undefined) return this;

        return new Clipboard(
            Object.freeze(this.slots.filter((_, index) => index !== slotIndex)),
        );
    }
}

export type ClipboardState = {
    /**
     * The reactive clipboard value.
     */
    readonly state: Clipboard;

    readonly slots: Accessor<readonly ClipboardSlot[]>;

    /**
     * Inserts a new first slot with the given object and pushes all existing
     * slots down. The smallest unused default name is assigned.
     */
    copyObject(object: EverythingObject): void;

    renameSlot(index: number, name: string): void;

    deleteSlot(index: number): void;
};

/**
 * The virtual clipboard.
 *
 * This module only owns the clipboard data. Which object is copied or replaced
 * is decided by the object views that handle the clipboard shortcuts.
 */
export const createClipboardState = (
    initial: Clipboard = Clipboard.empty(),
): ClipboardState => {
    const [state, setState] = createStore(initial);

    return {
        state,

        slots: () => state.slots,

        copyObject(object) {
            setState(current => current.withCopiedObject(object));
        },

        renameSlot(index, name) {
            setState(current => current.withRenamedSlot(index, name));
        },

        deleteSlot(index) {
            setState(current => current.withDeletedSlot(index));
        },
    };
};
