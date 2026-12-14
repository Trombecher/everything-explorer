import {
    type Accessor,
    createContext,
    createSignal,
    flush,
    useContext,
} from "solid-js";

import type {DeepReadonly} from "@/util";

import {ObjectSelection, type ObjectSelectionPath} from "./objectSelection";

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
