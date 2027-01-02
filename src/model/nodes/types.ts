import type {EverythingObject} from "../objects";

export namespace NodeType {
    export const Function = Symbol("NodeType.Function");
    export const FunctionSelf = Symbol("NodeType.FunctionSelf");
    export const Plus = Symbol("NodeType.Plus");
    export const Literal = Symbol("NodeType.Literal");
    export const Times = Symbol("NodeType.Times");
    export const Gcd = Symbol("NodeType.Gcd");
    export const Equal = Symbol("NodeType.Equal");
    export const Less = Symbol("NodeType.Less");
    export const SetContains = Symbol("NodeType.SetContains");
    export const And = Symbol("NodeType.And");
    export const Or = Symbol("NodeType.Or");
    export const Xor = Symbol("NodeType.Xor");
    export const Not = Symbol("NodeType.Not");
    export const Negation = Symbol("NodeType.Negation");
    export const Reciprocal = Symbol("NodeType.Reciprocal");
    export const SetCount = Symbol("NodeType.SetCount");
    export const ListLength = Symbol("NodeType.ListLength");
    export const SetUnion = Symbol("NodeType.SetUnion");
    export const SetIntersection = Symbol("NodeType.SetIntersection");
    export const SetDifference = Symbol("NodeType.SetDifference");
    export const SetFilter = Symbol("NodeType.SetFilter");
    export const SetMap = Symbol("NodeType.SetMap");
    export const SetFold = Symbol("NodeType.SetFold");
    export const SetEvery = Symbol("NodeType.SetEvery");
    export const SetAny = Symbol("NodeType.SetAny");
    export const NewSet = Symbol("NodeType.NewSet");
    export const NewComposite = Symbol("NodeType.NewComposite");
    export const NewConstruction = Symbol("NodeType.NewConstruction");
    export const QueryAtomsWithProperty = Symbol(
        "NodeType.QueryAtomsWithProperty",
    );
    export const QueryAtomsWithConstructor = Symbol(
        "NodeType.QueryAtomsWithConstructor",
    );
    export const PropertiesOf = Symbol("NodeType.PropertiesOf");
    export const CompositeFromSet = Symbol("NodeType.CompositeFromSet");
    export const HasASetItem = Symbol("NodeType.HasASetItem");
    export const HasProperty = Symbol("NodeType.HasProperty");
    export const SetUnwrap = Symbol("NodeType.SetUnwrap");
    export const IsAtom = Symbol("NodeType.IsAtom");
    export const IsConstruction = Symbol("NodeType.IsConstruction");
    export const IsComposite = Symbol("NodeType.IsComposite");
    export const IsInteger = Symbol("NodeType.IsInteger");
    export const IsCharacter = Symbol("NodeType.IsCharacter");
    export const IsText = Symbol("NodeType.IsText");
    export const IsByte = Symbol("NodeType.IsByte");
    export const IsBytes = Symbol("NodeType.IsBytes");
    export const IsNode = Symbol("NodeType.IsNode");
    export const IsCanonicalList = Symbol("NodeType.IsCanonicalList");
    export const QueryConstructionValues = Symbol(
        "NodeType.QueryConstructionValues",
    );
    export const QueryConstructions = Symbol("NodeType.QueryConstructions");
    export const ConstructionConstructor = Symbol(
        "NodeType.ConstructionConstructor",
    );
    export const ConstructionValue = Symbol("NodeType.ConstructionValue");
    export const If = Symbol("NodeType.If");
    export const Call = Symbol("NodeType.Call");
    export const Parameter = Symbol("NodeType.Parameter");
}

export type NodeType = Node["type"];

export type TimesNode = {
    readonly type: typeof NodeType.Times;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type GcdNode = {
    readonly type: typeof NodeType.Gcd;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type FunctionNode = {
    readonly type: typeof NodeType.Function;
    readonly body: EverythingObject;
    readonly parameterName: string | undefined;
    readonly rest: readonly EverythingObject[];
};

export type FunctionSelfNode = {
    readonly type: typeof NodeType.FunctionSelf;
    readonly depth: bigint;
    readonly rest: readonly EverythingObject[];
};

export type PlusNode = {
    readonly type: typeof NodeType.Plus;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type LiteralNode = {
    readonly type: typeof NodeType.Literal;
    readonly object: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type EqualNode = {
    readonly type: typeof NodeType.Equal;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type LessNode = {
    readonly type: typeof NodeType.Less;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetContainsNode = {
    readonly type: typeof NodeType.SetContains;
    readonly element: EverythingObject;
    readonly set: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type AndNode = {
    readonly type: typeof NodeType.And;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type OrNode = {
    readonly type: typeof NodeType.Or;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type XorNode = {
    readonly type: typeof NodeType.Xor;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type NotNode = {
    readonly type: typeof NodeType.Not;
    readonly operand: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type NegationNode = {
    readonly type: typeof NodeType.Negation;
    readonly operand: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type ReciprocalNode = {
    readonly type: typeof NodeType.Reciprocal;
    readonly operand: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetCountNode = {
    readonly type: typeof NodeType.SetCount;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type ListLengthNode = {
    readonly type: typeof NodeType.ListLength;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetUnionNode = {
    readonly type: typeof NodeType.SetUnion;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetIntersectionNode = {
    readonly type: typeof NodeType.SetIntersection;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetDifferenceNode = {
    readonly type: typeof NodeType.SetDifference;
    readonly first: EverythingObject;
    readonly second: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetFilterNode = {
    readonly type: typeof NodeType.SetFilter;
    readonly set: EverythingObject;
    readonly filterFunction: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetMapNode = {
    readonly type: typeof NodeType.SetMap;
    readonly set: EverythingObject;
    readonly mapperFunction: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetFoldNode = {
    readonly type: typeof NodeType.SetFold;
    readonly set: EverythingObject;
    readonly folder: EverythingObject;
    readonly initial: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetEveryNode = {
    readonly type: typeof NodeType.SetEvery;
    readonly set: EverythingObject;
    readonly predicate: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetAnyNode = {
    readonly type: typeof NodeType.SetAny;
    readonly set: EverythingObject;
    readonly predicate: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type NewSetNode = {
    readonly type: typeof NodeType.NewSet;
    readonly items: readonly EverythingObject[];
    readonly rest: readonly EverythingObject[];
};

export type NewCompositeNode = {
    readonly type: typeof NodeType.NewComposite;
    readonly properties: readonly EverythingObject[];
    readonly rest: readonly EverythingObject[];
};

export type NewConstructionNode = {
    readonly type: typeof NodeType.NewConstruction;
    readonly constructor: EverythingObject;
    readonly value: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type QueryAtomsWithPropertyNode = {
    readonly type: typeof NodeType.QueryAtomsWithProperty;
    readonly property: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type QueryAtomsWithConstructorNode = {
    readonly type: typeof NodeType.QueryAtomsWithConstructor;
    readonly constructor: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type PropertiesOfNode = {
    readonly type: typeof NodeType.PropertiesOf;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type CompositeFromSetNode = {
    readonly type: typeof NodeType.CompositeFromSet;
    readonly set: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type HasASetItemNode = {
    readonly type: typeof NodeType.HasASetItem;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type HasPropertyNode = {
    readonly type: typeof NodeType.HasProperty;
    readonly subject: EverythingObject;
    readonly property: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type SetUnwrapNode = {
    readonly type: typeof NodeType.SetUnwrap;
    readonly set: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsAtomNode = {
    readonly type: typeof NodeType.IsAtom;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsConstructionNode = {
    readonly type: typeof NodeType.IsConstruction;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsCompositeNode = {
    readonly type: typeof NodeType.IsComposite;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsIntegerNode = {
    readonly type: typeof NodeType.IsInteger;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsCharacterNode = {
    readonly type: typeof NodeType.IsCharacter;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsTextNode = {
    readonly type: typeof NodeType.IsText;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsByteNode = {
    readonly type: typeof NodeType.IsByte;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsBytesNode = {
    readonly type: typeof NodeType.IsBytes;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsNodeNode = {
    readonly type: typeof NodeType.IsNode;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IsCanonicalListNode = {
    readonly type: typeof NodeType.IsCanonicalList;
    readonly inner: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type QueryConstructionValuesNode = {
    readonly type: typeof NodeType.QueryConstructionValues;
    readonly object: EverythingObject;
    readonly propertyConstructor: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type QueryConstructionsNode = {
    readonly type: typeof NodeType.QueryConstructions;
    readonly constructor: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type ConstructionConstructorNode = {
    readonly type: typeof NodeType.ConstructionConstructor;
    readonly construction: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type ConstructionValueNode = {
    readonly type: typeof NodeType.ConstructionValue;
    readonly construction: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type IfNode = {
    readonly type: typeof NodeType.If;
    readonly condition: EverythingObject;
    readonly thenBranch: EverythingObject;
    readonly otherwiseBranch: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type CallNode = {
    readonly type: typeof NodeType.Call;
    readonly callee: EverythingObject;
    readonly with: EverythingObject;
    readonly rest: readonly EverythingObject[];
};

export type ParameterNode = {
    readonly type: typeof NodeType.Parameter;
    readonly depth: bigint;
    readonly rest: readonly EverythingObject[];
};

/**
 * A typed node: a shallow, structural, composite-backed UI representation.
 *
 * A node is not a separate wire type and not a validity proof. It is the
 * frontend's convenient view of a composite whose properties use the node
 * property atoms, and it makes no claim that every child is a backend-valid
 * executable node, that depths satisfy every backend restriction, or that
 * atom-defined nodes resolve against the loaded knowledge.
 *
 * Raw node-shaped composites and typed nodes deliberately coexist as members of
 * {@link EverythingObject}. A raw composite remains raw until an explicit
 * `normalizeObject` call recognizes it, so do not reintroduce an invariant that
 * every node-shaped composite must immediately become a typed node.
 */
export type Node =
    | FunctionNode
    | FunctionSelfNode
    | PlusNode
    | LiteralNode
    | TimesNode
    | GcdNode
    | EqualNode
    | LessNode
    | SetContainsNode
    | AndNode
    | OrNode
    | XorNode
    | NotNode
    | NegationNode
    | ReciprocalNode
    | SetCountNode
    | ListLengthNode
    | SetUnionNode
    | SetIntersectionNode
    | SetDifferenceNode
    | SetFilterNode
    | SetMapNode
    | SetFoldNode
    | SetEveryNode
    | SetAnyNode
    | NewSetNode
    | NewCompositeNode
    | NewConstructionNode
    | QueryAtomsWithPropertyNode
    | QueryAtomsWithConstructorNode
    | PropertiesOfNode
    | CompositeFromSetNode
    | HasASetItemNode
    | HasPropertyNode
    | SetUnwrapNode
    | IsAtomNode
    | IsConstructionNode
    | IsCompositeNode
    | IsIntegerNode
    | IsCharacterNode
    | IsTextNode
    | IsByteNode
    | IsBytesNode
    | IsNodeNode
    | IsCanonicalListNode
    | QueryConstructionValuesNode
    | QueryConstructionsNode
    | ConstructionConstructorNode
    | ConstructionValueNode
    | IfNode
    | CallNode
    | ParameterNode;

export const NotANode = Symbol("NotANode");

/**
 * Every node type, as a lookup table.
 *
 * The `satisfies Record<NodeType, true>` check makes adding a {@link NodeType}
 * without listing it here a compile error. Every `NodeType` is a unique
 * `Symbol()`, so a raw `ObjectType` symbol can never be a key of this table.
 */
const nodeTypeMarkers = {
    [NodeType.Function]: true,
    [NodeType.FunctionSelf]: true,
    [NodeType.Plus]: true,
    [NodeType.Literal]: true,
    [NodeType.Times]: true,
    [NodeType.Gcd]: true,
    [NodeType.Equal]: true,
    [NodeType.Less]: true,
    [NodeType.SetContains]: true,
    [NodeType.And]: true,
    [NodeType.Or]: true,
    [NodeType.Xor]: true,
    [NodeType.Not]: true,
    [NodeType.Negation]: true,
    [NodeType.Reciprocal]: true,
    [NodeType.SetCount]: true,
    [NodeType.ListLength]: true,
    [NodeType.SetUnion]: true,
    [NodeType.SetIntersection]: true,
    [NodeType.SetDifference]: true,
    [NodeType.SetFilter]: true,
    [NodeType.SetMap]: true,
    [NodeType.SetFold]: true,
    [NodeType.SetEvery]: true,
    [NodeType.SetAny]: true,
    [NodeType.NewSet]: true,
    [NodeType.NewComposite]: true,
    [NodeType.NewConstruction]: true,
    [NodeType.QueryAtomsWithProperty]: true,
    [NodeType.QueryAtomsWithConstructor]: true,
    [NodeType.PropertiesOf]: true,
    [NodeType.CompositeFromSet]: true,
    [NodeType.HasASetItem]: true,
    [NodeType.HasProperty]: true,
    [NodeType.SetUnwrap]: true,
    [NodeType.IsAtom]: true,
    [NodeType.IsConstruction]: true,
    [NodeType.IsComposite]: true,
    [NodeType.IsInteger]: true,
    [NodeType.IsCharacter]: true,
    [NodeType.IsText]: true,
    [NodeType.IsByte]: true,
    [NodeType.IsBytes]: true,
    [NodeType.IsNode]: true,
    [NodeType.IsCanonicalList]: true,
    [NodeType.QueryConstructionValues]: true,
    [NodeType.QueryConstructions]: true,
    [NodeType.ConstructionConstructor]: true,
    [NodeType.ConstructionValue]: true,
    [NodeType.If]: true,
    [NodeType.Call]: true,
    [NodeType.Parameter]: true,
} as const satisfies Record<NodeType, true>;

/**
 * Returns `true` iff the object is a typed node.
 *
 * A raw object can never be a member of {@link nodeTypeMarkers}: every
 * `NodeType` is a unique `Symbol()` and therefore distinct from every
 * `ObjectType` symbol.
 */
export const isNode = (object: EverythingObject): object is Node =>
    Object.hasOwn(nodeTypeMarkers, object.type);
