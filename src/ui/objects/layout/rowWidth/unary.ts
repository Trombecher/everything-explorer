import {
    operandOf,
    type UnaryOperationBlock,
} from "../../blocks/unaryOperationAccessors";
import {unaryOperationIconWidthInPixels} from "../iconWidths";
import type {LayoutOptions} from "../options";
import type {ObjectWidthInPixels} from "./types";
import {rowLayoutWidth} from "./width";

export const unaryOperationRowWidth = (
    block: UnaryOperationBlock,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [
            unaryOperationIconWidthInPixels[block.type],
            objectWidthInPixels(operandOf(block)),
        ],
        options,
    );
