import {ObjectType, type EverythingObject} from "@/model";
import {NodeType} from "@/model/nodes";

/**
 * The semantic color category an object view is tinted with. This is a UI
 * concept only, not part of the wire format.
 */
export namespace ObjectViewColorCategory {
    export const Functional = Symbol();
    export const Computation = Symbol();
    export const Boolean = Symbol();
    export const Set = Symbol();
    export const Literal = Symbol();
    export const Query = Symbol();
    export const Control = Symbol();
    export const Constructions = Symbol();
    export const Atom = Symbol();
    export const Values = Symbol();
}

export type ObjectViewColorCategory =
    | typeof ObjectViewColorCategory.Functional
    | typeof ObjectViewColorCategory.Computation
    | typeof ObjectViewColorCategory.Boolean
    | typeof ObjectViewColorCategory.Set
    | typeof ObjectViewColorCategory.Literal
    | typeof ObjectViewColorCategory.Query
    | typeof ObjectViewColorCategory.Control
    | typeof ObjectViewColorCategory.Constructions
    | typeof ObjectViewColorCategory.Atom
    | typeof ObjectViewColorCategory.Values;

/**
 * The background class per category. The class names are spelled out literally
 * so that the Tailwind source scanner picks them up.
 */
const colorCategoryClasses: Record<ObjectViewColorCategory, string> = {
    [ObjectViewColorCategory.Functional]: "bg-obj-functional",
    [ObjectViewColorCategory.Computation]: "bg-obj-computation",
    [ObjectViewColorCategory.Boolean]: "bg-obj-boolean",
    [ObjectViewColorCategory.Set]: "bg-obj-set",
    [ObjectViewColorCategory.Literal]: "bg-obj-literal",
    [ObjectViewColorCategory.Query]: "bg-obj-query",
    [ObjectViewColorCategory.Control]: "bg-obj-control",
    [ObjectViewColorCategory.Constructions]: "bg-obj-constructions",
    [ObjectViewColorCategory.Atom]: "bg-obj-atom",
    [ObjectViewColorCategory.Values]: "bg-obj-values",
};

/**
 * The border class per category. The border is a shade of the matching
 * background: darker in light mode and lighter in dark mode. The class names
 * are spelled out literally so that the Tailwind source scanner picks them up.
 */
const colorCategoryBorderClasses: Record<ObjectViewColorCategory, string> = {
    [ObjectViewColorCategory.Functional]: "border-obj-functional-border",
    [ObjectViewColorCategory.Computation]: "border-obj-computation-border",
    [ObjectViewColorCategory.Boolean]: "border-obj-boolean-border",
    [ObjectViewColorCategory.Set]: "border-obj-set-border",
    [ObjectViewColorCategory.Literal]: "border-obj-literal-border",
    [ObjectViewColorCategory.Query]: "border-obj-query-border",
    [ObjectViewColorCategory.Control]: "border-obj-control-border",
    [ObjectViewColorCategory.Constructions]: "border-obj-constructions-border",
    [ObjectViewColorCategory.Atom]: "border-obj-atom-border",
    [ObjectViewColorCategory.Values]: "border-obj-values-border",
};

/**
 * The semantic color category of an object type, covering both typed node types
 * and raw object types. A new object type must be categorized here, otherwise
 * the missing return statement fails type checking.
 */
export const objectViewColorCategory = (
    objectType: EverythingObject["type"],
): ObjectViewColorCategory => {
    switch (objectType) {
        case NodeType.Function:
        case NodeType.FunctionSelf:
        case NodeType.Call:
        case NodeType.Parameter:
            return ObjectViewColorCategory.Functional;

        case NodeType.Plus:
        case NodeType.Times:
        case NodeType.Gcd:
        case NodeType.Negation:
        case NodeType.Reciprocal:
        case NodeType.Less:
        case NodeType.Equal:
        case NodeType.SetCount:
        case NodeType.ListLength:
            return ObjectViewColorCategory.Computation;

        case NodeType.Not:
        case NodeType.And:
        case NodeType.Or:
        case NodeType.Xor:
        case NodeType.SetContains:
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
        case NodeType.HasASetItem:
        case NodeType.HasProperty:
            return ObjectViewColorCategory.Boolean;

        case NodeType.SetUnwrap:
        case NodeType.SetUnion:
        case NodeType.SetIntersection:
        case NodeType.SetDifference:
        case NodeType.SetFilter:
        case NodeType.SetMap:
        case NodeType.SetEvery:
        case NodeType.SetAny:
        case NodeType.SetFold:
        case NodeType.NewSet:
        case NodeType.NewComposite:
        case NodeType.CompositeFromSet:
        case ObjectType.Composite:
        case ObjectType.Set:
            return ObjectViewColorCategory.Set;

        case NodeType.Literal:
            return ObjectViewColorCategory.Literal;

        case NodeType.PropertiesOf:
        case NodeType.QueryAtomsWithProperty:
        case NodeType.QueryAtomsWithConstructor:
        case NodeType.QueryConstructionValues:
        case NodeType.QueryConstructions:
            return ObjectViewColorCategory.Query;

        case NodeType.If:
            return ObjectViewColorCategory.Control;

        case ObjectType.Construction:
        case NodeType.ConstructionConstructor:
        case NodeType.ConstructionValue:
        case NodeType.NewConstruction:
            return ObjectViewColorCategory.Constructions;

        case ObjectType.Atom:
            return ObjectViewColorCategory.Atom;

        case ObjectType.Text:
        case ObjectType.Integer:
        case ObjectType.Fraction:
        case ObjectType.Byte:
        case ObjectType.Character:
            return ObjectViewColorCategory.Values;
    }
};

/**
 * The background class for an object view, derived from its color category.
 */
export const objectViewBackgroundClass = (
    objectType: EverythingObject["type"],
): string => colorCategoryClasses[objectViewColorCategory(objectType)];

/**
 * The border class for an object view, derived from its color category.
 */
export const objectViewBorderClass = (
    objectType: EverythingObject["type"],
): string => colorCategoryBorderClasses[objectViewColorCategory(objectType)];

/**
 * Whether an object is centered on the cross axis in column mode.
 *
 * Objects with two side-by-side children read better when both children are
 * centered under the icon or operator that connects them.
 */
export const objectInColumnModeIsItemsCenter = (
    objectType: EverythingObject["type"],
) => {
    switch (objectType) {
        case NodeType.Plus:
        case NodeType.Times:
        case NodeType.Gcd:
        case NodeType.Equal:
        case NodeType.Less:
        case NodeType.SetContains:
        case NodeType.HasProperty:
        case NodeType.And:
        case NodeType.Or:
        case NodeType.Xor:
        case NodeType.SetUnion:
        case NodeType.SetIntersection:
        case NodeType.SetDifference:
        case NodeType.SetFilter:
        case NodeType.SetMap:
        case NodeType.SetEvery:
        case NodeType.SetAny:
        case NodeType.SetFold:
        case NodeType.NewConstruction:
        case NodeType.QueryConstructionValues:
        case NodeType.Call:
        case ObjectType.Construction:
            return true;
        default:
            return false;
    }
};
