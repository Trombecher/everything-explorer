import {createContext, createMemo, useContext} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {objectsEqual, type EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";
import {assertNever} from "@/util";

import {connectionKey, type Connection} from "./connection";
import type {SignalStateHandle} from "./stateHandle";

/**
 * The identity of a tab page.
 *
 * Ids are positive safe integers, unique within the app, and never reused. A
 * tab page id is not a connection index: it survives removal of other
 * connections.
 */
export type TabPageId = number;

export type EvaluatePayload = {
    readonly kind: typeof TabPageKind.Evaluate;
    readonly object: EverythingObject;
};

/**
 * The payload of a tab page.
 *
 * This is a discriminated union: a new tab page kind adds a member instead of
 * adding an optional field to an existing one.
 */
export type TabPagePayload = EvaluatePayload;

/**
 * The id is not a positive safe integer.
 */
export const InvalidTabPageId = Symbol();

/**
 * The connection key is empty.
 */
export const EmptyConnectionKey = Symbol();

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

/**
 * One open tab page.
 *
 * Instances are immutable. Every change returns a new instance, so a
 * `Workspace` value can never contain a tab page that was edited in place.
 */
export class TabPage {
    /**
     * Creates a tab page if-and-only-if its id and connection key are valid.
     *
     * Every positive safe integer is a valid id here. The stricter cap that
     * leaves room for a restored `nextTabPageId` is a persistence concern and
     * lives in {@link Workspace.restore}.
     */
    public static create(
        id: TabPageId,
        connectionKey: string,
        payload: TabPagePayload,
    ): TabPage | typeof InvalidTabPageId | typeof EmptyConnectionKey {
        if (!isPositiveSafeInteger(id)) return InvalidTabPageId;
        if (!hasConnectionKey(connectionKey)) return EmptyConnectionKey;

        return new TabPage(id, connectionKey, payload);
    }

    private constructor(
        public readonly id: TabPageId,
        /**
         * `connectionKey` of the knowledge base the tab page belongs to.
         */
        public readonly connectionKey: string,
        public readonly payload: TabPagePayload,
    ) {}

    public withPayload(payload: TabPagePayload): TabPage {
        switch (this.payload.kind) {
            case TabPageKind.Evaluate:
                if (
                    payload.kind === TabPageKind.Evaluate
                    && objectsEqual(this.payload.object, payload.object)
                ) {
                    return this;
                }

                return new TabPage(this.id, this.connectionKey, payload);
            default:
                return assertNever(this.payload.kind);
        }
    }
}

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
 * reference to an open {@link TabPage} of the active connection.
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

/**
 * Restored ids must leave room for a safe `nextTabPageId`, so the largest safe
 * integer itself is not a restorable tab page id.
 */
const maximumRestorableTabPageId = Number.MAX_SAFE_INTEGER - 1;

const isTabPageId = (value: number): boolean =>
    Number.isSafeInteger(value)
    && value > 0
    && value <= maximumRestorableTabPageId;

const isPositiveSafeInteger = (value: number): boolean =>
    Number.isSafeInteger(value) && value > 0;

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
 * - `connections` contains no two connections with the same
 *   {@link connectionKey}.
 * - If `lastUsedConnectionIndex` is defined, it is a safe non-negative integer
 *   and a valid index into `connections`.
 * - If `connectionClient` is defined, `lastUsedConnectionIndex` is defined.
 * - Tab page ids are positive safe integers and unique;
 * - `TabPage.connectionKey` is non-empty;
 * - `nextTabPageId` is greater than every open tab page id;
 * - Every `activeTabPageByConnection` entry points at an open tab page of that
 *   connection;
 * - If `currentPage` is a fixed page that requires a connection, a connection is
 *   active;
 * - If `currentPage` is a tab page, the tab page is open, belongs to the active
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
        return new Workspace([], undefined, undefined, [], {}, 1, homePage);
    }

    /**
     * Restores a state from untrusted data.
     *
     * Duplicate connections are dropped, the remembered connection is resolved
     * by its key (so dropping a duplicate before it cannot silently select a
     * different connection), and an invalid remembered index is forgotten. Tab
     * pages with invalid or duplicate ids, an empty connection key, an unknown
     * kind, or a connection that no longer exists are dropped. `nextTabPageId`
     * is repaired so that no id that appears in the input is handed out again.
     * The restored state is never connected and shows Home.
     */
    public static restore(
        connections: readonly Connection[],
        lastUsedConnectionIndex: number | undefined,
        openTabPages: readonly TabPage[],
        nextTabPageId: TabPageId,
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
        const tabPages: TabPage[] = [];
        const ids = new Set<TabPageId>();

        let maximumId = 0;

        for (const candidate of openTabPages) {
            if (!(candidate instanceof TabPage)) continue;
            if (!isTabPageId(candidate.id)) continue;

            // Count every valid id that appears in the input, even if the tab
            // page itself is dropped below. Reusing an id that was handed out
            // before would violate "never reuse".
            maximumId = Math.max(maximumId, candidate.id);

            if (!hasConnectionKey(candidate.connectionKey)) continue;
            if (!liveConnectionKeys.has(candidate.connectionKey)) continue;
            if (ids.has(candidate.id)) continue;

            if (candidate.payload.kind !== TabPageKind.Evaluate) continue;

            ids.add(candidate.id);
            tabPages.push(candidate);
        }

        // `maximumId` is at most `maximumRestorableTabPageId`, so
        // `maximumId + 1` is always safe. A safe input `nextTabPageId` that is
        // already greater is kept, including `Number.MAX_SAFE_INTEGER`.
        const restoredNextId =
            isPositiveSafeInteger(nextTabPageId) && nextTabPageId > maximumId
                ? nextTabPageId
                : maximumId + 1;

        return new Workspace(
            unique,
            rememberedIndex === -1 ? undefined : rememberedIndex,
            undefined,
            tabPages,
            {},
            restoredNextId,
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
        public readonly openTabPages: readonly TabPage[],
        /**
         * Connection key → remembered tab page; absent = none.
         */
        public readonly activeTabPageByConnection: Readonly<
            Record<string, TabPageId>
        >,
        /**
         * Id to hand out next; always greater than every open id.
         */
        public readonly nextTabPageId: TabPageId,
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

    public tabPageById(id: TabPageId): TabPage | undefined {
        return this.openTabPages.find(page => page.id === id);
    }

    public tabPageIdsFor(key: string): readonly TabPageId[] {
        return this.openTabPages
            .filter(page => page.connectionKey === key)
            .map(page => page.id);
    }

    public tabPagesFor(key: string): readonly TabPage[] {
        return this.openTabPages.filter(page => page.connectionKey === key);
    }

    public tabPagesForActiveConnection(): readonly TabPage[] {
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
     * A tab page is only shown when it is an open tab page of the active
     * connection. Other tab pages are rejected with a specific error value.
     */
    public withCurrentPage(page: Page): Workspace | CurrentPageError {
        if (page.type === PageType.Tab) {
            const key = this.activeConnectionKey();
            if (key === undefined) return ConnectionRequired;

            const openTabPage = this.tabPageById(page.id);
            if (openTabPage === undefined) return TabPageDoesNotExist;
            if (openTabPage.connectionKey !== key) {
                return TabPageNotInActiveConnection;
            }

            if (
                this.activeTabPageByConnection[key] === page.id
                && tabPageIdOf(this.currentPage) === page.id
            ) {
                return this;
            }

            return new Workspace(
                this.connections,
                this.lastUsedConnectionIndex,
                this.connectionClient,
                this.openTabPages,
                {...this.activeTabPageByConnection, [key]: page.id},
                this.nextTabPageId,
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
            this.nextTabPageId,
            page,
        );
    }

    /**
     * Appends a tab page to the active connection and shows it.
     *
     * Does nothing while disconnected.
     */
    public withOpenedTabPage(payload: TabPagePayload): Workspace {
        const key = this.activeConnectionKey();
        if (key === undefined) return this;

        const page = TabPage.create(this.nextTabPageId, key, payload);

        if (page === InvalidTabPageId || page === EmptyConnectionKey) {
            // Proven unreachable: the connection key was checked above, and
            // `nextTabPageId` is a positive safe integer by the `Workspace`
            // invariant (`nextTabPageId` is greater than every open id, which
            // are positive).
            throw new Error(
                "there is a bug in the code; invariant `nextTabPageId is a positive safe integer and connectionKey is non-empty` is violated",
            );
        }

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            [...this.openTabPages, page],
            {...this.activeTabPageByConnection, [key]: page.id},
            this.nextTabPageId + 1,
            tabPage(page.id),
        );
    }

    /**
     * Closes a tab page.
     *
     * Closing the current tab page activates its right neighbour, otherwise its
     * left one. Closing the last tab page of the active connection shows Home,
     * matching the shortcut and the tab list. The id stays retired:
     * `nextTabPageId` is monotonic.
     */
    public withClosedTabPage(id: TabPageId): Workspace {
        const page = this.tabPageById(id);
        if (page === undefined) return this;

        const key = page.connectionKey;
        const openTabPages = this.openTabPages.filter(
            candidate => candidate.id !== id,
        );
        let activeTabPageByConnection = withoutValue(
            this.activeTabPageByConnection,
            id,
        );

        const currentClosed = tabPageIdOf(this.currentPage) === id;

        const isActiveConnection = this.activeConnectionKey() === key;
        const lastOfConnection = openTabPages.every(
            candidate => candidate.connectionKey !== key,
        );

        let currentPage = this.currentPage;

        if (currentClosed) {
            const connectionPages = this.openTabPages.filter(
                candidate => candidate.connectionKey === key,
            );
            const closedIndex = connectionPages.findIndex(
                candidate => candidate.id === id,
            );
            const remainingPages = openTabPages.filter(
                candidate => candidate.connectionKey === key,
            );
            const next =
                remainingPages[closedIndex] ?? remainingPages[closedIndex - 1];

            if (next === undefined) {
                currentPage = homePage;
            } else {
                activeTabPageByConnection = {
                    ...activeTabPageByConnection,
                    [key]: next.id,
                };
                currentPage = tabPage(next.id);
            }
        } else if (isActiveConnection && lastOfConnection) {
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
            this.nextTabPageId,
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

        const key = page.connectionKey;
        const openTabPages = this.openTabPages.filter(
            candidate => candidate.connectionKey !== key || candidate.id === id,
        );

        const activeTabPageByConnection = {
            ...withoutKey(this.activeTabPageByConnection, key),
            [key]: id,
        };

        const currentPage =
            this.activeConnectionKey() === key ? tabPage(id) : this.currentPage;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            openTabPages,
            activeTabPageByConnection,
            this.nextTabPageId,
            currentPage,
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
            this.nextTabPageId,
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

        const connectionPages = this.openTabPages.filter(
            candidate => candidate.connectionKey === page.connectionKey,
        );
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
            if (candidate.connectionKey !== page.connectionKey) {
                return candidate;
            }

            const replacement = reordered[next];
            next += 1;

            return replacement ?? candidate;
        });

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            openTabPages,
            this.activeTabPageByConnection,
            this.nextTabPageId,
            this.currentPage,
        );
    }

    public withPayload(id: TabPageId, payload: TabPagePayload): Workspace {
        const index = this.openTabPages.findIndex(page => page.id === id);
        const page = this.openTabPages[index];
        if (page === undefined) return this;

        const nextPage = page.withPayload(payload);
        if (nextPage === page) return this;

        const openTabPages = [...this.openTabPages];
        openTabPages[index] = nextPage;

        return new Workspace(
            this.connections,
            this.lastUsedConnectionIndex,
            this.connectionClient,
            openTabPages,
            this.activeTabPageByConnection,
            this.nextTabPageId,
            this.currentPage,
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
            this.nextTabPageId,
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
            this.nextTabPageId,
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
            this.nextTabPageId,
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
            this.nextTabPageId,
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
            this.nextTabPageId,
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
        const id = this.activeTabPageByConnection[key];
        const page = id === undefined ? undefined : this.tabPageById(id);

        if (page !== undefined && page.connectionKey === key) {
            return tabPage(page.id);
        }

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
 * not re-run for every tab page payload edit in the workspace signal.
 */
export const useActiveConnectionClient = () => {
    const [workspace] = useWorkspaceState();

    return createMemo(() => workspace().connectionClient);
};

/**
 * The key of the active connection, or `undefined` while disconnected.
 *
 * Kept as its own memo so readers that only care about the knowledge base
 * identity do not re-run for every tab page payload edit in the workspace
 * signal.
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

    return createMemo<readonly TabPage[]>(() =>
        workspace().tabPagesForActiveConnection(),
    );
};
