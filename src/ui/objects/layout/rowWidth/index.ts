import type {EverythingObject} from "@/model";

import {objectToBlock, type Block} from "../../blocks";
import type {LayoutOptions} from "../options";
import {
    computeWithRecordedAtomNames,
    namesAreCurrent,
} from "./atomNameRecorder";
import {rowWidthOfBlockWithoutCache} from "./block";

type RowLayoutWidthCacheEntry = {
    readonly width: number;

    /**
     * The atom names this width depends on, including the names of nested
     * blocks that were served from the cache.
     */
    readonly names: ReadonlyMap<bigint, string | undefined>;
};

/**
 * (Very important) cache of block widths in row mode.
 */
const rowLayoutWidthCache = new WeakMap<
    LayoutOptions,
    WeakMap<Block, RowLayoutWidthCacheEntry>
>();

export const calculateRowLayoutWidthOfBlock = (
    block: Block,
    layoutOptions: LayoutOptions,
): number => {
    let layoutWidthsCache = rowLayoutWidthCache.get(layoutOptions);

    if (layoutWidthsCache === undefined) {
        layoutWidthsCache = new WeakMap();
        rowLayoutWidthCache.set(layoutOptions, layoutWidthsCache);
    }

    const cachedEntry = layoutWidthsCache.get(block);

    if (
        cachedEntry !== undefined
        && namesAreCurrent(cachedEntry.names, layoutOptions)
    ) {
        return cachedEntry.width;
    }

    const objectWidthInPixels = (object: EverythingObject) =>
        calculateRowLayoutWidthOfBlock(objectToBlock(object), layoutOptions);

    const {width, names} = computeWithRecordedAtomNames(() =>
        rowWidthOfBlockWithoutCache(block, layoutOptions, objectWidthInPixels),
    );

    layoutWidthsCache.set(block, {width, names});

    return width;
};
