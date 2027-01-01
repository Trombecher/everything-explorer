import {describe, expect, it} from "vitest";

import {construction, defaultObject, ObjectType, objectsEqual} from "@/model";
import {Atom} from "@/model/atoms";
import {nodeToObject} from "@/model/nodes/encode";
import {type Node, NodeType} from "@/model/nodes/types";

import {
    objectToStoredObject,
    storedObjectSchema,
    storedObjectToObject,
    type StoredObject,
} from "./object";

const accepts = (value: unknown) => storedObjectSchema.safeParse(value).success;

describe("storedObjectSchema", () => {
    it.each([
        {type: "atom", value: "123"},
        {type: "integer", value: "-7"},
        {type: "fraction", numerator: "-1", denominator: "2"},
        {type: "character", value: "a"},
        {type: "byte", value: 0},
        {type: "byte", value: 255},
        {type: "text", text: "hello"},
        {type: "composite", properties: []},
        {type: "set", items: []},
        // Legacy v1 sets were structural collections.
        {type: "set", elements: []},
    ])("accepts %j", value => {
        expect(accepts(value)).toBe(true);
    });

    it("accepts deeply nested stored objects", () => {
        expect(
            accepts({
                type: "construction",
                constructor: {type: "atom", value: "1"},
                value: {
                    type: "composite",
                    properties: [
                        {type: "set", items: [{type: "text", text: "x"}]},
                        {
                            type: "set",
                            elements: [{type: "character", value: "c"}],
                        },
                    ],
                },
            }),
        ).toBe(true);
    });

    it.each([
        {type: "atom", value: ""},
        {type: "atom", value: "1.5"},
        {type: "integer", value: "1e3"},
        {type: "byte", value: -1},
        {type: "byte", value: 256},
        {type: "byte", value: 1.5},
        {type: "text"},
        {type: "unknown", value: "1"},
        {type: "composite"},
        {type: "composite", properties: [{type: "atom", value: "nope"}]},
        {type: "set", items: [{type: "text"}]},
        {type: "set", elements: [{type: "byte", value: 999}]},
    ])("rejects %j", value => {
        expect(accepts(value)).toBe(false);
    });
});

describe("storedObjectToObject", () => {
    it.each([
        [
            {type: "atom", value: "123"},
            {type: ObjectType.Atom, value: 123n},
        ],
        [
            {type: "integer", value: "-7"},
            {type: ObjectType.Integer, value: -7n},
        ],
        [
            {type: "fraction", numerator: "-1", denominator: "2"},
            {type: ObjectType.Fraction, numerator: -1n, denominator: 2n},
        ],
        [
            {type: "character", value: "a"},
            {type: ObjectType.Character, value: "a"},
        ],
        [
            {type: "byte", value: 255},
            {type: ObjectType.Byte, value: 255},
        ],
        [
            {type: "text", text: "hi"},
            {type: ObjectType.Text, text: "hi"},
        ],
        [
            {
                type: "construction",
                constructor: {type: "atom", value: "1"},
                value: {type: "text", text: "v"},
            },
            {
                type: ObjectType.Construction,
                constructor: {type: ObjectType.Atom, value: 1n},
                value: {type: ObjectType.Text, text: "v"},
            },
        ],
        [
            {type: "composite", properties: [{type: "text", text: "p"}]},
            {
                type: ObjectType.Composite,
                properties: [{type: ObjectType.Text, text: "p"}],
            },
        ],
        [
            {type: "set", items: [{type: "text", text: "i"}]},
            {type: ObjectType.Set, items: [{type: ObjectType.Text, text: "i"}]},
        ],
    ] as const)("converts %j", (stored, expected) => {
        expect(storedObjectToObject(stored as StoredObject)).toEqual(expected);
    });

    it("preserves integer zero exactly", () => {
        expect(storedObjectToObject({type: "integer", value: "0"})).toEqual({
            type: ObjectType.Integer,
            value: 0n,
        });
    });

    it("normalizes empty set items to the default object", () => {
        expect(storedObjectToObject({type: "set", items: []})).toEqual(
            defaultObject,
        );
    });

    it("normalizes a non-empty set to a canonical set", () => {
        expect(
            storedObjectToObject({
                type: "set",
                items: [{type: "text", text: "a"}],
            }),
        ).toEqual({
            type: ObjectType.Set,
            items: [{type: ObjectType.Text, text: "a"}],
        });
    });

    it("decodes legacy set elements as a composite, not as a set", () => {
        expect(
            storedObjectToObject({
                type: "set",
                elements: [
                    {type: "text", text: "a"},
                    {type: "integer", value: "1"},
                ],
            }),
        ).toEqual({
            type: ObjectType.Composite,
            properties: [
                {type: ObjectType.Text, text: "a"},
                {type: ObjectType.Integer, value: 1n},
            ],
        });
    });
});

describe("objectToStoredObject", () => {
    it("never emits the legacy elements shape", () => {
        const stored = objectToStoredObject({
            type: ObjectType.Set,
            items: [{type: ObjectType.Text, text: "a"}],
        });

        expect(stored).toEqual({
            type: "set",
            items: [{type: "text", text: "a"}],
        });
        expect("elements" in stored).toBe(false);
    });

    it("round-trips a representative nested object", () => {
        const object = {
            type: ObjectType.Composite,
            properties: [
                {
                    type: ObjectType.Construction,
                    constructor: Atom.Name,
                    value: {
                        type: ObjectType.Composite,
                        properties: [
                            {type: ObjectType.Text, text: "text"},
                            {
                                type: ObjectType.Set,
                                items: [
                                    {type: ObjectType.Character, value: "x"},
                                    {type: ObjectType.Byte, value: 7},
                                    {
                                        type: ObjectType.Integer,
                                        value: 12345678901234567890n,
                                    },
                                    Atom.Zero,
                                    {type: ObjectType.Integer, value: 0n},
                                ],
                            },
                        ],
                    },
                },
            ],
        } as const;

        const stored = objectToStoredObject(object);
        const back = storedObjectToObject(stored);

        expect(accepts(stored)).toBe(true);
        expect(objectsEqual(object, back)).toBe(true);
    });

    it("stores integer zero exactly", () => {
        expect(
            objectToStoredObject({type: ObjectType.Integer, value: 0n}),
        ).toEqual({type: "integer", value: "0"});
    });

    it("stores fractions with their canonical parts", () => {
        const stored = objectToStoredObject({
            type: ObjectType.Fraction,
            numerator: -1n,
            denominator: 2n,
        });

        expect(stored).toEqual({
            type: "fraction",
            numerator: "-1",
            denominator: "2",
        });
        expect(storedObjectToObject(stored)).toEqual({
            type: ObjectType.Fraction,
            numerator: -1n,
            denominator: 2n,
        });
    });
});

describe("objectToStoredObject typed nodes", () => {
    const child: Node = {
        type: NodeType.Literal,
        object: {type: ObjectType.Text, text: "x"},
        rest: [],
    };
    const node: Node = {
        type: NodeType.Plus,
        first: child,
        second: {
            type: NodeType.Literal,
            object: {type: ObjectType.Integer, value: 2n},
            rest: [],
        },
        rest: [construction(Atom.Name, {type: ObjectType.Text, text: "n"})],
    };

    it("stores exactly like the lowered composite", () => {
        const stored = objectToStoredObject(node);

        expect(stored).toEqual(objectToStoredObject(nodeToObject(node)));
        expect(stored.type).toBe("composite");
        expect(accepts(stored)).toBe(true);
    });

    it("decodes back to the raw composite encoding", () => {
        const back = storedObjectToObject(objectToStoredObject(node));

        expect(back).toEqual({
            type: ObjectType.Composite,
            properties: [
                construction(Atom.NodeAddFirst, {
                    type: ObjectType.Composite,
                    properties: [
                        construction(Atom.NodeLiteral, {
                            type: ObjectType.Text,
                            text: "x",
                        }),
                    ],
                }),
                construction(Atom.NodeAddSecond, {
                    type: ObjectType.Composite,
                    properties: [
                        construction(Atom.NodeLiteral, {
                            type: ObjectType.Integer,
                            value: 2n,
                        }),
                    ],
                }),
                construction(Atom.Name, {type: ObjectType.Text, text: "n"}),
            ],
        });
        expect(back.type).toBe(ObjectType.Composite);
        expect(objectsEqual(back, node)).toBe(true);
    });
});

describe("storedObjectToObject raw node shapes", () => {
    it("keeps a node-shaped composite raw instead of classifying a node", () => {
        const stored = storedObjectToObject({
            type: "composite",
            properties: [
                {
                    type: "construction",
                    constructor: {
                        type: "atom",
                        value: Atom.NodeLiteral.value.toString(),
                    },
                    value: {type: "text", text: "x"},
                },
            ],
        });

        expect(stored.type).toBe(ObjectType.Composite);
        expect(stored).toEqual({
            type: ObjectType.Composite,
            properties: [
                {
                    type: ObjectType.Construction,
                    constructor: {
                        type: ObjectType.Atom,
                        value: Atom.NodeLiteral.value,
                    },
                    value: {type: ObjectType.Text, text: "x"},
                },
            ],
        });
    });
});
