import type {Atom} from "./atoms";
import {CONTAINS_ATOM_VALUE} from "./atomValues";
import type {Node} from "./nodes/types";
import {ObjectType} from "./objectTypes";

export type EverythingComposite = {
    readonly type: typeof ObjectType.Composite;
    readonly properties: readonly EverythingObject[];
};

export type EverythingSet = {
    readonly type: typeof ObjectType.Set;
    readonly items: readonly EverythingObject[];
};

export type Construction = {
    readonly type: typeof ObjectType.Construction;
    readonly constructor: EverythingObject;
    readonly value: EverythingObject;
};

export type TextObject = {
    readonly type: typeof ObjectType.Text;
    readonly text: string;
};

export type IntegerObject = {
    readonly type: typeof ObjectType.Integer;
    readonly value: bigint;
};

/**
 * A canonical non-integer rational number.
 *
 * The numerator is never zero, the denominator is greater than one, and the two
 * are coprime. Integers and zero use their own canonical representations.
 */
export type FractionObject = {
    readonly type: typeof ObjectType.Fraction;
    readonly numerator: bigint;
    readonly denominator: bigint;
};

export type CharacterObject = {
    readonly type: typeof ObjectType.Character;
    readonly value: string;
};

export type ByteObject = {
    readonly type: typeof ObjectType.Byte;
    readonly value: number;
};

/**
 * Every object the frontend works with.
 *
 * A typed {@link Node `Node`} is the shallow, composite-backed UI representation
 * of a node-shaped object. It is deliberately a member of this union: a raw
 * node-shaped composite and a typed node coexist, and a typed node makes no
 * claim about backend validity, depth, or atom resolution. Raw composites only
 * become typed nodes through an explicit `normalizeObject` call.
 */
export type EverythingObject =
    | Atom
    | EverythingComposite
    | EverythingSet
    | Construction
    | TextObject
    | IntegerObject
    | FractionObject
    | CharacterObject
    | ByteObject
    | Node;

export const construction = (
    constructor: EverythingObject,
    value: EverythingObject,
): Construction => ({type: ObjectType.Construction, constructor, value});

const containsAtom = {
    type: ObjectType.Atom,
    value: CONTAINS_ATOM_VALUE,
} as const satisfies Atom;

/**
 * Constructs the property `contains ·· item`.
 */
export const containsProperty = (item: EverythingObject): Construction =>
    construction(containsAtom, item);

/**
 * Returns the item contributed by a `contains ·· item` property, if any.
 */
export const itemOfContainsProperty = (
    property: EverythingObject,
): EverythingObject | undefined => {
    if (property.type !== ObjectType.Construction) return undefined;
    if (property.constructor.type !== ObjectType.Atom) return undefined;
    if (property.constructor.value !== CONTAINS_ATOM_VALUE) return undefined;

    return property.value;
};

/**
 * Converts canonical set items into the properties that encode them.
 */
export const setItemsToCompositeProperties = (
    items: readonly EverythingObject[],
): readonly EverythingObject[] => items.map(containsProperty);

/**
 * Projects the properties of a canonical set composite into its items.
 *
 * Returns `undefined` if at least one property is not a `contains` property,
 * i.e. if the composite is not a canonical set and the extra properties would
 * be hidden.
 */
export const compositePropertiesToSetItems = (
    properties: readonly EverythingObject[],
): readonly EverythingObject[] | undefined => {
    const items: EverythingObject[] = [];

    for (const property of properties) {
        const item = itemOfContainsProperty(property);
        if (item === undefined) return undefined;

        items.push(item);
    }

    return items;
};

export const defaultObject = {
    type: ObjectType.Composite,
    properties: [],
} as const satisfies EverythingObject;
