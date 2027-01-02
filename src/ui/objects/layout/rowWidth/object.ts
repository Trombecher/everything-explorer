import {ObjectType, type EverythingObject} from "@/model";
import {NodeType} from "@/model/nodes";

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
    fractionRowWidth,
    integerRowWidth,
    textRowWidth,
} from "./scalars";
import type {ObjectWidthInPixels} from "./types";
import {unaryOperationRowWidth} from "./unary";

export const rowWidthOfObjectWithoutCache = (
    object: EverythingObject,
    options: LayoutOptions,
    objectWidthInPixels: ObjectWidthInPixels,
): number => {
    switch (object.type) {
        case NodeType.Function:
            return functionRowWidth(object, options, objectWidthInPixels);
        case NodeType.FunctionSelf:
            return functionSelfRowWidth(options);
        case NodeType.Parameter:
            return parameterRowWidth(options);
        case NodeType.Literal:
            return literalRowWidth(object, options, objectWidthInPixels);
        case NodeType.If:
            return ifRowWidth(object, options, objectWidthInPixels);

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
        case NodeType.Negation:
        case NodeType.Not:
        case NodeType.QueryAtomsWithConstructor:
        case NodeType.QueryAtomsWithProperty:
        case NodeType.QueryConstructions:
        case NodeType.PropertiesOf:
        case NodeType.Reciprocal:
        case NodeType.SetUnwrap:
            return unaryOperationRowWidth(object, options, objectWidthInPixels);

        case NodeType.Plus:
        case NodeType.Times:
        case NodeType.Gcd:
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
            return binaryOperationRowWidth(
                object,
                options,
                objectWidthInPixels,
            );

        case NodeType.NewSet:
        case NodeType.NewComposite:
            return newCollectionRowWidth(object, options, objectWidthInPixels);
        case NodeType.SetCount:
            return setCountRowWidth(object, options, objectWidthInPixels);
        case NodeType.SetFold:
            return setFoldRowWidth(object, options, objectWidthInPixels);
        case ObjectType.Composite:
        case ObjectType.Set:
            return collectionRowWidth(object, options, objectWidthInPixels);

        case ObjectType.Atom:
            return atomRowWidth(options);
        case ObjectType.Integer:
            return integerRowWidth(object, options);
        case ObjectType.Fraction:
            return fractionRowWidth(object, options);
        case ObjectType.Text:
            return textRowWidth(object, options);
        case ObjectType.Character:
            return characterRowWidth(object, options);
        case ObjectType.Byte:
            return byteRowWidth(options);
    }
};
