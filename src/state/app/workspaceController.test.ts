import {createRoot, flush} from "solid-js";
import {afterEach, describe, expect, it, vi} from "vitest";

import {ConnectionClient} from "@/connect";
import {RequestFailure, isRetiredFailure} from "@/connect/errors";
import {
    LocalConnection,
    RemoteConnection,
    type Connection,
} from "@/state/app/connection";
import {
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    ConnectionRequired,
    PageType,
    Workspace,
    WorkspaceActivity,
    type Page,
} from "@/state/app/workspaceState";
import {
    TransitionFailure,
    TransitionMode,
    TransitionOutcome,
    TransitionType,
    type RequestTransition,
} from "@/state/app/workspaceTransition";

import {
    createWorkspaceController,
    type WorkspaceEnvironment,
} from "./workspaceController";

// The Node export of `solid-js` is the server renderer, where effects never
// re-run. This test module needs the client build so the controller's executor
// effect actually runs; other test files keep the server build.
vi.mock("solid-js", async () => {
    // The client build is not part of the package exports, so it has no type
    // declarations. A non-literal specifier keeps this a native import (types
    // are provided by the `solid-js` imports above) and is ignored by Vite.
    const clientBuild = "../../../node_modules/solid-js/dist/solid.js";
    return await import(/* @vite-ignore */ clientBuild);
});

type DeferredValue<T> = {
    readonly promise: Promise<T>;
    readonly resolve: (value: T) => void;
    readonly reject: (error: unknown) => void;
};

const createDeferred = <T>(): DeferredValue<T> => {
    let settle: ((value: T) => void) | undefined;
    let fail: ((error: unknown) => void) | undefined;

    const promise = new Promise<T>((resolve, reject) => {
        settle = resolve;
        fail = reject;
    });

    return {
        promise,
        resolve: value => settle?.(value),
        reject: error => fail?.(error),
    };
};

/**
 * A controllable environment.
 *
 * The test queues the deferred of each backend call before it is requested, so
 * the test decides when and how the call settles.
 */
class FakeEnvironment implements WorkspaceEnvironment {
    public readonly servePathCalls: string[] = [];
    public readonly stopServerCalls: number[] = [];
    public readonly serverIsRunningCalls: number[] = [];

    private readonly servePaths: DeferredValue<number>[] = [];
    private readonly stopServers: DeferredValue<void>[] = [];
    private readonly probes: DeferredValue<number | null>[] = [];

    public constructor(private readonly app: boolean) {}

    public queueServePath(): DeferredValue<number> {
        const deferred = createDeferred<number>();
        this.servePaths.push(deferred);
        return deferred;
    }

    public queueStopServer(): DeferredValue<void> {
        const deferred = createDeferred<void>();
        this.stopServers.push(deferred);
        return deferred;
    }

    public queueProbe(): DeferredValue<number | null> {
        const deferred = createDeferred<number | null>();
        this.probes.push(deferred);
        return deferred;
    }

    public isApp(): boolean {
        return this.app;
    }

    public servePath(path: string): Promise<number> {
        this.servePathCalls.push(path);
        const deferred = this.servePaths.shift();

        if (deferred === undefined) {
            return Promise.reject(
                new Error("test setup: unexpected servePath call"),
            );
        }

        return deferred.promise;
    }

    public stopServer(): Promise<void> {
        this.stopServerCalls.push(this.stopServerCalls.length);
        const deferred = this.stopServers.shift();

        if (deferred === undefined) {
            return Promise.reject(
                new Error("test setup: unexpected stopServer call"),
            );
        }

        return deferred.promise;
    }

    public serverIsRunningOnPort(): Promise<number | null> {
        this.serverIsRunningCalls.push(this.serverIsRunningCalls.length);
        const deferred = this.probes.shift();

        if (deferred === undefined) {
            return Promise.reject(
                new Error("test setup: unexpected probe call"),
            );
        }

        return deferred.promise;
    }
}

type TestController = {
    readonly workspace: () => Workspace;
    readonly requestTransition: RequestTransition;
    readonly environment: FakeEnvironment;
    readonly dispose: () => void;
};

const createTestController = (
    initial: Workspace,
    app = true,
): TestController => {
    const environment = new FakeEnvironment(app);

    const created = createRoot(dispose => {
        const [workspace, requestTransition] = createWorkspaceController(
            initial,
            environment,
        );

        return {workspace, requestTransition, dispose};
    });

    return {...created, environment};
};

/**
 * Lets a queued state write and the executor effect run.
 *
 * `flush()` applies Solid's batched writes and runs the executor effect, whose
 * `runActivity` starts in a microtask; the trailing awaits let that microtask
 * call the environment.
 */
const letControllerRun = async (): Promise<void> => {
    flush();
    await Promise.resolve();
    await Promise.resolve();
};

const localA = new LocalConnection("local-a", "Local A", "/tmp/a.everything");
const localB = new LocalConnection("local-b", "Local B", "/tmp/b.everything");
const remoteA = new RemoteConnection(
    "remote-a",
    "Remote A",
    "http://remote-a.test",
);
const remoteB = new RemoteConnection(
    "remote-b",
    "Remote B",
    "http://remote-b.test",
);

const withConnections = (connections: readonly Connection[]): Workspace => {
    let workspace = Workspace.empty();

    for (const connection of connections) {
        const next = workspace.withAddedConnection(connection);

        if (next === ConnectionAlreadyExists) {
            throw new Error("test setup: duplicate connection id");
        }

        workspace = next;
    }

    return workspace;
};

const connectedWorkspace = (
    connections: readonly Connection[],
    active: Connection,
    client: ConnectionClient,
): Workspace => {
    const workspace = withConnections(connections);
    const next = workspace.withActiveConnection(active.id, client);

    if (next === ConnectionDoesNotExist) {
        throw new Error("test setup: the active connection is missing");
    }

    return next;
};

const showPage = (workspace: Workspace, page: Page): Workspace => {
    const next = workspace.withCurrentPage(page);

    if (!(next instanceof Workspace)) {
        throw new Error("test setup: the page is not available");
    }

    return next;
};

const retired = async (client: ConnectionClient): Promise<boolean> =>
    isRetiredFailure(await client.compact());

const clientAt = (url: string): ConnectionClient => new ConnectionClient(url);

const idle = (): WorkspaceActivity => ({type: WorkspaceActivity.Idle});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("remote connections", () => {
    it("connects from disconnected synchronously", async () => {
        const controller = createTestController(withConnections([remoteA]));

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: remoteA.id,
            });

            expect(outcome).toBeInstanceOf(Promise);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().activeConnectionId()).toBe(
                remoteA.id,
            );
            expect(controller.workspace().connectionClient?.url).toBe(
                remoteA.url,
            );
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("switches synchronously and retires the old client", async () => {
        const oldClient = clientAt(remoteA.url);
        const controller = createTestController(
            connectedWorkspace([remoteA, remoteB], remoteA, oldClient),
        );

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: remoteB.id,
            });

            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(await retired(oldClient)).toBe(true);
            expect(controller.workspace().activeConnectionId()).toBe(
                remoteB.id,
            );
            expect(controller.workspace().connectionClient?.url).toBe(
                remoteB.url,
            );
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });
});

describe("local connections", () => {
    it("starts Connecting, publishes the client and becomes idle", async () => {
        const controller = createTestController(withConnections([localA]));
        const servePath = controller.environment.queueServePath();

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localA.id,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toEqual([
                    localA.filePath,
                ]),
            );

            expect(controller.workspace().activity.type).toBe(
                WorkspaceActivity.Connecting,
            );

            let settled = false;
            void outcome.then(() => {
                settled = true;
            });
            await Promise.resolve();
            expect(settled).toBe(false);

            servePath.resolve(3210);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().activeConnectionId()).toBe(localA.id);
            expect(controller.workspace().connectionClient?.url).toBe(
                "http://localhost:3210",
            );
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("fails back to disconnected when the server does not start", async () => {
        const controller = createTestController(withConnections([localA]));
        const servePath = controller.environment.queueServePath();
        const cause = new Error("servePath failed");

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localA.id,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toHaveLength(1),
            );

            servePath.reject(cause);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Failed,
                failure: {type: TransitionFailure.BackendRequestFailed, cause},
            });

            flush();

            expect(controller.workspace().isConnected()).toBe(false);
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("queues a connect while another local connect is running", async () => {
        const controller = createTestController(
            withConnections([localA, localB]),
        );
        const servePathA = controller.environment.queueServePath();
        const servePathB = controller.environment.queueServePath();

        try {
            const first = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localA.id,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toEqual([
                    localA.filePath,
                ]),
            );

            const second = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localB.id,
            });

            let secondSettled = false;
            void second.then(() => {
                secondSettled = true;
            });
            await Promise.resolve();
            expect(secondSettled).toBe(false);

            servePathA.resolve(3001);
            await expect(first).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });
            flush();

            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toEqual([
                    localA.filePath,
                    localB.filePath,
                ]),
            );

            servePathB.resolve(3002);
            await expect(second).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().activeConnectionId()).toBe(localB.id);
            expect(controller.workspace().connectionClient?.url).toBe(
                "http://localhost:3002",
            );
        } finally {
            controller.dispose();
        }
    });

    it("rejects a duplicate connect with AlreadyPending", async () => {
        const controller = createTestController(withConnections([localA]));
        const servePath = controller.environment.queueServePath();

        try {
            const first = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localA.id,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toHaveLength(1),
            );

            const duplicate = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localA.id,
            });

            expect(duplicate).toBeInstanceOf(Promise);
            await expect(duplicate).resolves.toEqual({
                type: TransitionOutcome.Failed,
                failure: TransitionFailure.AlreadyPending,
            });

            servePath.resolve(3000);
            await expect(first).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });
        } finally {
            controller.dispose();
        }
    });

    it("switches to a local target while keeping the old client until it loads", async () => {
        const oldClient = clientAt("http://localhost:1111");
        const controller = createTestController(
            connectedWorkspace([localA, localB], localA, oldClient),
        );
        const servePath = controller.environment.queueServePath();

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localB.id,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toEqual([
                    localB.filePath,
                ]),
            );

            expect(controller.workspace().activity.type).toBe(
                WorkspaceActivity.Connecting,
            );
            expect(controller.workspace().connectionClient).toBe(oldClient);
            expect(await retired(oldClient)).toBe(true);

            servePath.resolve(2222);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().activeConnectionId()).toBe(localB.id);
            expect(controller.workspace().connectionClient?.url).toBe(
                "http://localhost:2222",
            );
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("rolls a failed switch back to a fresh client of the previous connection", async () => {
        const oldClient = clientAt("http://localhost:1111");
        const initial = showPage(
            connectedWorkspace([localA, localB], localA, oldClient),
            {type: PageType.Things, searchText: "needle"},
        );
        const controller = createTestController(initial);
        const servePath = controller.environment.queueServePath();
        const cause = new Error("switch failed");

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localB.id,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toHaveLength(1),
            );

            servePath.reject(cause);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Failed,
                failure: {type: TransitionFailure.BackendRequestFailed, cause},
            });

            flush();

            expect(await retired(oldClient)).toBe(true);
            expect(controller.workspace().activeConnectionId()).toBe(localA.id);
            expect(controller.workspace().connectionClient).not.toBe(oldClient);
            expect(controller.workspace().connectionClient?.url).toBe(
                oldClient.url,
            );
            expect(controller.workspace().activity).toEqual(idle());
            expect(controller.workspace().currentPage).toEqual({
                type: PageType.Things,
                searchText: "needle",
            });
        } finally {
            controller.dispose();
        }
    });
});

describe("disconnect", () => {
    it("stops the local server and falls back to Home", async () => {
        const client = clientAt("http://localhost:1111");
        const initial = showPage(connectedWorkspace([localA], localA, client), {
            type: PageType.Things,
            searchText: "",
        });
        const controller = createTestController(initial);
        const stop = controller.environment.queueStopServer();

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Disconnect,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.stopServerCalls).toHaveLength(1),
            );

            expect(controller.workspace().activity.type).toBe(
                WorkspaceActivity.Stopping,
            );
            expect(await retired(client)).toBe(true);

            stop.resolve();
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().isConnected()).toBe(false);
            expect(controller.workspace().activity).toEqual(idle());
            expect(controller.workspace().currentPage).toEqual({
                type: PageType.Home,
            });
        } finally {
            controller.dispose();
        }
    });

    it("still disconnects when stopping the server fails", async () => {
        const client = clientAt("http://localhost:1111");
        const controller = createTestController(
            connectedWorkspace([localA], localA, client),
        );
        const stop = controller.environment.queueStopServer();
        const cause = new Error("stop failed");

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Disconnect,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.stopServerCalls).toHaveLength(1),
            );

            stop.reject(cause);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.AppliedWithFailure,
                failure: {type: TransitionFailure.BackendRequestFailed, cause},
            });

            flush();

            expect(controller.workspace().isConnected()).toBe(false);
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("disconnects a remote connection synchronously in the browser", async () => {
        const client = clientAt(remoteA.url);
        const controller = createTestController(
            connectedWorkspace([remoteA], remoteA, client),
            false,
        );

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.Disconnect,
            });

            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(await retired(client)).toBe(true);
            expect(controller.workspace().isConnected()).toBe(false);
            expect(controller.environment.stopServerCalls).toHaveLength(0);
        } finally {
            controller.dispose();
        }
    });
});

describe("remove", () => {
    it("removes the active local connection after stopping the server", async () => {
        const client = clientAt("http://localhost:1111");
        const initial = showPage(connectedWorkspace([localA], localA, client), {
            type: PageType.Things,
            searchText: "",
        });
        const controller = createTestController(initial);
        const stop = controller.environment.queueStopServer();

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.RemoveConnection,
                connectionId: localA.id,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.stopServerCalls).toHaveLength(1),
            );

            expect(controller.workspace().activity.type).toBe(
                WorkspaceActivity.Removing,
            );
            expect(await retired(client)).toBe(true);

            stop.resolve();
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().connectionById(localA.id)).toBe(
                undefined,
            );
            expect(controller.workspace().isConnected()).toBe(false);
            expect(controller.workspace().activity).toEqual(idle());
            expect(controller.workspace().currentPage).toEqual({
                type: PageType.Home,
            });
        } finally {
            controller.dispose();
        }
    });

    it("removes an inactive connection synchronously", async () => {
        const client = clientAt(remoteA.url);
        const controller = createTestController(
            connectedWorkspace([remoteA, remoteB], remoteA, client),
        );

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.RemoveConnection,
                connectionId: remoteB.id,
            });

            expect(outcome).toBeInstanceOf(Promise);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().connectionById(remoteB.id)).toBe(
                undefined,
            );
            expect(controller.workspace().activeConnectionId()).toBe(
                remoteA.id,
            );
            expect(controller.workspace().connectionClient).toBe(client);
            expect(controller.environment.stopServerCalls).toHaveLength(0);
        } finally {
            controller.dispose();
        }
    });
});

describe("startup reconnect", () => {
    it("stays disconnected when no server is running", async () => {
        const controller = createTestController(withConnections([localA]));
        const probe = controller.environment.queueProbe();

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.ReconnectToLocalServer,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(
                    controller.environment.serverIsRunningCalls,
                ).toHaveLength(1),
            );

            expect(controller.workspace().activity.type).toBe(
                WorkspaceActivity.Reconnecting,
            );

            probe.resolve(null);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().isConnected()).toBe(false);
            expect(controller.workspace().activity).toEqual(idle());
            expect(controller.workspace().connections).toEqual([localA]);
        } finally {
            controller.dispose();
        }
    });

    it("fails when the probe throws", async () => {
        const controller = createTestController(withConnections([localA]));
        const probe = controller.environment.queueProbe();
        const cause = new Error("probe failed");

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.ReconnectToLocalServer,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(
                    controller.environment.serverIsRunningCalls,
                ).toHaveLength(1),
            );

            probe.reject(cause);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Failed,
                failure: {type: TransitionFailure.BackendRequestFailed, cause},
            });

            flush();

            expect(controller.workspace().isConnected()).toBe(false);
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("fails when the serving path cannot be read", async () => {
        const controller = createTestController(withConnections([localA]));
        const probe = controller.environment.queueProbe();

        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response("denied", {status: 500})),
        );

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.ReconnectToLocalServer,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(
                    controller.environment.serverIsRunningCalls,
                ).toHaveLength(1),
            );

            probe.resolve(3000);

            const result = await outcome;

            expect(result.type).toBe(TransitionOutcome.Failed);

            if (result.type !== TransitionOutcome.Failed) {
                throw new Error("test expectation: the transition succeeded");
            }

            expect(result.failure).toEqual({
                type: TransitionFailure.ServingPathFailed,
                failure: {
                    kind: RequestFailure.HttpStatus,
                    status: 500,
                    body: "denied",
                },
            });

            flush();

            expect(controller.workspace().isConnected()).toBe(false);
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("adds a local connection for the served path", async () => {
        const controller = createTestController(withConnections([localB]));
        const probe = controller.environment.queueProbe();

        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response("/tmp/reconnected.everything")),
        );

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.ReconnectToLocalServer,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(
                    controller.environment.serverIsRunningCalls,
                ).toHaveLength(1),
            );

            probe.resolve(3000);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            const reconnected = controller
                .workspace()
                .connections.find(
                    connection =>
                        connection instanceof LocalConnection
                        && connection.filePath
                            === "/tmp/reconnected.everything",
                );

            expect(reconnected).toBeInstanceOf(LocalConnection);
            expect(controller.workspace().activeConnectionId()).toBe(
                reconnected?.id,
            );
            expect(controller.workspace().connectionClient?.url).toBe(
                "http://localhost:3000",
            );
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("reuses the connection of an already known path", async () => {
        const controller = createTestController(withConnections([localA]));
        const probe = controller.environment.queueProbe();

        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response(localA.filePath)),
        );

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.ReconnectToLocalServer,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(
                    controller.environment.serverIsRunningCalls,
                ).toHaveLength(1),
            );

            probe.resolve(3000);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().connections).toHaveLength(1);
            expect(controller.workspace().activeConnectionId()).toBe(localA.id);
            expect(controller.workspace().connectionClient?.url).toBe(
                "http://localhost:3000",
            );
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });

    it("requires the desktop app", async () => {
        const controller = createTestController(
            withConnections([localA]),
            false,
        );

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.ReconnectToLocalServer,
            });

            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Failed,
                failure: TransitionFailure.NotInApp,
            });

            flush();

            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });
});

describe("immediate transitions", () => {
    it("rejects an immediate transition while busy without a promise", async () => {
        const controller = createTestController(withConnections([localA]));
        controller.environment.queueServePath();

        try {
            controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localA.id,
            });

            await letControllerRun();

            const outcome = controller.requestTransition({
                type: TransitionType.ShowHome,
                mode: TransitionMode.Immediate,
            });

            expect(outcome).not.toBeInstanceOf(Promise);
            expect(outcome).toEqual({
                type: TransitionOutcome.Failed,
                failure: TransitionFailure.TransitionBusy,
            });

            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toHaveLength(1),
            );
            expect(controller.workspace().activity.type).toBe(
                WorkspaceActivity.Connecting,
            );

            // The connect receipt is resolved with `Cancelled` on teardown.
        } finally {
            controller.dispose();
        }
    });

    it("returns the outcome directly when idle", () => {
        const controller = createTestController(withConnections([remoteA]));

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.ShowHome,
                mode: TransitionMode.Immediate,
            });

            flush();

            expect(outcome).not.toBeInstanceOf(Promise);
            expect(outcome).toEqual({type: TransitionOutcome.Applied});
            expect(controller.workspace().currentPage).toEqual({
                type: PageType.Home,
            });
        } finally {
            controller.dispose();
        }
    });

    it("returns a promise for a synchronous transition when idle", async () => {
        const controller = createTestController(
            showPage(withConnections([remoteA]), {type: PageType.Connections}),
        );

        try {
            const outcome = controller.requestTransition({
                type: TransitionType.ShowHome,
            });

            expect(outcome).toBeInstanceOf(Promise);
            await expect(outcome).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().currentPage).toEqual({
                type: PageType.Home,
            });
        } finally {
            controller.dispose();
        }
    });
});

describe("queue failure policy", () => {
    it("settles a failed entry and continues with later entries", async () => {
        const controller = createTestController(
            withConnections([localA, localB]),
        );
        const servePathA = controller.environment.queueServePath();
        const servePathB = controller.environment.queueServePath();
        const cause = new Error("connect A failed");

        try {
            const connectA = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localA.id,
            });

            await letControllerRun();
            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toEqual([
                    localA.filePath,
                ]),
            );

            const showThings = controller.requestTransition({
                type: TransitionType.ShowPage,
                page: {type: PageType.Things, searchText: ""},
            });
            const rename = controller.requestTransition({
                type: TransitionType.RenameConnection,
                connectionId: localA.id,
                name: "Renamed A",
            });
            const connectB = controller.requestTransition({
                type: TransitionType.Connect,
                connectionId: localB.id,
            });

            servePathA.reject(cause);

            await expect(connectA).resolves.toEqual({
                type: TransitionOutcome.Failed,
                failure: {type: TransitionFailure.BackendRequestFailed, cause},
            });

            await expect(showThings).resolves.toEqual({
                type: TransitionOutcome.Failed,
                failure: ConnectionRequired,
            });
            await expect(rename).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().connectionById(localA.id)?.name).toBe(
                "Renamed A",
            );

            await vi.waitFor(() =>
                expect(controller.environment.servePathCalls).toEqual([
                    localA.filePath,
                    localB.filePath,
                ]),
            );

            servePathB.resolve(3002);
            await expect(connectB).resolves.toEqual({
                type: TransitionOutcome.Applied,
            });

            flush();

            expect(controller.workspace().activeConnectionId()).toBe(localB.id);
            expect(controller.workspace().activity).toEqual(idle());
        } finally {
            controller.dispose();
        }
    });
});

describe("teardown", () => {
    it("cancels queued and running transitions", async () => {
        const controller = createTestController(
            withConnections([localA, localB]),
        );
        const servePath = controller.environment.queueServePath();

        const connectA = controller.requestTransition({
            type: TransitionType.Connect,
            connectionId: localA.id,
        });

        await letControllerRun();
        await vi.waitFor(() =>
            expect(controller.environment.servePathCalls).toHaveLength(1),
        );

        const rename = controller.requestTransition({
            type: TransitionType.RenameConnection,
            connectionId: localA.id,
            name: "Renamed A",
        });
        const connectB = controller.requestTransition({
            type: TransitionType.Connect,
            connectionId: localB.id,
        });

        controller.dispose();

        const cancelled: TransitionOutcome = {
            type: TransitionOutcome.Failed,
            failure: TransitionFailure.Cancelled,
        };

        await expect(connectA).resolves.toEqual(cancelled);
        await expect(rename).resolves.toEqual(cancelled);
        await expect(connectB).resolves.toEqual(cancelled);

        // A completion after teardown must not commit anything.
        servePath.resolve(3000);
        await Promise.resolve();
        flush();

        expect(controller.workspace().isConnected()).toBe(false);
        expect(controller.workspace().activeConnectionId()).toBe(undefined);
        expect(controller.workspace().connectionById(localA.id)?.name).toBe(
            localA.name,
        );
    });
});
