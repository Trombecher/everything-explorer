import {createMemo, For} from "solid-js";

import {
    defaultObject,
    type EverythingComposite,
    type EverythingObject,
    type EverythingSet,
    ObjectType,
} from "@/model";
import type {DeepReadonly} from "@/util";

import AngleBracketIcon from "../../../icons/sets/AngleBracketIcon";
import BraceIcon from "../../../icons/sets/BraceIcon";
import {
    calculateCollectionChildWidthBudgetInPixels,
    LayoutMode,
    defaultLayoutOptions as layoutOptions,
} from "../../layout";
import ObjectView from "../../ObjectView";
import type {ObjectSelectionPath} from "../../selection";
import {useObjectSelection} from "../../selection";

export default (props: {
    readonly collection: EverythingComposite | EverythingSet;
    readonly setCollection:
        | ((newCollection: EverythingObject | undefined) => void)
        | undefined;
    readonly path: DeepReadonly<ObjectSelectionPath>;

    readonly widthBudgetInPixels: number;
    readonly layoutMode: LayoutMode;
}) => {
    const objectSelection = useObjectSelection();

    const objects = () =>
        props.collection.type === ObjectType.Composite
            ? props.collection.properties
            : props.collection.items;

    const withObjects = (
        objects: readonly EverythingObject[],
    ): EverythingObject => {
        // An empty set is the empty composite. Keeping the composite
        // representation ensures that deleting the last child leaves an object
        // that can be edited into an arbitrary composite.
        if (objects.length === 0) return {...defaultObject};

        return props.collection.type === ObjectType.Composite
            ? {type: ObjectType.Composite, properties: objects}
            : {type: ObjectType.Set, items: objects};
    };

    const childWidthBudget = (hasComma: boolean) =>
        calculateCollectionChildWidthBudgetInPixels(
            props.widthBudgetInPixels,
            props.layoutMode,
            layoutOptions,
            hasComma,
        );
    const widthWithComma = createMemo(() => childWidthBudget(true));
    const widthWithoutComma = createMemo(() => childWidthBudget(false));

    const leftDelimiter = () =>
        props.collection.type === ObjectType.Composite ? (
            <AngleBracketIcon side="left" />
        ) : (
            <BraceIcon side="left" />
        );

    const rightDelimiter = () =>
        props.collection.type === ObjectType.Composite ? (
            <AngleBracketIcon side="right" />
        ) : (
            <BraceIcon side="right" />
        );

    return (
        <>
            {leftDelimiter()}
            <For each={objects()} keyed={false}>
                {(object, i) => (
                    <span class="flex items-center">
                        <ObjectView
                            indentLeft={props.layoutMode === LayoutMode.Column}
                            parentObjectLayoutMode={props.layoutMode}
                            replaceParentWithThis={
                                props.setCollection
                                && (() => {
                                    if (!props.setCollection) return;

                                    objectSelection.selectParent();
                                    props.setCollection(object());
                                })
                            }
                            object={object()}
                            siblingCount={objects().length}
                            setObject={
                                props.setCollection
                                && (newObject => {
                                    if (newObject === undefined) {
                                        const isOnlyObject =
                                            objects().length === 1;
                                        const isLastObject =
                                            i === objects().length - 1;

                                        props.setCollection?.(
                                            withObjects(
                                                objects().filter(
                                                    (_, j) => i !== j,
                                                ),
                                            ),
                                        );

                                        if (isOnlyObject) {
                                            // The collection becomes empty, so
                                            // the object selection is invalid.
                                            objectSelection.selectParent();
                                        } else if (isLastObject) {
                                            // The selection would point past
                                            // the last object.
                                            objectSelection.selectPreviousSibling();
                                        }
                                        // Otherwise the selection keeps its
                                        // index, which now refers to the next
                                        // object.
                                    } else {
                                        // Change object
                                        props.setCollection?.(
                                            withObjects(
                                                objects().map((object, j) =>
                                                    i !== j
                                                        ? object
                                                        : newObject,
                                                ),
                                            ),
                                        );
                                    }
                                })
                            }
                            path={[...props.path, i]}
                            widthBudgetInPixels={
                                i < objects().length - 1
                                    ? widthWithComma()
                                    : widthWithoutComma()
                            }
                        />
                        {i < objects().length - 1 ? "," : ""}
                    </span>
                )}
            </For>
            {rightDelimiter()}
        </>
    );
};
