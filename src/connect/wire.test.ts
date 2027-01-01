import {describe, expect, it} from "vitest";

import {
    construction,
    defaultObject,
    ObjectType,
    objectsEqual,
    type EverythingObject,
} from "@/model";
import {Atom} from "@/model/atoms";
import {nodeToObject} from "@/model/nodes/encode";
import {type Node, NodeType} from "@/model/nodes/types";

import {
    decimalIntegerStringSchema,
    jsonBlobIdSchema,
    jsonBlobUploadResponseSchema,
    jsonEvaluateResponseSchema,
    jsonIteratorPageSchema,
    jsonObjectSchema,
    jsonObjectToObject,
    jsonValidationEventSchema,
    jsonValidationResponseSchema,
    objectToJsonObject,
    type JsonObject,
} from "./wire";

const accepts = (
    schema: {safeParse(value: unknown): {success: boolean}},
    value: unknown,
) => schema.safeParse(value).success;

describe("decimalIntegerStringSchema", () => {
    it.each(["0", "+42", "-7", "007"])("accepts %s", value => {
        expect(accepts(decimalIntegerStringSchema, value)).toBe(true);
    });

    it.each(["", "1.5", "1e3", "0x10", " 1", "1 ", "--1", "+-1", "abc"])(
        "rejects %j",
        value => {
            expect(accepts(decimalIntegerStringSchema, value)).toBe(false);
        },
    );

    it("rejects non-strings", () => {
        expect(accepts(decimalIntegerStringSchema, 42)).toBe(false);
        expect(accepts(decimalIntegerStringSchema, null)).toBe(false);
    });
});

describe("jsonObjectSchema", () => {
    it("accepts every wire variant and nested constructions", () => {
        const samples: readonly JsonObject[] = [
            {type: "atom", value: "1"},
            {type: "integer", value: "-2"},
            {type: "fraction", numerator: "-1", denominator: "2"},
            {type: "character", value: "a"},
            {type: "byte", value: 0},
            {type: "text", text: "hello"},
            {
                type: "construction",
                constructor: {type: "atom", value: "3"},
                value: {
                    type: "composite",
                    properties: [
                        {type: "set", items: [{type: "text", text: "x"}]},
                    ],
                },
            },
            {type: "composite", properties: []},
            {type: "set", items: []},
        ];

        for (const sample of samples) {
            expect(accepts(jsonObjectSchema, sample)).toBe(true);
        }
    });

    it("accepts byte boundaries", () => {
        expect(accepts(jsonObjectSchema, {type: "byte", value: 0})).toBe(true);
        expect(accepts(jsonObjectSchema, {type: "byte", value: 255})).toBe(
            true,
        );
    });

    it("rejects byte values outside 0..255 or non-integers", () => {
        expect(accepts(jsonObjectSchema, {type: "byte", value: -1})).toBe(
            false,
        );
        expect(accepts(jsonObjectSchema, {type: "byte", value: 256})).toBe(
            false,
        );
        expect(accepts(jsonObjectSchema, {type: "byte", value: 1.5})).toBe(
            false,
        );
    });

    it("rejects missing fields and invalid discriminants", () => {
        expect(accepts(jsonObjectSchema, {type: "atom"})).toBe(false);
        expect(accepts(jsonObjectSchema, {type: "text"})).toBe(false);
        expect(accepts(jsonObjectSchema, {type: "unknown", value: "1"})).toBe(
            false,
        );
        expect(
            accepts(jsonObjectSchema, {
                type: "construction",
                constructor: {type: "atom", value: "1"},
            }),
        ).toBe(false);
    });

    it("rejects malformed atom and integer strings", () => {
        expect(accepts(jsonObjectSchema, {type: "atom", value: "1.0"})).toBe(
            false,
        );
        expect(accepts(jsonObjectSchema, {type: "integer", value: " 1"})).toBe(
            false,
        );
        expect(
            accepts(jsonObjectSchema, {
                type: "fraction",
                numerator: "1",
                denominator: "0",
            }),
        ).toBe(true);
        expect(
            accepts(jsonObjectSchema, {
                type: "fraction",
                numerator: "1",
                denominator: 2,
            }),
        ).toBe(false);
    });
});

describe("jsonObjectToObject", () => {
    it("converts every variant", () => {
        expect(jsonObjectToObject({type: "atom", value: "123"})).toEqual({
            type: ObjectType.Atom,
            value: 123n,
        });
        expect(jsonObjectToObject({type: "integer", value: "-7"})).toEqual({
            type: ObjectType.Integer,
            value: -7n,
        });
        expect(
            jsonObjectToObject({
                type: "fraction",
                numerator: "-1",
                denominator: "2",
            }),
        ).toEqual({type: ObjectType.Fraction, numerator: -1n, denominator: 2n});
        expect(jsonObjectToObject({type: "character", value: "a"})).toEqual({
            type: ObjectType.Character,
            value: "a",
        });
        expect(jsonObjectToObject({type: "byte", value: 255})).toEqual({
            type: ObjectType.Byte,
            value: 255,
        });
        expect(jsonObjectToObject({type: "text", text: "hi"})).toEqual({
            type: ObjectType.Text,
            text: "hi",
        });
        expect(
            jsonObjectToObject({
                type: "construction",
                constructor: {type: "atom", value: "1"},
                value: {type: "text", text: "v"},
            }),
        ).toEqual({
            type: ObjectType.Construction,
            constructor: {type: ObjectType.Atom, value: 1n},
            value: {type: ObjectType.Text, text: "v"},
        });
        expect(
            jsonObjectToObject({
                type: "composite",
                properties: [{type: "text", text: "p"}],
            }),
        ).toEqual({
            type: ObjectType.Composite,
            properties: [{type: ObjectType.Text, text: "p"}],
        });
        expect(
            jsonObjectToObject({
                type: "set",
                items: [{type: "text", text: "i"}],
            }),
        ).toEqual({
            type: ObjectType.Set,
            items: [{type: ObjectType.Text, text: "i"}],
        });
    });

    it("preserves integers beyond Number.MAX_SAFE_INTEGER", () => {
        const big = "123456789012345678901234567890";

        expect(jsonObjectToObject({type: "atom", value: big})).toEqual({
            type: ObjectType.Atom,
            value: BigInt(big),
        });
        expect(jsonObjectToObject({type: "integer", value: big})).toEqual({
            type: ObjectType.Integer,
            value: BigInt(big),
        });
    });

    it("preserves wire integer zero as an integer object", () => {
        expect(jsonObjectToObject({type: "integer", value: "0"})).toEqual({
            type: ObjectType.Integer,
            value: 0n,
        });
    });

    it("normalizes an empty set to the default object", () => {
        expect(jsonObjectToObject({type: "set", items: []})).toEqual(
            defaultObject,
        );
    });

    it("keeps a malformed fraction from a remote server editable as a composite", () => {
        const decoded = jsonObjectToObject({
            type: "fraction",
            numerator: "2",
            denominator: "4",
        });

        expect(decoded.type).toBe(ObjectType.Composite);
    });
});

describe("jsonObjectToObject raw node shapes", () => {
    it("keeps a node-shaped composite raw instead of classifying a node", () => {
        const wire: JsonObject = {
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
        };

        const decoded = jsonObjectToObject(wire);

        expect(decoded.type).toBe(ObjectType.Composite);
        expect(decoded).toEqual({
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

describe("objectToJsonObject", () => {
    const nested = {
        type: ObjectType.Composite,
        properties: [
            {
                type: ObjectType.Construction,
                constructor: {type: ObjectType.Atom, value: 42n},
                value: {
                    type: ObjectType.Composite,
                    properties: [
                        {type: ObjectType.Text, text: "text"},
                        {
                            type: ObjectType.Set,
                            items: [
                                {type: ObjectType.Character, value: "x"},
                                {type: ObjectType.Byte, value: 7},
                            ],
                        },
                        {
                            type: ObjectType.Integer,
                            value: 12345678901234567890n,
                        },
                    ],
                },
            },
        ],
    } as const;

    it("round-trips a representative nested object", () => {
        const json = objectToJsonObject(nested);
        const back = jsonObjectToObject(json);

        expect(accepts(jsonObjectSchema, json)).toBe(true);
        expect(objectsEqual(nested as EverythingObject, back)).toBe(true);
    });

    it("emits the documented wire shapes", () => {
        expect(objectToJsonObject(Atom.Zero)).toEqual({
            type: "atom",
            value: Atom.Zero.value.toString(),
        });
        expect(
            objectToJsonObject({type: ObjectType.Integer, value: 0n}),
        ).toEqual({type: "integer", value: "0"});
        expect(objectToJsonObject(defaultObject)).toEqual({
            type: "composite",
            properties: [],
        });
        expect(objectToJsonObject({type: ObjectType.Set, items: []})).toEqual({
            type: "set",
            items: [],
        });
        expect(
            objectToJsonObject({
                type: ObjectType.Fraction,
                numerator: -1n,
                denominator: 2n,
            }),
        ).toEqual({type: "fraction", numerator: "-1", denominator: "2"});
    });

    it("round-trips integer zero exactly", () => {
        const json = objectToJsonObject({type: ObjectType.Integer, value: 0n});

        expect(json).toEqual({type: "integer", value: "0"});
        expect(jsonObjectToObject(json)).toEqual({
            type: ObjectType.Integer,
            value: 0n,
        });
    });
});

describe("objectToJsonObject typed nodes", () => {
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

    it("serializes exactly like the lowered composite", () => {
        const json = objectToJsonObject(node);

        expect(json).toEqual(objectToJsonObject(nodeToObject(node)));
        expect(json.type).toBe("composite");
        expect(accepts(jsonObjectSchema, json)).toBe(true);
    });

    it("decodes back to the raw composite encoding", () => {
        const back = jsonObjectToObject(objectToJsonObject(node));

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

describe("jsonEvaluateResponseSchema", () => {
    it("accepts object and iterator responses", () => {
        expect(
            accepts(jsonEvaluateResponseSchema, {
                kind: "object",
                object: {type: "atom", value: "1"},
            }),
        ).toBe(true);
        expect(
            accepts(jsonEvaluateResponseSchema, {kind: "iterator", token: 0}),
        ).toBe(true);
        expect(
            accepts(jsonEvaluateResponseSchema, {kind: "iterator", token: 12}),
        ).toBe(true);
    });

    it("rejects malformed responses", () => {
        expect(
            accepts(jsonEvaluateResponseSchema, {kind: "iterator", token: -1}),
        ).toBe(false);
        expect(
            accepts(jsonEvaluateResponseSchema, {kind: "iterator", token: 1.5}),
        ).toBe(false);
        expect(accepts(jsonEvaluateResponseSchema, {kind: "object"})).toBe(
            false,
        );
        expect(accepts(jsonEvaluateResponseSchema, {kind: "other"})).toBe(
            false,
        );
    });
});

describe("jsonIteratorPageSchema", () => {
    it("accepts pages", () => {
        expect(
            accepts(jsonIteratorPageSchema, {objects: [], exhausted: true}),
        ).toBe(true);
        expect(
            accepts(jsonIteratorPageSchema, {
                objects: [{type: "text", text: "x"}],
                exhausted: false,
            }),
        ).toBe(true);
    });

    it("rejects malformed pages", () => {
        expect(accepts(jsonIteratorPageSchema, {objects: []})).toBe(false);
        expect(
            accepts(jsonIteratorPageSchema, {objects: [], exhausted: "no"}),
        ).toBe(false);
        expect(
            accepts(jsonIteratorPageSchema, {
                objects: [{type: "text"}],
                exhausted: false,
            }),
        ).toBe(false);
    });
});

describe("jsonBlobIdSchema", () => {
    const valid = "0123456789abcdef".repeat(4);

    it("accepts exactly 64 lowercase hex characters", () => {
        expect(valid).toHaveLength(64);
        expect(accepts(jsonBlobIdSchema, valid)).toBe(true);
    });

    it("rejects malformed ids", () => {
        expect(accepts(jsonBlobIdSchema, valid.toUpperCase())).toBe(false);
        expect(accepts(jsonBlobIdSchema, valid.slice(1))).toBe(false);
        expect(accepts(jsonBlobIdSchema, `${valid}0`)).toBe(false);
        expect(accepts(jsonBlobIdSchema, valid.replace("0", "g"))).toBe(false);
        expect(accepts(jsonBlobIdSchema, "")).toBe(false);
        expect(accepts(jsonBlobIdSchema, 42)).toBe(false);
    });
});

describe("jsonBlobUploadResponseSchema", () => {
    const id = "0123456789abcdef".repeat(4);

    it("accepts a valid upload response", () => {
        expect(accepts(jsonBlobUploadResponseSchema, {id})).toBe(true);
    });

    it("rejects malformed upload responses", () => {
        expect(accepts(jsonBlobUploadResponseSchema, {})).toBe(false);
        expect(
            accepts(jsonBlobUploadResponseSchema, {id: id.toUpperCase()}),
        ).toBe(false);
    });
});

describe("jsonValidationResponseSchema", () => {
    it("accepts valid and invalid responses", () => {
        expect(
            accepts(jsonValidationResponseSchema, {
                kind: "valid",
                statementCount: 0,
            }),
        ).toBe(true);
        expect(
            accepts(jsonValidationResponseSchema, {
                kind: "invalid",
                statementCount: 3,
                error: {kind: "baseAtomNotPropertyConstructor", atom: "1"},
            }),
        ).toBe(true);
    });

    it("rejects bad counts and unions", () => {
        expect(
            accepts(jsonValidationResponseSchema, {
                kind: "valid",
                statementCount: -1,
            }),
        ).toBe(false);
        expect(
            accepts(jsonValidationResponseSchema, {
                kind: "valid",
                statementCount: 1.5,
            }),
        ).toBe(false);
        expect(
            accepts(jsonValidationResponseSchema, {
                kind: "invalid",
                statementCount: 1,
                error: {kind: "nope"},
            }),
        ).toBe(false);
    });
});

describe("jsonValidationEventSchema", () => {
    it("accepts progress and finished events", () => {
        expect(
            accepts(jsonValidationEventSchema, {
                kind: "progress",
                validated: 1,
                total: 2,
            }),
        ).toBe(true);
        expect(
            accepts(jsonValidationEventSchema, {
                kind: "finished",
                result: {kind: "valid", statementCount: 0},
            }),
        ).toBe(true);
    });

    it("rejects bad counts and unions", () => {
        expect(
            accepts(jsonValidationEventSchema, {
                kind: "progress",
                validated: -1,
                total: 2,
            }),
        ).toBe(false);
        expect(
            accepts(jsonValidationEventSchema, {
                kind: "progress",
                validated: 1,
                total: 1.5,
            }),
        ).toBe(false);
        expect(accepts(jsonValidationEventSchema, {kind: "finished"})).toBe(
            false,
        );
        expect(accepts(jsonValidationEventSchema, {kind: "other"})).toBe(false);
    });
});
