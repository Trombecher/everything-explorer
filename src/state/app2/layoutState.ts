import type {Accessor} from "solid-js";
import {createStore} from "solid-js";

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
    ): PanelLayout | undefined {
        if (
            !isValidPanelWidth(propertiesPanelWidth)
            || !isValidPanelWidth(clipboardPanelWidth)
        ) {
            return undefined;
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

    public withPropertiesPanelWidth(width: number): PanelLayout | undefined {
        if (!isValidPanelWidth(width)) return undefined;
        if (width === this.propertiesPanelWidth) return this;

        return new PanelLayout(width, this.clipboardPanelWidth);
    }

    public withClipboardPanelWidth(width: number): PanelLayout | undefined {
        if (!isValidPanelWidth(width)) return undefined;
        if (width === this.clipboardPanelWidth) return this;

        return new PanelLayout(this.propertiesPanelWidth, width);
    }
}

export type LayoutState = {
    readonly state: PanelLayout;

    readonly propertiesPanelWidth: Accessor<number>;
    readonly clipboardPanelWidth: Accessor<number>;

    /**
     * Sets the properties panel width. An updater receives the current width,
     * matching the `Setter<number>` shape of the old app state.
     */
    setPropertiesPanelWidth(width: NumericUpdater): void;

    /**
     * Sets the clipboard panel width. See
     * {@link LayoutState.setPropertiesPanelWidth}.
     */
    setClipboardPanelWidth(width: NumericUpdater): void;
};

export const createLayoutState = (
    initial: PanelLayout = PanelLayout.default(),
): LayoutState => {
    const [state, setState] = createStore(initial);

    const update = (current: number, updater: NumericUpdater): number =>
        typeof updater === "function" ? updater(current) : updater;

    return {
        state,

        propertiesPanelWidth: () => state.propertiesPanelWidth,
        clipboardPanelWidth: () => state.clipboardPanelWidth,

        setPropertiesPanelWidth(width) {
            setState(
                current =>
                    current.withPropertiesPanelWidth(
                        update(current.propertiesPanelWidth, width),
                    ) ?? current,
            );
        },

        setClipboardPanelWidth(width) {
            setState(
                current =>
                    current.withClipboardPanelWidth(
                        update(current.clipboardPanelWidth, width),
                    ) ?? current,
            );
        },
    };
};
