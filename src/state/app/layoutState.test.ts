import {describe, expect, it} from "vitest";

import {InvalidPanelWidth, PanelLayout} from "./layoutState";

const defaultLayout = (): PanelLayout => {
    const layout = PanelLayout.create(600, 340, false);
    if (layout === InvalidPanelWidth) throw new Error("invalid test layout");

    return layout;
};

describe("PanelLayout.create", () => {
    it("accepts finite positive widths and a sidebar flag", () => {
        expect(PanelLayout.create(1, 1, true)).not.toBe(InvalidPanelWidth);
        expect(PanelLayout.create(600.5, 340.25, false)).not.toBe(
            InvalidPanelWidth,
        );
        expect(PanelLayout.create(600, 340, false, 320.5)).not.toBe(
            InvalidPanelWidth,
        );
    });

    it.each([
        [0, 340],
        [-1, 340],
        [Number.NaN, 340],
        [Number.POSITIVE_INFINITY, 340],
        [600, 0],
        [600, -1],
        [600, Number.NaN],
        [600, Number.NEGATIVE_INFINITY],
    ])("rejects invalid widths (%d, %d)", (properties, clipboard) => {
        expect(PanelLayout.create(properties, clipboard, false)).toBe(
            InvalidPanelWidth,
        );
    });

    it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
        "rejects an invalid calendar day panel width (%d)",
        calendarDayPanelWidth => {
            expect(
                PanelLayout.create(600, 340, false, calendarDayPanelWidth),
            ).toBe(InvalidPanelWidth);
        },
    );
});

describe("PanelLayout.default", () => {
    it("returns the documented defaults", () => {
        const layout = PanelLayout.default();

        expect(layout.propertiesPanelWidth).toBe(600);
        expect(layout.clipboardPanelWidth).toBe(340);
        expect(layout.calendarDayPanelWidth).toBe(320);
        expect(layout.sidebarCollapsed).toBe(false);
    });
});

describe("PanelLayout transitions", () => {
    it("changes one width and preserves the other fields", () => {
        const layout = defaultLayout();

        expect(layout.withPropertiesPanelWidth(700)).toEqual(
            PanelLayout.create(700, 340, false),
        );
        expect(layout.withClipboardPanelWidth(400)).toEqual(
            PanelLayout.create(600, 400, false),
        );
        expect(layout.withCalendarDayPanelWidth(300)).toEqual(
            PanelLayout.create(600, 340, false, 300),
        );
    });

    it("rejects invalid widths", () => {
        const layout = defaultLayout();

        expect(layout.withPropertiesPanelWidth(0)).toBe(InvalidPanelWidth);
        expect(layout.withPropertiesPanelWidth(Number.NaN)).toBe(
            InvalidPanelWidth,
        );
        expect(layout.withClipboardPanelWidth(-1)).toBe(InvalidPanelWidth);
        expect(layout.withClipboardPanelWidth(Number.POSITIVE_INFINITY)).toBe(
            InvalidPanelWidth,
        );
        expect(layout.withCalendarDayPanelWidth(0)).toBe(InvalidPanelWidth);
        expect(layout.withCalendarDayPanelWidth(Number.POSITIVE_INFINITY)).toBe(
            InvalidPanelWidth,
        );
    });

    it("is a no-op for equal widths and sidebar state", () => {
        const layout = defaultLayout();

        expect(layout.withPropertiesPanelWidth(600)).toBe(layout);
        expect(layout.withClipboardPanelWidth(340)).toBe(layout);
        expect(layout.withCalendarDayPanelWidth(320)).toBe(layout);
        expect(layout.withSidebarCollapsed(false)).toBe(layout);
    });

    it("changes the sidebar state and preserves the widths", () => {
        const layout = defaultLayout();

        expect(layout.withSidebarCollapsed(true)).toEqual(
            PanelLayout.create(600, 340, true),
        );
    });
});
