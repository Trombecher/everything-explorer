import QuoteIcon from "@lucide/solid/icons/quote";

import {defaultObject, type EverythingObject} from "@/model";
import {type LiteralNode} from "@/model/nodes";
import type {DeepReadonly} from "@/util";

import {
    calculateLiteralNodeInnerObjectWidthBudgetInPixels,
    LayoutMode,
    defaultLayoutOptions as layoutOptions,
} from "../../layout";
import ObjectView from "../../ObjectView";
import {useObjectSelection, type ObjectSelectionPath} from "../../selection";

export default (props: {
    readonly node: LiteralNode;
    readonly path: DeepReadonly<ObjectSelectionPath>;
    readonly setObject:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
    readonly widthBudgetInPixels: number;
}) => {
    const objectSelection = useObjectSelection();

    return (
        <>
            <QuoteIcon />
            <ObjectView
                indentLeft={false}
                parentObjectLayoutMode={LayoutMode.Row}
                replaceParentWithThis={
                    props.setObject
                    && (() => {
                        if (!props.setObject) return;

                        objectSelection.selectParent();
                        props.setObject?.(props.node.object);
                    })
                }
                siblingCount={1}
                object={props.node.object}
                setObject={
                    props.setObject
                    && (newObject => {
                        // Deleting the inner object replaces it with the empty
                        // object instead of removing the literal.
                        props.setObject?.({
                            ...props.node,
                            object: newObject ?? defaultObject,
                        });
                    })
                }
                path={[...props.path, 0]}
                widthBudgetInPixels={calculateLiteralNodeInnerObjectWidthBudgetInPixels(
                    props.widthBudgetInPixels,
                    layoutOptions,
                )}
            />
        </>
    );
};
