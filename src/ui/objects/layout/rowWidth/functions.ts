import type {FunctionNode, IfNode, LiteralNode} from "@/model/nodes";

import {
    functionParameterNameFieldWidthInPixels,
    iconWidthInPixels,
} from "../iconWidths";
import type {LayoutOptions} from "../options";
import type {ObjectWidthInPixels} from "./types";
import {rowLayoutWidth} from "./width";

/**
 * The width of an editable depth or parameter name field.
 */
const fixedFieldWidthInPixels = 192;

export const functionRowWidth = (
    node: FunctionNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [
            functionParameterNameFieldWidthInPixels
                + options.objectView.itemGapInPixels
                + iconWidthInPixels.mapsTo,
            objectWidthInPixels(node.body),
        ],
        options,
    );

export const literalRowWidth = (
    node: LiteralNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [iconWidthInPixels.quote, objectWidthInPixels(node.object)],
        options,
    );

export const ifRowWidth = (
    node: IfNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [
            objectWidthInPixels(node.condition),
            Math.max(
                iconWidthInPixels.check
                    + options.objectView.itemGapInPixels
                    + objectWidthInPixels(node.thenBranch),
                iconWidthInPixels.x
                    + options.objectView.itemGapInPixels
                    + objectWidthInPixels(node.otherwiseBranch),
            ),
        ],
        options,
    );

export const functionSelfRowWidth = (options: LayoutOptions): number =>
    rowLayoutWidth(
        [
            iconWidthInPixels.functionSelf,
            fixedFieldWidthInPixels + options.objectView.itemGapInPixels,
        ],
        options,
    );

export const parameterRowWidth = (options: LayoutOptions): number =>
    rowLayoutWidth(
        [
            iconWidthInPixels.x,
            fixedFieldWidthInPixels + options.objectView.itemGapInPixels,
        ],
        options,
    );
