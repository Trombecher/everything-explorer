import {describe, expect, it} from "vitest";

import {
    isNode,
    nodeToObject,
    NotANode,
    NodeType,
    objectToNode,
    type Node,
} from ".";
import {construction, ObjectType, type EverythingObject} from "..";
import {Atom} from "../atoms";
import {normalizeObject} from "../normalize";

const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});

const operand = text("operand");
const rest = [text("rest")];

const nodes: readonly Node[] = [
    {type: NodeType.Function, body: operand, parameterName: undefined, rest},
    {type: NodeType.Function, body: operand, parameterName: "x", rest},
    {type: NodeType.FunctionSelf, depth: 0n, rest},
    {type: NodeType.Parameter, depth: 2n, rest},
    {type: NodeType.Literal, object: operand, rest},
    {type: NodeType.Plus, first: operand, second: text("second"), rest},
    {type: NodeType.Times, first: operand, second: text("second"), rest},
    {type: NodeType.Gcd, first: operand, second: text("second"), rest},
    {type: NodeType.Equal, first: operand, second: text("second"), rest},
    {type: NodeType.Less, first: operand, second: text("second"), rest},
    {type: NodeType.SetContains, element: operand, set: text("set"), rest},
    {type: NodeType.And, first: operand, second: text("second"), rest},
    {type: NodeType.Or, first: operand, second: text("second"), rest},
    {type: NodeType.Xor, first: operand, second: text("second"), rest},
    {type: NodeType.Not, operand, rest},
    {type: NodeType.Negation, operand, rest},
    {type: NodeType.Reciprocal, operand, rest},
    {type: NodeType.SetCount, inner: operand, rest},
    {type: NodeType.ListLength, inner: operand, rest},
    {type: NodeType.SetUnion, first: operand, second: text("second"), rest},
    {
        type: NodeType.SetIntersection,
        first: operand,
        second: text("second"),
        rest,
    },
    {
        type: NodeType.SetDifference,
        first: operand,
        second: text("second"),
        rest,
    },
    {
        type: NodeType.SetFilter,
        set: operand,
        filterFunction: text("filter"),
        rest,
    },
    {type: NodeType.SetMap, set: operand, mapperFunction: text("mapper"), rest},
    {
        type: NodeType.SetFold,
        set: operand,
        folder: text("folder"),
        initial: text("initial"),
        rest,
    },
    {type: NodeType.SetEvery, set: operand, predicate: text("predicate"), rest},
    {type: NodeType.SetAny, set: operand, predicate: text("predicate"), rest},
    {type: NodeType.NewSet, items: [operand, text("item")], rest},
    {type: NodeType.NewComposite, properties: [operand], rest},
    {
        type: NodeType.NewConstruction,
        constructor: operand,
        value: text("value"),
        rest,
    },
    {type: NodeType.QueryAtomsWithProperty, property: operand, rest},
    {type: NodeType.QueryAtomsWithConstructor, constructor: operand, rest},
    {type: NodeType.PropertiesOf, inner: operand, rest},
    {type: NodeType.CompositeFromSet, set: operand, rest},
    {type: NodeType.HasASetItem, inner: operand, rest},
    {
        type: NodeType.HasProperty,
        subject: operand,
        property: text("property"),
        rest,
    },
    {type: NodeType.SetUnwrap, set: operand, rest},
    {type: NodeType.IsAtom, inner: operand, rest},
    {type: NodeType.IsConstruction, inner: operand, rest},
    {type: NodeType.IsComposite, inner: operand, rest},
    {type: NodeType.IsInteger, inner: operand, rest},
    {type: NodeType.IsCharacter, inner: operand, rest},
    {type: NodeType.IsText, inner: operand, rest},
    {type: NodeType.IsByte, inner: operand, rest},
    {type: NodeType.IsBytes, inner: operand, rest},
    {type: NodeType.IsNode, inner: operand, rest},
    {type: NodeType.IsCanonicalList, inner: operand, rest},
    {
        type: NodeType.QueryConstructionValues,
        object: operand,
        propertyConstructor: text("property constructor"),
        rest,
    },
    {type: NodeType.QueryConstructions, constructor: operand, rest},
    {type: NodeType.ConstructionConstructor, construction: operand, rest},
    {type: NodeType.ConstructionValue, construction: operand, rest},
    {
        type: NodeType.If,
        condition: operand,
        thenBranch: text("then"),
        otherwiseBranch: text("else"),
        rest,
    },
    {type: NodeType.Call, callee: operand, with: text("with"), rest},
];

describe("node round-trips", () => {
    for (const node of nodes) {
        it(`round-trips ${String(node.type.description)}`, () => {
            const object = nodeToObject(node);
            const decoded = objectToNode(object);

            expect(decoded).not.toBe(NotANode);
            expect(decoded).toEqual(node);
        });
    }
});

describe("objectToNode", () => {
    it("returns NotANode for non-composites", () => {
        expect(objectToNode(text("x"))).toBe(NotANode);
        expect(objectToNode(Atom.Zero)).toBe(NotANode);
        expect(objectToNode({type: ObjectType.Integer, value: 1n})).toBe(
            NotANode,
        );
        expect(objectToNode({type: ObjectType.Character, value: "a"})).toBe(
            NotANode,
        );
        expect(objectToNode({type: ObjectType.Byte, value: 0})).toBe(NotANode);
        expect(objectToNode({type: ObjectType.Set, items: []})).toBe(NotANode);
        expect(
            objectToNode(construction(Atom.NodeLiteral, text("value"))),
        ).toBe(NotANode);
    });

    it("returns NotANode for duplicate single-value properties", () => {
        const object = composite(
            construction(Atom.NodeLiteral, text("a")),
            construction(Atom.NodeLiteral, text("b")),
        );

        expect(objectToNode(object)).toBe(NotANode);
    });

    it("returns NotANode for a missing second operand", () => {
        expect(
            objectToNode(composite(construction(Atom.NodeAddFirst, operand))),
        ).toBe(NotANode);
    });

    it("returns NotANode for two different node patterns", () => {
        const object = composite(
            construction(Atom.NodeLiteral, text("a")),
            construction(Atom.NodeNot, text("b")),
        );

        expect(objectToNode(object)).toBe(NotANode);
    });

    it("returns NotANode for invalid parameter/self depths", () => {
        expect(
            objectToNode(
                composite(
                    construction(Atom.NodeParameter, text("not a number")),
                ),
            ),
        ).toBe(NotANode);
        expect(
            objectToNode(
                composite(
                    construction(Atom.NodeFunctionSelf, text("not a number")),
                ),
            ),
        ).toBe(NotANode);
    });

    it("excludes only its own constructors from rest", () => {
        const extra = construction(Atom.Name, text("name"));
        const object = composite(
            construction(Atom.NodeLiteral, text("value")),
            extra,
        );

        const decoded = objectToNode(object);

        expect(decoded).toEqual({
            type: NodeType.Literal,
            object: text("value"),
            rest: [extra],
        });
    });
});

describe("objectToNode negation", () => {
    it("recognizes a multiply node by a negative one literal", () => {
        const raw = composite(
            construction(
                Atom.NodeMultiplyFirst,
                composite(
                    construction(Atom.NodeLiteral, {
                        type: ObjectType.Integer,
                        value: -1n,
                    }),
                ),
            ),
            construction(Atom.NodeMultiplySecond, text("x")),
        );

        expect(objectToNode(raw)).toEqual({
            type: NodeType.Negation,
            operand: text("x"),
            rest: [],
        });
    });
});

describe("objectToNode typed nodes", () => {
    it("does not classify an already-typed node", () => {
        expect(
            objectToNode({type: NodeType.Not, operand: text("x"), rest: []}),
        ).toBe(NotANode);
        expect(
            objectToNode({
                type: NodeType.Plus,
                first: text("a"),
                second: text("b"),
                rest: [],
            }),
        ).toBe(NotANode);
    });
});

describe("node recognition retains rest", () => {
    for (const node of nodes) {
        it(`retains rest for ${String(node.type.description)}`, () => {
            const decoded = objectToNode(nodeToObject(node));

            expect(decoded).not.toBe(NotANode);
            if (decoded === NotANode) return;

            expect(decoded.rest).toHaveLength(node.rest.length);
            node.rest.forEach((property, index) => {
                expect(decoded.rest[index]).toBe(property);
            });
        });
    }
});

describe("normalizeObject recognizes nodes", () => {
    for (const node of nodes) {
        it(`normalizes ${String(node.type.description)}`, () => {
            const object = nodeToObject(node);
            const normalized = normalizeObject(object);

            expect(normalized).toEqual(node);
            expect(normalized).not.toBe(object);
            expect(isNode(normalized)).toBe(true);

            if (!isNode(normalized)) return;

            normalized.rest.forEach((property, index) => {
                expect(property).toBe(node.rest[index]);
            });
            expect(normalizeObject(normalized)).toBe(normalized);
        });
    }

    it("retains extra properties of a raw node composite in rest", () => {
        const extra = construction(Atom.Name, text("name"));

        expect(
            normalizeObject(
                composite(construction(Atom.NodeLiteral, text("value")), extra),
            ),
        ).toEqual({
            type: NodeType.Literal,
            object: text("value"),
            rest: [extra],
        });
    });
});
