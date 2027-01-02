import type {EverythingObject} from "@/model";
import {
    NodeType,
    type CompositeFromSetNode,
    type ConstructionConstructorNode,
    type ConstructionValueNode,
    type HasASetItemNode,
    type IsAtomNode,
    type IsByteNode,
    type IsBytesNode,
    type IsCanonicalListNode,
    type IsCharacterNode,
    type IsCompositeNode,
    type IsConstructionNode,
    type IsIntegerNode,
    type IsNodeNode,
    type IsTextNode,
    type ListLengthNode,
    type NegationNode,
    type NotNode,
    type PropertiesOfNode,
    type ReciprocalNode,
    type QueryAtomsWithConstructorNode,
    type QueryAtomsWithPropertyNode,
    type QueryConstructionsNode,
    type SetUnwrapNode,
} from "@/model/nodes";

import AtomsWithConstructorIcon from "../../icons/atoms/AtomsWithConstructorIcon";
import AtomsWithPropertyIcon from "../../icons/atoms/AtomsWithPropertyIcon";
import IsAtomIcon from "../../icons/atoms/IsAtomIcon";
import ConstructionConstructorIcon from "../../icons/constructions/ConstructionConstructorIcon";
import ConstructionValueIcon from "../../icons/constructions/ConstructionValueIcon";
import IsConstructionIcon from "../../icons/constructions/IsConstructionIcon";
import NegationIcon from "../../icons/math/NegationIcon";
import NotIcon from "../../icons/math/NotIcon";
import ReciprocalIcon from "../../icons/math/ReciprocalIcon";
import HasASetItemIcon from "../../icons/query/HasASetItemIcon";
import QueryConstructionsIcon from "../../icons/query/QueryConstructionsIcon";
import SearchValuesIcon from "../../icons/query/SearchValuesIcon";
import CompositeFromSetIcon from "../../icons/sets/CompositeFromSetIcon";
import IsCompositeIcon from "../../icons/sets/IsCompositeIcon";
import IsNodeIcon from "../../icons/sets/IsNodeIcon";
import ListLengthIcon from "../../icons/sets/ListLengthIcon";
import UnwrapIcon from "../../icons/sets/UnwrapIcon";
import IsByteIcon from "../../icons/types/IsByteIcon";
import IsBytesIcon from "../../icons/types/IsBytesIcon";
import IsCanonicalListIcon from "../../icons/types/IsCanonicalListIcon";
import IsCharacterIcon from "../../icons/types/IsCharacterIcon";
import IsIntegerIcon from "../../icons/types/IsIntegerIcon";
import IsTextIcon from "../../icons/types/IsTextIcon";

/**
 * The objects that are displayed as a single-child operation.
 */
export type UnaryOperation =
    | CompositeFromSetNode
    | ConstructionConstructorNode
    | ConstructionValueNode
    | HasASetItemNode
    | IsAtomNode
    | IsConstructionNode
    | IsCompositeNode
    | IsIntegerNode
    | IsCharacterNode
    | IsTextNode
    | IsByteNode
    | IsBytesNode
    | IsNodeNode
    | IsCanonicalListNode
    | ListLengthNode
    | NegationNode
    | NotNode
    | QueryAtomsWithConstructorNode
    | QueryAtomsWithPropertyNode
    | QueryConstructionsNode
    | PropertiesOfNode
    | ReciprocalNode
    | SetUnwrapNode;

export const unaryOperationIcon = {
    [NodeType.CompositeFromSet]: CompositeFromSetIcon,
    [NodeType.ConstructionConstructor]: ConstructionConstructorIcon,
    [NodeType.ConstructionValue]: ConstructionValueIcon,
    [NodeType.HasASetItem]: HasASetItemIcon,
    [NodeType.IsAtom]: IsAtomIcon,
    [NodeType.IsConstruction]: IsConstructionIcon,
    [NodeType.IsComposite]: IsCompositeIcon,
    [NodeType.IsInteger]: IsIntegerIcon,
    [NodeType.IsCharacter]: IsCharacterIcon,
    [NodeType.IsText]: IsTextIcon,
    [NodeType.IsByte]: IsByteIcon,
    [NodeType.IsBytes]: IsBytesIcon,
    [NodeType.IsNode]: IsNodeIcon,
    [NodeType.IsCanonicalList]: IsCanonicalListIcon,
    [NodeType.ListLength]: ListLengthIcon,
    [NodeType.Negation]: NegationIcon,
    [NodeType.Not]: NotIcon,
    [NodeType.QueryAtomsWithConstructor]: AtomsWithConstructorIcon,
    [NodeType.QueryAtomsWithProperty]: AtomsWithPropertyIcon,
    [NodeType.QueryConstructions]: QueryConstructionsIcon,
    [NodeType.PropertiesOf]: SearchValuesIcon,
    [NodeType.Reciprocal]: ReciprocalIcon,
    [NodeType.SetUnwrap]: UnwrapIcon,
};

export const operandOf = (operation: UnaryOperation): EverythingObject => {
    switch (operation.type) {
        case NodeType.CompositeFromSet:
            return operation.set;
        case NodeType.ConstructionConstructor:
            return operation.construction;
        case NodeType.ConstructionValue:
            return operation.construction;
        case NodeType.HasASetItem:
            return operation.inner;
        case NodeType.IsAtom:
            return operation.inner;
        case NodeType.IsConstruction:
            return operation.inner;
        case NodeType.IsComposite:
            return operation.inner;
        case NodeType.IsInteger:
            return operation.inner;
        case NodeType.IsCharacter:
            return operation.inner;
        case NodeType.IsText:
            return operation.inner;
        case NodeType.IsByte:
            return operation.inner;
        case NodeType.IsBytes:
            return operation.inner;
        case NodeType.IsNode:
            return operation.inner;
        case NodeType.IsCanonicalList:
            return operation.inner;
        case NodeType.ListLength:
            return operation.inner;
        case NodeType.Negation:
        case NodeType.Not:
        case NodeType.Reciprocal:
            return operation.operand;
        case NodeType.QueryAtomsWithConstructor:
            return operation.constructor;
        case NodeType.QueryAtomsWithProperty:
            return operation.property;
        case NodeType.QueryConstructions:
            return operation.constructor;
        case NodeType.PropertiesOf:
            return operation.inner;
        case NodeType.SetUnwrap:
            return operation.set;
    }
};

export const withOperand = (
    operation: UnaryOperation,
    operand: EverythingObject,
): EverythingObject => {
    switch (operation.type) {
        case NodeType.CompositeFromSet:
            return {...operation, set: operand};
        case NodeType.ConstructionConstructor:
            return {...operation, construction: operand};
        case NodeType.ConstructionValue:
            return {...operation, construction: operand};
        case NodeType.HasASetItem:
            return {...operation, inner: operand};
        case NodeType.IsAtom:
            return {...operation, inner: operand};
        case NodeType.IsConstruction:
            return {...operation, inner: operand};
        case NodeType.IsComposite:
            return {...operation, inner: operand};
        case NodeType.IsInteger:
            return {...operation, inner: operand};
        case NodeType.IsCharacter:
            return {...operation, inner: operand};
        case NodeType.IsText:
            return {...operation, inner: operand};
        case NodeType.IsByte:
            return {...operation, inner: operand};
        case NodeType.IsBytes:
            return {...operation, inner: operand};
        case NodeType.IsNode:
            return {...operation, inner: operand};
        case NodeType.IsCanonicalList:
            return {...operation, inner: operand};
        case NodeType.ListLength:
            return {...operation, inner: operand};
        case NodeType.Negation:
        case NodeType.Not:
        case NodeType.Reciprocal:
            return {...operation, operand};
        case NodeType.QueryAtomsWithConstructor:
            return {...operation, constructor: operand};
        case NodeType.QueryAtomsWithProperty:
            return {...operation, property: operand};
        case NodeType.QueryConstructions:
            return {...operation, constructor: operand};
        case NodeType.PropertiesOf:
            return {...operation, inner: operand};
        case NodeType.SetUnwrap:
            return {...operation, set: operand};
    }
};
