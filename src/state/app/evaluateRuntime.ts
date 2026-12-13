import type {Accessor, Setter} from "solid-js";
import {createSignal} from "solid-js";

import {
    EvaluationResult,
    type ConnectionClient,
    type LazyObjectIterator,
} from "@/connect";
import {
    isRequestFailure,
    isRetiredFailure,
    type RequestFailure,
} from "@/connect/errors";
import {type EverythingObject, normalizeObject} from "@/model";
import {NoObjectAtIndex, ObjectHistory} from "@/ui/objects/history";
import {
    createLocalObjectSelectionHandle,
    type ObjectSelectionHandle,
} from "@/ui/objects/selection";

/**
 * The number of values to request from a lazy evaluation result per page.
 *
 * Each incoming object is normalized on its own before it is appended to the
 * loaded objects, so a page boundary no longer affects whether a
 * canonicalizable object is complete: normalization never sees a partial
 * collection. The page size is only a request batching choice.
 */
const LAZY_PAGE_SIZE = 100;

export namespace EvaluateState {
    export const Idle = Symbol();
    export const Loading = Symbol();
    export const Object = Symbol();
    export const Lazy = Symbol();
    export const Error = Symbol();
}

export type EvaluateState =
    | {readonly kind: typeof EvaluateState.Idle}
    | {readonly kind: typeof EvaluateState.Loading}
    | {
          readonly kind: typeof EvaluateState.Object;
          readonly object: EverythingObject;
      }
    | {
          readonly kind: typeof EvaluateState.Lazy;
          readonly lazy: LazyResultRuntime;
      }
    | {
          readonly kind: typeof EvaluateState.Error;
          readonly failure: RequestFailure;
      };

/**
 * The paged state of a lazy evaluation result.
 *
 * The server iterator is owned by this runtime, not by a rendered component.
 * The runtime is created by an `EvaluateRuntime`, loads its first page
 * immediately, and is disposed when the result is replaced or the tab page is
 * closed.
 */
export class LazyResultRuntime {
    public readonly objects: Accessor<readonly EverythingObject[]>;
    public readonly exhausted: Accessor<boolean>;
    public readonly loading: Accessor<boolean>;
    public readonly error: Accessor<RequestFailure | undefined>;

    private readonly setObjects: Setter<readonly EverythingObject[]>;
    private readonly setExhausted: Setter<boolean>;
    private readonly setLoading: Setter<boolean>;
    private readonly setError: Setter<RequestFailure | undefined>;

    private disposed = false;
    private loadingMore = false;

    public constructor(private readonly iterator: LazyObjectIterator) {
        const [objects, setObjects] = createSignal<readonly EverythingObject[]>(
            [],
        );
        const [exhausted, setExhausted] = createSignal(false);
        const [loading, setLoading] = createSignal(false);
        const [error, setError] = createSignal<RequestFailure | undefined>();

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

                if (isRetiredFailure(page)) {
                    // Stale work from a connection switch. Keep the loaded
                    // pages as they are instead of showing an error; the
                    // runtime is disposed when the result is cleared on the
                    // client-identity change.
                    return;
                }

                if (isRequestFailure(page)) {
                    this.setError(page);
                    return;
                }

                // Normalize once per incoming object. The view renders these
                // objects as they are and must not normalize again.
                this.setObjects(current => [
                    ...current,
                    ...page.objects.map(object => normalizeObject(object)),
                ]);
                this.setExhausted(page.exhausted);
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
     *
     * Deletion is best-effort cleanup: the iterator is gone from this runtime
     * either way, and a failed delete leaves only a server-side iterator that
     * the server releases on its own. Its failure value is therefore ignored.
     */
    public dispose(options?: {keepalive?: boolean}): void {
        if (this.disposed) return;

        this.disposed = true;

        void this.iterator.delete({keepalive: options?.keepalive ?? false});
    }
}

/**
 * The state of one evaluate tab page.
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
     * because the pane unmounts whenever another tab page becomes visible.
     */
    public editorScrollTop = 0;

    private readonly setState: Setter<EvaluateState>;

    private requestToken = 0;
    private lazy: LazyResultRuntime | undefined;
    private disposed = false;

    public constructor(initialObject: EverythingObject) {
        const [state, setState] = createSignal<EvaluateState>({
            kind: EvaluateState.Idle,
        });

        this.state = state;
        this.setState = setState;
        // A restored or default document starts in its best representation.
        // Ordinary edits never normalize, so a raw object stays raw while it is
        // edited.
        this.history = new ObjectHistory([normalizeObject(initialObject)]);
        this.resultSelection = createLocalObjectSelectionHandle();
    }

    /**
     * The current expression. The evaluate history always has one object, so
     * index 0 exists.
     *
     * This reads the history signal, so a caller inside a tracking scope is
     * notified when the expression changes.
     */
    public currentObject(): EverythingObject {
        const object = this.history.object(0);

        if (object === NoObjectAtIndex) {
            // Proven unreachable: the evaluate history is initialized with one
            // object and every edit replaces index 0, so the current entry
            // always has an object at index 0.
            throw new Error(
                "there is a bug in the code; invariant `the evaluate history has one object` is violated",
            );
        }

        return object;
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

        const object = this.currentObject();
        const token = ++this.requestToken;

        this.disposeLazy();
        this.setState({kind: EvaluateState.Loading});

        void (async () => {
            const result = await client.evaluateObject(object);

            if (this.disposed || token !== this.requestToken) {
                if (
                    !isRequestFailure(result)
                    && result.kind === EvaluationResult.Iterator
                ) {
                    // Deleting a stale iterator is best-effort and idempotent,
                    // so its failure value is ignored.
                    void result.iterator.delete();
                }

                return;
            }

            if (isRetiredFailure(result)) {
                // The client was retired by a connection switch while this
                // evaluation was in flight. That is stale work, not an error:
                // return to idle instead of showing a failure notice.
                this.setState({kind: EvaluateState.Idle});
                return;
            }

            if (isRequestFailure(result)) {
                this.setState({kind: EvaluateState.Error, failure: result});
                return;
            }

            if (result.kind === EvaluationResult.Object) {
                // The result boundary is the one place a non-lazy result is
                // normalized: it is shown immediately and is not edited.
                this.setState({
                    kind: EvaluateState.Object,
                    object: normalizeObject(result.object),
                });
                return;
            }

            const lazy = new LazyResultRuntime(result.iterator);
            this.lazy = lazy;
            this.setState({kind: EvaluateState.Lazy, lazy});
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
        this.setState({kind: EvaluateState.Idle});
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
