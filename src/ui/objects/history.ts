import type {Accessor, Setter} from "solid-js";
import {createSignal} from "solid-js";

import {objectRepresentationsEqual, type EverythingObject} from "@/model";

import type {ObjectSelectionHandle, ObjectSelectionSetter} from "./selection";
import {createObjectSelectionHandle, ObjectSelection} from "./selection";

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
class ObjectHistoryState {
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

/**
 * Returned when the requested index does not refer to an object.
 *
 * The history tracks a list of objects, so this is an expected lookup miss at
 * the requested index. Callers decide how to report it.
 */
export const NoObjectAtIndex = Symbol("NoObjectAtIndex");

const objectListsEqual = (
    left: readonly EverythingObject[],
    right: readonly EverythingObject[],
): boolean =>
    left.length === right.length
    // The equal lengths above prove that index `i` exists in `right`.
    && left.every((object, i) => objectRepresentationsEqual(object, right[i]!));

/**
 * An undo/redo history of edits to a list of objects.
 *
 * Every edit pushes a new entry that captures the edited objects together with
 * the selection at that point in time. Undoing moves back to the previous entry
 * and redoing moves forward again. Pushing an edit after undoing discards the
 * entries that could have been redone.
 */
export class ObjectHistory {
    private readonly state: Accessor<ObjectHistoryState>;
    private readonly setState: Setter<ObjectHistoryState>;

    /**
     * The objects of the current entry.
     */
    public readonly objects: Accessor<readonly EverythingObject[]>;

    /**
     * The selection of the current entry. Selection changes only affect the
     * current entry, so other entries keep the selection they had when they
     * were created.
     */
    public readonly objectSelection: ObjectSelectionHandle;

    constructor(initialObjects: readonly EverythingObject[]) {
        const [state, setState] = createSignal<ObjectHistoryState>(
            ObjectHistoryState.create(
                [
                    {
                        objects: initialObjects,
                        selection: ObjectSelection.initial(),
                    },
                ],
                1,
            ),
        );

        this.state = state;
        this.setState = setState;

        this.objects = () => this.current().objects;

        const setSelection: ObjectSelectionSetter = update => {
            this.updateCurrent(entry => {
                const selection = update(entry.selection);
                if (selection === entry.selection) return entry;

                return {...entry, selection};
            });
        };

        this.objectSelection = createObjectSelectionHandle(
            () => this.current().selection,
            setSelection,
        );
    }

    /**
     * The entry currently shown.
     */
    public current(): ObjectHistoryEntry {
        return this.state().currentEntry();
    }

    public object(index: number): EverythingObject | typeof NoObjectAtIndex {
        const object = this.objects()[index];

        return object === undefined ? NoObjectAtIndex : object;
    }

    public canUndo(): boolean {
        return this.state().virtualLength > 1;
    }

    public canRedo(): boolean {
        const state = this.state();

        return state.virtualLength < state.entries.length;
    }

    /**
     * Replaces the object at `index` and pushes the result as a new entry. The
     * current selection is carried over to the new entry.
     */
    public pushObject(
        index: number,
        object: EverythingObject,
    ): void | typeof NoObjectAtIndex {
        const objects = [...this.objects()];
        if (objects[index] === undefined) return NoObjectAtIndex;

        objects[index] = object;
        this.pushObjects(objects);
    }

    /**
     * Pushes an edited object list as a new entry. The current selection is
     * carried over to the new entry. Redoable entries are discarded.
     */
    public pushObjects(objects: readonly EverythingObject[]) {
        if (objectListsEqual(this.objects(), objects)) return;

        this.setState(state => {
            const entries = [
                ...state.entries.slice(0, state.virtualLength),
                {objects, selection: state.currentEntry().selection},
            ];

            return ObjectHistoryState.create(entries, state.virtualLength + 1);
        });
    }

    /**
     * Discards the history and starts over with the given objects.
     */
    public reset(objects: readonly EverythingObject[]) {
        this.setState(
            ObjectHistoryState.create(
                [{objects, selection: ObjectSelection.initial()}],
                1,
            ),
        );
    }

    /**
     * Moves back to the previous entry. Does nothing if there is none.
     */
    public undo() {
        this.setState(state =>
            state.virtualLength > 1
                ? ObjectHistoryState.create(
                      state.entries,
                      state.virtualLength - 1,
                  )
                : state,
        );
    }

    /**
     * Moves forward to the next entry. Does nothing if there is none.
     */
    public redo() {
        this.setState(state =>
            state.virtualLength < state.entries.length
                ? ObjectHistoryState.create(
                      state.entries,
                      state.virtualLength + 1,
                  )
                : state,
        );
    }

    private updateCurrent(
        transform: (entry: ObjectHistoryEntry) => ObjectHistoryEntry,
    ) {
        this.setState(state =>
            ObjectHistoryState.create(
                state.entries.map((entry, i) =>
                    i === state.virtualLength - 1 ? transform(entry) : entry,
                ),
                state.virtualLength,
            ),
        );
    }
}
