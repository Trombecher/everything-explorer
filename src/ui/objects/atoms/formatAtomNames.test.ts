import {describe, expect, it} from "vitest";

import {ObjectType, type EverythingObject} from "@/model";

import {formatAtomNames} from "./formatAtomNames";

const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const integer = (value: bigint): EverythingObject => ({
    type: ObjectType.Integer,
    value,
});

describe("formatAtomNames", () => {
    it("joins text names with a comma and space", () => {
        expect(formatAtomNames([text("a"), text("b"), text("c")], "?")).toBe(
            "a, b, c",
        );
    });

    it("uses the placeholder for non-text names", () => {
        expect(
            formatAtomNames([text("a"), integer(1n), text("b")], "<not text>"),
        ).toBe("a, <not text>, b");
    });

    it("formats an empty input as an empty string", () => {
        expect(formatAtomNames([], "?")).toBe("");
    });
});
