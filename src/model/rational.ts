import {Atom} from "./atoms";
import {integerObject, integerValueOf} from "./integers";
import type {EverythingObject, FractionObject} from "./objects";
import {ObjectType} from "./objectTypes";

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

const greatestCommonDivisor = (a: bigint, b: bigint): bigint => {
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
 * Builds a canonical non-integer fraction object.
 *
 * Returns `undefined` unless the numerator is nonzero, the denominator is
 * greater than one, and the two are coprime. Use {@link rationalObject} to
 * normalize an arbitrary rational number.
 */
export const canonicalFraction = (
    numerator: bigint,
    denominator: bigint,
): FractionObject | undefined => {
    if (numerator === 0n || denominator <= 1n) return undefined;
    if (greatestCommonDivisor(numerator, denominator) !== 1n) return undefined;

    return {type: ObjectType.Fraction, numerator, denominator};
};

/**
 * Reads a rational number from its canonical object representation.
 *
 * An integer object (including the zero atom) is accepted directly. A canonical
 * non-integer fraction object is accepted directly. Otherwise the object must
 * be a closed composite with exactly one `numerator` and one `denominator`
 * property, both integers, with a non-zero numerator, a denominator greater
 * than one, and a reduced fraction. Anything else returns `undefined`.
 */
export const rationalValueOf = (
    object: EverythingObject,
): Rational | undefined => {
    if (object.type === ObjectType.Fraction) {
        return {numerator: object.numerator, denominator: object.denominator};
    }

    const integer = integerValueOf(object);
    if (integer !== undefined) {
        return {numerator: integer, denominator: 1n};
    }

    if (object.type !== ObjectType.Composite) return undefined;
    if (object.properties.length !== 2) return undefined;

    let numerator: bigint | undefined;
    let denominator: bigint | undefined;

    for (const property of object.properties) {
        if (property.type !== ObjectType.Construction) return undefined;
        if (property.constructor.type !== ObjectType.Atom) return undefined;

        if (property.constructor.value === Atom.Numerator.value) {
            if (numerator !== undefined) return undefined;

            numerator = integerValueOf(property.value);
            if (numerator === undefined) return undefined;
            continue;
        }

        if (property.constructor.value === Atom.Denominator.value) {
            if (denominator !== undefined) return undefined;

            denominator = integerValueOf(property.value);
            if (denominator === undefined) return undefined;
            continue;
        }

        return undefined;
    }

    if (
        numerator === undefined
        || denominator === undefined
        || numerator === 0n
        || denominator <= 1n
        || greatestCommonDivisor(numerator, denominator) !== 1n
    ) {
        return undefined;
    }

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

    const divisor = greatestCommonDivisor(numerator, denominator);

    return {numerator: numerator / divisor, denominator: denominator / divisor};
};

/**
 * Builds the canonical object representation of a rational number.
 *
 * The sign is normalized into the numerator, the fraction is reduced, and an
 * integral result is represented as an integer object (zero as the zero atom).
 * A non-integer result is a specialized fraction object.
 */
export const rationalObject = (value: Rational): EverythingObject => {
    const {numerator, denominator} = normalizedRational(value);

    if (numerator === 0n) return Atom.Zero;
    if (denominator === 1n) return integerObject(numerator);

    return {type: ObjectType.Fraction, numerator, denominator};
};

/**
 * Builds the canonical object representation of a rational number from its
 * numerator and denominator, or returns `undefined` for a zero denominator.
 */
export const rationalObjectOf = (
    numerator: bigint,
    denominator: bigint,
): EverythingObject | undefined => {
    if (denominator === 0n) return undefined;

    return rationalObject({numerator, denominator});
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
 * The sum `a + b` as a rational number.
 */
export const addRational = (a: Rational, b: Rational): Rational =>
    normalizedRational({
        numerator: a.numerator * b.denominator + b.numerator * a.denominator,
        denominator: a.denominator * b.denominator,
    });

/**
 * The product `a * b` as a rational number.
 */
export const multiplyRational = (a: Rational, b: Rational): Rational =>
    normalizedRational({
        numerator: a.numerator * b.numerator,
        denominator: a.denominator * b.denominator,
    });

/**
 * The difference `a - b` as a rational number.
 */
export const subtractRational = (a: Rational, b: Rational): Rational =>
    normalizedRational({
        numerator: a.numerator * b.denominator - b.numerator * a.denominator,
        denominator: a.denominator * b.denominator,
    });

/**
 * Formats a rational number in its canonical fraction notation.
 */
export const formatRational = (value: Rational): string =>
    `${value.numerator}/${value.denominator}`;

const DECIMAL_PATTERN = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/;
const FRACTION_PATTERN = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/;

/**
 * Parses a rational number from a decimal such as `1.3` or a fraction such as
 * `13/10`. Returns `undefined` for malformed input or a zero denominator.
 */
export const parseRationalText = (text: string): Rational | undefined => {
    const trimmed = text.trim();

    const fraction = FRACTION_PATTERN.exec(trimmed);
    if (fraction !== null) {
        const numeratorText = fraction[1];
        const denominatorText = fraction[2];

        if (numeratorText === undefined || denominatorText === undefined) {
            return undefined;
        }

        const numerator = BigInt(numeratorText);
        const denominator = BigInt(denominatorText);
        if (denominator === 0n) return undefined;

        return normalizedRational({numerator, denominator});
    }

    const decimal = DECIMAL_PATTERN.exec(trimmed);
    if (decimal === null) return undefined;

    const sign = decimal[1] === "-" ? "-" : "";
    const whole = decimal[2] ?? "0";
    const fractionDigits = decimal[3] ?? decimal[4] ?? "";
    const numerator = BigInt(`${sign}${whole}${fractionDigits}`);
    const denominator = 10n ** BigInt(fractionDigits.length);

    return normalizedRational({numerator, denominator});
};

/**
 * Converts a rational to a `number` at a display boundary.
 *
 * Callers must not use this for sorting, overlap tests, or validation.
 */
export const rationalToNumber = (value: Rational): number =>
    Number(value.numerator) / Number(value.denominator);
