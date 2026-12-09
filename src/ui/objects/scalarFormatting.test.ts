import {describe, expect, it} from "vitest";

import {
    escapeCharacterForDisplay,
    formatByteValue,
    parseByteText,
    parseCharacterText,
} from "./scalarFormatting";

describe("escapeCharacterForDisplay", () => {
    it.each([
        ["\\", "\\\\"],
        ["'", "\\'"],
        ["\n", "\\n"],
        ["\r", "\\r"],
        ["\t", "\\t"],
        ["\0", "\\0"],
    ])("escapes %j as %j", (input, expected) => {
        expect(escapeCharacterForDisplay(input)).toBe(expected);
    });

    it("escapes invisible characters by code point", () => {
        expect(escapeCharacterForDisplay("\x01")).toBe("\\u{1}");
        expect(escapeCharacterForDisplay("\u200d")).toBe("\\u{200D}");
        expect(escapeCharacterForDisplay("\u0301")).toBe("\\u{301}");
        expect(escapeCharacterForDisplay("\u2028")).toBe("\\u{2028}");
        expect(escapeCharacterForDisplay("\u2029")).toBe("\\u{2029}");
    });

    it("escapes non-space separators but keeps regular spaces", () => {
        expect(escapeCharacterForDisplay("\u00a0")).toBe("\\u{A0}");
        expect(escapeCharacterForDisplay(" ")).toBe(" ");
    });

    it("keeps printable Unicode", () => {
        expect(escapeCharacterForDisplay("a")).toBe("a");
        expect(escapeCharacterForDisplay("😀")).toBe("😀");
        expect(escapeCharacterForDisplay("é")).toBe("é");
    });

    it("escapes every scalar of a longer string", () => {
        expect(escapeCharacterForDisplay("a\nb")).toBe("a\\nb");
    });
});

describe("parseCharacterText", () => {
    it.each([
        ["\\n", "\n"],
        ["\\r", "\r"],
        ["\\t", "\t"],
        ["\\0", "\0"],
        ["\\\\", "\\"],
        ["\\'", "'"],
        ['\\"', '"'],
    ])("parses named escape %j", (input, expected) => {
        expect(parseCharacterText(input)).toBe(expected);
    });

    it("parses braced Unicode escapes", () => {
        expect(parseCharacterText("\\u{1F600}")).toBe("😀");
        expect(parseCharacterText("\\u{0}")).toBe("\0");
        expect(parseCharacterText("\\u{10FFFF}")).toBe("\u{10FFFF}");
        expect(parseCharacterText("\\u{1f60}")).toBe("ὠ");
    });

    it("parses fixed-width Unicode escapes", () => {
        expect(parseCharacterText("\\u0041")).toBe("A");
        expect(parseCharacterText("\\u00e9")).toBe("é");
    });

    it("parses raw single characters and emoji", () => {
        expect(parseCharacterText("a")).toBe("a");
        expect(parseCharacterText("😀")).toBe("😀");
        expect(parseCharacterText(" ")).toBe(" ");
        expect(parseCharacterText("\n")).toBe("\n");
    });

    it("round-trips representative characters", () => {
        const characters = [
            "a",
            " ",
            "\n",
            "\r",
            "\t",
            "\0",
            "\\",
            "'",
            '"',
            "\x01",
            "\u200d",
            "\u0301",
            "\u2028",
            "\u00a0",
            "é",
            "😀",
        ];

        for (const character of characters) {
            expect(
                parseCharacterText(escapeCharacterForDisplay(character)),
            ).toBe(character);
        }
    });

    it.each([
        ["", "empty"],
        ["ab", "two raw characters"],
        ["a\\n", "a character and an escape"],
        ["\\", "trailing backslash"],
        ["\\q", "unknown escape"],
        ["\\u{}", "empty escape"],
        ["\\u{41", "missing closing brace"],
        ["\\u{xyz}", "invalid hex"],
        ["\\u{110000}", "out of range"],
        ["\\uD800", "surrogate fixed-width escape"],
        ["\\u{d800}", "surrogate braced escape"],
        ["\ud800", "raw surrogate"],
    ])("rejects %j (%s)", input => {
        expect(parseCharacterText(input)).toBeUndefined();
    });
});

describe("formatByteValue", () => {
    it.each([
        [0, "00"],
        [5, "05"],
        [0x0a, "0A"],
        [0xab, "AB"],
        [0xff, "FF"],
    ])("formats %i as %s", (value, expected) => {
        expect(formatByteValue(value)).toBe(expected);
    });
});

describe("parseByteText", () => {
    it.each([
        ["5", 5],
        ["05", 5],
        ["x5", 5],
        ["0x5", 5],
        ["0xFF", 0xff],
        ["ff", 0xff],
        [" ff ", 0xff],
    ])("parses %j", (input, expected) => {
        expect(parseByteText(input)).toBe(expected);
    });

    it.each(["", "100", "-1", "0x100", "0xg", "g", "0X", "0x", "1 2"])(
        "rejects %j",
        input => {
            expect(parseByteText(input)).toBeUndefined();
        },
    );
});
