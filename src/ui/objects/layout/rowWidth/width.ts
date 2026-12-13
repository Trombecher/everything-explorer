import type {LayoutOptions} from "../options";

/**
 * The width of a row of items, including the object's chrome and the gaps
 * between the items.
 */
export const rowLayoutWidth = (
    itemWidthsInPixels: readonly number[],
    options: LayoutOptions,
): number =>
    options.block.blockBorderWidthInPixels
    + options.block.blockPaddingLeftInPixels
    + itemWidthsInPixels.reduce((sum, widthInPixels) => sum + widthInPixels, 0)
    + options.block.itemGapInPixels * Math.max(0, itemWidthsInPixels.length - 1)
    + options.block.blockPaddingRightInPixels
    + options.block.blockBorderWidthInPixels;
