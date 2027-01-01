import {describe, expect, it} from "vitest";

import {Atom} from "./atoms";
import {construction, type EverythingObject, ObjectType} from "./index";
import {integerObject} from "./integers";
import {
    addRational,
    canonicalFraction,
    compareRational,
    formatRational,
    multiplyRational,
    parseRationalText,
    type Rational,
    rationalObject,
    rationalObjectOf,
    rationalValueOf,
    subtractRational,
} from "./rational";

const fraction = (numerator: bigint, denominator: bigint) =>
    rationalObject({numerator, denominator});

const fractionComposite = (
    numerator: bigint,
    denominator: bigint,
): EverythingObject => ({
    type: ObjectType.Composite,
    properties: [
        construction(Atom.Numerator, integerObject(numerator)),
        construction(Atom.Denominator, integerObject(denominator)),
    ],
});

describe("fraction objects", () => {
    it("represents non-integer rationals canonically", () => {
        expect(fraction(1n, 2n)).toEqual({
            type: ObjectType.Fraction,
            numerator: 1n,
            denominator: 2n,
        });
        expect(fraction(-2n, 4n)).toEqual({
            type: ObjectType.Fraction,
            numerator: -1n,
            denominator: 2n,
        });
        expect(fraction(2n, -4n)).toEqual({
            type: ObjectType.Fraction,
            numerator: -1n,
            denominator: 2n,
        });
    });

    it("represents integral rationals as integers and zero as the zero atom", () => {
        expect(fraction(0n, 5n)).toBe(Atom.Zero);
        expect(fraction(4n, 2n)).toEqual({type: ObjectType.Integer, value: 2n});
        expect(fraction(-4n, 2n)).toEqual({
            type: ObjectType.Integer,
            value: -2n,
        });
    });

    it("only constructs canonical fractions from raw parts", () => {
        expect(canonicalFraction(1n, 2n)).toEqual({
            type: ObjectType.Fraction,
            numerator: 1n,
            denominator: 2n,
        });
        expect(canonicalFraction(0n, 2n)).toBeUndefined();
        expect(canonicalFraction(1n, 1n)).toBeUndefined();
        expect(canonicalFraction(2n, 4n)).toBeUndefined();
        expect(canonicalFraction(1n, -2n)).toBeUndefined();
    });

    it("returns undefined for a zero denominator", () => {
        expect(rationalObjectOf(1n, 0n)).toBeUndefined();
    });
});

describe("rationalValueOf", () => {
    it("reads integers and zero", () => {
        expect(rationalValueOf(Atom.Zero)).toEqual({
            numerator: 0n,
            denominator: 1n,
        });
        expect(rationalValueOf({type: ObjectType.Integer, value: -3n})).toEqual(
            {numerator: -3n, denominator: 1n},
        );
    });

    it("reads fraction objects", () => {
        expect(
            rationalValueOf({
                type: ObjectType.Fraction,
                numerator: -3n,
                denominator: 2n,
            }),
        ).toEqual({numerator: -3n, denominator: 2n});
    });

    it("reads closed canonical fraction composites", () => {
        expect(rationalValueOf(fractionComposite(3n, 2n))).toEqual({
            numerator: 3n,
            denominator: 2n,
        });
        expect(rationalValueOf(fractionComposite(-3n, 2n))).toEqual({
            numerator: -3n,
            denominator: 2n,
        });
    });

    it.each([
        fractionComposite(2n, 4n),
        fractionComposite(0n, 2n),
        fractionComposite(1n, 1n),
        fractionComposite(1n, 0n),
        fractionComposite(1n, -2n),
        {
            type: ObjectType.Composite,
            properties: [
                construction(Atom.Numerator, integerObject(1n)),
                construction(Atom.Denominator, integerObject(2n)),
                construction(Atom.Name, {type: ObjectType.Text, text: "x"}),
            ],
        },
    ] as const)(
        "rejects non-canonical or open fraction composite %#",
        object => {
            expect(rationalValueOf(object)).toBeUndefined();
        },
    );

    it("rejects non-rational objects", () => {
        expect(rationalValueOf(Atom.True)).toBeUndefined();
        expect(
            rationalValueOf({type: ObjectType.Text, text: "1/2"}),
        ).toBeUndefined();
    });
});

describe("rational arithmetic", () => {
    it("adds rationals and mixed numbers", () => {
        expect(
            addRational(
                {numerator: 1n, denominator: 2n},
                {numerator: 1n, denominator: 3n},
            ),
        ).toEqual({numerator: 5n, denominator: 6n});
        expect(
            addRational(
                {numerator: 13n, denominator: 10n},
                {numerator: 17n, denominator: 10n},
            ),
        ).toEqual({numerator: 3n, denominator: 1n});
        expect(
            addRational(
                {numerator: 1n, denominator: 2n},
                {numerator: -1n, denominator: 2n},
            ),
        ).toEqual({numerator: 0n, denominator: 1n});
    });

    it("multiplies rationals and mixed numbers", () => {
        expect(
            multiplyRational(
                {numerator: 2n, denominator: 3n},
                {numerator: 3n, denominator: 4n},
            ),
        ).toEqual({numerator: 1n, denominator: 2n});
        expect(
            multiplyRational(
                {numerator: -2n, denominator: 3n},
                {numerator: 3n, denominator: 2n},
            ),
        ).toEqual({numerator: -1n, denominator: 1n});
    });

    it("subtracts and compares exactly", () => {
        expect(
            subtractRational(
                {numerator: 1n, denominator: 2n},
                {numerator: 1n, denominator: 3n},
            ),
        ).toEqual({numerator: 1n, denominator: 6n});
        expect(
            compareRational(
                {numerator: 1n, denominator: 3n},
                {numerator: 1n, denominator: 7n},
            ),
        ).toBe(1);
        expect(
            compareRational(
                {numerator: 1n, denominator: 2n},
                {numerator: 2n, denominator: 4n},
            ),
        ).toBe(0);
        expect(
            compareRational(
                {numerator: 2n, denominator: 3n},
                {numerator: 1n, denominator: 2n},
            ),
        ).toBe(1);
    });
});

describe("rational text", () => {
    it("formats fractions", () => {
        expect(formatRational({numerator: -3n, denominator: 2n})).toBe("-3/2");
    });

    it.each<[string, Rational]>([
        ["1.3", {numerator: 13n, denominator: 10n}],
        ["1.7", {numerator: 17n, denominator: 10n}],
        ["-0.25", {numerator: -1n, denominator: 4n}],
        [".5", {numerator: 1n, denominator: 2n}],
        ["2", {numerator: 2n, denominator: 1n}],
        ["1/3", {numerator: 1n, denominator: 3n}],
        ["  -2 / 4 ", {numerator: -1n, denominator: 2n}],
    ])("parses %j", (text, expected) => {
        expect(parseRationalText(text)).toEqual(expected);
    });

    it.each(["", "abc", "1/0", "1.2.3", "/2", "1/", "1e3"])(
        "rejects %j",
        text => {
            expect(parseRationalText(text)).toBeUndefined();
        },
    );
});
