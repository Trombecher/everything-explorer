import ChevronDownIcon from "@lucide/solid/icons/chevron-down";
import {Show} from "solid-js";

import {requestFailureDetail} from "@/connect/errors";
import {useConnectionState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {ObjectType} from "@/model";
import {LayoutMode} from "@/ui/objects/layout";
import ObjectView from "@/ui/objects/ObjectView";
import Button from "@/ui/reuse/Button";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import WidthMeasurer from "@/ui/reuse/WidthMeasurer";

import type {LazyResultRuntime} from "./evaluateRuntime";

/**
 * Renders a lazy result.
 *
 * This is a pure projection of the runtime: paging state and the server
 * iterator belong to the runtime, so switching away from the document and back
 * does not lose the loaded pages.
 */
export default (props: {readonly lazy: LazyResultRuntime}) => {
    const [connections] = useConnectionState();
    const translate = useTranslate();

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
                        object={{
                            type: ObjectType.Set,
                            items: props.lazy.objects(),
                        }}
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
                            props.lazy.loading() || !connections().isConnected()
                        }
                        onClick={() => props.lazy.loadMore()}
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
                        onRetry={() => props.lazy.loadMore()}
                    />
                )}
            </Show>
        </div>
    );
};
