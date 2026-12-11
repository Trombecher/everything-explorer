import {describe, expect, it} from "vitest";

import {ConnectionClient} from "@/connect";
import {Language} from "@/i18n";
import {ObjectType, objectsEqual} from "@/model";
import {Clipboard, type ClipboardSlot} from "@/state/app/clipboardState";
import {LocalConnection, RemoteConnection} from "@/state/app/connection";
import {Preferences} from "@/state/app/preferencesState";
import {createEvaluateTabPage} from "@/state/app/tabPage";
import {
    PageType,
    Workspace,
    type OpenTabPage,
} from "@/state/app/workspaceState";
import {System} from "@/state/common";
import {Theme} from "@/state/theme";

import {deserializeAppState, serializeAppState} from "./index";

const text = (value: string) => ({type: ObjectType.Text, text: value}) as const;

const tabPage = (
    connectionId: string,
    object: ReturnType<typeof text>,
    id: string,
): OpenTabPage => createEvaluateTabPage(connectionId, object, id);

const clipboardWith = (slots: readonly ClipboardSlot[]): Clipboard => {
    const clipboard = Clipboard.create(slots);
    if (typeof clipboard === "symbol") {
        throw new Error("test clipboard input is invalid");
    }

    return clipboard;
};

const expressionsOf = (workspace: Workspace): readonly string[] =>
    workspace.openTabPages.map(page => {
        const object = page.runtime.currentObject();
        if (object.type !== ObjectType.Text) {
            throw new Error("test expression is not text");
        }

        return object.text;
    });

const expectEmptyWorkspace = (workspace: Workspace) => {
    expect(workspace.connections).toEqual([]);
    expect(workspace.lastUsedConnectionId).toBeUndefined();
    expect(workspace.isConnected()).toBe(false);
    expect(workspace.openTabPages).toEqual([]);
    expect(workspace.currentPage).toEqual({type: PageType.Home});
};

/**
 * A test transition that is known to succeed; the symbol result would mean the
 * test input is wrong.
 */
const asWorkspace = (value: Workspace | symbol): Workspace => {
    if (value instanceof Workspace) return value;

    throw new Error("test workspace transition failed");
};

describe("deserializeAppState version handling", () => {
    it.each([
        undefined,
        null,
        42,
        "nope",
        {},
        {version: undefined},
        {version: null},
        {version: 3},
        {version: "4"},
        {version: "unknown"},
    ])("returns an empty workspace for %j", stored => {
        expectEmptyWorkspace(deserializeAppState(stored).workspace);
    });
});

describe("v1 deserialization", () => {
    it("restores connections, preferences, and clipboard with generated ids", () => {
        const state = deserializeAppState({
            version: "1",
            connections: [
                {
                    type: "local",
                    filePath: "C:/knowledge.everything",
                    name: "Local",
                },
                {type: "remote", url: "http://localhost:3000", name: "Remote"},
            ],
            lastUsedConnectionIndex: 1,
            languageSetting: "de",
            themeSetting: "dark",
            clipboard: [
                {name: "  First  ", object: {type: "text", text: "a"}},
                {name: "Second", object: {type: "atom", value: "12"}},
            ],
        });

        const connections = state.workspace.connections;
        expect(connections).toHaveLength(2);
        expect(connections[0]?.id.length).toBeGreaterThan(0);
        expect(connections[0]?.name).toBe("Local");
        expect(connections[1]?.id.length).toBeGreaterThan(0);
        expect(connections[1]?.name).toBe("Remote");
        expect(connections[0]?.id).not.toBe(connections[1]?.id);
        expect(state.workspace.lastUsedConnectionId).toBe(connections[1]?.id);
        expect(state.preferences).toEqual(
            new Preferences(Language.German, Theme.Dark),
        );
        expect(state.clipboard?.slots).toEqual([
            {name: "First", object: text("a")},
            {name: "Second", object: {type: ObjectType.Atom, value: 12n}},
        ]);
    });

    it("drops invalid clipboard slots individually and trims names", () => {
        const state = deserializeAppState({
            version: "1",
            clipboard: [
                {name: "Good", object: {type: "text", text: "a"}},
                {name: "   ", object: {type: "text", text: "b"}},
                {name: "", object: {type: "text", text: "c"}},
                {name: "Bad object", object: {type: "byte", value: 999}},
                {name: "Also good", object: {type: "integer", value: "1"}},
                "not a slot",
            ],
        });

        expect(state.clipboard?.slots).toEqual([
            {name: "Good", object: text("a")},
            {name: "Also good", object: {type: ObjectType.Integer, value: 1n}},
        ]);
    });

    it("forgets an out-of-range remembered connection index", () => {
        const state = deserializeAppState({
            version: "1",
            connections: [{type: "remote", url: "http://a", name: "A"}],
            lastUsedConnectionIndex: 5,
        });

        expect(state.workspace.lastUsedConnectionId).toBeUndefined();
    });

    it("defaults preferences and clipboard when omitted", () => {
        const state = deserializeAppState({version: "1"});

        expect(state.preferences?.languageSetting).toBe(
            state.preferences?.themeSetting,
        );
        expect(state.clipboard?.slots).toEqual([]);
        expectEmptyWorkspace(state.workspace);
    });
});

describe("v2 deserialization", () => {
    const local = new LocalConnection(
        "connection-local",
        "Local",
        "C:/knowledge.everything",
    );
    const localKey = `local:${local.filePath}`;

    it("migrates legacy connection keys and ignores legacy ids", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            lastUsedConnectionIndex: 0,
            documents: {
                open: [
                    {
                        id: 1,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "a"},
                        },
                    },
                    {
                        id: 2,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "b"},
                        },
                    },
                ],
                nextId: 3,
            },
        });

        const connectionId = state.workspace.connections[0]?.id;
        expect(connectionId).toBeDefined();
        expect(state.workspace.lastUsedConnectionId).toBe(connectionId);
        expect(expressionsOf(state.workspace)).toEqual(["a", "b"]);
        expect(
            state.workspace.openTabPages.map(page => page.connectionId),
        ).toEqual([connectionId, connectionId]);
        expect(state.workspace.openTabPages.map(page => page.id)).not.toEqual([
            "1",
            "2",
        ]);
    });

    it("keeps base fields when documents is malformed", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            lastUsedConnectionIndex: 0,
            documents: "not a record",
        });

        expect(state.workspace.connections).toHaveLength(1);
        expect(state.workspace.lastUsedConnectionId).toBe(
            state.workspace.connections[0]?.id,
        );
        expect(state.workspace.openTabPages).toEqual([]);
    });

    it("drops invalid entries individually", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            documents: {
                open: [
                    {id: 1, connection: localKey},
                    {
                        connection: localKey,
                        document: {
                            kind: "unknown",
                            object: {type: "text", text: "x"},
                        },
                    },
                    {
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "byte", value: 999},
                        },
                    },
                    {
                        connection: "",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "empty"},
                        },
                    },
                    {
                        connection: "remote:http://missing",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "missing"},
                        },
                    },
                    {
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "ok"},
                        },
                    },
                ],
            },
        });

        expect(expressionsOf(state.workspace)).toEqual(["ok"]);
        expect(
            state.workspace.openTabPages.map(page => page.connectionId),
        ).toEqual([state.workspace.connections[0]?.id]);
    });
});

describe("v3 deserialization", () => {
    it("restores connection and tab page ids", () => {
        const state = deserializeAppState({
            version: "3",
            connections: [
                {
                    type: "remote",
                    id: "connection-a",
                    url: "http://a",
                    name: "A",
                },
            ],
            lastUsedConnectionId: "connection-a",
            documents: {
                open: [
                    {
                        id: "tab-a",
                        connection: "connection-a",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "a"},
                        },
                    },
                ],
            },
        });

        expect(state.workspace.connections).toEqual([
            new RemoteConnection("connection-a", "A", "http://a"),
        ]);
        expect(state.workspace.lastUsedConnectionId).toBe("connection-a");
        expect(state.workspace.openTabPages[0]?.id).toBe("tab-a");
        expect(state.workspace.openTabPages[0]?.connectionId).toBe(
            "connection-a",
        );
        expect(expressionsOf(state.workspace)).toEqual(["a"]);
    });

    it("drops invalid ids and tab pages of removed connections", () => {
        const state = deserializeAppState({
            version: "3",
            connections: [
                {type: "remote", id: "", url: "http://empty", name: "Empty"},
                {
                    type: "remote",
                    id: "connection-a",
                    url: "http://a",
                    name: "A",
                },
                {
                    type: "remote",
                    id: "connection-a",
                    url: "http://duplicate",
                    name: "Duplicate",
                },
            ],
            lastUsedConnectionId: "missing",
            documents: {
                open: [
                    {
                        id: "tab-missing-connection",
                        connection: "connection-missing",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "missing"},
                        },
                    },
                    {
                        id: "",
                        connection: "connection-a",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "empty tab id"},
                        },
                    },
                    {
                        id: "tab-a",
                        connection: "connection-a",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "ok"},
                        },
                    },
                ],
            },
        });

        expect(
            state.workspace.connections.map(connection => connection.id),
        ).toEqual(["connection-a"]);
        expect(state.workspace.lastUsedConnectionId).toBeUndefined();
        expect(expressionsOf(state.workspace)).toEqual(["ok"]);
    });

    it("restores only known optional view ids", () => {
        const state = deserializeAppState({
            version: "3",
            enabledOptionalViews: [
                "calendar",
                "unknown-view",
                "things",
                "calendar",
            ],
        });

        expect(state.preferences?.enabledOptionalViews).toEqual(
            new Set([PageType.Calendar]),
        );
        expect(
            state.preferences?.isOptionalViewEnabled(PageType.Calendar),
        ).toBe(true);
        expect(state.preferences?.isOptionalViewEnabled(PageType.Things)).toBe(
            true,
        );
    });
});

describe("serialization", () => {
    const local = new LocalConnection(
        "connection-local",
        "Local",
        "C:/knowledge.everything",
    );
    const remote = new RemoteConnection(
        "connection-remote",
        "Remote",
        "http://localhost:3000",
    );

    const workspace = Workspace.restore([local, remote], remote.id, [
        tabPage(local.id, text("local tab"), "tab-local"),
        tabPage(remote.id, text("remote tab"), "tab-remote"),
    ]);

    const slots: readonly ClipboardSlot[] = [
        {name: "One", object: text("slot")},
    ];

    it("emits the current version and stored ids", () => {
        const stored = serializeAppState({
            workspace,
            preferences: new Preferences(Language.English, Theme.Light),
            clipboard: clipboardWith(slots),
        });

        expect(stored).toEqual({
            version: "3",
            languageSetting: "en-US",
            themeSetting: "light",
            connections: [
                {
                    type: "local",
                    id: local.id,
                    filePath: local.filePath,
                    name: local.name,
                },
                {
                    type: "remote",
                    id: remote.id,
                    url: remote.url,
                    name: remote.name,
                },
            ],
            lastUsedConnectionId: remote.id,
            clipboard: [{name: "One", object: {type: "text", text: "slot"}}],
            enabledOptionalViews: [],
            documents: {
                open: [
                    {
                        id: "tab-local",
                        connection: local.id,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "local tab"},
                        },
                    },
                    {
                        id: "tab-remote",
                        connection: remote.id,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "remote tab"},
                        },
                    },
                ],
            },
        });
    });

    it("omits system preferences", () => {
        const stored = serializeAppState({
            workspace,
            preferences: new Preferences(System, System),
            clipboard: Clipboard.empty(),
        });

        expect("languageSetting" in stored).toBe(false);
        expect("themeSetting" in stored).toBe(false);
    });

    it("ignores the runtime activity and client", () => {
        const preferences = new Preferences(Language.English, Theme.Light);
        const clipboard = clipboardWith([{name: "One", object: text("slot")}]);

        const serialize = (candidate: Workspace) =>
            serializeAppState({workspace: candidate, preferences, clipboard});

        // `Connecting` only records a non-active target and no activity is
        // serialized, so the stored value equals the idle workspace.
        const connecting = asWorkspace(workspace.withConnecting(local.id, 1));
        expect(serialize(connecting)).toEqual(serialize(workspace));

        // `Stopping` needs the active connection and its client; neither the
        // activity nor the client identity is stored.
        const connected = asWorkspace(
            workspace.withActiveConnection(
                remote.id,
                new ConnectionClient(remote.url),
            ),
        );
        const stopping = asWorkspace(connected.withStopping(remote.id, 2));
        expect(serialize(stopping)).toEqual(serialize(connected));

        // `Reconnecting` needs a disconnected workspace whose page is valid
        // without a connection.
        const reconnecting = asWorkspace(workspace.withReconnecting(3));
        expect(serialize(reconnecting)).toEqual(serialize(workspace));
    });

    it("round-trips ids, connections, expressions, and clipboard", () => {
        const preferences = new Preferences(Language.German, Theme.Dark);
        const clipboard = Clipboard.restore([
            {name: "One", object: text("slot")},
            {
                name: "Two",
                object: {
                    type: ObjectType.Composite,
                    properties: [text("nested")],
                },
            },
        ]);

        const stored = serializeAppState({workspace, preferences, clipboard});
        const restored = deserializeAppState(stored);

        expect(restored.workspace.connections).toEqual([local, remote]);
        expect(restored.workspace.lastUsedConnectionId).toBe(remote.id);
        expect(restored.preferences).toEqual(preferences);
        expect(restored.clipboard?.slots.map(slot => slot.name)).toEqual([
            "One",
            "Two",
        ]);
        expect(
            objectsEqual(
                restored.clipboard?.slots[1]?.object ?? text(""),
                clipboard.slots[1]?.object ?? text(""),
            ),
        ).toBe(true);

        expect(expressionsOf(restored.workspace)).toEqual([
            "local tab",
            "remote tab",
        ]);
        expect(restored.workspace.openTabPages.map(page => page.id)).toEqual([
            "tab-local",
            "tab-remote",
        ]);
        expect(
            restored.workspace.openTabPages.map(page => page.connectionId),
        ).toEqual([local.id, remote.id]);
    });
});
