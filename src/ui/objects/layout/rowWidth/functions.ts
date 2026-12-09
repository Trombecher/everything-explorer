import type {FunctionNode, IfNode, LiteralNode} from "@/model/nodes";

import {
    blockIconWidthInPixels,
    functionParameterNameFieldWidthInPixels,
} from "../iconWidths";
import type {LayoutOptions} from "../options";
import type {ObjectWidthInPixels} from "./types";
import {rowLayoutWidth} from "./width";

/**
 * The width of an editable depth or parameter name field.
 */
const fixedFieldWidthInPixels = 192;

export const functionRowWidth = (
    block: FunctionNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [
            functionParameterNameFieldWidthInPixels
                + options.block.itemGapInPixels
                + blockIconWidthInPixels.mapsTo,
            objectWidthInPixels(block.body),
        ],
        options,
    );

export const literalRowWidth = (
    block: LiteralNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [blockIconWidthInPixels.quote, objectWidthInPixels(block.object)],
        options,
    );

export const ifRowWidth = (
    block: IfNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [
            objectWidthInPixels(block.condition),
            Math.max(
                blockIconWidthInPixels.check
                    + options.block.itemGapInPixels
                    + objectWidthInPixels(block.thenBranch),
                blockIconWidthInPixels.x
                    + options.block.itemGapInPixels
                    + objectWidthInPixels(block.otherwiseBranch),
            ),
        ],
        options,
    );

export const functionSelfRowWidth = (options: LayoutOptions): number =>
    rowLayoutWidth(
        [
            blockIconWidthInPixels.functionSelf,
            fixedFieldWidthInPixels + options.block.itemGapInPixels,
        ],
        options,
    );

export const parameterRowWidth = (options: LayoutOptions): number =>
    rowLayoutWidth(
        [
            blockIconWidthInPixels.x,
            fixedFieldWidthInPixels + options.block.itemGapInPixels,
        ],
        options,
    );
