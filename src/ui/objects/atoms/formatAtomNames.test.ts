import {describe, expect, it} from "vitest";

import {construction, ObjectType, type EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";

import {nameValuesOfProperties} from "./atomNames";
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

describe("nameValuesOfProperties", () => {
    it("extracts only name construction values in order", () => {
        const first = text("first");
        const second = integer(2n);

        const properties: readonly EverythingObject[] = [
            construction(Atom.Name, first),
            construction(Atom.Value, text("unrelated")),
            text("not a construction"),
            construction(Atom.Name, second),
        ];

        expect(nameValuesOfProperties(properties)).toEqual([first, second]);
    });

    it("ignores malformed properties", () => {
        expect(
            nameValuesOfProperties([
                construction(text("not an atom"), text("value")),
                construction(Atom.Value, text("value")),
                integer(1n),
            ]),
        ).toEqual([]);
    });
});
