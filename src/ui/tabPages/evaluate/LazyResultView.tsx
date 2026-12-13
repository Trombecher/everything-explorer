import ChevronDownIcon from "@lucide/solid/icons/chevron-down";
import {createMemo, Show} from "solid-js";

import {requestFailureDetail} from "@/connect/errors";
import {useIsWorkspaceBusy, useWorkspaceState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {defaultObject, ObjectType, type EverythingObject} from "@/model";
import type {LazyResultRuntime} from "@/state/app";
import {LayoutMode} from "@/ui/objects/layout";
import ObjectView from "@/ui/objects/ObjectView";
import Button from "@/ui/reuse/Button";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import WidthMeasurer from "@/ui/reuse/WidthMeasurer";

/**
 * Renders a lazy result.
 *
 * This is a pure projection of the runtime: paging state and the server
 * iterator belong to the runtime, so switching away from the tab page and back
 * does not lose the loaded pages.
 */
export default (props: {readonly lazy: LazyResultRuntime}) => {
    const [workspace] = useWorkspaceState();
    const isWorkspaceBusy = useIsWorkspaceBusy();
    const translate = useTranslate();

    const loadMore = () => {
        if (isWorkspaceBusy()) return;

        props.lazy.loadMore();
    };

    /**
     * The loaded values as one collection.
     *
     * The runtime normalizes every incoming object already, so the view only
     * chooses the collection representation: an empty result is the empty
     * composite (the editable default) and a non-empty result is the canonical
     * set object. The items array is handed over as is; the view does not copy
     * or normalize its objects.
     */
    const resultObject = createMemo<EverythingObject>(() => {
        const objects = props.lazy.objects();

        return objects.length === 0
            ? defaultObject
            : {type: ObjectType.Set, items: objects};
    });

    return (
        <div class="flex flex-col gap-2">
            <div class="text-sm text-fg-muted">
                {translate(Phrase.LazyResultHint, undefined)}
            </div>
            <WidthMeasurer class="min-w-0">
                {widthBudgetInPixels => (
                    <ObjectView
                        indentLeft={false}
                        siblingCount={1}
                        object={resultObject()}
                        setObject={undefined}
                        path={[0]}
                        widthBudgetInPixels={widthBudgetInPixels()}
                        replaceParentWithThis={undefined}
                        parentObjectLayoutMode={LayoutMode.Row}
                    />
                )}
            </WidthMeasurer>
            <div class="flex flex-wrap items-center gap-2">
                <Show when={!props.lazy.exhausted()}>
                    <Button
                        class="flex items-center gap-0.5"
                        disabled={
                            props.lazy.loading()
                            || isWorkspaceBusy()
                            || !workspace().isConnected()
                        }
                        onClick={loadMore}
                    >
                        <ChevronDownIcon />
                        <span class="pr-1">
                            {translate(Phrase.LoadMore, undefined)}
                        </span>
                    </Button>
                </Show>
                <Show when={props.lazy.loading()}>
                    <span class="text-sm text-fg-muted">
                        {translate(Phrase.Loading, undefined)}
                    </span>
                </Show>
                <Show when={props.lazy.exhausted()}>
                    <span class="text-sm text-fg-muted">
                        {translate(Phrase.AllResultsLoaded, undefined)}
                    </span>
                </Show>
            </div>
            <Show when={props.lazy.error()}>
                {failure => (
                    <ErrorNotice
                        error={requestFailureDetail(failure())}
                        title={Phrase.LoadMoreFailed}
                        onRetry={loadMore}
                    />
                )}
            </Show>
        </div>
    );
};
