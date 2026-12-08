import {createContext, useContext} from "solid-js";

import type {EverythingObject} from "@/model";

import type {StoreStateHandle} from "./stateHandle";

/**
 * A slot name is empty or only whitespace.
 */
export const InvalidSlotName = Symbol();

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
    ): Clipboard | typeof InvalidSlotName {
        for (const slot of slots) {
            if (slot.name.trim().length === 0) return InvalidSlotName;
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

export const ClipboardStateContext =
    createContext<StoreStateHandle<Clipboard>>();

export const useClipboardState = () => useContext(ClipboardStateContext);
