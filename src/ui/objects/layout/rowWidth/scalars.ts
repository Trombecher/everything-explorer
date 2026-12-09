import {
    type CharacterObject,
    type IntegerObject,
    type TextObject,
} from "@/model";
import type {Atom} from "@/model/atoms";

import {escapeCharacterForDisplay} from "../../scalarFormatting";
import {blockIconWidthInPixels} from "../iconWidths";
import type {LayoutOptions} from "../options";
import {measureStaticText, measureText} from "../textMeasurement";
import {atomNameOf} from "./atomNameRecorder";
import {rowLayoutWidth} from "./width";

export const atomRowWidth = (block: Atom, options: LayoutOptions): number => {
    const name = atomNameOf(options, block.value);

    return rowLayoutWidth(
        [blockIconWidthInPixels.atom, measureText(name ?? String(block.value))],
        options,
    );
};

export const integerRowWidth = (
    block: IntegerObject,
    options: LayoutOptions,
): number =>
    rowLayoutWidth(
        [
            blockIconWidthInPixels.blackboardZ,
            measureText(String(block.value))
                + options.block.integerInputPaddingX,
        ],
        options,
    );

export const textRowWidth = (
    block: TextObject,
    options: LayoutOptions,
): number =>
    rowLayoutWidth(
        [
            measureStaticText('"')
                + measureText(block.text)
                + measureStaticText('"'),
        ],
        options,
    );

export const characterRowWidth = (
    block: CharacterObject,
    options: LayoutOptions,
): number =>
    rowLayoutWidth(
        [
            measureStaticText("'")
                + measureText(escapeCharacterForDisplay(block.value))
                + measureStaticText("'"),
        ],
        options,
    );

export const byteRowWidth = (options: LayoutOptions): number =>
    rowLayoutWidth(
        [
            measureStaticText("x"),
            measureText("FF") + options.block.integerInputPaddingX,
        ],
        options,
    );
