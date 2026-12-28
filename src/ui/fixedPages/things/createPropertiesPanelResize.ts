import {createPanelResize} from "@/ui/reuse/createPanelResize";

export const MIN_PROPERTIES_PANEL_WIDTH = 240;

/**
 * The atom list is never squeezed below this width when resizing the properties
 * panel.
 */
export const MIN_ATOM_LIST_WIDTH = 280;

export const createPropertiesPanelResize = () => {
    const {setContainer, maximumPanelWidth, clampPanelWidth} =
        createPanelResize({
            minPanelWidth: MIN_PROPERTIES_PANEL_WIDTH,
            minContentWidth: MIN_ATOM_LIST_WIDTH,
            readWidth: layout => layout.propertiesPanelWidth,
            withWidth: (layout, width) =>
                layout.withPropertiesPanelWidth(width),
        });

    return {
        setContainer,
        maximumPropertiesPanelWidth: maximumPanelWidth,
        clampPropertiesPanelWidth: clampPanelWidth,
    };
};
