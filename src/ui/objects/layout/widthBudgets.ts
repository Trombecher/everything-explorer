import {
    type EverythingComposite,
    type EverythingSet,
    ObjectType,
} from "@/model";

import {
    functionParameterNameFieldWidthInPixels,
    iconWidthInPixels,
} from "./iconWidths";
import {calculateLayoutModeOfObject, LayoutMode} from "./layoutMode";
import type {LayoutOptions} from "./options";
import {measureStaticText} from "./textMeasurement";

export const calculateCollectionElementWidthBudgetInPixels = (
    collection: EverythingComposite | EverythingSet,
    widthBudgetInPixelsForCollection: number,
    layoutOptions: LayoutOptions,
    elementIndex: number,
): number => {
    switch (
        calculateLayoutModeOfObject(
            collection,
            widthBudgetInPixelsForCollection,
            layoutOptions,
        )
    ) {
        case LayoutMode.Column: {
            // ⟨
            //   property,
            //   ...
            // ⟩

            const elementCount =
                collection.type === ObjectType.Composite
                    ? collection.properties.length
                    : collection.items.length;
            const isNotLastElement = elementIndex < elementCount - 1;

            const chrome =
                layoutOptions.objectView.borderWidthInPixels * 2
                + layoutOptions.objectView.paddingLeftInPixels
                + layoutOptions.objectView.paddingRightInPixels
                + layoutOptions.objectView.setElementIndentInPixels
                + (isNotLastElement ? measureStaticText(",") : 0);

            return Math.max(0, widthBudgetInPixelsForCollection - chrome);
        }
        case LayoutMode.Row: {
            // ⟨ property, ... ⟩

            // The layout algorithm has determined that this collection can be
            // layed out in row mode within the available width budget.
            //
            // Under the second rule of object layout, this means that all
            // descendants must be in row mode and everything fits. Therefore,
            // we can tell each child, it has infinite space because it can't
            // exceed this space.
            return Infinity;
        }
    }
};

export const calculateFunctionBodyWidthBudgetInPixels = (
    widthBudgetInPixelsForFunction: number,
    layoutModeOfFunction: LayoutMode,
    layoutOptions: LayoutOptions,
): number => {
    const innerWidthBudgetInPixels = Math.max(
        0,
        widthBudgetInPixelsForFunction
            - layoutOptions.objectView.borderWidthInPixels * 2
            - layoutOptions.objectView.paddingLeftInPixels
            - layoutOptions.objectView.paddingRightInPixels,
    );

    switch (layoutModeOfFunction) {
        case LayoutMode.Row:
            return Math.max(
                0,
                innerWidthBudgetInPixels
                    - layoutOptions.objectView.itemGapInPixels * 2
                    - iconWidthInPixels.mapsTo
                    - functionParameterNameFieldWidthInPixels,
            );
        case LayoutMode.Column:
            return Math.max(
                0,
                innerWidthBudgetInPixels
                    - layoutOptions.objectView.setElementIndentInPixels,
            );
    }
};

export const binaryOperationSlotWidthBudgetInPixels = (
    layoutModeOfBinaryOperation: LayoutMode,
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
) => {
    switch (layoutModeOfBinaryOperation) {
        case LayoutMode.Column:
            return Math.max(
                0,
                widthBudgetInPixels
                    - layoutOptions.objectView.borderWidthInPixels * 2
                    - layoutOptions.objectView.paddingLeftInPixels
                    - layoutOptions.objectView.paddingRightInPixels,
            );
        case LayoutMode.Row:
            // See `calculateCollectionElementWidthBudgetInPixels`
            // for why this is chosen.
            return Infinity;
    }
};

const ifNodeInnerWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
): number =>
    Math.max(
        0,
        widthBudgetInPixels
            - layoutOptions.objectView.borderWidthInPixels * 2
            - layoutOptions.objectView.paddingLeftInPixels
            - layoutOptions.objectView.paddingRightInPixels,
    );

export const calculateIfConditionWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutModeOfIf: LayoutMode,
    layoutOptions: LayoutOptions,
): number =>
    layoutModeOfIf === LayoutMode.Row
        ? Infinity
        : ifNodeInnerWidthBudgetInPixels(widthBudgetInPixels, layoutOptions);

export const calculateIfBranchChildWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutModeOfIf: LayoutMode,
    layoutOptions: LayoutOptions,
): number =>
    layoutModeOfIf === LayoutMode.Row
        ? Infinity
        : Math.max(
              0,
              ifNodeInnerWidthBudgetInPixels(widthBudgetInPixels, layoutOptions)
                  - iconWidthInPixels.check
                  - layoutOptions.objectView.itemGapInPixels,
          );

export const calculateLiteralNodeInnerObjectWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutOptions: LayoutOptions,
): number =>
    Math.max(
        0,
        widthBudgetInPixels
            - layoutOptions.objectView.borderWidthInPixels * 2
            - layoutOptions.objectView.paddingLeftInPixels
            - layoutOptions.objectView.paddingRightInPixels
            - iconWidthInPixels.quote
            - layoutOptions.objectView.itemGapInPixels,
    );

export const calculateNewCollectionChildWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutModeOfNewCollection: LayoutMode,
    layoutOptions: LayoutOptions,
    isNotLastChild: boolean,
): number =>
    layoutModeOfNewCollection === LayoutMode.Row
        ? Infinity
        : Math.max(
              0,
              widthBudgetInPixels
                  - layoutOptions.objectView.borderWidthInPixels * 2
                  - layoutOptions.objectView.paddingLeftInPixels
                  - layoutOptions.objectView.paddingRightInPixels
                  - layoutOptions.objectView.setElementIndentInPixels
                  - (isNotLastChild ? measureStaticText(",") : 0),
          );
