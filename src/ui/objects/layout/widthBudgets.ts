import {
    functionParameterNameFieldWidthInPixels,
    iconWidthInPixels,
} from "./iconWidths";
import {LayoutMode} from "./layoutMode";
import type {LayoutOptions} from "./options";
import {measureStaticText} from "./textMeasurement";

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
            // A row parent already fits with every child in row mode.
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

export const calculateCollectionChildWidthBudgetInPixels = (
    widthBudgetInPixels: number,
    layoutMode: LayoutMode,
    layoutOptions: LayoutOptions,
    isNotLastChild: boolean,
): number =>
    layoutMode === LayoutMode.Row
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
