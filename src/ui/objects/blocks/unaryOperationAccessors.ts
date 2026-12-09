import type {EverythingObject} from "@/model";
import {
    nodeToObject,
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
    type NotNode,
    type PropertiesOfNode,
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
import NotIcon from "../../icons/math/NotIcon";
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

export type UnaryOperationBlock =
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
    | NotNode
    | QueryAtomsWithConstructorNode
    | QueryAtomsWithPropertyNode
    | QueryConstructionsNode
    | PropertiesOfNode
    | SetUnwrapNode;

export const BlockIcon = {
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
    [NodeType.Not]: NotIcon,
    [NodeType.QueryAtomsWithConstructor]: AtomsWithConstructorIcon,
    [NodeType.QueryAtomsWithProperty]: AtomsWithPropertyIcon,
    [NodeType.QueryConstructions]: QueryConstructionsIcon,
    [NodeType.PropertiesOf]: SearchValuesIcon,
    [NodeType.SetUnwrap]: UnwrapIcon,
};

export const operandOf = (block: UnaryOperationBlock): EverythingObject => {
    switch (block.type) {
        case NodeType.CompositeFromSet:
            return block.set;
        case NodeType.ConstructionConstructor:
            return block.construction;
        case NodeType.ConstructionValue:
            return block.construction;
        case NodeType.HasASetItem:
            return block.inner;
        case NodeType.IsAtom:
            return block.inner;
        case NodeType.IsConstruction:
            return block.inner;
        case NodeType.IsComposite:
            return block.inner;
        case NodeType.IsInteger:
            return block.inner;
        case NodeType.IsCharacter:
            return block.inner;
        case NodeType.IsText:
            return block.inner;
        case NodeType.IsByte:
            return block.inner;
        case NodeType.IsBytes:
            return block.inner;
        case NodeType.IsNode:
            return block.inner;
        case NodeType.IsCanonicalList:
            return block.inner;
        case NodeType.ListLength:
            return block.inner;
        case NodeType.Not:
            return block.operand;
        case NodeType.QueryAtomsWithConstructor:
            return block.constructor;
        case NodeType.QueryAtomsWithProperty:
            return block.property;
        case NodeType.QueryConstructions:
            return block.constructor;
        case NodeType.PropertiesOf:
            return block.inner;
        case NodeType.SetUnwrap:
            return block.set;
    }
};

export const withOperand = (
    block: UnaryOperationBlock,
    operand: EverythingObject,
): EverythingObject => {
    switch (block.type) {
        case NodeType.CompositeFromSet:
            return nodeToObject({...block, set: operand});
        case NodeType.ConstructionConstructor:
            return nodeToObject({...block, construction: operand});
        case NodeType.ConstructionValue:
            return nodeToObject({...block, construction: operand});
        case NodeType.HasASetItem:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsAtom:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsConstruction:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsComposite:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsInteger:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsCharacter:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsText:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsByte:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsBytes:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsNode:
            return nodeToObject({...block, inner: operand});
        case NodeType.IsCanonicalList:
            return nodeToObject({...block, inner: operand});
        case NodeType.ListLength:
            return nodeToObject({...block, inner: operand});
        case NodeType.Not:
            return nodeToObject({...block, operand});
        case NodeType.QueryAtomsWithConstructor:
            return nodeToObject({...block, constructor: operand});
        case NodeType.QueryAtomsWithProperty:
            return nodeToObject({...block, property: operand});
        case NodeType.QueryConstructions:
            return nodeToObject({...block, constructor: operand});
        case NodeType.PropertiesOf:
            return nodeToObject({...block, inner: operand});
        case NodeType.SetUnwrap:
            return nodeToObject({...block, set: operand});
    }
};
