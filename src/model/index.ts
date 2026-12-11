import type {Atom} from "./atoms";
import {CONTAINS_ATOM_VALUE} from "./atomValues";
import {ObjectType as ObjectTypes} from "./objectTypes";

export * from "./objectTypes";
export * from "./rational";

export type EverythingComposite = {
    readonly type: typeof ObjectTypes.Composite;
    readonly properties: readonly EverythingObject[];
};

export type EverythingSet = {
    readonly type: typeof ObjectTypes.Set;
    readonly items: readonly EverythingObject[];
};

export type Construction = {
    readonly type: typeof ObjectTypes.Construction;
    readonly constructor: EverythingObject;
    readonly value: EverythingObject;
};

export type TextObject = {
    readonly type: typeof ObjectTypes.Text;
    readonly text: string;
};

export type IntegerObject = {
    readonly type: typeof ObjectTypes.Integer;
    readonly value: bigint;
};

export type CharacterObject = {
    readonly type: typeof ObjectTypes.Character;
    readonly value: string;
};

export type ByteObject = {
    readonly type: typeof ObjectTypes.Byte;
    readonly value: number;
};

export type EverythingObject =
    | Atom
    | EverythingComposite
    | EverythingSet
    | Construction
    | TextObject
    | IntegerObject
    | CharacterObject
    | ByteObject;

export const construction = (
    constructor: EverythingObject,
    value: EverythingObject,
): Construction => ({type: ObjectTypes.Construction, constructor, value});

const containsAtom = {
    type: ObjectTypes.Atom,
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
    if (property.type !== ObjectTypes.Construction) return undefined;
    if (property.constructor.type !== ObjectTypes.Atom) return undefined;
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
    type: ObjectTypes.Composite,
    properties: [],
} as const satisfies EverythingObject;

const deduplicateObjects = (
    objects: readonly EverythingObject[],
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
): boolean => {
    const leftObjects = deduplicateObjects(left);
    const rightObjects = deduplicateObjects(right);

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
 * equal.
 */
const collectionPropertiesOf = (
    object: EverythingObject,
): readonly EverythingObject[] | undefined => {
    switch (object.type) {
        case ObjectTypes.Composite:
            return object.properties;
        case ObjectTypes.Set:
            return setItemsToCompositeProperties(object.items);
        default:
            return undefined;
    }
};

/**
 * Compares two objects by their structure only, i.e. their type and the values
 * of their fields. No semantic meaning is taken into account: for example, two
 * collections are only equal if their objects are the same, regardless of their
 * order and duplicates. A composite and a canonical set are equal if their
 * property projections are equal.
 */
export const objectsEqual = (
    left: EverythingObject,
    right: EverythingObject,
): boolean => {
    const leftProperties = collectionPropertiesOf(left);
    if (leftProperties !== undefined) {
        const rightProperties = collectionPropertiesOf(right);

        return (
            rightProperties !== undefined
            && unorderedCollectionsEqual(leftProperties, rightProperties)
        );
    }

    switch (left.type) {
        case ObjectTypes.Atom:
            return (
                right.type === ObjectTypes.Atom && left.value === right.value
            );
        case ObjectTypes.Construction:
            return (
                right.type === ObjectTypes.Construction
                && objectsEqual(left.constructor, right.constructor)
                && objectsEqual(left.value, right.value)
            );
        case ObjectTypes.Text:
            return right.type === ObjectTypes.Text && left.text === right.text;
        case ObjectTypes.Integer:
            return (
                right.type === ObjectTypes.Integer && left.value === right.value
            );
        case ObjectTypes.Character:
            return (
                right.type === ObjectTypes.Character
                && left.value === right.value
            );
        case ObjectTypes.Byte:
            return (
                right.type === ObjectTypes.Byte && left.value === right.value
            );
        case ObjectTypes.Composite:
        case ObjectTypes.Set:
            return false;
    }
};
