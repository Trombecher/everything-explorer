import {describe, expect, it} from "vitest";

import {ConnectionClient} from "@/connect";

import {
    AtomSearch,
    atomSearchTextFor,
    InvalidSearchEntry,
} from "./atomSearchState";
import {RemoteConnection, connectionKey} from "./connection";
import {Workspace} from "./workspaceState";

const remote = new RemoteConnection("Remote", "http://localhost:3000");
const key = connectionKey(remote);

const searchWith = (texts: Readonly<Record<string, string>>): AtomSearch => {
    const search = AtomSearch.create(texts);
    if (search === InvalidSearchEntry) {
        throw new Error("test search input is invalid");
    }

    return search;
};

describe("AtomSearch.create", () => {
    it("rejects empty keys", () => {
        expect(AtomSearch.create({"": "x"})).toBe(InvalidSearchEntry);
    });

    it("rejects non-string texts", () => {
        expect(AtomSearch.create({a: 1} as never)).toBe(InvalidSearchEntry);
    });

    it("drops empty texts", () => {
        expect(searchWith({a: "", b: "x"}).texts).toEqual({b: "x"});
    });

    it("copies the record", () => {
        const texts: Record<string, string> = {a: "x"};
        const search = searchWith(texts);

        texts.a = "changed";

        expect(search.texts).toEqual({a: "x"});
        expect(search.texts).not.toBe(texts);
    });
});

describe("AtomSearch.textFor", () => {
    const search = searchWith({[key]: "find me"});

    it("returns the text for a known key", () => {
        expect(search.textFor(key)).toBe("find me");
    });

    it("returns an empty string for undefined and unknown keys", () => {
        expect(search.textFor(undefined)).toBe("");
        expect(search.textFor("unknown")).toBe("");
    });
});

describe("AtomSearch.withText", () => {
    const search = searchWith({a: "x"});

    it("sets a new text", () => {
        const updated = search.withText("b", "y");

        expect(updated.texts).toEqual({a: "x", b: "y"});
        expect(search.texts).toEqual({a: "x"});
    });

    it("is a no-op for empty keys and unchanged texts", () => {
        expect(search.withText("", "y")).toBe(search);
        expect(search.withText("a", "x")).toBe(search);
    });

    it("removes an entry for an empty text", () => {
        expect(search.withText("a", "").texts).toEqual({});
    });

    it("is a no-op when removing an unknown entry", () => {
        expect(search.withText("missing", "")).toBe(search);
    });
});

describe("AtomSearch.withoutConnection", () => {
    const search = searchWith({a: "x", b: "y"});

    it("removes only the target key", () => {
        expect(search.withoutConnection("a").texts).toEqual({b: "y"});
    });

    it("is a no-op when the key is absent", () => {
        expect(search.withoutConnection("missing")).toBe(search);
    });
});

describe("atomSearchTextFor", () => {
    it("returns the text of the active connection", () => {
        const connected = Workspace.restore(
            [remote],
            0,
            [],
            1,
        ).withActiveConnection(0, new ConnectionClient(remote.url));
        if (!(connected instanceof Workspace)) {
            throw new Error("test connection failed");
        }

        expect(atomSearchTextFor(searchWith({[key]: "query"}), connected)).toBe(
            "query",
        );
        expect(atomSearchTextFor(searchWith({}), connected)).toBe("");
    });

    it("returns an empty string while disconnected", () => {
        expect(
            atomSearchTextFor(searchWith({[key]: "query"}), Workspace.empty()),
        ).toBe("");
    });
});
