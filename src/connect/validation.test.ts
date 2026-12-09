import {describe, expect, it} from "vitest";

import {ObjectType, type EverythingObject} from "@/model";

import {
    KnowledgeIssue,
    KnowledgeValidationResult,
    knowledgeValidationResultFromJson,
    ObjectIssue,
    PropertyIssue,
} from "./validation";
import type {
    JsonInvalidKnowledgeError,
    JsonInvalidObjectError,
    JsonInvalidPropertyError,
    JsonObject,
} from "./wire";

const atom = (value: bigint): EverythingObject => ({
    type: ObjectType.Atom,
    value,
});
const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const internalConstruction = (
    constructor: EverythingObject,
    value: EverythingObject,
): EverythingObject => ({type: ObjectType.Construction, constructor, value});

const jsonAtom = (value: string): JsonObject => ({type: "atom", value});
const jsonText = (text: string): JsonObject => ({type: "text", text});
const wireConstruction = (
    constructor: JsonObject,
    value: JsonObject,
): JsonObject => ({type: "construction", constructor, value});

describe("knowledgeValidationResultFromJson", () => {
    it("maps a valid response", () => {
        expect(
            knowledgeValidationResultFromJson({
                kind: "valid",
                statementCount: 12,
            }),
        ).toEqual({kind: KnowledgeValidationResult.Valid, statementCount: 12});
    });

    it("maps an invalid response", () => {
        expect(
            knowledgeValidationResultFromJson({
                kind: "invalid",
                statementCount: 3,
                error: {kind: "baseAtomNotPropertyConstructor", atom: "42"},
            }),
        ).toEqual({
            kind: KnowledgeValidationResult.Invalid,
            statementCount: 3,
            error: {
                kind: KnowledgeIssue.BaseAtomNotPropertyConstructor,
                atom: atom(42n),
            },
        });
    });
});

describe("knowledge issues", () => {
    const invalid = (error: JsonInvalidKnowledgeError) =>
        knowledgeValidationResultFromJson({
            kind: "invalid",
            statementCount: 1,
            error,
        });

    it("maps baseAtomNotPropertyConstructor", () => {
        expect(
            invalid({kind: "baseAtomNotPropertyConstructor", atom: "7"}),
        ).toEqual({
            kind: KnowledgeValidationResult.Invalid,
            statementCount: 1,
            error: {
                kind: KnowledgeIssue.BaseAtomNotPropertyConstructor,
                atom: atom(7n),
            },
        });
    });

    it("maps baseConstraintNotPinned", () => {
        expect(invalid({kind: "baseConstraintNotPinned", atom: "8"})).toEqual({
            kind: KnowledgeValidationResult.Invalid,
            statementCount: 1,
            error: {
                kind: KnowledgeIssue.BaseConstraintNotPinned,
                atom: atom(8n),
            },
        });
    });

    it("maps invalidStatement with a decimal-string atom and a nested cause", () => {
        const cause: JsonInvalidPropertyError = {
            kind: "rejectedByConstraint",
            object: jsonText("object"),
            property: jsonText("property"),
            constraint: jsonText("constraint"),
        };

        const result = invalid({
            kind: "invalidStatement",
            atom: "123456789012345678901234567890",
            property: wireConstruction(jsonAtom("1"), jsonText("value")),
            cause,
        });

        expect(result).toEqual({
            kind: KnowledgeValidationResult.Invalid,
            statementCount: 1,
            error: {
                kind: KnowledgeIssue.InvalidStatement,
                atom: atom(123456789012345678901234567890n),
                property: internalConstruction(atom(1n), text("value")),
                cause: {
                    kind: PropertyIssue.RejectedByConstraint,
                    object: text("object"),
                    property: text("property"),
                    constraint: text("constraint"),
                },
            },
        });
    });
});

describe("property issues", () => {
    const issue = (cause: JsonInvalidPropertyError) =>
        knowledgeValidationResultFromJson({
            kind: "invalid",
            statementCount: 1,
            error: {
                kind: "invalidStatement",
                atom: "1",
                property: jsonText("p"),
                cause,
            },
        });

    it("maps doesNotBelong", () => {
        expect(
            issue({
                kind: "doesNotBelong",
                object: jsonText("o"),
                property: jsonText("p"),
            }),
        ).toMatchObject({
            error: {
                cause: {
                    kind: PropertyIssue.DoesNotBelong,
                    object: text("o"),
                    property: text("p"),
                },
            },
        });
    });

    it("maps missingNonConstructedPropertyConstraint", () => {
        expect(
            issue({
                kind: "missingNonConstructedPropertyConstraint",
                property: jsonText("p"),
            }),
        ).toMatchObject({
            error: {
                cause: {
                    kind: PropertyIssue.MissingNonConstructedPropertyConstraint,
                    property: text("p"),
                },
            },
        });
    });

    it("maps invalidObject recursively", () => {
        const objectCause: JsonInvalidObjectError = {
            kind: "notAPropertyConstructor",
            constructor: jsonText("c"),
        };

        expect(
            issue({
                kind: "invalidObject",
                property: jsonText("p"),
                cause: objectCause,
            }),
        ).toMatchObject({
            error: {
                cause: {
                    kind: PropertyIssue.InvalidObject,
                    property: text("p"),
                    cause: {
                        kind: ObjectIssue.NotAPropertyConstructor,
                        constructor: text("c"),
                    },
                },
            },
        });
    });
});

describe("object issues", () => {
    const issue = (cause: JsonInvalidObjectError) =>
        knowledgeValidationResultFromJson({
            kind: "invalid",
            statementCount: 1,
            error: {
                kind: "invalidStatement",
                atom: "1",
                property: jsonText("p"),
                cause: {kind: "invalidObject", property: jsonText("p"), cause},
            },
        });

    it("maps invalidConstructor and invalidValue recursively", () => {
        const cause: JsonInvalidObjectError = {
            kind: "invalidValue",
            construction: wireConstruction(jsonAtom("2"), jsonText("v")),
            cause: {
                kind: "invalidConstructor",
                construction: wireConstruction(jsonAtom("3"), jsonText("w")),
                cause: {
                    kind: "notAPropertyConstructor",
                    constructor: jsonAtom("4"),
                },
            },
        };

        expect(issue(cause)).toMatchObject({
            error: {
                cause: {
                    kind: PropertyIssue.InvalidObject,
                    cause: {
                        kind: ObjectIssue.InvalidValue,
                        construction: internalConstruction(atom(2n), text("v")),
                        cause: {
                            kind: ObjectIssue.InvalidConstructor,
                            construction: internalConstruction(
                                atom(3n),
                                text("w"),
                            ),
                            cause: {
                                kind: ObjectIssue.NotAPropertyConstructor,
                                constructor: atom(4n),
                            },
                        },
                    },
                },
            },
        });
    });

    it("maps invalidCompositeProperty with a property cause", () => {
        const propertyCause: JsonInvalidPropertyError = {
            kind: "doesNotBelong",
            object: jsonText("o"),
            property: jsonText("p"),
        };

        expect(
            issue({
                kind: "invalidCompositeProperty",
                composite: {type: "composite", properties: [jsonText("a")]},
                property: jsonText("b"),
                cause: propertyCause,
            }),
        ).toMatchObject({
            error: {
                cause: {
                    kind: PropertyIssue.InvalidObject,
                    cause: {
                        kind: ObjectIssue.InvalidCompositeProperty,
                        composite: {
                            type: ObjectType.Composite,
                            properties: [text("a")],
                        },
                        property: text("b"),
                        cause: {
                            kind: PropertyIssue.DoesNotBelong,
                            object: text("o"),
                            property: text("p"),
                        },
                    },
                },
            },
        });
    });
});
