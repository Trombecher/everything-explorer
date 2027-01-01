import z from "zod";

import {
    canonicalFraction,
    construction,
    defaultObject,
    ObjectType,
    type EverythingObject,
} from "@/model";
import {Atom} from "@/model/atoms";
import {integerObject} from "@/model/integers";
import {nodeToObject} from "@/model/nodes/encode";
import {isNode} from "@/model/nodes/types";

/**
 * The JSON representation of an object in the stored app state.
 *
 * Atom ids, integer values, and fraction parts are decimal strings because they
 * may not fit into a JavaScript number without losing precision.
 *
 * This is deliberately separate from the HTTP wire representation: the stored
 * representation must round-trip every object exactly, including integer zero.
 */
export type StoredObject =
    | {readonly type: "atom"; readonly value: string}
    | {readonly type: "integer"; readonly value: string}
    | {
          readonly type: "fraction";
          readonly numerator: string;
          readonly denominator: string;
      }
    | {readonly type: "character"; readonly value: string}
    | {readonly type: "byte"; readonly value: number}
    | {readonly type: "text"; readonly text: string}
    | {
          readonly type: "construction";
          readonly constructor: StoredObject;
          readonly value: StoredObject;
      }
    | {readonly type: "composite"; readonly properties: readonly StoredObject[]}
    | {readonly type: "set"; readonly items: readonly StoredObject[]}
    | {readonly type: "set"; readonly elements: readonly StoredObject[]};

const decimalIntegerStringSchema = z.string().regex(/^[+-]?[0-9]+$/);

export const storedObjectSchema: z.ZodType<StoredObject> = z.lazy(() =>
    z.union([
        z.object({type: z.literal("atom"), value: decimalIntegerStringSchema}),
        z.object({
            type: z.literal("integer"),
            value: decimalIntegerStringSchema,
        }),
        z.object({
            type: z.literal("fraction"),
            numerator: decimalIntegerStringSchema,
            denominator: decimalIntegerStringSchema,
        }),
        z.object({type: z.literal("character"), value: z.string()}),
        z.object({
            type: z.literal("byte"),
            value: z.number().int().min(0).max(255),
        }),
        z.object({type: z.literal("text"), text: z.string()}),
        z.object({
            type: z.literal("construction"),
            constructor: storedObjectSchema,
            value: storedObjectSchema,
        }),
        z.object({
            type: z.literal("composite"),
            properties: z.array(storedObjectSchema),
        }),
        z.object({type: z.literal("set"), items: z.array(storedObjectSchema)}),
        // Legacy stored sets were raw structural collections. They are decoded
        // as composites below, not as canonical sets.
        z.object({
            type: z.literal("set"),
            elements: z.array(storedObjectSchema),
        }),
    ]),
);

/**
 * Converts a stored object into the internal object model.
 *
 * Decoding does not classify nodes: a composite that happens to be node-shaped
 * is returned as `ObjectType.Composite` and stays raw until an explicit
 * `normalizeObject` call.
 */
export const storedObjectToObject = (
    stored: StoredObject,
): EverythingObject => {
    switch (stored.type) {
        case "atom":
            return {type: ObjectType.Atom, value: BigInt(stored.value)};
        case "integer":
            return {type: ObjectType.Integer, value: BigInt(stored.value)};
        case "fraction": {
            const numerator = BigInt(stored.numerator);
            const denominator = BigInt(stored.denominator);
            const fraction = canonicalFraction(numerator, denominator);

            if (fraction !== undefined) return fraction;

            return {
                type: ObjectType.Composite,
                properties: [
                    construction(
                        {type: ObjectType.Atom, value: Atom.Numerator.value},
                        integerObject(numerator),
                    ),
                    construction(
                        {type: ObjectType.Atom, value: Atom.Denominator.value},
                        integerObject(denominator),
                    ),
                ],
            };
        }
        case "character":
            return {type: ObjectType.Character, value: stored.value};
        case "byte":
            return {type: ObjectType.Byte, value: stored.value};
        case "text":
            return {type: ObjectType.Text, text: stored.text};
        case "construction":
            return {
                type: ObjectType.Construction,
                constructor: storedObjectToObject(stored.constructor),
                value: storedObjectToObject(stored.value),
            };
        case "composite":
            return {
                type: ObjectType.Composite,
                properties: stored.properties.map(storedObjectToObject),
            };
        case "set":
            if ("items" in stored) {
                const items = stored.items.map(storedObjectToObject);

                // The empty set and the empty composite are the same object.
                // Keep the representation that can be edited into an
                // arbitrary object.
                return items.length === 0
                    ? {...defaultObject}
                    : {type: ObjectType.Set, items};
            }

            // Legacy v1 clipboards stored an arbitrary structural collection
            // under `"set"`. That is a composite in the current model.
            return {
                type: ObjectType.Composite,
                properties: stored.elements.map(storedObjectToObject),
            };
    }
};

/**
 * Converts an internal object into its stored representation.
 *
 * A typed node is lowered to the composite that encodes it. The stored format
 * guarantees a semantic round-trip, not that a derived UI representation is
 * persisted as such.
 */
export const objectToStoredObject = (
    object: EverythingObject,
): StoredObject => {
    if (isNode(object)) return objectToStoredObject(nodeToObject(object));

    switch (object.type) {
        case ObjectType.Atom:
            return {type: "atom", value: object.value.toString()};
        case ObjectType.Integer:
            return {type: "integer", value: object.value.toString()};
        case ObjectType.Fraction:
            return {
                type: "fraction",
                numerator: object.numerator.toString(),
                denominator: object.denominator.toString(),
            };
        case ObjectType.Character:
            return {type: "character", value: object.value};
        case ObjectType.Byte:
            return {type: "byte", value: object.value};
        case ObjectType.Text:
            return {type: "text", text: object.text};
        case ObjectType.Construction:
            return {
                type: "construction",
                constructor: objectToStoredObject(object.constructor),
                value: objectToStoredObject(object.value),
            };
        case ObjectType.Composite:
            return {
                type: "composite",
                properties: object.properties.map(objectToStoredObject),
            };
        case ObjectType.Set:
            return {type: "set", items: object.items.map(objectToStoredObject)};
    }
};
