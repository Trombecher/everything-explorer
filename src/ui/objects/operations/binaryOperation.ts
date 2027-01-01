import DotIcon from "@lucide/solid/icons/dot";
import EqualIcon from "@lucide/solid/icons/equal";
import HammerIcon from "@lucide/solid/icons/hammer";
import PlusIcon from "@lucide/solid/icons/plus";
import type {Component} from "solid-js";

import {ObjectType, type Construction, type EverythingObject} from "@/model";
import {
    NodeType,
    type AndNode,
    type SetAnyNode,
    type CallNode,
    type HasPropertyNode,
    type SetContainsNode,
    type EqualNode,
    type SetEveryNode,
    type SetFilterNode,
    type SetIntersectionNode,
    type NewConstructionNode,
    type LessNode,
    type SetMapNode,
    type OrNode,
    type PlusNode,
    type QueryConstructionValuesNode,
    type SetDifferenceNode,
    type GcdNode,
    type TimesNode,
    type SetUnionNode,
    type XorNode,
} from "@/model/nodes";

import ConstructionIcon from "../../icons/constructions/ConstructionIcon";
import CallIcon from "../../icons/functions/CallIcon";
import ElementOfIcon from "../../icons/math/ElementOfIcon";
import ExistsIcon from "../../icons/math/ExistsIcon";
import ForAllIcon from "../../icons/math/ForAllIcon";
import GcdIcon from "../../icons/math/GcdIcon";
import IntersectionIcon from "../../icons/math/IntersectionIcon";
import LessThanIcon from "../../icons/math/LessThanIcon";
import SetDifferenceIcon from "../../icons/math/SetDifferenceIcon";
import UnionIcon from "../../icons/math/UnionIcon";
import VeeIcon from "../../icons/math/VeeIcon";
import WedgeIcon from "../../icons/math/WedgeIcon";
import XorIcon from "../../icons/math/XorIcon";
import FilterIcon from "../../icons/query/FilterIcon";
import HasPropertyIcon from "../../icons/query/HasPropertyIcon";
import QueryConstructionValuesIcon from "../../icons/query/QueryConstructionValuesIcon";
import SetMapIcon from "../../icons/query/SetMapIcon";
import ColonIcon from "../../icons/syntax/ColonIcon";

/**
 * The objects that are displayed as a two-child operation.
 *
 * The union contains typed nodes and the raw construction object. Every member
 * has a first and a second child, but the fields that hold them differ, so use
 * the accessors below instead of reading a field directly.
 */
export type BinaryOperation =
    | TimesNode
    | GcdNode
    | PlusNode
    | EqualNode
    | LessNode
    | SetContainsNode
    | HasPropertyNode
    | AndNode
    | OrNode
    | XorNode
    | SetUnionNode
    | SetIntersectionNode
    | SetDifferenceNode
    | SetFilterNode
    | SetMapNode
    | SetEveryNode
    | SetAnyNode
    | NewConstructionNode
    | QueryConstructionValuesNode
    | CallNode
    | Construction;

export const binaryOperationIcon = {
    [NodeType.Times]: DotIcon,
    [NodeType.Gcd]: GcdIcon,
    [NodeType.Plus]: PlusIcon,
    [NodeType.Equal]: EqualIcon,
    [NodeType.Less]: LessThanIcon,
    [NodeType.SetContains]: ElementOfIcon,
    [NodeType.HasProperty]: HasPropertyIcon,
    [NodeType.And]: WedgeIcon,
    [NodeType.Or]: VeeIcon,
    [NodeType.Xor]: XorIcon,
    [NodeType.SetUnion]: UnionIcon,
    [NodeType.SetIntersection]: IntersectionIcon,
    [NodeType.SetDifference]: SetDifferenceIcon,
    [NodeType.SetFilter]: FilterIcon,
    [NodeType.SetMap]: SetMapIcon,
    [NodeType.SetEvery]: ColonIcon,
    [NodeType.SetAny]: ColonIcon,
    [NodeType.NewConstruction]: ConstructionIcon,
    [NodeType.QueryConstructionValues]: QueryConstructionValuesIcon,
    [NodeType.Call]: CallIcon,
    [ObjectType.Construction]: ConstructionIcon,
};

/**
 * Icons rendered before the first child of a binary operation.
 *
 * This is used by quantifier-like nodes such as `every` and `any`, which read
 * as `prefix set : predicate`.
 */
const binaryOperationPrefixIcon: Partial<
    Record<BinaryOperation["type"], Component<{class?: string}>>
> = {
    [NodeType.SetEvery]: ForAllIcon,
    [NodeType.SetAny]: ExistsIcon,
    [NodeType.NewConstruction]: HammerIcon,
};

export const binaryOperationPrefixIconOf = (operation: BinaryOperation) =>
    binaryOperationPrefixIcon[operation.type];

export const firstOf = (operation: BinaryOperation) => {
    switch (operation.type) {
        case NodeType.Plus:
        case NodeType.Times:
        case NodeType.Gcd:
        case NodeType.Equal:
        case NodeType.Less:
        case NodeType.And:
        case NodeType.Or:
        case NodeType.Xor:
        case NodeType.SetUnion:
        case NodeType.SetIntersection:
        case NodeType.SetDifference:
            return operation.first;
        case NodeType.SetContains:
            return operation.element;
        case NodeType.NewConstruction:
            return operation.constructor;
        case NodeType.HasProperty:
            return operation.subject;
        case NodeType.SetFilter:
        case NodeType.SetMap:
        case NodeType.SetEvery:
        case NodeType.SetAny:
            return operation.set;
        case NodeType.QueryConstructionValues:
            return operation.object;
        case NodeType.Call:
            return operation.callee;
        case ObjectType.Construction:
            return operation.constructor;
    }
};

export const secondOf = (operation: BinaryOperation) => {
    switch (operation.type) {
        case NodeType.Plus:
        case NodeType.Times:
        case NodeType.Gcd:
        case NodeType.Equal:
        case NodeType.Less:
        case NodeType.And:
        case NodeType.Or:
        case NodeType.Xor:
        case NodeType.SetUnion:
        case NodeType.SetIntersection:
        case NodeType.SetDifference:
            return operation.second;
        case NodeType.SetContains:
            return operation.set;
        case NodeType.NewConstruction:
            return operation.value;
        case NodeType.HasProperty:
            return operation.property;
        case NodeType.SetFilter:
            return operation.filterFunction;
        case NodeType.SetMap:
            return operation.mapperFunction;
        case NodeType.SetEvery:
            return operation.predicate;
        case NodeType.SetAny:
            return operation.predicate;
        case NodeType.QueryConstructionValues:
            return operation.propertyConstructor;
        case NodeType.Call:
            return operation.with;
        case ObjectType.Construction:
            return operation.value;
    }
};

export const withFirst = (
    operation: BinaryOperation,
    newFirst: EverythingObject,
) => {
    switch (operation.type) {
        case NodeType.Plus:
        case NodeType.Times:
        case NodeType.Gcd:
        case NodeType.Equal:
        case NodeType.Less:
        case NodeType.And:
        case NodeType.Or:
        case NodeType.Xor:
        case NodeType.SetUnion:
        case NodeType.SetIntersection:
        case NodeType.SetDifference:
            return {...operation, first: newFirst};
        case NodeType.SetContains:
            return {...operation, element: newFirst};
        case NodeType.NewConstruction:
            return {...operation, constructor: newFirst};
        case NodeType.HasProperty:
            return {...operation, subject: newFirst};
        case NodeType.SetFilter:
        case NodeType.SetMap:
        case NodeType.SetEvery:
        case NodeType.SetAny:
            return {...operation, set: newFirst};
        case NodeType.QueryConstructionValues:
            return {...operation, object: newFirst};
        case NodeType.Call:
            return {...operation, callee: newFirst};
        case ObjectType.Construction:
            return {...operation, constructor: newFirst};
    }
};

export const withSecond = (
    operation: BinaryOperation,
    newSecond: EverythingObject,
) => {
    switch (operation.type) {
        case NodeType.Times:
        case NodeType.Gcd:
        case NodeType.Plus:
        case NodeType.Equal:
        case NodeType.Less:
        case NodeType.And:
        case NodeType.Or:
        case NodeType.Xor:
        case NodeType.SetUnion:
        case NodeType.SetIntersection:
        case NodeType.SetDifference:
            return {...operation, second: newSecond};
        case NodeType.SetContains:
            return {...operation, set: newSecond};
        case NodeType.NewConstruction:
            return {...operation, value: newSecond};
        case NodeType.HasProperty:
            return {...operation, property: newSecond};
        case NodeType.SetFilter:
            return {...operation, filterFunction: newSecond};
        case NodeType.SetMap:
            return {...operation, mapperFunction: newSecond};
        case NodeType.SetEvery:
            return {...operation, predicate: newSecond};
        case NodeType.SetAny:
            return {...operation, predicate: newSecond};
        case NodeType.QueryConstructionValues:
            return {...operation, propertyConstructor: newSecond};
        case NodeType.Call:
            return {...operation, with: newSecond};
        case ObjectType.Construction:
            return {...operation, value: newSecond};
    }
};
