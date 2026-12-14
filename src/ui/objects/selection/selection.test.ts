import {describe, expect, it} from "vitest";

import {ObjectSelection} from "./objectSelection";

describe("ObjectSelection.initial", () => {
    it("has an empty cursor", () => {
        const selection = ObjectSelection.initial();

        expect(selection.cursorPath()).toEqual([]);
        expect(selection.isCursor([])).toBe(true);
        expect(selection.isCursor([0])).toBe(false);
    });
});

describe("ObjectSelection.nonMatching", () => {
    it("matches no rendered path", () => {
        const selection = ObjectSelection.nonMatching();

        expect(selection.cursorPath()).toEqual([]);
        expect(selection.isCursor([])).toBe(false);
        expect(selection.isCursor([0])).toBe(false);
        expect(selection.isCursor([0, 1])).toBe(false);
    });
});

describe("ObjectSelection.withPath", () => {
    const selection = ObjectSelection.initial().withPath([1, 2, 3]);

    it("replaces the whole path", () => {
        expect(selection.cursorPath()).toEqual([1, 2, 3]);
        expect(selection.isCursor([1, 2, 3])).toBe(true);
    });

    it("reduces the effective length for a prefix", () => {
        const reduced = selection.withPath([1]);

        expect(reduced.cursorPath()).toEqual([1]);
        expect(reduced.pathInfo.path).toEqual([1, 2, 3]);
        expect(reduced.pathInfo.effectiveLength).toBe(1);
    });

    it("is a no-op for the same effective path", () => {
        const reduced = selection.withPath([1]);

        expect(reduced.withPath([1])).toBe(reduced);
        expect(selection.withPath([1, 2, 3])).toBe(selection);
    });

    it("fully replaces a non-prefix path", () => {
        const replaced = selection.withPath([4, 5]);

        expect(replaced.pathInfo.path).toEqual([4, 5]);
        expect(replaced.cursorPath()).toEqual([4, 5]);
    });
});

describe("ObjectSelection.withSelectedParent", () => {
    it("decrements the effective length", () => {
        const selection = ObjectSelection.initial()
            .withPath([1, 2])
            .withSelectedParent();

        expect(selection.cursorPath()).toEqual([1]);
        expect(selection.pathInfo.effectiveLength).toBe(1);
    });

    it("stops at the root", () => {
        const root = ObjectSelection.initial();

        expect(root.withSelectedParent()).toBe(root);
    });
});

describe("ObjectSelection.withSelectedChild", () => {
    it("appends a child to an empty selection", () => {
        const selection = ObjectSelection.initial().withSelectedChild(2);

        expect(selection.cursorPath()).toEqual([2]);
    });

    it("extends along the existing path", () => {
        const selection = ObjectSelection.initial()
            .withPath([1, 2, 3])
            .withSelectedParent()
            .withSelectedChild(3);

        expect(selection.cursorPath()).toEqual([1, 2, 3]);
    });

    it("replaces the next path position for another child", () => {
        const selection = ObjectSelection.initial()
            .withPath([1, 2])
            .withSelectedParent()
            .withSelectedChild(5);

        expect(selection.cursorPath()).toEqual([1, 5]);
    });

    it("selects zero for 'previous'", () => {
        const selection =
            ObjectSelection.initial().withSelectedChild("previous");

        expect(selection.cursorPath()).toEqual([0]);
    });
});

describe("ObjectSelection siblings", () => {
    it("moves to the previous sibling and respects the bound", () => {
        const selection = ObjectSelection.initial().withPath([0, 1]);
        const previous = selection.withSelectedPreviousSibling();

        expect(previous.cursorPath()).toEqual([0, 0]);
        expect(previous.withSelectedPreviousSibling()).toBe(previous);
    });

    it("does nothing at the root", () => {
        const root = ObjectSelection.initial();

        expect(root.withSelectedPreviousSibling()).toBe(root);
        expect(root.withSelectedNextSibling(2)).toBe(root);
        expect(root.withSelectedSibling(0)).toBe(root);
    });

    it("moves to the next sibling and respects the sibling count", () => {
        const selection = ObjectSelection.initial().withPath([0, 0]);
        const next = selection.withSelectedNextSibling(2);

        expect(next.cursorPath()).toEqual([0, 1]);
        expect(next.withSelectedNextSibling(2)).toBe(next);
    });

    it("replaces the last path position with a selected sibling", () => {
        const selection = ObjectSelection.initial().withPath([0, 1]);

        expect(selection.withSelectedSibling(4).cursorPath()).toEqual([0, 4]);
    });
});
