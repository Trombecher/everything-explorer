import {createContext, createMemo, useContext} from "solid-js";

import type {ConnectionClient} from "@/connect";
import type {EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";
import {assertNever} from "@/util";

import {type Connection, type ConnectionId} from "./connection";
import {
    createEvaluateTabPage,
    type OpenTabPage,
    type TabPageId,
} from "./tabPage";
import type {WorkspaceHandle} from "./workspaceTransition";

export type {EvaluateTabPage, OpenTabPage, TabPageId} from "./tabPage";
export type {ConnectionId} from "./connection";

/**
 * The connection id does not refer to a connection.
 */
export const ConnectionDoesNotExist = Symbol();

/**
 * A connection with the same id is already present.
 */
export const ConnectionAlreadyExists = Symbol();

/**
 * The value would violate a {@link Workspace} invariant.
 */
export const InvalidWorkspace = Symbol();

/**
 * The page requires an active connection, but none is active.
 */
export const ConnectionRequired = Symbol();

/**
 * The tab page id does not refer to an open tab page.
 */
export const TabPageDoesNotExist = Symbol();

/**
 * The tab page belongs to a connection that is not the active one.
 */
export const TabPageNotInActiveConnection = Symbol();

/**
 * Every reason {@link Workspace.withCurrentPage} can reject a page.
 */
export type CurrentPageError =
    | typeof ConnectionRequired
    | typeof TabPageDoesNotExist
    | typeof TabPageNotInActiveConnection;

/**
 * Every reason a {@link Workspace} factory can reject its input.
 */
export type WorkspaceError =
    | typeof ConnectionDoesNotExist
    | typeof ConnectionAlreadyExists
    | typeof InvalidWorkspace;

export namespace WorkspaceActivity {
    export const Idle = Symbol();
    export const Connecting = Symbol();
    export const Stopping = Symbol();
    export const Removing = Symbol();
    export const Reconnecting = Symbol();
}

/**
 * The connection lifecycle transition that is currently in flight.
 *
 * The activity is part of the workspace value so the connection invariants and
 * the in-flight transition are enforced together. It is runtime-only: it is
 * never serialized, and {@link Workspace.restore} always produces `Idle`.
 *
 * `request` is the monotonic id that the controller assigns to a started
 * transition; it pairs the activity with the executor run and guards against
 * stale completions.
 */
export type WorkspaceActivity =
    | {readonly type: typeof WorkspaceActivity.Idle}
    | {
          readonly type: typeof WorkspaceActivity.Connecting;
          readonly connectionId: ConnectionId;
          readonly request: number;
      }
    | {
          readonly type: typeof WorkspaceActivity.Stopping;
          readonly connectionId: ConnectionId;
          readonly request: number;
      }
    | {
          readonly type: typeof WorkspaceActivity.Removing;
          readonly connectionId: ConnectionId;
          readonly request: number;
      }
    | {
          readonly type: typeof WorkspaceActivity.Reconnecting;
          readonly request: number;
      };

/**
 * The connection a non-idle activity is about; `Reconnecting` is not tied to a
 * specific connection and is `undefined` like `Idle`.
 */
const activityConnectionId = (
    activity: WorkspaceActivity,
): ConnectionId | undefined => {
    switch (activity.type) {
        case WorkspaceActivity.Idle:
        case WorkspaceActivity.Reconnecting:
            return undefined;
        case WorkspaceActivity.Connecting:
        case WorkspaceActivity.Stopping:
        case WorkspaceActivity.Removing:
            return activity.connectionId;
        default:
            return assertNever(activity);
    }
};

export namespace PageType {
    export const Home = Symbol();
    export const Things = Symbol();
    export const Validation = Symbol();
    export const Blobs = Symbol();
    export const InstanceProperties = Symbol();
    export const Connections = Symbol();
    export const AppSettings = Symbol();
    export const Debug = Symbol();
    export const Tab = Symbol();
}

export type PageType =
    | typeof PageType.Home
    | typeof PageType.Things
    | typeof PageType.Validation
    | typeof PageType.Blobs
    | typeof PageType.InstanceProperties
    | typeof PageType.Connections
    | typeof PageType.AppSettings
    | typeof PageType.Debug
    | typeof PageType.Tab;

export type FixedPageType = Exclude<PageType, typeof PageType.Tab>;

/**
 * A fixed page with its runtime state.
 *
 * The state belongs to the page value, so leaving the Things page and coming
 * back starts with an empty search instead of restoring an old one.
 */
export type FixedPage =
    | {
          readonly type:
              | typeof PageType.Home
              | typeof PageType.Validation
              | typeof PageType.Blobs
              | typeof PageType.InstanceProperties
              | typeof PageType.Connections
              | typeof PageType.AppSettings
              | typeof PageType.Debug;
      }
    | {readonly type: typeof PageType.Things; readonly searchText: string};

/**
 * The page that is currently shown.
 *
 * A fixed page is one of the app-wide pages (Home, Things, …). A tab page is a
 * reference to an open {@link OpenTabPage} of the active connection.
 */
export type Page =
    | FixedPage
    | {readonly type: typeof PageType.Tab; readonly id: TabPageId};

export const fixedPageOf = (page: Page): FixedPage | undefined =>
    page.type === PageType.Tab ? undefined : page;

export const tabPageIdOf = (page: Page): TabPageId | undefined =>
    page.type === PageType.Tab ? page.id : undefined;

/**
 * The Home fixed page.
 *
 * Home carries no runtime state, so all transitions can share this instance.
 */
const homePage: FixedPage = {type: PageType.Home};

const sameFixedPage = (a: FixedPage, b: FixedPage): boolean => {
    if (a.type !== b.type) return false;

    if (a.type === PageType.Things && b.type === PageType.Things) {
        return a.searchText === b.searchText;
    }

    return true;
};

const tabPage = (id: TabPageId): Page => ({type: PageType.Tab, id});

/**
 * Whether a fixed page shows content of the active knowledge base.
 *
 * Those pages cannot be shown while disconnected; selecting one is an invalid
 * transition until a connection is active.
 */
export const fixedPageRequiresConnection = (page: FixedPageType): boolean =>
    page !== PageType.Home
    && page !== PageType.Connections
    && page !== PageType.AppSettings
    && page !== PageType.Debug;

/**
 * Whether a page may be shown while no connection is active.
 */
export const pageIsValidWithoutConnection = (page: Page): boolean => {
    const fixedPage = fixedPageOf(page);

    return (
        fixedPage !== undefined && !fixedPageRequiresConnection(fixedPage.type)
    );
};

const hasId = (id: string): boolean => typeof id === "string" && id.length > 0;

const withoutKey = <T>(
    record: Readonly<Record<string, T>>,
    key: string,
): Readonly<Record<string, T>> => {
    if (record[key] === undefined) return record;

    return Object.fromEntries(
        Object.entries(record).filter(([candidate]) => candidate !== key),
    );
};

const withoutValue = <T>(
    record: Readonly<Record<string, T>>,
    value: T,
): Readonly<Record<string, T>> => {
    const entries = Object.entries(record).filter(
        ([, candidate]) => candidate !== value,
    );

    return entries.length === Object.keys(record).length
        ? record
        : Object.fromEntries(entries);
};

/**
 * The app workspace state: connections, their open tab pages and the page that
 * is currently shown. Instances are immutable; every transition returns a new
 * `Workspace`.
 *
 * Invariants:
 *
 * - Connection ids are non-empty and unique;
 * - If `lastUsedConnectionId` is defined, it refers to a connection;
 * - If `connectionClient` is defined, `lastUsedConnectionId` is defined.
 * - Tab page ids are non-empty and unique;
 * - Every `OpenTabPage.connectionId` refers to a connection;
 * - Every `activeTabPageByConnection` entry refers to an open tab page of that
 *   connection;
 * - If `currentPage` is a fixed page that requires a connection, a connection is
 *   active;
 * - If `currentPage` is a tab page, it is an open tab page of the active
 *   connection, and that connection is connected.
 * - While disconnected, `currentPage` is a fixed page that does not require a
 *   connection.
 * - A Things fixed page carries its search text, which may be empty.
 * - `activity` is `Idle` unless a connection lifecycle transition is in flight.
 * - A `Connecting` activity targets an existing connection that is not the active
 *   one; while it starts from a disconnected workspace, `currentPage` is valid
 *   without a connection.
 * - `Stopping` and `Removing` activities have an active client and target the
 *   active connection.
 * - A `Reconnecting` activity has no active client and shows a page that is valid
 *   without a connection.
 */
export class Workspace {
    public static empty(): Workspace {
        return new Workspace([], undefined, undefined, [], {}, homePage, {
            type: WorkspaceActivity.Idle,
        });
    }

    /**
     * Restores a state from untrusted data.
     *
     * Connections with invalid or duplicate ids are dropped, and an invalid
     * remembered id is forgotten. Tab pages with an invalid or duplicate id, an
     * unknown kind, or a connection that no longer exists are dropped. The
     * restored state is never connected and shows Home.
     */
    public static restore(
        connections: readonly Connection[],
        lastUsedConnectionId: ConnectionId | undefined,
        openTabPages: readonly OpenTabPage[],
    ): Workspace {
        const unique: Connection[] = [];
        const connectionIds = new Set<ConnectionId>();

        for (const connection of connections) {
            if (!hasId(connection.id)) continue;
            if (connectionIds.has(connection.id)) continue;

            connectionIds.add(connection.id);
            unique.push(connection);
        }

        const restoredLastUsedId =
            lastUsedConnectionId !== undefined
            && connectionIds.has(lastUsedConnectionId)
                ? lastUsedConnectionId
                : undefined;

        const tabPages: OpenTabPage[] = [];
        const tabPageIds = new Set<TabPageId>();

        for (const candidate of openTabPages) {
            if (candidate.kind !== TabPageKind.Evaluate) continue;
            if (!hasId(candidate.id)) continue;
            if (tabPageIds.has(candidate.id)) continue;
            if (!hasId(candidate.connectionId)) continue;
            if (!connectionIds.has(candidate.connectionId)) continue;

            tabPageIds.add(candidate.id);
            tabPages.push(candidate);
        }

        return new Workspace(
            unique,
            restoredLastUsedId,
            undefined,
            tabPages,
            {},
            homePage,
            {type: WorkspaceActivity.Idle},
        );
    }

    private constructor(
        public readonly connections: readonly Connection[],
        public readonly lastUsedConnectionId: ConnectionId | undefined,
        /**
         * The client of the active connection; a new instance on every connect.
         *
         * Its identity keys state that must not outlive a reconnect (such as a
         * validation result); UI state that should survive one is keyed by the
         * connection id instead. Keep the client out of stores and projections
         * so identity checks stay plain object identity.
         */
        public readonly connectionClient: ConnectionClient | undefined,
        public readonly openTabPages: readonly OpenTabPage[],
        /**
         * Connection id → remembered tab page id; absent = none.
         */
        public readonly activeTabPageByConnection: Readonly<
            Record<ConnectionId, TabPageId>
        >,
        public readonly currentPage: Page,
        public readonly activity: WorkspaceActivity,
    ) {
        this.assertActivityInvariants();
    }

    /**
     * Checks the invariants that involve `activity`.
     *
     * Every public transition validates its input and returns an error value
     * before it constructs a value, so a violation here can only come from a
     * bug in this class.
     */
    private assertActivityInvariants(): void {
        const {activity} = this;

        if (activity.type === WorkspaceActivity.Idle) return;

        if (activity.type === WorkspaceActivity.Reconnecting) {
            // `withReconnecting` only records this activity for a disconnected
            // workspace that shows a page valid without a connection, and
            // removing the remembered connection clears that id.
            if (this.connectionClient !== undefined) {
                throw new Error(
                    "there is a bug in Workspace; invariant `Reconnecting has no active client` is violated",
                );
            }

            if (!pageIsValidWithoutConnection(this.currentPage)) {
                throw new Error(
                    "there is a bug in Workspace; invariant `Reconnecting shows a page that is valid without a connection` is violated",
                );
            }

            if (
                this.lastUsedConnectionId !== undefined
                && this.connectionById(this.lastUsedConnectionId) === undefined
            ) {
                throw new Error(
                    "there is a bug in Workspace; invariant `a defined lastUsedConnectionId refers to a connection` is violated",
                );
            }

            return;
        }

        if (this.connectionById(activity.connectionId) === undefined) {
            throw new Error(
                "there is a bug in Workspace; invariant `the activity connection exists` is violated",
            );
        }

        if (activity.type === WorkspaceActivity.Connecting) {
            // `withConnecting` rejects the active connection as target and only
            // records this activity after checking the target id and, while
            // disconnected, the page.
            if (this.activeConnectionId() === activity.connectionId) {
                throw new Error(
                    "there is a bug in Workspace; invariant `Connecting targets a connection that is not active` is violated",
                );
            }

            if (
                this.connectionClient === undefined
                && !pageIsValidWithoutConnection(this.currentPage)
            ) {
                throw new Error(
                    "there is a bug in Workspace; invariant `Connecting while disconnected shows a page that is valid without a connection` is violated",
                );
            }

            return;
        }

        // `activity` is `Stopping` or `Removing` from here on. `withStopping`
        // and `withRemoving` require an active client for the same connection.
        if (this.connectionClient === undefined) {
            throw new Error(
                "there is a bug in Workspace; invariant `Stopping and Removing have an active client` is violated",
            );
        }

        if (this.activeConnectionId() !== activity.connectionId) {
            throw new Error(
                "there is a bug in Workspace; invariant `Stopping and Removing target the active connection` is violated",
            );
        }
    }

    public isConnected(): boolean {
        return this.connectionClient !== undefined;
    }

    /**
     * Whether a connection lifecycle transition is in flight.
     */
    public isBusy(): boolean {
        return this.activity.type !== WorkspaceActivity.Idle;
    }

    public connectionById(id: ConnectionId): Connection | undefined {
        return this.connections.find(connection => connection.id === id);
    }

    public indexOfConnectionId(id: ConnectionId): number | undefined {
        const index = this.connections.findIndex(
            connection => connection.id === id,
        );

        return index === -1 ? undefined : index;
    }

    public lastUsedConnection(): Connection | undefined {
        const id = this.lastUsedConnectionId;

        return id === undefined ? undefined : this.connectionById(id);
    }

    public activeConnection(): Connection | undefined {
        // The "client implies an id" invariant makes this check enough.
        if (this.connectionClient === undefined) return undefined;

        return this.lastUsedConnection();
    }

    public activeConnectionId(): ConnectionId | undefined {
        const connection = this.activeConnection();

        return connection?.id;
    }

    /**
     * The atom search text of the Things fixed page, or `""` when another page
     * is shown.
     */
    public atomSearchText(): string {
        const page = fixedPageOf(this.currentPage);

        return page?.type === PageType.Things ? page.searchText : "";
    }

    /**
     * Shows the Things fixed page with the given atom search text.
     *
     * The text is part of the page value, so it disappears when another page is
     * shown instead.
     */
    public withAtomSearchText(
        text: string,
    ): Workspace | typeof ConnectionRequired {
        if (!this.isConnected()) return ConnectionRequired;

        return this.withShownFixedPage({
            type: PageType.Things,
            searchText: text,
        });
    }

    public tabPageById(id: TabPageId): OpenTabPage | undefined {
        return this.openTabPages.find(page => page.id === id);
    }

    public tabPagesFor(connectionId: ConnectionId): readonly OpenTabPage[] {
        return this.openTabPages.filter(
            page => page.connectionId === connectionId,
        );
    }

    public tabPagesForActiveConnection(): readonly OpenTabPage[] {
        const id = this.activeConnectionId();
        if (id === undefined) return [];

        return this.tabPagesFor(id);
    }

    /**
     * Shows `page`.
     *
     * A fixed page that requires a connection is rejected while disconnected
     * instead of being remembered; callers must first restore a connection or
     * show a page that is valid without one.
     *
     * A tab page is only shown when it is an open tab page of the active
     * connection. Other tab pages are rejected with a specific error value.
     */
    public withCurrentPage(page: Page): Workspace | CurrentPageError {
        if (page.type === PageType.Tab) {
            const connectionId = this.activeConnectionId();
            if (connectionId === undefined) return ConnectionRequired;

            const openTabPage = this.tabPageById(page.id);
            if (openTabPage === undefined) return TabPageDoesNotExist;
            if (openTabPage.connectionId !== connectionId) {
                return TabPageNotInActiveConnection;
            }

            if (
                this.activeTabPageByConnection[connectionId] === page.id
                && tabPageIdOf(this.currentPage) === page.id
            ) {
                return this;
            }

            return new Workspace(
                this.connections,
                this.lastUsedConnectionId,
                this.connectionClient,
                this.openTabPages,
                {...this.activeTabPageByConnection, [connectionId]: page.id},
                page,
                this.activity,
            );
        }

        if (fixedPageRequiresConnection(page.type) && !this.isConnected()) {
            return ConnectionRequired;
        }

        return this.withShownFixedPage(page);
    }

    /**
     * Shows the Home fixed page.
     *
     * Home never requires a connection, so this transition always succeeds.
     */
    public withHomePage(): Workspace {
        return this.withShownFixedPage(homePage);
    }

    /**
     * Shows a fixed page that may be shown in the current state.
     *
     * The caller has already established that a page which requires a
     * connection has one.
     */
    private withShownFixedPage(page: FixedPage): Workspace {
        const connectionId = this.activeConnectionId();
        const activeTabPageByConnection =
            connectionId === undefined
                ? this.activeTabPageByConnection
                : withoutKey(this.activeTabPageByConnection, connectionId);

        const currentFixedPage = fixedPageOf(this.currentPage);

        if (
            currentFixedPage !== undefined
            && sameFixedPage(currentFixedPage, page)
            && activeTabPageByConnection === this.activeTabPageByConnection
        ) {
            return this;
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            this.openTabPages,
            activeTabPageByConnection,
            page,
            this.activity,
        );
    }

    /**
     * Appends an evaluate tab page to the active connection and shows it.
     *
     * Does nothing while disconnected.
     */
    public withOpenedEvaluateTabPage(
        initialObject: EverythingObject,
    ): Workspace {
        const connectionId = this.activeConnectionId();
        if (connectionId === undefined) return this;

        const page = createEvaluateTabPage(connectionId, initialObject);

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            [...this.openTabPages, page],
            {...this.activeTabPageByConnection, [connectionId]: page.id},
            tabPage(page.id),
            this.activity,
        );
    }

    /**
     * Closes a tab page.
     *
     * Closing the current tab page activates its right neighbour, otherwise its
     * left one. Closing the last tab page of the active connection shows Home,
     * matching the shortcut and the tab list.
     */
    public withClosedTabPage(id: TabPageId): Workspace {
        const page = this.tabPageById(id);
        if (page === undefined) return this;

        const connectionId = page.connectionId;
        const connectionPages = this.tabPagesFor(connectionId);
        const closedIndex = connectionPages.findIndex(
            candidate => candidate.id === id,
        );
        const openTabPages = this.openTabPages.filter(
            candidate => candidate.id !== id,
        );
        const remainingPages = openTabPages.filter(
            candidate => candidate.connectionId === connectionId,
        );
        const neighbour =
            remainingPages[closedIndex] ?? remainingPages[closedIndex - 1];

        let activeTabPageByConnection = withoutValue(
            this.activeTabPageByConnection,
            id,
        );

        const isActiveConnection = this.activeConnectionId() === connectionId;
        const lastOfConnection = remainingPages.length === 0;
        const currentClosed = tabPageIdOf(this.currentPage) === id;

        let currentPage = this.currentPage;

        if (currentClosed) {
            if (neighbour === undefined) {
                currentPage = homePage;
            } else {
                activeTabPageByConnection = {
                    ...activeTabPageByConnection,
                    [connectionId]: neighbour.id,
                };
                currentPage = tabPage(neighbour.id);
            }
        } else if (isActiveConnection && lastOfConnection) {
            // The tab list's close action shows Home after the last tab of the
            // active connection is gone, even when that tab was not current.
            currentPage = homePage;
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            openTabPages,
            activeTabPageByConnection,
            currentPage,
            this.activity,
        );
    }

    /**
     * Closes every other tab page of the tab page's connection and shows it.
     *
     * Tab pages of other connections are never touched.
     */
    public withClosedOtherTabPages(id: TabPageId): Workspace {
        const page = this.tabPageById(id);
        if (page === undefined) return this;

        const connectionId = page.connectionId;
        const openTabPages = this.openTabPages.filter(
            candidate =>
                candidate.connectionId !== connectionId || candidate.id === id,
        );

        const activeTabPageByConnection = {
            ...withoutKey(this.activeTabPageByConnection, connectionId),
            [connectionId]: id,
        };

        const currentPage =
            this.activeConnectionId() === connectionId
                ? tabPage(id)
                : this.currentPage;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            openTabPages,
            activeTabPageByConnection,
            currentPage,
            this.activity,
        );
    }

    /**
     * Closes every tab page of a connection and shows Home when it is the
     * active connection.
     */
    public withClosedTabPages(connectionId: ConnectionId): Workspace {
        if (!hasId(connectionId)) return this;

        const openTabPages = this.openTabPages.filter(
            page => page.connectionId !== connectionId,
        );
        const activeTabPageByConnection = withoutKey(
            this.activeTabPageByConnection,
            connectionId,
        );

        const isActiveConnection = this.activeConnectionId() === connectionId;

        if (
            openTabPages.length === this.openTabPages.length
            && activeTabPageByConnection === this.activeTabPageByConnection
            && !isActiveConnection
        ) {
            return this;
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            openTabPages,
            activeTabPageByConnection,
            isActiveConnection ? homePage : this.currentPage,
            this.activity,
        );
    }

    /**
     * Moves a tab page within the tab page list of its own connection.
     *
     * `targetIndex` is the index in that connection's derived tab page list.
     * The tab page is removed from its old position before it is inserted, so
     * `0` always means "first" and `length - 1` always means "last" for that
     * connection. Tab pages of other connections keep both their relative order
     * and their positions in `openTabPages`; only the subsequence of the moved
     * page's connection is replaced.
     *
     * Unknown ids, indices outside that connection's list and moves that do not
     * change the order return `this`.
     */
    public withReorderedTabPage(id: TabPageId, targetIndex: number): Workspace {
        const page = this.tabPageById(id);
        if (page === undefined) return this;
        if (!Number.isInteger(targetIndex)) return this;

        const connectionPages = this.tabPagesFor(page.connectionId);
        const sourceIndex = connectionPages.indexOf(page);

        if (
            sourceIndex === -1
            || targetIndex < 0
            || targetIndex >= connectionPages.length
            || targetIndex === sourceIndex
        ) {
            return this;
        }

        const reordered = [...connectionPages];
        reordered.splice(sourceIndex, 1);
        reordered.splice(targetIndex, 0, page);

        // Fill the connection's own slots with the new subsequence. Every other
        // tab page stays at the same index, so reordering one connection never
        // disturbs another one.
        let next = 0;
        const openTabPages = this.openTabPages.map(candidate => {
            if (candidate.connectionId !== page.connectionId) {
                return candidate;
            }

            const replacement = reordered[next];
            next += 1;

            return replacement ?? candidate;
        });

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            this.activity,
        );
    }

    /**
     * Starts connecting to `connectionId`.
     *
     * The caller runs the connection I/O; this transition only records the
     * activity. Requires an idle workspace, a target connection that exists and
     * that is not already the active connection. A switch records the new
     * target while the old client stays until it is replaced by
     * {@link withActiveConnection}.
     */
    public withConnecting(
        connectionId: ConnectionId,
        request: number,
    ): Workspace | typeof ConnectionDoesNotExist | typeof InvalidWorkspace {
        if (this.isBusy()) return InvalidWorkspace;
        if (this.connectionById(connectionId) === undefined) {
            return ConnectionDoesNotExist;
        }
        if (this.activeConnectionId() === connectionId) return InvalidWorkspace;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            {type: WorkspaceActivity.Connecting, connectionId, request},
        );
    }

    /**
     * Starts stopping the server of the active connection.
     *
     * The caller runs the backend call; this transition only records the
     * activity. Requires an idle workspace whose active connection is
     * `connectionId`.
     */
    public withStopping(
        connectionId: ConnectionId,
        request: number,
    ): Workspace | typeof InvalidWorkspace {
        if (this.isBusy()) return InvalidWorkspace;
        if (this.activeConnectionId() !== connectionId) return InvalidWorkspace;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            {type: WorkspaceActivity.Stopping, connectionId, request},
        );
    }

    /**
     * Starts removing the active connection.
     *
     * The caller runs the backend call and commits with
     * {@link withRemovedConnection}; this transition only records the activity.
     * Requires an idle workspace whose active connection is `connectionId`.
     */
    public withRemoving(
        connectionId: ConnectionId,
        request: number,
    ): Workspace | typeof InvalidWorkspace {
        if (this.isBusy()) return InvalidWorkspace;
        if (this.activeConnectionId() !== connectionId) return InvalidWorkspace;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            {type: WorkspaceActivity.Removing, connectionId, request},
        );
    }

    /**
     * Starts reconnecting to the local server.
     *
     * The caller probes and publishes the connection; this transition only
     * records the activity. Requires an idle, disconnected workspace on a page
     * that is valid without a connection.
     */
    public withReconnecting(
        request: number,
    ): Workspace | typeof InvalidWorkspace {
        if (this.isBusy()) return InvalidWorkspace;
        if (this.isConnected()) return InvalidWorkspace;
        if (!pageIsValidWithoutConnection(this.currentPage)) {
            return InvalidWorkspace;
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            {type: WorkspaceActivity.Reconnecting, request},
        );
    }

    /**
     * Connects to the connection with `connectionId`.
     *
     * The caller is responsible for creating the client (spinning up the local
     * server or constructing an HTTP client). This transition only records the
     * result and re-checks the invariants. The connection's remembered tab page
     * is restored; otherwise the current fixed page is kept, or Home is shown
     * when the current page is a tab of another connection. The activity
     * returns to `Idle`.
     */
    public withActiveConnection(
        connectionId: ConnectionId,
        client: ConnectionClient,
    ): Workspace | typeof ConnectionDoesNotExist {
        const connection = this.connectionById(connectionId);
        if (connection === undefined) return ConnectionDoesNotExist;

        return new Workspace(
            this.connections,
            connection.id,
            client,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.pageForConnection(connection.id),
            {type: WorkspaceActivity.Idle},
        );
    }

    /**
     * Replaces the active client with a fresh instance without changing the
     * active connection, the page or the tab pages, and returns to `Idle`.
     *
     * Used to roll back a failed switch: the retired client cannot be revived,
     * so the previous connection gets a fresh client. A disconnected workspace
     * has no client to replace and is returned unchanged.
     */
    public withReplacedClient(client: ConnectionClient): Workspace {
        if (this.connectionClient === undefined) return this;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            client,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            {type: WorkspaceActivity.Idle},
        );
    }

    /**
     * Returns to `Idle` without changing anything else.
     *
     * Used when a connect from a disconnected workspace fails; the workspace
     * state itself is unchanged.
     */
    public withIdleActivity(): Workspace {
        if (this.activity.type === WorkspaceActivity.Idle) return this;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            this.connectionClient,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            {type: WorkspaceActivity.Idle},
        );
    }

    /**
     * Disconnects but remembers the last used connection so the sidebar can
     * offer to reconnect to it.
     *
     * The connection's remembered tab page is forgotten (see
     * `activeTabPageByConnection`). A current page that requires a connection
     * falls back to Home in the same transition, and the activity returns to
     * `Idle`, so this transition is total. A disconnected workspace is returned
     * unchanged.
     */
    public withoutActiveConnection(): Workspace {
        if (this.connectionClient === undefined) return this;

        const connectionId = this.activeConnectionId();

        if (connectionId === undefined) {
            // Proven unreachable: `connectionClient` implies
            // `lastUsedConnectionId`, which refers to a connection.
            throw new Error(
                "there is a bug in Workspace; invariant `connectionClient implies lastUsedConnectionId` is violated",
            );
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            undefined,
            this.openTabPages,
            withoutKey(this.activeTabPageByConnection, connectionId),
            pageIsValidWithoutConnection(this.currentPage)
                ? this.currentPage
                : homePage,
            {type: WorkspaceActivity.Idle},
        );
    }

    /**
     * Prepends a connection.
     *
     * Returns {@link ConnectionAlreadyExists} when a connection with the same id
     * is already in the list. Callers that want to reuse a connection by its
     * address should look it up before creating a new one.
     */
    public withAddedConnection(
        connection: Connection,
    ): Workspace | typeof ConnectionAlreadyExists {
        if (this.connectionById(connection.id) !== undefined) {
            return ConnectionAlreadyExists;
        }

        return new Workspace(
            [connection, ...this.connections],
            this.lastUsedConnectionId,
            this.connectionClient,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            this.activity,
        );
    }

    /**
     * Renames a connection.
     *
     * Renaming preserves the connection id, so no tab page or page repair is
     * needed.
     */
    public withRenamedConnection(
        connectionId: ConnectionId,
        newName: string,
    ): Workspace | typeof ConnectionDoesNotExist {
        const connection = this.connectionById(connectionId);
        if (connection === undefined) return ConnectionDoesNotExist;

        const renamed = connection.withName(newName);
        if (renamed === connection) return this;

        return new Workspace(
            this.connections.map(candidate =>
                candidate.id === connectionId ? renamed : candidate,
            ),
            this.lastUsedConnectionId,
            this.connectionClient,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
            this.activity,
        );
    }

    /**
     * Removes a connection and its tab pages.
     *
     * Removing the active connection also drops the active client, returns the
     * activity to `Idle`, falls back to Home when the current page requires a
     * connection, and forgets that connection's displayed tab page. Stopping a
     * local server is the caller's job: the state itself cannot await.
     *
     * Returns {@link InvalidWorkspace} when `connectionId` is the target of a
     * non-idle activity; the public value constructor must never produce an
     * invalid value. A connection that is not the activity target can be
     * removed while another lifecycle transition is in flight.
     */
    public withRemovedConnection(
        connectionId: ConnectionId,
    ): Workspace | typeof ConnectionDoesNotExist | typeof InvalidWorkspace {
        const connection = this.connectionById(connectionId);
        if (connection === undefined) return ConnectionDoesNotExist;

        if (activityConnectionId(this.activity) === connectionId) {
            return InvalidWorkspace;
        }

        const wasActive =
            this.connectionClient !== undefined
            && this.lastUsedConnectionId === connectionId;

        let lastUsedConnectionId = this.lastUsedConnectionId;

        if (wasActive || lastUsedConnectionId === connectionId) {
            lastUsedConnectionId = undefined;
        }

        return new Workspace(
            this.connections.filter(candidate => candidate.id !== connectionId),
            lastUsedConnectionId,
            wasActive ? undefined : this.connectionClient,
            this.openTabPages.filter(
                page => page.connectionId !== connectionId,
            ),
            withoutKey(this.activeTabPageByConnection, connectionId),
            wasActive && !pageIsValidWithoutConnection(this.currentPage)
                ? homePage
                : this.currentPage,
            wasActive ? {type: WorkspaceActivity.Idle} : this.activity,
        );
    }

    /**
     * The page to show for `connectionId`: its remembered tab page when it
     * still exists, otherwise the current fixed page, or Home when the current
     * page is a tab of another connection. The caller has established that the
     * connection is active.
     */
    private pageForConnection(connectionId: ConnectionId): Page {
        const id = this.activeTabPageByConnection[connectionId];
        const page = id === undefined ? undefined : this.tabPageById(id);

        if (page !== undefined) return tabPage(page.id);

        return fixedPageOf(this.currentPage) ?? homePage;
    }
}

/**
 * Whether `value` is a failure of {@link Workspace.withCurrentPage}.
 */
export const isCurrentPageError = (
    value: Workspace | CurrentPageError,
): value is CurrentPageError =>
    value === ConnectionRequired
    || value === TabPageDoesNotExist
    || value === TabPageNotInActiveConnection;

/**
 * The workspace value and the transition function that changes it.
 *
 * The controller owns the underlying signal and is its only writer, so a
 * consumer can never replace the workspace with a hand-built value.
 */
export const WorkspaceStateContext = createContext<WorkspaceHandle>();

export const useWorkspaceState = () => useContext(WorkspaceStateContext);

/**
 * The connection lifecycle activity that is currently in flight.
 *
 * Kept as its own memo so readers that only care about the lifecycle do not
 * re-run for unrelated workspace transitions.
 */
export const useWorkspaceActivity = () => {
    const [workspace] = useWorkspaceState();

    return createMemo(() => workspace().activity);
};

/**
 * Whether a connection lifecycle transition is in flight.
 */
export const useIsWorkspaceBusy = () => {
    const [workspace] = useWorkspaceState();

    return createMemo(() => workspace().isBusy());
};

/**
 * The page that is currently shown. This is a field of the workspace state; the
 * hook only makes reading it reactive.
 */
export const useCurrentPage = () => {
    const [workspace] = useWorkspaceState();

    return createMemo(() => workspace().currentPage);
};

/**
 * The client of the active connection, or `undefined` while disconnected.
 *
 * Kept as its own memo so readers that only care about the client identity do
 * not re-run for unrelated workspace transitions.
 */
export const useActiveConnectionClient = () => {
    const [workspace] = useWorkspaceState();

    return createMemo(() => workspace().connectionClient);
};

/**
 * The id of the active connection, or `undefined` while disconnected.
 *
 * Kept as its own memo so readers that only care about the knowledge base
 * identity do not re-run for unrelated workspace transitions.
 */
export const useActiveConnectionId = () => {
    const [workspace] = useWorkspaceState();

    return createMemo(() => workspace().activeConnectionId());
};

/**
 * The open tab pages of the active connection, in open order.
 */
export const useTabPagesOfActiveConnection = () => {
    const [workspace] = useWorkspaceState();

    return createMemo<readonly OpenTabPage[]>(() =>
        workspace().tabPagesForActiveConnection(),
    );
};
