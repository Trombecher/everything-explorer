import {createSignal} from "solid-js";

import type {EverythingObject} from "@/model";
import type {DeepReadonly} from "@/util";

import {LayoutMode} from "../objects/layout";
import ObjectView, {ObjectViewPreviewContext} from "../objects/ObjectView";
import {
    ObjectSelection,
    ObjectSelectionContext,
    type ObjectSelectionPathInfo,
} from "../objects/selection";
import WidthMeasurer from "../reuse/WidthMeasurer";

/**
 * A selection that never matches a rendered path. Together with the
 * non-interactive object views, this keeps a preview from becoming an editable
 * object while still allowing its text to be selected.
 */
const nonMatchingSelection: ObjectSelectionPathInfo = {
    path: [],
    effectiveLength: 1,
};

export default (props: {object: DeepReadonly<EverythingObject>}) => {
    const [pathInfo, setPathInfo] = createSignal(nonMatchingSelection);
    const selection = new ObjectSelection(pathInfo, setPathInfo);

    return (
        <div class="overflow-hidden rounded-xl">
            <WidthMeasurer class="min-w-0">
                {widthBudgetInPixels => (
                    <ObjectViewPreviewContext.Provider value={true}>
                        <ObjectSelectionContext.Provider value={selection}>
                            <ObjectView
                                indentLeft={false}
                                siblingCount={1}
                                object={props.object}
                                setObject={undefined}
                                path={[]}
                                widthBudgetInPixels={widthBudgetInPixels()}
                                replaceParentWithThis={undefined}
                                parentObjectLayoutMode={LayoutMode.Row}
                            />
                        </ObjectSelectionContext.Provider>
                    </ObjectViewPreviewContext.Provider>
                )}
            </WidthMeasurer>
        </div>
    );
};
