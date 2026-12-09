import {createContext, createMemo, useContext} from "solid-js";

import type {ConnectionClient} from "@/connect";
import type {EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";

import {connectionKey, type Connection} from "./connection";
import type {SignalStateHandle} from "./stateHandle";
import {createEvaluateTabPage, type OpenTabPage} from "./tabPage";

export type {EvaluateTabPage, OpenTabPage} from "./tabPage";

/**
 * The position of an open tab page in its connection's tab page list.
 *
 * Indices are zero-based and belong to one connection, so opening, closing or
 * moving a tab page of another connection never changes them.
 */
export type TabPageIndex = number;

/**
 * The connection index/key does not refer to a connection.
 */
export const ConnectionDoesNotExist = Symbol();

/**
 * A connection with the same key is already present.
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
 * The tab page index does not refer to an open tab page of the active
 * connection.
 */
export const TabPageDoesNotExist = Symbol();

/**
 * Every reason {@link Workspace.withCurrentPage} can reject a page.
 */
export type CurrentPageError =
    | typeof ConnectionRequired
    | typeof TabPageDoesNotExist;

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
 * reference to an open {@link OpenTabPage} of the active connection, by its
 * index in that connection's tab page list.
 */
export type Page =
    | FixedPage
    | {readonly type: typeof PageType.Tab; readonly index: TabPageIndex};

export const fixedPageOf = (page: Page): FixedPage | undefined =>
    page.type === PageType.Tab ? undefined : page;

export const tabPageIndexOf = (page: Page): TabPageIndex | undefined =>
    page.type === PageType.Tab ? page.index : undefined;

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

const tabPage = (index: TabPageIndex): Page => ({type: PageType.Tab, index});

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

const hasConnectionKey = (key: string): boolean =>
    typeof key === "string" && key.length > 0;

const withoutKey = <T>(
    record: Readonly<Record<string, T>>,
    key: string,
): Readonly<Record<string, T>> => {
    if (record[key] === undefined) return record;

    return Object.fromEntries(
        Object.entries(record).filter(([candidate]) => candidate !== key),
    );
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
 * - `connections` contains no two connections with the same
 *   {@link connectionKey}.
 * - If `lastUsedConnectionIndex` is defined, it is a safe non-negative integer
 *   and a valid index into `connections`.
 * - If `connectionClient` is defined, `lastUsedConnectionIndex` is defined.
 * - Every `OpenTabPage.connectionKey` is non-empty;
 * - Every `activeTabPageByConnection` entry is a valid index into the tab page
 *   list of that connection;
 * - If `currentPage` is a fixed page that requires a connection, a connection is
 *   active;
 * - If `currentPage` is a tab page, its index refers to an open tab page of the
 *   active connection, and that connection is connected.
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
     * Duplicate connections are dropped, the remembered connection is resolved
     * by its key (so dropping a duplicate before it cannot silently select a
     * different connection), and an invalid remembered index is forgotten. Tab
     * pages with an empty connection key, an unknown kind, or a connection that
     * no longer exists are dropped. The restored state is never connected and
     * shows Home.
     */
    public static restore(
        connections: readonly Connection[],
        lastUsedConnectionIndex: number | undefined,
        openTabPages: readonly OpenTabPage[],
    ): Workspace {
        const remembered =
            lastUsedConnectionIndex !== undefined
            && Number.isSafeInteger(lastUsedConnectionIndex)
            && lastUsedConnectionIndex >= 0
                ? connections[lastUsedConnectionIndex]
                : undefined;

        const unique: Connection[] = [];
        const keys = new Set<string>();

        for (const connection of connections) {
            const key = connectionKey(connection);
            if (keys.has(key)) continue;

            keys.add(key);
            unique.push(connection);
        }

        const rememberedIndex =
            remembered === undefined
                ? undefined
                : unique.findIndex(
                      connection =>
                          connectionKey(connection)
                          === connectionKey(remembered),
                  );

        const liveConnectionKeys = new Set(unique.map(connectionKey));
        const tabPages: OpenTabPage[] = [];

        for (const candidate of openTabPages) {
            if (candidate.kind !== TabPageKind.Evaluate) continue;
            if (!hasConnectionKey(candidate.connectionKey)) continue;
            if (!liveConnectionKeys.has(candidate.connectionKey)) continue;

            tabPages.push(candidate);
        }

        return new Workspace(
            unique,
            rememberedIndex === -1 ? undefined : rememberedIndex,
            undefined,
            tabPages,
            {},
            homePage,
        );
    }

    private constructor(
        public readonly connections: readonly Connection[],
        public readonly lastUsedConnectionIndex: number | undefined,
        /**
         * The client of the active connection; a new instance on every connect.
         *
         * Its identity keys state that must not outlive a reconnect (such as a
         * validation result); UI state that should survive one is keyed by
         * {@link connectionKey} instead. Keep the client out of stores and
         * projections so identity checks stay plain object identity.
         */
        public readonly connectionClient: ConnectionClient | undefined,
        public readonly openTabPages: readonly OpenTabPage[],
        /**
         * Connection key → remembered tab page index; absent = none.
         */
        public readonly activeTabPageByConnection: Readonly<
            Record<string, TabPageIndex>
        >,
        public readonly currentPage: Page,
    ) {}

    public isConnected(): boolean {
        return this.connectionClient !== undefined;
    }

    public connectionAt(connectionIndex: number): Connection | undefined {
        return this.connections[connectionIndex];
    }

    public indexOfConnection(connection: Connection): number | undefined {
        return this.indexOfConnectionKey(connectionKey(connection));
    }

    public indexOfConnectionKey(key: string): number | undefined {
        const index = this.connections.findIndex(
            connection => connectionKey(connection) === key,
        );

        return index === -1 ? undefined : index;
    }

    public lastUsedConnection(): Connection | undefined {
        const index = this.lastUsedConnectionIndex;

        return index === undefined ? undefined : this.connections[index];
    }

    public activeConnection(): Connection | undefined {
        // The "client implies an index" invariant makes this check enough.
        if (this.connectionClient === undefined) return undefined;

        return this.lastUsedConnection();
    }

    public activeConnectionKey(): string | undefined {
        const connection = this.activeConnection();

        return connection === undefined ? undefined : connectionKey(connection);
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

    public tabPagesFor(key: string): readonly OpenTabPage[] {
        return this.openTabPages.filter(page => page.connectionKey === key);
    }

    public tabPagesForActiveConnection(): readonly OpenTabPage[] {
        const key = this.activeConnectionKey();
        if (key === undefined) return [];

        return this.tabPagesFor(key);
    }

    /**
     * Shows `page`.
     *
     * A fixed page that requires a connection is rejected while disconnected
     * instead of being remembered; callers must first restore a connection or
     * show a page that is valid without one.
     *
     * A tab page is only shown when its index refers to an open tab page of the
     * active connection.
     */
    public withCurrentPage(page: Page): Workspace | CurrentPageError {
        if (page.type === PageType.Tab) {
            const key = this.activeConnectionKey();
            if (key === undefined) return ConnectionRequired;

            const openTabPage = this.tabPagesFor(key)[page.index];
            if (openTabPage === undefined) return TabPageDoesNotExist;

            if (
                this.activeTabPageByConnection[key] === page.index
                && tabPageIndexOf(this.currentPage) === page.index
            ) {
                return this;
            }

            return new Workspace(
                this.connections,
                this.lastUsedConnectionIndex,
                this.connectionClient,
                this.openTabPages,
                {...this.activeTabPageByConnection, [key]: page.index},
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
        const key = this.activeConnectionKey();
        const activeTabPageByConnection =
            key === undefined
                ? this.activeTabPageByConnection
                : withoutKey(this.activeTabPageByConnection, key);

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
            this.lastUsedConnectionIndex,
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
        const key = this.activeConnectionKey();
        if (key === undefined) return this;

        const page = createEvaluateTabPage(key, initialObject);
        const index = this.tabPagesFor(key).length;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            [...this.openTabPages, page],
            {...this.activeTabPageByConnection, [key]: index},
            tabPage(index),
        );
    }

    /**
     * Closes the tab page at `index` of the active connection.
     *
     * Closing the current tab page activates its right neighbour, otherwise its
     * left one. Closing the last tab page of the active connection shows Home,
     * matching the shortcut and the tab list.
     */
    public withClosedTabPage(index: TabPageIndex): Workspace {
        const key = this.activeConnectionKey();
        if (key === undefined) return this;

        const connectionPages = this.tabPagesFor(key);
        const page = connectionPages[index];
        if (page === undefined) return this;

        const openTabPages = this.openTabPages.filter(
            candidate => candidate !== page,
        );
        const remainingPages = connectionPages.filter(
            (_candidate, candidateIndex) => candidateIndex !== index,
        );
        const neighbourIndex =
            remainingPages[index] !== undefined ? index : index - 1;
        const neighbour = remainingPages[neighbourIndex];

        let activeTabPageByConnection = this.activeTabPageByConnection;
        const activeIndex = activeTabPageByConnection[key];

        if (activeIndex === index) {
            activeTabPageByConnection =
                neighbour === undefined
                    ? withoutKey(activeTabPageByConnection, key)
                    : {...activeTabPageByConnection, [key]: neighbourIndex};
        } else if (activeIndex !== undefined && activeIndex > index) {
            activeTabPageByConnection = {
                ...activeTabPageByConnection,
                [key]: activeIndex - 1,
            };
        }

        const currentIndex = tabPageIndexOf(this.currentPage);
        let currentPage = this.currentPage;

        if (currentIndex === index) {
            currentPage =
                neighbour === undefined ? homePage : tabPage(neighbourIndex);
        } else if (currentIndex !== undefined && currentIndex > index) {
            currentPage = tabPage(currentIndex - 1);
        } else if (neighbour === undefined) {
            // The tab list's close action shows Home after the last tab of the
            // active connection is gone, even when that tab was not current.
            currentPage = homePage;
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            openTabPages,
            activeTabPageByConnection,
            currentPage,
        );
    }

    /**
     * Closes every other tab page of the active connection and shows the tab
     * page at `index`.
     *
     * Tab pages of other connections are never touched.
     */
    public withClosedOtherTabPages(index: TabPageIndex): Workspace {
        const key = this.activeConnectionKey();
        if (key === undefined) return this;

        const page = this.tabPagesFor(key)[index];
        if (page === undefined) return this;

        const openTabPages = this.openTabPages.filter(
            candidate => candidate.connectionKey !== key || candidate === page,
        );

        const activeTabPageByConnection = {
            ...withoutKey(this.activeTabPageByConnection, key),
            [key]: 0,
        };

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            openTabPages,
            activeTabPageByConnection,
            tabPage(0),
        );
    }

    /**
     * Closes every tab page of a connection and shows Home when it is the
     * active connection.
     */
    public withClosedTabPages(key: string): Workspace {
        if (!hasConnectionKey(key)) return this;

        const openTabPages = this.openTabPages.filter(
            page => page.connectionKey !== key,
        );
        const activeTabPageByConnection = withoutKey(
            this.activeTabPageByConnection,
            key,
        );

        const isActiveConnection = this.activeConnectionKey() === key;

        if (
            openTabPages.length === this.openTabPages.length
            && activeTabPageByConnection === this.activeTabPageByConnection
            && !isActiveConnection
        ) {
            return this;
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            openTabPages,
            activeTabPageByConnection,
            isActiveConnection ? homePage : this.currentPage,
        );
    }

    /**
     * Moves the tab page at `sourceIndex` to `targetIndex` in the tab page list
     * of the active connection.
     *
     * `targetIndex` is the index in that connection's derived tab page list.
     * The tab page is removed from its old position before it is inserted, so
     * `0` always means "first" and `length - 1` always means "last" for that
     * connection. Tab pages of other connections keep both their relative order
     * and their positions in `openTabPages`; only the subsequence of the active
     * connection is replaced.
     *
     * Invalid indices and moves that do not change the order return `this`.
     */
    public withReorderedTabPage(
        sourceIndex: TabPageIndex,
        targetIndex: number,
    ): Workspace {
        const key = this.activeConnectionKey();
        if (key === undefined) return this;
        if (!Number.isInteger(sourceIndex)) return this;
        if (!Number.isInteger(targetIndex)) return this;

        const connectionPages = this.tabPagesFor(key);
        const page = connectionPages[sourceIndex];

        if (
            page === undefined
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
            if (candidate.connectionKey !== key) {
                return candidate;
            }

            const replacement = reordered[next];
            next += 1;

            return replacement ?? candidate;
        });

        const activePage =
            connectionPages[this.activeTabPageByConnection[key] ?? -1];
        const currentPageIndex = tabPageIndexOf(this.currentPage);
        const currentTabPage =
            currentPageIndex === undefined
                ? undefined
                : connectionPages[currentPageIndex];

        const activeIndex =
            activePage === undefined
                ? undefined
                : reordered.indexOf(activePage);
        const activeTabPageByConnection =
            activeIndex === undefined
                ? withoutKey(this.activeTabPageByConnection, key)
                : {...this.activeTabPageByConnection, [key]: activeIndex};

        const reorderedCurrentIndex =
            currentTabPage === undefined
                ? undefined
                : reordered.indexOf(currentTabPage);

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            openTabPages,
            activeTabPageByConnection,
            reorderedCurrentIndex === undefined
                ? this.currentPage
                : tabPage(reorderedCurrentIndex),
        );
    }

    /**
     * Connects to the connection at `connectionIndex`.
     *
     * The caller is responsible for creating the client (spinning up the local
     * server or constructing an HTTP client). This transition only records the
     * result and re-checks the invariants. The connection's remembered tab page
     * is restored; otherwise the current fixed page is kept, or Home is shown
     * when the current page is a tab of another connection.
     */
    public withActiveConnection(
        connectionIndex: number,
        client: ConnectionClient,
    ): Workspace | typeof ConnectionDoesNotExist {
        const connection = this.connections[connectionIndex];
        if (connection === undefined) return ConnectionDoesNotExist;

        return new Workspace(
            this.connections,
            connectionIndex,
            client,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.pageForConnection(connectionKey(connection)),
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

        const key = this.activeConnectionKey();

        if (key === undefined) {
            // Proven unreachable: `connectionClient` implies
            // `lastUsedConnectionIndex`, which points into `connections`.
            throw new Error(
                "there is a bug in Workspace; invariant `connectionClient implies lastUsedConnectionIndex` is violated",
            );
        }

        if (!pageIsValidWithoutConnection(this.currentPage)) {
            return InvalidWorkspace;
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            undefined,
            this.openTabPages,
            withoutKey(this.activeTabPageByConnection, key),
            this.currentPage,
        );
    }

    /**
     * Prepends a connection.
     *
     * Returns {@link ConnectionAlreadyExists} when the connection is already in
     * the list. Callers that want "add or select the existing one" should look
     * the key up first; an invalid state is never published.
     */
    public withAddedConnection(
        connection: Connection,
    ): Workspace | typeof ConnectionAlreadyExists {
        if (this.indexOfConnection(connection) !== undefined) {
            return ConnectionAlreadyExists;
        }

        const lastUsedConnectionIndex =
            this.lastUsedConnectionIndex === undefined
                ? undefined
                : this.lastUsedConnectionIndex + 1;

        return new Workspace(
            [connection, ...this.connections],
            lastUsedConnectionIndex,
            this.connectionClient,
            this.openTabPages,
            this.activeTabPageByConnection,
            this.currentPage,
        );
    }

    /**
     * Renames a connection.
     *
     * Renaming preserves the connection key, so no tab page or page repair is
     * needed.
     */
    public withRenamedConnection(
        connectionIndex: number,
        newName: string,
    ): Workspace | typeof ConnectionDoesNotExist {
        const connection = this.connections[connectionIndex];
        if (connection === undefined) return ConnectionDoesNotExist;

        const renamed = connection.withName(newName);
        if (renamed === connection) return this;

        return new Workspace(
            this.connections.map((candidate, index) =>
                index === connectionIndex ? renamed : candidate,
            ),
            this.lastUsedConnectionIndex,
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
        connectionIndex: number,
    ): Workspace | typeof ConnectionDoesNotExist | typeof InvalidWorkspace {
        const connection = this.connections[connectionIndex];
        if (connection === undefined) return ConnectionDoesNotExist;

        const key = connectionKey(connection);
        const wasActive =
            this.connectionClient !== undefined
            && this.lastUsedConnectionIndex === connectionIndex;

        if (wasActive && !pageIsValidWithoutConnection(this.currentPage)) {
            return InvalidWorkspace;
        }

        const lastUsed = this.lastUsedConnectionIndex;

        let lastUsedConnectionIndex: number | undefined;
        let connectionClient = this.connectionClient;

        if (wasActive || lastUsed === connectionIndex) {
            lastUsedConnectionIndex = undefined;
            connectionClient = undefined;
        } else if (lastUsed !== undefined && lastUsed > connectionIndex) {
            lastUsedConnectionIndex = lastUsed - 1;
        } else {
            lastUsedConnectionIndex = lastUsed;
        }

        return new Workspace(
            this.connections.filter((_, index) => index !== connectionIndex),
            lastUsedConnectionIndex,
            connectionClient,
            this.openTabPages.filter(page => page.connectionKey !== key),
            withoutKey(this.activeTabPageByConnection, key),
            this.currentPage,
        );
    }

    /**
     * The page to show for `key`: its remembered tab page when it still exists,
     * otherwise the current fixed page, or Home when the current page is a tab
     * of another connection. The caller has established that the connection is
     * active.
     */
    private pageForConnection(key: string): Page {
        const index = this.activeTabPageByConnection[key];
        const page =
            index === undefined ? undefined : this.tabPagesFor(key)[index];

        if (page !== undefined && index !== undefined) return tabPage(index);

        return fixedPageOf(this.currentPage) ?? homePage;
    }
}

/**
 * Whether `value` is a failure of {@link Workspace.withCurrentPage}.
 */
export const isCurrentPageError = (
    value: Workspace | CurrentPageError,
): value is CurrentPageError =>
    value === ConnectionRequired || value === TabPageDoesNotExist;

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
 * The key of the active connection, or `undefined` while disconnected.
 *
 * Kept as its own memo so readers that only care about the knowledge base
 * identity do not re-run for unrelated workspace transitions.
 */
export const useActiveConnectionKey = () => {
    const [workspace] = useWorkspaceState();

    return createMemo(() => workspace().activeConnectionKey());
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
