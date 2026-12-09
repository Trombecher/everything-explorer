import {
    getFirst,
    getSecond,
    type BinaryOperationBlock,
} from "../../blocks/binaryOperationAccessors";
import {
    binaryOperationIconWidthInPixels,
    binaryOperationPrefixIconWidthInPixels,
} from "../iconWidths";
import type {LayoutOptions} from "../options";
import type {ObjectWidthInPixels} from "./types";
import {rowLayoutWidth} from "./width";

export const binaryOperationRowWidth = (
    block: BinaryOperationBlock,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    const itemWidthsInPixels: number[] = [];

    const prefixIconWidthInPixels =
        binaryOperationPrefixIconWidthInPixels[block.type];
    if (prefixIconWidthInPixels !== undefined) {
        itemWidthsInPixels.push(prefixIconWidthInPixels);
    }

    itemWidthsInPixels.push(
        objectWidthInPixels(getFirst(block)),
        binaryOperationIconWidthInPixels[block.type],
        objectWidthInPixels(getSecond(block)),
    );

    return rowLayoutWidth(itemWidthsInPixels, options);
};
