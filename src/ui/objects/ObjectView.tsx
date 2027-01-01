import {createContext, createMemo, useContext} from "solid-js";

import {useClipboardState} from "@/context";
import type {EverythingObject} from "@/model";
import type {DeepReadonly} from "@/util";

import {handleClipboardKeyDown} from "./editing/clipboardShortcuts";
import {handleKeyDown} from "./editing/keyboardShortcuts";
import {
    calculateLayoutModeOfObject,
    defaultLayoutOptions as layoutOptions,
    LayoutMode,
    objectStacksItemsInColumnMode,
} from "./layout";
import {
    objectInColumnModeIsItemsCenter,
    objectViewBackgroundClass,
    objectViewBorderClass,
} from "./objectViewAppearance";
import {objectPathKey} from "./selection";
import type {ObjectSelectionPath} from "./selection";
import {useObjectSelection} from "./selection";
import ObjectViewContent from "./views/ObjectViewContent";

/**
 * Whether the object view is rendered as a read-only preview.
 *
 * Previews allow native text selection. They are still focusable for keyboard
 * navigation and clipboard shortcuts, but cannot edit because they receive no
 * object setter. The context is inherited by nested object views.
 */
export const ObjectViewPreviewContext = createContext<boolean>(false);

export const ObjectView = (props: {
    readonly object: EverythingObject;
    readonly setObject:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
    readonly path: DeepReadonly<ObjectSelectionPath>;

    /**
     * How many siblings this object view has **INCLUDING ITSELF**.
     */
    readonly siblingCount: number;

    /**
     * Available width for this view's border box in px.
     */
    readonly widthBudgetInPixels: number;

    /**
     * Tries to replace the parent with this object. Selection is handled by
     * this function.
     *
     * The object view calling this function is selected.
     */
    readonly replaceParentWithThis: (() => void) | undefined;

    /**
     * The layout mode of the parent object.
     */
    readonly parentObjectLayoutMode: LayoutMode;

    /**
     * Overrides which sibling the left arrow selects. This is needed for
     * objects whose children are laid out both vertically and horizontally.
     */
    readonly leftArrowSiblingIndex?: number;

    /**
     * Whether to apply margin-left for indentation.
     */
    readonly indentLeft: boolean;
}) => {
    const objectSelection = useObjectSelection();
    const [clipboard, setClipboard] = useClipboardState();

    const preview = useContext(ObjectViewPreviewContext);

    const viewOptions = () => layoutOptions.objectView;

    // Child layouts can read their parent's width more than once. Cache it
    // at each level so those reads don't multiply down a nested expression.
    const widthBudget = createMemo(() => props.widthBudgetInPixels);

    const layoutMode = createMemo(() =>
        calculateLayoutModeOfObject(props.object, widthBudget(), layoutOptions),
    );

    return (
        <div
            onKeyDown={event => {
                // Enter/Escape finish editing a value input. The input's own
                // handler commits and may blur it; return focus to this object
                // view so the selection and keyboard navigation stay active.
                if (
                    (event.key === "Enter" || event.key === "Escape")
                    && !event.isComposing
                    && event.target instanceof HTMLInputElement
                    && event.target.closest("[data-object-view]")
                        === event.currentTarget
                ) {
                    event.currentTarget.focus();
                    return;
                }

                if (
                    handleClipboardKeyDown({
                        event,
                        object: props.object,
                        setObject: props.setObject,
                        clipboard: clipboard(),
                        setClipboard,
                    })
                )
                    return;

                handleKeyDown({
                    event,
                    object: props.object,
                    siblingCount: props.siblingCount,
                    objectSelection: objectSelection,
                    replaceParentWithThis: props.replaceParentWithThis,
                    setObject: props.setObject,
                    parentObjectLayoutMode: props.parentObjectLayoutMode,
                    leftArrowSiblingIndex: props.leftArrowSiblingIndex,
                });
            }}
            onFocusIn={event => {
                // `focusin` bubbles, so only the innermost object view of the
                // focused element updates the cursor.
                if (
                    event.target.closest("[data-object-view]")
                    === event.currentTarget
                ) {
                    objectSelection.setPath(props.path);
                }
            }}
            data-object-view=""
            data-object-path={objectPathKey(props.path)}
            tabindex={objectSelection.selection().isCursor(props.path) ? 0 : -1}
            style={{
                "margin-left": `${props.indentLeft ? viewOptions().setElementIndentInPixels : 0}px`,
                "border-width": `${viewOptions().borderWidthInPixels}px`,
                gap: `${viewOptions().itemGapInPixels}px`,
                padding: `4px ${viewOptions().paddingRightInPixels}px 4px ${viewOptions().paddingLeftInPixels}px`,
            }}
            class={[
                "flex rounded-xl border-solid text-fg outline-none",
                objectViewBorderClass(props.object.type),
                preview ? "select-text" : "select-none",
                objectViewBackgroundClass(props.object.type),
                layoutMode() === LayoutMode.Column
                && objectStacksItemsInColumnMode(props.object)
                    ? [
                          "flex-col",
                          objectInColumnModeIsItemsCenter(props.object.type)
                              ? "items-center"
                              : "items-start",
                      ]
                    : "items-center",
            ]}
        >
            <ObjectViewContent
                object={props.object}
                path={props.path}
                setObject={props.setObject}
                widthBudgetInPixels={
                    layoutMode() === LayoutMode.Row ? Infinity : widthBudget()
                }
                layoutMode={layoutMode()}
            />
        </div>
    );
};

export default ObjectView;
