import type {EverythingObject} from "@/model";

import type {LayoutOptions} from "../options";
import {rowWidthOfObjectWithoutCache} from "./object";

/**
 * (Very important) cache of object widths in row mode.
 *
 * The keys are the actual object identities, including typed nodes, so
 * unchanged subtrees keep hitting the cache while they are edited.
 */
const rowLayoutWidthCache = new WeakMap<
    LayoutOptions,
    WeakMap<EverythingObject, number>
>();

export const calculateRowLayoutWidthOfObject = (
    object: EverythingObject,
    layoutOptions: LayoutOptions,
): number => {
    let layoutWidthsCache = rowLayoutWidthCache.get(layoutOptions);

    if (layoutWidthsCache === undefined) {
        layoutWidthsCache = new WeakMap();
        rowLayoutWidthCache.set(layoutOptions, layoutWidthsCache);
    }

    const cachedWidth = layoutWidthsCache.get(object);
    if (cachedWidth !== undefined) return cachedWidth;

    const width = rowWidthOfObjectWithoutCache(object, layoutOptions, child =>
        calculateRowLayoutWidthOfObject(child, layoutOptions),
    );

    layoutWidthsCache.set(object, width);

    return width;
};
