import {createMemo, Show} from "solid-js";

import {useTabPagesOfActiveConnection} from "@/context";
import type {TabPageIndex} from "@/state/app";

import EvaluateTabPage from "./evaluate/EvaluateTabPage";
import {tabPagePaneId, tabPageTabId} from "./tabPageElementIds";

/**
 * The visible projection of one tab page.
 *
 * The runtime belongs to the tab page, so this component only has to find the
 * page by its index and pass the runtime to the view.
 */
export default (props: {readonly index: TabPageIndex}) => {
    const tabPages = useTabPagesOfActiveConnection();
    const page = createMemo(() => tabPages()[props.index]);

    return (
        <div
            role="tabpanel"
            id={tabPagePaneId(props.index)}
            aria-labelledby={tabPageTabId(props.index)}
            class="flex min-h-0 min-w-0 grow"
        >
            <Show when={page()} keyed>
                {page => <EvaluateTabPage runtime={page.runtime} />}
            </Show>
        </div>
    );
};
