import type {UnaryOperation} from "../operations/unaryOperation";
import {
    countBarMarginXInPixels,
    iconWidthInPixels,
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
            - layoutOptions.objectView.borderWidthInPixels * 2
            - layoutOptions.objectView.paddingLeftInPixels
            - layoutOptions.objectView.paddingRightInPixels,
    );

/**
 * The width available for the operand of an object with a leading icon.
 */
const iconOperandWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
    leadingIconWidthInPixels: number,
): number =>
    Math.max(
        0,
        innerWidthBudgetInPixels(widthBudgetInPixels, layoutOptions)
            - leadingIconWidthInPixels
            - layoutOptions.objectView.itemGapInPixels,
    );

/**
 * The width available for the operand of a unary operation.
 */
export const calculateUnaryOperationOperandWidthBudgetInPixels = (
    operationType: UnaryOperation["type"],
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
): number =>
    iconOperandWidthBudgetInPixels(
        widthBudgetInPixels,
        layoutOptions,
        unaryOperationIconWidthInPixels[operationType],
    );

export const calculateSetCountNodeOperandWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
): number =>
    Math.max(
        0,
        innerWidthBudgetInPixels(widthBudgetInPixels, layoutOptions)
            - (iconWidthInPixels.countBar + countBarMarginXInPixels * 2) * 2
            - layoutOptions.objectView.itemGapInPixels * 2,
    );
