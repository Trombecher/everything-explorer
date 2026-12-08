import type {EverythingObject, EverythingSet} from "@/model";
import type {DeepReadonly} from "@/util";

import type {ObjectSelectionPath} from "../../selection";
import CollectionObjectView from "./CollectionObjectView";

export default (props: {
    readonly set: EverythingSet;
    readonly setSet:
        | ((newSet: EverythingObject | undefined) => void)
        | undefined;
    readonly path: DeepReadonly<ObjectSelectionPath>;

    readonly widthBudgetInPixels: number;
}) => (
    <CollectionObjectView
        collection={props.set}
        setCollection={props.setSet}
        path={props.path}
        widthBudgetInPixels={props.widthBudgetInPixels}
    />
);
