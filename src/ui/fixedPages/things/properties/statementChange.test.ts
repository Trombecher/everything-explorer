import {describe, expect, it} from "vitest";

import {
    construction,
    containsProperty,
    ObjectType,
    type EverythingObject,
} from "@/model";
import {Atom} from "@/model/atoms";
import {nodeToObject} from "@/model/nodes/encode";
import {type Node, NodeType} from "@/model/nodes/types";

import {statementChange} from "./statementChange";

const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const integer = (value: bigint): EverythingObject => ({
    type: ObjectType.Integer,
    value,
});
const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});
const set = (...items: readonly EverythingObject[]): EverythingObject => ({
    type: ObjectType.Set,
    items,
});

const rawOne = (): EverythingObject =>
    composite(construction(Atom.SuccessorOf, Atom.Zero));

describe("statementChange", () => {
    it("ignores a raw integer composite replaced by its integer", () => {
        const raw = rawOne();
        const specialized = integer(1n);

        expect(statementChange([raw], [specialized])).toEqual({
            add: [],
            remove: [],
        });
        expect(statementChange([specialized], [raw])).toEqual({
            add: [],
            remove: [],
        });
    });

    it("ignores a typed node replaced by its raw composite encoding", () => {
        const node: Node = {
            type: NodeType.Literal,
            object: text("x"),
            rest: [],
        };
        const raw = nodeToObject(node);

        expect(statementChange([node], [raw])).toEqual({add: [], remove: []});
        expect(statementChange([raw], [node])).toEqual({add: [], remove: []});
    });

    it("reports genuine additions and removals", () => {
        const a = text("a");
        const b = text("b");
        const c = text("c");

        expect(statementChange([a, b], [b, c])).toEqual({
            add: [c],
            remove: [a],
        });
        expect(statementChange([], [a])).toEqual({add: [a], remove: []});
        expect(statementChange([a], [])).toEqual({add: [], remove: [a]});
    });

    it("does not collapse an open set composite into a canonical set", () => {
        const x = text("x");
        const open = composite(
            containsProperty(x),
            construction(Atom.Name, text("n")),
        );
        const canonicalSet = set(x);

        expect(statementChange([open], [canonicalSet])).toEqual({
            add: [canonicalSet],
            remove: [open],
        });
        expect(statementChange([canonicalSet], [open])).toEqual({
            add: [open],
            remove: [canonicalSet],
        });
    });

    it("keeps an open composite change when only property order changes", () => {
        const open = composite(
            containsProperty(text("x")),
            construction(Atom.Name, text("n")),
        );
        const reordered = composite(
            construction(Atom.Name, text("n")),
            containsProperty(text("x")),
        );

        expect(statementChange([open], [reordered])).toEqual({
            add: [],
            remove: [],
        });
    });
});
