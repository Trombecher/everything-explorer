import z from "zod";

import {
    canonicalFraction,
    construction,
    defaultObject,
    ObjectType,
    type EverythingObject as KnowledgeObject,
} from "@/model";
import {Atom} from "@/model/atoms";
import {integerObject} from "@/model/integers";
import {nodeToObject} from "@/model/nodes/encode";
import {isNode} from "@/model/nodes/types";

/**
 * A decimal integer encoded as a string, optionally signed.
 *
 * The format is validated exactly because the value is later passed to
 * `BigInt`, which throws for anything that is not a decimal integer.
 */
export const decimalIntegerStringSchema = z.string().regex(/^[+-]?[0-9]+$/);

/**
 * The JSON representation of an object, mirroring `JsonObject` in the
 * `everything_wire` crate.
 *
 * Atom ids, integer values, and fraction parts are decimal strings because they
 * may not fit into a JavaScript number without losing precision.
 */
export type JsonObject =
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
          readonly constructor: JsonObject;
          readonly value: JsonObject;
      }
    | {readonly type: "composite"; readonly properties: readonly JsonObject[]}
    | {readonly type: "set"; readonly items: readonly JsonObject[]};

export const jsonObjectSchema: z.ZodType<JsonObject> = z.lazy(() =>
    z.discriminatedUnion("type", [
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
            constructor: jsonObjectSchema,
            value: jsonObjectSchema,
        }),
        z.object({
            type: z.literal("composite"),
            properties: z.array(jsonObjectSchema),
        }),
        z.object({type: z.literal("set"), items: z.array(jsonObjectSchema)}),
    ]),
);

export const jsonObjectsSchema = z.array(jsonObjectSchema);

/**
 * The JSON representation of an evaluation response, mirroring
 * `JsonEvaluateResponse` in the `everything_wire` crate.
 *
 * Lazy set results are represented by a token that addresses a server-side
 * iterator instead of by a materialized set.
 */
export type JsonEvaluateResponse =
    | {readonly kind: "object"; readonly object: JsonObject}
    | {readonly kind: "iterator"; readonly token: number};

export const jsonEvaluateResponseSchema: z.ZodType<JsonEvaluateResponse> =
    z.discriminatedUnion("kind", [
        z.object({kind: z.literal("object"), object: jsonObjectSchema}),
        z.object({
            kind: z.literal("iterator"),
            token: z.number().int().nonnegative(),
        }),
    ]);

/**
 * The JSON representation of a page of a lazy set iterator, mirroring
 * `JsonIteratorPage` in the `everything_wire` crate.
 */
export type JsonIteratorPage = {
    readonly objects: readonly JsonObject[];
    readonly exhausted: boolean;
};

export const jsonIteratorPageSchema: z.ZodType<JsonIteratorPage> = z.object({
    objects: z.array(jsonObjectSchema),
    exhausted: z.boolean(),
});

/**
 * The diagnostic tree of an invalid knowledge, mirroring
 * `JsonInvalidKnowledgeError` in the `everything_wire` crate.
 */
export type JsonInvalidKnowledgeError =
    | {readonly kind: "baseAtomNotPropertyConstructor"; readonly atom: string}
    | {readonly kind: "baseConstraintNotPinned"; readonly atom: string}
    | {
          readonly kind: "invalidStatement";
          readonly atom: string;
          readonly property: JsonObject;
          readonly cause: JsonInvalidPropertyError;
      };

/**
 * The diagnostic tree of an invalid object, mirroring `JsonInvalidObjectError`
 * in the `everything_wire` crate.
 */
export type JsonInvalidObjectError =
    | {
          readonly kind: "notAPropertyConstructor";
          readonly constructor: JsonObject;
      }
    | {
          readonly kind: "invalidConstructor";
          readonly construction: JsonObject;
          readonly cause: JsonInvalidObjectError;
      }
    | {
          readonly kind: "invalidValue";
          readonly construction: JsonObject;
          readonly cause: JsonInvalidObjectError;
      }
    | {
          readonly kind: "invalidCompositeProperty";
          readonly composite: JsonObject;
          readonly property: JsonObject;
          readonly cause: JsonInvalidPropertyError;
      };

/**
 * The diagnostic tree of an invalid property, mirroring
 * `JsonInvalidPropertyError` in the `everything_wire` crate.
 */
export type JsonInvalidPropertyError =
    | {
          readonly kind: "invalidObject";
          readonly property: JsonObject;
          readonly cause: JsonInvalidObjectError;
      }
    | {
          readonly kind: "doesNotBelong";
          readonly object: JsonObject;
          readonly property: JsonObject;
      }
    | {
          readonly kind: "missingNonConstructedPropertyConstraint";
          readonly property: JsonObject;
      }
    | {
          readonly kind: "rejectedByConstraint";
          readonly object: JsonObject;
          readonly property: JsonObject;
          readonly constraint: JsonObject;
      };

export const jsonInvalidObjectErrorSchema: z.ZodType<JsonInvalidObjectError> =
    z.lazy(() =>
        z.discriminatedUnion("kind", [
            z.object({
                kind: z.literal("notAPropertyConstructor"),
                constructor: jsonObjectSchema,
            }),
            z.object({
                kind: z.literal("invalidConstructor"),
                construction: jsonObjectSchema,
                cause: jsonInvalidObjectErrorSchema,
            }),
            z.object({
                kind: z.literal("invalidValue"),
                construction: jsonObjectSchema,
                cause: jsonInvalidObjectErrorSchema,
            }),
            z.object({
                kind: z.literal("invalidCompositeProperty"),
                composite: jsonObjectSchema,
                property: jsonObjectSchema,
                cause: jsonInvalidPropertyErrorSchema,
            }),
        ]),
    );

export const jsonInvalidPropertyErrorSchema: z.ZodType<JsonInvalidPropertyError> =
    z.lazy(() =>
        z.discriminatedUnion("kind", [
            z.object({
                kind: z.literal("invalidObject"),
                property: jsonObjectSchema,
                cause: jsonInvalidObjectErrorSchema,
            }),
            z.object({
                kind: z.literal("doesNotBelong"),
                object: jsonObjectSchema,
                property: jsonObjectSchema,
            }),
            z.object({
                kind: z.literal("missingNonConstructedPropertyConstraint"),
                property: jsonObjectSchema,
            }),
            z.object({
                kind: z.literal("rejectedByConstraint"),
                object: jsonObjectSchema,
                property: jsonObjectSchema,
                constraint: jsonObjectSchema,
            }),
        ]),
    );

export const jsonInvalidKnowledgeErrorSchema: z.ZodType<JsonInvalidKnowledgeError> =
    z.lazy(() =>
        z.discriminatedUnion("kind", [
            z.object({
                kind: z.literal("baseAtomNotPropertyConstructor"),
                atom: decimalIntegerStringSchema,
            }),
            z.object({
                kind: z.literal("baseConstraintNotPinned"),
                atom: decimalIntegerStringSchema,
            }),
            z.object({
                kind: z.literal("invalidStatement"),
                atom: decimalIntegerStringSchema,
                property: jsonObjectSchema,
                cause: jsonInvalidPropertyErrorSchema,
            }),
        ]),
    );

/**
 * The JSON response of a knowledge validation, mirroring
 * `JsonValidationResponse` in the `everything_wire` crate.
 */
export type JsonValidationResponse =
    | {readonly kind: "valid"; readonly statementCount: number}
    | {
          readonly kind: "invalid";
          readonly statementCount: number;
          readonly error: JsonInvalidKnowledgeError;
      };

export const jsonValidationResponseSchema: z.ZodType<JsonValidationResponse> =
    z.discriminatedUnion("kind", [
        z.object({
            kind: z.literal("valid"),
            statementCount: z.number().int().nonnegative(),
        }),
        z.object({
            kind: z.literal("invalid"),
            statementCount: z.number().int().nonnegative(),
            error: jsonInvalidKnowledgeErrorSchema,
        }),
    ]);

/**
 * One line of a streamed knowledge validation, mirroring `JsonValidationEvent`
 * in the `everything_wire` crate.
 *
 * A validation streams zero or more progress events and terminates with the
 * finished event that carries the result.
 */
export type JsonValidationEvent =
    | {
          readonly kind: "progress";
          readonly validated: number;
          readonly total: number;
      }
    | {readonly kind: "finished"; readonly result: JsonValidationResponse};

export const jsonValidationEventSchema: z.ZodType<JsonValidationEvent> =
    z.discriminatedUnion("kind", [
        z.object({
            kind: z.literal("progress"),
            validated: z.number().int().nonnegative(),
            total: z.number().int().nonnegative(),
        }),
        z.object({
            kind: z.literal("finished"),
            result: jsonValidationResponseSchema,
        }),
    ]);

/**
 * The JSON representation of a request to add base knowledge, mirroring
 * `JsonAddBaseKnowledgeRequest` in the `everything_wire` crate.
 */
export type JsonAddBaseKnowledgeRequest = {readonly withNames: boolean};

/**
 * The JSON representation of a request to change the statements of one atom,
 * mirroring `JsonChangeStatementsRequest` in the `everything_wire` crate.
 */
export type JsonChangeStatementsRequest = {
    readonly atom: string;
    readonly remove: readonly JsonObject[];
    readonly add: readonly JsonObject[];
};

/**
 * A blob id in its wire representation, mirroring `JsonBlobId` in the
 * `everything_wire` crate.
 *
 * Blob ids are exactly 64 lowercase hexadecimal characters, the same form in
 * which they appear in URLs.
 */
export type JsonBlobId = string;

export const jsonBlobIdSchema: z.ZodType<JsonBlobId> = z
    .string()
    .regex(/^[0-9a-f]{64}$/);

/**
 * The response of a successful blob upload, mirroring `UploadBlobResponse` in
 * the `everything_server` crate.
 */
export type JsonBlobUploadResponse = {readonly id: JsonBlobId};

export const jsonBlobUploadResponseSchema: z.ZodType<JsonBlobUploadResponse> =
    z.object({id: jsonBlobIdSchema});

/**
 * Converts a wire object into the internal object model.
 *
 * Decoding does not classify nodes: a composite that happens to be node-shaped
 * is returned as `ObjectType.Composite` and stays raw until an explicit
 * `normalizeObject` call.
 */
export const jsonObjectToObject = (json: JsonObject): KnowledgeObject => {
    switch (json.type) {
        case "atom":
            return {type: ObjectType.Atom, value: BigInt(json.value)};
        case "integer":
            return {type: ObjectType.Integer, value: BigInt(json.value)};
        case "fraction": {
            const numerator = BigInt(json.numerator);
            const denominator = BigInt(json.denominator);
            const fraction = canonicalFraction(numerator, denominator);

            if (fraction !== undefined) return fraction;

            // A remote server must not be trusted to send only canonical
            // fractions. Keep a malformed fraction as an editable composite
            // instead of rejecting the whole response or throwing.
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
            return {type: ObjectType.Character, value: json.value};
        case "byte":
            return {type: ObjectType.Byte, value: json.value};
        case "text":
            return {type: ObjectType.Text, text: json.text};
        case "construction":
            return {
                type: ObjectType.Construction,
                constructor: jsonObjectToObject(json.constructor),
                value: jsonObjectToObject(json.value),
            };
        case "composite":
            return {
                type: ObjectType.Composite,
                properties: json.properties.map(jsonObjectToObject),
            };
        case "set": {
            const items = json.items.map(jsonObjectToObject);

            // The empty set and the empty composite are the same object. The
            // server serializes the empty composite as an empty set, so
            // normalize it back to the representation that can be edited.
            return items.length === 0
                ? {...defaultObject}
                : {type: ObjectType.Set, items};
        }
    }
};

/**
 * Converts an internal object into its wire representation.
 *
 * A typed node is lowered to the composite that encodes it; the wire format has
 * no separate node tags.
 */
export const objectToJsonObject = (object: KnowledgeObject): JsonObject => {
    if (isNode(object)) return objectToJsonObject(nodeToObject(object));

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
                constructor: objectToJsonObject(object.constructor),
                value: objectToJsonObject(object.value),
            };
        case ObjectType.Composite:
            return {
                type: "composite",
                properties: object.properties.map(objectToJsonObject),
            };
        case ObjectType.Set:
            return {type: "set", items: object.items.map(objectToJsonObject)};
    }
};
