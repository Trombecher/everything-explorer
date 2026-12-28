import {createPanelResize} from "@/ui/reuse/createPanelResize";

export const MIN_DAY_PANEL_WIDTH = 240;

/**
 * The calendar month grid is never squeezed below this width when resizing the
 * day panel.
 */
export const MIN_CALENDAR_GRID_WIDTH = 360;

export const createDayPanelResize = () => {
    const {setContainer, maximumPanelWidth, clampPanelWidth} =
        createPanelResize({
            minPanelWidth: MIN_DAY_PANEL_WIDTH,
            minContentWidth: MIN_CALENDAR_GRID_WIDTH,
            readWidth: layout => layout.calendarDayPanelWidth,
            withWidth: (layout, width) =>
                layout.withCalendarDayPanelWidth(width),
        });

    return {
        setContainer,
        maximumDayPanelWidth: maximumPanelWidth,
        clampDayPanelWidth: clampPanelWidth,
    };
};
