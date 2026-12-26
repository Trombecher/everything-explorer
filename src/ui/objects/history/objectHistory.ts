import type {Accessor, Setter} from "solid-js";
import {createSignal} from "solid-js";

import {objectRepresentationsEqual, type EverythingObject} from "@/model";

import type {ObjectSelectionHandle, ObjectSelectionSetter} from "../selection";
import {createObjectSelectionHandle, ObjectSelection} from "../selection";
import type {ObjectHistoryEntry} from "./objectHistoryState";
import {ObjectHistoryState} from "./objectHistoryState";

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

export type ObjectHistoryChangeListener = (
    objects: readonly EverythingObject[],
) => void;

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

    constructor(
        initialObjects: readonly EverythingObject[],
        private readonly onObjectsChange?: ObjectHistoryChangeListener,
    ) {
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
        this.onObjectsChange?.(objects);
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
        this.onObjectsChange?.(objects);
    }

    /**
     * Moves back to the previous entry. Does nothing if there is none.
     */
    public undo() {
        let changedTo: readonly EverythingObject[] | undefined;
        this.setState(state => {
            if (state.virtualLength <= 1) return state;

            const next = ObjectHistoryState.create(
                state.entries,
                state.virtualLength - 1,
            );
            changedTo = next.currentEntry().objects;
            return next;
        });
        if (changedTo !== undefined) this.onObjectsChange?.(changedTo);
    }

    /**
     * Moves forward to the next entry. Does nothing if there is none.
     */
    public redo() {
        let changedTo: readonly EverythingObject[] | undefined;
        this.setState(state => {
            if (state.virtualLength >= state.entries.length) return state;

            const next = ObjectHistoryState.create(
                state.entries,
                state.virtualLength + 1,
            );
            changedTo = next.currentEntry().objects;
            return next;
        });
        if (changedTo !== undefined) this.onObjectsChange?.(changedTo);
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
