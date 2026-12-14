import {describe, expect, it, vi} from "vitest";

import {ObjectType, type EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";
import {NodeType} from "@/model/nodes";

import {
    calculateLayoutModeOfObject,
    LayoutMode,
    objectStacksItemsInColumnMode,
} from "./layoutMode";
import {defaultLayoutOptions} from "./options";
import {atomRowWidth} from "./rowWidth/scalars";

// Supply an intrinsic width to test mode selection without its icon modules.
vi.mock("./rowWidth", () => ({calculateRowLayoutWidthOfObject: () => 200}));

const set = {
    type: ObjectType.Set,
    items: [Atom.Zero],
} satisfies EverythingObject;
const wrappers = [
    {type: NodeType.Not, operand: set, rest: []},
    {type: NodeType.Literal, object: set, rest: []},
    {type: NodeType.SetCount, inner: set, rest: []},
] satisfies EverythingObject[];

describe("object layout", () => {
    it.each(wrappers)(
        "keeps horizontal chrome when the child needs column mode",
        wrapper => {
            expect(
                calculateLayoutModeOfObject(wrapper, 200, defaultLayoutOptions),
            ).toBe(LayoutMode.Row);
            expect(
                calculateLayoutModeOfObject(wrapper, 199, defaultLayoutOptions),
            ).toBe(LayoutMode.Column);
            expect(objectStacksItemsInColumnMode(wrapper)).toBe(false);
        },
    );

    it("measures an atom as the icon, fixed-width input, and object chrome", () => {
        expect(atomRowWidth(defaultLayoutOptions)).toBe(24 + 128 + 4 + 8 + 2);
    });
});
