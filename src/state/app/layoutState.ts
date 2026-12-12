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
 * The runtime widths of the resizable side panels and the sidebar state.
 *
 * Invariant: all widths are finite and positive. The minimum and maximum that
 * depend on the measured container width stay in the resize helpers: the state
 * module cannot know the container size, and clamping here would make the value
 * depend on a hidden second input.
 */
export class PanelLayout {
    public static create(
        propertiesPanelWidth: number,
        clipboardPanelWidth: number,
        sidebarCollapsed: boolean,
        calendarDayPanelWidth = 320,
    ): PanelLayout | typeof InvalidPanelWidth {
        if (
            !isValidPanelWidth(propertiesPanelWidth)
            || !isValidPanelWidth(clipboardPanelWidth)
            || !isValidPanelWidth(calendarDayPanelWidth)
        ) {
            return InvalidPanelWidth;
        }

        return new PanelLayout(
            propertiesPanelWidth,
            clipboardPanelWidth,
            calendarDayPanelWidth,
            sidebarCollapsed,
        );
    }

    public static default(): PanelLayout {
        return new PanelLayout(600, 340, 320, false);
    }

    private constructor(
        public readonly propertiesPanelWidth: number,
        public readonly clipboardPanelWidth: number,
        public readonly calendarDayPanelWidth: number,
        public readonly sidebarCollapsed: boolean,
    ) {}

    public withPropertiesPanelWidth(
        width: number,
    ): PanelLayout | typeof InvalidPanelWidth {
        if (!isValidPanelWidth(width)) return InvalidPanelWidth;
        if (width === this.propertiesPanelWidth) return this;

        return new PanelLayout(
            width,
            this.clipboardPanelWidth,
            this.calendarDayPanelWidth,
            this.sidebarCollapsed,
        );
    }

    public withClipboardPanelWidth(
        width: number,
    ): PanelLayout | typeof InvalidPanelWidth {
        if (!isValidPanelWidth(width)) return InvalidPanelWidth;
        if (width === this.clipboardPanelWidth) return this;

        return new PanelLayout(
            this.propertiesPanelWidth,
            width,
            this.calendarDayPanelWidth,
            this.sidebarCollapsed,
        );
    }

    public withCalendarDayPanelWidth(
        width: number,
    ): PanelLayout | typeof InvalidPanelWidth {
        if (!isValidPanelWidth(width)) return InvalidPanelWidth;
        if (width === this.calendarDayPanelWidth) return this;

        return new PanelLayout(
            this.propertiesPanelWidth,
            this.clipboardPanelWidth,
            width,
            this.sidebarCollapsed,
        );
    }

    public withSidebarCollapsed(collapsed: boolean): PanelLayout {
        if (collapsed === this.sidebarCollapsed) return this;

        return new PanelLayout(
            this.propertiesPanelWidth,
            this.clipboardPanelWidth,
            this.calendarDayPanelWidth,
            collapsed,
        );
    }
}

export const LayoutStateContext =
    createContext<StoreStateHandle<PanelLayout>>();

export const useLayoutState = () => useContext(LayoutStateContext);
