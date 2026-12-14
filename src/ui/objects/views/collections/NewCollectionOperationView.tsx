import HammerIcon from "@lucide/solid/icons/hammer";
import {createMemo, For} from "solid-js";

import type {EverythingObject} from "@/model";
import {type NewCompositeNode, type NewSetNode, NodeType} from "@/model/nodes";

import AngleBracketIcon from "../../../icons/sets/AngleBracketIcon";
import BraceIcon from "../../../icons/sets/BraceIcon";
import {
    calculateCollectionChildWidthBudgetInPixels,
    LayoutMode,
    defaultLayoutOptions as layoutOptions,
} from "../../layout";
import ObjectView from "../../ObjectView";
import {useObjectSelection, type ObjectSelectionPath} from "../../selection";

/**
 * The shared view for nodes that construct a collection from their children:
 * `NewSet` and `NewComposite`. They differ only in their delimiters and in
 * whether their children are set items or composite properties.
 */
export default (props: {
    readonly node: NewSetNode | NewCompositeNode;
    readonly path: ObjectSelectionPath;
    readonly wholeWidthBudgetInPixels: number;
    readonly layoutMode: LayoutMode;
    readonly setObject?:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
}) => {
    const objectSelection = useObjectSelection();

    const children = () =>
        props.node.type === NodeType.NewSet
            ? props.node.items
            : props.node.properties;

    const withChildren = (
        children: readonly EverythingObject[],
    ): EverythingObject =>
        props.node.type === NodeType.NewSet
            ? {...props.node, items: children}
            : {...props.node, properties: children};

    const childWidthBudget = (hasComma: boolean) =>
        calculateCollectionChildWidthBudgetInPixels(
            props.wholeWidthBudgetInPixels,
            props.layoutMode,
            layoutOptions,
            hasComma,
        );
    const widthWithComma = createMemo(() => childWidthBudget(true));
    const widthWithoutComma = createMemo(() => childWidthBudget(false));

    const leftDelimiter = () =>
        props.node.type === NodeType.NewSet ? (
            <BraceIcon side="left" />
        ) : (
            <AngleBracketIcon side="left" />
        );

    const rightDelimiter = () =>
        props.node.type === NodeType.NewSet ? (
            <BraceIcon side="right" />
        ) : (
            <AngleBracketIcon side="right" />
        );

    const removeNode = () => {
        objectSelection.selectParent();

        props.setObject?.(undefined);
    };

    const replaceWith = (object: EverythingObject) => {
        if (!props.setObject) return;

        objectSelection.selectParent();
        props.setObject(object);
    };

    const changeChild = (
        index: number,
        newObject: EverythingObject | undefined,
    ) => {
        if (!props.setObject) return;

        if (newObject === undefined) {
            if (children().length === 1) {
                // A new-set or new-composite node without children is
                // meaningless, so remove the whole node.
                removeNode();
                return;
            }

            props.setObject(
                withChildren(children().filter((_, i) => i !== index)),
            );

            if (index === children().length - 1) {
                // The selection would point past the last child.
                objectSelection.selectPreviousSibling();
            }
            // Otherwise the selection keeps its index, which now refers to the
            // next child.
        } else {
            props.setObject(
                withChildren(
                    children().map((child, i) =>
                        i === index ? newObject : child,
                    ),
                ),
            );
        }
    };

    return (
        <>
            <div
                class="flex items-center"
                style={{gap: `${layoutOptions.objectView.itemGapInPixels}px`}}
            >
                <HammerIcon />
                {leftDelimiter()}
            </div>
            <For each={children()} keyed={false}>
                {(child, i) => (
                    <span class="flex items-center">
                        <ObjectView
                            indentLeft={props.layoutMode === LayoutMode.Column}
                            parentObjectLayoutMode={props.layoutMode}
                            replaceParentWithThis={
                                props.setObject && (() => replaceWith(child()))
                            }
                            siblingCount={children().length}
                            object={child()}
                            setObject={
                                props.setObject
                                && (newObject => changeChild(i, newObject))
                            }
                            path={[...props.path, i]}
                            widthBudgetInPixels={
                                i < children().length - 1
                                    ? widthWithComma()
                                    : widthWithoutComma()
                            }
                        />
                        {i < children().length - 1 ? "," : ""}
                    </span>
                )}
            </For>
            {rightDelimiter()}
        </>
    );
};
