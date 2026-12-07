import type {Accessor, Setter} from "solid-js";
import {createSignal} from "solid-js";

import type {ConnectionClient, LazyObjectIterator} from "@/connect";
import {type EverythingObject} from "@/model";
import {ObjectHistory} from "@/ui/objects/history";
import {
    createLocalObjectSelectionHandle,
    type ObjectSelectionHandle,
} from "@/ui/objects/selection";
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

export type EvaluateState =
    | {readonly kind: "idle"}
    | {readonly kind: "loading"}
    | {readonly kind: "object"; readonly object: EverythingObject}
    | {readonly kind: "lazy"; readonly lazy: LazyResultRuntime}
    | {readonly kind: "error"; readonly message: string};

/**
 * The paged state of a lazy evaluation result.
 *
 * The server iterator is owned by this runtime, not by a rendered component.
 * The runtime is created by an `EvaluateRuntime`, loads its first page
 * immediately, and is disposed when the result is replaced or the document is
 * closed.
 */
export class LazyResultRuntime {
    public readonly objects: Accessor<readonly EverythingObject[]>;
    public readonly exhausted: Accessor<boolean>;
    public readonly loading: Accessor<boolean>;
    public readonly error: Accessor<string | undefined>;

    private readonly setObjects: Setter<readonly EverythingObject[]>;
    private readonly setExhausted: Setter<boolean>;
    private readonly setLoading: Setter<boolean>;
    private readonly setError: Setter<string | undefined>;

    private disposed = false;
    private loadingMore = false;

    public constructor(private readonly iterator: LazyObjectIterator) {
        const [objects, setObjects] = createSignal<readonly EverythingObject[]>(
            [],
        );
        const [exhausted, setExhausted] = createSignal(false);
        const [loading, setLoading] = createSignal(false);
        const [error, setError] = createSignal<string | undefined>();

        this.objects = objects;
        this.setObjects = setObjects;
        this.exhausted = exhausted;
        this.setExhausted = setExhausted;
        this.loading = loading;
        this.setLoading = setLoading;
        this.error = error;
        this.setError = setError;

        // Load the first page immediately so the result is not empty. There is
        // no component lifecycle to wait for.
        this.loadMore();
    }

    public loadMore(): void {
        if (this.disposed || this.loadingMore || this.exhausted()) return;

        this.loadingMore = true;
        this.setLoading(true);
        this.setError(undefined);

        void (async () => {
            try {
                const page = await this.iterator.next(LAZY_PAGE_SIZE);

                if (this.disposed) return;

                this.setObjects(current => [...current, ...page.objects]);
                this.setExhausted(page.exhausted);
            } catch (cause) {
                if (this.disposed) return;

                console.error("failed to load more lazy results", cause);
                this.setError(errorMessage(cause));
            } finally {
                this.loadingMore = false;

                if (!this.disposed) this.setLoading(false);
            }
        })();
    }

    /**
     * Releases the server-side iterator.
     *
     * Idempotent: only the first call deletes it, and deletion is safe even if
     * the exhausted iterator was already deleted by the server. Disposal never
     * writes a signal.
     */
    public dispose(options?: {keepalive?: boolean}): void {
        if (this.disposed) return;

        this.disposed = true;

        void this.iterator
            .delete({keepalive: options?.keepalive ?? false})
            .catch(cause =>
                console.error("failed to delete lazy iterator", cause),
            );
    }
}

/**
 * The state of one evaluate document.
 *
 * The runtime owns the editor history, the result selection, the in-flight
 * request and the lazy result. It outlives any rendered pane: unmounting the
 * pane only removes the projection, not the state.
 *
 * Signals are created in the constructor and written from promise continuations
 * and event handlers, never from an owned computation.
 */
export class EvaluateRuntime {
    public readonly history: ObjectHistory;

    /**
     * Selection of the result tree; survives a pane remount.
     */
    public readonly resultSelection: ObjectSelectionHandle;

    public readonly state: Accessor<EvaluateState>;

    /**
     * The scroll offset of the editor pane in pixels.
     *
     * A plain field on purpose: scroll events must not re-run derivations, and
     * the pane only reads it once after (re)mounting. It lives in the runtime
     * because the pane unmounts whenever another document becomes visible.
     */
    public editorScrollTop = 0;

    private readonly setState: Setter<EvaluateState>;

    private requestToken = 0;
    private lazy: LazyResultRuntime | undefined;
    private disposed = false;

    public constructor(initialObject: EverythingObject) {
        const [state, setState] = createSignal<EvaluateState>({kind: "idle"});

        this.state = state;
        this.setState = setState;
        this.history = new ObjectHistory([initialObject]);
        this.resultSelection = createLocalObjectSelectionHandle();
    }

    /**
     * Evaluates the current expression.
     *
     * The object is snapshotted before the asynchronous request. The response
     * only commits if no later request invalidated it and the runtime is still
     * alive; a stale iterator is deleted immediately.
     */
    public evaluate(client: ConnectionClient): void {
        if (this.disposed) return;

        const object = this.history.object(0);
        const token = ++this.requestToken;

        this.disposeLazy();
        this.setState({kind: "loading"});

        void (async () => {
            try {
                const result = await client.evaluateObject(object);

                if (this.disposed || token !== this.requestToken) {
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

                    return;
                }

                if (result.kind === "object") {
                    this.setState({kind: "object", object: result.object});
                    return;
                }

                const lazy = new LazyResultRuntime(result.iterator);
                this.lazy = lazy;
                this.setState({kind: "lazy", lazy});
            } catch (cause) {
                if (this.disposed || token !== this.requestToken) return;

                console.error("failed to evaluate object", cause);
                this.setState({kind: "error", message: errorMessage(cause)});
            }
        })();
    }

    /**
     * Invalidates the current result. Called for every editor edit so that a
     * late response for the old expression is not rendered next to the new
     * one.
     */
    public clearResult(): void {
        if (this.disposed) return;

        ++this.requestToken;
        this.disposeLazy();
        this.setState({kind: "idle"});
    }

    /**
     * Makes the runtime terminal: an in-flight response is ignored and a
     * committed lazy result releases its iterator. Disposal never writes a
     * signal.
     */
    public dispose(options?: {keepalive?: boolean}): void {
        if (this.disposed) return;

        this.disposed = true;
        ++this.requestToken;
        this.disposeLazy(options);
    }

    private disposeLazy(options?: {keepalive?: boolean}): void {
        const lazy = this.lazy;
        if (lazy === undefined) return;

        this.lazy = undefined;
        lazy.dispose(options);
    }
}
