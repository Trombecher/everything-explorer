import {nodeToObject} from "./nodes/encode";
import {isNode} from "./nodes/types";
import type {EverythingObject} from "./objects";
import {setItemsToCompositeProperties} from "./objects";
import {ObjectType} from "./objectTypes";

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
        case ObjectType.Composite:
            return object.properties;
        case ObjectType.Set:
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
 *
 * A typed node is lowered to the composite that encodes it before it is
 * compared, so a typed node and its raw composite encoding compare equal.
 */
export const objectsEqual = (
    left: EverythingObject,
    right: EverythingObject,
): boolean => {
    if (isNode(left)) return objectsEqual(nodeToObject(left), right);
    if (isNode(right)) return objectsEqual(left, nodeToObject(right));

    const leftProperties = collectionPropertiesOf(left);
    if (leftProperties !== undefined) {
        const rightProperties = collectionPropertiesOf(right);

        return (
            rightProperties !== undefined
            && unorderedCollectionsEqual(leftProperties, rightProperties)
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
        case ObjectType.Character:
            return (
                right.type === ObjectType.Character
                && left.value === right.value
            );
        case ObjectType.Byte:
            return right.type === ObjectType.Byte && left.value === right.value;
        case ObjectType.Composite:
        case ObjectType.Set:
            return false;
    }
};
