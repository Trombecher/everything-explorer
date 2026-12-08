import type {EverythingObject} from "@/model";
import {ObjectType} from "@/model";
import type {Atom} from "@/model/atoms";

import {
    jsonObjectToObject,
    type JsonInvalidKnowledgeError,
    type JsonInvalidObjectError,
    type JsonInvalidPropertyError,
    type JsonValidationResponse,
} from "./wire";

/**
 * The result of validating the complete knowledge base.
 */
export namespace KnowledgeValidationResult {
    export const Valid = Symbol();
    export const Invalid = Symbol();
}

export type KnowledgeValidationResult =
    | {
          readonly kind: typeof KnowledgeValidationResult.Valid;
          readonly statementCount: number;
      }
    | {
          readonly kind: typeof KnowledgeValidationResult.Invalid;
          readonly statementCount: number;
          readonly error: KnowledgeIssue;
      };

/**
 * A problem with the knowledge as a whole.
 */
export namespace KnowledgeIssue {
    export const BaseAtomNotPropertyConstructor = Symbol();
    export const BaseConstraintNotPinned = Symbol();
    export const InvalidStatement = Symbol();
}

export type KnowledgeIssue =
    | {
          readonly kind: typeof KnowledgeIssue.BaseAtomNotPropertyConstructor;
          readonly atom: Atom;
      }
    | {
          readonly kind: typeof KnowledgeIssue.BaseConstraintNotPinned;
          readonly atom: Atom;
      }
    | {
          readonly kind: typeof KnowledgeIssue.InvalidStatement;
          readonly atom: Atom;
          readonly property: EverythingObject;
          readonly cause: PropertyIssue;
      };

/**
 * A problem with an object that occurs in the knowledge.
 */
export namespace ObjectIssue {
    export const NotAPropertyConstructor = Symbol();
    export const InvalidConstructor = Symbol();
    export const InvalidValue = Symbol();
    export const InvalidCompositeProperty = Symbol();
}

export type ObjectIssue =
    | {
          readonly kind: typeof ObjectIssue.NotAPropertyConstructor;
          readonly constructor: EverythingObject;
      }
    | {
          readonly kind: typeof ObjectIssue.InvalidConstructor;
          readonly construction: EverythingObject;
          readonly cause: ObjectIssue;
      }
    | {
          readonly kind: typeof ObjectIssue.InvalidValue;
          readonly construction: EverythingObject;
          readonly cause: ObjectIssue;
      }
    | {
          readonly kind: typeof ObjectIssue.InvalidCompositeProperty;
          readonly composite: EverythingObject;
          readonly property: EverythingObject;
          readonly cause: PropertyIssue;
      };

/**
 * A problem with a property in the context of a subject.
 */
export namespace PropertyIssue {
    export const InvalidObject = Symbol();
    export const DoesNotBelong = Symbol();
    export const MissingNonConstructedPropertyConstraint = Symbol();
    export const RejectedByConstraint = Symbol();
}

export type PropertyIssue =
    | {
          readonly kind: typeof PropertyIssue.InvalidObject;
          readonly property: EverythingObject;
          readonly cause: ObjectIssue;
      }
    | {
          readonly kind: typeof PropertyIssue.DoesNotBelong;
          readonly object: EverythingObject;
          readonly property: EverythingObject;
      }
    | {
          readonly kind: typeof PropertyIssue.MissingNonConstructedPropertyConstraint;
          readonly property: EverythingObject;
      }
    | {
          readonly kind: typeof PropertyIssue.RejectedByConstraint;
          readonly object: EverythingObject;
          readonly property: EverythingObject;
          readonly constraint: EverythingObject;
      };

// The wire schema validates the atom string against the decimal integer format,
// so `BigInt` cannot throw here.
const atomFromJson = (value: string): Atom => ({
    type: ObjectType.Atom,
    value: BigInt(value),
});

const objectIssueFromJson = (json: JsonInvalidObjectError): ObjectIssue => {
    switch (json.kind) {
        case "notAPropertyConstructor":
            return {
                kind: ObjectIssue.NotAPropertyConstructor,
                constructor: jsonObjectToObject(json.constructor),
            };
        case "invalidConstructor":
            return {
                kind: ObjectIssue.InvalidConstructor,
                construction: jsonObjectToObject(json.construction),
                cause: objectIssueFromJson(json.cause),
            };
        case "invalidValue":
            return {
                kind: ObjectIssue.InvalidValue,
                construction: jsonObjectToObject(json.construction),
                cause: objectIssueFromJson(json.cause),
            };
        case "invalidCompositeProperty":
            return {
                kind: ObjectIssue.InvalidCompositeProperty,
                composite: jsonObjectToObject(json.composite),
                property: jsonObjectToObject(json.property),
                cause: propertyIssueFromJson(json.cause),
            };
    }
};

const propertyIssueFromJson = (
    json: JsonInvalidPropertyError,
): PropertyIssue => {
    switch (json.kind) {
        case "invalidObject":
            return {
                kind: PropertyIssue.InvalidObject,
                property: jsonObjectToObject(json.property),
                cause: objectIssueFromJson(json.cause),
            };
        case "doesNotBelong":
            return {
                kind: PropertyIssue.DoesNotBelong,
                object: jsonObjectToObject(json.object),
                property: jsonObjectToObject(json.property),
            };
        case "missingNonConstructedPropertyConstraint":
            return {
                kind: PropertyIssue.MissingNonConstructedPropertyConstraint,
                property: jsonObjectToObject(json.property),
            };
        case "rejectedByConstraint":
            return {
                kind: PropertyIssue.RejectedByConstraint,
                object: jsonObjectToObject(json.object),
                property: jsonObjectToObject(json.property),
                constraint: jsonObjectToObject(json.constraint),
            };
    }
};

const knowledgeIssueFromJson = (
    json: JsonInvalidKnowledgeError,
): KnowledgeIssue => {
    switch (json.kind) {
        case "baseAtomNotPropertyConstructor":
            return {
                kind: KnowledgeIssue.BaseAtomNotPropertyConstructor,
                atom: atomFromJson(json.atom),
            };
        case "baseConstraintNotPinned":
            return {
                kind: KnowledgeIssue.BaseConstraintNotPinned,
                atom: atomFromJson(json.atom),
            };
        case "invalidStatement":
            return {
                kind: KnowledgeIssue.InvalidStatement,
                atom: atomFromJson(json.atom),
                property: jsonObjectToObject(json.property),
                cause: propertyIssueFromJson(json.cause),
            };
    }
};

/**
 * Converts the JSON response of a validation into the internal result type.
 */
export const knowledgeValidationResultFromJson = (
    json: JsonValidationResponse,
): KnowledgeValidationResult =>
    json.kind === "valid"
        ? {
              kind: KnowledgeValidationResult.Valid,
              statementCount: json.statementCount,
          }
        : {
              kind: KnowledgeValidationResult.Invalid,
              statementCount: json.statementCount,
              error: knowledgeIssueFromJson(json.error),
          };
