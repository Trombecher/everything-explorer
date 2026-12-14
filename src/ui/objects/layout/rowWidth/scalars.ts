import {
    type CharacterObject,
    type IntegerObject,
    type TextObject,
} from "@/model";
import type {Atom} from "@/model/atoms";

import {escapeCharacterForDisplay} from "../../scalarFormatting";
import {iconWidthInPixels} from "../iconWidths";
import type {LayoutOptions} from "../options";
import {measureStaticText, measureText} from "../textMeasurement";
import {atomNameOf} from "./atomNameRecorder";
import {rowLayoutWidth} from "./width";

export const atomRowWidth = (atom: Atom, options: LayoutOptions): number => {
    const name = atomNameOf(options, atom.value);

    return rowLayoutWidth(
        [iconWidthInPixels.atom, measureText(name ?? String(atom.value))],
        options,
    );
};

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
