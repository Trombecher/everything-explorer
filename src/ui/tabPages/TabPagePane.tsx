import {createMemo, Show} from "solid-js";

import {useWorkspaceState} from "@/context";
import type {TabPageId} from "@/state/app";

import EvaluateTabPage from "./evaluate/EvaluateTabPage";
import {tabPagePaneId, tabPageTabId} from "./tabPageElementIds";

/**
 * The visible projection of one tab page.
 *
 * The runtime belongs to the tab page, so this component only has to find the
 * page by its id and pass the runtime to the view.
 */
export default (props: {readonly id: TabPageId}) => {
    const [workspace] = useWorkspaceState();
    const page = createMemo(() => workspace().tabPageById(props.id));

    return (
        <div
            role="tabpanel"
            id={tabPagePaneId(props.id)}
            aria-labelledby={tabPageTabId(props.id)}
            class="flex min-h-0 min-w-0 grow"
        >
            <Show when={page()} keyed>
                {page => <EvaluateTabPage runtime={page.runtime} />}
            </Show>
        </div>
    );
};
