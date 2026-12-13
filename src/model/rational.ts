import {Atom} from "./atoms";
import {integerObject, integerValueOf} from "./integers";
import type {EverythingObject} from "./objects";
import {ObjectType} from "./objectTypes";

const makeConstruction = (
    constructor: EverythingObject,
    value: EverythingObject,
): EverythingObject => ({type: ObjectType.Construction, constructor, value});

/**
 * An exact rational number.
 *
 * The denominator is always positive and the numerator/denominator pair is
 * reduced to lowest terms. Zero is represented as numerator `0` and denominator
 * `1`.
 */
export type Rational = {
    readonly numerator: bigint;
    readonly denominator: bigint;
};

const absolute = (value: bigint): bigint => (value < 0n ? -value : value);

const gcd = (a: bigint, b: bigint): bigint => {
    let left = absolute(a);
    let right = absolute(b);

    while (right !== 0n) {
        const remainder = left % right;
        left = right;
        right = remainder;
    }

    return left;
};

/**
 * Reads a rational number from its canonical object representation.
 *
 * An integer object is accepted directly (including the zero atom). Otherwise
 * the object must be a composite with exactly one `numerator` and one
 * `denominator` property, both integers. The denominator must be positive, the
 * numerator non-zero, and the fraction reduced. Anything else returns
 * `undefined`.
 */
export const rationalValueOf = (
    object: EverythingObject,
): Rational | undefined => {
    const integer = integerValueOf(object);
    if (integer !== undefined) {
        return {numerator: integer, denominator: 1n};
    }

    if (object.type !== ObjectType.Composite) return undefined;

    let numerator: bigint | undefined;
    let denominator: bigint | undefined;
    let numeratorCount = 0;
    let denominatorCount = 0;

    for (const property of object.properties) {
        if (property.type !== ObjectType.Construction) continue;
        if (property.constructor.type !== ObjectType.Atom) continue;

        if (property.constructor.value === Atom.Numerator.value) {
            numerator = integerValueOf(property.value);
            numeratorCount += 1;
            continue;
        }

        if (property.constructor.value === Atom.Denominator.value) {
            denominator = integerValueOf(property.value);
            denominatorCount += 1;
        }
    }

    if (
        numeratorCount !== 1
        || denominatorCount !== 1
        || numerator === undefined
        || denominator === undefined
    ) {
        return undefined;
    }

    if (denominator <= 0n || numerator === 0n) return undefined;
    if (gcd(numerator, denominator) !== 1n) return undefined;

    return {numerator, denominator};
};

/**
 * Returns `value` in the normalized form every {@link Rational} promises.
 */
const normalizedRational = (value: Rational): Rational => {
    let numerator = value.numerator;
    let denominator = value.denominator;

    if (denominator === 0n) {
        throw new Error("a rational number cannot have a zero denominator");
    }

    if (numerator === 0n) return {numerator: 0n, denominator: 1n};

    if (denominator < 0n) {
        numerator = -numerator;
        denominator = -denominator;
    }

    const divisor = gcd(numerator, denominator);

    return {numerator: numerator / divisor, denominator: denominator / divisor};
};

/**
 * Builds the canonical object representation of a rational number.
 *
 * The sign is normalized into the numerator, the fraction is reduced, and an
 * integral result is represented as an integer object (zero as the zero atom).
 */
export const rationalObject = (value: Rational): EverythingObject => {
    const {numerator, denominator} = normalizedRational(value);

    if (numerator === 0n) return Atom.Zero;
    if (denominator === 1n) return integerObject(numerator);

    return {
        type: ObjectType.Composite,
        properties: [
            makeConstruction(Atom.Numerator, integerObject(numerator)),
            makeConstruction(Atom.Denominator, integerObject(denominator)),
        ],
    };
};

/**
 * Compares two rational numbers exactly, without converting them to `number`.
 */
export const compareRational = (a: Rational, b: Rational): -1 | 0 | 1 => {
    const left = a.numerator * b.denominator;
    const right = b.numerator * a.denominator;

    if (left < right) return -1;
    if (left > right) return 1;

    return 0;
};

/**
 * The difference `a - b` as a rational number.
 */
export const subtractRational = (a: Rational, b: Rational): Rational =>
    normalizedRational({
        numerator: a.numerator * b.denominator - b.numerator * a.denominator,
        denominator: a.denominator * b.denominator,
    });

/**
 * Converts a rational to a `number` at a display boundary.
 *
 * Callers must not use this for sorting, overlap tests, or validation.
 */
export const rationalToNumber = (value: Rational): number =>
    Number(value.numerator) / Number(value.denominator);
