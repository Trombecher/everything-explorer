import type {LayoutOptions} from "../options";

/**
 * The width of a row of items, including the object view's chrome and the gaps
 * between the items.
 */
export const rowLayoutWidth = (
    itemWidthsInPixels: readonly number[],
    options: LayoutOptions,
): number =>
    options.objectView.borderWidthInPixels
    + options.objectView.paddingLeftInPixels
    + itemWidthsInPixels.reduce((sum, widthInPixels) => sum + widthInPixels, 0)
    + options.objectView.itemGapInPixels
        * Math.max(0, itemWidthsInPixels.length - 1)
    + options.objectView.paddingRightInPixels
    + options.objectView.borderWidthInPixels;
