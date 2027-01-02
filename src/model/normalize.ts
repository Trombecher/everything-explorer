import {integerValueOf} from "./integers";
import {objectToNode} from "./nodes/decode";
import {isNode, type Node, NodeType, NotANode} from "./nodes/types";
import {
    defaultObject,
    type EverythingComposite,
    type EverythingObject,
} from "./objects";
import {ObjectType} from "./objectTypes";
import {rationalValueOf} from "./rational";
import {
    byteValueOf,
    canonicalSetItemsOf,
    characterValueOf,
    textValueOf,
} from "./recognize";

/**
 * Returns the best visual and editor representation of an object.
 *
 * The internal object model is structural and deliberately allows multiple
 * representations of the same value. This function picks the representation
 * that is easiest to read and edit, mirroring the specializations of the
 * backend's `Composite` model: integers, canonical fractions, characters, bytes
 * and text are represented by their object variants instead of by their
 * expanded composites. A non-empty composite whose properties are all
 * `contains` properties becomes a canonical set, and a recognized node-shaped
 * composite becomes a typed node. The empty set is the empty composite, so both
 * normalize to the empty composite; this keeps editing it consistent with its
 * meaning.
 *
 * Normalization is recursive and descends into constructions, collections,
 * typed-node child fields and `rest`. It never mutates its input. Objects that
 * are already in their chosen representation are returned by identity, and
 * unchanged children, collections and subtrees are reused. A recognized scalar
 * or collection consumes its raw children, so those are not normalized
 * separately.
 *
 * This is an explicit operation: ordinary edits, rendering, layout and
 * clipboard handling do not call it. A raw composite therefore stays raw while
 * it is edited, even when its properties happen to complete an integer- or
 * node-shaped structure.
 *
 * A recognized typed node is still only a shallow UI representation.
 * Normalizing does not validate it against the backend, resolve atom-defined
 * nodes, or guarantee that its children are executable nodes.
 */
export const normalizeObject = (object: EverythingObject): EverythingObject => {
    if (isNode(object)) return normalizeNode(object);

    switch (object.type) {
        case ObjectType.Atom:
        case ObjectType.Integer:
        case ObjectType.Fraction:
        case ObjectType.Character:
        case ObjectType.Byte:
        case ObjectType.Text:
            return object;
        case ObjectType.Construction: {
            const constructor = normalizeObject(object.constructor);
            const value = normalizeObject(object.value);

            return constructor === object.constructor && value === object.value
                ? object
                : {...object, constructor, value};
        }
        case ObjectType.Set: {
            // The empty canonical set is the empty composite. Using the
            // composite representation makes Enter add a composite property
            // instead of a set item.
            if (object.items.length === 0) return defaultObject;

            const items = normalizeChildren(object.items);

            return items === object.items
                ? object
                : {type: ObjectType.Set, items};
        }
        case ObjectType.Composite:
            return normalizeComposite(object);
    }
};

/**
 * Normalizes every object of a collection, reusing the original array when no
 * item changed.
 */
const normalizeChildren = (
    objects: readonly EverythingObject[],
): readonly EverythingObject[] => {
    let changed = false;

    const normalized = objects.map(object => {
        const next = normalizeObject(object);
        if (next !== object) changed = true;

        return next;
    });

    return changed ? normalized : objects;
};

const normalizeComposite = (
    composite: EverythingComposite,
): EverythingObject => {
    switch (composite.properties.length) {
        case 1:
            return (
                integerOfSinglePropertyComposite(composite)
                ?? characterOfComposite(composite)
                ?? canonicalSetOrNormalizedComposite(composite)
            );
        case 2:
            return (
                fractionOfComposite(composite)
                ?? textOfComposite(composite)
                ?? canonicalSetOrNormalizedComposite(composite)
            );
        case 8:
            return (
                byteOfComposite(composite)
                ?? canonicalSetOrNormalizedComposite(composite)
            );
        default:
            return canonicalSetOrNormalizedComposite(composite);
    }
};

/**
 * Recognizes a composite with a single integer property.
 */
const integerOfSinglePropertyComposite = (
    composite: EverythingComposite,
): EverythingObject | undefined => {
    const value = integerValueOf(composite);

    return value === undefined ? undefined : {type: ObjectType.Integer, value};
};

/**
 * Recognizes a closed composite with canonical numerator and denominator
 * properties.
 */
const fractionOfComposite = (
    composite: EverythingComposite,
): EverythingObject | undefined => {
    const rational = rationalValueOf(composite);

    if (rational === undefined || rational.denominator === 1n) return undefined;

    return {
        type: ObjectType.Fraction,
        numerator: rational.numerator,
        denominator: rational.denominator,
    };
};

const textOfComposite = (
    composite: EverythingComposite,
): EverythingObject | undefined => {
    const text = textValueOf(composite);

    return text === undefined ? undefined : {type: ObjectType.Text, text};
};

/**
 * Recognizes a composite with a single code point property.
 */
const characterOfComposite = (
    composite: EverythingComposite,
): EverythingObject | undefined => {
    const value = characterValueOf(composite);

    return value === undefined
        ? undefined
        : {type: ObjectType.Character, value};
};

const byteOfComposite = (
    composite: EverythingComposite,
): EverythingObject | undefined => {
    const value = byteValueOf(composite);

    return value === undefined ? undefined : {type: ObjectType.Byte, value};
};

/**
 * Recognizes a non-empty canonical set, then a typed node, and otherwise
 * normalizes the properties of the composite.
 */
const canonicalSetOrNormalizedComposite = (
    composite: EverythingComposite,
): EverythingObject => {
    const items = canonicalSetItemsOf(composite);

    if (items !== undefined) {
        const normalized = normalizeChildren(items);

        return normalized === items
            ? {type: ObjectType.Set, items}
            : {type: ObjectType.Set, items: normalized};
    }

    const node = objectToNode(composite);
    if (node !== NotANode) return normalizeNode(node);

    const properties = normalizeChildren(composite.properties);

    return properties === composite.properties
        ? composite
        : {...composite, properties};
};

type NodeWithRest = {readonly rest: readonly EverythingObject[]};

const normalizeRestOnlyNode = <N extends NodeWithRest>(node: N): N => {
    const rest = normalizeChildren(node.rest);

    return rest === node.rest ? node : {...node, rest};
};

const normalizeFirstSecondNode = <
    N extends NodeWithRest & {
        readonly first: EverythingObject;
        readonly second: EverythingObject;
    },
>(
    node: N,
): N => {
    const first = normalizeObject(node.first);
    const second = normalizeObject(node.second);
    const rest = normalizeChildren(node.rest);

    return first === node.first && second === node.second && rest === node.rest
        ? node
        : {...node, first, second, rest};
};

const normalizeInnerNode = <
    N extends NodeWithRest & {readonly inner: EverythingObject},
>(
    node: N,
): N => {
    const inner = normalizeObject(node.inner);
    const rest = normalizeChildren(node.rest);

    return inner === node.inner && rest === node.rest
        ? node
        : {...node, inner, rest};
};

const normalizeSetNode = <
    N extends NodeWithRest & {readonly set: EverythingObject},
>(
    node: N,
): N => {
    const set = normalizeObject(node.set);
    const rest = normalizeChildren(node.rest);

    return set === node.set && rest === node.rest ? node : {...node, set, rest};
};

const normalizeConstructorNode = <
    N extends NodeWithRest & {readonly constructor: EverythingObject},
>(
    node: N,
): N => {
    const constructor = normalizeObject(node.constructor);
    const rest = normalizeChildren(node.rest);

    return constructor === node.constructor && rest === node.rest
        ? node
        : {...node, constructor, rest};
};

const normalizeConstructionNode = <
    N extends NodeWithRest & {readonly construction: EverythingObject},
>(
    node: N,
): N => {
    const construction = normalizeObject(node.construction);
    const rest = normalizeChildren(node.rest);

    return construction === node.construction && rest === node.rest
        ? node
        : {...node, construction, rest};
};

const normalizeSetPredicateNode = <
    N extends NodeWithRest & {
        readonly set: EverythingObject;
        readonly predicate: EverythingObject;
    },
>(
    node: N,
): N => {
    const set = normalizeObject(node.set);
    const predicate = normalizeObject(node.predicate);
    const rest = normalizeChildren(node.rest);

    return set === node.set
        && predicate === node.predicate
        && rest === node.rest
        ? node
        : {...node, set, predicate, rest};
};

const isNegativeOneLiteralNode = (object: EverythingObject): boolean => {
    if (object.type !== NodeType.Literal) return false;

    return object.rest.length === 0 && integerValueOf(object.object) === -1n;
};

const normalizeNode = (node: Node): Node => {
    switch (node.type) {
        case NodeType.Function: {
            const body = normalizeObject(node.body);
            const rest = normalizeChildren(node.rest);

            return body === node.body && rest === node.rest
                ? node
                : {...node, body, rest};
        }
        case NodeType.FunctionSelf:
        case NodeType.Parameter:
            return normalizeRestOnlyNode(node);
        case NodeType.Plus:
        case NodeType.Gcd:
        case NodeType.Equal:
        case NodeType.Less:
        case NodeType.And:
        case NodeType.Or:
        case NodeType.Xor:
        case NodeType.SetUnion:
        case NodeType.SetIntersection:
        case NodeType.SetDifference:
            return normalizeFirstSecondNode(node);
        case NodeType.Times: {
            const normalized = normalizeFirstSecondNode(node);

            if (isNegativeOneLiteralNode(normalized.first)) {
                return {
                    type: NodeType.Negation,
                    operand: normalized.second,
                    rest: normalized.rest,
                };
            }

            return normalized;
        }
        case NodeType.Literal: {
            const object = normalizeObject(node.object);
            const rest = normalizeChildren(node.rest);

            return object === node.object && rest === node.rest
                ? node
                : {...node, object, rest};
        }
        case NodeType.SetContains: {
            const element = normalizeObject(node.element);
            const set = normalizeObject(node.set);
            const rest = normalizeChildren(node.rest);

            return element === node.element
                && set === node.set
                && rest === node.rest
                ? node
                : {...node, element, set, rest};
        }
        case NodeType.Not:
        case NodeType.Negation:
        case NodeType.Reciprocal: {
            const operand = normalizeObject(node.operand);
            const rest = normalizeChildren(node.rest);

            return operand === node.operand && rest === node.rest
                ? node
                : {...node, operand, rest};
        }
        case NodeType.SetCount:
        case NodeType.ListLength:
        case NodeType.PropertiesOf:
        case NodeType.HasASetItem:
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
            return normalizeInnerNode(node);
        case NodeType.SetFilter: {
            const set = normalizeObject(node.set);
            const filterFunction = normalizeObject(node.filterFunction);
            const rest = normalizeChildren(node.rest);

            return set === node.set
                && filterFunction === node.filterFunction
                && rest === node.rest
                ? node
                : {...node, set, filterFunction, rest};
        }
        case NodeType.SetMap: {
            const set = normalizeObject(node.set);
            const mapperFunction = normalizeObject(node.mapperFunction);
            const rest = normalizeChildren(node.rest);

            return set === node.set
                && mapperFunction === node.mapperFunction
                && rest === node.rest
                ? node
                : {...node, set, mapperFunction, rest};
        }
        case NodeType.SetFold: {
            const set = normalizeObject(node.set);
            const folder = normalizeObject(node.folder);
            const initial = normalizeObject(node.initial);
            const rest = normalizeChildren(node.rest);

            return set === node.set
                && folder === node.folder
                && initial === node.initial
                && rest === node.rest
                ? node
                : {...node, set, folder, initial, rest};
        }
        case NodeType.SetEvery:
        case NodeType.SetAny:
            return normalizeSetPredicateNode(node);
        case NodeType.NewSet: {
            const items = normalizeChildren(node.items);
            const rest = normalizeChildren(node.rest);

            return items === node.items && rest === node.rest
                ? node
                : {...node, items, rest};
        }
        case NodeType.NewComposite: {
            const properties = normalizeChildren(node.properties);
            const rest = normalizeChildren(node.rest);

            return properties === node.properties && rest === node.rest
                ? node
                : {...node, properties, rest};
        }
        case NodeType.NewConstruction: {
            const constructor = normalizeObject(node.constructor);
            const value = normalizeObject(node.value);
            const rest = normalizeChildren(node.rest);

            return constructor === node.constructor
                && value === node.value
                && rest === node.rest
                ? node
                : {...node, constructor, value, rest};
        }
        case NodeType.QueryAtomsWithProperty: {
            const property = normalizeObject(node.property);
            const rest = normalizeChildren(node.rest);

            return property === node.property && rest === node.rest
                ? node
                : {...node, property, rest};
        }
        case NodeType.QueryAtomsWithConstructor:
        case NodeType.QueryConstructions:
            return normalizeConstructorNode(node);
        case NodeType.CompositeFromSet:
        case NodeType.SetUnwrap:
            return normalizeSetNode(node);
        case NodeType.HasProperty: {
            const subject = normalizeObject(node.subject);
            const property = normalizeObject(node.property);
            const rest = normalizeChildren(node.rest);

            return subject === node.subject
                && property === node.property
                && rest === node.rest
                ? node
                : {...node, subject, property, rest};
        }
        case NodeType.QueryConstructionValues: {
            const object = normalizeObject(node.object);
            const propertyConstructor = normalizeObject(
                node.propertyConstructor,
            );
            const rest = normalizeChildren(node.rest);

            return object === node.object
                && propertyConstructor === node.propertyConstructor
                && rest === node.rest
                ? node
                : {...node, object, propertyConstructor, rest};
        }
        case NodeType.ConstructionConstructor:
        case NodeType.ConstructionValue:
            return normalizeConstructionNode(node);
        case NodeType.If: {
            const condition = normalizeObject(node.condition);
            const thenBranch = normalizeObject(node.thenBranch);
            const otherwiseBranch = normalizeObject(node.otherwiseBranch);
            const rest = normalizeChildren(node.rest);

            return condition === node.condition
                && thenBranch === node.thenBranch
                && otherwiseBranch === node.otherwiseBranch
                && rest === node.rest
                ? node
                : {...node, condition, thenBranch, otherwiseBranch, rest};
        }
        case NodeType.Call: {
            const callee = normalizeObject(node.callee);
            const withObject = normalizeObject(node.with);
            const rest = normalizeChildren(node.rest);

            return callee === node.callee
                && withObject === node.with
                && rest === node.rest
                ? node
                : {...node, callee, with: withObject, rest};
        }
    }
};
