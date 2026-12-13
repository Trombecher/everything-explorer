import {Atom} from "./atoms";
import type {EverythingObject} from "./objects";
import {ObjectType} from "./objectTypes";

/**
 * Parses the canonical representation of an integer.
 *
 * The zero atom is the canonical representation of zero, since an integer set
 * never represents zero. This intentionally looks through raw nested composites
 * so that locally authored or remotely served non-canonical integers are
 * recognized as well.
 */
export const integerValueOf = (
    object: EverythingObject,
): bigint | undefined => {
    switch (object.type) {
        case ObjectType.Atom:
            return object.value === Atom.Zero.value ? 0n : undefined;
        case ObjectType.Integer:
            return object.value;
        case ObjectType.Composite: {
            if (object.properties.length !== 1) return undefined;

            const property = object.properties[0];
            if (property?.type !== ObjectType.Construction) return undefined;
            if (property.constructor.type !== ObjectType.Atom) return undefined;

            if (property.constructor.value === Atom.SuccessorOf.value) {
                const value = integerValueOf(property.value);

                return value !== undefined && value >= 0n
                    ? value + 1n
                    : undefined;
            }

            if (property.constructor.value === Atom.PredecessorOf.value) {
                const value = integerValueOf(property.value);

                return value !== undefined && value <= 0n
                    ? value - 1n
                    : undefined;
            }

            return undefined;
        }
        default:
            return undefined;
    }
};

/**
 * Returns the canonical object representation of an integer. Zero is
 * represented by the zero atom instead of an integer set.
 */
export const integerObject = (value: bigint): EverythingObject =>
    value === 0n ? Atom.Zero : {type: ObjectType.Integer, value};
