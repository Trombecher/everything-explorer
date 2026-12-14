import {dynamicComponent} from "solid-js";

import {defaultObject, type EverythingObject} from "@/model";

import {
    calculateUnaryOperationOperandWidthBudgetInPixels,
    LayoutMode,
    defaultLayoutOptions as layoutOptions,
} from "../../layout";
import ObjectView from "../../ObjectView";
import {
    operandOf,
    unaryOperationIcon,
    withOperand,
    type UnaryOperation,
} from "../../operations/unaryOperation";
import {useObjectSelection, type ObjectSelectionPath} from "../../selection";

export default (props: {
    readonly operation: UnaryOperation;
    readonly path: ObjectSelectionPath;
    readonly wholeWidthBudgetInPixels: number;
    readonly setObject?:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
}) => {
    const objectSelection = useObjectSelection();

    const Icon = dynamicComponent(
        () => unaryOperationIcon[props.operation.type],
    );

    const operand = () => operandOf(props.operation);

    return (
        <>
            <Icon />
            <ObjectView
                indentLeft={false}
                parentObjectLayoutMode={LayoutMode.Row}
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
                                props.operation,
                                newOperand ?? defaultObject,
                            ),
                        );
                    })
                }
                path={[...props.path, 0]}
                widthBudgetInPixels={calculateUnaryOperationOperandWidthBudgetInPixels(
                    props.operation.type,
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                )}
            />
        </>
    );
};
