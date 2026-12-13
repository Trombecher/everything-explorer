import {defaultObject, type EverythingObject} from "@/model";

import {createObjectSelectionFocus} from "../../objects/focus";
import {NoObjectAtIndex, ObjectHistory} from "../../objects/history";
import {LayoutMode} from "../../objects/layout";
import ObjectView from "../../objects/ObjectView";
import {ObjectSelectionContext} from "../../objects/selection";
import {handleHistoryKeyDown} from "../../objects/undoRedoKeys";
import WidthMeasurer from "../../reuse/WidthMeasurer";
import {createInitialObject2} from "./fixtures";
import Swatch from "./Swatch";

export default () => {
    const objectHistory = new ObjectHistory([createInitialObject2()]);

    /**
     * The debug history always has one object, so index 0 exists.
     */
    const currentObject = (): EverythingObject => {
        const object = objectHistory.object(0);

        if (object === NoObjectAtIndex) {
            // Proven unreachable: the history is created with exactly one
            // object and every edit replaces index 0.
            throw new Error(
                "there is a bug in the code; invariant `the debug history has one object` is violated",
            );
        }

        return object;
    };

    let focusContainer: HTMLDivElement | undefined;

    createObjectSelectionFocus(
        () => objectHistory.objectSelection,
        () => focusContainer,
    );

    return (
        <div
            class="my-2 min-h-0 w-full min-w-0 grow overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4 corner-superellipse"
            ref={element => (focusContainer = element)}
            tabindex={0}
            onKeyDown={event => handleHistoryKeyDown(event, objectHistory)}
        >
            <WidthMeasurer class="w-full">
                {widthBudgetInPixels => (
                    <ObjectSelectionContext
                        value={objectHistory.objectSelection}
                    >
                        <ObjectView
                            indentLeft={false}
                            siblingCount={1}
                            object={currentObject()}
                            setObject={newObject => {
                                const result = objectHistory.pushObject(
                                    0,
                                    newObject ?? defaultObject,
                                );

                                if (result === NoObjectAtIndex) {
                                    // Proven unreachable: see `currentObject`.
                                    throw new Error(
                                        "there is a bug in the code; invariant `the debug history has one object` is violated",
                                    );
                                }
                            }}
                            path={[]}
                            widthBudgetInPixels={widthBudgetInPixels()}
                            replaceParentWithThis={undefined}
                            parentObjectLayoutMode={LayoutMode.Row}
                        />
                    </ObjectSelectionContext>
                )}
            </WidthMeasurer>
            <Swatch />
        </div>
    );
};
