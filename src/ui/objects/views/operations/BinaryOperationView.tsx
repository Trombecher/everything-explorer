import {dynamicComponent} from "solid-js";

import {defaultObject, type EverythingObject} from "@/model";

import {useLayoutOptions} from "../../atoms/atomNames";
import {
    binaryOperationSlotWidthBudgetInPixels,
    calculateLayoutModeOfObject,
} from "../../layout";
import ObjectView from "../../ObjectView";
import {
    binaryOperationIcon,
    binaryOperationPrefixIconOf,
    firstOf,
    secondOf,
    withFirst,
    withSecond,
    type BinaryOperation,
} from "../../operations/binaryOperation";
import {useObjectSelection, type ObjectSelectionPath} from "../../selection";

export default (props: {
    readonly operation: BinaryOperation;
    readonly path: ObjectSelectionPath;
    readonly wholeWidthBudgetInPixels: number;
    readonly setObject?: ((newObject: EverythingObject) => void) | undefined;
}) => {
    const objectSelection = useObjectSelection();
    const layoutOptions = useLayoutOptions();

    const PrefixIcon = dynamicComponent(() =>
        binaryOperationPrefixIconOf(props.operation),
    );
    const Icon = dynamicComponent(
        () => binaryOperationIcon[props.operation.type],
    );

    const first = () => firstOf(props.operation);
    const second = () => secondOf(props.operation);

    const layoutMode = () =>
        calculateLayoutModeOfObject(
            props.operation,
            props.wholeWidthBudgetInPixels,
            layoutOptions,
        );

    return (
        <>
            <PrefixIcon />
            <ObjectView
                indentLeft={false}
                parentObjectLayoutMode={layoutMode()}
                replaceParentWithThis={
                    props.setObject
                    && (() => {
                        if (!props.setObject) return;

                        objectSelection.selectParent();
                        props.setObject(first());
                    })
                }
                siblingCount={2}
                object={first()}
                setObject={
                    props.setObject
                    && (newFirst => {
                        // Deleting the operand replaces it with the empty
                        // object instead of removing the binary node.
                        props.setObject?.(
                            withFirst(
                                props.operation,
                                newFirst ?? defaultObject,
                            ),
                        );
                    })
                }
                path={[...props.path, 0]}
                widthBudgetInPixels={binaryOperationSlotWidthBudgetInPixels(
                    layoutMode(),
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                )}
            />
            <Icon />
            <ObjectView
                indentLeft={false}
                parentObjectLayoutMode={layoutMode()}
                replaceParentWithThis={
                    props.setObject
                    && (() => {
                        if (!props.setObject) return;

                        objectSelection.selectParent();
                        props.setObject(second());
                    })
                }
                siblingCount={2}
                object={second()}
                setObject={
                    props.setObject
                    && (newSecond => {
                        // Deleting the operand replaces it with the empty
                        // object instead of removing the binary node.
                        props.setObject?.(
                            withSecond(
                                props.operation,
                                newSecond ?? defaultObject,
                            ),
                        );
                    })
                }
                path={[...props.path, 1]}
                widthBudgetInPixels={binaryOperationSlotWidthBudgetInPixels(
                    layoutMode(),
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                )}
            />
        </>
    );
};
