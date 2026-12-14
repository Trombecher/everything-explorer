export type LayoutOptions = {readonly objectView: ObjectViewLayoutOptions};

/**
 * The chrome of a rendered object view.
 */
export type ObjectViewLayoutOptions = {
    readonly itemGapInPixels: number;
    readonly borderWidthInPixels: number;
    readonly paddingLeftInPixels: number;
    readonly paddingRightInPixels: number;
    readonly setElementIndentInPixels: number;
    readonly integerInputPaddingX: number;
};

export const defaultLayoutOptions: LayoutOptions = {
    objectView: {
        borderWidthInPixels: 1,
        paddingLeftInPixels: 4,
        paddingRightInPixels: 4,
        integerInputPaddingX: 8,
        itemGapInPixels: 4,
        setElementIndentInPixels: 16,
    },
};

export const atomInputWidthInPixels = 128;
