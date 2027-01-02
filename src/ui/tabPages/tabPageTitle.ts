import {ObjectType, type EverythingObject} from "@/model";
import {isNode, NodeType} from "@/model/nodes";
import {assertNever} from "@/util";

/**
 * Resolves the display name of an atom; `undefined` when it is not known.
 *
 * The caller supplies this because names belong to a knowledge base and are
 * fetched asynchronously. The title itself stays pure.
 */
export type AtomNameResolver = (value: bigint) => string | undefined;

/**
 * The maximum length of a title, including the ellipsis of a truncated one.
 */
const MAX_TITLE_LENGTH = 32;

/**
 * Expressions deeper than this are summarized as their node name, so reading a
 * title never walks an arbitrarily large tree.
 */
const MAX_DEPTH = 6;

/**
 * The readable name of a node type: `NodeType.SetFold` becomes `SetFold`.
 */
const nodeName = (type: symbol): string | undefined =>
    type.description?.replace(/^NodeType\./, "");

const truncate = (title: string): string =>
    title.length <= MAX_TITLE_LENGTH
        ? title
        : `${title.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`;

const quotedText = (text: string): string => {
    // A title is a single line, so collapse the whitespace of multi-line text.
    const singleLine = text.replace(/\s+/g, " ").trim();

    return `"${singleLine}"`;
};

const summarizeScalar = (
    object: EverythingObject,
    resolveAtomName: AtomNameResolver | undefined,
): string | undefined => {
    // Typed nodes are summarized by their expression form, not as a scalar.
    if (isNode(object)) return undefined;

    switch (object.type) {
        case ObjectType.Integer:
            return String(object.value);
        case ObjectType.Fraction:
            return `${object.numerator}/${object.denominator}`;
        case ObjectType.Text:
            return quotedText(object.text);
        case ObjectType.Character:
            return `'${object.value.replace(/\s+/g, " ")}'`;
        case ObjectType.Byte:
            return `0x${object.value.toString(16).padStart(2, "0")}`;
        case ObjectType.Atom: {
            const name = resolveAtomName?.(object.value);

            return name === undefined || name.trim().length === 0
                ? `#${object.value}`
                : name;
        }
        // Collections and constructions have no compact scalar form.
        case ObjectType.Composite:
        case ObjectType.Set:
        case ObjectType.Construction:
            return undefined;
        default:
            return assertNever(object);
    }
};

const summarize = (
    object: EverythingObject,
    resolveAtomName: AtomNameResolver | undefined,
    depth: number,
): string | undefined => {
    // A deliberately raw node-shaped composite is summarized as a raw object
    // until it is explicitly normalized into a typed node.
    if (!isNode(object)) return summarizeScalar(object, resolveAtomName);

    const node = object;

    if (depth > MAX_DEPTH) return nodeName(node.type);

    const summarizeOperand = (operand: EverythingObject) =>
        summarize(operand, resolveAtomName, depth + 1);

    const binary = (
        first: EverythingObject,
        operator: string,
        second: EverythingObject,
    ): string | undefined => {
        const left = summarizeOperand(first);
        const right = summarizeOperand(second);

        return left === undefined || right === undefined
            ? undefined
            : `${left} ${operator} ${right}`;
    };

    const unary = (
        operand: EverythingObject,
        format: (inner: string) => string,
    ): string | undefined => {
        const inner = summarizeOperand(operand);

        return inner === undefined ? undefined : format(inner);
    };

    const summary = ((): string | undefined => {
        switch (node.type) {
            case NodeType.Literal:
                return summarizeOperand(node.object);
            case NodeType.Plus:
                return binary(node.first, "+", node.second);
            case NodeType.Times:
                return binary(node.first, "*", node.second);
            case NodeType.Gcd: {
                const first = summarizeOperand(node.first);
                const second = summarizeOperand(node.second);

                return first === undefined || second === undefined
                    ? undefined
                    : `gcd(${first}, ${second})`;
            }
            case NodeType.Equal:
                return binary(node.first, "=", node.second);
            case NodeType.Less:
                return binary(node.first, "<", node.second);
            case NodeType.And:
                return binary(node.first, "&", node.second);
            case NodeType.Or:
                return binary(node.first, "|", node.second);
            case NodeType.Xor:
                return binary(node.first, "xor", node.second);
            case NodeType.Not:
                return unary(node.operand, inner => `!${inner}`);
            case NodeType.Negation:
                return unary(node.operand, inner => `-${inner}`);
            case NodeType.Reciprocal:
                return unary(node.operand, inner => `reciprocal(${inner})`);
            case NodeType.SetCount:
                return unary(node.inner, inner => `setCount ${inner}`);
            case NodeType.ListLength:
                return unary(node.inner, inner => `listLength ${inner}`);
            case NodeType.PropertiesOf:
                return unary(node.inner, inner => `propertiesOf ${inner}`);
            // Nodes without a compact prefix form fall back to their node
            // name, for example `SetFold`.
            case NodeType.Function:
            case NodeType.FunctionSelf:
            case NodeType.SetContains:
            case NodeType.SetUnion:
            case NodeType.SetIntersection:
            case NodeType.SetDifference:
            case NodeType.SetFilter:
            case NodeType.SetMap:
            case NodeType.SetFold:
            case NodeType.SetEvery:
            case NodeType.SetAny:
            case NodeType.NewSet:
            case NodeType.NewComposite:
            case NodeType.NewConstruction:
            case NodeType.QueryAtomsWithProperty:
            case NodeType.QueryAtomsWithConstructor:
            case NodeType.CompositeFromSet:
            case NodeType.HasASetItem:
            case NodeType.HasProperty:
            case NodeType.SetUnwrap:
            case NodeType.IsAtom:
            case NodeType.IsConstruction:
            case NodeType.IsComposite:
            case NodeType.IsInteger:
            case NodeType.IsCharacter:
            case NodeType.IsText:
            case NodeType.IsByte:
            case NodeType.IsBytes:
            case NodeType.IsNode:
            case NodeType.IsCanonicalList:
            case NodeType.QueryConstructionValues:
            case NodeType.QueryConstructions:
            case NodeType.ConstructionConstructor:
            case NodeType.ConstructionValue:
            case NodeType.If:
            case NodeType.Call:
            case NodeType.Parameter:
                return undefined;
            default:
                return assertNever(node);
        }
    })();

    // An unknown node or an operand without a readable form still gets a
    // readable name, e.g. `SetFold` or `Plus`.
    return summary ?? nodeName(node.type);
};

/**
 * A short, bounded title for an evaluate tab page, derived from its expression.
 *
 * Returns `undefined` when the object has no readable form (for example a
 * composite or a set); the caller translates a generic fallback in that case.
 *
 * This function is pure and non-reactive. The caller may pass an atom name
 * resolver and call it inside a memo.
 */
export const tabPageTitle = (
    object: EverythingObject,
    resolveAtomName?: AtomNameResolver,
): string | undefined => {
    const summary = summarize(object, resolveAtomName, 0);

    return summary === undefined ? undefined : truncate(summary);
};
