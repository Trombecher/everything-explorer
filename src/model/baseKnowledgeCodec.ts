import type {JsonObject} from "@/connect/wire";

/**
 * One node of the shared object dictionary of an encoded base knowledge.
 *
 * The first element is the object type tag. The remaining elements are scalar
 * payloads or indices of child nodes. Children always have a smaller index than
 * their parent, so a dictionary can be expanded in one pass.
 */
export type EncodedBaseKnowledgeNode =
    | readonly [0, number] // atom
    | readonly [1, string] // integer
    | readonly [2, string] // character
    | readonly [3, number] // byte
    | readonly [4, string] // text
    | readonly [5, number, number] // construction
    | readonly [6, readonly number[]] // composite
    | readonly [7, readonly number[]]; // set

/**
 * One subject atom and the dictionary ids of all its properties.
 */
export type EncodedBaseKnowledgeGroup = readonly [
    atom: number,
    objects: readonly number[],
];

/**
 * The dictionary-packed representation of both base knowledge variants.
 */
export type EncodedBaseKnowledge = {
    readonly atoms: readonly string[];
    readonly dict: readonly EncodedBaseKnowledgeNode[];
    readonly base: readonly EncodedBaseKnowledgeGroup[];
    readonly withNames: readonly EncodedBaseKnowledgeGroup[];
};

/**
 * One atom of a base knowledge and all objects it has as properties.
 */
export type BaseKnowledgeAtom = {
    readonly atom: string;
    readonly objects: readonly JsonObject[];
};

const at = <T>(items: readonly T[], index: number): T => {
    const item = items[index];

    if (item === undefined) {
        throw new Error(`invalid base knowledge index ${index}`);
    }

    return item;
};

const decodeNodes = (encoded: EncodedBaseKnowledge): readonly JsonObject[] => {
    const nodes: JsonObject[] = [];

    for (const node of encoded.dict) {
        switch (node[0]) {
            case 0:
                nodes.push({type: "atom", value: at(encoded.atoms, node[1])});
                break;
            case 1:
                nodes.push({type: "integer", value: node[1]});
                break;
            case 2:
                nodes.push({type: "character", value: node[1]});
                break;
            case 3:
                nodes.push({type: "byte", value: node[1]});
                break;
            case 4:
                nodes.push({type: "text", text: node[1]});
                break;
            case 5:
                nodes.push({
                    type: "construction",
                    constructor: at(nodes, node[1]),
                    value: at(nodes, node[2]),
                });
                break;
            case 6:
                nodes.push({
                    type: "composite",
                    properties: node[1].map(id => at(nodes, id)),
                });
                break;
            case 7:
                nodes.push({
                    type: "set",
                    items: node[1].map(id => at(nodes, id)),
                });
                break;
        }
    }

    return nodes;
};

const decodeGroups = (
    encoded: EncodedBaseKnowledge,
    groups: readonly EncodedBaseKnowledgeGroup[],
    nodes: readonly JsonObject[],
): readonly BaseKnowledgeAtom[] =>
    groups.map(([atomIndex, objectIds]) => ({
        atom: at(encoded.atoms, atomIndex),
        objects: objectIds.map(id => at(nodes, id)),
    }));

/**
 * Expands the dictionary-packed data into both base knowledge variants.
 */
export const decodeBaseKnowledge = (
    encoded: EncodedBaseKnowledge,
): {
    readonly base: readonly BaseKnowledgeAtom[];
    readonly withNames: readonly BaseKnowledgeAtom[];
} => {
    const nodes = decodeNodes(encoded);

    return {
        base: decodeGroups(encoded, encoded.base, nodes),
        withNames: decodeGroups(encoded, encoded.withNames, nodes),
    };
};
