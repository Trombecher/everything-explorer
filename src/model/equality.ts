import {nodeToObject} from "./nodes/encode";
import {isNode} from "./nodes/types";
import type {EverythingObject} from "./objects";
import {setItemsToCompositeProperties} from "./objects";
import {ObjectType} from "./objectTypes";
import {rationalValueOf} from "./rational";
import {
    byteValueOf,
    characterValueOf,
    integerValueOf,
    textValueOf,
} from "./recognize";

/**
 * Compares two optional scalar values.
 *
 * Returns `undefined` if neither object carries the scalar, so the caller can
 * try the next equivalence class. If exactly one object carries the scalar, the
 * objects are not equivalent. If both do, their values must be equal.
 */
const compareScalars = <T>(
    left: T | undefined,
    right: T | undefined,
): boolean | undefined => {
    if (left === undefined && right === undefined) return undefined;

    return left !== undefined && right !== undefined && left === right;
};

const deduplicateObjects = (
    objects: readonly EverythingObject[],
    objectsEqual: (left: EverythingObject, right: EverythingObject) => boolean,
): readonly EverythingObject[] => {
    const unique: EverythingObject[] = [];
    for (const object of objects) {
        if (!unique.some(existing => objectsEqual(existing, object))) {
            unique.push(object);
        }
    }
    return unique;
};

/**
 * Returns `true` iff the two collections contain the same objects regardless of
 * their order and duplicates.
 */
const unorderedCollectionsEqual = (
    left: readonly EverythingObject[],
    right: readonly EverythingObject[],
    objectsEqual: (left: EverythingObject, right: EverythingObject) => boolean,
): boolean => {
    const leftObjects = deduplicateObjects(left, objectsEqual);
    const rightObjects = deduplicateObjects(right, objectsEqual);

    return (
        leftObjects.length === rightObjects.length
        && leftObjects.every(object =>
            rightObjects.some(other => objectsEqual(object, other)),
        )
    );
};

/**
 * Returns the properties that encode the set view of an object, or `undefined`
 * if the object is not a composite or a canonical set.
 *
 * Canonical set items are compared through the `contains` properties that
 * encode them, so a composite and its canonical set specialization compare
 * equal. A composite with any non-`contains` property keeps that property in
 * the projection, so an open composite is never compared as though its extra
 * properties were absent.
 */
const collectionPropertiesOf = (
    object: EverythingObject,
): readonly EverythingObject[] | undefined => {
    switch (object.type) {
        case ObjectType.Composite:
            return object.properties;
        case ObjectType.Set:
            return setItemsToCompositeProperties(object.items);
        default:
            return undefined;
    }
};

/**
 * Returns `true` iff the two objects represent the same knowledge value.
 *
 * This is semantic/knowledge equality, not structural equality: equivalent raw
 * encodings and specialized representations compare equal. In particular:
 *
 * - A typed node equals its raw composite encoding, and the comparison recurses
 *   through the lowered children;
 * - The zero atom equals integer zero, and integer composites equal their integer
 *   objects;
 * - A canonical fraction composite equals its specialized fraction object;
 * - Character, text, and byte composites equal their specialized objects,
 *   including an invalid multi-character character object comparing by its
 *   fallback value;
 * - A canonical set composite equals the corresponding set.
 *
 * Collection order and duplicates are semantically irrelevant. Open sets and
 * composites are never collapsed: their additional non-`contains` properties
 * stay part of the comparison.
 *
 * This deliberately does not use the visual deep normalizer; it shares only the
 * scalar recognizers and the one-level node lowering.
 */
export const objectsEqual = (
    left: EverythingObject,
    right: EverythingObject,
): boolean => {
    if (left === right) return true;

    // Lower one level and recurse; the recursion lowers the other side and any
    // nested typed children. `nodeToObject` always produces a composite, so the
    // recursive call reaches the raw comparison below.
    if (isNode(left)) return objectsEqual(nodeToObject(left), right);
    if (isNode(right)) return objectsEqual(left, nodeToObject(right));

    const integer = compareScalars(integerValueOf(left), integerValueOf(right));
    if (integer !== undefined) return integer;

    const leftRational = rationalValueOf(left);
    const rightRational = rationalValueOf(right);
    if (leftRational !== undefined || rightRational !== undefined) {
        return (
            leftRational !== undefined
            && rightRational !== undefined
            && leftRational.numerator === rightRational.numerator
            && leftRational.denominator === rightRational.denominator
        );
    }

    const character = compareScalars(
        characterValueOf(left),
        characterValueOf(right),
    );
    if (character !== undefined) return character;

    const text = compareScalars(textValueOf(left), textValueOf(right));
    if (text !== undefined) return text;

    const byte = compareScalars(byteValueOf(left), byteValueOf(right));
    if (byte !== undefined) return byte;

    const leftProperties = collectionPropertiesOf(left);
    const rightProperties = collectionPropertiesOf(right);

    if (leftProperties !== undefined || rightProperties !== undefined) {
        return (
            leftProperties !== undefined
            && rightProperties !== undefined
            && unorderedCollectionsEqual(
                leftProperties,
                rightProperties,
                objectsEqual,
            )
        );
    }

    switch (left.type) {
        case ObjectType.Atom:
            return right.type === ObjectType.Atom && left.value === right.value;
        case ObjectType.Construction:
            return (
                right.type === ObjectType.Construction
                && objectsEqual(left.constructor, right.constructor)
                && objectsEqual(left.value, right.value)
            );
        case ObjectType.Text:
            return right.type === ObjectType.Text && left.text === right.text;
        case ObjectType.Integer:
            return (
                right.type === ObjectType.Integer && left.value === right.value
            );
        // The rational comparison above handles every canonical fraction.
        case ObjectType.Fraction:
            return false;
        case ObjectType.Character:
            return (
                right.type === ObjectType.Character
                && left.value === right.value
            );
        case ObjectType.Byte:
            return right.type === ObjectType.Byte && left.value === right.value;
        // The property-projection comparison above handles every composite and
        // set, so these branches are unreachable.
        case ObjectType.Composite:
        case ObjectType.Set:
            return false;
    }
};

/**
 * Returns `true` iff the two objects are semantically equal _and_ use the same
 * recursive editor representation.
 *
 * This is representation equality for undo history: a raw/specialized scalar
 * transition, a composite/set transition, or a raw composite/typed node
 * transition is a representation change even when the values are semantically
 * equal. Collection order and duplicates are still irrelevant, so reordering
 * the same representation stays a history no-op.
 *
 * Two typed nodes are equal only if they are the same node variant; both are
 * then lowered one level with {@link nodeToObject} and their composites are
 * compared recursively, which covers every field and `rest`. A typed node never
 * equals a raw composite here.
 */
export const objectRepresentationsEqual = (
    left: EverythingObject,
    right: EverythingObject,
): boolean => {
    if (left === right) return true;

    if (isNode(left) || isNode(right)) {
        if (!isNode(left) || !isNode(right)) return false;
        if (left.type !== right.type) return false;

        return objectRepresentationsEqual(
            nodeToObject(left),
            nodeToObject(right),
        );
    }

    if (left.type !== right.type) return false;

    switch (left.type) {
        case ObjectType.Atom:
            return right.type === ObjectType.Atom && left.value === right.value;
        case ObjectType.Construction:
            return (
                right.type === ObjectType.Construction
                && objectRepresentationsEqual(
                    left.constructor,
                    right.constructor,
                )
                && objectRepresentationsEqual(left.value, right.value)
            );
        case ObjectType.Text:
            return right.type === ObjectType.Text && left.text === right.text;
        case ObjectType.Integer:
            return (
                right.type === ObjectType.Integer && left.value === right.value
            );
        case ObjectType.Fraction:
            return (
                right.type === ObjectType.Fraction
                && left.numerator === right.numerator
                && left.denominator === right.denominator
            );
        case ObjectType.Character:
            return (
                right.type === ObjectType.Character
                && left.value === right.value
            );
        case ObjectType.Byte:
            return right.type === ObjectType.Byte && left.value === right.value;
        case ObjectType.Composite:
            return (
                right.type === ObjectType.Composite
                && unorderedCollectionsEqual(
                    left.properties,
                    right.properties,
                    objectRepresentationsEqual,
                )
            );
        case ObjectType.Set:
            return (
                right.type === ObjectType.Set
                && unorderedCollectionsEqual(
                    left.items,
                    right.items,
                    objectRepresentationsEqual,
                )
            );
    }
};
