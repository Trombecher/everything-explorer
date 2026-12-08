import {dynamicComponent} from "solid-js";

import {defaultObject, type EverythingObject} from "@/model";
import {
    nodeToObject,
    NodeType,
    type CompositeFromSetNode,
    type ConstructionConstructorNode,
    type ConstructionValueNode,
    type HasASetItemNode,
    type IsAtomNode,
    type IsConstructionNode,
    type IsCompositeNode,
    type IsIntegerNode,
    type IsCharacterNode,
    type IsTextNode,
    type IsByteNode,
    type IsBytesNode,
    type IsCanonicalListNode,
    type IsNodeNode,
    type ListLengthNode,
    type NotNode,
    type QueryAtomsWithConstructorNode,
    type QueryAtomsWithPropertyNode,
    type QueryConstructionsNode,
    type SetUnwrapNode,
    type PropertiesOfNode,
} from "@/model/nodes";

import AtomsWithConstructorIcon from "../../../icons/atoms/AtomsWithConstructorIcon";
import AtomsWithPropertyIcon from "../../../icons/atoms/AtomsWithPropertyIcon";
import IsAtomIcon from "../../../icons/atoms/IsAtomIcon";
import ConstructionConstructorIcon from "../../../icons/constructions/ConstructionConstructorIcon";
import ConstructionValueIcon from "../../../icons/constructions/ConstructionValueIcon";
import IsConstructionIcon from "../../../icons/constructions/IsConstructionIcon";
import NotIcon from "../../../icons/math/NotIcon";
import HasASetItemIcon from "../../../icons/query/HasASetItemIcon";
import QueryConstructionsIcon from "../../../icons/query/QueryConstructionsIcon";
import SearchValuesIcon from "../../../icons/query/SearchValuesIcon";
import CompositeFromSetIcon from "../../../icons/sets/CompositeFromSetIcon";
import IsCompositeIcon from "../../../icons/sets/IsCompositeIcon";
import IsNodeIcon from "../../../icons/sets/IsNodeIcon";
import ListLengthIcon from "../../../icons/sets/ListLengthIcon";
import UnwrapIcon from "../../../icons/sets/UnwrapIcon";
import IsByteIcon from "../../../icons/types/IsByteIcon";
import IsBytesIcon from "../../../icons/types/IsBytesIcon";
import IsCanonicalListIcon from "../../../icons/types/IsCanonicalListIcon";
import IsCharacterIcon from "../../../icons/types/IsCharacterIcon";
import IsIntegerIcon from "../../../icons/types/IsIntegerIcon";
import IsTextIcon from "../../../icons/types/IsTextIcon";
import {useLayoutOptions} from "../../atomNames";
import {
    calculateCompositeFromSetNodeOperandWidthBudgetInPixels,
    calculateLayoutModeOfBlock,
    calculateConstructionConstructorNodeOperandWidthBudgetInPixels,
    calculateConstructionValueNodeOperandWidthBudgetInPixels,
    calculateHasASetItemNodeOperandWidthBudgetInPixels,
    calculateIsAtomNodeOperandWidthBudgetInPixels,
    calculateIsConstructionNodeOperandWidthBudgetInPixels,
    calculateIsCompositeNodeOperandWidthBudgetInPixels,
    calculateIsIntegerNodeOperandWidthBudgetInPixels,
    calculateIsCharacterNodeOperandWidthBudgetInPixels,
    calculateIsTextNodeOperandWidthBudgetInPixels,
    calculateIsByteNodeOperandWidthBudgetInPixels,
    calculateIsBytesNodeOperandWidthBudgetInPixels,
    calculateIsCanonicalListNodeOperandWidthBudgetInPixels,
    calculateIsNodeNodeOperandWidthBudgetInPixels,
    calculateListLengthNodeOperandWidthBudgetInPixels,
    calculateNotNodeOperandWidthBudgetInPixels,
    calculateQueryAtomsWithConstructorNodeOperandWidthBudgetInPixels,
    calculateQueryAtomsWithPropertyNodeOperandWidthBudgetInPixels,
    calculateQueryConstructionsNodeOperandWidthBudgetInPixels,
    calculateSetUnwrapNodeOperandWidthBudgetInPixels,
    calculatePropertiesOfNodeOperandWidthBudgetInPixels,
} from "../../layout";
import ObjectView from "../../ObjectView";
import {useObjectSelection, type ObjectSelectionPath} from "../../selection";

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

const BlockIcon = {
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

const operandOf = (block: UnaryOperationBlock): EverythingObject => {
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

const withOperand = (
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

export default (props: {
    readonly block: UnaryOperationBlock;
    readonly path: ObjectSelectionPath;
    readonly wholeWidthBudgetInPixels: number;
    readonly setObject?:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
}) => {
    const objectSelection = useObjectSelection();
    const layoutOptions = useLayoutOptions();

    const Icon = dynamicComponent(() => BlockIcon[props.block.type]);

    const operand = () => operandOf(props.block);

    const layoutMode = () =>
        calculateLayoutModeOfBlock(
            props.block,
            props.wholeWidthBudgetInPixels,
            layoutOptions,
        );

    const operandWidthBudgetInPixels = () => {
        switch (props.block.type) {
            case NodeType.CompositeFromSet:
                return calculateCompositeFromSetNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.ConstructionConstructor:
                return calculateConstructionConstructorNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.ConstructionValue:
                return calculateConstructionValueNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.HasASetItem:
                return calculateHasASetItemNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsAtom:
                return calculateIsAtomNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsConstruction:
                return calculateIsConstructionNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsComposite:
                return calculateIsCompositeNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsInteger:
                return calculateIsIntegerNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsCharacter:
                return calculateIsCharacterNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsText:
                return calculateIsTextNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsByte:
                return calculateIsByteNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsBytes:
                return calculateIsBytesNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsNode:
                return calculateIsNodeNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.IsCanonicalList:
                return calculateIsCanonicalListNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.ListLength:
                return calculateListLengthNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.Not:
                return calculateNotNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.QueryAtomsWithProperty:
                return calculateQueryAtomsWithPropertyNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.QueryAtomsWithConstructor:
                return calculateQueryAtomsWithConstructorNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.QueryConstructions:
                return calculateQueryConstructionsNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.PropertiesOf:
                return calculatePropertiesOfNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
            case NodeType.SetUnwrap:
                return calculateSetUnwrapNodeOperandWidthBudgetInPixels(
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                );
        }
    };

    return (
        <>
            <Icon />
            <ObjectView
                indentLeft={false}
                parentObjectLayoutMode={layoutMode()}
                replaceParentWithThis={
                    props.setObject
                    && (() => {
                        if (!props.setObject) return;

                        objectSelection.selectParent();
                        props.setObject(operand());
                    })
                }
                siblingCount={1}
                object={operand()}
                setObject={
                    props.setObject
                    && (newOperand => {
                        // Deleting the operand replaces it with the empty
                        // object instead of removing the unary node, so the
                        // surrounding chain stays intact.
                        props.setObject?.(
                            withOperand(
                                props.block,
                                newOperand ?? defaultObject,
                            ),
                        );
                    })
                }
                path={[...props.path, 0]}
                widthBudgetInPixels={operandWidthBudgetInPixels()}
            />
        </>
    );
};
