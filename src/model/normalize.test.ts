import {describe, expect, it} from "vitest";

import {
    construction,
    type EverythingComposite,
    defaultObject,
    ObjectType,
    objectsEqual,
    type EverythingObject,
} from "@/model";
import {Atom} from "@/model/atoms";
import {NodeType} from "@/model/nodes";

import {normalizeObject} from "./normalize";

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

const compositeOf = (object: EverythingObject): EverythingComposite => {
    if (object.type !== ObjectType.Composite) {
        throw new Error("test expected a composite");
    }

    return object;
};

const rawInteger = (): EverythingObject =>
    composite(construction(Atom.SuccessorOf, Atom.Zero));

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

describe("normalizeObject", () => {
    it("returns non-composites unchanged", () => {
        const scalar = text("x");
        expect(normalizeObject(scalar)).toBe(scalar);
        expect(normalizeObject(integer(5n))).toEqual(integer(5n));
        expect(normalizeObject(set(text("a")))).toEqual(set(text("a")));
    });

    it("keeps the zero atom instead of turning it into integer zero", () => {
        expect(normalizeObject(Atom.Zero)).toBe(Atom.Zero);
    });

    it("recognizes integers", () => {
        expect(
            normalizeObject(
                composite(construction(Atom.SuccessorOf, Atom.Zero)),
            ),
        ).toEqual(integer(1n));
        expect(
            normalizeObject(
                composite(construction(Atom.PredecessorOf, Atom.Zero)),
            ),
        ).toEqual(integer(-1n));
        expect(
            normalizeObject(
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

        expect(normalizeObject(successorOfNegative)).toBe(successorOfNegative);
        expect(normalizeObject(predecessorOfPositive)).toBe(
            predecessorOfPositive,
        );
    });

    it("recognizes characters from code points", () => {
        expect(
            normalizeObject(
                composite(construction(Atom.CodePoint, integer(0x61n))),
            ),
        ).toEqual(character("a"));
        expect(
            normalizeObject(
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

        expect(normalizeObject(surrogate)).toBe(surrogate);
        expect(normalizeObject(tooLarge)).toBe(tooLarge);
        expect(normalizeObject(negative)).toBe(negative);
    });

    it("recognizes canonical fractions", () => {
        expect(
            normalizeObject(
                composite(
                    construction(Atom.Numerator, integer(1n)),
                    construction(Atom.Denominator, integer(2n)),
                ),
            ),
        ).toEqual({type: ObjectType.Fraction, numerator: 1n, denominator: 2n});
        expect(
            normalizeObject(
                composite(
                    construction(Atom.Numerator, integer(-3n)),
                    construction(Atom.Denominator, integer(2n)),
                ),
            ),
        ).toEqual({type: ObjectType.Fraction, numerator: -3n, denominator: 2n});
    });

    it("keeps non-canonical fraction composites raw", () => {
        const nonCanonical = composite(
            construction(Atom.Numerator, integer(2n)),
            construction(Atom.Denominator, integer(4n)),
        );

        expect(normalizeObject(nonCanonical)).toBe(nonCanonical);
    });

    it("recognizes text from list item and tail", () => {
        expect(
            normalizeObject(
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
            normalizeObject(
                composite(
                    construction(Atom.ListItem, rawItem),
                    construction(Atom.ListTail, rawTail),
                ),
            ),
        ).toEqual(text("abcd"));
    });

    it("accepts an empty set tail", () => {
        expect(
            normalizeObject(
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

        expect(normalizeObject(multiCharacterItem)).toBe(multiCharacterItem);
        expect(normalizeObject(malformedTail)).toBe(malformedTail);
        expect(normalizeObject(nonEmptySetTail)).toBe(nonEmptySetTail);
    });

    it("recognizes bytes from exactly eight bit slots", () => {
        expect(normalizeObject(byteComposite(0))).toEqual({
            type: ObjectType.Byte,
            value: 0,
        });
        expect(normalizeObject(byteComposite(0xff))).toEqual({
            type: ObjectType.Byte,
            value: 0xff,
        });
        expect(normalizeObject(byteComposite(0b1010_0101))).toEqual({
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

        expect(normalizeObject(missingSlot)).toBe(missingSlot);
        expect(normalizeObject(duplicateSlot)).toBe(duplicateSlot);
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

        expect(normalizeObject(wrongBit)).toBe(wrongBit);
    });

    it("turns non-empty all-contains composites into sets", () => {
        const normalized = normalizeObject(
            composite(
                construction(Atom.Contains, text("a")),
                construction(Atom.Contains, text("b")),
            ),
        );

        expect(normalized).toEqual(set(text("a"), text("b")));
        expect(objectsEqual(normalized, set(text("b"), text("a")))).toBe(true);
    });

    it("keeps composites with non-contains properties", () => {
        const object = composite(
            construction(Atom.Contains, text("a")),
            construction(Atom.Name, text("n")),
        );

        expect(normalizeObject(object)).toBe(object);
    });

    it("normalizes the empty set to the default object", () => {
        expect(normalizeObject(set())).toBe(defaultObject);
        expect(normalizeObject(defaultObject)).toBe(defaultObject);
        expect(
            normalizeObject(composite(construction(Atom.Contains, text("a")))),
        ).not.toBe(defaultObject);
    });
});

describe("normalizeObject recursion", () => {
    it("normalizes a raw integer nested in a composite", () => {
        const raw = rawInteger();
        const object = composite(construction(Atom.Name, raw));

        const normalized = compositeOf(normalizeObject(object));

        expect(normalized).not.toBe(object);
        expect(normalized.properties[0]).toEqual(
            construction(Atom.Name, integer(1n)),
        );
    });

    it("normalizes a canonical set nested in a composite", () => {
        const rawSet = composite(
            construction(Atom.Contains, text("a")),
            construction(Atom.Contains, text("b")),
        );
        const object = composite(
            construction(Atom.Name, rawSet),
            construction(Atom.Value, text("outer")),
        );

        const normalized = compositeOf(normalizeObject(object));

        expect(normalized).not.toBe(object);
        expect(normalized.properties).toEqual([
            construction(Atom.Name, set(text("a"), text("b"))),
            construction(Atom.Value, text("outer")),
        ]);
    });

    it("normalizes a raw node-shaped composite nested in a composite", () => {
        const rawNode = composite(
            construction(Atom.NodeLiteral, text("value")),
        );
        const object = composite(construction(Atom.Name, rawNode));

        const normalized = compositeOf(normalizeObject(object));

        expect(normalized).not.toBe(object);
        expect(normalized.properties).toEqual([
            construction(Atom.Name, {
                type: NodeType.Literal,
                object: text("value"),
                rest: [],
            }),
        ]);
    });

    it("normalizes the children and rest of a typed node", () => {
        const raw = rawInteger();
        const node = {
            type: NodeType.Literal,
            object: raw,
            rest: [raw],
        } as const;

        expect(normalizeObject(node)).toEqual({
            type: NodeType.Literal,
            object: integer(1n),
            rest: [integer(1n)],
        });
    });

    it("keeps function parameter names and extra properties", () => {
        const extra = construction(Atom.Name, text("name"));

        expect(
            normalizeObject(
                composite(
                    construction(Atom.NodeFunction, text("body")),
                    construction(Atom.ParameterName, text("x")),
                    extra,
                ),
            ),
        ).toEqual({
            type: NodeType.Function,
            body: text("body"),
            parameterName: "x",
            rest: [extra],
        });
    });
});

describe("normalizeObject negation", () => {
    it("turns a multiply node by a negative one literal into a negation", () => {
        const times = {
            type: NodeType.Times,
            first: {type: NodeType.Literal, object: integer(-1n), rest: []},
            second: integer(42n),
            rest: [],
        } as const;

        expect(normalizeObject(times)).toEqual({
            type: NodeType.Negation,
            operand: integer(42n),
            rest: [],
        });
    });
});

describe("normalizeObject malformed node shapes", () => {
    it("keeps composites with two node patterns", () => {
        const object = composite(
            construction(Atom.NodeLiteral, text("a")),
            construction(Atom.NodeNot, text("b")),
        );

        expect(normalizeObject(object)).toBe(object);
    });

    it("keeps composites with duplicate node properties", () => {
        const object = composite(
            construction(Atom.NodeLiteral, text("a")),
            construction(Atom.NodeLiteral, text("b")),
        );

        expect(normalizeObject(object)).toBe(object);
    });

    it("keeps incomplete node shapes", () => {
        const object = composite(
            construction(Atom.NodeAddFirst, text("first")),
        );

        expect(normalizeObject(object)).toBe(object);
    });
});

describe("normalizeObject identity", () => {
    it("is idempotent", () => {
        const raw = composite(
            construction(Atom.Name, rawInteger()),
            construction(
                Atom.Value,
                composite(
                    construction(Atom.Contains, text("a")),
                    construction(Atom.Contains, text("b")),
                ),
            ),
        );

        const normalized = normalizeObject(raw);

        expect(normalizeObject(normalized)).toBe(normalized);
    });

    it("returns an already normalized typed node by identity", () => {
        const node = {
            type: NodeType.Not,
            operand: text("x"),
            rest: [text("rest")],
        } as const;

        expect(normalizeObject(node)).toBe(node);
    });

    it("reuses unchanged children and property arrays", () => {
        const unchanged = construction(Atom.Name, text("name"));
        const object = compositeOf(
            composite(unchanged, construction(Atom.Value, rawInteger())),
        );

        const normalized = compositeOf(normalizeObject(object));

        expect(normalized).not.toBe(object);
        expect(normalized.properties).not.toBe(object.properties);
        expect(normalized.properties[0]).toBe(unchanged);
        expect(normalized.properties[1]).toEqual(
            construction(Atom.Value, integer(1n)),
        );
    });

    it("reuses unchanged collection item arrays", () => {
        const items = [text("a"), text("b")];
        const normalizedSet = {type: ObjectType.Set, items} as const;

        expect(normalizeObject(normalizedSet)).toBe(normalizedSet);
        expect(normalizeObject(normalizedSet).type).toBe(ObjectType.Set);
    });

    it("does not mutate its input", () => {
        const makeInput = () => {
            const raw = rawInteger();
            const rawSet = compositeOf(
                composite(construction(Atom.Contains, raw)),
            );

            return {
                raw,
                rawSet,
                input: composite(
                    construction(Atom.Name, rawSet),
                    construction(Atom.Value, raw),
                ),
            };
        };
        const {raw, rawSet, input} = makeInput();

        normalizeObject(input);

        expect(input).toEqual(makeInput().input);
        expect(raw.type).toBe(ObjectType.Composite);
        expect(rawSet.type).toBe(ObjectType.Composite);
        expect(rawSet.properties).toHaveLength(1);
    });
});
