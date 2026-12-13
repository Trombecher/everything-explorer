import type {EverythingObject} from "@/model";
import type {DeepReadonly} from "@/util";

import {LayoutMode} from "../objects/layout";
import ObjectView, {ObjectViewPreviewContext} from "../objects/ObjectView";
import {
    createLocalObjectSelectionHandle,
    ObjectSelection,
    ObjectSelectionContext,
} from "../objects/selection";
import WidthMeasurer from "../reuse/WidthMeasurer";

export default (props: {readonly object: DeepReadonly<EverythingObject>}) => {
    // The stored representation is rendered exactly as it was copied, with no
    // normalization: the preview must show the object that a paste inserts.
    //
    // A selection that never matches a rendered path. Together with the
    // non-interactive object views, this keeps a preview from becoming an
    // editable object while still allowing its text to be selected.
    const selection = createLocalObjectSelectionHandle(
        ObjectSelection.nonMatching(),
    );

    return (
        <div class="overflow-hidden rounded-xl">
            <WidthMeasurer class="min-w-0">
                {widthBudgetInPixels => (
                    <ObjectViewPreviewContext value={true}>
                        <ObjectSelectionContext value={selection}>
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
                        </ObjectSelectionContext>
                    </ObjectViewPreviewContext>
                )}
            </WidthMeasurer>
        </div>
    );
};
