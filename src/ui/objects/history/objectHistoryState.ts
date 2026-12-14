import type {EverythingObject} from "@/model";

import type {ObjectSelection} from "../selection";

export type ObjectHistoryEntry = {
    readonly objects: readonly EverythingObject[];
    readonly selection: ObjectSelection;
};

/**
 * The state of {@link ObjectHistory}.
 *
 * Invariants:
 *
 * - `entries.length >= 1`, so there is always a current entry;
 * - `1 <= virtualLength <= entries.length`, so the current entry exists.
 */
export class ObjectHistoryState {
    private constructor(
        public readonly entries: readonly ObjectHistoryEntry[],

        /**
         * The number of entries that are part of the current history.
         *
         * The current entry is the one at index `virtualLength - 1`. Any
         * entries after it are redoable and become active again by redoing.
         */
        public readonly virtualLength: number,
    ) {}

    /**
     * Creates a state if-and-only-if both invariants hold.
     *
     * This factory is for values the history produces itself: every caller
     * starts from a non-empty entry list and a transition that keeps the
     * virtual length inside it, so the invalid branch is a bug.
     */
    public static create(
        entries: readonly ObjectHistoryEntry[],
        virtualLength: number,
    ): ObjectHistoryState {
        if (
            entries.length < 1
            || !Number.isInteger(virtualLength)
            || virtualLength < 1
            || virtualLength > entries.length
        ) {
            // Proven unreachable: `ObjectHistory` never constructs an empty
            // entry list and only moves `virtualLength` between `1` and the
            // current `entries.length`.
            throw new Error(
                "there is a bug in the code; invariant `entries.length >= 1 && 1 <= virtualLength <= entries.length` is violated",
            );
        }

        return new ObjectHistoryState(entries, virtualLength);
    }

    /**
     * The entry at index `virtualLength - 1`.
     */
    public currentEntry(): ObjectHistoryEntry {
        const entry = this.entries[this.virtualLength - 1];

        if (entry === undefined) {
            // Proven unreachable: the factory enforces
            // `1 <= virtualLength <= entries.length`, so index
            // `virtualLength - 1` is an existing entry.
            throw new Error(
                "there is a bug in the code; invariant `1 <= virtualLength <= entries.length` is violated",
            );
        }

        return entry;
    }
}
