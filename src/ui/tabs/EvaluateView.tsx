import ChevronDownIcon from "@lucide/solid/icons/chevron-down";
import FlaskConicalIcon from "@lucide/solid/icons/flask-conical";
import PlayIcon from "@lucide/solid/icons/play";
import {
    createMemo,
    createSignal,
    Errored,
    isPending,
    Loading,
    onSettled,
    Show,
    untrack,
} from "solid-js";

import type {
    ConnectionClient,
    EvaluationResult,
    LazyObjectIterator,
} from "@/connect";
import {useAppState, useConnections, usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {defaultObject, ObjectType, type EverythingObject} from "@/model";
import {createObjectSelectionFocus} from "@/ui/objects/focus";
import {LayoutMode} from "@/ui/objects/layout";
import ObjectView from "@/ui/objects/ObjectView";
import {
    ObjectSelection,
    ObjectSelectionContext,
    type ObjectSelectionPathInfo,
} from "@/ui/objects/selection";
import {handleHistoryKeyDown} from "@/ui/objects/undoRedoKeys";
import Button from "@/ui/reuse/Button";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import WidthMeasurer from "@/ui/reuse/WidthMeasurer";
import {errorMessage} from "@/util";

/**
 * The number of values to request from a lazy evaluation result per page.
 *
 * This is larger than the largest canonical set specialization (a byte has
 * eight values), so a canonicalizable result always arrives complete in one
 * exhausted page. Otherwise the display could normalize a partial set and then
 * have to undo that when the remaining values arrive.
 */
const LAZY_PAGE_SIZE = 100;

/**
 * One evaluation request.
 *
 * The evaluated object is snapshotted here. Editor changes only clear the
 * request; they never make the memo observe the live editor object, so an old
 * response cannot be applied to a new expression.
 */
type EvaluationRequest = {
    readonly client: ConnectionClient;
    readonly object: EverythingObject;
};

const initialSelectionPathInfo: ObjectSelectionPathInfo = {
    effectiveLength: 0,
    path: [],
};

/**
 * The stateful imperative part of a lazy result.
 *
 * The server iterator is the source of truth for paging, so this component owns
 * it for the lifetime of the rendered result. A new evaluation (or switching
 * away from the tab, which unmounts the view) disposes the old iterator
 * precisely once.
 */
const LazyResult = (props: {iterator: LazyObjectIterator}) => {
    const connections = useConnections();
    const preferences = usePreferences();

    const [objects, setObjects] = createSignal<readonly EverythingObject[]>([]);
    const [exhausted, setExhausted] = createSignal(false);
    const [loading, setLoading] = createSignal(false);
    const [error, setError] = createSignal<string | undefined>();

    let disposed = false;
    let loadingMore = false;

    const loadMore = async () => {
        if (disposed || loadingMore || exhausted()) return;

        loadingMore = true;
        setLoading(true);
        setError(undefined);

        try {
            const page = await props.iterator.next(LAZY_PAGE_SIZE);

            if (disposed) return;

            setObjects(current => [...current, ...page.objects]);
            setExhausted(page.exhausted);
        } catch (cause) {
            if (disposed) return;

            console.error("failed to load more lazy results", cause);
            setError(errorMessage(cause));
        } finally {
            loadingMore = false;

            if (!disposed) setLoading(false);
        }
    };

    onSettled(() => {
        // Load the first page immediately so the result is not empty.
        void loadMore();

        return () => {
            // Disposal must not write signals; it only releases the server-side
            // iterator.
            disposed = true;

            void props.iterator
                .delete()
                .catch(cause =>
                    console.error("failed to delete lazy iterator", cause),
                );
        };
    });

    return (
        <div class="flex flex-col gap-2">
            <div class="text-sm text-fg-muted">
                {preferences.translate(Phrase.LazyResultHint, undefined)}
            </div>
            <WidthMeasurer class="min-w-0">
                {widthBudgetInPixels => (
                    <ObjectView
                        indentLeft={false}
                        siblingCount={1}
                        object={{type: ObjectType.Set, items: objects()}}
                        setObject={undefined}
                        path={[0]}
                        widthBudgetInPixels={widthBudgetInPixels()}
                        replaceParentWithThis={undefined}
                        parentObjectLayoutMode={LayoutMode.Row}
                    />
                )}
            </WidthMeasurer>
            <div class="flex flex-wrap items-center gap-2">
                <Show when={!exhausted()}>
                    <Button
                        class="flex items-center gap-0.5"
                        disabled={loading() || !connections.isConnected()}
                        onClick={() => void loadMore()}
                    >
                        <ChevronDownIcon />
                        <span class="pr-1">
                            {preferences.translate(Phrase.LoadMore, undefined)}
                        </span>
                    </Button>
                </Show>
                <Show when={loading()}>
                    <span class="text-sm text-fg-muted">
                        {preferences.translate(Phrase.Loading, undefined)}
                    </span>
                </Show>
                <Show when={exhausted()}>
                    <span class="text-sm text-fg-muted">
                        {preferences.translate(
                            Phrase.AllResultsLoaded,
                            undefined,
                        )}
                    </span>
                </Show>
            </div>
            <Show when={error()}>
                {message => (
                    <ErrorNotice
                        error={message()}
                        title={Phrase.LoadMoreFailed}
                        onRetry={() => void loadMore()}
                    />
                )}
            </Show>
        </div>
    );
};

export default () => {
    const appState = useAppState();
    const connections = useConnections();
    const preferences = usePreferences();

    const history = appState.evaluateHistory;

    /**
     * The current one-shot evaluation request, or `undefined` when no result
     * should be shown.
     *
     * The request, the response, and any lazy iterator are deliberately
     * component-local: switching tabs unmounts this view and therefore discards
     * the result and disposes the server-side iterator (see `LazyResult`). Only
     * the editor history lives in `AppState`, so returning to the tab restores
     * the last expression without a stale result.
     */
    const [request, setRequest] = createSignal<EvaluationRequest | undefined>();

    let disposed = false;

    /**
     * The server response for the current request.
     *
     * This is an async memo driven only by the request signal. In-flight
     * responses compare themselves against the current request before they
     * commit, so editing the object (which clears the request) discards them
     * and releases any server-side iterator they created.
     */
    const evaluation = createMemo(
        async (): Promise<EvaluationResult | undefined> => {
            const current = request();
            if (!current) return undefined;

            try {
                const result = await current.client.evaluateObject(
                    current.object,
                );

                if (disposed || untrack(request) !== current) {
                    if (result.kind === "iterator") {
                        void result.iterator
                            .delete()
                            .catch(cause =>
                                console.error(
                                    "failed to delete stale lazy iterator",
                                    cause,
                                ),
                            );
                    }

                    return undefined;
                }

                return result;
            } catch (cause) {
                if (disposed || untrack(request) !== current) return undefined;
                throw cause;
            }
        },
    );

    /**
     * Invalidates the current result. Called for every editor edit so that a
     * late response for the old expression is not rendered next to the new
     * one.
     */
    const clearResult = () => {
        setRequest(undefined);
    };

    const evaluate = () => {
        const connectionClient = connections.connectionClient();
        if (!connectionClient) return;

        setRequest({client: connectionClient, object: history.object(0)});
    };

    onSettled(() => () => {
        // A committed lazy result is owned by `LazyResult`, whose cleanup
        // deletes the iterator. This flag releases an evaluation that is still
        // in flight when the view goes away.
        disposed = true;
    });

    const [resultSelectionPathInfo, setResultSelectionPathInfo] = createSignal(
        initialSelectionPathInfo,
    );

    const resultSelection = new ObjectSelection(
        resultSelectionPathInfo,
        setResultSelectionPathInfo,
    );

    let editorContainer: HTMLDivElement | undefined;
    let resultContainer: HTMLDivElement | undefined;

    createObjectSelectionFocus(history.objectSelection, () => editorContainer);
    createObjectSelectionFocus(resultSelection, () => resultContainer);

    return (
        <div class="flex min-h-0 min-w-0 grow py-2">
            <div
                class="mx-auto flex min-h-0 w-full max-w-3xl min-w-0 grow flex-col gap-3 overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4"
                tabindex={0}
                onKeyDown={event => handleHistoryKeyDown(event, history)}
            >
                <div class="flex items-center gap-2">
                    <FlaskConicalIcon class="shrink-0" />
                    <h2 class="text-xl font-semibold text-fg-strong">
                        {preferences.translate(Phrase.Evaluate, undefined)}
                    </h2>
                </div>

                <div ref={element => (editorContainer = element)}>
                    <WidthMeasurer class="min-w-0">
                        {widthBudgetInPixels => (
                            <ObjectSelectionContext
                                value={history.objectSelection}
                            >
                                <ObjectView
                                    indentLeft={false}
                                    siblingCount={1}
                                    object={history.object(0)}
                                    setObject={newObject => {
                                        clearResult();

                                        history.pushObject(
                                            0,
                                            newObject ?? defaultObject,
                                        );
                                    }}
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
                            isPending(evaluation) || !connections.isConnected()
                        }
                        onClick={evaluate}
                    >
                        <PlayIcon />
                        <span class="pr-1">
                            {preferences.translate(Phrase.Evaluate, undefined)}
                        </span>
                    </Button>
                </div>

                <Loading
                    on={request()}
                    fallback={
                        <p class="text-sm text-fg-muted">
                            {preferences.translate(Phrase.Loading, undefined)}
                        </p>
                    }
                >
                    <Errored
                        fallback={(error, reset) => {
                            // A function fallback suppresses the boundary's own
                            // console log, so keep the error visible there.
                            console.error(error());

                            return (
                                <ErrorNotice
                                    error={String(error())}
                                    title={Phrase.EvaluateFailed}
                                    onRetry={() => {
                                        evaluate();
                                        reset();
                                    }}
                                />
                            );
                        }}
                    >
                        <Show when={evaluation()} keyed>
                            {result => (
                                <div
                                    class="flex flex-col gap-2 border-t border-line-subtle pt-3"
                                    ref={element => (resultContainer = element)}
                                >
                                    <h3 class="font-semibold text-fg-strong">
                                        {preferences.translate(
                                            Phrase.Result,
                                            undefined,
                                        )}
                                    </h3>
                                    <Show
                                        when={
                                            result.kind === "object"
                                                ? result
                                                : undefined
                                        }
                                    >
                                        {success => (
                                            <WidthMeasurer class="min-w-0">
                                                {widthBudgetInPixels => (
                                                    <ObjectSelectionContext
                                                        value={resultSelection}
                                                    >
                                                        <ObjectView
                                                            indentLeft={false}
                                                            siblingCount={1}
                                                            object={
                                                                success().object
                                                            }
                                                            setObject={
                                                                undefined
                                                            }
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
                                    </Show>
                                    <Show
                                        when={
                                            result.kind === "iterator"
                                                ? result
                                                : undefined
                                        }
                                    >
                                        {lazy => (
                                            <ObjectSelectionContext
                                                value={resultSelection}
                                            >
                                                <LazyResult
                                                    iterator={lazy().iterator}
                                                />
                                            </ObjectSelectionContext>
                                        )}
                                    </Show>
                                </div>
                            )}
                        </Show>
                    </Errored>
                </Loading>
            </div>
        </div>
    );
};
