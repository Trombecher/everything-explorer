import {defaultObject, type EverythingObject} from "@/model";
import {nodeToObject, type FunctionNode} from "@/model/nodes";
import type {DeepReadonly} from "@/util";

import MapsToIcon from "../../../icons/math/MapsToIcon";
import {useLayoutOptions} from "../../atoms/atomNames";
import {
    useEnclosingFunctions,
    EnclosingFunctionsContext,
} from "../../enclosingFunctions";
import {
    calculateFunctionBodyWidthBudgetInPixels,
    LayoutMode,
} from "../../layout";
import ObjectView from "../../ObjectView";
import {useObjectSelection, type ObjectSelectionPath} from "../../selection";
import ParameterNameField from "./ParameterNameField";

export default (props: {
    readonly node: FunctionNode;
    readonly path: DeepReadonly<ObjectSelectionPath>;
    readonly setObject:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
    readonly widthBudgetInPixels: number;
    /**
     * The layout mode of the function block itself.
     */
    readonly layoutMode: LayoutMode;
}) => {
    const objectSelection = useObjectSelection();
    const layoutOptions = useLayoutOptions();
    const outerEnclosingFunctions = useEnclosingFunctions();

    const enclosingFunctionsForBody = () => [
        {parameterName: props.node.parameterName},
        ...outerEnclosingFunctions(),
    ];

    return (
        <>
            <div
                class="flex items-center"
                style={{gap: `${layoutOptions.block.itemGapInPixels}px`}}
            >
                <ParameterNameField
                    name={props.node.parameterName}
                    setName={
                        props.setObject
                        && (newName => {
                            props.setObject?.(
                                nodeToObject({
                                    ...props.node,
                                    parameterName: newName,
                                }),
                            );
                        })
                    }
                />
                <MapsToIcon />
            </div>
            <EnclosingFunctionsContext value={enclosingFunctionsForBody}>
                <ObjectView
                    indentLeft={props.layoutMode === LayoutMode.Column}
                    parentObjectLayoutMode={props.layoutMode}
                    replaceParentWithThis={
                        props.setObject
                        && (() => {
                            if (!props.setObject) return;

                            objectSelection.selectParent();
                            props.setObject(props.node.body);
                        })
                    }
                    siblingCount={1}
                    object={props.node.body}
                    setObject={
                        props.setObject
                        && (newBody => {
                            // Deleting the body replaces it with the empty
                            // object instead of removing the function.
                            props.setObject?.(
                                nodeToObject({
                                    ...props.node,
                                    body: newBody ?? defaultObject,
                                }),
                            );
                        })
                    }
                    path={[...props.path, 0]}
                    widthBudgetInPixels={calculateFunctionBodyWidthBudgetInPixels(
                        props.widthBudgetInPixels,
                        props.layoutMode,
                        layoutOptions,
                    )}
                />
            </EnclosingFunctionsContext>
        </>
    );
};
