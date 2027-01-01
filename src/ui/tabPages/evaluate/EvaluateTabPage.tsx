import FlaskConicalIcon from "@lucide/solid/icons/flask-conical";
import PlayIcon from "@lucide/solid/icons/play";
import {createEffect, Match, Show, Switch} from "solid-js";

import {requestFailureDetail} from "@/connect/errors";
import {useWorkspaceState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {defaultObject, type EverythingObject} from "@/model";
import {EvaluateState, type EvaluateRuntime} from "@/state/app";
import {NoObjectAtIndex, handleHistoryKeyDown} from "@/ui/objects/history";
import {LayoutMode} from "@/ui/objects/layout";
import ObjectView from "@/ui/objects/ObjectView";
import {
    createObjectSelectionFocus,
    ObjectSelectionContext,
} from "@/ui/objects/selection";
import Button from "@/ui/reuse/Button";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import WidthMeasurer from "@/ui/reuse/WidthMeasurer";

import LazyResultView from "./LazyResultView";

/**
 * Renders the editable expression and result of one evaluate tab page.
 *
 * The pane is a projection of a runtime that outlives it. The only state this
 * component owns is the DOM container that focus management needs; switching
 * tab pages or fixed pages unmounts the pane without discarding the expression,
 * the result or the loaded lazy pages.
 */
export default (props: {readonly runtime: EvaluateRuntime}) => {
    const [workspace] = useWorkspaceState();
    const translate = useTranslate();

    const evaluate = () => {
        const current = workspace();
        if (current.isBusy()) return;

        const client = current.connectionClient;
        if (client === undefined) return;

        props.runtime.evaluate(client);
    };

    const setObject = (newObject: EverythingObject | undefined) => {
        props.runtime.clearResult();

        const object = newObject ?? defaultObject;
        const result = props.runtime.history.pushObject(0, object);

        if (result === NoObjectAtIndex) {
            // Proven unreachable: see `currentObject`.
            throw new Error(
                "there is a bug in the code; invariant `the evaluate history has one object` is violated",
            );
        }
    };

    const errorState = () => {
        const state = props.runtime.state();

        return state.kind === EvaluateState.Error ? state : undefined;
    };

    const objectState = () => {
        const state = props.runtime.state();

        return state.kind === EvaluateState.Object ? state : undefined;
    };

    const lazyState = () => {
        const state = props.runtime.state();

        return state.kind === EvaluateState.Lazy ? state : undefined;
    };

    let editorContainer: HTMLDivElement | undefined;
    let resultContainer: HTMLDivElement | undefined;
    let scrollContainer: HTMLDivElement | undefined;

    /**
     * Restores the scroll offset of the previous mount. The offset is written
     * on every scroll event into the runtime, which outlives this pane, so the
     * pane only has to read it back once after rendering.
     */
    createEffect(
        () => props.runtime,
        runtime => {
            if (scrollContainer !== undefined) {
                scrollContainer.scrollTop = runtime.editorScrollTop;
            }
        },
    );

    createObjectSelectionFocus(
        () => props.runtime.history.objectSelection,
        () => editorContainer,
    );
    createObjectSelectionFocus(
        () => props.runtime.resultSelection,
        () => resultContainer,
    );

    return (
        <div class="flex min-h-0 min-w-0 grow py-2">
            <div
                class="flex min-h-0 w-full min-w-0 grow flex-col gap-3 overflow-y-auto rounded-4xl border border-surface-panel-line bg-surface-panel p-4 corner-superellipse"
                ref={element => (scrollContainer = element)}
                tabindex={0}
                onScroll={event => {
                    props.runtime.editorScrollTop =
                        event.currentTarget.scrollTop;
                }}
                onKeyDown={event =>
                    handleHistoryKeyDown(event, props.runtime.history)
                }
            >
                <div class="flex items-center gap-2">
                    <FlaskConicalIcon class="shrink-0" />
                    <h2 class="text-xl font-semibold text-fg-strong">
                        {translate(Phrase.Evaluate, undefined)}
                    </h2>
                </div>

                <div ref={element => (editorContainer = element)}>
                    <WidthMeasurer class="min-w-0">
                        {widthBudgetInPixels => (
                            <ObjectSelectionContext
                                value={props.runtime.history.objectSelection}
                            >
                                <ObjectView
                                    indentLeft={false}
                                    siblingCount={1}
                                    object={props.runtime.currentObject()}
                                    setObject={setObject}
                                    path={[]}
                                    widthBudgetInPixels={widthBudgetInPixels()}
                                    replaceParentWithThis={undefined}
                                    parentObjectLayoutMode={LayoutMode.Row}
                                />
                            </ObjectSelectionContext>
                        )}
                    </WidthMeasurer>
                </div>

                <div class="flex items-center gap-2">
                    <Button
                        class="flex items-center gap-0.5"
                        disabled={
                            props.runtime.state().kind === EvaluateState.Loading
                            || workspace().isBusy()
                            || !workspace().isConnected()
                        }
                        onClick={evaluate}
                    >
                        <PlayIcon />
                        <span class="pr-1">
                            {translate(Phrase.Evaluate, undefined)}
                        </span>
                    </Button>
                </div>

                <Show when={props.runtime.state().kind !== EvaluateState.Idle}>
                    <div
                        class="flex flex-col gap-2 border-t border-surface-panel-line pt-3"
                        ref={element => (resultContainer = element)}
                    >
                        <h3 class="font-semibold text-fg-strong">
                            {translate(Phrase.Result, undefined)}
                        </h3>
                        <Switch>
                            <Match
                                when={
                                    props.runtime.state().kind
                                    === EvaluateState.Loading
                                }
                            >
                                <p class="text-sm text-fg-muted">
                                    {translate(Phrase.Loading, undefined)}
                                </p>
                            </Match>
                            <Match when={errorState()} keyed>
                                {state => (
                                    <ErrorNotice
                                        error={requestFailureDetail(
                                            state.failure,
                                        )}
                                        title={Phrase.EvaluateFailed}
                                        onRetry={evaluate}
                                    />
                                )}
                            </Match>
                            <Match when={objectState()} keyed>
                                {state => (
                                    <WidthMeasurer class="min-w-0">
                                        {widthBudgetInPixels => (
                                            <ObjectSelectionContext
                                                value={
                                                    props.runtime
                                                        .resultSelection
                                                }
                                            >
                                                <ObjectView
                                                    indentLeft={false}
                                                    siblingCount={1}
                                                    object={state.object}
                                                    setObject={undefined}
                                                    path={[0]}
                                                    widthBudgetInPixels={widthBudgetInPixels()}
                                                    replaceParentWithThis={
                                                        undefined
                                                    }
                                                    parentObjectLayoutMode={
                                                        LayoutMode.Row
                                                    }
                                                />
                                            </ObjectSelectionContext>
                                        )}
                                    </WidthMeasurer>
                                )}
                            </Match>
                            <Match when={lazyState()} keyed>
                                {state => (
                                    <ObjectSelectionContext
                                        value={props.runtime.resultSelection}
                                    >
                                        <LazyResultView lazy={state.lazy} />
                                    </ObjectSelectionContext>
                                )}
                            </Match>
                        </Switch>
                    </div>
                </Show>
            </div>
        </div>
    );
};
