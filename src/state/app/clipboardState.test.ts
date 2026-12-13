import {describe, expect, it} from "vitest";

import {type EverythingObject, ObjectType} from "@/model";
import {NodeType} from "@/model/nodes";

import {Clipboard, InvalidSlotName, type ClipboardSlot} from "./clipboardState";

const text = (value: string) => ({type: ObjectType.Text, text: value}) as const;

const clipboardWith = (slots: readonly ClipboardSlot[]): Clipboard => {
    const clipboard = Clipboard.create(slots);
    if (clipboard === InvalidSlotName) {
        throw new Error("test clipboard input is invalid");
    }

    return clipboard;
};

describe("Clipboard.create", () => {
    it("rejects whitespace-only names", () => {
        expect(Clipboard.create([{name: "   ", object: text("a")}])).toBe(
            InvalidSlotName,
        );
        expect(Clipboard.create([{name: "", object: text("a")}])).toBe(
            InvalidSlotName,
        );
    });

    it("copies the slots instead of retaining the input", () => {
        const slots: ClipboardSlot[] = [
            {name: "A", object: text("a")},
            {name: "B", object: text("b")},
        ];
        const clipboard = clipboardWith(slots);

        slots.push({name: "C", object: text("c")});

        expect(clipboard.slots.map(slot => slot.name)).toEqual(["A", "B"]);
        expect(clipboard.slots).not.toBe(slots);
        expect(clipboard.slots[0]).not.toBe(slots[0]);
    });
});

describe("Clipboard.restore", () => {
    it("trims names and drops empty ones", () => {
        const clipboard = Clipboard.restore([
            {name: "  A  ", object: text("a")},
            {name: "   ", object: text("b")},
            {name: ",B", object: text("c")},
        ]);

        expect(clipboard.slots).toEqual([
            {name: "A", object: text("a")},
            {name: ",B", object: text("c")},
        ]);
    });

    it("does not mutate the input array or objects", () => {
        const slots: ClipboardSlot[] = [{name: " A ", object: text("a")}];
        const clipboard = Clipboard.restore(slots);
        const original = slots[0];
        if (original === undefined) throw new Error("missing test slot");

        Object.assign(original, {name: "changed"});

        expect(clipboard.slots).toEqual([{name: "A", object: text("a")}]);
        expect(clipboard.slots[0]).not.toBe(original);
    });
});

describe("Clipboard.empty", () => {
    it("has no slots", () => {
        expect(Clipboard.empty().slots).toEqual([]);
    });
});

describe("Clipboard.withCopiedObject", () => {
    it("prepends the object with the first unused default name", () => {
        const clipboard = Clipboard.empty().withCopiedObject(text("a"));

        expect(clipboard.slots).toEqual([{name: "Slot 1", object: text("a")}]);
    });

    it("finds the first unused slot name", () => {
        const clipboard = clipboardWith([
            {name: "Slot 1", object: text("1")},
            {name: "Slot 3", object: text("3")},
        ]).withCopiedObject(text("new"));

        expect(clipboard.slots.map(slot => slot.name)).toEqual([
            "Slot 2",
            "Slot 1",
            "Slot 3",
        ]);
    });

    it("stores the copied typed node by reference, without normalizing it", () => {
        const node: EverythingObject = {
            type: NodeType.Plus,
            first: text("a"),
            second: text("b"),
            rest: [],
        };

        const clipboard = Clipboard.empty().withCopiedObject(node);

        expect(clipboard.slots[0]?.object).toBe(node);
        expect(clipboard.slots[0]?.object.type).toBe(NodeType.Plus);
    });
});

describe("Clipboard.withRenamedSlot", () => {
    const firstObject = text("a");
    const clipboard = clipboardWith([
        {name: "A", object: firstObject},
        {name: "B", object: text("b")},
    ]);

    it("renames a slot and trims the name", () => {
        const renamed = clipboard.withRenamedSlot(0, "  New name  ");

        expect(renamed.slots).toEqual([
            {name: "New name", object: text("a")},
            {name: "B", object: text("b")},
        ]);
        expect(clipboard.slots[0]?.name).toBe("A");
    });

    it("is a no-op for unknown indices", () => {
        expect(clipboard.withRenamedSlot(-1, "x")).toBe(clipboard);
        expect(clipboard.withRenamedSlot(2, "x")).toBe(clipboard);
    });

    it("is a no-op for empty or unchanged names", () => {
        expect(clipboard.withRenamedSlot(0, "   ")).toBe(clipboard);
        expect(clipboard.withRenamedSlot(0, "A")).toBe(clipboard);
        expect(clipboard.withRenamedSlot(0, " A ")).toBe(clipboard);
    });

    it("allows duplicate names and preserves the object", () => {
        const renamed = clipboard.withRenamedSlot(0, "B");

        expect(renamed.slots.map(slot => slot.name)).toEqual(["B", "B"]);
        expect(renamed.slots[0]?.object).toBe(firstObject);
    });
});

describe("Clipboard.withDeletedSlot", () => {
    const clipboard = clipboardWith([
        {name: "A", object: text("a")},
        {name: "B", object: text("b")},
        {name: "C", object: text("c")},
    ]);

    it("removes the correct slot", () => {
        expect(
            clipboard.withDeletedSlot(1).slots.map(slot => slot.name),
        ).toEqual(["A", "C"]);
    });

    it("is a no-op for unknown indices", () => {
        expect(clipboard.withDeletedSlot(-1)).toBe(clipboard);
        expect(clipboard.withDeletedSlot(3)).toBe(clipboard);
    });
});
