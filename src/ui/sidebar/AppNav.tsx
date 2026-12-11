import {For} from "solid-js";

import {
    type FixedPageType,
    fixedPageDescriptors,
    fixedPageOrder,
    PageType,
} from "@/state/app";

import FixedPageButton from "./FixedPageButton";

const globalPages: readonly FixedPageType[] = fixedPageOrder.filter(
    page =>
        page !== PageType.Home
        && !fixedPageDescriptors[page].requiresConnection,
);

export default (props: {readonly compact?: boolean}) => (
    <div class="flex shrink-0 flex-col gap-0.5">
        <For each={globalPages}>
            {page => <FixedPageButton compact={props.compact} page={page} />}
        </For>
    </div>
);
