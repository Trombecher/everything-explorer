import {describe, expect, it} from "vitest";

import {
    construction,
    defaultObject,
    ObjectType,
    type EverythingObject,
} from "@/model";
import {Atom} from "@/model/atoms";
import {isNode, NodeType, type Node} from "@/model/nodes";
import {variant} from "@/util";

import {
    insertObjectForShortcut,
    isInsertionShortcut,
    type ObjectInsertion,
} from "./insertObject";
import {retypeQueryNode, type QueryNode} from "./queryNodeVariants";
import {
    NoRetainedChild,
    RemoveObject,
    replaceWithRetainedChild,
} from "./replaceWithRetainedChild";

const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});

/**
 * Reads a child field of the typed node a shortcut inserts.
 *
 * Returns `undefined` when the insertion is missing or not a typed node, so a
 * test that expects a typed node fails on the identity comparison.
 */
const insertedNodeChild = (
    insertion: ObjectInsertion | undefined,
    field: (node: Node) => EverythingObject | undefined,
): EverythingObject | undefined => {
    const object = insertion?.object;

    return object !== undefined && isNode(object) ? field(object) : undefined;
};

const operand = text("operand");
const second = text("second");
const rest: readonly EverythingObject[] = [text("rest")];

const retainedCases: readonly [Node, EverythingObject][] = [
    [
        {
            type: NodeType.Function,
            body: operand,
            parameterName: undefined,
            rest,
        },
        operand,
    ],
    [{type: NodeType.Literal, object: operand, rest}, operand],
    [{type: NodeType.Plus, first: operand, second, rest}, operand],
    [{type: NodeType.Gcd, first: operand, second, rest}, operand],
    [{type: NodeType.Equal, first: operand, second, rest}, operand],
    [{type: NodeType.Less, first: operand, second, rest}, operand],
    [{type: NodeType.And, first: operand, second, rest}, operand],
    [{type: NodeType.Or, first: operand, second, rest}, operand],
    [{type: NodeType.Xor, first: operand, second, rest}, operand],
    [{type: NodeType.Not, operand, rest}, operand],
    [{type: NodeType.Negation, operand, rest}, operand],
    [{type: NodeType.Reciprocal, operand, rest}, operand],
    [{type: NodeType.SetCount, inner: operand, rest}, operand],
    [{type: NodeType.ListLength, inner: operand, rest}, operand],
    [{type: NodeType.QueryAtomsWithProperty, property: operand, rest}, operand],
    [
        {type: NodeType.QueryAtomsWithConstructor, constructor: operand, rest},
        operand,
    ],
    [{type: NodeType.QueryConstructions, constructor: operand, rest}, operand],
    [{type: NodeType.PropertiesOf, inner: operand, rest}, operand],
    [{type: NodeType.CompositeFromSet, set: operand, rest}, operand],
    [{type: NodeType.HasASetItem, inner: operand, rest}, operand],
    [
        {type: NodeType.HasProperty, subject: operand, property: second, rest},
        operand,
    ],
    [{type: NodeType.SetUnwrap, set: operand, rest}, operand],
    [{type: NodeType.IsAtom, inner: operand, rest}, operand],
    [{type: NodeType.IsConstruction, inner: operand, rest}, operand],
    [{type: NodeType.IsComposite, inner: operand, rest}, operand],
    [{type: NodeType.IsInteger, inner: operand, rest}, operand],
    [{type: NodeType.IsCharacter, inner: operand, rest}, operand],
    [{type: NodeType.IsText, inner: operand, rest}, operand],
    [{type: NodeType.IsByte, inner: operand, rest}, operand],
    [{type: NodeType.IsBytes, inner: operand, rest}, operand],
    [{type: NodeType.IsNode, inner: operand, rest}, operand],
    [{type: NodeType.IsCanonicalList, inner: operand, rest}, operand],
    [
        {type: NodeType.ConstructionConstructor, construction: operand, rest},
        operand,
    ],
    [{type: NodeType.ConstructionValue, construction: operand, rest}, operand],
    [{type: NodeType.SetUnion, first: operand, second, rest}, operand],
    [{type: NodeType.SetIntersection, first: operand, second, rest}, operand],
    [{type: NodeType.SetDifference, first: operand, second, rest}, operand],
    [
        {
            type: NodeType.NewConstruction,
            constructor: operand,
            value: second,
            rest,
        },
        operand,
    ],
    [
        {type: NodeType.SetFilter, set: operand, filterFunction: second, rest},
        operand,
    ],
    [
        {type: NodeType.SetMap, set: operand, mapperFunction: second, rest},
        operand,
    ],
    [{type: NodeType.SetEvery, set: operand, predicate: second, rest}, operand],
    [{type: NodeType.SetAny, set: operand, predicate: second, rest}, operand],
    [
        {
            type: NodeType.SetFold,
            set: operand,
            folder: second,
            initial: second,
            rest,
        },
        operand,
    ],
    [{type: NodeType.NewSet, items: [operand], rest}, operand],
    [{type: NodeType.NewComposite, properties: [operand], rest}, operand],
    [
        {
            type: NodeType.If,
            condition: operand,
            thenBranch: second,
            otherwiseBranch: second,
            rest,
        },
        operand,
    ],
    [
        {type: NodeType.SetContains, element: operand, set: second, rest},
        operand,
    ],
    [{type: NodeType.Call, callee: operand, with: second, rest}, operand],
];

describe("replaceWithRetainedChild", () => {
    for (const [node, expected] of retainedCases) {
        it(`retains a child of ${String(node.type.description)}`, () => {
            expect(replaceWithRetainedChild(node)).toBe(expected);
        });
    }

    it("removes non-nodes and times nodes", () => {
        expect(replaceWithRetainedChild(text("not a node"))).toBe(RemoveObject);
        expect(
            replaceWithRetainedChild({
                type: NodeType.Times,
                first: operand,
                second,
                rest: [],
            }),
        ).toBe(RemoveObject);
    });

    it("returns no retained child for self and parameter nodes", () => {
        expect(
            replaceWithRetainedChild({
                type: NodeType.FunctionSelf,
                depth: 0n,
                rest: [],
            }),
        ).toBe(NoRetainedChild);
        expect(
            replaceWithRetainedChild({
                type: NodeType.Parameter,
                depth: 0n,
                rest: [],
            }),
        ).toBe(NoRetainedChild);
    });

    it("removes a raw node-shaped composite instead of its child", () => {
        const child = text("child");
        const rawLiteral = composite(construction(Atom.NodeLiteral, child));

        expect(replaceWithRetainedChild(rawLiteral)).toBe(RemoveObject);
    });

    it("retains the child of a typed counterpart of a raw composite", () => {
        const child = text("child");
        const typedLiteral: Node = {
            type: NodeType.Literal,
            object: child,
            rest: [],
        };

        expect(replaceWithRetainedChild(typedLiteral)).toBe(child);
    });
});

describe("insertObjectForShortcut", () => {
    const keys = [
        "+",
        "=",
        "<",
        "&",
        "|",
        "X",
        "u",
        "n",
        "d",
        "*",
        "g",
        "H",
        "i",
        "F",
        "A",
        "E",
        "m",
        "r",
        "e",
        "c",
        " ",
        "!",
        "-",
        "R",
        "C",
        "L",
        "q",
        "v",
        "h",
        "U",
        "G",
        "I",
        "J",
        "P",
        "K",
        "T",
        '"',
        "Z",
        "B",
        "Y",
        "Q",
        "k",
        "V",
        "l",
        "f",
        "S",
        "N",
        "O",
        "b",
        "p",
        "s",
        "z",
        "/",
        ".",
        "a",
        "t",
        "'",
        "x",
    ];

    it("recognizes every documented key", () => {
        for (const key of keys) {
            expect(isInsertionShortcut(key)).toBe(true);
            expect(insertObjectForShortcut(key, operand)).toBeDefined();
        }

        expect(isInsertionShortcut("?")).toBe(false);
        expect(insertObjectForShortcut("?", operand)).toBeUndefined();
    });

    it("wraps in binary nodes and selects the second child", () => {
        const insertion = insertObjectForShortcut("+", operand);

        expect(insertion?.selectChild).toBe(1);
        expect(insertion?.focusFirstInput).toBeUndefined();
        expect(insertion?.object).toEqual({
            type: NodeType.Plus,
            first: operand,
            second: defaultObject,
            rest: [],
        });
    });

    it("wraps in unary nodes and selects the operand", () => {
        const insertion = insertObjectForShortcut("!", operand);

        expect(insertion?.selectChild).toBe(0);
        expect(insertion?.object).toEqual({
            type: NodeType.Not,
            operand,
            rest: [],
        });
    });

    it("wraps in construction and selects the value", () => {
        const insertion = insertObjectForShortcut(" ", operand);

        expect(insertion?.selectChild).toBe(1);
        expect(insertion?.object).toEqual({
            type: ObjectType.Construction,
            constructor: operand,
            value: defaultObject,
        });
    });

    it("wraps in set and node collections and selects the first child", () => {
        expect(insertObjectForShortcut("S", operand)?.selectChild).toBe(0);
        expect(insertObjectForShortcut("S", operand)?.object).toEqual({
            type: ObjectType.Set,
            items: [operand],
        });
        expect(insertObjectForShortcut("N", operand)?.selectChild).toBe(0);
        expect(insertObjectForShortcut("O", operand)?.selectChild).toBe(0);
    });

    it("inserts scalar values with a focused first input", () => {
        expect(insertObjectForShortcut("z", operand)?.focusFirstInput).toBe(
            true,
        );
        expect(insertObjectForShortcut("'", operand)?.focusFirstInput).toBe(
            true,
        );
        expect(insertObjectForShortcut("x", operand)?.focusFirstInput).toBe(
            true,
        );
        expect(insertObjectForShortcut("/", operand)?.focusFirstInput).toBe(
            true,
        );
        expect(insertObjectForShortcut(".", operand)?.focusFirstInput).toBe(
            true,
        );
        expect(insertObjectForShortcut("t", operand)?.focusFirstInput).toBe(
            undefined,
        );
        expect(insertObjectForShortcut("a", operand)?.focusFirstInput).toBe(
            undefined,
        );
    });

    it("inserts parameter and self nodes", () => {
        expect(insertObjectForShortcut("p", operand)?.object).toEqual({
            type: NodeType.Parameter,
            depth: 0n,
            rest: [],
        });
        expect(insertObjectForShortcut("s", operand)?.object).toEqual({
            type: NodeType.FunctionSelf,
            depth: 0n,
            rest: [],
        });
    });
});

describe("retypeQueryNode", () => {
    it("preserves positional children and rest for every variant", () => {
        const first = text("first");
        const second = text("second");
        const sourceRest = [text("rest")];
        const source: QueryNode = {
            type: NodeType.QueryConstructionValues,
            object: first,
            propertyConstructor: second,
            rest: sourceRest,
        };

        const variants = [
            NodeType.QueryAtomsWithProperty,
            NodeType.QueryAtomsWithConstructor,
            NodeType.QueryConstructions,
            NodeType.QueryConstructionValues,
        ] as const;

        for (const variant of variants) {
            const retyped = retypeQueryNode(source, variant);

            expect(retyped.rest).toBe(sourceRest);

            switch (retyped.type) {
                case NodeType.QueryAtomsWithProperty:
                    expect(retyped.property).toBe(first);
                    break;
                case NodeType.QueryAtomsWithConstructor:
                case NodeType.QueryConstructions:
                    expect(retyped.constructor).toBe(first);
                    break;
                case NodeType.QueryConstructionValues:
                    expect(retyped.object).toBe(first);
                    expect(retyped.propertyConstructor).toBe(second);
                    break;
            }
        }
    });

    it("fills a missing second child with the default object", () => {
        const retyped = retypeQueryNode(
            {
                type: NodeType.QueryAtomsWithProperty,
                property: text("first"),
                rest: [],
            },
            NodeType.QueryConstructionValues,
        );

        expect(retyped).toEqual({
            type: NodeType.QueryConstructionValues,
            object: text("first"),
            propertyConstructor: defaultObject,
            rest: [],
        });
    });
});

describe("typed node insertion", () => {
    it("inserts typed binary, unary, and parameter nodes", () => {
        expect(insertObjectForShortcut("+", operand)?.object).toEqual({
            type: NodeType.Plus,
            first: operand,
            second: defaultObject,
            rest: [],
        });
        expect(insertObjectForShortcut("!", operand)?.object).toEqual({
            type: NodeType.Not,
            operand,
            rest: [],
        });
        expect(insertObjectForShortcut("-", operand)?.object).toEqual({
            type: NodeType.Negation,
            operand,
            rest: [],
        });
        expect(insertObjectForShortcut("R", operand)?.object).toEqual({
            type: NodeType.Reciprocal,
            operand,
            rest: [],
        });
        expect(insertObjectForShortcut("p", operand)?.object).toEqual({
            type: NodeType.Parameter,
            depth: 0n,
            rest: [],
        });
        expect(insertObjectForShortcut("s", operand)?.object).toEqual({
            type: NodeType.FunctionSelf,
            depth: 0n,
            rest: [],
        });
    });

    it("inserts typed literal, function, and collection nodes", () => {
        expect(insertObjectForShortcut("l", operand)?.object).toEqual({
            type: NodeType.Literal,
            object: operand,
            rest: [],
        });
        expect(insertObjectForShortcut("f", operand)?.object).toEqual({
            type: NodeType.Function,
            body: operand,
            parameterName: undefined,
            rest: [],
        });
        expect(insertObjectForShortcut("N", operand)?.object).toEqual({
            type: NodeType.NewSet,
            items: [operand],
            rest: [],
        });
        expect(insertObjectForShortcut("O", operand)?.object).toEqual({
            type: NodeType.NewComposite,
            properties: [operand],
            rest: [],
        });
    });
});

describe("raw representation stability on insertion", () => {
    it("keeps a raw canonical integer composite as the unwrapped first operand", () => {
        const rawInteger = composite(construction(Atom.SuccessorOf, Atom.Zero));
        const insertion = insertObjectForShortcut("+", rawInteger);

        expect(
            insertedNodeChild(
                insertion,
                node => variant(node, NodeType.Plus)?.first,
            ),
        ).toBe(rawInteger);
        expect(rawInteger.type).toBe(ObjectType.Composite);
    });

    it("keeps a raw node-shaped composite as the unwrapped operand", () => {
        const rawLiteral = composite(construction(Atom.NodeLiteral, text("x")));
        const insertion = insertObjectForShortcut("!", rawLiteral);

        expect(
            insertedNodeChild(
                insertion,
                node => variant(node, NodeType.Not)?.operand,
            ),
        ).toBe(rawLiteral);
        expect(rawLiteral.type).toBe(ObjectType.Composite);
    });
});
