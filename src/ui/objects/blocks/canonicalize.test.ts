import {describe, expect, it} from "vitest";

import {
    construction,
    defaultObject,
    ObjectType,
    objectsEqual,
    type EverythingObject,
} from "@/model";
import {Atom} from "@/model/atoms";

import {canonicalizeForDisplay} from "./canonicalize";

const integer = (value: bigint): EverythingObject => ({
    type: ObjectType.Integer,
    value,
});
const character = (value: string): EverythingObject => ({
    type: ObjectType.Character,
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

describe("canonicalizeForDisplay", () => {
    it("returns non-composites unchanged", () => {
        const scalar = text("x");
        expect(canonicalizeForDisplay(scalar)).toBe(scalar);
        expect(canonicalizeForDisplay(integer(5n))).toEqual(integer(5n));
        expect(canonicalizeForDisplay(set(text("a")))).toEqual(set(text("a")));
    });

    it("caches repeated calls by object identity", () => {
        const object = composite(
            construction(
                Atom.SuccessorOf,
                composite(construction(Atom.SuccessorOf, Atom.Zero)),
            ),
        );
        const first = canonicalizeForDisplay(object);

        expect(canonicalizeForDisplay(object)).toBe(first);
        expect(first).toEqual(integer(2n));
    });

    it("recognizes integers", () => {
        expect(
            canonicalizeForDisplay(
                composite(construction(Atom.SuccessorOf, Atom.Zero)),
            ),
        ).toEqual(integer(1n));
        expect(
            canonicalizeForDisplay(
                composite(construction(Atom.PredecessorOf, Atom.Zero)),
            ),
        ).toEqual(integer(-1n));
        expect(
            canonicalizeForDisplay(
                composite(
                    construction(
                        Atom.SuccessorOf,
                        composite(construction(Atom.SuccessorOf, Atom.Zero)),
                    ),
                ),
            ),
        ).toEqual(integer(2n));
    });

    it("keeps integers at the sign boundary as composites", () => {
        const successorOfNegative = composite(
            construction(Atom.SuccessorOf, integer(-1n)),
        );
        const predecessorOfPositive = composite(
            construction(Atom.PredecessorOf, integer(1n)),
        );

        expect(canonicalizeForDisplay(successorOfNegative)).toBe(
            successorOfNegative,
        );
        expect(canonicalizeForDisplay(predecessorOfPositive)).toBe(
            predecessorOfPositive,
        );
    });

    it("recognizes characters from code points", () => {
        expect(
            canonicalizeForDisplay(
                composite(construction(Atom.CodePoint, integer(0x61n))),
            ),
        ).toEqual(character("a"));
        expect(
            canonicalizeForDisplay(
                composite(construction(Atom.CodePoint, integer(0x1f600n))),
            ),
        ).toEqual(character("😀"));
    });

    it("rejects surrogate and out-of-range code points", () => {
        const surrogate = composite(
            construction(Atom.CodePoint, integer(0xd800n)),
        );
        const tooLarge = composite(
            construction(Atom.CodePoint, integer(0x110000n)),
        );
        const negative = composite(construction(Atom.CodePoint, integer(-1n)));

        expect(canonicalizeForDisplay(surrogate)).toBe(surrogate);
        expect(canonicalizeForDisplay(tooLarge)).toBe(tooLarge);
        expect(canonicalizeForDisplay(negative)).toBe(negative);
    });

    it("recognizes text from list item and tail", () => {
        expect(
            canonicalizeForDisplay(
                composite(
                    construction(Atom.ListItem, character("a")),
                    construction(Atom.ListTail, text("bc")),
                ),
            ),
        ).toEqual(text("abc"));
    });

    it("follows raw nested composites when recognizing text", () => {
        const rawItem = composite(construction(Atom.CodePoint, integer(0x61n)));
        const rawTail = composite(
            construction(
                Atom.ListItem,
                composite(construction(Atom.CodePoint, integer(0x62n))),
            ),
            construction(Atom.ListTail, text("cd")),
        );

        expect(
            canonicalizeForDisplay(
                composite(
                    construction(Atom.ListItem, rawItem),
                    construction(Atom.ListTail, rawTail),
                ),
            ),
        ).toEqual(text("abcd"));
    });

    it("accepts an empty set tail", () => {
        expect(
            canonicalizeForDisplay(
                composite(
                    construction(Atom.ListItem, character("a")),
                    construction(Atom.ListTail, set()),
                ),
            ),
        ).toEqual(text("a"));
    });

    it("rejects malformed text shapes", () => {
        const multiCharacterItem = composite(
            construction(Atom.ListItem, text("ab")),
            construction(Atom.ListTail, text("c")),
        );
        const malformedTail = composite(
            construction(Atom.ListItem, character("a")),
            construction(
                Atom.ListTail,
                composite(construction(Atom.Name, text("x"))),
            ),
        );
        const nonEmptySetTail = composite(
            construction(Atom.ListItem, character("a")),
            construction(Atom.ListTail, set(text("x"))),
        );

        expect(canonicalizeForDisplay(multiCharacterItem)).toBe(
            multiCharacterItem,
        );
        expect(canonicalizeForDisplay(malformedTail)).toBe(malformedTail);
        expect(canonicalizeForDisplay(nonEmptySetTail)).toBe(nonEmptySetTail);
    });

    it("recognizes bytes from exactly eight bit slots", () => {
        expect(canonicalizeForDisplay(byteComposite(0))).toEqual({
            type: ObjectType.Byte,
            value: 0,
        });
        expect(canonicalizeForDisplay(byteComposite(0xff))).toEqual({
            type: ObjectType.Byte,
            value: 0xff,
        });
        expect(canonicalizeForDisplay(byteComposite(0b1010_0101))).toEqual({
            type: ObjectType.Byte,
            value: 0b1010_0101,
        });
    });

    it("keeps composites with missing or duplicate bit slots", () => {
        const slots = [
            Atom.BitSlot0,
            Atom.BitSlot1,
            Atom.BitSlot2,
            Atom.BitSlot3,
            Atom.BitSlot4,
            Atom.BitSlot5,
            Atom.BitSlot6,
        ];
        const missingSlot = composite(
            ...slots.map(slot => construction(slot, Atom.BitOff)),
        );
        const duplicateSlot = composite(
            ...slots.map(slot => construction(slot, Atom.BitOff)),
            construction(Atom.BitSlot0, Atom.BitOn),
        );

        expect(canonicalizeForDisplay(missingSlot)).toBe(missingSlot);
        expect(canonicalizeForDisplay(duplicateSlot)).toBe(duplicateSlot);
    });

    it("keeps composites with wrong bit atoms", () => {
        const wrongBit = composite(
            ...Array.from({length: 8}, (_, index) =>
                construction(
                    [
                        Atom.BitSlot0,
                        Atom.BitSlot1,
                        Atom.BitSlot2,
                        Atom.BitSlot3,
                        Atom.BitSlot4,
                        Atom.BitSlot5,
                        Atom.BitSlot6,
                        Atom.BitSlot7,
                    ][index] ?? Atom.BitSlot0,
                    text("not a bit"),
                ),
            ),
        );

        expect(canonicalizeForDisplay(wrongBit)).toBe(wrongBit);
    });

    it("turns non-empty all-contains composites into sets", () => {
        const canonical = canonicalizeForDisplay(
            composite(
                construction(Atom.Contains, text("a")),
                construction(Atom.Contains, text("b")),
            ),
        );

        expect(canonical).toEqual(set(text("a"), text("b")));
        expect(objectsEqual(canonical, set(text("b"), text("a")))).toBe(true);
    });

    it("keeps composites with non-contains properties", () => {
        const object = composite(
            construction(Atom.Contains, text("a")),
            construction(Atom.Name, text("n")),
        );

        expect(canonicalizeForDisplay(object)).toBe(object);
    });

    it("normalizes the empty set to the default object", () => {
        expect(canonicalizeForDisplay(set())).toBe(defaultObject);
        expect(canonicalizeForDisplay(defaultObject)).toBe(defaultObject);
        expect(
            canonicalizeForDisplay(
                composite(construction(Atom.Contains, text("a"))),
            ),
        ).not.toBe(defaultObject);
    });
});
