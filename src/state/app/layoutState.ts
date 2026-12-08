import {createContext, useContext} from "solid-js";

import type {StoreStateHandle} from "./stateHandle";

/**
 * A panel width is not finite and positive.
 */
export const InvalidPanelWidth = Symbol();

export type NumericUpdater = number | ((current: number) => number);

const isValidPanelWidth = (width: number): boolean =>
    Number.isFinite(width) && width > 0;

/**
 * The runtime widths of the resizable side panels.
 *
 * Invariant: both widths are finite and positive. The minimum and maximum that
 * depend on the measured container width stay in the resize helpers: the state
 * module cannot know the container size, and clamping here would make the value
 * depend on a hidden second input.
 */
export class PanelLayout {
    public static create(
        propertiesPanelWidth: number,
        clipboardPanelWidth: number,
    ): PanelLayout | typeof InvalidPanelWidth {
        if (
            !isValidPanelWidth(propertiesPanelWidth)
            || !isValidPanelWidth(clipboardPanelWidth)
        ) {
            return InvalidPanelWidth;
        }

        return new PanelLayout(propertiesPanelWidth, clipboardPanelWidth);
    }

    public static default(): PanelLayout {
        return new PanelLayout(600, 340);
    }

    private constructor(
        public readonly propertiesPanelWidth: number,
        public readonly clipboardPanelWidth: number,
    ) {}

    public withPropertiesPanelWidth(
        width: number,
    ): PanelLayout | typeof InvalidPanelWidth {
        if (!isValidPanelWidth(width)) return InvalidPanelWidth;
        if (width === this.propertiesPanelWidth) return this;

        return new PanelLayout(width, this.clipboardPanelWidth);
    }

    public withClipboardPanelWidth(
        width: number,
    ): PanelLayout | typeof InvalidPanelWidth {
        if (!isValidPanelWidth(width)) return InvalidPanelWidth;
        if (width === this.clipboardPanelWidth) return this;

        return new PanelLayout(this.propertiesPanelWidth, width);
    }
}

export const LayoutStateContext =
    createContext<StoreStateHandle<PanelLayout>>();

export const useLayoutState = () => useContext(LayoutStateContext);
