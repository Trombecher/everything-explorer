import {createMemo, Match, Switch, untrack} from "solid-js";

import {useConnectionState, useDocumentsState} from "@/context";
import type {DocumentId} from "@/state/app";
import {DocumentKind} from "@/state/common";

import {useDocumentRuntimes} from "./documentRuntimes";
import EvaluateDocument from "./evaluate/EvaluateDocument";

/**
 * The visible projection of one document.
 *
 * The initial payload is captured once when the pane mounts. Editing the
 * expression replaces the document payload but keeps the document id, so it
 * must not re-seed the runtime history. Only the id and the client identity are
 * tracked: a client change swaps the runtime, while an expression edit does
 * not.
 */
export default (props: {readonly id: DocumentId}) => {
    const [documents] = useDocumentsState();
    const [connections] = useConnectionState();
    const runtimes = useDocumentRuntimes();

    const initial = untrack(() => documents().documentById(props.id)?.payload);

    const runtime = createMemo(() => {
        const client = connections().connectionClient;
        if (client === undefined) return undefined;
        if (initial?.kind !== DocumentKind.Evaluate) return undefined;

        return runtimes.runtimeFor(props.id, initial.object, client);
    });

    return (
        <div
            role="tabpanel"
            id={`document-pane-${props.id}`}
            aria-labelledby={`document-tab-${props.id}`}
            class="flex min-h-0 min-w-0 grow"
        >
            <Switch>
                <Match when={runtime()} keyed>
                    {runtime => (
                        <EvaluateDocument id={props.id} runtime={runtime} />
                    )}
                </Match>
            </Switch>
        </div>
    );
};
