import QuoteIcon from "@lucide/solid/icons/quote";

import {defaultObject, type EverythingObject} from "@/model";
import {nodeToObject, type LiteralNode} from "@/model/nodes";
import type {DeepReadonly} from "@/util";

import {useLayoutOptions} from "../../atoms/atomNames";
import {
    calculateLiteralNodeInnerObjectWidthBudgetInPixels,
    LayoutMode,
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
    readonly layoutMode: LayoutMode;
}) => {
    const objectSelection = useObjectSelection();
    const layoutOptions = useLayoutOptions();

    return (
        <>
            <QuoteIcon />
            <ObjectView
                indentLeft={false}
                parentObjectLayoutMode={props.layoutMode}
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
                        props.setObject?.(
                            nodeToObject({
                                ...props.node,
                                object: newObject ?? defaultObject,
                            }),
                        );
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
