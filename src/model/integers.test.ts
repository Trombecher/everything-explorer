import {describe, expect, it} from "vitest";

import {parseAtomId} from "@/ui/fixedPages/things/atomSearch";

import {ObjectType, type EverythingObject} from ".";
import {Atom, MAX_ATOM_ID} from "./atoms";
import {integerObject, integerValueOf} from "./integers";

const construction = (
    constructor: EverythingObject,
    value: EverythingObject,
): EverythingObject => ({type: ObjectType.Construction, constructor, value});
const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});
const integer = (value: bigint): EverythingObject => ({
    type: ObjectType.Integer,
    value,
});
const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});

describe("integerValueOf", () => {
    it("recognizes the zero atom", () => {
        expect(integerValueOf(Atom.Zero)).toBe(0n);
    });

    it("recognizes integer objects", () => {
        expect(integerValueOf(integer(5n))).toBe(5n);
        expect(integerValueOf(integer(-5n))).toBe(-5n);
        expect(integerValueOf(integer(123456789012345678901234567890n))).toBe(
            123456789012345678901234567890n,
        );
    });

    it("recognizes nested successor and predecessor composites", () => {
        const two = composite(
            construction(
                Atom.SuccessorOf,
                composite(construction(Atom.SuccessorOf, Atom.Zero)),
            ),
        );
        const minusTwo = composite(
            construction(
                Atom.PredecessorOf,
                composite(construction(Atom.PredecessorOf, Atom.Zero)),
            ),
        );

        expect(integerValueOf(two)).toBe(2n);
        expect(integerValueOf(minusTwo)).toBe(-2n);
    });

    it("enforces the sign guards", () => {
        expect(
            integerValueOf(
                composite(construction(Atom.SuccessorOf, integer(-1n))),
            ),
        ).toBeUndefined();
        expect(
            integerValueOf(
                composite(construction(Atom.PredecessorOf, integer(1n))),
            ),
        ).toBeUndefined();
        expect(
            integerValueOf(
                composite(construction(Atom.SuccessorOf, Atom.Zero)),
            ),
        ).toBe(1n);
        expect(
            integerValueOf(
                composite(construction(Atom.PredecessorOf, Atom.Zero)),
            ),
        ).toBe(-1n);
    });

    it("rejects composites with the wrong shape", () => {
        expect(integerValueOf(composite())).toBeUndefined();
        expect(
            integerValueOf(
                composite(
                    construction(Atom.SuccessorOf, Atom.Zero),
                    construction(Atom.SuccessorOf, Atom.Zero),
                ),
            ),
        ).toBeUndefined();
        expect(
            integerValueOf(composite(construction(Atom.Name, Atom.Zero))),
        ).toBeUndefined();
        expect(integerValueOf(composite(Atom.Zero))).toBeUndefined();
        expect(
            integerValueOf(
                composite(construction(text("constructor"), Atom.Zero)),
            ),
        ).toBeUndefined();
        expect(
            integerValueOf(
                composite(construction(Atom.SuccessorOf, text("value"))),
            ),
        ).toBeUndefined();
    });

    it("rejects non-integer scalar objects", () => {
        expect(integerValueOf(text("x"))).toBeUndefined();
        expect(integerValueOf({type: ObjectType.Character, value: "1"})).toBe(
            undefined,
        );
        expect(integerValueOf({type: ObjectType.Set, items: []})).toBe(
            undefined,
        );
    });
});

describe("integerObject", () => {
    it("represents zero by the zero atom", () => {
        expect(integerObject(0n)).toEqual(Atom.Zero);
    });

    it("represent non-zero values as integers", () => {
        expect(integerObject(1n)).toEqual({
            type: ObjectType.Integer,
            value: 1n,
        });
        expect(integerObject(-7n)).toEqual({
            type: ObjectType.Integer,
            value: -7n,
        });
    });
});

describe("parseAtomId", () => {
    it("parses trimmed decimal ids", () => {
        expect(parseAtomId("1")).toEqual({type: ObjectType.Atom, value: 1n});
        expect(parseAtomId("  42  ")).toEqual({
            type: ObjectType.Atom,
            value: 42n,
        });
        expect(parseAtomId("0007")).toEqual({type: ObjectType.Atom, value: 7n});
    });

    it("accepts the maximum atom id", () => {
        expect(parseAtomId(MAX_ATOM_ID.toString())).toEqual({
            type: ObjectType.Atom,
            value: MAX_ATOM_ID,
        });
    });

    it("rejects the maximum atom id plus one", () => {
        expect(parseAtomId((MAX_ATOM_ID + 1n).toString())).toBeUndefined();
    });

    it.each(["", "   ", "-1", "+1", "1.0", "1e3", "0x10", "abc", "1 2"])(
        "rejects %j",
        value => {
            expect(parseAtomId(value)).toBeUndefined();
        },
    );
});
