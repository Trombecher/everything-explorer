import {operandOf, type UnaryOperation} from "../../operations/unaryOperation";
import {unaryOperationIconWidthInPixels} from "../iconWidths";
import type {LayoutOptions} from "../options";
import type {ObjectWidthInPixels} from "./types";
import {rowLayoutWidth} from "./width";

export const unaryOperationRowWidth = (
    operation: UnaryOperation,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [
            unaryOperationIconWidthInPixels[operation.type],
            objectWidthInPixels(operandOf(operation)),
        ],
        options,
    );
