import {describe, expect, it} from "vitest";

import {construction, ObjectType, type EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";

import {ObjectSelection} from "../selection";
import {NoObjectAtIndex, ObjectHistory} from "./objectHistory";

const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const integer = (value: bigint): EverythingObject => ({
    type: ObjectType.Integer,
    value,
});
const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});
const set = (...items: readonly EverythingObject[]): EverythingObject => ({
    type: ObjectType.Set,
    items,
});

const selectedChild = (index: number): ObjectSelection =>
    ObjectSelection.initial().withSelectedChild(index);

describe("ObjectHistory initial state", () => {
    it("holds the initial objects and an initial selection", () => {
        const objects = [text("a"), text("b")];
        const history = new ObjectHistory(objects);

        expect(history.objects()).toBe(objects);
        expect(history.current().objects).toBe(objects);
        expect(history.current().selection.cursorPath()).toEqual([]);
        expect(history.current().selection.isCursor([])).toBe(true);
        expect(history.canUndo()).toBe(false);
        expect(history.canRedo()).toBe(false);
    });

    it("returns objects by index or a miss value", () => {
        const first = text("a");
        const history = new ObjectHistory([first]);

        expect(history.object(0)).toBe(first);
        expect(history.object(1)).toBe(NoObjectAtIndex);
        expect(history.object(-1)).toBe(NoObjectAtIndex);
    });
});

describe("ObjectHistory.pushObject", () => {
    it("replaces the correct index and pushes an entry", () => {
        const first = text("a");
        const second = text("b");
        const replacement = text("replacement");
        const history = new ObjectHistory([first, second]);

        expect(history.pushObject(1, replacement)).toBeUndefined();

        expect(history.objects()).toEqual([first, replacement]);
        expect(history.canUndo()).toBe(true);
    });

    it("rejects an invalid index", () => {
        const history = new ObjectHistory([text("a")]);

        expect(history.pushObject(1, text("b"))).toBe(NoObjectAtIndex);
        expect(history.objects()).toEqual([text("a")]);
        expect(history.canUndo()).toBe(false);
    });
});

describe("ObjectHistory.pushObjects", () => {
    it("is a no-op for semantically equal lists", () => {
        const a = set(text("a"), text("b"));
        const history = new ObjectHistory([a]);

        history.pushObjects([set(text("b"), text("a"))]);

        expect(history.canUndo()).toBe(false);
        expect(history.objects()).toBe(history.current().objects);
    });

    it("pushes a new entry for a different list", () => {
        const history = new ObjectHistory([text("a")]);

        history.pushObjects([text("b")]);

        expect(history.canUndo()).toBe(true);
        expect(history.objects()).toEqual([text("b")]);
    });

    it("discards the redo branch after an undo", () => {
        const history = new ObjectHistory([text("a")]);
        history.pushObjects([text("b")]);
        history.undo();
        expect(history.canRedo()).toBe(true);

        history.pushObjects([text("c")]);

        expect(history.canRedo()).toBe(false);
        expect(history.objects()).toEqual([text("c")]);
    });
});

describe("ObjectHistory.undo and redo", () => {
    it("respects the boundaries", () => {
        const history = new ObjectHistory([text("a")]);

        history.undo();
        expect(history.objects()).toEqual([text("a")]);
        expect(history.canUndo()).toBe(false);
        expect(history.canRedo()).toBe(false);

        history.redo();
        expect(history.objects()).toEqual([text("a")]);
    });

    it("moves between entries", () => {
        const history = new ObjectHistory([text("a")]);
        history.pushObjects([text("b")]);
        history.pushObjects([text("c")]);

        history.undo();
        expect(history.objects()).toEqual([text("b")]);
        history.redo();
        expect(history.objects()).toEqual([text("c")]);
    });
});

describe("ObjectHistory.reset", () => {
    it("discards the history and starts a fresh entry", () => {
        const history = new ObjectHistory([text("a")]);
        history.pushObjects([text("b")]);
        history.objectSelection.setSelection(() => selectedChild(0));

        history.reset([text("c")]);

        expect(history.objects()).toEqual([text("c")]);
        expect(history.current().selection.cursorPath()).toEqual([]);
        expect(history.canUndo()).toBe(false);
        expect(history.canRedo()).toBe(false);
    });
});

describe("ObjectHistory selection", () => {
    it("follows the current entry", () => {
        const history = new ObjectHistory([text("a")]);
        history.pushObjects([text("b")]);

        history.objectSelection.setSelection(() => selectedChild(0));
        expect(history.current().selection.cursorPath()).toEqual([0]);

        history.undo();
        expect(history.current().selection.cursorPath()).toEqual([]);
    });

    it("changes only the current entry", () => {
        const history = new ObjectHistory([text("a")]);
        history.pushObjects([text("b")]);
        history.undo();

        history.objectSelection.setSelection(() => selectedChild(0));
        expect(history.current().selection.cursorPath()).toEqual([0]);

        history.redo();
        expect(history.current().selection.cursorPath()).toEqual([]);
    });

    it("carries the current selection forward when pushing", () => {
        const history = new ObjectHistory([text("a")]);
        history.objectSelection.setSelection(() => selectedChild(0));

        history.pushObjects([text("b")]);

        expect(history.current().selection.cursorPath()).toEqual([0]);
        expect(history.current().selection.isCursor([0])).toBe(true);
    });

    it("restores the previous entry's selection on undo", () => {
        const history = new ObjectHistory([text("a")]);
        history.objectSelection.setSelection(() => selectedChild(0));
        history.pushObjects([text("b")]);
        history.objectSelection.setSelection(() => selectedChild(1));

        history.undo();

        expect(history.current().selection.cursorPath()).toEqual([0]);
    });
});

describe("ObjectHistory objects change listener", () => {
    it("reports edits, undo, redo and reset", () => {
        const changes: (readonly EverythingObject[])[] = [];
        const history = new ObjectHistory([text("a")], objects => {
            changes.push(objects);
        });

        history.pushObjects([text("b")]);
        history.pushObjects([text("b")]);
        history.undo();
        history.undo();
        history.redo();
        history.reset([text("c")]);

        expect(changes).toEqual([
            [text("b")],
            [text("a")],
            [text("b")],
            [text("c")],
        ]);
    });
});

describe("ObjectHistory representation-only changes", () => {
    it("pushes an undo entry for a root representation change", () => {
        const rawInteger = composite(construction(Atom.SuccessorOf, Atom.Zero));
        const history = new ObjectHistory([rawInteger]);

        history.pushObjects([integer(1n)]);

        expect(history.canUndo()).toBe(true);
        expect(history.objects()).toEqual([integer(1n)]);

        history.undo();

        expect(history.objects()[0]).toBe(rawInteger);
    });

    it("pushes an undo entry for a nested representation change", () => {
        const rawInteger = composite(construction(Atom.SuccessorOf, Atom.Zero));
        const before = composite(construction(Atom.Name, rawInteger));
        const after = composite(construction(Atom.Name, integer(1n)));
        const history = new ObjectHistory([before]);

        history.pushObjects([after]);

        expect(history.canUndo()).toBe(true);
        expect(history.objects()).toEqual([after]);

        history.undo();

        expect(history.objects()[0]).toBe(before);
    });

    it("stays a no-op for a same-representation composite property reorder", () => {
        const a = text("a");
        const b = text("b");
        const history = new ObjectHistory([composite(a, b)]);

        history.pushObjects([composite(b, a)]);

        expect(history.canUndo()).toBe(false);
        expect(history.objects()).toBe(history.current().objects);
    });
});
