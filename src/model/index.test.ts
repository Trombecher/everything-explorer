import {describe, expect, it} from "vitest";

import {Atom} from "./atoms";
import {
    compositePropertiesToSetItems,
    construction,
    containsProperty,
    defaultObject,
    itemOfContainsProperty,
    ObjectType,
    objectsEqual,
    setItemsToCompositeProperties,
    type EverythingObject,
} from "./index";

const atom = (value: bigint): EverythingObject => ({
    type: ObjectType.Atom,
    value,
});
const integer = (value: bigint): EverythingObject => ({
    type: ObjectType.Integer,
    value,
});
const character = (value: string): EverythingObject => ({
    type: ObjectType.Character,
    value,
});
const byte = (value: number): EverythingObject => ({
    type: ObjectType.Byte,
    value,
});
const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});
const set = (...items: readonly EverythingObject[]): EverythingObject => ({
    type: ObjectType.Set,
    items,
});

describe("objectsEqual", () => {
    it("compares equal scalar values", () => {
        expect(objectsEqual(atom(1n), atom(1n))).toBe(true);
        expect(objectsEqual(integer(3n), integer(3n))).toBe(true);
        expect(objectsEqual(character("a"), character("a"))).toBe(true);
        expect(objectsEqual(byte(7), byte(7))).toBe(true);
        expect(objectsEqual(text("hi"), text("hi"))).toBe(true);
    });

    it("rejects different values of the same kind", () => {
        expect(objectsEqual(atom(1n), atom(2n))).toBe(false);
        expect(objectsEqual(integer(1n), integer(2n))).toBe(false);
        expect(objectsEqual(character("a"), character("b"))).toBe(false);
        expect(objectsEqual(byte(1), byte(2))).toBe(false);
        expect(objectsEqual(text("a"), text("B"))).toBe(false);
    });

    it("does not equal values of different kinds", () => {
        expect(objectsEqual(atom(1n), integer(1n))).toBe(false);
        expect(objectsEqual(integer(1n), atom(1n))).toBe(false);
        expect(objectsEqual(text("1"), character("1"))).toBe(false);
        expect(objectsEqual(composite(), set())).toBe(true);
    });

    it("compares constructions recursively", () => {
        expect(
            objectsEqual(
                construction(atom(1n), text("x")),
                construction(atom(1n), text("x")),
            ),
        ).toBe(true);
        expect(
            objectsEqual(
                construction(atom(1n), text("x")),
                construction(atom(2n), text("x")),
            ),
        ).toBe(false);
        expect(
            objectsEqual(
                construction(atom(1n), text("x")),
                construction(atom(1n), text("y")),
            ),
        ).toBe(false);
    });

    it("compares nested composites", () => {
        const left = composite(
            construction(atom(1n), composite(text("a"), text("b"))),
        );
        const right = composite(
            construction(atom(1n), composite(text("a"), text("b"))),
        );
        const different = composite(
            construction(atom(1n), composite(text("a"), text("c"))),
        );

        expect(objectsEqual(left, right)).toBe(true);
        expect(objectsEqual(left, different)).toBe(false);
    });

    it("ignores collection order and duplicates", () => {
        expect(
            objectsEqual(set(text("a"), text("b")), set(text("b"), text("a"))),
        ).toBe(true);
        expect(
            objectsEqual(
                set(text("a"), text("b")),
                set(text("b"), text("a"), text("a")),
            ),
        ).toBe(true);
    });

    it("treats a canonical set composite as equal to the set", () => {
        const x = text("x");
        const y = text("y");

        expect(
            objectsEqual(
                composite(containsProperty(x), containsProperty(y)),
                set(y, x),
            ),
        ).toBe(true);
    });

    it("does not treat a composite with other properties as a canonical set", () => {
        const x = text("x");
        const withName = composite(
            containsProperty(x),
            construction(Atom.Name, text("n")),
        );

        expect(objectsEqual(withName, set(x))).toBe(false);
        expect(objectsEqual(set(x), withName)).toBe(false);
    });

    it("compares empty composite and empty set as equal", () => {
        expect(objectsEqual(composite(), set())).toBe(true);
        expect(objectsEqual(set(), composite())).toBe(true);
    });
});

describe("contains properties", () => {
    it("constructs and extracts a contains item", () => {
        const item = text("item");
        const property = containsProperty(item);

        expect(itemOfContainsProperty(property)).toBe(item);
    });

    it("rejects properties that are not contains properties", () => {
        expect(itemOfContainsProperty(text("item"))).toBeUndefined();
        expect(
            itemOfContainsProperty(
                construction(text("constructor"), text("item")),
            ),
        ).toBeUndefined();
        expect(
            itemOfContainsProperty(
                construction(atom(Atom.Name.value), text("item")),
            ),
        ).toBeUndefined();
    });

    it("round-trips items through properties", () => {
        const items = [text("a"), integer(2n), composite(text("nested"))];

        expect(
            compositePropertiesToSetItems(setItemsToCompositeProperties(items)),
        ).toEqual(items);
    });

    it("rejects property lists that are not canonical sets", () => {
        expect(
            compositePropertiesToSetItems([
                containsProperty(text("a")),
                construction(Atom.Name, text("n")),
            ]),
        ).toBeUndefined();
    });

    it("projects an empty property list to no items", () => {
        expect(compositePropertiesToSetItems([])).toEqual([]);
    });
});

describe("defaultObject", () => {
    it("is the empty composite", () => {
        expect(defaultObject).toEqual({
            type: ObjectType.Composite,
            properties: [],
        });
        expect(objectsEqual(defaultObject, composite())).toBe(true);
    });
});

const byteComposite = (value: number): EverythingObject => {
    const slots = [
        Atom.BitSlot0,
        Atom.BitSlot1,
        Atom.BitSlot2,
        Atom.BitSlot3,
        Atom.BitSlot4,
        Atom.BitSlot5,
        Atom.BitSlot6,
        Atom.BitSlot7,
    ];

    return composite(
        ...slots.map((slot, index) =>
            construction(
                slot,
                (value & (1 << index)) === 0 ? Atom.BitOff : Atom.BitOn,
            ),
        ),
    );
};

const rawOne = (): EverythingObject =>
    composite(construction(Atom.SuccessorOf, Atom.Zero));

describe("objectsEqual raw and specialized representations", () => {
    it("equates a canonical integer composite with its integer", () => {
        expect(objectsEqual(rawOne(), integer(1n))).toBe(true);
        expect(objectsEqual(integer(1n), rawOne())).toBe(true);
    });

    it("equates atom zero with integer zero", () => {
        expect(objectsEqual(Atom.Zero, integer(0n))).toBe(true);
        expect(objectsEqual(integer(0n), Atom.Zero)).toBe(true);
    });

    it("still distinguishes other atoms from integers", () => {
        expect(objectsEqual(atom(1n), integer(1n))).toBe(false);
        expect(objectsEqual(integer(1n), atom(1n))).toBe(false);
    });

    it("equates a code point composite with its character", () => {
        const rawCharacter = composite(
            construction(Atom.CodePoint, integer(0x61n)),
        );

        expect(objectsEqual(rawCharacter, character("a"))).toBe(true);
        expect(objectsEqual(character("a"), rawCharacter)).toBe(true);
    });

    it("equates list item and tail composites with their text", () => {
        const rawText = composite(
            construction(Atom.ListItem, character("a")),
            construction(Atom.ListTail, text("bc")),
        );

        expect(objectsEqual(rawText, text("abc"))).toBe(true);
        expect(objectsEqual(text("abc"), rawText)).toBe(true);
    });

    it("equates a full byte composite with its byte", () => {
        const rawByte = byteComposite(0b1010_0101);

        expect(objectsEqual(rawByte, byte(0b1010_0101))).toBe(true);
        expect(objectsEqual(byte(0b1010_0101), rawByte)).toBe(true);
    });

    it("equates nested raw and specialized children", () => {
        const rawNested = composite(construction(Atom.Name, rawOne()));
        const specializedNested = composite(
            construction(Atom.Name, integer(1n)),
        );

        expect(objectsEqual(rawNested, specializedNested)).toBe(true);
        expect(objectsEqual(specializedNested, rawNested)).toBe(true);
    });
});

describe("objectsEqual open shapes", () => {
    it("does not equate an open raw set composite with a specialized set", () => {
        const openRawSet = composite(
            containsProperty(rawOne()),
            construction(Atom.Name, text("n")),
        );

        expect(objectsEqual(openRawSet, set(integer(1n)))).toBe(false);
        expect(objectsEqual(set(integer(1n)), openRawSet)).toBe(false);
    });
});
