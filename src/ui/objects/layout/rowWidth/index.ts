import type {EverythingObject} from "@/model";

import type {LayoutOptions} from "../options";
import {
    computeWithRecordedAtomNames,
    namesAreCurrent,
} from "./atomNameRecorder";
import {rowWidthOfObjectWithoutCache} from "./object";

type RowLayoutWidthCacheEntry = {
    readonly width: number;

    /**
     * The atom names this width depends on, including the names of nested
     * objects that were served from the cache.
     */
    readonly names: ReadonlyMap<bigint, string | undefined>;
};

/**
 * (Very important) cache of object widths in row mode.
 *
 * The keys are the actual object identities, including typed nodes, so
 * unchanged subtrees keep hitting the cache while they are edited.
 */
const rowLayoutWidthCache = new WeakMap<
    LayoutOptions,
    WeakMap<EverythingObject, RowLayoutWidthCacheEntry>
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

    const cachedEntry = layoutWidthsCache.get(object);

    if (
        cachedEntry !== undefined
        && namesAreCurrent(cachedEntry.names, layoutOptions)
    ) {
        return cachedEntry.width;
    }

    const objectWidthInPixels = (child: EverythingObject) =>
        calculateRowLayoutWidthOfObject(child, layoutOptions);

    const {width, names} = computeWithRecordedAtomNames(() =>
        rowWidthOfObjectWithoutCache(
            object,
            layoutOptions,
            objectWidthInPixels,
        ),
    );

    layoutWidthsCache.set(object, {width, names});

    return width;
};
