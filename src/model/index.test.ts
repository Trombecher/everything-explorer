import {describe, expect, it} from "vitest";

import {Atom} from "./atoms";
import {
    compositePropertiesToSetItems,
    construction,
    containsProperty,
    defaultObject,
    itemOfContainsProperty,
    ObjectType,
    objectsEqual,
    setItemsToCompositeProperties,
    type EverythingObject,
} from "./index";

const atom = (value: bigint): EverythingObject => ({
    type: ObjectType.Atom,
    value,
});
const integer = (value: bigint): EverythingObject => ({
    type: ObjectType.Integer,
    value,
});
const text = (value: string): EverythingObject => ({
    type: ObjectType.Text,
    text: value,
});
const composite = (
    ...properties: readonly EverythingObject[]
): EverythingObject => ({type: ObjectType.Composite, properties});

describe("contains properties", () => {
    it("constructs and extracts a contains item", () => {
        const item = text("item");
        const property = containsProperty(item);

        expect(itemOfContainsProperty(property)).toBe(item);
    });

    it("rejects properties that are not contains properties", () => {
        expect(itemOfContainsProperty(text("item"))).toBeUndefined();
        expect(
            itemOfContainsProperty(
                construction(text("constructor"), text("item")),
            ),
        ).toBeUndefined();
        expect(
            itemOfContainsProperty(
                construction(atom(Atom.Name.value), text("item")),
            ),
        ).toBeUndefined();
    });

    it("round-trips items through properties", () => {
        const items = [text("a"), integer(2n), composite(text("nested"))];

        expect(
            compositePropertiesToSetItems(setItemsToCompositeProperties(items)),
        ).toEqual(items);
    });

    it("rejects property lists that are not canonical sets", () => {
        expect(
            compositePropertiesToSetItems([
                containsProperty(text("a")),
                construction(Atom.Name, text("n")),
            ]),
        ).toBeUndefined();
    });

    it("projects an empty property list to no items", () => {
        expect(compositePropertiesToSetItems([])).toEqual([]);
    });
});

describe("defaultObject", () => {
    it("is the empty composite", () => {
        expect(defaultObject).toEqual({
            type: ObjectType.Composite,
            properties: [],
        });
        expect(objectsEqual(defaultObject, composite())).toBe(true);
    });
});
