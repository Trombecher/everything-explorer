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

const tabPage = (key: string, object: ReturnType<typeof text>): OpenTabPage =>
    createEvaluateTabPage(key, object);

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
    expect(workspace.lastUsedConnectionIndex).toBeUndefined();
    expect(workspace.isConnected()).toBe(false);
    expect(workspace.openTabPages).toEqual([]);
    expect(workspace.currentPage).toEqual({type: PageType.Home});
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

    it("restores valid tab pages from the legacy id-based shape", () => {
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

        expect(expressionsOf(state.workspace)).toEqual(["a", "b"]);
        expect(
            state.workspace.openTabPages.map(page => page.connectionKey),
        ).toEqual([localKey, localKey]);
    });

    it("restores tab pages without legacy ids", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            documents: {
                open: [
                    {
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "a"},
                        },
                    },
                ],
            },
        });

        expect(expressionsOf(state.workspace)).toEqual(["a"]);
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
            state.workspace.openTabPages.map(page => page.connectionKey),
        ).toEqual([localKey]);
    });

    it("drops tab pages of removed connections", () => {
        const state = deserializeAppState({
            version: "2",
            connections: [
                {type: "local", filePath: local.filePath, name: local.name},
            ],
            documents: {
                open: [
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
    });
});

describe("serialization", () => {
    const local = new LocalConnection("Local", "C:/knowledge.everything");
    const remote = new RemoteConnection("Remote", "http://localhost:3000");
    const localKey = connectionKey(local);
    const remoteKey = connectionKey(remote);

    const workspace = Workspace.restore([local, remote], 1, [
        tabPage(localKey, text("local tab")),
        tabPage(remoteKey, text("remote tab")),
    ]);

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
                        connection: localKey,
                        document: {
                            kind: "evaluate",
                            object: {type: "text", text: "local tab"},
                        },
                    },
                    {
                        connection: remoteKey,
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

        expect(expressionsOf(restored.workspace)).toEqual([
            "local tab",
            "remote tab",
        ]);
        expect(
            restored.workspace.openTabPages.map(page => page.connectionKey),
        ).toEqual([localKey, remoteKey]);
    });
});
