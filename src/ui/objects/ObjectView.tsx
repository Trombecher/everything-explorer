import {createContext, createMemo, useContext} from "solid-js";

import {useClipboardState} from "@/context";
import type {EverythingObject} from "@/model";
import type {DeepReadonly} from "@/util";

import {useLayoutOptions} from "./atoms/atomNames";
import {canonicalizeForDisplay, objectToBlock} from "./blocks";
import {handleClipboardKeyDown} from "./editing/clipboardShortcuts";
import {handleKeyDown} from "./editing/keyboardShortcuts";
import {objectPathKey} from "./focus";
import {calculateLayoutModeOfBlock, LayoutMode} from "./layout";
import {
    blockInColumnModeIsItemsCenter,
    objectViewBackgroundClass,
    objectViewBorderClass,
} from "./objectViewAppearance";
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
     * Overrides which sibling the left arrow selects. This is needed for blocks
     * whose children are laid out both vertically and horizontally.
     */
    readonly leftArrowSiblingIndex?: number;

    /**
     * Whether to apply margin-left for indentation.
     */
    readonly indentLeft: boolean;
}) => {
    const objectSelection = useObjectSelection();
    const layoutOptions = useLayoutOptions();
    const [clipboard, setClipboard] = useClipboardState();

    const preview = useContext(ObjectViewPreviewContext);

    /**
     * The object in its canonical display representation. Keyboard actions use
     * this object as well so that they operate on what the user sees instead of
     * on a raw representation that happens to be displayed as a
     * specialization.
     */
    const object = createMemo(() => canonicalizeForDisplay(props.object));

    const block = () => objectToBlock(object());
    const blockOptions = () => layoutOptions.block;

    const widthBudget = createMemo(() => props.widthBudgetInPixels);

    const layoutMode = () =>
        calculateLayoutModeOfBlock(block(), widthBudget(), layoutOptions);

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
                        object: object(),
                        setObject: props.setObject,
                        clipboard: clipboard(),
                        setClipboard,
                    })
                )
                    return;

                handleKeyDown({
                    event,
                    object: object(),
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
                "margin-left": `${props.indentLeft ? blockOptions().setElementIndentInPixels : 0}px`,
                "border-width": `${blockOptions().blockBorderWidthInPixels}px`,
                gap: `${blockOptions().itemGapInPixels}px`,
                padding: `4px ${blockOptions().blockPaddingRightInPixels}px 4px ${blockOptions().blockPaddingLeftInPixels}px`,
            }}
            class={[
                "flex rounded-xl border-solid text-fg outline-none",
                objectViewBorderClass(block().type),
                preview ? "select-text" : "select-none",
                objectViewBackgroundClass(block().type),
                layoutMode() === LayoutMode.Column
                    ? [
                          "flex-col",
                          blockInColumnModeIsItemsCenter(block().type)
                              ? "items-center"
                              : "items-start",
                      ]
                    : "items-center",
            ]}
        >
            <ObjectViewContent
                block={block()}
                path={props.path}
                setObject={props.setObject}
                widthBudgetInPixels={widthBudget()}
                layoutMode={layoutMode()}
            />
        </div>
    );
};

export default ObjectView;
