import {dynamicComponent} from "solid-js";

import {defaultObject, type EverythingObject} from "@/model";

import {useLayoutOptions} from "../../atoms/atomNames";
import {
    BlockIcon,
    operandOf,
    withOperand,
    type UnaryOperationBlock,
} from "../../blocks/unaryOperationAccessors";
import {
    calculateLayoutModeOfObject,
    calculateUnaryOperationOperandWidthBudgetInPixels,
} from "../../layout";
import ObjectView from "../../ObjectView";
import {useObjectSelection, type ObjectSelectionPath} from "../../selection";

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
        calculateLayoutModeOfObject(
            props.block,
            props.wholeWidthBudgetInPixels,
            layoutOptions,
        );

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
                widthBudgetInPixels={calculateUnaryOperationOperandWidthBudgetInPixels(
                    props.block.type,
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                )}
            />
        </>
    );
};
