import {
    type Accessor,
    createContext,
    createSignal,
    flush,
    useContext,
} from "solid-js";

import type {DeepReadonly} from "@/util";

export type ObjectSelectionPath = readonly number[];

export type ObjectSelectionPathInfo = {
    readonly path: ObjectSelectionPath;

    /**
     * This is equal or smaller to the path length.
     */
    readonly effectiveLength: number;
};

/**
 * The cursor of an object view tree as a value.
 *
 * Instances are immutable. Every change returns a new instance, so a history
 * entry can share its selection without a later navigation editing it in
 * place.
 */
export class ObjectSelection {
    public static initial(): ObjectSelection {
        return new ObjectSelection({path: [], effectiveLength: 0});
    }

    /**
     * A selection that matches no rendered path.
     *
     * This intentionally violates the effective-length invariant: a preview
     * uses it to stay non-editable without needing a cursor.
     */
    public static nonMatching(): ObjectSelection {
        return new ObjectSelection({path: [], effectiveLength: 1});
    }

    private constructor(public readonly pathInfo: ObjectSelectionPathInfo) {}

    /**
     * Whether `path` is the keyboard cursor. This is independent of the DOM
     * focus: the cursor is remembered so that Tab and keyboard navigation can
     * return to the last object, but only the focused object view is
     * highlighted.
     */
    public isCursor(path: DeepReadonly<ObjectSelectionPath>): boolean {
        return (
            path.length === this.pathInfo.effectiveLength
            && path.every((position, i) => position === this.pathInfo.path[i])
        );
    }

    /**
     * The path of the object view at the cursor.
     */
    public cursorPath(): ObjectSelectionPath {
        const {path, effectiveLength} = this.pathInfo;

        return path.slice(0, effectiveLength);
    }

    public withPath(path: DeepReadonly<ObjectSelectionPath>): ObjectSelection {
        if (path.every((position, i) => position === this.pathInfo.path[i])) {
            if (path.length === this.pathInfo.effectiveLength) return this;

            // Path is a prefix of existing -> reduce effective length.
            return new ObjectSelection({
                path: this.pathInfo.path,
                effectiveLength: path.length,
            });
        }

        // Path is not a prefix -> replace entire path.
        return new ObjectSelection({
            path: [...path],
            effectiveLength: path.length,
        });
    }

    public withSelectedParent(): ObjectSelection {
        // Reduce effective length.
        const effectiveLength = Math.max(this.pathInfo.effectiveLength - 1, 0);
        if (effectiveLength === this.pathInfo.effectiveLength) return this;

        return new ObjectSelection({path: this.pathInfo.path, effectiveLength});
    }

    public withSelectedChild(childIndex: number | "previous"): ObjectSelection {
        const {path, effectiveLength} = this.pathInfo;
        const newEffectiveLength = effectiveLength + 1;

        if (
            effectiveLength < path.length
            && (childIndex === "previous"
                || childIndex === path[effectiveLength])
        ) {
            return new ObjectSelection({
                path,
                effectiveLength: newEffectiveLength,
            });
        }

        return new ObjectSelection({
            effectiveLength: newEffectiveLength,
            path: [
                ...path.slice(0, effectiveLength),
                childIndex === "previous" ? 0 : childIndex,
            ],
        });
    }

    public withSelectedPreviousSibling(): ObjectSelection {
        // Decrement last.
        const {path, effectiveLength} = this.pathInfo;
        const current = path[effectiveLength - 1];
        if (current === undefined || current === 0) return this;

        return new ObjectSelection({
            path: [
                ...path.slice(0, effectiveLength - 1),
                Math.max(current - 1, 0),
            ],
            effectiveLength,
        });
    }

    public withSelectedSibling(index: number): ObjectSelection {
        // Replace the last path position.
        const {path, effectiveLength} = this.pathInfo;
        if (effectiveLength === 0) return this;

        return new ObjectSelection({
            path: [...path.slice(0, effectiveLength - 1), index],
            effectiveLength,
        });
    }

    public withSelectedNextSibling(siblingCount: number): ObjectSelection {
        // Increment last position and discard non-effective tail.
        const {path, effectiveLength} = this.pathInfo;
        const current = path[effectiveLength - 1];
        if (current === undefined || current === siblingCount - 1) return this;

        return new ObjectSelection({
            path: [
                ...path.slice(0, effectiveLength - 1),
                Math.min(current + 1, siblingCount - 1),
            ],
            effectiveLength,
        });
    }
}

export type ObjectSelectionSetter = (
    update: (current: ObjectSelection) => ObjectSelection,
) => void;

/**
 * The reactive selection of one object view tree.
 *
 * The selection value itself is immutable. This handle only pairs it with the
 * transient focus request that no history entry should capture, and exposes the
 * navigation transitions that change both.
 */
export type ObjectSelectionHandle = {
    readonly selection: Accessor<ObjectSelection>;
    readonly setSelection: ObjectSelectionSetter;

    /**
     * The path that should receive focus, or `undefined` if no focus was
     * requested. The matching object view focuses it; a request that no view
     * matches expires unconsumed in a microtask.
     */
    readonly focusRequest: Accessor<
        DeepReadonly<ObjectSelectionPath> | undefined
    >;

    /**
     * Requests that the object view at the current cursor receives DOM focus.
     */
    readonly requestFocus: () => void;

    /**
     * Moves the cursor to `path` without requesting DOM focus.
     */
    readonly setPath: (path: DeepReadonly<ObjectSelectionPath>) => void;

    /**
     * Selects the cursor path and moves DOM focus to its object view.
     */
    readonly focusPath: (path: DeepReadonly<ObjectSelectionPath>) => void;

    readonly selectParent: () => void;
    readonly selectChild: (childIndex: number | "previous") => void;
    readonly selectPreviousSibling: () => void;
    readonly selectSibling: (index: number) => void;
    readonly selectNextSibling: (siblingCount: number) => void;
};

export const createObjectSelectionHandle = (
    selection: Accessor<ObjectSelection>,
    setSelection: ObjectSelectionSetter,
): ObjectSelectionHandle => {
    const [focusRequest, setFocusRequest] = createSignal<
        DeepReadonly<ObjectSelectionPath> | undefined
    >();

    const requestFocus = () => {
        const target = selection().cursorPath();
        setFocusRequest(target);

        // A request for a path that has no object view (e.g. after undoing to
        // a selection that no longer exists) must not leak into a later mount.
        queueMicrotask(() => {
            setFocusRequest(current =>
                current === target ? undefined : current,
            );
        });
    };

    const updateAndFocus = (
        update: (current: ObjectSelection) => ObjectSelection,
    ) => {
        setSelection(update);
        flush();
        requestFocus();
    };

    return {
        selection,
        setSelection,
        focusRequest,
        requestFocus,
        setPath: path => {
            setSelection(current => current.withPath(path));
        },
        focusPath: path => {
            updateAndFocus(current => current.withPath(path));
        },
        selectParent: () => {
            updateAndFocus(current => current.withSelectedParent());
        },
        selectChild: childIndex => {
            updateAndFocus(current => current.withSelectedChild(childIndex));
        },
        selectPreviousSibling: () => {
            updateAndFocus(current => current.withSelectedPreviousSibling());
        },
        selectSibling: index => {
            updateAndFocus(current => current.withSelectedSibling(index));
        },
        selectNextSibling: siblingCount => {
            updateAndFocus(current =>
                current.withSelectedNextSibling(siblingCount),
            );
        },
    };
};

/**
 * Creates a selection handle that owns its state.
 */
export const createLocalObjectSelectionHandle = (
    initial: ObjectSelection = ObjectSelection.initial(),
): ObjectSelectionHandle => {
    const [selection, setSelection] = createSignal(initial);

    return createObjectSelectionHandle(selection, setSelection);
};

/**
 * Default-less context. Reading it without a provider throws
 * `ContextNotFoundError`, so no manual presence check is needed.
 */
export const ObjectSelectionContext = createContext<ObjectSelectionHandle>();

export const useObjectSelection = (): ObjectSelectionHandle =>
    useContext(ObjectSelectionContext);
