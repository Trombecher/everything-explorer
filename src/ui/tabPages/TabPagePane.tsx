import {createMemo, Match, Switch, untrack} from "solid-js";

import {useActiveConnectionClient, useWorkspaceState} from "@/context";
import type {TabPageId} from "@/state/app";
import {TabPageKind} from "@/state/common";

import EvaluateTabPage from "./evaluate/EvaluateTabPage";
import {tabPagePaneId, tabPageTabId} from "./tabPageElementIds";
import {useTabPageRuntimes} from "./tabPageRuntimes";

/**
 * The visible projection of one tab page.
 *
 * The initial payload is captured once when the pane mounts. Editing the
 * expression replaces the tab page payload but keeps the tab page id, so it
 * must not re-seed the runtime history. Only the id and the client identity are
 * tracked: a client change swaps the runtime, while an expression edit does
 * not.
 */
export default (props: {readonly id: TabPageId}) => {
    const [workspace] = useWorkspaceState();
    const connectionClient = useActiveConnectionClient();
    const runtimes = useTabPageRuntimes();

    const initial = untrack(() => workspace().tabPageById(props.id)?.payload);

    const runtime = createMemo(() => {
        const client = connectionClient();
        if (client === undefined) return undefined;
        if (initial?.kind !== TabPageKind.Evaluate) return undefined;

        return runtimes.runtimeFor(props.id, initial.object, client);
    });

    return (
        <div
            role="tabpanel"
            id={tabPagePaneId(props.id)}
            aria-labelledby={tabPageTabId(props.id)}
            class="flex min-h-0 min-w-0 grow"
        >
            <Switch>
                <Match when={runtime()} keyed>
                    {runtime => (
                        <EvaluateTabPage id={props.id} runtime={runtime} />
                    )}
                </Match>
            </Switch>
        </div>
    );
};
