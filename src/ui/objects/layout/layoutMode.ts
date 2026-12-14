import {ObjectType, type EverythingObject} from "@/model";
import {NodeType} from "@/model/nodes";

import {childCountOfObject} from "./childCount";
import type {LayoutOptions} from "./options";
import {calculateRowLayoutWidthOfObject} from "./rowWidth";

/**
 * The layout mode of an object.
 *
 * # Layout Rules Of Objects
 *
 * 1. Row mode keeps every descendant in row mode.
 * 2. If a node with children exceeds its row width budget, column mode lets its
 *    children choose their own mode within the space available to each.
 * 3. Unary operations, literals, and set counts keep their horizontal chrome in
 *    both modes.
 */
export namespace LayoutMode {
    export const Row = Symbol("LayoutMode.Row");
    export const Column = Symbol("LayoutMode.Column");
}

export type LayoutMode = typeof LayoutMode.Column | typeof LayoutMode.Row;

/**
 * Whether the object's own items stack vertically in column mode.
 */
export const objectStacksItemsInColumnMode = (
    object: EverythingObject,
): boolean =>
    childCountOfObject(object) >= 2
    || object.type === NodeType.Function
    || object.type === NodeType.NewSet
    || object.type === NodeType.NewComposite
    || object.type === ObjectType.Composite
    || object.type === ObjectType.Set;

/**
 * Calculates the layout mode for the given object, width budget and layout
 * options.
 */
export const calculateLayoutModeOfObject = (
    object: EverythingObject,
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
): LayoutMode => {
    if (widthBudgetInPixels === Infinity) {
        // There is infinite space for this object,
        // so we can just choose row layout.
        return LayoutMode.Row;
    }

    if (
        // A horizontal wrapper can gain space by letting its child use column
        // mode. Empty collections can still stack their delimiters.
        (childCountOfObject(object) > 0
            || objectStacksItemsInColumnMode(object))
        && calculateRowLayoutWidthOfObject(object, layoutOptions)
            > widthBudgetInPixels
    ) {
        return LayoutMode.Column;
    } else {
        return LayoutMode.Row;
    }
};
