import {defaultObject, ObjectType, type EverythingObject} from "@/model";
import {NodeType, nodeToObject, NotANode, objectToNode} from "@/model/nodes";

import {objectToBlock} from "../blocks";
import {childCountOfBlock, LayoutMode} from "../layout";
import type {ObjectSelectionHandle} from "../selection";
import {insertObjectForShortcut, isInsertionShortcut} from "./insertObject";
import {
    isQueryNode,
    queryNodeVariants,
    retypeQueryNode,
} from "./queryNodeVariants";
import {
    NoRetainedChild,
    RemoveObject,
    replaceWithRetainedChild,
} from "./replaceWithRetainedChild";

const isQueryVariantKey = (key: string): boolean =>
    key.length === 1 && key >= "1" && key <= "9";

/**
 * Focuses and selects the first input inside the object view. The input is
 * queried asynchronously because the object may have just been replaced.
 */
const focusFirstInput = (container: HTMLElement) => {
    queueMicrotask(() => {
        const input = container.querySelector("input");

        if (input) {
            input.focus();
            input.select();
        }
    });
};

const isHandledKey = (key: string): boolean =>
    key === "ArrowUp"
    || key === "ArrowDown"
    || key === "ArrowRight"
    || key === "ArrowLeft"
    || key === "Enter"
    || key === "Backspace"
    || key === "Delete"
    || isQueryVariantKey(key)
    || isInsertionShortcut(key);

export const handleKeyDown = (options: {
    readonly event: KeyboardEvent & {
        readonly currentTarget: HTMLDivElement;
        readonly target: Element;
    };
    readonly objectSelection: ObjectSelectionHandle;
    readonly siblingCount: number;
    readonly object: EverythingObject;
    readonly setObject:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
    readonly replaceParentWithThis: (() => void) | undefined;
    readonly parentObjectLayoutMode: LayoutMode;
    readonly leftArrowSiblingIndex: number | undefined;
}) => {
    if (
        options.event.target.tagName === "INPUT"
        || options.event.target !== options.event.currentTarget
        // Do not consume shortcuts of the browser or the OS.
        || options.event.ctrlKey
        || options.event.metaKey
        || options.event.altKey
        // Do not consume keys we have no use for (Tab, F5, ...).
        || !isHandledKey(options.event.key)
    )
        return;

    options.event.preventDefault();

    if (options.event.key === "ArrowUp") {
        if (options.parentObjectLayoutMode === LayoutMode.Column) {
            options.objectSelection.selectPreviousSibling();
        }
    } else if (options.event.key === "ArrowDown") {
        if (options.parentObjectLayoutMode === LayoutMode.Column) {
            options.objectSelection.selectNextSibling(options.siblingCount);
        }
    } else if (options.event.key === "ArrowRight") {
        if (options.event.shiftKey) {
            const childCount = childCountOfBlock(objectToBlock(options.object));

            if (childCount > 0) options.objectSelection.selectChild("previous");
        } else if (options.parentObjectLayoutMode === LayoutMode.Row) {
            options.objectSelection.selectNextSibling(options.siblingCount);
        }
    } else if (options.event.key === "ArrowLeft") {
        if (options.event.shiftKey) {
            options.objectSelection.selectParent();
        } else if (options.leftArrowSiblingIndex !== undefined) {
            // The sibling layout of this object is not simply row or column,
            // so the block tells us which sibling the left arrow selects.
            options.objectSelection.selectSibling(
                options.leftArrowSiblingIndex,
            );
        } else if (options.parentObjectLayoutMode === LayoutMode.Row) {
            // Only allow left sibling selection if the layout mode is Row.
            options.objectSelection.selectPreviousSibling();
        }
    } else if (options.event.key === "Enter") {
        if (!options.setObject) return;

        // Try to add a new default object to a collection.

        const node = objectToNode(options.object);

        if (node !== NotANode && node.type === NodeType.NewSet) {
            options.setObject(
                nodeToObject({...node, items: [...node.items, defaultObject]}),
            );

            options.objectSelection.selectChild(node.items.length);
        } else if (node !== NotANode && node.type === NodeType.NewComposite) {
            options.setObject(
                nodeToObject({
                    ...node,
                    properties: [...node.properties, defaultObject],
                }),
            );

            options.objectSelection.selectChild(node.properties.length);
        } else if (
            options.object.type === ObjectType.Composite
            || options.object.type === ObjectType.Set
        ) {
            if (options.object.type === ObjectType.Composite) {
                options.setObject({
                    type: ObjectType.Composite,
                    properties: [...options.object.properties, defaultObject],
                });

                options.objectSelection.selectChild(
                    options.object.properties.length,
                );
            } else {
                options.setObject({
                    type: ObjectType.Set,
                    items: [...options.object.items, defaultObject],
                });

                options.objectSelection.selectChild(
                    options.object.items.length,
                );
            }
        } else if (
            options.object.type === ObjectType.Atom
            || options.object.type === ObjectType.Integer
            || options.object.type === ObjectType.Text
            || options.object.type === ObjectType.Character
            || options.object.type === ObjectType.Byte
        ) {
            focusFirstInput(options.event.currentTarget);
        }
    } else if (options.event.key === "Backspace" && !options.event.shiftKey) {
        // Replace parent with this object.

        options.replaceParentWithThis?.();
    } else if (options.event.key === "Delete") {
        // Delete only the selected object. A collection drops the child and
        // every other parent replaces the object with the empty composite, so
        // deleting never removes the surrounding chain of nodes.

        options.setObject?.(undefined);
    } else if (options.event.key === "Backspace") {
        if (!options.setObject) return;

        // Delete object but retain a child if possible.

        const replacement = replaceWithRetainedChild(options.object);

        if (replacement === NoRetainedChild) return;

        if (replacement === RemoveObject) {
            options.setObject(undefined);
            return;
        }

        options.setObject(replacement);
    } else if (isQueryVariantKey(options.event.key)) {
        if (!options.setObject) return;

        const node = objectToNode(options.object);

        if (node === NotANode || !isQueryNode(node)) return;

        const variant = queryNodeVariants[Number(options.event.key) - 1];

        if (variant === undefined || variant === node.type) return;

        options.setObject(nodeToObject(retypeQueryNode(node, variant)));
    } else {
        const insertion = insertObjectForShortcut(
            options.event.key,
            options.object,
        );

        if (insertion === undefined || !options.setObject) return;

        options.setObject(insertion.object);

        if (insertion.selectChild !== undefined) {
            options.objectSelection.selectChild(insertion.selectChild);
        }

        if (insertion.focusFirstInput) {
            focusFirstInput(options.event.currentTarget);
        }
    }
};
