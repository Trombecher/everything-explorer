import {
    type EverythingComposite,
    type EverythingObject,
    type EverythingSet,
    ObjectType,
} from "@/model";
import {
    NodeType,
    type NewCompositeNode,
    type NewSetNode,
    type SetCountNode,
    type SetFoldNode,
} from "@/model/nodes";

import {blockIconWidthInPixels, countBarMarginXInPixels} from "../iconWidths";
import type {LayoutOptions} from "../options";
import {measureStaticText} from "../textMeasurement";
import type {ObjectWidthInPixels} from "./types";
import {rowLayoutWidth} from "./width";

const commaSeparatedWidthsInPixels = (
    objects: readonly EverythingObject[],
    objectWidthInPixels: ObjectWidthInPixels,
): number[] =>
    objects.map(
        (object, index) =>
            objectWidthInPixels(object)
            + (index < objects.length - 1 ? measureStaticText(",") : 0),
    );

export const newCollectionRowWidth = (
    block: NewSetNode | NewCompositeNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    const isSet = block.type === NodeType.NewSet;
    const delimiterWidthInPixels = isSet
        ? blockIconWidthInPixels.brace
        : blockIconWidthInPixels.angleBracket;
    const children = isSet ? block.items : block.properties;

    return rowLayoutWidth(
        [
            blockIconWidthInPixels.hammer
                + options.block.itemGapInPixels
                + delimiterWidthInPixels,
            ...commaSeparatedWidthsInPixels(children, objectWidthInPixels),
            delimiterWidthInPixels,
        ],
        options,
    );
};

export const collectionRowWidth = (
    block: EverythingComposite | EverythingSet,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    const isComposite = block.type === ObjectType.Composite;
    const delimiterWidthInPixels = isComposite
        ? blockIconWidthInPixels.angleBracket
        : blockIconWidthInPixels.brace;
    const children = isComposite ? block.properties : block.items;

    return rowLayoutWidth(
        [
            delimiterWidthInPixels,
            ...commaSeparatedWidthsInPixels(children, objectWidthInPixels),
            delimiterWidthInPixels,
        ],
        options,
    );
};

export const setCountRowWidth = (
    block: SetCountNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    const barWidthInPixels =
        blockIconWidthInPixels.countBar + countBarMarginXInPixels * 2;

    return rowLayoutWidth(
        [barWidthInPixels, objectWidthInPixels(block.inner), barWidthInPixels],
        options,
    );
};

export const setFoldRowWidth = (
    block: SetFoldNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [
            objectWidthInPixels(block.set),
            blockIconWidthInPixels.fold,
            objectWidthInPixels(block.folder),
            blockIconWidthInPixels.squarePlay,
            objectWidthInPixels(block.initial),
        ],
        options,
    );
