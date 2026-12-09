import {createContext, createMemo, useContext} from "solid-js";

import type {ConnectionClient} from "@/connect";
import type {EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";

import {type Connection, type ConnectionId} from "./connection";
import type {SignalStateHandle} from "./stateHandle";
import {
    createEvaluateTabPage,
    type OpenTabPage,
    type TabPageId,
} from "./tabPage";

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
 * The whole mutable app workspace: connections, their open tab pages and the
 * page that is currently shown.
 *
 * The state is merged because the current page is not a local invariant of the
 * navigation or the tab list alone: a tab page may only be current while its
 * connection is the active one. Keeping `currentPage` next to the connections
 * and tab pages lets every connection transition repair the page in the same
 * transition instead of deriving a fallback later.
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
 *
 * `connectionClient` and the fixed page search text are runtime-only. They are
 * never serialized.
 */
export class Workspace {
    public static empty(): Workspace {
        return new Workspace([], undefined, undefined, [], {}, homePage);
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
    ) {}

    public isConnected(): boolean {
        return this.connectionClient !== undefined;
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
        );
    }

    /**
     * Connects to the connection with `connectionId`.
     *
     * The caller is responsible for creating the client (spinning up the local
     * server or constructing an HTTP client). This transition only records the
     * result and re-checks the invariants. The connection's remembered tab page
     * is restored; otherwise the current fixed page is kept, or Home is shown
     * when the current page is a tab of another connection.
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
        );
    }

    /**
     * Disconnects but remembers the last used connection so the sidebar can
     * offer to reconnect to it.
     *
     * The connection's remembered tab page is forgotten (see
     * `activeTabPageByConnection`). The current page must already be valid
     * while disconnected; otherwise the transition returns
     * {@link InvalidWorkspace} and the caller has to show a valid fixed page
     * first.
     */
    public withoutActiveConnection(): Workspace | typeof InvalidWorkspace {
        if (this.connectionClient === undefined) return this;

        const connectionId = this.activeConnectionId();

        if (connectionId === undefined) {
            // Proven unreachable: `connectionClient` implies
            // `lastUsedConnectionId`, which refers to a connection.
            throw new Error(
                "there is a bug in Workspace; invariant `connectionClient implies lastUsedConnectionId` is violated",
            );
        }

        if (!pageIsValidWithoutConnection(this.currentPage)) {
            return InvalidWorkspace;
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionId,
            undefined,
            this.openTabPages,
            withoutKey(this.activeTabPageByConnection, connectionId),
            this.currentPage,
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
        );
    }

    /**
     * Removes a connection and its tab pages.
     *
     * Removing the active connection also drops the active client and forgets
     * that connection's displayed tab page. The current page must already be
     * valid while disconnected; otherwise the transition returns
     * {@link InvalidWorkspace}. Stopping a local server is the caller's job: the
     * state itself cannot await.
     */
    public withRemovedConnection(
        connectionId: ConnectionId,
    ): Workspace | typeof ConnectionDoesNotExist | typeof InvalidWorkspace {
        const connection = this.connectionById(connectionId);
        if (connection === undefined) return ConnectionDoesNotExist;

        const wasActive =
            this.connectionClient !== undefined
            && this.lastUsedConnectionId === connectionId;

        if (wasActive && !pageIsValidWithoutConnection(this.currentPage)) {
            return InvalidWorkspace;
        }

        let lastUsedConnectionId = this.lastUsedConnectionId;
        let connectionClient = this.connectionClient;

        if (wasActive || lastUsedConnectionId === connectionId) {
            lastUsedConnectionId = undefined;
            connectionClient = undefined;
        }

        return new Workspace(
            this.connections.filter(candidate => candidate.id !== connectionId),
            lastUsedConnectionId,
            connectionClient,
            this.openTabPages.filter(
                page => page.connectionId !== connectionId,
            ),
            withoutKey(this.activeTabPageByConnection, connectionId),
            this.currentPage,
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
 * The accessor/setter pair for the workspace state.
 */
export const WorkspaceStateContext =
    createContext<SignalStateHandle<Workspace>>();

export const useWorkspaceState = () => useContext(WorkspaceStateContext);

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
