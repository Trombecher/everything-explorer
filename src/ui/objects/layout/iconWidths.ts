import {ObjectType} from "@/model";
import {NodeType} from "@/model/nodes";

import type {BinaryOperationBlock} from "../blocks/binaryOperationAccessors";
import type {UnaryOperationBlock} from "../blocks/unaryOperationAccessors";

export const blockIconWidthInPixels = {
    atom: 24,
    atomsWithConstructor: 56,
    atomsWithProperty: 56,
    compositeFromSet: 72,
    construction: 24,
    countBar: 2,
    dot: 24,
    elementOf: 24,
    colon: 12,
    prefix: 24,
    equals: 24,
    filter: 48,
    fold: 24,
    squarePlay: 24,
    map: 48,
    plus: 24,
    queryConstructionValues: 72,
    queryConstructions: 48,
    constructionConstructor: 24,
    constructionValue: 24,
    quote: 24,
    union: 24,
    intersection: 24,
    difference: 24,
    unwrap: 80,
    propertiesOf: 32,
    hasASetItem: 72,
    hasProperty: 48,
    isAtom: 48,
    isConstruction: 48,
    isComposite: 48,
    isInteger: 48,
    isCharacter: 48,
    isText: 48,
    isByte: 48,
    isBytes: 72,
    isNode: 48,
    isCanonicalList: 48,
    listLength: 48,
    vee: 24,
    wedge: 24,
    x: 24,
    xor: 24,
    brace: 12,
    angleBracket: 12,
    blackboardZ: 24,
    mapsTo: 32,
    call: 40,
    not: 24,
    check: 24,
    lessThan: 24,
    functionSelf: 24,
    hammer: 24,
} as const satisfies Record<string, number>;

/**
 * The width of the icon in front of the single child of a unary operation.
 */
export const unaryOperationIconWidthInPixels: Record<
    UnaryOperationBlock["type"],
    number
> = {
    [NodeType.CompositeFromSet]: blockIconWidthInPixels.compositeFromSet,
    [NodeType.ConstructionConstructor]:
        blockIconWidthInPixels.constructionConstructor,
    [NodeType.ConstructionValue]: blockIconWidthInPixels.constructionValue,
    [NodeType.HasASetItem]: blockIconWidthInPixels.hasASetItem,
    [NodeType.IsAtom]: blockIconWidthInPixels.isAtom,
    [NodeType.IsConstruction]: blockIconWidthInPixels.isConstruction,
    [NodeType.IsComposite]: blockIconWidthInPixels.isComposite,
    [NodeType.IsInteger]: blockIconWidthInPixels.isInteger,
    [NodeType.IsCharacter]: blockIconWidthInPixels.isCharacter,
    [NodeType.IsText]: blockIconWidthInPixels.isText,
    [NodeType.IsByte]: blockIconWidthInPixels.isByte,
    [NodeType.IsBytes]: blockIconWidthInPixels.isBytes,
    [NodeType.IsNode]: blockIconWidthInPixels.isNode,
    [NodeType.IsCanonicalList]: blockIconWidthInPixels.isCanonicalList,
    [NodeType.ListLength]: blockIconWidthInPixels.listLength,
    [NodeType.Not]: blockIconWidthInPixels.not,
    [NodeType.QueryAtomsWithConstructor]:
        blockIconWidthInPixels.atomsWithConstructor,
    [NodeType.QueryAtomsWithProperty]: blockIconWidthInPixels.atomsWithProperty,
    [NodeType.QueryConstructions]: blockIconWidthInPixels.queryConstructions,
    [NodeType.PropertiesOf]: blockIconWidthInPixels.propertiesOf,
    [NodeType.SetUnwrap]: blockIconWidthInPixels.unwrap,
};

/**
 * The width of the icon between the two children of a binary operation.
 */
export const binaryOperationIconWidthInPixels: Record<
    BinaryOperationBlock["type"],
    number
> = {
    [NodeType.Times]: blockIconWidthInPixels.dot,
    [NodeType.Plus]: blockIconWidthInPixels.plus,
    [NodeType.Equal]: blockIconWidthInPixels.equals,
    [NodeType.Less]: blockIconWidthInPixels.lessThan,
    [NodeType.SetContains]: blockIconWidthInPixels.elementOf,
    [NodeType.HasProperty]: blockIconWidthInPixels.hasProperty,
    [NodeType.And]: blockIconWidthInPixels.wedge,
    [NodeType.Or]: blockIconWidthInPixels.vee,
    [NodeType.Xor]: blockIconWidthInPixels.xor,
    [NodeType.SetUnion]: blockIconWidthInPixels.union,
    [NodeType.SetIntersection]: blockIconWidthInPixels.intersection,
    [NodeType.SetDifference]: blockIconWidthInPixels.difference,
    [NodeType.SetFilter]: blockIconWidthInPixels.filter,
    [NodeType.SetMap]: blockIconWidthInPixels.map,
    [NodeType.SetEvery]: blockIconWidthInPixels.colon,
    [NodeType.SetAny]: blockIconWidthInPixels.colon,
    [NodeType.NewConstruction]: blockIconWidthInPixels.construction,
    [NodeType.QueryConstructionValues]:
        blockIconWidthInPixels.queryConstructionValues,
    [NodeType.Call]: blockIconWidthInPixels.call,
    [ObjectType.Construction]: blockIconWidthInPixels.construction,
};

/**
 * The width of the extra icon in front of the first child of a binary
 * operation, if it has one.
 */
export const binaryOperationPrefixIconWidthInPixels: Partial<
    Record<BinaryOperationBlock["type"], number>
> = {
    [NodeType.SetEvery]: blockIconWidthInPixels.prefix,
    [NodeType.SetAny]: blockIconWidthInPixels.prefix,
    [NodeType.NewConstruction]: blockIconWidthInPixels.hammer,
};

/**
 * Horizontal margin on each side of a count bar, corresponding to Tailwind's
 * `mx-0.5`.
 */
export const countBarMarginXInPixels = 2;

/**
 * Width of the editable function parameter name field, excluding the function
 * object's own padding and gaps.
 */
export const functionParameterNameFieldWidthInPixels = 80;
