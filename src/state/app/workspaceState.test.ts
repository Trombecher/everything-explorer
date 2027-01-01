import {describe, expect, it} from "vitest";

import {ConnectionClient} from "@/connect";
import {ObjectType, type EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";

import {RemoteConnection} from "./connection";
import {fixedPageRequiresConnection} from "./pageCatalog";
import {createEvaluateTabPage} from "./tabPage";
import {
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    ConnectionRequired,
    InvalidWorkspace,
    PageType,
    TabPageDoesNotExist,
    TabPageNotInActiveConnection,
    Workspace,
    WorkspaceActivity,
    fixedPageOf,
    isCurrentPageError,
    pageIsValidWithoutConnection,
    tabPageIdOf,
    type FixedPage,
    type FixedPageType,
    type OpenTabPage,
} from "./workspaceState";

const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});

const A = new RemoteConnection("connection-a", "A", "http://a");
const B = new RemoteConnection("connection-b", "B", "http://b");
const idA = A.id;
const idB = B.id;

const clientA = () => new ConnectionClient(A.url);
const clientB = () => new ConnectionClient(B.url);

let nextTabId = 0;

const newTab = (
    connectionId: string,
    object: EverythingObject = text("tab"),
    id: string = `tab-${++nextTabId}`,
): OpenTabPage => createEvaluateTabPage(connectionId, object, id);

const connect = (
    workspace: Workspace,
    connectionId: string,
    client: ConnectionClient,
): Workspace => {
    const next = workspace.withActiveConnection(connectionId, client);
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

const removed = (workspace: Workspace, connectionId: string): Workspace => {
    const next = workspace.withRemovedConnection(connectionId);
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

const disconnect = (workspace: Workspace): Workspace =>
    workspace.withoutActiveConnection();

const searchFor = (workspace: Workspace, text: string): Workspace => {
    const next = workspace.withAtomSearchText(text);
    if (next === ConnectionRequired) {
        throw new Error("test things page requires a connection");
    }

    return next;
};

const renamed = (
    workspace: Workspace,
    connectionId: string,
    name: string,
): Workspace => {
    const next = workspace.withRenamedConnection(connectionId, name);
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

const tab = (id: string) => ({type: PageType.Tab, id}) as const;

const showTab = (workspace: Workspace, id: string): Workspace => {
    const next = workspace.withCurrentPage(tab(id));
    if (isCurrentPageError(next)) {
        throw new Error("test tab page is not open in the active connection");
    }

    return next;
};

const connectionById = (workspace: Workspace, id: string) => {
    const connection = workspace.connectionById(id);
    if (connection === undefined) throw new Error("missing test connection");

    return connection;
};

const expressionsOf = (workspace: Workspace): readonly string[] =>
    workspace.openTabPages.map(page => {
        const object = page.runtime.currentObject();
        if (object.type !== ObjectType.Text) {
            throw new Error("test expression is not text");
        }

        return object.text;
    });

/**
 * Checks the invariants documented on {@link Workspace}.
 */
const expectWorkspaceInvariants = (workspace: Workspace): void => {
    const ids = workspace.connections.map(connection => connection.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const id of ids) {
        expect(id.length).toBeGreaterThan(0);
    }

    const lastUsed = workspace.lastUsedConnectionId;
    if (lastUsed !== undefined) {
        expect(workspace.connectionById(lastUsed)).toBeDefined();
    }

    if (workspace.connectionClient !== undefined) {
        expect(lastUsed).toBeDefined();
    }

    const tabPageIds = workspace.openTabPages.map(page => page.id);
    expect(new Set(tabPageIds).size).toBe(tabPageIds.length);

    for (const page of workspace.openTabPages) {
        expect(page.id.length).toBeGreaterThan(0);
        expect(page.connectionId.length).toBeGreaterThan(0);
        expect(workspace.connectionById(page.connectionId)).toBeDefined();
        expect(page.kind).toBe(TabPageKind.Evaluate);
    }

    for (const [connectionId, tabPageId] of Object.entries(
        workspace.activeTabPageByConnection,
    )) {
        const page = workspace.tabPageById(tabPageId);

        expect(page).toBeDefined();
        expect(page?.connectionId).toBe(connectionId);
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
        const activeConnectionId = workspace.activeConnectionId();
        const page = workspace.tabPageById(currentTabPageId);

        expect(activeConnectionId).toBeDefined();
        expect(page).toBeDefined();
        expect(page?.connectionId).toBe(activeConnectionId);
        expect(workspace.connectionClient).toBeDefined();
    }

    const {activity} = workspace;

    switch (activity.type) {
        case WorkspaceActivity.Idle:
            break;
        case WorkspaceActivity.Connecting:
            expect(
                workspace.connectionById(activity.connectionId),
            ).toBeDefined();
            expect(workspace.activeConnectionId()).not.toBe(
                activity.connectionId,
            );
            if (workspace.connectionClient === undefined) {
                expect(
                    pageIsValidWithoutConnection(workspace.currentPage),
                ).toBe(true);
            }
            break;
        case WorkspaceActivity.Stopping:
        case WorkspaceActivity.Removing:
            expect(workspace.connectionClient).toBeDefined();
            expect(workspace.lastUsedConnectionId).toBe(activity.connectionId);
            expect(workspace.activeConnectionId()).toBe(activity.connectionId);
            expect(
                workspace.connectionById(activity.connectionId),
            ).toBeDefined();
            break;
        case WorkspaceActivity.Reconnecting:
            expect(workspace.connectionClient).toBeUndefined();
            expect(pageIsValidWithoutConnection(workspace.currentPage)).toBe(
                true,
            );
            if (workspace.lastUsedConnectionId !== undefined) {
                expect(
                    workspace.connectionById(workspace.lastUsedConnectionId),
                ).toBeDefined();
            }
            break;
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
        expect(workspace.lastUsedConnectionId).toBeUndefined();
        expect(workspace.connectionClient).toBeUndefined();
        expect(workspace.openTabPages).toEqual([]);
        expect(workspace.activeTabPageByConnection).toEqual({});
        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
        expect(workspace.atomSearchText()).toBe("");
    });
});

describe("Workspace.restore", () => {
    it("drops duplicate connection ids and keeps the first connection", () => {
        const duplicate = new RemoteConnection(
            idA,
            "Duplicate A",
            "http://other",
        );
        const workspace = Workspace.restore([A, duplicate, B], idB, []);

        expect(workspace.connections).toEqual([A, B]);
        expect(workspace.lastUsedConnectionId).toBe(idB);
        expect(workspace.lastUsedConnection()).toBe(B);
    });

    it.each([undefined, "", "missing"])(
        "forgets the invalid remembered id %j",
        remembered => {
            const workspace = Workspace.restore([A], remembered, []);

            expect(workspace.lastUsedConnectionId).toBeUndefined();
        },
    );

    it("drops orphaned, empty-connection, unknown-kind, and duplicate tab pages", () => {
        const orphaned = newTab(idB, text("orphaned"), "tab-orphaned");
        const emptyConnection = newTab("", text("empty"), "tab-empty");
        const unknownKind = {
            ...newTab(idA, text("unknown"), "tab-unknown"),
            kind: Symbol("unknown"),
        } as unknown as OpenTabPage;
        const duplicate = newTab(idA, text("duplicate"), "tab-kept");
        const kept = newTab(idA, text("kept"), "tab-kept");
        const workspace = Workspace.restore([A], undefined, [
            orphaned,
            emptyConnection,
            unknownKind,
            duplicate,
            kept,
        ]);

        expect(workspace.openTabPages).toHaveLength(1);
        expect(workspace.openTabPages[0]?.id).toBe("tab-kept");
        expect(workspace.openTabPages[0]?.connectionId).toBe(idA);
    });

    it("keeps equal tab page content with distinct ids", () => {
        const workspace = Workspace.restore([A], undefined, [
            newTab(idA, text("same"), "tab-one"),
            newTab(idA, text("same"), "tab-two"),
        ]);

        expect(workspace.openTabPages.map(page => page.id)).toEqual([
            "tab-one",
            "tab-two",
        ]);
    });

    it("restores disconnected and shows Home", () => {
        const workspace = check(
            Workspace.restore([A, B], idA, [newTab(idA, text("a"), "tab-a")]),
        );

        expect(workspace.isConnected()).toBe(false);
        expect(workspace.connectionClient).toBeUndefined();
        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
    });
});

describe("fixed page navigation", () => {
    it.each<FixedPageType>([
        PageType.Things,
        PageType.Blobs,
        PageType.Instance,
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

    it("switches between the instance overview and validation", () => {
        const workspace = connect(
            Workspace.restore([A], undefined, []),
            idA,
            clientA(),
        );
        const overview = show(workspace, PageType.Instance);
        const validation = overview.withCurrentPage({
            type: PageType.Instance,
            validation: true,
        });
        if (isCurrentPageError(validation))
            throw new Error("expected workspace");
        expect(validation.currentPage).toEqual({
            type: PageType.Instance,
            validation: true,
        });
        expect(show(validation, PageType.Instance).currentPage).toEqual(
            fixed(PageType.Instance),
        );
    });

    it("clears the active connection's remembered tab page", () => {
        const workspace = check(
            show(
                connect(
                    Workspace.restore([A], undefined, []),
                    idA,
                    clientA(),
                ).withOpenedEvaluateTabPage(text("opened")),
                PageType.Things,
            ),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Things));
        expect(workspace.activeTabPageByConnection[idA]).toBeUndefined();
    });

    it("returns to Home after another disconnected page", () => {
        const workspace = check(
            show(show(Workspace.empty(), PageType.Connections), PageType.Home),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
    });

    it("shows Home from a tab page and clears the remembered tab page", () => {
        const workspace = check(
            connect(Workspace.restore([A], undefined, []), idA, clientA())
                .withOpenedEvaluateTabPage(text("opened"))
                .withHomePage(),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
        expect(workspace.activeTabPageByConnection[idA]).toBeUndefined();
    });
});

describe("things atom search", () => {
    const base = () =>
        show(
            connect(Workspace.restore([A], undefined, []), idA, clientA()),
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
                connect(Workspace.restore([A], undefined, []), idA, clientA()),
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
        expect(
            Workspace.restore([A], undefined, []).withAtomSearchText("42"),
        ).toBe(ConnectionRequired);
    });
});

describe("connect and disconnect", () => {
    it("rejects unknown connection ids", () => {
        const workspace = Workspace.restore([A], undefined, []);

        expect(workspace.withActiveConnection("missing", clientA())).toBe(
            ConnectionDoesNotExist,
        );
    });

    it("accepts a valid connection id", () => {
        const client = clientA();
        const workspace = check(
            connect(Workspace.restore([A], undefined, []), idA, client),
        );

        expect(workspace.isConnected()).toBe(true);
        expect(workspace.connectionClient).toBe(client);
        expect(workspace.lastUsedConnectionId).toBe(idA);
    });

    it("shows the remembered tab page when connecting", () => {
        const workspace = check(
            connect(
                connect(
                    Workspace.restore([A], undefined, []),
                    idA,
                    clientA(),
                ).withOpenedEvaluateTabPage(text("opened")),
                idA,
                clientA(),
            ),
        );

        const id = workspace.activeTabPageByConnection[idA];
        expect(id).toBeDefined();
        expect(workspace.currentPage).toEqual(tab(id!));
    });

    it("keeps the current fixed page when there is no remembered tab page", () => {
        const workspace = check(
            connect(
                show(
                    connect(
                        Workspace.restore([A], undefined, []),
                        idA,
                        clientA(),
                    ),
                    PageType.Things,
                ),
                idA,
                clientA(),
            ),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Things));
    });

    it("forgets the remembered tab page on disconnect", () => {
        const connectedState = show(
            connect(
                Workspace.restore([A], undefined, []),
                idA,
                clientA(),
            ).withOpenedEvaluateTabPage(text("opened")),
            PageType.Home,
        );

        const disconnected = check(disconnect(connectedState));

        expect(disconnected.activeTabPageByConnection[idA]).toBeUndefined();
        expect(disconnected.currentPage).toEqual(fixed(PageType.Home));
        expect(disconnected.lastUsedConnectionId).toBe(idA);

        const reconnected = check(connect(disconnected, idA, clientA()));
        expect(reconnected.currentPage).toEqual(fixed(PageType.Home));
    });

    it("falls back to Home when disconnecting from a tab page", () => {
        const connectedState = connect(
            Workspace.restore([A], undefined, []),
            idA,
            clientA(),
        ).withOpenedEvaluateTabPage(text("opened"));
        const disconnected = check(disconnect(connectedState));

        expect(disconnected.currentPage).toEqual(fixed(PageType.Home));
        expect(disconnected.lastUsedConnectionId).toBe(idA);
        expect(disconnected.openTabPages).toBe(connectedState.openTabPages);
        expect(disconnected.activeTabPageByConnection[idA]).toBeUndefined();
    });

    it("is idempotent while disconnected", () => {
        const workspace = Workspace.empty();

        expect(workspace.withoutActiveConnection()).toBe(workspace);
    });

    it("falls back to Home when disconnecting from a connection-requiring page", () => {
        const connected = show(
            connect(Workspace.restore([A], undefined, []), idA, clientA()),
            PageType.Things,
        );
        const disconnected = check(disconnect(connected));

        expect(disconnected.currentPage).toEqual(fixed(PageType.Home));
        expect(disconnected.lastUsedConnectionId).toBe(idA);
        expect(disconnected.withoutActiveConnection()).toBe(disconnected);
    });
});

describe("tab page lifecycle", () => {
    const base = () =>
        connect(Workspace.restore([A], undefined, []), idA, clientA());

    it("does nothing while disconnected", () => {
        const workspace = Workspace.empty();

        expect(workspace.withOpenedEvaluateTabPage(text("opened"))).toBe(
            workspace,
        );
    });

    it("appends, shows the tab, and stores the expression in its runtime", () => {
        const object = text("opened");
        const workspace = check(base().withOpenedEvaluateTabPage(object));
        const opened = workspace.openTabPages[0];

        expect(expressionsOf(workspace)).toEqual(["opened"]);
        expect(opened).toBeDefined();
        expect(workspace.currentPage).toEqual(tab(opened!.id));
        expect(opened?.runtime.currentObject()).toEqual(object);
        expect(workspace.activeTabPageByConnection[idA]).toBe(opened!.id);

        const second = check(workspace.withOpenedEvaluateTabPage(text("next")));

        expect(expressionsOf(second)).toEqual(["opened", "next"]);
        expect(second.currentPage).toEqual(tab(second.openTabPages[1]!.id));
    });

    it("rejects unknown ids and tab pages of another connection", () => {
        const tabA = newTab(idA, text("a"), "tab-a");
        const tabB = newTab(idB, text("b"), "tab-b");
        const workspace = check(
            connect(
                Workspace.restore([A, B], undefined, [tabA, tabB]),
                idA,
                clientA(),
            ),
        );

        expect(workspace.withCurrentPage(tab("missing"))).toBe(
            TabPageDoesNotExist,
        );
        expect(workspace.withCurrentPage(tab(tabB.id))).toBe(
            TabPageNotInActiveConnection,
        );
    });

    it("rejects a tab page while disconnected", () => {
        const page = newTab(idA, text("a"), "tab-a");
        const workspace = Workspace.restore([A], undefined, [page]);

        expect(workspace.withCurrentPage(tab(page.id))).toBe(
            ConnectionRequired,
        );
    });

    it("closing a non-current tab leaves the current page alone", () => {
        const first = newTab(idA, text("one"), "tab-one");
        const second = newTab(idA, text("two"), "tab-two");
        const third = newTab(idA, text("three"), "tab-three");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], undefined, [first, second, third]),
                    idA,
                    clientA(),
                ),
                third.id,
            ),
        );
        const closed = check(workspace.withClosedTabPage(first.id));

        expect(closed.currentPage).toEqual(tab(third.id));
        expect(closed.activeTabPageByConnection[idA]).toBe(third.id);
        expect(expressionsOf(closed)).toEqual(["two", "three"]);
    });

    it("closing the current tab selects its right neighbour", () => {
        const first = newTab(idA, text("one"), "tab-one");
        const second = newTab(idA, text("two"), "tab-two");
        const third = newTab(idA, text("three"), "tab-three");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], undefined, [first, second, third]),
                    idA,
                    clientA(),
                ),
                second.id,
            ),
        );
        const closed = check(workspace.withClosedTabPage(second.id));

        expect(closed.currentPage).toEqual(tab(third.id));
        expect(closed.activeTabPageByConnection[idA]).toBe(third.id);
        expect(expressionsOf(closed)).toEqual(["one", "three"]);
    });

    it("closing the current last tab selects its left neighbour", () => {
        const first = newTab(idA, text("one"), "tab-one");
        const second = newTab(idA, text("two"), "tab-two");
        const third = newTab(idA, text("three"), "tab-three");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], undefined, [first, second, third]),
                    idA,
                    clientA(),
                ),
                third.id,
            ),
        );
        const closed = check(workspace.withClosedTabPage(third.id));

        expect(closed.currentPage).toEqual(tab(second.id));
        expect(expressionsOf(closed)).toEqual(["one", "two"]);
    });

    it("closing the only tab of the active connection shows Instance", () => {
        const page = newTab(idA, text("one"), "tab-one");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], undefined, [page]),
                    idA,
                    clientA(),
                ),
                page.id,
            ),
        );
        const closed = check(workspace.withClosedTabPage(page.id));

        expect(closed.openTabPages).toEqual([]);
        expect(closed.currentPage).toEqual(fixed(PageType.Instance));
    });

    it("closing the last tab while another page is current shows Instance", () => {
        const first = newTab(idA, text("one"), "tab-one");
        const second = newTab(idA, text("two"), "tab-two");
        const workspace = check(
            show(
                connect(
                    Workspace.restore([A], undefined, [first, second]),
                    idA,
                    clientA(),
                ),
                PageType.Things,
            ),
        );

        const afterFirst = check(workspace.withClosedTabPage(first.id));
        expect(afterFirst.currentPage).toEqual(fixed(PageType.Things));
        expect(expressionsOf(afterFirst)).toEqual(["two"]);

        const afterSecond = check(afterFirst.withClosedTabPage(second.id));
        expect(afterSecond.currentPage).toEqual(fixed(PageType.Instance));
    });

    it("closes the other tabs of the tab page's connection only", () => {
        const a1 = newTab(idA, text("a1"), "tab-a1");
        const a2 = newTab(idA, text("a2"), "tab-a2");
        const b1 = newTab(idB, text("b1"), "tab-b1");
        const b2 = newTab(idB, text("b2"), "tab-b2");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], undefined, [a1, a2, b1, b2]),
                    idA,
                    clientA(),
                ),
                a2.id,
            ),
        );
        const closed = check(workspace.withClosedOtherTabPages(a2.id));

        expect(expressionsOf(closed)).toEqual(["a2", "b1", "b2"]);
        expect(closed.activeTabPageByConnection).toEqual({[idA]: a2.id});
        expect(closed.currentPage).toEqual(tab(a2.id));
    });

    it("closes exactly one connection's tabs", () => {
        const tabA = newTab(idA, text("a"), "tab-a");
        const tabB = newTab(idB, text("b"), "tab-b");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], undefined, [tabA, tabB]),
                    idA,
                    clientA(),
                ),
                tabA.id,
            ),
        );

        const closedActive = check(workspace.withClosedTabPages(idA));
        expect(expressionsOf(closedActive)).toEqual(["b"]);
        expect(closedActive.currentPage).toEqual(fixed(PageType.Instance));

        const closedInactive = check(workspace.withClosedTabPages(idB));
        expect(expressionsOf(closedInactive)).toEqual(["a"]);
        expect(closedInactive.currentPage).toEqual(tab(tabA.id));
    });

    it("is a no-op when the connection has no tabs", () => {
        const workspace = check(
            connect(Workspace.restore([A, B], undefined, []), idA, clientA()),
        );

        expect(workspace.withClosedTabPages(idB)).toBe(workspace);
    });

    it("reorders within one connection without disturbing another", () => {
        const a1 = newTab(idA, text("a1"), "tab-a1");
        const b1 = newTab(idB, text("b1"), "tab-b1");
        const a2 = newTab(idA, text("a2"), "tab-a2");
        const a3 = newTab(idA, text("a3"), "tab-a3");
        const b2 = newTab(idB, text("b2"), "tab-b2");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], undefined, [a1, b1, a2, a3, b2]),
                    idA,
                    clientA(),
                ),
                a1.id,
            ),
        );
        const reordered = check(workspace.withReorderedTabPage(a1.id, 2));

        expect(expressionsOf(reordered)).toEqual([
            "a2",
            "b1",
            "a3",
            "a1",
            "b2",
        ]);
        expect(reordered.currentPage).toEqual(tab(a1.id));
        expect(reordered.activeTabPageByConnection[idA]).toBe(a1.id);
    });

    it("ignores invalid ids, indices, and no-op moves", () => {
        const first = newTab(idA, text("one"), "tab-one");
        const second = newTab(idA, text("two"), "tab-two");
        const workspace = check(
            connect(
                Workspace.restore([A], undefined, [first, second]),
                idA,
                clientA(),
            ),
        );

        expect(workspace.withReorderedTabPage("missing", 0)).toBe(workspace);
        expect(workspace.withReorderedTabPage(first.id, -1)).toBe(workspace);
        expect(workspace.withReorderedTabPage(first.id, 2)).toBe(workspace);
        expect(workspace.withReorderedTabPage(first.id, 0)).toBe(workspace);
        expect(workspace.withReorderedTabPage(first.id, 0.5)).toBe(workspace);
    });
});

describe("connections", () => {
    it("prepends a new connection and keeps the remembered id", () => {
        const client = clientB();
        const workspace = check(
            connect(Workspace.restore([B], undefined, []), idB, client),
        );
        const addedWorkspace = check(added(workspace, A));

        expect(addedWorkspace.connections).toEqual([A, B]);
        expect(addedWorkspace.lastUsedConnectionId).toBe(idB);
        expect(addedWorkspace.connectionClient).toBe(client);
        expect(addedWorkspace.currentPage).toEqual(workspace.currentPage);
    });

    it("leaves an undefined remembered id undefined", () => {
        const workspace = check(added(Workspace.empty(), A));

        expect(workspace.connections).toEqual([A]);
        expect(workspace.lastUsedConnectionId).toBeUndefined();
    });

    it("rejects duplicate connection ids", () => {
        const workspace = Workspace.restore([A], undefined, []);
        const duplicate = new RemoteConnection(idA, "A again", "http://other");

        expect(workspace.withAddedConnection(duplicate)).toBe(
            ConnectionAlreadyExists,
        );
    });

    it("allows connections with equal addresses under different ids", () => {
        const workspace = Workspace.restore([A], undefined, []);
        const sameAddress = new RemoteConnection(
            "connection-other",
            "A",
            A.url,
        );

        expect(workspace.withAddedConnection(sameAddress)).not.toBe(
            ConnectionAlreadyExists,
        );
    });

    it("renames a connection while preserving its id and state", () => {
        const client = clientA();
        const page = newTab(idA, text("a"), "tab-a");
        const workspace = check(
            showTab(
                connect(Workspace.restore([A], undefined, [page]), idA, client),
                page.id,
            ),
        );
        const renamedWorkspace = check(renamed(workspace, idA, "Renamed"));

        expect(renamedWorkspace.connections).toEqual([
            new RemoteConnection(idA, "Renamed", A.url),
        ]);
        expect(connectionById(renamedWorkspace, idA).id).toBe(idA);
        expect(renamedWorkspace.openTabPages).toBe(workspace.openTabPages);
        expect(renamedWorkspace.currentPage).toBe(workspace.currentPage);
        expect(renamedWorkspace.connectionClient).toBe(client);
    });

    it("ignores unknown ids and unchanged names", () => {
        const workspace = check(
            connect(Workspace.restore([A], undefined, []), idA, clientA()),
        );

        expect(workspace.withRenamedConnection("missing", "x")).toBe(
            ConnectionDoesNotExist,
        );
        expect(workspace.withRenamedConnection(idA, "A")).toBe(workspace);
    });

    it("removes the active connection while a tab page is current", () => {
        const page = newTab(idA, text("a"), "tab-a");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], undefined, [page]),
                    idA,
                    clientA(),
                ),
                page.id,
            ),
        );
        const removedWorkspace = check(removed(workspace, idA));

        expect(removedWorkspace.connections).toEqual([B]);
        expect(removedWorkspace.connectionClient).toBeUndefined();
        expect(removedWorkspace.lastUsedConnectionId).toBeUndefined();
        expect(removedWorkspace.openTabPages).toEqual([]);
        expect(removedWorkspace.currentPage).toEqual(fixed(PageType.Home));
    });

    it("removing an active connection after showing Home disconnects", () => {
        const page = newTab(idA, text("a"), "tab-a");
        const workspace = show(
            showTab(
                connect(
                    Workspace.restore([A, B], undefined, [page]),
                    idA,
                    clientA(),
                ),
                page.id,
            ),
            PageType.Home,
        );
        const removedWorkspace = check(removed(workspace, idA));

        expect(removedWorkspace.connections).toEqual([B]);
        expect(removedWorkspace.lastUsedConnectionId).toBeUndefined();
        expect(removedWorkspace.connectionClient).toBeUndefined();
        expect(removedWorkspace.openTabPages).toEqual([]);
        expect(removedWorkspace.activeTabPageByConnection).toEqual({});
        expect(removedWorkspace.currentPage).toEqual(fixed(PageType.Home));
    });

    it("removing another connection leaves the remembered id alone", () => {
        const client = clientB();
        const tabA = newTab(idA, text("a"), "tab-a");
        const tabB = newTab(idB, text("b"), "tab-b");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], undefined, [tabA, tabB]),
                    idB,
                    client,
                ),
                tabB.id,
            ),
        );
        const removedWorkspace = check(removed(workspace, idA));

        expect(removedWorkspace.connections).toEqual([B]);
        expect(removedWorkspace.lastUsedConnectionId).toBe(idB);
        expect(removedWorkspace.connectionClient).toBe(client);
        expect(
            removedWorkspace.openTabPages.map(page => page.connectionId),
        ).toEqual([idB]);
        expect(removedWorkspace.currentPage).toEqual(tab(tabB.id));
    });

    it("removing the last used connection while disconnected clears the id", () => {
        const workspace = check(Workspace.restore([A, B], idB, []));
        const removedWorkspace = check(removed(workspace, idB));

        expect(removedWorkspace.lastUsedConnectionId).toBeUndefined();
    });

    it("removing an inactive connection leaves the current page alone", () => {
        const page = newTab(idA, text("a"), "tab-a");
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], undefined, [page]),
                    idA,
                    clientA(),
                ),
                page.id,
            ),
        );
        const removedWorkspace = check(removed(workspace, idB));

        expect(removedWorkspace.connections).toEqual([A]);
        expect(removedWorkspace.lastUsedConnectionId).toBe(idA);
        expect(removedWorkspace.currentPage).toEqual(tab(page.id));
    });

    it("rejects unknown connection ids", () => {
        const workspace = Workspace.restore([A], undefined, []);

        expect(workspace.withRemovedConnection("missing")).toBe(
            ConnectionDoesNotExist,
        );
    });
});

describe("workspace activity", () => {
    const idleActivity: WorkspaceActivity = {type: WorkspaceActivity.Idle};

    const connected = (): Workspace =>
        connect(Workspace.restore([A, B], undefined, []), idA, clientA());

    const connecting = (
        workspace: Workspace,
        connectionId: string,
        request = 1,
    ): Workspace => {
        const next = workspace.withConnecting(connectionId, request);
        if (next === ConnectionDoesNotExist || next === InvalidWorkspace) {
            throw new Error("test workspace cannot start connecting");
        }

        return next;
    };

    const stopping = (
        workspace: Workspace,
        connectionId: string,
        request = 2,
    ): Workspace => {
        const next = workspace.withStopping(connectionId, request);
        if (next === InvalidWorkspace) {
            throw new Error("test workspace cannot start stopping");
        }

        return next;
    };

    const removing = (
        workspace: Workspace,
        connectionId: string,
        request = 3,
    ): Workspace => {
        const next = workspace.withRemoving(connectionId, request);
        if (next === InvalidWorkspace) {
            throw new Error("test workspace cannot start removing");
        }

        return next;
    };

    const reconnecting = (workspace: Workspace, request = 4): Workspace => {
        const next = workspace.withReconnecting(request);
        if (next === InvalidWorkspace) {
            throw new Error("test workspace cannot start reconnecting");
        }

        return next;
    };

    it("starts empty and restored workspaces idle", () => {
        const empty = check(Workspace.empty());
        const restored = check(Workspace.restore([A], idA, []));

        expect(empty.activity).toEqual(idleActivity);
        expect(empty.isBusy()).toBe(false);
        expect(restored.activity).toEqual(idleActivity);
        expect(restored.isBusy()).toBe(false);
    });

    it("rejects connecting to an unknown connection", () => {
        expect(Workspace.empty().withConnecting("missing", 1)).toBe(
            ConnectionDoesNotExist,
        );
    });

    it("rejects connecting while busy", () => {
        const busy = connecting(connected(), idB);

        expect(busy.withConnecting(idB, 2)).toBe(InvalidWorkspace);
        expect(busy.withConnecting("missing", 3)).toBe(InvalidWorkspace);
    });

    it("rejects connecting to the active connection", () => {
        expect(connected().withConnecting(idA, 1)).toBe(InvalidWorkspace);
    });

    it("records the activity when connecting", () => {
        const workspace = check(
            connecting(Workspace.restore([A, B], undefined, []), idA, 7),
        );

        expect(workspace.activity).toEqual({
            type: WorkspaceActivity.Connecting,
            connectionId: idA,
            request: 7,
        });
        expect(workspace.isBusy()).toBe(true);
        expect(workspace.connectionClient).toBeUndefined();
    });

    it("allows switching from a connected workspace", () => {
        const workspace = connected();
        const switching = check(connecting(workspace, idB, 4));

        expect(switching.activity).toEqual({
            type: WorkspaceActivity.Connecting,
            connectionId: idB,
            request: 4,
        });
        expect(switching.connectionClient).toBe(workspace.connectionClient);
        expect(switching.lastUsedConnectionId).toBe(idA);
        expect(switching.currentPage).toBe(workspace.currentPage);
    });

    it("requires an active connection to stop or remove", () => {
        const workspace = Workspace.empty();

        expect(workspace.withStopping(idA, 1)).toBe(InvalidWorkspace);
        expect(workspace.withRemoving(idA, 1)).toBe(InvalidWorkspace);
    });

    it("requires the active connection id to stop or remove", () => {
        const workspace = connected();

        expect(workspace.withStopping(idB, 1)).toBe(InvalidWorkspace);
        expect(workspace.withRemoving(idB, 1)).toBe(InvalidWorkspace);
    });

    it("rejects stopping and removing while busy", () => {
        const workspace = connected();
        const stoppingWorkspace = stopping(workspace, idA);

        expect(stoppingWorkspace.withStopping(idA, 2)).toBe(InvalidWorkspace);
        expect(stoppingWorkspace.withRemoving(idA, 2)).toBe(InvalidWorkspace);
    });

    it("records the activity when stopping and removing", () => {
        const workspace = connected();
        const stoppingWorkspace = check(stopping(workspace, idA, 5));
        const removingWorkspace = check(removing(workspace, idA, 6));

        expect(stoppingWorkspace.activity).toEqual({
            type: WorkspaceActivity.Stopping,
            connectionId: idA,
            request: 5,
        });
        expect(removingWorkspace.activity).toEqual({
            type: WorkspaceActivity.Removing,
            connectionId: idA,
            request: 6,
        });
        expect(stoppingWorkspace.isBusy()).toBe(true);
        expect(removingWorkspace.isBusy()).toBe(true);
    });

    it("rejects reconnecting while connected or busy", () => {
        expect(connected().withReconnecting(1)).toBe(InvalidWorkspace);

        const reconnectingWorkspace = reconnecting(Workspace.empty());
        expect(reconnectingWorkspace.withReconnecting(2)).toBe(
            InvalidWorkspace,
        );
    });

    it("records the activity when reconnecting", () => {
        const workspace = check(reconnecting(Workspace.empty(), 8));

        expect(workspace.activity).toEqual({
            type: WorkspaceActivity.Reconnecting,
            request: 8,
        });
        expect(workspace.isBusy()).toBe(true);
    });

    it("clears the activity when publishing a connection", () => {
        const client = clientA();
        const workspace = check(
            connect(
                connecting(Workspace.restore([A, B], undefined, []), idA, 1),
                idA,
                client,
            ),
        );

        expect(workspace.connectionClient).toBe(client);
        expect(workspace.lastUsedConnectionId).toBe(idA);
        expect(workspace.activity).toEqual(idleActivity);
        expect(workspace.isBusy()).toBe(false);
    });

    it("replaces the client, preserves state and clears the activity", () => {
        const page = newTab(idA, text("a"), "tab-a");
        const workspace = showTab(
            connect(
                Workspace.restore([A, B], undefined, [page]),
                idA,
                clientA(),
            ),
            page.id,
        );
        const switching = connecting(workspace, idB);
        const fresh = clientA();
        const rolledBack = check(switching.withReplacedClient(fresh));

        expect(rolledBack.connectionClient).toBe(fresh);
        expect(rolledBack.connectionClient).not.toBe(
            workspace.connectionClient,
        );
        expect(rolledBack.lastUsedConnectionId).toBe(idA);
        expect(rolledBack.connections).toBe(workspace.connections);
        expect(rolledBack.currentPage).toBe(workspace.currentPage);
        expect(rolledBack.openTabPages).toBe(workspace.openTabPages);
        expect(rolledBack.activeTabPageByConnection).toBe(
            workspace.activeTabPageByConnection,
        );
        expect(rolledBack.activity).toEqual(idleActivity);
    });

    it("returns a disconnected workspace unchanged when replacing a client", () => {
        const workspace = Workspace.empty();

        expect(workspace.withReplacedClient(clientA())).toBe(workspace);
    });

    it("clears the activity without changing anything else", () => {
        const busy = connecting(connected(), idB);
        const idle = check(busy.withIdleActivity());

        expect(idle.activity).toEqual(idleActivity);
        expect(idle.connectionClient).toBe(busy.connectionClient);
        expect(idle.currentPage).toBe(busy.currentPage);
        expect(idle.withIdleActivity()).toBe(idle);
    });

    it("falls back to Home when disconnecting from a tab page", () => {
        const page = newTab(idA, text("a"), "tab-a");
        const workspace = showTab(
            connect(Workspace.restore([A], undefined, [page]), idA, clientA()),
            page.id,
        );
        const disconnected = check(workspace.withoutActiveConnection());

        expect(disconnected.currentPage).toEqual(fixed(PageType.Home));
        expect(disconnected.connectionClient).toBeUndefined();
        expect(disconnected.lastUsedConnectionId).toBe(idA);
        expect(disconnected.openTabPages).toBe(workspace.openTabPages);
        expect(disconnected.activeTabPageByConnection[idA]).toBeUndefined();
        expect(disconnected.activity).toEqual(idleActivity);
        expect(disconnected.isBusy()).toBe(false);
    });

    it("is total when disconnecting from a connection-requiring page", () => {
        const workspace = show(connected(), PageType.Things);
        const disconnected = check(workspace.withoutActiveConnection());

        expect(disconnected.currentPage).toEqual(fixed(PageType.Home));
        expect(disconnected.activity).toEqual(idleActivity);
        expect(disconnected.withoutActiveConnection()).toBe(disconnected);
    });

    it("falls back to Home, clears the client and removes tab pages when removing the active connection", () => {
        const page = newTab(idA, text("a"), "tab-a");
        const workspace = showTab(
            connect(
                Workspace.restore([A, B], undefined, [page]),
                idA,
                clientA(),
            ),
            page.id,
        );
        const removedWorkspace = check(removed(workspace, idA));

        expect(removedWorkspace.connections).toEqual([B]);
        expect(removedWorkspace.connectionClient).toBeUndefined();
        expect(removedWorkspace.lastUsedConnectionId).toBeUndefined();
        expect(removedWorkspace.openTabPages).toEqual([]);
        expect(removedWorkspace.activeTabPageByConnection).toEqual({});
        expect(removedWorkspace.currentPage).toEqual(fixed(PageType.Home));
        expect(removedWorkspace.activity).toEqual(idleActivity);
    });

    it("keeps ordinary transitions idle", () => {
        const workspace = connected();
        const transitions = [
            show(workspace, PageType.Things),
            workspace.withOpenedEvaluateTabPage(text("opened")),
            added(
                workspace,
                new RemoteConnection("connection-c", "C", "http://c"),
            ),
            renamed(workspace, idA, "Renamed"),
            show(workspace, PageType.Home),
        ];

        for (const next of transitions) {
            expect(check(next).activity).toEqual(idleActivity);
            expect(next.isBusy()).toBe(false);
        }
    });

    it("rejects removing the connection of a non-idle activity", () => {
        const workspace = connected();

        expect(stopping(workspace, idA, 1).withRemovedConnection(idA)).toBe(
            InvalidWorkspace,
        );
        expect(removing(workspace, idA, 2).withRemovedConnection(idA)).toBe(
            InvalidWorkspace,
        );
        expect(connecting(workspace, idB, 3).withRemovedConnection(idB)).toBe(
            InvalidWorkspace,
        );
    });

    it("removes an unrelated connection while an activity is in flight", () => {
        const stoppingWorkspace = stopping(connected(), idA, 1);
        const next = check(removed(stoppingWorkspace, idB));

        expect(next.connections).toEqual([A]);
        expect(next.activity).toEqual(stoppingWorkspace.activity);
    });
});
