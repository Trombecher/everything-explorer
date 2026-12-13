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
 * 1. Every object layout defaults to row mode, switches to column mode if it does
 *    not fit in the available width budget.
 * 2. All children of row mode objects must also be layed out in row mode.
 */
export namespace LayoutMode {
    export const Row = Symbol("LayoutMode.Row");
    export const Column = Symbol("LayoutMode.Column");
}

export type LayoutMode = typeof LayoutMode.Column | typeof LayoutMode.Row;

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
        // Collections and new-set / new-composite nodes have delimiters in
        // addition to their children, and a function has its parameter and
        // arrow next to its body. Column mode can reduce their width even
        // with a single child.
        (childCountOfObject(object) >= 2
            || object.type === NodeType.Function
            || object.type === NodeType.NewSet
            || object.type === NodeType.NewComposite
            || object.type === ObjectType.Composite
            || object.type === ObjectType.Set)
        && calculateRowLayoutWidthOfObject(object, layoutOptions)
            > widthBudgetInPixels
    ) {
        // The object cannot fit its row layout, and column mode can reduce
        // its width.
        return LayoutMode.Column;
    } else {
        return LayoutMode.Row;
    }
};
