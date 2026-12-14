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

import {countBarMarginXInPixels, iconWidthInPixels} from "../iconWidths";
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
    node: NewSetNode | NewCompositeNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    const isSet = node.type === NodeType.NewSet;
    const delimiterWidthInPixels = isSet
        ? iconWidthInPixels.brace
        : iconWidthInPixels.angleBracket;
    const children = isSet ? node.items : node.properties;

    return rowLayoutWidth(
        [
            iconWidthInPixels.hammer
                + options.objectView.itemGapInPixels
                + delimiterWidthInPixels,
            ...commaSeparatedWidthsInPixels(children, objectWidthInPixels),
            delimiterWidthInPixels,
        ],
        options,
    );
};

export const collectionRowWidth = (
    collection: EverythingComposite | EverythingSet,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    const isComposite = collection.type === ObjectType.Composite;
    const delimiterWidthInPixels = isComposite
        ? iconWidthInPixels.angleBracket
        : iconWidthInPixels.brace;
    const children = isComposite ? collection.properties : collection.items;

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
    node: SetCountNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    const barWidthInPixels =
        iconWidthInPixels.countBar + countBarMarginXInPixels * 2;

    return rowLayoutWidth(
        [barWidthInPixels, objectWidthInPixels(node.inner), barWidthInPixels],
        options,
    );
};

export const setFoldRowWidth = (
    node: SetFoldNode,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number =>
    rowLayoutWidth(
        [
            objectWidthInPixels(node.set),
            iconWidthInPixels.fold,
            objectWidthInPixels(node.folder),
            iconWidthInPixels.squarePlay,
            objectWidthInPixels(node.initial),
        ],
        options,
    );
