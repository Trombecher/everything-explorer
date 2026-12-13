import {Atom} from "./atoms";
import {integerValueOf} from "./integers";
import {
    compositePropertiesToSetItems,
    type EverythingComposite,
    type EverythingObject,
} from "./objects";
import {ObjectType} from "./objectTypes";

export {integerObject, integerValueOf} from "./integers";

/**
 * Recognizes the single character value of a character object or a `code_point`
 * composite.
 *
 * The character must be exactly one Unicode scalar value, so a text object with
 * multiple characters is not a character.
 */
export const characterValueOf = (
    object: EverythingObject,
): string | undefined => {
    if (object.type === ObjectType.Character) {
        return isSingleCharacter(object.value) ? object.value : undefined;
    }

    if (object.type !== ObjectType.Composite) return undefined;

    const codePoint = codePointOfComposite(object);

    return codePoint === undefined
        ? undefined
        : characterValueOfCodePoint(codePoint);
};

/**
 * Converts a Unicode scalar value into a character string. Surrogate code
 * points are not valid Unicode scalar values.
 */
export const characterValueOfCodePoint = (
    codePoint: bigint,
): string | undefined => {
    if (codePoint < 0n || codePoint > 0x10ffffn) return undefined;

    const number = Number(codePoint);

    if (number >= 0xd800 && number <= 0xdfff) return undefined;

    return String.fromCodePoint(number);
};

/**
 * Recognizes the text of a text object or a `list_item`/`list_tail` composite.
 *
 * Raw nested composites are followed iteratively so that a long, non-canonical
 * text chain is recognized in one linear pass instead of by a bottom-up string
 * expansion.
 */
export const textValueOf = (object: EverythingObject): string | undefined => {
    if (object.type === ObjectType.Text) return object.text;
    if (object.type !== ObjectType.Composite) return undefined;

    return textValueOfComposite(object);
};

/**
 * Recognizes the text of a `⟨list_item, list_tail⟩` composite.
 */
export const textValueOfComposite = (
    composite: EverythingComposite,
): string | undefined => {
    const parts = textCompositeParts(composite);
    if (parts === undefined) return undefined;

    const tail = textTailValueOf(parts.tail);
    if (tail === undefined) return undefined;

    return parts.item + tail;
};

/**
 * Recognizes the value of a byte object or a composite with exactly the eight
 * bit slots.
 */
export const byteValueOf = (object: EverythingObject): number | undefined => {
    if (object.type === ObjectType.Byte) return object.value;
    if (object.type !== ObjectType.Composite) return undefined;

    return byteOfComposite(object);
};

/**
 * Projects the items of a canonical set, i.e. of a set object or of a non-empty
 * composite whose properties are all `contains` properties.
 *
 * Returns `undefined` if the object is not a canonical set. In particular, a
 * composite with any non-`contains` property remains open and is not a
 * canonical set, so its extra properties are never hidden. The empty composite
 * is not a canonical set either: while it is semantically the empty set, the
 * composite is the editable representation.
 */
export const canonicalSetItemsOf = (
    object: EverythingObject,
): readonly EverythingObject[] | undefined => {
    if (object.type === ObjectType.Set) return object.items;
    if (object.type !== ObjectType.Composite) return undefined;
    if (object.properties.length === 0) return undefined;

    return compositePropertiesToSetItems(object.properties);
};

/**
 * Parses the two slots of a text composite. The item is returned as a character
 * string.
 */
const textCompositeParts = (
    composite: EverythingComposite,
): {readonly item: string; readonly tail: EverythingObject} | undefined => {
    if (composite.properties.length !== 2) return undefined;

    let item: EverythingObject | undefined;
    let tail: EverythingObject | undefined;

    for (const property of composite.properties) {
        if (property.type !== ObjectType.Construction) return undefined;
        if (property.constructor.type !== ObjectType.Atom) return undefined;

        if (property.constructor.value === Atom.ListItem.value) {
            if (item !== undefined) return undefined;
            item = property.value;
        } else if (property.constructor.value === Atom.ListTail.value) {
            if (tail !== undefined) return undefined;
            tail = property.value;
        } else {
            return undefined;
        }
    }

    if (item === undefined || tail === undefined) return undefined;

    const character = characterValueOf(item);

    if (character === undefined) return undefined;

    return {item: character, tail};
};

/**
 * Returns the text of a list tail. Raw nested composites are followed so that
 * non-canonical text is recognized as well.
 */
const textTailValueOf = (tail: EverythingObject): string | undefined => {
    const items: string[] = [];
    let current = tail;

    while (true) {
        if (current.type === ObjectType.Text) {
            return items.join("") + current.text;
        }

        if (current.type === ObjectType.Set) {
            return current.items.length === 0 ? items.join("") : undefined;
        }

        if (current.type !== ObjectType.Composite) return undefined;
        if (current.properties.length === 0) return items.join("");

        const parts = textCompositeParts(current);
        if (parts === undefined) return undefined;

        items.push(parts.item);
        current = parts.tail;
    }
};

/**
 * Recognizes the code point of a composite with a single `code_point` property.
 */
const codePointOfComposite = (
    composite: EverythingComposite,
): bigint | undefined => {
    if (composite.properties.length !== 1) return undefined;

    const property = composite.properties[0];
    if (property?.type !== ObjectType.Construction) return undefined;
    if (property.constructor.type !== ObjectType.Atom) return undefined;
    if (property.constructor.value !== Atom.CodePoint.value) return undefined;

    return integerValueOf(property.value);
};

/**
 * Recognizes a byte composite with all eight bit slots.
 */
const byteOfComposite = (
    composite: EverythingComposite,
): number | undefined => {
    if (composite.properties.length !== 8) return undefined;

    let value = 0;
    let seenSlots = 0;

    for (const property of composite.properties) {
        if (property.type !== ObjectType.Construction) return undefined;
        if (property.constructor.type !== ObjectType.Atom) return undefined;
        if (property.value.type !== ObjectType.Atom) return undefined;

        const slot = bitSlotIndexByAtomValue().get(property.constructor.value);
        if (slot === undefined) return undefined;

        const bit = bitOfAtomValue(property.value.value);
        if (bit === undefined) return undefined;

        const slotMask = 1 << slot;
        if ((seenSlots & slotMask) !== 0) return undefined;

        seenSlots |= slotMask;
        value |= bit << slot;
    }

    // All eight slots were present exactly once.
    return seenSlots === 0xff ? value : undefined;
};

/**
 * Lazily built so that importing this module does not read atoms at module
 * evaluation time: the generated atom module imports the model barrel, which
 * imports this module, so `Atom` is not initialized yet during the cycle.
 */
let bitSlotIndices: ReadonlyMap<bigint, number> | undefined;

const bitSlotIndexByAtomValue = (): ReadonlyMap<bigint, number> => {
    bitSlotIndices ??= new Map([
        [Atom.BitSlot0.value, 0],
        [Atom.BitSlot1.value, 1],
        [Atom.BitSlot2.value, 2],
        [Atom.BitSlot3.value, 3],
        [Atom.BitSlot4.value, 4],
        [Atom.BitSlot5.value, 5],
        [Atom.BitSlot6.value, 6],
        [Atom.BitSlot7.value, 7],
    ]);

    return bitSlotIndices;
};

const bitOfAtomValue = (atomValue: bigint): number | undefined => {
    if (atomValue === Atom.BitOn.value) return 1;
    if (atomValue === Atom.BitOff.value) return 0;

    return undefined;
};

/**
 * Returns `true` iff the value is exactly one Unicode scalar value.
 */
const isSingleCharacter = (value: string): boolean => {
    const codePoint = value.codePointAt(0);
    if (codePoint === undefined) return false;

    const width = codePoint > 0xffff ? 2 : 1;

    return (
        value.length === width && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
    );
};
