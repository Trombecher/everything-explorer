/**
 * Resolves the display name of an atom for layout measurement.
 */
export type AtomName = (value: bigint) => string | undefined;

export type LayoutOptions = {
    readonly objectView: ObjectViewLayoutOptions;

    /**
     * The display name of an atom, or `undefined` if it is not known.
     */
    readonly atomName: AtomName;
};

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

export const defaultObjectViewLayoutOptions = {
    borderWidthInPixels: 1,
    paddingLeftInPixels: 4,
    paddingRightInPixels: 4,
    integerInputPaddingX: 8,
    itemGapInPixels: 4,
    setElementIndentInPixels: 16,
} as const satisfies ObjectViewLayoutOptions;
