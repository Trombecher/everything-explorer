import {describe, expect, it} from "vitest";

import {ConnectionClient} from "@/connect";
import {ObjectType, type EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";

import {RemoteConnection, connectionKey} from "./connection";
import {
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    ConnectionRequired,
    EmptyConnectionKey,
    InvalidTabPageId,
    InvalidWorkspace,
    PageType,
    TabPage,
    TabPageDoesNotExist,
    TabPageNotInActiveConnection,
    Workspace,
    fixedPageOf,
    fixedPageRequiresConnection,
    isCurrentPageError,
    tabPageIdOf,
    type FixedPage,
    type FixedPageType,
    type TabPagePayload,
} from "./workspaceState";

const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});

const A = new RemoteConnection("A", "http://a");
const B = new RemoteConnection("B", "http://b");
const keyA = connectionKey(A);
const keyB = connectionKey(B);

const clientA = () => new ConnectionClient(A.url);
const clientB = () => new ConnectionClient(B.url);

const evaluatePayload = (
    object: EverythingObject = text("payload"),
): TabPagePayload => ({kind: TabPageKind.Evaluate, object});

const newTab = (
    id: number,
    key: string,
    object: EverythingObject = text(`tab ${id}`),
): TabPage => {
    const page = TabPage.create(id, key, evaluatePayload(object));
    if (page === InvalidTabPageId || page === EmptyConnectionKey) {
        throw new Error("invalid test tab page");
    }

    return page;
};

/**
 * Builds a tab page instance with an id that `TabPage.create` would reject, so
 * `Workspace.restore` can be tested with invalid ids.
 */
const rawTab = (
    id: number,
    key: string,
    object: EverythingObject = text("raw"),
): TabPage => {
    const page = Object.create(TabPage.prototype) as TabPage;

    Object.assign(page, {
        id,
        connectionKey: key,
        payload: evaluatePayload(object),
    });

    return page;
};

const connect = (
    workspace: Workspace,
    index: number,
    client: ConnectionClient,
): Workspace => {
    const next = workspace.withActiveConnection(index, client);
    if (next === ConnectionDoesNotExist) {
        throw new Error("test connection does not exist");
    }

    return next;
};

const added = (
    workspace: Workspace,
    connection: RemoteConnection,
): Workspace => {
    const next = workspace.withAddedConnection(connection);
    if (next === ConnectionAlreadyExists) {
        throw new Error("test connection already exists");
    }

    return next;
};

const removed = (workspace: Workspace, index: number): Workspace => {
    const next = workspace.withRemovedConnection(index);
    if (next === ConnectionDoesNotExist) {
        throw new Error("test connection does not exist");
    }
    if (next === InvalidWorkspace) {
        throw new Error("test current page requires a connection");
    }

    return next;
};

const show = (workspace: Workspace, page: FixedPageType): Workspace => {
    const next = workspace.withCurrentPage(fixed(page));
    if (isCurrentPageError(next)) {
        throw new Error("test fixed page requires a connection");
    }

    return next;
};

const disconnect = (workspace: Workspace): Workspace => {
    const next = workspace.withoutActiveConnection();
    if (next === InvalidWorkspace) {
        throw new Error("test current page requires a connection");
    }

    return next;
};

const searchFor = (workspace: Workspace, text: string): Workspace => {
    const next = workspace.withAtomSearchText(text);
    if (next === ConnectionRequired) {
        throw new Error("test things page requires a connection");
    }

    return next;
};

const renamed = (
    workspace: Workspace,
    index: number,
    name: string,
): Workspace => {
    const next = workspace.withRenamedConnection(index, name);
    if (next === ConnectionDoesNotExist) {
        throw new Error("test connection does not exist");
    }

    return next;
};

const fixed = (type: FixedPageType): FixedPage => {
    if (type === PageType.Things) return {type, searchText: ""};
    return {type};
};

const thingsWithSearch = (searchText: string): FixedPage => ({
    type: PageType.Things,
    searchText,
});

const tab = (id: number) => ({type: PageType.Tab, id}) as const;

const showTab = (workspace: Workspace, id: number): Workspace => {
    const next = workspace.withCurrentPage(tab(id));
    if (isCurrentPageError(next)) {
        throw new Error("test tab page is not open in the active connection");
    }

    return next;
};

const firstConnection = (workspace: Workspace) => {
    const connection = workspace.connections[0];
    if (connection === undefined) throw new Error("missing test connection");

    return connection;
};

/**
 * Checks the invariants documented on {@link Workspace}.
 */
const expectWorkspaceInvariants = (workspace: Workspace): void => {
    const keys = workspace.connections.map(connectionKey);
    expect(new Set(keys).size).toBe(keys.length);

    const lastUsed = workspace.lastUsedConnectionIndex;
    if (lastUsed !== undefined) {
        expect(Number.isSafeInteger(lastUsed)).toBe(true);
        expect(lastUsed).toBeGreaterThanOrEqual(0);
        expect(lastUsed).toBeLessThan(workspace.connections.length);
    }

    if (workspace.connectionClient !== undefined) {
        expect(lastUsed).toBeDefined();
    }

    const ids = workspace.openTabPages.map(page => page.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const page of workspace.openTabPages) {
        expect(Number.isSafeInteger(page.id)).toBe(true);
        expect(page.id).toBeGreaterThan(0);
        expect(page.connectionKey.length).toBeGreaterThan(0);
    }

    for (const id of ids) {
        expect(workspace.nextTabPageId).toBeGreaterThan(id);
    }

    for (const [key, id] of Object.entries(
        workspace.activeTabPageByConnection,
    )) {
        const page = workspace.tabPageById(id);
        expect(page).toBeDefined();
        expect(page?.connectionKey).toBe(key);
    }

    const currentFixedPage = fixedPageOf(workspace.currentPage);
    if (
        currentFixedPage !== undefined
        && fixedPageRequiresConnection(currentFixedPage.type)
    ) {
        expect(workspace.connectionClient).toBeDefined();
    }

    const currentTabPageId = tabPageIdOf(workspace.currentPage);
    if (currentTabPageId !== undefined) {
        const page = workspace.tabPageById(currentTabPageId);
        const activeKey = workspace.activeConnectionKey();

        expect(page).toBeDefined();
        expect(activeKey).toBeDefined();
        expect(page?.connectionKey).toBe(activeKey);
        expect(workspace.connectionClient).toBeDefined();
    }
};

const check = (workspace: Workspace): Workspace => {
    expectWorkspaceInvariants(workspace);
    return workspace;
};

describe("Workspace.empty", () => {
    it("is disconnected on Home with no tab pages", () => {
        const workspace = check(Workspace.empty());

        expect(workspace.connections).toEqual([]);
        expect(workspace.lastUsedConnectionIndex).toBeUndefined();
        expect(workspace.connectionClient).toBeUndefined();
        expect(workspace.openTabPages).toEqual([]);
        expect(workspace.activeTabPageByConnection).toEqual({});
        expect(workspace.nextTabPageId).toBe(1);
        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
        expect(workspace.atomSearchText()).toBe("");
    });
});

describe("Workspace.restore", () => {
    it("drops duplicate connections and resolves the remembered connection by key", () => {
        const duplicate = new RemoteConnection("Duplicate A", A.url);
        const workspace = Workspace.restore([A, duplicate, B], 2, [], 1);

        expect(workspace.connections).toEqual([A, B]);
        expect(workspace.lastUsedConnectionIndex).toBe(1);
        expect(workspace.lastUsedConnection()).toBe(B);
    });

    it("resolves a remembered duplicate to the surviving connection", () => {
        const duplicate = new RemoteConnection("Duplicate A", A.url);
        const workspace = Workspace.restore([A, duplicate, B], 1, [], 1);

        expect(workspace.connections).toEqual([A, B]);
        expect(workspace.lastUsedConnectionIndex).toBe(0);
    });

    it.each([-1, 1.5, 2, 99, Number.NaN])(
        "forgets an invalid remembered index %d",
        index => {
            const workspace = Workspace.restore([A], index, [], 1);

            expect(workspace.lastUsedConnectionIndex).toBeUndefined();
        },
    );

    it("drops invalid, duplicate, orphaned, and empty-key tab pages", () => {
        const workspace = Workspace.restore(
            [A],
            0,
            [
                newTab(1, keyA),
                newTab(1, keyA),
                newTab(2, keyB),
                rawTab(3, ""),
                rawTab(0, keyA),
                rawTab(Number.MAX_SAFE_INTEGER, keyA),
                newTab(4, keyA),
            ],
            5,
        );

        expect(workspace.openTabPages.map(page => page.id)).toEqual([1, 4]);
    });

    it("reserves the next id from a valid id of a dropped tab page", () => {
        const workspace = Workspace.restore(
            [A],
            0,
            [newTab(3, keyA), newTab(10, keyB)],
            1,
        );

        expect(workspace.openTabPages.map(page => page.id)).toEqual([3]);
        expect(workspace.nextTabPageId).toBe(11);
    });

    it("keeps a next id above the highest id and repairs a lower one", () => {
        const pages = [newTab(2, keyA), newTab(4, keyA)];

        expect(Workspace.restore([A], 0, pages, 100).nextTabPageId).toBe(100);
        expect(Workspace.restore([A], 0, pages, 1).nextTabPageId).toBe(5);
        expect(Workspace.restore([A], 0, pages, 4).nextTabPageId).toBe(5);
    });

    it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
        "falls back to the highest id for next id %d",
        nextId => {
            const workspace = Workspace.restore(
                [A],
                0,
                [newTab(7, keyA)],
                nextId,
            );

            expect(workspace.nextTabPageId).toBe(8);
        },
    );

    it("clamps the next id at the maximum safe integer", () => {
        const maximumRestorableId = Number.MAX_SAFE_INTEGER - 1;
        const workspace = Workspace.restore(
            [A],
            0,
            [rawTab(maximumRestorableId, keyA)],
            1,
        );
        const unsafeId = Workspace.restore(
            [A],
            0,
            [rawTab(Number.MAX_SAFE_INTEGER, keyA)],
            1,
        );

        expect(workspace.openTabPages.map(page => page.id)).toEqual([
            maximumRestorableId,
        ]);
        expect(workspace.nextTabPageId).toBe(Number.MAX_SAFE_INTEGER);
        expect(unsafeId.openTabPages).toEqual([]);
        expect(unsafeId.nextTabPageId).toBe(1);
    });

    it("restores disconnected and shows Home", () => {
        const workspace = check(
            Workspace.restore([A, B], 0, [newTab(1, keyA)], 2),
        );

        expect(workspace.isConnected()).toBe(false);
        expect(workspace.connectionClient).toBeUndefined();
        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
    });
});

describe("fixed page navigation", () => {
    it.each<FixedPageType>([
        PageType.Things,
        PageType.Validation,
        PageType.Blobs,
        PageType.InstanceProperties,
    ])("rejects a connection-requiring page while disconnected", page => {
        expect(Workspace.empty().withCurrentPage(fixed(page))).toBe(
            ConnectionRequired,
        );
    });

    it.each<FixedPageType>([
        PageType.Home,
        PageType.Connections,
        PageType.AppSettings,
        PageType.Debug,
    ])("shows the disconnected available page %s", page => {
        const workspace = check(show(Workspace.empty(), page));

        expect(workspace.currentPage).toEqual(fixed(page));
    });

    it("clears the active connection's remembered tab page", () => {
        const workspace = check(
            show(
                connect(
                    Workspace.restore([A], 0, [], 1),
                    0,
                    clientA(),
                ).withOpenedTabPage(evaluatePayload()),
                PageType.Things,
            ),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Things));
        expect(workspace.activeTabPageByConnection[keyA]).toBeUndefined();
    });

    it("returns to Home after another disconnected page", () => {
        const workspace = check(
            show(show(Workspace.empty(), PageType.Connections), PageType.Home),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
    });

    it("shows Home from a tab page and clears the remembered tab page", () => {
        const workspace = check(
            connect(Workspace.restore([A], 0, [], 1), 0, clientA())
                .withOpenedTabPage(evaluatePayload())
                .withHomePage(),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
        expect(workspace.activeTabPageByConnection[keyA]).toBeUndefined();
    });
});

describe("things atom search", () => {
    const base = () =>
        show(
            connect(Workspace.restore([A], 0, [], 1), 0, clientA()),
            PageType.Things,
        );

    it("starts empty on the things page", () => {
        const workspace = check(base());

        expect(workspace.atomSearchText()).toBe("");
        expect(workspace.currentPage).toEqual(fixed(PageType.Things));
    });

    it("stores the text on the shown things page", () => {
        const workspace = check(searchFor(base(), "42"));

        expect(workspace.atomSearchText()).toBe("42");
        expect(workspace.currentPage).toEqual(thingsWithSearch("42"));
    });

    it("shows the things page and sets the text in one transition", () => {
        const workspace = check(
            searchFor(
                connect(Workspace.restore([A], 0, [], 1), 0, clientA()),
                "42",
            ),
        );

        expect(workspace.currentPage).toEqual(thingsWithSearch("42"));
    });

    it("is a no-op for unchanged text", () => {
        const workspace = check(searchFor(base(), "42"));

        expect(searchFor(workspace, "42")).toBe(workspace);
    });

    it("removes the page state for an empty text", () => {
        const workspace = check(searchFor(searchFor(base(), "42"), ""));

        expect(workspace.atomSearchText()).toBe("");
        expect(workspace.currentPage).toEqual(fixed(PageType.Things));
    });

    it("disappears when another page is shown", () => {
        const workspace = check(searchFor(base(), "42"));
        const home = show(workspace, PageType.Home);

        expect(home.atomSearchText()).toBe("");
        expect(show(home, PageType.Things).atomSearchText()).toBe("");
    });

    it("rejects the things page while disconnected", () => {
        expect(Workspace.restore([A], 0, [], 1).withAtomSearchText("42")).toBe(
            ConnectionRequired,
        );
    });
});

describe("connect and disconnect", () => {
    it("rejects invalid connection indices", () => {
        const workspace = Workspace.restore([A], 0, [], 1);

        expect(workspace.withActiveConnection(-1, clientA())).toBe(
            ConnectionDoesNotExist,
        );
        expect(workspace.withActiveConnection(1, clientA())).toBe(
            ConnectionDoesNotExist,
        );
    });

    it("accepts a valid connection index", () => {
        const client = clientA();
        const workspace = check(
            connect(Workspace.restore([A], 0, [], 1), 0, client),
        );

        expect(workspace.isConnected()).toBe(true);
        expect(workspace.connectionClient).toBe(client);
        expect(workspace.lastUsedConnectionIndex).toBe(0);
    });

    it("shows the remembered tab page when connecting", () => {
        const workspace = check(
            connect(
                connect(
                    Workspace.restore([A], 0, [], 1),
                    0,
                    clientA(),
                ).withOpenedTabPage(evaluatePayload()),
                0,
                clientA(),
            ),
        );

        expect(workspace.currentPage).toEqual(tab(1));
    });

    it("keeps the current fixed page when there is no remembered tab page", () => {
        const workspace = check(
            connect(
                show(
                    connect(Workspace.restore([A], 0, [], 1), 0, clientA()),
                    PageType.Things,
                ),
                0,
                clientA(),
            ),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Things));
    });

    it("forgets the remembered tab page on disconnect", () => {
        const connectedState = show(
            connect(
                Workspace.restore([A], 0, [], 1),
                0,
                clientA(),
            ).withOpenedTabPage(evaluatePayload()),
            PageType.Home,
        );

        const disconnected = check(disconnect(connectedState));

        expect(disconnected.activeTabPageByConnection[keyA]).toBeUndefined();
        expect(disconnected.currentPage).toEqual(fixed(PageType.Home));

        const reconnected = check(connect(disconnected, 0, clientA()));
        expect(reconnected.currentPage).toEqual(fixed(PageType.Home));
    });

    it("rejects disconnect while a tab page is current", () => {
        const connectedState = connect(
            Workspace.restore([A], 0, [], 1),
            0,
            clientA(),
        ).withOpenedTabPage(evaluatePayload());

        expect(connectedState.withoutActiveConnection()).toBe(InvalidWorkspace);
    });

    it("is idempotent while disconnected", () => {
        const workspace = Workspace.empty();

        expect(workspace.withoutActiveConnection()).toBe(workspace);
    });

    it("rejects disconnect while a connection-requiring page is current", () => {
        const connected = show(
            connect(Workspace.restore([A], 0, [], 1), 0, clientA()),
            PageType.Things,
        );

        expect(connected.withoutActiveConnection()).toBe(InvalidWorkspace);

        const home = show(connected, PageType.Home);
        const disconnected = check(disconnect(home));
        expect(disconnected.currentPage).toEqual(fixed(PageType.Home));
        expect(disconnected.withoutActiveConnection()).toBe(disconnected);
    });
});

describe("tab page lifecycle", () => {
    const base = () => connect(Workspace.restore([A], 0, [], 1), 0, clientA());

    it("does nothing while disconnected", () => {
        const workspace = Workspace.empty();

        expect(workspace.withOpenedTabPage(evaluatePayload())).toBe(workspace);
    });

    it("appends, increments the next id, shows the tab, and stores the payload", () => {
        const object = text("opened");
        const workspace = check(
            base().withOpenedTabPage(evaluatePayload(object)),
        );

        expect(workspace.openTabPages.map(page => page.id)).toEqual([1]);
        expect(workspace.nextTabPageId).toBe(2);
        expect(workspace.currentPage).toEqual(tab(1));
        expect(workspace.tabPageById(1)?.payload).toEqual({
            kind: TabPageKind.Evaluate,
            object,
        });
        expect(workspace.activeTabPageByConnection[keyA]).toBe(1);
    });

    it("rejects unknown ids and tab pages of another connection", () => {
        const workspace = check(
            connect(
                Workspace.restore(
                    [A, B],
                    0,
                    [newTab(1, keyA), newTab(2, keyB)],
                    3,
                ),
                0,
                clientA(),
            ),
        );

        expect(workspace.withCurrentPage(tab(99))).toBe(TabPageDoesNotExist);
        expect(workspace.withCurrentPage(tab(2))).toBe(
            TabPageNotInActiveConnection,
        );
    });

    it("rejects a tab page while disconnected", () => {
        const workspace = Workspace.restore([A], 0, [newTab(1, keyA)], 2);

        expect(workspace.withCurrentPage(tab(1))).toBe(ConnectionRequired);
    });

    it("closing a non-current tab leaves the current page alone", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore(
                        [A],
                        0,
                        [newTab(1, keyA), newTab(2, keyA), newTab(3, keyA)],
                        4,
                    ),
                    0,
                    clientA(),
                ),
                2,
            ),
        );
        const closed = check(workspace.withClosedTabPage(1));

        expect(closed.currentPage).toEqual(tab(2));
        expect(closed.openTabPages.map(page => page.id)).toEqual([2, 3]);
    });

    it("closing the current tab selects its right neighbour", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore(
                        [A],
                        0,
                        [newTab(1, keyA), newTab(2, keyA), newTab(3, keyA)],
                        4,
                    ),
                    0,
                    clientA(),
                ),
                2,
            ),
        );
        const closed = check(workspace.withClosedTabPage(2));

        expect(closed.currentPage).toEqual(tab(3));
        expect(closed.activeTabPageByConnection[keyA]).toBe(3);
    });

    it("closing the current last tab selects its left neighbour", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore(
                        [A],
                        0,
                        [newTab(1, keyA), newTab(2, keyA), newTab(3, keyA)],
                        4,
                    ),
                    0,
                    clientA(),
                ),
                3,
            ),
        );
        const closed = check(workspace.withClosedTabPage(3));

        expect(closed.currentPage).toEqual(tab(2));
    });

    it("closing the only tab of the active connection shows Home", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], 0, [newTab(1, keyA)], 2),
                    0,
                    clientA(),
                ),
                1,
            ),
        );
        const closed = check(workspace.withClosedTabPage(1));

        expect(closed.openTabPages).toEqual([]);
        expect(closed.currentPage).toEqual(fixed(PageType.Home));
    });

    it("closing the last tab while another page is current shows Home", () => {
        const workspace = check(
            show(
                connect(
                    Workspace.restore(
                        [A],
                        0,
                        [newTab(1, keyA), newTab(2, keyA)],
                        3,
                    ),
                    0,
                    clientA(),
                ),
                PageType.Things,
            ),
        );

        const afterFirst = check(workspace.withClosedTabPage(1));
        expect(afterFirst.currentPage).toEqual(fixed(PageType.Things));

        const afterSecond = check(afterFirst.withClosedTabPage(2));
        expect(afterSecond.currentPage).toEqual(fixed(PageType.Home));
    });

    it("retires tab page ids", () => {
        const workspace = check(
            connect(
                Workspace.restore([A], 0, [], 1),
                0,
                clientA(),
            ).withOpenedTabPage(evaluatePayload()),
        );
        const closed = check(workspace.withClosedTabPage(1));

        expect(closed.nextTabPageId).toBe(2);
    });

    it("closes the other tabs of one connection only", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore(
                        [A, B],
                        0,
                        [
                            newTab(1, keyA),
                            newTab(2, keyA),
                            newTab(3, keyB),
                            newTab(4, keyB),
                        ],
                        5,
                    ),
                    0,
                    clientA(),
                ),
                1,
            ),
        );
        const closed = check(workspace.withClosedOtherTabPages(1));

        expect(closed.openTabPages.map(page => page.id)).toEqual([1, 3, 4]);
        expect(closed.activeTabPageByConnection).toEqual({[keyA]: 1});
        expect(closed.currentPage).toEqual(tab(1));

        const otherConnectionClosed = check(
            workspace.withClosedOtherTabPages(4),
        );
        expect(otherConnectionClosed.openTabPages.map(page => page.id)).toEqual(
            [1, 2, 4],
        );
        expect(otherConnectionClosed.activeTabPageByConnection).toEqual({
            [keyA]: 1,
            [keyB]: 4,
        });
        expect(otherConnectionClosed.currentPage).toEqual(tab(1));
    });

    it("closes exactly one connection's tabs", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore(
                        [A, B],
                        0,
                        [newTab(1, keyA), newTab(2, keyB)],
                        3,
                    ),
                    0,
                    clientA(),
                ),
                1,
            ),
        );

        const closedActive = check(workspace.withClosedTabPages(keyA));
        expect(closedActive.openTabPages.map(page => page.id)).toEqual([2]);
        expect(closedActive.currentPage).toEqual(fixed(PageType.Home));

        const closedInactive = check(workspace.withClosedTabPages(keyB));
        expect(closedInactive.openTabPages.map(page => page.id)).toEqual([1]);
        expect(closedInactive.currentPage).toEqual(tab(1));
    });

    it("is a no-op when the connection has no tabs", () => {
        const workspace = check(
            connect(Workspace.restore([A, B], 0, [], 1), 0, clientA()),
        );

        expect(workspace.withClosedTabPages(keyB)).toBe(workspace);
    });

    it("reorders within one connection without disturbing another", () => {
        const workspace = check(
            connect(
                Workspace.restore(
                    [A, B],
                    0,
                    [
                        newTab(1, keyA),
                        newTab(2, keyB),
                        newTab(3, keyA),
                        newTab(4, keyA),
                        newTab(5, keyB),
                    ],
                    6,
                ),
                0,
                clientA(),
            ),
        );
        const reordered = check(workspace.withReorderedTabPage(1, 2));

        expect(reordered.openTabPages.map(page => page.id)).toEqual([
            3, 2, 4, 1, 5,
        ]);
        expect(
            reordered.openTabPages
                .filter(page => page.connectionKey === keyB)
                .map(page => page.id),
        ).toEqual([2, 5]);
    });

    it("ignores invalid ids, indices, and no-op moves", () => {
        const workspace = check(
            connect(
                Workspace.restore(
                    [A],
                    0,
                    [newTab(1, keyA), newTab(2, keyA)],
                    3,
                ),
                0,
                clientA(),
            ),
        );

        expect(workspace.withReorderedTabPage(99, 0)).toBe(workspace);
        expect(workspace.withReorderedTabPage(1, -1)).toBe(workspace);
        expect(workspace.withReorderedTabPage(1, 2)).toBe(workspace);
        expect(workspace.withReorderedTabPage(1, 0)).toBe(workspace);
        expect(workspace.withReorderedTabPage(1, 0.5)).toBe(workspace);
    });

    it("updates payloads without changing the current page", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], 0, [newTab(1, keyA)], 2),
                    0,
                    clientA(),
                ),
                1,
            ),
        );
        const updated = check(
            workspace.withPayload(1, evaluatePayload(text("new"))),
        );

        expect(updated.currentPage).toEqual(tab(1));
        expect(updated.tabPageById(1)?.payload).toEqual(
            evaluatePayload(text("new")),
        );
        expect(workspace.tabPageById(1)?.payload).toEqual(
            evaluatePayload(text("tab 1")),
        );
    });

    it("ignores unknown ids and equal payloads", () => {
        const workspace = check(
            connect(
                Workspace.restore([A], 0, [newTab(1, keyA)], 2),
                0,
                clientA(),
            ),
        );

        expect(workspace.withPayload(99, evaluatePayload())).toBe(workspace);
        expect(workspace.withPayload(1, evaluatePayload(text("tab 1")))).toBe(
            workspace,
        );
    });
});

describe("connections", () => {
    it("prepends a new connection and shifts the remembered index", () => {
        const client = clientB();
        const workspace = check(
            connect(Workspace.restore([B], 0, [], 1), 0, client),
        );
        const addedWorkspace = check(added(workspace, A));

        expect(addedWorkspace.connections).toEqual([A, B]);
        expect(addedWorkspace.lastUsedConnectionIndex).toBe(1);
        expect(addedWorkspace.connectionClient).toBe(client);
        expect(addedWorkspace.currentPage).toEqual(workspace.currentPage);
    });

    it("leaves an undefined remembered index undefined", () => {
        const workspace = check(added(Workspace.empty(), A));

        expect(workspace.connections).toEqual([A]);
        expect(workspace.lastUsedConnectionIndex).toBeUndefined();
    });

    it("rejects duplicate connections", () => {
        const workspace = Workspace.restore([A], 0, [], 1);
        const duplicate = new RemoteConnection("A again", A.url);

        expect(workspace.withAddedConnection(duplicate)).toBe(
            ConnectionAlreadyExists,
        );
    });

    it("renames a connection while preserving its identity and state", () => {
        const client = clientA();
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], 0, [newTab(1, keyA)], 2),
                    0,
                    client,
                ),
                1,
            ),
        );
        const renamedWorkspace = check(renamed(workspace, 0, "Renamed"));

        expect(renamedWorkspace.connections).toEqual([
            new RemoteConnection("Renamed", A.url),
        ]);
        expect(connectionKey(firstConnection(renamedWorkspace))).toBe(keyA);
        expect(renamedWorkspace.openTabPages).toBe(workspace.openTabPages);
        expect(renamedWorkspace.currentPage).toBe(workspace.currentPage);
        expect(renamedWorkspace.connectionClient).toBe(client);
    });

    it("ignores invalid indices and unchanged names", () => {
        const workspace = check(
            connect(Workspace.restore([A], 0, [], 1), 0, clientA()),
        );

        expect(workspace.withRenamedConnection(1, "x")).toBe(
            ConnectionDoesNotExist,
        );
        expect(workspace.withRenamedConnection(-1, "x")).toBe(
            ConnectionDoesNotExist,
        );
        expect(workspace.withRenamedConnection(0, "A")).toBe(workspace);
    });

    it("rejects removing the active connection while a tab page is current", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], 0, [newTab(1, keyA)], 2),
                    0,
                    clientA(),
                ),
                1,
            ),
        );

        expect(workspace.withRemovedConnection(0)).toBe(InvalidWorkspace);
    });

    it("removing an active connection after showing Home disconnects", () => {
        const workspace = show(
            showTab(
                connect(
                    Workspace.restore([A, B], 0, [newTab(1, keyA)], 2),
                    0,
                    clientA(),
                ),
                1,
            ),
            PageType.Home,
        );
        const removedWorkspace = check(removed(workspace, 0));

        expect(removedWorkspace.connections).toEqual([B]);
        expect(removedWorkspace.lastUsedConnectionIndex).toBeUndefined();
        expect(removedWorkspace.connectionClient).toBeUndefined();
        expect(removedWorkspace.openTabPages).toEqual([]);
        expect(removedWorkspace.activeTabPageByConnection).toEqual({});
        expect(removedWorkspace.currentPage).toEqual(fixed(PageType.Home));
    });

    it("removing an earlier inactive connection shifts the remembered index", () => {
        const client = clientB();
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore(
                        [A, B],
                        1,
                        [newTab(1, keyA), newTab(2, keyB)],
                        3,
                    ),
                    1,
                    client,
                ),
                2,
            ),
        );
        const removedWorkspace = check(removed(workspace, 0));

        expect(removedWorkspace.connections).toEqual([B]);
        expect(removedWorkspace.lastUsedConnectionIndex).toBe(0);
        expect(removedWorkspace.connectionClient).toBe(client);
        expect(removedWorkspace.openTabPages.map(page => page.id)).toEqual([2]);
        expect(removedWorkspace.currentPage).toEqual(tab(2));
    });

    it("removing the last used connection while disconnected clears the index", () => {
        const workspace = check(Workspace.restore([A, B], 1, [], 1));
        const removedWorkspace = check(removed(workspace, 1));

        expect(removedWorkspace.lastUsedConnectionIndex).toBeUndefined();
    });

    it("removing an inactive connection leaves the current page alone", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], 0, [newTab(1, keyA)], 2),
                    0,
                    clientA(),
                ),
                1,
            ),
        );
        const removedWorkspace = check(removed(workspace, 1));

        expect(removedWorkspace.connections).toEqual([A]);
        expect(removedWorkspace.lastUsedConnectionIndex).toBe(0);
        expect(removedWorkspace.currentPage).toEqual(tab(1));
    });

    it("rejects invalid connection indices", () => {
        const workspace = Workspace.restore([A], 0, [], 1);

        expect(workspace.withRemovedConnection(1)).toBe(ConnectionDoesNotExist);
        expect(workspace.withRemovedConnection(-1)).toBe(
            ConnectionDoesNotExist,
        );
    });
});
