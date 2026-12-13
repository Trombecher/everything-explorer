import type {UnaryOperationBlock} from "../blocks/unaryOperationAccessors";
import {
    blockIconWidthInPixels,
    countBarMarginXInPixels,
    unaryOperationIconWidthInPixels,
} from "./iconWidths";
import type {LayoutOptions} from "./options";

/**
 * The width available inside an object, excluding its own chrome.
 */
const innerWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
): number =>
    Math.max(
        0,
        widthBudgetInPixels
            - layoutOptions.block.blockBorderWidthInPixels * 2
            - layoutOptions.block.blockPaddingLeftInPixels
            - layoutOptions.block.blockPaddingRightInPixels,
    );

/**
 * The width available for the operand of an object with a leading icon.
 */
const iconOperandWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
    iconWidthInPixels: number,
): number =>
    Math.max(
        0,
        innerWidthBudgetInPixels(widthBudgetInPixels, layoutOptions)
            - iconWidthInPixels
            - layoutOptions.block.itemGapInPixels,
    );

/**
 * The width available for the operand of a unary operation block.
 */
export const calculateUnaryOperationOperandWidthBudgetInPixels = (
    blockType: UnaryOperationBlock["type"],
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
): number =>
    iconOperandWidthBudgetInPixels(
        widthBudgetInPixels,
        layoutOptions,
        unaryOperationIconWidthInPixels[blockType],
    );

export const calculateSetCountNodeOperandWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
): number =>
    Math.max(
        0,
        innerWidthBudgetInPixels(widthBudgetInPixels, layoutOptions)
            - (blockIconWidthInPixels.countBar + countBarMarginXInPixels * 2)
                * 2
            - layoutOptions.block.itemGapInPixels * 2,
    );
