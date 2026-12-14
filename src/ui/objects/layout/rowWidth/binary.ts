import {
    firstOf,
    secondOf,
    type BinaryOperation,
} from "../../operations/binaryOperation";
import {
    binaryOperationIconWidthInPixels,
    binaryOperationPrefixIconWidthInPixels,
} from "../iconWidths";
import type {LayoutOptions} from "../options";
import type {ObjectWidthInPixels} from "./types";
import {rowLayoutWidth} from "./width";

export const binaryOperationRowWidth = (
    operation: BinaryOperation,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    const itemWidthsInPixels: number[] = [];

    const prefixIconWidthInPixels =
        binaryOperationPrefixIconWidthInPixels[operation.type];
    if (prefixIconWidthInPixels !== undefined) {
        itemWidthsInPixels.push(prefixIconWidthInPixels);
    }

    itemWidthsInPixels.push(
        objectWidthInPixels(firstOf(operation)),
        binaryOperationIconWidthInPixels[operation.type],
        objectWidthInPixels(secondOf(operation)),
    );

    return rowLayoutWidth(itemWidthsInPixels, options);
};
