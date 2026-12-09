import {describe, expect, it} from "vitest";

import {Language} from "@/i18n";
import {ObjectType, objectsEqual} from "@/model";
import {Clipboard, type ClipboardSlot} from "@/state/app/clipboardState";
import {
    LocalConnection,
    RemoteConnection,
    connectionKey,
} from "@/state/app/connection";
import {Preferences} from "@/state/app/preferencesState";
import {
    EmptyConnectionKey,
    InvalidTabPageId,
    PageKind,
    TabPage,
    Workspace,
    type TabPagePayload,
} from "@/state/app/workspaceState";
import {FixedPage, System, TabPageKind} from "@/state/common";
import {Theme} from "@/state/theme";

import {deserializeAppState, serializeAppState} from "./index";

const text = (value: string) => ({type: ObjectType.Text, text: value}) as const;

const evaluatePayload = (object: ReturnType<typeof text>): TabPagePayload => ({
    kind: TabPageKind.Evaluate,
    object,
});

const tabPage = (
    id: number,
    key: string,
    object: ReturnType<typeof text>,
): TabPage => {
    const page = TabPage.create(id, key, evaluatePayload(object));
    if (page === InvalidTabPageId || page === EmptyConnectionKey) {
        throw new Error("test tab page input is invalid");
    }

    return page;
};

const clipboardWith = (slots: readonly ClipboardSlot[]): Clipboard => {
    const clipboard = Clipboard.create(slots);
    if (typeof clipboard === "symbol") {
        throw new Error("test clipboard input is invalid");
    }

    return clipboard;
};

const expectEmptyWorkspace = (workspace: Workspace) => {
    expect(workspace.connections).toEqual([]);
    expect(workspace.lastUsedConnectionIndex).toBeUndefined();
    expect(workspace.isConnected()).toBe(false);
    expect(workspace.openTabPages).toEqual([]);
    expect(workspace.nextTabPageId).toBe(1);
    expect(workspace.currentPage).toEqual({
        kind: PageKind.Fixed,
        page: FixedPage.Home,
    });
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
        {version: 2},
        {version: "3"},
        {version: "unknown"},
    ])("returns an empty workspace for %j", stored => {
        expectEmptyWorkspace(deserializeAppState(stored).workspace);
    });
});

describe("v1 deserialization", () => {
    it("restores connections, preferences, and clipboard", () => {
        const local = new LocalConnection("Local", "C:/knowledge.everything");
        const remote = new RemoteConnection("Remote", "http://localhost:3000");

        const state = deserializeAppState({
            version: "1",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
                {type: "remote", url: remote.url, name: remote.name},
            ],
            lastUsedConnectionIndex: 1,
            languageSetting: "de",
            themeSetting: "dark",
            clipboard: [
                {name: "  First  ", object: {type: "text", text: "a"}},
                {name: "Second", object: {type: "atom", value: "12"}},
            ],
        });

        expect(state.workspace.connections).toEqual([local, remote]);
        expect(state.workspace.lastUsedConnectionIndex).toBe(1);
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

        expect(state.workspace.lastUsedConnectionIndex).toBeUndefined();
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
    const local = new LocalConnection("Local", "C:/knowledge.everything");
    const localKey = connectionKey(local);

    it("restores valid tab pages", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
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

        expect(state.workspace.openTabPages.map(page => page.id)).toEqual([
            1, 2,
        ]);
        expect(state.workspace.nextTabPageId).toBe(3);
        expect(
            state.workspace.openTabPages.map(page => page.connectionKey),
        ).toEqual([localKey, localKey]);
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

        expect(state.workspace.connections).toEqual([local]);
        expect(state.workspace.lastUsedConnectionIndex).toBe(0);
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
                        id: "2",
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "x"},
                        },
                    },
                    {
                        id: 3,
                        connection: localKey,
                        document: {
                            kind: "unknown",
                            object: {type: "text", text: "x"},
                        },
                    },
                    {
                        id: 4,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "byte", value: 999},
                        },
                    },
                    {
                        id: 5,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "ok"},
                        },
                    },
                ],
                nextId: 6,
            },
        });

        expect(state.workspace.openTabPages.map(page => page.id)).toEqual([5]);
        expect(state.workspace.nextTabPageId).toBe(6);
    });

    it("drops duplicate ids", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            documents: {
                open: [
                    {
                        id: 1,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "first"},
                        },
                    },
                    {
                        id: 1,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "second"},
                        },
                    },
                ],
                nextId: 2,
            },
        });

        expect(state.workspace.openTabPages).toHaveLength(1);
        expect(state.workspace.openTabPages[0]?.payload.kind).toBe(
            TabPageKind.Evaluate,
        );
    });

    it("drops tab pages of removed connections and empty connection keys", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            documents: {
                open: [
                    {
                        id: 1,
                        connection: "remote:http://missing",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "missing"},
                        },
                    },
                    {
                        id: 2,
                        connection: "",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "empty"},
                        },
                    },
                    {
                        id: 3,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "ok"},
                        },
                    },
                ],
                nextId: 4,
            },
        });

        expect(state.workspace.openTabPages.map(page => page.id)).toEqual([3]);
    });

    it("repairs nextTabPageId from a dropped but valid id", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            documents: {
                open: [
                    {
                        id: 3,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "kept"},
                        },
                    },
                    {
                        id: 10,
                        connection: "remote:http://removed",
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "dropped"},
                        },
                    },
                ],
                nextId: 1,
            },
        });

        expect(state.workspace.openTabPages.map(page => page.id)).toEqual([3]);
        expect(state.workspace.nextTabPageId).toBe(11);
    });

    it.each([
        ["missing", undefined],
        ["null", null],
        ["string", "5"],
        ["fractional", 2.5],
        ["negative", -1],
        ["unsafe", Number.MAX_SAFE_INTEGER + 1],
    ])("falls back for an invalid %s nextId", (_label, nextId) => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            documents: {
                open: [
                    {
                        id: 7,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "x"},
                        },
                    },
                ],
                nextId,
            },
        });

        expect(state.workspace.nextTabPageId).toBe(8);
    });

    it("keeps a valid nextId above the highest id", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            documents: {
                open: [
                    {
                        id: 2,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "x"},
                        },
                    },
                ],
                nextId: 42,
            },
        });

        expect(state.workspace.nextTabPageId).toBe(42);
    });
});

describe("serialization", () => {
    const local = new LocalConnection("Local", "C:/knowledge.everything");
    const remote = new RemoteConnection("Remote", "http://localhost:3000");
    const localKey = connectionKey(local);
    const remoteKey = connectionKey(remote);

    const workspace = Workspace.restore(
        [local, remote],
        1,
        [
            tabPage(3, localKey, text("local tab")),
            tabPage(9, remoteKey, text("remote tab")),
        ],
        12,
    );

    const slots: readonly ClipboardSlot[] = [
        {name: "One", object: text("slot")},
    ];

    it("emits the current version and stored shapes", () => {
        const stored = serializeAppState({
            workspace,
            preferences: new Preferences(Language.English, Theme.Light),
            clipboard: clipboardWith(slots),
        });

        expect(stored).toEqual({
            version: "2",
            languageSetting: "en-US",
            themeSetting: "light",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
                {type: "remote", url: remote.url, name: remote.name},
            ],
            lastUsedConnectionIndex: 1,
            clipboard: [{name: "One", object: {type: "text", text: "slot"}}],
            documents: {
                open: [
                    {
                        id: 3,
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "local tab"},
                        },
                    },
                    {
                        id: 9,
                        connection: remoteKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "remote tab"},
                        },
                    },
                ],
                nextId: 12,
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

    it("round-trips the stored state", () => {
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
        expect(restored.workspace.lastUsedConnectionIndex).toBe(1);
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

        expect(restored.workspace.openTabPages.map(page => page.id)).toEqual([
            3, 9,
        ]);
        expect(
            restored.workspace.openTabPages.map(page => page.connectionKey),
        ).toEqual([localKey, remoteKey]);
        expect(restored.workspace.nextTabPageId).toBe(12);
    });
});
