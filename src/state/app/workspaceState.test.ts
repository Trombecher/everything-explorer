import {describe, expect, it} from "vitest";

import {ConnectionClient} from "@/connect";
import {ObjectType, type EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";

import {RemoteConnection, connectionKey} from "./connection";
import {createEvaluateTabPage} from "./tabPage";
import {
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    ConnectionRequired,
    InvalidWorkspace,
    PageType,
    TabPageDoesNotExist,
    Workspace,
    fixedPageOf,
    fixedPageRequiresConnection,
    isCurrentPageError,
    tabPageIndexOf,
    type FixedPage,
    type FixedPageType,
    type OpenTabPage,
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

const newTab = (
    key: string,
    object: EverythingObject = text("tab"),
): OpenTabPage => createEvaluateTabPage(key, object);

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

const tab = (index: number) => ({type: PageType.Tab, index}) as const;

const showTab = (workspace: Workspace, index: number): Workspace => {
    const next = workspace.withCurrentPage(tab(index));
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

    for (const page of workspace.openTabPages) {
        expect(page.connectionKey.length).toBeGreaterThan(0);
        expect(page.kind).toBe(TabPageKind.Evaluate);
    }

    for (const [key, index] of Object.entries(
        workspace.activeTabPageByConnection,
    )) {
        const pages = workspace.tabPagesFor(key);

        expect(Number.isSafeInteger(index)).toBe(true);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(pages.length);
    }

    const currentFixedPage = fixedPageOf(workspace.currentPage);
    if (
        currentFixedPage !== undefined
        && fixedPageRequiresConnection(currentFixedPage.type)
    ) {
        expect(workspace.connectionClient).toBeDefined();
    }

    const currentIndex = tabPageIndexOf(workspace.currentPage);
    if (currentIndex !== undefined) {
        const activeKey = workspace.activeConnectionKey();

        expect(activeKey).toBeDefined();
        expect(
            activeKey === undefined
                ? undefined
                : workspace.tabPagesFor(activeKey)[currentIndex],
        ).toBeDefined();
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
        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
        expect(workspace.atomSearchText()).toBe("");
    });
});

describe("Workspace.restore", () => {
    it("drops duplicate connections and resolves the remembered connection by key", () => {
        const duplicate = new RemoteConnection("Duplicate A", A.url);
        const workspace = Workspace.restore([A, duplicate, B], 2, []);

        expect(workspace.connections).toEqual([A, B]);
        expect(workspace.lastUsedConnectionIndex).toBe(1);
        expect(workspace.lastUsedConnection()).toBe(B);
    });

    it("resolves a remembered duplicate to the surviving connection", () => {
        const duplicate = new RemoteConnection("Duplicate A", A.url);
        const workspace = Workspace.restore([A, duplicate, B], 1, []);

        expect(workspace.connections).toEqual([A, B]);
        expect(workspace.lastUsedConnectionIndex).toBe(0);
    });

    it.each([-1, 1.5, 2, 99, Number.NaN])(
        "forgets an invalid remembered index %d",
        index => {
            const workspace = Workspace.restore([A], index, []);

            expect(workspace.lastUsedConnectionIndex).toBeUndefined();
        },
    );

    it("drops orphaned, empty-key, and unknown-kind tab pages", () => {
        const orphaned = newTab(keyB);
        const emptyKey = {...newTab(keyA), connectionKey: ""};
        const unknownKind = {
            ...newTab(keyA),
            kind: Symbol("unknown"),
        } as unknown as OpenTabPage;
        const workspace = Workspace.restore([A], 0, [
            orphaned,
            emptyKey,
            unknownKind,
            newTab(keyA),
        ]);

        expect(workspace.openTabPages).toEqual([expect.anything()]);
        expect(workspace.openTabPages[0]?.connectionKey).toBe(keyA);
    });

    it("keeps duplicate tab pages because identity is their position", () => {
        const workspace = Workspace.restore([A], 0, [
            newTab(keyA, text("same")),
            newTab(keyA, text("same")),
        ]);

        expect(workspace.openTabPages).toHaveLength(2);
    });

    it("restores disconnected and shows Home", () => {
        const workspace = check(Workspace.restore([A, B], 0, [newTab(keyA)]));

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
                    Workspace.restore([A], 0, []),
                    0,
                    clientA(),
                ).withOpenedEvaluateTabPage(text("opened")),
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
            connect(Workspace.restore([A], 0, []), 0, clientA())
                .withOpenedEvaluateTabPage(text("opened"))
                .withHomePage(),
        );

        expect(workspace.currentPage).toEqual(fixed(PageType.Home));
        expect(workspace.activeTabPageByConnection[keyA]).toBeUndefined();
    });
});

describe("things atom search", () => {
    const base = () =>
        show(
            connect(Workspace.restore([A], 0, []), 0, clientA()),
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
                connect(Workspace.restore([A], 0, []), 0, clientA()),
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
        expect(Workspace.restore([A], 0, []).withAtomSearchText("42")).toBe(
            ConnectionRequired,
        );
    });
});

describe("connect and disconnect", () => {
    it("rejects invalid connection indices", () => {
        const workspace = Workspace.restore([A], 0, []);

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
            connect(Workspace.restore([A], 0, []), 0, client),
        );

        expect(workspace.isConnected()).toBe(true);
        expect(workspace.connectionClient).toBe(client);
        expect(workspace.lastUsedConnectionIndex).toBe(0);
    });

    it("shows the remembered tab page when connecting", () => {
        const workspace = check(
            connect(
                connect(
                    Workspace.restore([A], 0, []),
                    0,
                    clientA(),
                ).withOpenedEvaluateTabPage(text("opened")),
                0,
                clientA(),
            ),
        );

        expect(workspace.currentPage).toEqual(tab(0));
    });

    it("keeps the current fixed page when there is no remembered tab page", () => {
        const workspace = check(
            connect(
                show(
                    connect(Workspace.restore([A], 0, []), 0, clientA()),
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
                Workspace.restore([A], 0, []),
                0,
                clientA(),
            ).withOpenedEvaluateTabPage(text("opened")),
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
            Workspace.restore([A], 0, []),
            0,
            clientA(),
        ).withOpenedEvaluateTabPage(text("opened"));

        expect(connectedState.withoutActiveConnection()).toBe(InvalidWorkspace);
    });

    it("is idempotent while disconnected", () => {
        const workspace = Workspace.empty();

        expect(workspace.withoutActiveConnection()).toBe(workspace);
    });

    it("rejects disconnect while a connection-requiring page is current", () => {
        const connected = show(
            connect(Workspace.restore([A], 0, []), 0, clientA()),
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
    const base = () => connect(Workspace.restore([A], 0, []), 0, clientA());

    it("does nothing while disconnected", () => {
        const workspace = Workspace.empty();

        expect(workspace.withOpenedEvaluateTabPage(text("opened"))).toBe(
            workspace,
        );
    });

    it("appends, shows the tab, and stores the expression in its runtime", () => {
        const object = text("opened");
        const workspace = check(base().withOpenedEvaluateTabPage(object));

        expect(expressionsOf(workspace)).toEqual(["opened"]);
        expect(workspace.currentPage).toEqual(tab(0));
        expect(workspace.openTabPages[0]?.runtime.currentObject()).toEqual(
            object,
        );
        expect(workspace.activeTabPageByConnection[keyA]).toBe(0);

        const second = check(workspace.withOpenedEvaluateTabPage(text("next")));

        expect(expressionsOf(second)).toEqual(["opened", "next"]);
        expect(second.currentPage).toEqual(tab(1));
    });

    it("rejects unknown indices", () => {
        const workspace = check(
            connect(
                Workspace.restore([A, B], 0, [newTab(keyA), newTab(keyB)]),
                0,
                clientA(),
            ),
        );

        expect(workspace.withCurrentPage(tab(99))).toBe(TabPageDoesNotExist);
        expect(workspace.withCurrentPage(tab(-1))).toBe(TabPageDoesNotExist);
    });

    it("rejects a tab page while disconnected", () => {
        const workspace = Workspace.restore([A], 0, [newTab(keyA)]);

        expect(workspace.withCurrentPage(tab(0))).toBe(ConnectionRequired);
    });

    it("closing a non-current tab leaves the current page alone", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], 0, [
                        newTab(keyA, text("one")),
                        newTab(keyA, text("two")),
                        newTab(keyA, text("three")),
                    ]),
                    0,
                    clientA(),
                ),
                2,
            ),
        );
        const closed = check(workspace.withClosedTabPage(0));

        expect(closed.currentPage).toEqual(tab(1));
        expect(closed.activeTabPageByConnection[keyA]).toBe(1);
        expect(expressionsOf(closed)).toEqual(["two", "three"]);
    });

    it("closing the current tab selects its right neighbour", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], 0, [
                        newTab(keyA, text("one")),
                        newTab(keyA, text("two")),
                        newTab(keyA, text("three")),
                    ]),
                    0,
                    clientA(),
                ),
                1,
            ),
        );
        const closed = check(workspace.withClosedTabPage(1));

        expect(closed.currentPage).toEqual(tab(1));
        expect(closed.activeTabPageByConnection[keyA]).toBe(1);
        expect(expressionsOf(closed)).toEqual(["one", "three"]);
    });

    it("closing the current last tab selects its left neighbour", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], 0, [
                        newTab(keyA, text("one")),
                        newTab(keyA, text("two")),
                        newTab(keyA, text("three")),
                    ]),
                    0,
                    clientA(),
                ),
                2,
            ),
        );
        const closed = check(workspace.withClosedTabPage(2));

        expect(closed.currentPage).toEqual(tab(1));
        expect(expressionsOf(closed)).toEqual(["one", "two"]);
    });

    it("closing the only tab of the active connection shows Home", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A], 0, [newTab(keyA)]),
                    0,
                    clientA(),
                ),
                0,
            ),
        );
        const closed = check(workspace.withClosedTabPage(0));

        expect(closed.openTabPages).toEqual([]);
        expect(closed.currentPage).toEqual(fixed(PageType.Home));
    });

    it("closing the last tab while another page is current shows Home", () => {
        const workspace = check(
            show(
                connect(
                    Workspace.restore([A], 0, [
                        newTab(keyA, text("one")),
                        newTab(keyA, text("two")),
                    ]),
                    0,
                    clientA(),
                ),
                PageType.Things,
            ),
        );

        const afterFirst = check(workspace.withClosedTabPage(0));
        expect(afterFirst.currentPage).toEqual(fixed(PageType.Things));
        expect(expressionsOf(afterFirst)).toEqual(["two"]);

        const afterSecond = check(afterFirst.withClosedTabPage(0));
        expect(afterSecond.currentPage).toEqual(fixed(PageType.Home));
    });

    it("closes the other tabs of the active connection only", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], 0, [
                        newTab(keyA, text("a1")),
                        newTab(keyA, text("a2")),
                        newTab(keyB, text("b1")),
                        newTab(keyB, text("b2")),
                    ]),
                    0,
                    clientA(),
                ),
                1,
            ),
        );
        const closed = check(workspace.withClosedOtherTabPages(1));

        expect(expressionsOf(closed)).toEqual(["a2", "b1", "b2"]);
        expect(closed.activeTabPageByConnection).toEqual({[keyA]: 0});
        expect(closed.currentPage).toEqual(tab(0));
    });

    it("closes exactly one connection's tabs", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], 0, [
                        newTab(keyA, text("a")),
                        newTab(keyB, text("b")),
                    ]),
                    0,
                    clientA(),
                ),
                0,
            ),
        );

        const closedActive = check(workspace.withClosedTabPages(keyA));
        expect(expressionsOf(closedActive)).toEqual(["b"]);
        expect(closedActive.currentPage).toEqual(fixed(PageType.Home));

        const closedInactive = check(workspace.withClosedTabPages(keyB));
        expect(expressionsOf(closedInactive)).toEqual(["a"]);
        expect(closedInactive.currentPage).toEqual(tab(0));
    });

    it("is a no-op when the connection has no tabs", () => {
        const workspace = check(
            connect(Workspace.restore([A, B], 0, []), 0, clientA()),
        );

        expect(workspace.withClosedTabPages(keyB)).toBe(workspace);
    });

    it("reorders within the active connection without disturbing another", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], 0, [
                        newTab(keyA, text("a1")),
                        newTab(keyB, text("b1")),
                        newTab(keyA, text("a2")),
                        newTab(keyA, text("a3")),
                        newTab(keyB, text("b2")),
                    ]),
                    0,
                    clientA(),
                ),
                0,
            ),
        );
        const reordered = check(workspace.withReorderedTabPage(0, 2));

        expect(expressionsOf(reordered)).toEqual([
            "a2",
            "b1",
            "a3",
            "a1",
            "b2",
        ]);
        expect(reordered.connections).toEqual(workspace.connections);
        expect(reordered.currentPage).toEqual(tab(2));
        expect(reordered.activeTabPageByConnection[keyA]).toBe(2);
    });

    it("ignores invalid indices and no-op moves", () => {
        const workspace = check(
            connect(
                Workspace.restore([A], 0, [newTab(keyA), newTab(keyA)]),
                0,
                clientA(),
            ),
        );

        expect(workspace.withReorderedTabPage(99, 0)).toBe(workspace);
        expect(workspace.withReorderedTabPage(0, -1)).toBe(workspace);
        expect(workspace.withReorderedTabPage(0, 2)).toBe(workspace);
        expect(workspace.withReorderedTabPage(0, 0)).toBe(workspace);
        expect(workspace.withReorderedTabPage(0, 0.5)).toBe(workspace);
        expect(workspace.withReorderedTabPage(0.5, 0)).toBe(workspace);
    });
});

describe("connections", () => {
    it("prepends a new connection and shifts the remembered index", () => {
        const client = clientB();
        const workspace = check(
            connect(Workspace.restore([B], 0, []), 0, client),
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
        const workspace = Workspace.restore([A], 0, []);
        const duplicate = new RemoteConnection("A again", A.url);

        expect(workspace.withAddedConnection(duplicate)).toBe(
            ConnectionAlreadyExists,
        );
    });

    it("renames a connection while preserving its identity and state", () => {
        const client = clientA();
        const workspace = check(
            showTab(
                connect(Workspace.restore([A], 0, [newTab(keyA)]), 0, client),
                0,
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
            connect(Workspace.restore([A], 0, []), 0, clientA()),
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
                    Workspace.restore([A, B], 0, [newTab(keyA)]),
                    0,
                    clientA(),
                ),
                0,
            ),
        );

        expect(workspace.withRemovedConnection(0)).toBe(InvalidWorkspace);
    });

    it("removing an active connection after showing Home disconnects", () => {
        const workspace = show(
            showTab(
                connect(
                    Workspace.restore([A, B], 0, [newTab(keyA)]),
                    0,
                    clientA(),
                ),
                0,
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
                    Workspace.restore([A, B], 1, [newTab(keyA), newTab(keyB)]),
                    1,
                    client,
                ),
                0,
            ),
        );
        const removedWorkspace = check(removed(workspace, 0));

        expect(removedWorkspace.connections).toEqual([B]);
        expect(removedWorkspace.lastUsedConnectionIndex).toBe(0);
        expect(removedWorkspace.connectionClient).toBe(client);
        expect(
            removedWorkspace.openTabPages.map(page => page.connectionKey),
        ).toEqual([keyB]);
        expect(removedWorkspace.currentPage).toEqual(tab(0));
    });

    it("removing the last used connection while disconnected clears the index", () => {
        const workspace = check(Workspace.restore([A, B], 1, []));
        const removedWorkspace = check(removed(workspace, 1));

        expect(removedWorkspace.lastUsedConnectionIndex).toBeUndefined();
    });

    it("removing an inactive connection leaves the current page alone", () => {
        const workspace = check(
            showTab(
                connect(
                    Workspace.restore([A, B], 0, [newTab(keyA)]),
                    0,
                    clientA(),
                ),
                0,
            ),
        );
        const removedWorkspace = check(removed(workspace, 1));

        expect(removedWorkspace.connections).toEqual([A]);
        expect(removedWorkspace.lastUsedConnectionIndex).toBe(0);
        expect(removedWorkspace.currentPage).toEqual(tab(0));
    });

    it("rejects invalid connection indices", () => {
        const workspace = Workspace.restore([A], 0, []);

        expect(workspace.withRemovedConnection(1)).toBe(ConnectionDoesNotExist);
        expect(workspace.withRemovedConnection(-1)).toBe(
            ConnectionDoesNotExist,
        );
    });
});
