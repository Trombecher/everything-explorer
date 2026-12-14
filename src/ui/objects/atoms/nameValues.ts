import {ObjectType, type EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";

/**
 * Returns the values of the `name` construction properties of the given
 * property list.
 *
 * This mirrors `ConnectionClient.constructionValuesOfObject(atom, Atom.Name)`
 * for properties that are already known locally, so edited names can be shown
 * without a server round trip.
 */
export const nameValuesOfProperties = (
    properties: readonly EverythingObject[],
): EverythingObject[] =>
    properties.flatMap(property =>
        property.type === ObjectType.Construction
        && property.constructor.type === ObjectType.Atom
        && property.constructor.value === Atom.Name.value
            ? [property.value]
            : [],
    );
