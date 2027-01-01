import {
    type CharacterObject,
    formatRational,
    type FractionObject,
    type IntegerObject,
    type TextObject,
} from "@/model";

import {escapeCharacterForDisplay} from "../../scalarFormatting";
import {iconWidthInPixels} from "../iconWidths";
import {atomInputWidthInPixels, type LayoutOptions} from "../options";
import {measureStaticText, measureText} from "../textMeasurement";
import {rowLayoutWidth} from "./width";

export const atomRowWidth = (options: LayoutOptions): number =>
    rowLayoutWidth([iconWidthInPixels.atom, atomInputWidthInPixels], options);

export const integerRowWidth = (
    integer: IntegerObject,
    options: LayoutOptions,
): number =>
    rowLayoutWidth(
        [
            iconWidthInPixels.blackboardZ,
            measureText(String(integer.value))
                + options.objectView.integerInputPaddingX,
        ],
        options,
    );

export const fractionRowWidth = (
    fraction: FractionObject,
    options: LayoutOptions,
): number =>
    rowLayoutWidth(
        [
            iconWidthInPixels.divide,
            measureText(
                formatRational({
                    numerator: fraction.numerator,
                    denominator: fraction.denominator,
                }),
            ) + options.objectView.integerInputPaddingX,
        ],
        options,
    );

export const textRowWidth = (
    text: TextObject,
    options: LayoutOptions,
): number =>
    rowLayoutWidth(
        [
            measureStaticText('"')
                + measureText(text.text)
                + measureStaticText('"'),
        ],
        options,
    );

export const characterRowWidth = (
    character: CharacterObject,
    options: LayoutOptions,
): number =>
    rowLayoutWidth(
        [
            measureStaticText("'")
                + measureText(escapeCharacterForDisplay(character.value))
                + measureStaticText("'"),
        ],
        options,
    );

export const byteRowWidth = (options: LayoutOptions): number =>
    rowLayoutWidth(
        [
            measureStaticText("x"),
            measureText("FF") + options.objectView.integerInputPaddingX,
        ],
        options,
    );
