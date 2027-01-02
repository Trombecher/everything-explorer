import {ObjectType} from "@/model";
import {NodeType} from "@/model/nodes";

import type {BinaryOperation} from "../operations/binaryOperation";
import type {UnaryOperation} from "../operations/unaryOperation";

export const iconWidthInPixels = {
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
    divide: 24,
    gcd: 24,
    mapsTo: 32,
    call: 40,
    negation: 24,
    not: 24,
    reciprocal: 24,
    check: 24,
    lessThan: 24,
    functionSelf: 24,
    hammer: 24,
} as const satisfies Record<string, number>;

/**
 * The width of the icon in front of the single child of a unary operation.
 */
export const unaryOperationIconWidthInPixels: Record<
    UnaryOperation["type"],
    number
> = {
    [NodeType.CompositeFromSet]: iconWidthInPixels.compositeFromSet,
    [NodeType.ConstructionConstructor]:
        iconWidthInPixels.constructionConstructor,
    [NodeType.ConstructionValue]: iconWidthInPixels.constructionValue,
    [NodeType.HasASetItem]: iconWidthInPixels.hasASetItem,
    [NodeType.IsAtom]: iconWidthInPixels.isAtom,
    [NodeType.IsConstruction]: iconWidthInPixels.isConstruction,
    [NodeType.IsComposite]: iconWidthInPixels.isComposite,
    [NodeType.IsInteger]: iconWidthInPixels.isInteger,
    [NodeType.IsCharacter]: iconWidthInPixels.isCharacter,
    [NodeType.IsText]: iconWidthInPixels.isText,
    [NodeType.IsByte]: iconWidthInPixels.isByte,
    [NodeType.IsBytes]: iconWidthInPixels.isBytes,
    [NodeType.IsNode]: iconWidthInPixels.isNode,
    [NodeType.IsCanonicalList]: iconWidthInPixels.isCanonicalList,
    [NodeType.ListLength]: iconWidthInPixels.listLength,
    [NodeType.Negation]: iconWidthInPixels.negation,
    [NodeType.Not]: iconWidthInPixels.not,
    [NodeType.QueryAtomsWithConstructor]:
        iconWidthInPixels.atomsWithConstructor,
    [NodeType.QueryAtomsWithProperty]: iconWidthInPixels.atomsWithProperty,
    [NodeType.QueryConstructions]: iconWidthInPixels.queryConstructions,
    [NodeType.PropertiesOf]: iconWidthInPixels.propertiesOf,
    [NodeType.Reciprocal]: iconWidthInPixels.reciprocal,
    [NodeType.SetUnwrap]: iconWidthInPixels.unwrap,
};

/**
 * The width of the icon between the two children of a binary operation.
 */
export const binaryOperationIconWidthInPixels: Record<
    BinaryOperation["type"],
    number
> = {
    [NodeType.Times]: iconWidthInPixels.dot,
    [NodeType.Gcd]: iconWidthInPixels.gcd,
    [NodeType.Plus]: iconWidthInPixels.plus,
    [NodeType.Equal]: iconWidthInPixels.equals,
    [NodeType.Less]: iconWidthInPixels.lessThan,
    [NodeType.SetContains]: iconWidthInPixels.elementOf,
    [NodeType.HasProperty]: iconWidthInPixels.hasProperty,
    [NodeType.And]: iconWidthInPixels.wedge,
    [NodeType.Or]: iconWidthInPixels.vee,
    [NodeType.Xor]: iconWidthInPixels.xor,
    [NodeType.SetUnion]: iconWidthInPixels.union,
    [NodeType.SetIntersection]: iconWidthInPixels.intersection,
    [NodeType.SetDifference]: iconWidthInPixels.difference,
    [NodeType.SetFilter]: iconWidthInPixels.filter,
    [NodeType.SetMap]: iconWidthInPixels.map,
    [NodeType.SetEvery]: iconWidthInPixels.colon,
    [NodeType.SetAny]: iconWidthInPixels.colon,
    [NodeType.NewConstruction]: iconWidthInPixels.construction,
    [NodeType.QueryConstructionValues]:
        iconWidthInPixels.queryConstructionValues,
    [NodeType.Call]: iconWidthInPixels.call,
    [ObjectType.Construction]: iconWidthInPixels.construction,
};

/**
 * The width of the extra icon in front of the first child of a binary
 * operation, if it has one.
 */
export const binaryOperationPrefixIconWidthInPixels: Partial<
    Record<BinaryOperation["type"], number>
> = {
    [NodeType.SetEvery]: iconWidthInPixels.prefix,
    [NodeType.SetAny]: iconWidthInPixels.prefix,
    [NodeType.NewConstruction]: iconWidthInPixels.hammer,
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
