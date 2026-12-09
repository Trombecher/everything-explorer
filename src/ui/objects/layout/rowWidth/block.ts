import {ObjectType} from "@/model";
import {NodeType} from "@/model/nodes";

import type {Block} from "../../blocks";
import type {LayoutOptions} from "../options";
import {binaryOperationRowWidth} from "./binary";
import {
    collectionRowWidth,
    newCollectionRowWidth,
    setCountRowWidth,
    setFoldRowWidth,
} from "./collections";
import {
    functionRowWidth,
    functionSelfRowWidth,
    ifRowWidth,
    literalRowWidth,
    parameterRowWidth,
} from "./functions";
import {
    atomRowWidth,
    byteRowWidth,
    characterRowWidth,
    integerRowWidth,
    textRowWidth,
} from "./scalars";
import type {ObjectWidthInPixels} from "./types";
import {unaryOperationRowWidth} from "./unary";

export const rowWidthOfBlockWithoutCache = (
    block: Block,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    switch (block.type) {
        case NodeType.Function:
            return functionRowWidth(block, options, objectWidthInPixels);
        case NodeType.FunctionSelf:
            return functionSelfRowWidth(options);
        case NodeType.Parameter:
            return parameterRowWidth(options);
        case NodeType.Literal:
            return literalRowWidth(block, options, objectWidthInPixels);
        case NodeType.If:
            return ifRowWidth(block, options, objectWidthInPixels);

        case NodeType.CompositeFromSet:
        case NodeType.ConstructionConstructor:
        case NodeType.ConstructionValue:
        case NodeType.HasASetItem:
        case NodeType.IsAtom:
        case NodeType.IsConstruction:
        case NodeType.IsComposite:
        case NodeType.IsInteger:
        case NodeType.IsCharacter:
        case NodeType.IsText:
        case NodeType.IsByte:
        case NodeType.IsBytes:
        case NodeType.IsNode:
        case NodeType.IsCanonicalList:
        case NodeType.ListLength:
        case NodeType.Not:
        case NodeType.QueryAtomsWithConstructor:
        case NodeType.QueryAtomsWithProperty:
        case NodeType.QueryConstructions:
        case NodeType.PropertiesOf:
        case NodeType.SetUnwrap:
            return unaryOperationRowWidth(block, options, objectWidthInPixels);

        case NodeType.Plus:
        case NodeType.Times:
        case NodeType.Equal:
        case NodeType.Less:
        case NodeType.SetContains:
        case NodeType.HasProperty:
        case NodeType.And:
        case NodeType.Or:
        case NodeType.Xor:
        case NodeType.SetUnion:
        case NodeType.SetIntersection:
        case NodeType.SetDifference:
        case NodeType.SetFilter:
        case NodeType.SetMap:
        case NodeType.SetEvery:
        case NodeType.SetAny:
        case NodeType.NewConstruction:
        case NodeType.QueryConstructionValues:
        case NodeType.Call:
        case ObjectType.Construction:
            return binaryOperationRowWidth(block, options, objectWidthInPixels);

        case NodeType.NewSet:
        case NodeType.NewComposite:
            return newCollectionRowWidth(block, options, objectWidthInPixels);
        case NodeType.SetCount:
            return setCountRowWidth(block, options, objectWidthInPixels);
        case NodeType.SetFold:
            return setFoldRowWidth(block, options, objectWidthInPixels);
        case ObjectType.Composite:
        case ObjectType.Set:
            return collectionRowWidth(block, options, objectWidthInPixels);

        case ObjectType.Atom:
            return atomRowWidth(block, options);
        case ObjectType.Integer:
            return integerRowWidth(block, options);
        case ObjectType.Text:
            return textRowWidth(block, options);
        case ObjectType.Character:
            return characterRowWidth(block, options);
        case ObjectType.Byte:
            return byteRowWidth(options);
    }
};
