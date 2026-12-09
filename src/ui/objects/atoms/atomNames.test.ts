import {createRoot, flush} from "solid-js";
import {describe, expect, it} from "vitest";

import {createAtomNames} from "./atomNames";

/**
 * The name cache does not need a client; only the active connection key
 * identifies the knowledge base a name belongs to.
 */
const createNamesFor = (connectionKey: string | undefined) =>
    createAtomNames(() => connectionKey);

describe("atom name cache", () => {
    it("returns a name that was set for the active connection", () => {
        createRoot(() => {
            const atomNames = createNamesFor("remote:http://a");

            atomNames.setName("remote:http://a", 1n, "one");
            flush();

            expect(atomNames.name(1n)).toBe("one");
        });
    });

    it("ignores a name that was set for another connection", () => {
        createRoot(() => {
            const atomNames = createNamesFor("remote:http://a");

            atomNames.setName("remote:http://b", 1n, "one");
            flush();

            expect(atomNames.name(1n)).toBeUndefined();
        });
    });

    it("forgets a name when it is set to undefined", () => {
        createRoot(() => {
            const atomNames = createNamesFor("remote:http://a");

            atomNames.setName("remote:http://a", 1n, "one");
            flush();
            atomNames.setName("remote:http://a", 1n, undefined);
            flush();

            expect(atomNames.name(1n)).toBeUndefined();
        });
    });
});
