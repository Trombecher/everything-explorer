import {createEffect, createMemo, createSignal, onCleanup} from "solid-js";

import {ConnectionClient} from "@/connect";
import {isRequestFailure} from "@/connect/errors";
import {assertNever} from "@/util";

import {
    LocalConnection,
    isLocalConnection,
    type ConnectionId,
} from "./connection";
import {
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    InvalidWorkspace,
    PageType,
    Workspace,
    WorkspaceActivity,
    type Page,
} from "./workspaceState";
import {
    TransitionFailure,
    TransitionMode,
    TransitionOutcome,
    TransitionType,
    type ImmediateTransition,
    type LifecycleTransition,
    type NonImmediateTransition,
    type SyncTransition,
    type Transition,
    type WorkspaceHandle,
} from "./workspaceTransition";

/**
 * The environment the workspace lifecycle runs against.
 *
 * The controller never imports the backend directly so tests can inject a fake.
 * Backend failures reject (they wrap Tauri command failures); the controller
 * translates a rejection into a {@link TransitionFailure}.
 */
export type WorkspaceEnvironment = {
    readonly isApp: () => boolean;
    readonly servePath: (path: string) => Promise<number>;
    readonly stopServer: () => Promise<void>;
    readonly serverIsRunningOnPort: () => Promise<number | null>;
};

type Deferred<T> = {
    readonly promise: Promise<T>;
    readonly resolve: (value: T) => void;
};

const createDeferred = <T>(): Deferred<T> => {
    let settle: ((value: T) => void) | undefined;

    const promise = new Promise<T>(resolve => {
        settle = resolve;
    });

    return {
        promise,
        resolve: value => {
            // The promise executor above runs synchronously, so `settle` is
            // assigned before any caller can resolve this deferred.
            settle?.(value);
        },
    };
};

type QueuedTransition = {
    readonly transition: NonImmediateTransition;
    readonly receipt: Deferred<TransitionOutcome>;
};

const applied = (): TransitionOutcome => ({type: TransitionOutcome.Applied});

const appliedWithFailure = (failure: TransitionFailure): TransitionOutcome => ({
    type: TransitionOutcome.AppliedWithFailure,
    failure,
});

const failed = (failure: TransitionFailure): TransitionOutcome => ({
    type: TransitionOutcome.Failed,
    failure,
});

const backendRequestFailed = (cause: unknown): TransitionFailure => ({
    type: TransitionFailure.BackendRequestFailed,
    cause,
});

/**
 * Whether an object is a transition failure rather than a workspace value.
 *
 * `Workspace` is a class, so identity is enough; every failure is either a
 * symbol or a plain object.
 */
const isFailure = (
    value: Workspace | TransitionFailure,
): value is TransitionFailure => !(value instanceof Workspace);

const isImmediateTransition = (
    transition: Transition,
): transition is ImmediateTransition =>
    "mode" in transition && transition.mode === TransitionMode.Immediate;

/**
 * The scheduling key of a lifecycle transition.
 *
 * Two lifecycle transitions with the same key are duplicates: a second request
 * while the first is active or queued is rejected with `AlreadyPending`.
 */
const lifecycleKey = (transition: LifecycleTransition): string => {
    switch (transition.type) {
        case TransitionType.Connect:
            return `connect:${transition.connectionId}`;
        case TransitionType.Disconnect:
            return "disconnect";
        case TransitionType.RemoveConnection:
            return `remove:${transition.connectionId}`;
        case TransitionType.ReconnectToLocalServer:
            return "reconnect";
        default:
            return assertNever(transition);
    }
};

/**
 * The scheduling key of the in-flight activity, or `undefined` while idle.
 */
const activityKey = (activity: WorkspaceActivity): string | undefined => {
    switch (activity.type) {
        case WorkspaceActivity.Idle:
            return undefined;
        case WorkspaceActivity.Connecting:
            return `connect:${activity.connectionId}`;
        case WorkspaceActivity.Stopping:
            return "disconnect";
        case WorkspaceActivity.Removing:
            return `remove:${activity.connectionId}`;
        case WorkspaceActivity.Reconnecting:
            return "reconnect";
        default:
            return assertNever(activity);
    }
};

const isLifecycleTransition = (
    transition: NonImmediateTransition,
): transition is LifecycleTransition => {
    switch (transition.type) {
        case TransitionType.Connect:
        case TransitionType.Disconnect:
        case TransitionType.RemoveConnection:
        case TransitionType.ReconnectToLocalServer:
            return true;
        case TransitionType.ShowHome:
        case TransitionType.ShowPage:
        case TransitionType.ShowTab:
        case TransitionType.OpenEvaluateTab:
        case TransitionType.CloseTab:
        case TransitionType.CloseOtherTabs:
        case TransitionType.CloseAllTabs:
        case TransitionType.ReorderTab:
        case TransitionType.SetAtomSearchText:
        case TransitionType.AddConnection:
        case TransitionType.RenameConnection:
            return false;
        default:
            return assertNever(transition);
    }
};

/**
 * Applies a synchronous transition to `workspace`.
 *
 * Returns the next workspace, or the failure of the value constructor. The
 * current-page failures of `withCurrentPage` are already transition failures
 * and are returned unchanged.
 */
const applySyncTransition = (
    workspace: Workspace,
    transition: SyncTransition,
): Workspace | TransitionFailure => {
    switch (transition.type) {
        case TransitionType.ShowHome:
            return workspace.withHomePage();
        case TransitionType.ShowPage:
            return workspace.withCurrentPage(transition.page);
        case TransitionType.ShowTab:
            return workspace.withCurrentPage(tabPage(transition.id));
        case TransitionType.OpenEvaluateTab:
            return workspace.withOpenedEvaluateTabPage(
                transition.initialObject,
            );
        case TransitionType.CloseTab:
            return workspace.withClosedTabPage(transition.id);
        case TransitionType.CloseOtherTabs:
            return workspace.withClosedOtherTabPages(transition.id);
        case TransitionType.CloseAllTabs: {
            const connectionId = workspace.activeConnectionId();

            return connectionId === undefined
                ? workspace
                : workspace.withClosedTabPages(connectionId);
        }
        case TransitionType.ReorderTab:
            return workspace.withReorderedTabPage(
                transition.id,
                transition.targetIndex,
            );
        case TransitionType.SetAtomSearchText:
            return workspace.withAtomSearchText(transition.text);
        case TransitionType.AddConnection:
            return workspace.withAddedConnection(transition.connection);
        case TransitionType.RenameConnection:
            return workspace.withRenamedConnection(
                transition.connectionId,
                transition.name,
            );
        default:
            return assertNever(transition);
    }
};

const tabPage = (id: string): Page => ({type: PageType.Tab, id});

/**
 * Creates the workspace transition controller.
 *
 * The controller is the only writer of the workspace signal. It owns the FIFO
 * queue of accepted non-immediate transitions, the receipt of every started
 * async transition and the executor that runs the connection lifecycle against
 * the injected {@link WorkspaceEnvironment}.
 */
export const createWorkspaceController = (
    initial: Workspace,
    environment: WorkspaceEnvironment,
): WorkspaceHandle => {
    const [workspace, setWorkspace] = createSignal(initial);

    /**
     * The synchronous source of truth.
     *
     * Solid writes are batched, so the signal must never be read back in the
     * same task to validate a transition.
     */
    let current = initial;

    let queue: readonly QueuedTransition[] = [];
    let nextRequest = 0;
    const pending = new Map<number, Deferred<TransitionOutcome>>();
    let draining = false;
    let disposed = false;
    let startedRequest = 0;

    const publish = (next: Workspace): void => {
        current = next;
        setWorkspace(next);
    };

    const isBusy = (): boolean => current.isBusy() || queue.length > 0;

    const nextRequestId = (): number => {
        nextRequest += 1;
        return nextRequest;
    };

    const settle = (request: number, outcome: TransitionOutcome): void => {
        const receipt = pending.get(request);
        if (receipt === undefined) return;

        pending.delete(request);
        receipt.resolve(outcome);
    };

    /**
     * Whether `request` is still the activity that is in flight.
     *
     * Completions are only committed while this holds, so a late environment
     * response cannot overwrite a newer activity or a disposed controller.
     */
    const isActiveRequest = (request: number): boolean =>
        !disposed
        && current.activity.type !== WorkspaceActivity.Idle
        && current.activity.request === request;

    /**
     * Commits the completion of the activity with `request`.
     *
     * Returns silently for a stale completion (the request id no longer matches
     * or the controller is disposed). Otherwise publishes the next workspace,
     * resolves the waiting receipt and continues the queue.
     */
    const finishActivity = (
        request: number,
        next: Workspace,
        outcome: TransitionOutcome,
    ): void => {
        if (!isActiveRequest(request)) return;

        publish(next);
        settle(request, outcome);
        drain();
    };

    /**
     * Applies a synchronous transition to the current workspace.
     */
    const applySync = (transition: SyncTransition): TransitionOutcome => {
        const next = applySyncTransition(current, transition);

        if (isFailure(next)) return failed(next);

        publish(next);
        return applied();
    };

    const requestImmediate = (
        transition: ImmediateTransition,
    ): TransitionOutcome => {
        // Immediate transitions never queue: a caller that needs a synchronous
        // result cannot wait for the current lifecycle transition to settle.
        if (isBusy()) return failed(TransitionFailure.TransitionBusy);

        return applySync(transition);
    };

    const isDuplicateLifecycle = (key: string): boolean => {
        if (activityKey(current.activity) === key) return true;

        return queue.some(
            entry =>
                isLifecycleTransition(entry.transition)
                && lifecycleKey(entry.transition) === key,
        );
    };

    const requestNonImmediate = (
        transition: NonImmediateTransition,
    ): Promise<TransitionOutcome> => {
        if (
            isLifecycleTransition(transition)
            && isDuplicateLifecycle(lifecycleKey(transition))
        ) {
            return Promise.resolve(failed(TransitionFailure.AlreadyPending));
        }

        const receipt = createDeferred<TransitionOutcome>();

        if (isBusy()) {
            queue = [...queue, {transition, receipt}];
            return receipt.promise;
        }

        execute(transition, receipt);
        return receipt.promise;
    };

    /**
     * Executes `transition` against the current workspace.
     *
     * Sync transitions settle their receipt immediately. Lifecycle transitions
     * either complete synchronously or start an activity and hand the receipt
     * to the executor effect.
     */
    const execute = (
        transition: NonImmediateTransition,
        receipt: Deferred<TransitionOutcome>,
    ): void => {
        if (isLifecycleTransition(transition)) {
            executeLifecycle(transition, receipt);
            return;
        }

        receipt.resolve(applySync(transition));
    };

    const executeLifecycle = (
        transition: LifecycleTransition,
        receipt: Deferred<TransitionOutcome>,
    ): void => {
        switch (transition.type) {
            case TransitionType.Connect:
                connect(transition.connectionId, receipt);
                return;
            case TransitionType.Disconnect:
                disconnect(receipt);
                return;
            case TransitionType.RemoveConnection:
                remove(transition.connectionId, receipt);
                return;
            case TransitionType.ReconnectToLocalServer:
                reconnect(receipt);
                return;
            default:
                assertNever(transition);
        }
    };

    const connect = (
        connectionId: ConnectionId,
        receipt: Deferred<TransitionOutcome>,
    ): void => {
        const connection = current.connectionById(connectionId);

        if (connection === undefined) {
            receipt.resolve(failed(ConnectionDoesNotExist));
            return;
        }

        if (current.activeConnectionId() === connectionId) {
            // Reconnecting to the active connection is a deliberate no-op.
            receipt.resolve(applied());
            return;
        }

        if (!isLocalConnection(connection)) {
            // A remote target needs no environment I/O, so it switches in one
            // synchronous step. Retirement is terminal; the new client is
            // published immediately.
            current.connectionClient?.retire();

            const next = current.withActiveConnection(
                connectionId,
                new ConnectionClient(connection.url),
            );

            if (next === ConnectionDoesNotExist) {
                // Proven unreachable: the connection was found above and
                // nothing runs between that lookup and this call.
                throw new Error(
                    "there is a bug in the workspace controller; invariant `the connect target exists` is violated",
                );
            }

            publish(next);
            receipt.resolve(applied());
            return;
        }

        if (!environment.isApp()) {
            receipt.resolve(failed(TransitionFailure.NotInApp));
            return;
        }

        const request = nextRequestId();
        const next = current.withConnecting(connectionId, request);

        if (next === ConnectionDoesNotExist || next === InvalidWorkspace) {
            receipt.resolve(failed(next));
            return;
        }

        // For a switch the old client stays in the workspace so its tab pages
        // remain structurally valid, but it is retired immediately so new
        // requests fail fast while the target loads.
        current.connectionClient?.retire();
        publish(next);
        pending.set(request, receipt);
    };

    const disconnect = (receipt: Deferred<TransitionOutcome>): void => {
        const connectionId = current.activeConnectionId();

        if (connectionId === undefined) {
            receipt.resolve(applied());
            return;
        }

        // Retire before stopping so in-flight page effects fail fast.
        current.connectionClient?.retire();

        if (!environment.isApp()) {
            publish(current.withoutActiveConnection());
            receipt.resolve(applied());
            return;
        }

        const request = nextRequestId();
        const next = current.withStopping(connectionId, request);

        if (next === InvalidWorkspace) {
            receipt.resolve(failed(next));
            return;
        }

        publish(next);
        pending.set(request, receipt);
    };

    const remove = (
        connectionId: ConnectionId,
        receipt: Deferred<TransitionOutcome>,
    ): void => {
        const connection = current.connectionById(connectionId);

        if (connection === undefined) {
            receipt.resolve(failed(ConnectionDoesNotExist));
            return;
        }

        const isActive = current.activeConnectionId() === connectionId;

        if (!isActive) {
            const next = current.withRemovedConnection(connectionId);

            if (isFailure(next)) {
                receipt.resolve(failed(next));
                return;
            }

            publish(next);
            receipt.resolve(applied());
            return;
        }

        current.connectionClient?.retire();

        if (!environment.isApp()) {
            const next = current.withRemovedConnection(connectionId);

            if (isFailure(next)) {
                receipt.resolve(failed(next));
                return;
            }

            publish(next);
            receipt.resolve(applied());
            return;
        }

        const request = nextRequestId();
        const next = current.withRemoving(connectionId, request);

        if (next === InvalidWorkspace) {
            receipt.resolve(failed(next));
            return;
        }

        publish(next);
        pending.set(request, receipt);
    };

    const reconnect = (receipt: Deferred<TransitionOutcome>): void => {
        if (!environment.isApp()) {
            receipt.resolve(failed(TransitionFailure.NotInApp));
            return;
        }

        if (current.isConnected()) {
            receipt.resolve(applied());
            return;
        }

        const request = nextRequestId();
        const next = current.withReconnecting(request);

        if (next === InvalidWorkspace) {
            receipt.resolve(failed(next));
            return;
        }

        publish(next);
        pending.set(request, receipt);
    };

    /**
     * Executes queued transitions until the workspace becomes busy again.
     *
     * Every entry is revalidated against the actual current workspace; a failed
     * entry settles its own receipt and does not stop the loop.
     */
    const drain = (): void => {
        if (draining || disposed) return;

        draining = true;

        try {
            while (
                !disposed
                && current.activity.type === WorkspaceActivity.Idle
                && queue.length > 0
            ) {
                const head = queue[0];

                // Proven unreachable: `queue.length > 0` guarantees an entry.
                if (head === undefined) break;

                queue = queue.slice(1);
                execute(head.transition, head.receipt);
            }
        } finally {
            draining = false;
        }
    };

    const runConnecting = async (activity: {
        readonly type: typeof WorkspaceActivity.Connecting;
        readonly connectionId: ConnectionId;
        readonly request: number;
    }): Promise<void> => {
        const connection = current.connectionById(activity.connectionId);

        if (connection === undefined || !isLocalConnection(connection)) {
            // Proven unreachable: `withConnecting` accepts only an existing
            // connection, and a local target is the only reason to start a
            // `Connecting` activity. Return to idle instead of leaving a
            // permanent activity if a hand-built workspace violates it.
            finishActivity(
                activity.request,
                current.withIdleActivity(),
                failed(InvalidWorkspace),
            );
            return;
        }

        // A defined previous URL means this is a switch; the client is kept in
        // the workspace during `Connecting` and must be replaced with a fresh
        // instance if the target fails to load.
        const previousClientUrl = current.connectionClient?.url;

        let port: number;

        try {
            port = await environment.servePath(connection.filePath);
        } catch (cause) {
            const rollback =
                previousClientUrl === undefined
                    ? current.withIdleActivity()
                    : current.withReplacedClient(
                          new ConnectionClient(previousClientUrl),
                      );

            finishActivity(
                activity.request,
                rollback,
                failed(backendRequestFailed(cause)),
            );
            return;
        }

        if (!isActiveRequest(activity.request)) return;

        const next = current.withActiveConnection(
            activity.connectionId,
            new ConnectionClient(`http://localhost:${port}`),
        );

        if (next === ConnectionDoesNotExist) {
            // Proven unreachable under the activity invariants; roll back
            // rather than publish a connected value with an unknown connection.
            finishActivity(
                activity.request,
                previousClientUrl === undefined
                    ? current.withIdleActivity()
                    : current.withReplacedClient(
                          new ConnectionClient(previousClientUrl),
                      ),
                failed(ConnectionDoesNotExist),
            );
            return;
        }

        finishActivity(activity.request, next, applied());
    };

    const runStopping = async (activity: {
        readonly type: typeof WorkspaceActivity.Stopping;
        readonly connectionId: ConnectionId;
        readonly request: number;
    }): Promise<void> => {
        let failure: TransitionFailure | undefined;

        try {
            await environment.stopServer();
        } catch (cause) {
            failure = backendRequestFailed(cause);
        }

        finishActivity(
            activity.request,
            current.withoutActiveConnection(),
            failure === undefined ? applied() : appliedWithFailure(failure),
        );
    };

    const runRemoving = async (activity: {
        readonly type: typeof WorkspaceActivity.Removing;
        readonly connectionId: ConnectionId;
        readonly request: number;
    }): Promise<void> => {
        let failure: TransitionFailure | undefined;

        try {
            await environment.stopServer();
        } catch (cause) {
            failure = backendRequestFailed(cause);
        }

        // `withRemovedConnection` refuses to remove the target of a non-idle
        // activity, so the activity is cleared first; only the final value is
        // published.
        const removed = current
            .withIdleActivity()
            .withRemovedConnection(activity.connectionId);

        if (isFailure(removed)) {
            finishActivity(
                activity.request,
                current.withIdleActivity(),
                failed(removed),
            );
            return;
        }

        finishActivity(
            activity.request,
            removed,
            failure === undefined ? applied() : appliedWithFailure(failure),
        );
    };

    const runReconnecting = async (activity: {
        readonly type: typeof WorkspaceActivity.Reconnecting;
        readonly request: number;
    }): Promise<void> => {
        if (!environment.isApp()) {
            // Proven unreachable: `reconnect` refuses to start outside the app.
            finishActivity(
                activity.request,
                current.withIdleActivity(),
                failed(TransitionFailure.NotInApp),
            );
            return;
        }

        let port: number | null;

        try {
            port = await environment.serverIsRunningOnPort();
        } catch (cause) {
            finishActivity(
                activity.request,
                current.withIdleActivity(),
                failed(backendRequestFailed(cause)),
            );
            return;
        }

        if (!isActiveRequest(activity.request)) return;

        if (port === null) {
            // No server is running; this is a successful no-op probe.
            finishActivity(
                activity.request,
                current.withIdleActivity(),
                applied(),
            );
            return;
        }

        const client = new ConnectionClient(`http://localhost:${port}`);
        const servingPath = await client.servingPath();

        if (isRequestFailure(servingPath)) {
            client.retire();
            finishActivity(
                activity.request,
                current.withIdleActivity(),
                failed({
                    type: TransitionFailure.ServingPathFailed,
                    failure: servingPath,
                }),
            );
            return;
        }

        if (!isActiveRequest(activity.request)) {
            client.retire();
            return;
        }

        const existing = current.connections.find(
            connection =>
                isLocalConnection(connection)
                && connection.filePath === servingPath,
        );

        if (existing !== undefined) {
            const next = current.withActiveConnection(existing.id, client);

            if (next === ConnectionDoesNotExist) {
                client.retire();
                finishActivity(
                    activity.request,
                    current.withIdleActivity(),
                    failed(ConnectionDoesNotExist),
                );
                return;
            }

            finishActivity(activity.request, next, applied());
            return;
        }

        const connection = LocalConnection.create("", servingPath);
        const added = current.withAddedConnection(connection);

        if (added === ConnectionAlreadyExists) {
            client.retire();
            finishActivity(
                activity.request,
                current.withIdleActivity(),
                failed(added),
            );
            return;
        }

        const next = added.withActiveConnection(connection.id, client);

        if (next === ConnectionDoesNotExist) {
            client.retire();
            finishActivity(
                activity.request,
                current.withIdleActivity(),
                failed(ConnectionDoesNotExist),
            );
            return;
        }

        finishActivity(activity.request, next, applied());
    };

    /**
     * Runs the environment I/O for a started activity.
     *
     * This is the only place that calls {@link WorkspaceEnvironment}. It starts
     * in a microtask so the executor effect's apply function never writes.
     */
    const runActivity = async (activity: WorkspaceActivity): Promise<void> => {
        await Promise.resolve();

        switch (activity.type) {
            case WorkspaceActivity.Idle:
                return;
            case WorkspaceActivity.Connecting:
                await runConnecting(activity);
                return;
            case WorkspaceActivity.Stopping:
                await runStopping(activity);
                return;
            case WorkspaceActivity.Removing:
                await runRemoving(activity);
                return;
            case WorkspaceActivity.Reconnecting:
                await runReconnecting(activity);
                return;
            default:
                return assertNever(activity);
        }
    };

    // The memo keeps the executor from restarting for unrelated workspace
    // changes (page, tabs, ...). The request id guard makes a rerun of the same
    // activity harmless.
    const activity = createMemo(() => workspace().activity);

    createEffect(
        () => activity(),
        activity => {
            if (activity.type === WorkspaceActivity.Idle) return;
            if (activity.request === startedRequest) return;

            startedRequest = activity.request;
            void runActivity(activity);
        },
    );

    onCleanup(() => {
        disposed = true;

        const cancelled = failed(TransitionFailure.Cancelled);

        for (const receipt of pending.values()) {
            receipt.resolve(cancelled);
        }
        pending.clear();

        for (const entry of queue) {
            entry.receipt.resolve(cancelled);
        }
        queue = [];
    });

    function requestTransition(
        transition: ImmediateTransition,
    ): TransitionOutcome;
    function requestTransition(
        transition: NonImmediateTransition,
    ): Promise<TransitionOutcome>;
    function requestTransition(
        transition: Transition,
    ): TransitionOutcome | Promise<TransitionOutcome>;
    function requestTransition(
        transition: Transition,
    ): TransitionOutcome | Promise<TransitionOutcome> {
        if (isImmediateTransition(transition)) {
            return requestImmediate(transition);
        }

        return requestNonImmediate(transition);
    }

    return [workspace, requestTransition];
};
