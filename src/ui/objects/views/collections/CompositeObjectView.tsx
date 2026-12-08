import type {EverythingComposite, EverythingObject} from "@/model";
import type {DeepReadonly} from "@/util";

import type {ObjectSelectionPath} from "../../selection";
import CollectionObjectView from "./CollectionObjectView";

export default (props: {
    readonly composite: EverythingComposite;
    readonly setComposite:
        | ((newComposite: EverythingObject | undefined) => void)
        | undefined;
    readonly path: DeepReadonly<ObjectSelectionPath>;

    readonly widthBudgetInPixels: number;
}) => (
    <CollectionObjectView
        collection={props.composite}
        setCollection={props.setComposite}
        path={props.path}
        widthBudgetInPixels={props.widthBudgetInPixels}
    />
);
