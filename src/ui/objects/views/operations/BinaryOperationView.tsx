import {dynamicComponent} from "solid-js";

import {defaultObject, type EverythingObject} from "@/model";

import {useLayoutOptions} from "../../atoms/atomNames";
import {
    BinaryOperationBlock,
    BlockIcon,
    changeBlockFirst,
    changeBlockSecond,
    getFirst,
    getSecond,
    prefixIconOf,
} from "../../blocks/binaryOperationAccessors";
import {
    binaryBlockSlotWidthBudgetInPixels,
    calculateLayoutModeOfObject,
} from "../../layout";
import ObjectView from "../../ObjectView";
import {useObjectSelection, type ObjectSelectionPath} from "../../selection";

export default (props: {
    readonly block: BinaryOperationBlock;
    readonly path: ObjectSelectionPath;
    readonly wholeWidthBudgetInPixels: number;
    readonly setObject?: ((newObject: EverythingObject) => void) | undefined;
}) => {
    const objectSelection = useObjectSelection();
    const layoutOptions = useLayoutOptions();

    const PrefixIcon = dynamicComponent(() => prefixIconOf(props.block));
    const Icon = dynamicComponent(() => BlockIcon[props.block.type]);

    const first = () => getFirst(props.block);
    const second = () => getSecond(props.block);

    const layoutMode = () =>
        calculateLayoutModeOfObject(
            props.block,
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
                            changeBlockFirst(
                                props.block,
                                newFirst ?? defaultObject,
                            ),
                        );
                    })
                }
                path={[...props.path, 0]}
                widthBudgetInPixels={binaryBlockSlotWidthBudgetInPixels(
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
                            changeBlockSecond(
                                props.block,
                                newSecond ?? defaultObject,
                            ),
                        );
                    })
                }
                path={[...props.path, 1]}
                widthBudgetInPixels={binaryBlockSlotWidthBudgetInPixels(
                    layoutMode(),
                    props.wholeWidthBudgetInPixels,
                    layoutOptions,
                )}
            />
        </>
    );
};
