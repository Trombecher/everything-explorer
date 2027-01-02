import {describe, expect, it} from "vitest";

import {
    construction,
    ObjectType,
    type EverythingObject,
    type IntegerObject,
} from "@/model";
import {Atom} from "@/model/atoms";
import {NodeType, type Node} from "@/model/nodes";

import {tabPageTitle} from "./tabPageTitle";

const integer = (value: bigint): IntegerObject => ({
    type: ObjectType.Integer,
    value,
});
const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const character = (value: string): EverythingObject => ({
    type: ObjectType.Character,
    value,
});
const byte = (value: number): EverythingObject => ({
    type: ObjectType.Byte,
    value,
});
const atom = (value: bigint): EverythingObject => ({
    type: ObjectType.Atom,
    value,
});
const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});

describe("tabPageTitle scalars", () => {
    it("formats integers", () => {
        expect(tabPageTitle(integer(7n))).toBe("7");
        expect(tabPageTitle(integer(-12n))).toBe("-12");
    });

    it("formats fractions", () => {
        expect(
            tabPageTitle({
                type: ObjectType.Fraction,
                numerator: -3n,
                denominator: 2n,
            }),
        ).toBe("-3/2");
    });

    it("quotes text and collapses whitespace", () => {
        expect(tabPageTitle(text("hello"))).toBe('"hello"');
        expect(tabPageTitle(text(" a\n\tb  "))).toBe('"a b"');
    });

    it("quotes characters", () => {
        expect(tabPageTitle(character("a"))).toBe("'a'");
        expect(tabPageTitle(character("\n"))).toBe("' '");
    });

    it("formats bytes", () => {
        expect(tabPageTitle(byte(0))).toBe("0x00");
        expect(tabPageTitle(byte(0xab))).toBe("0xab");
    });

    it("uses the atom name resolver", () => {
        expect(tabPageTitle(atom(42n), value => `atom ${value}`)).toBe(
            "atom 42",
        );
    });

    it("falls back for unnamed and blank atoms", () => {
        expect(tabPageTitle(atom(42n))).toBe("#42");
        expect(tabPageTitle(atom(42n), () => "")).toBe("#42");
        expect(tabPageTitle(atom(42n), () => "   ")).toBe("#42");
    });

    it("ignores the resolver for non-atoms", () => {
        let calls = 0;
        const title = tabPageTitle(integer(1n), () => {
            calls++;
            return "name";
        });

        expect(title).toBe("1");
        expect(calls).toBe(0);
    });
});

describe("tabPageTitle operators", () => {
    it.each<[Node, string]>([
        [
            {
                type: NodeType.Plus,
                first: integer(1n),
                second: integer(2n),
                rest: [],
            },
            "1 + 2",
        ],
        [
            {
                type: NodeType.Times,
                first: integer(1n),
                second: integer(2n),
                rest: [],
            },
            "1 * 2",
        ],
        [
            {
                type: NodeType.Gcd,
                first: integer(48n),
                second: integer(18n),
                rest: [],
            },
            "gcd(48, 18)",
        ],
        [
            {
                type: NodeType.Equal,
                first: integer(1n),
                second: integer(2n),
                rest: [],
            },
            "1 = 2",
        ],
        [
            {
                type: NodeType.Less,
                first: integer(1n),
                second: integer(2n),
                rest: [],
            },
            "1 < 2",
        ],
        [
            {
                type: NodeType.And,
                first: integer(1n),
                second: integer(2n),
                rest: [],
            },
            "1 & 2",
        ],
        [
            {
                type: NodeType.Or,
                first: integer(1n),
                second: integer(2n),
                rest: [],
            },
            "1 | 2",
        ],
        [
            {
                type: NodeType.Xor,
                first: integer(1n),
                second: integer(2n),
                rest: [],
            },
            "1 xor 2",
        ],
    ])("formats %s as a binary operator", (node, expected) => {
        expect(tabPageTitle(node)).toBe(expected);
    });

    it("formats unary prefix operators", () => {
        const cases: readonly [EverythingObject, string][] = [
            [{type: NodeType.Not, operand: integer(1n), rest: []}, "!1"],
            [{type: NodeType.Negation, operand: integer(1n), rest: []}, "-1"],
            [
                {type: NodeType.Reciprocal, operand: integer(2n), rest: []},
                "reciprocal(2)",
            ],
            [
                {type: NodeType.SetCount, inner: integer(1n), rest: []},
                "setCount 1",
            ],
            [
                {type: NodeType.ListLength, inner: integer(1n), rest: []},
                "listLength 1",
            ],
            [
                {type: NodeType.PropertiesOf, inner: integer(1n), rest: []},
                "propertiesOf 1",
            ],
        ];

        for (const [object, expected] of cases) {
            expect(tabPageTitle(object)).toBe(expected);
        }
    });

    it("formats literal nodes by their operand", () => {
        expect(
            tabPageTitle({type: NodeType.Literal, object: text("x"), rest: []}),
        ).toBe('"x"');
    });

    it("falls back to the node name for nodes without a compact form", () => {
        expect(
            tabPageTitle({
                type: NodeType.SetFold,
                set: integer(1n),
                folder: integer(2n),
                initial: integer(3n),
                rest: [],
            }),
        ).toBe("SetFold");
        expect(
            tabPageTitle({
                type: NodeType.Function,
                body: integer(1n),
                parameterName: undefined,
                rest: [],
            }),
        ).toBe("Function");
    });

    it("returns undefined for collections and non-node composites", () => {
        expect(tabPageTitle(composite())).toBeUndefined();
        expect(tabPageTitle({type: ObjectType.Set, items: []})).toBeUndefined();
        expect(
            tabPageTitle(composite(construction(Atom.Name, text("x")))),
        ).toBeUndefined();
    });

    it("returns undefined for a deliberately raw node-shaped composite", () => {
        const rawLiteral = composite(construction(Atom.NodeLiteral, text("x")));

        expect(tabPageTitle(rawLiteral)).toBeUndefined();
        expect(
            tabPageTitle({type: NodeType.Literal, object: text("x"), rest: []}),
        ).toBe('"x"');
    });

    it("stops at the depth limit", () => {
        let object: EverythingObject = integer(1n);
        for (let i = 0; i < 8; i++) {
            object = {type: NodeType.Not, operand: object, rest: []};
        }

        expect(tabPageTitle(object)).toBe("!!!!!!!Not");
    });

    it("bounds the title length", () => {
        const title = tabPageTitle({
            type: NodeType.Not,
            operand: text("a".repeat(100)),
            rest: [],
        });

        expect(title).toBeDefined();
        expect(title?.length).toBeLessThanOrEqual(32);
        expect(title?.endsWith("…")).toBe(true);
    });
});
