import {defaultObject, type EverythingObject} from "@/model";
import {isNode, NodeType} from "@/model/nodes";

/**
 * Returned for objects that have no child worth retaining. The caller must
 * leave the object unchanged, matching the behavior of an unhandled deletion.
 */
export const NoRetainedChild = Symbol("NoRetainedChild");

/**
 * Returned when the object should be removed entirely instead of being replaced
 * by a child.
 */
export const RemoveObject = Symbol("RemoveObject");

/**
 * The object to keep when the user deletes `object` while retaining a child.
 *
 * Most node types retain the child that best preserves the user's data. Objects
 * that are not nodes, and multiplication nodes, are removed entirely.
 */
export const replaceWithRetainedChild = (
    object: EverythingObject,
): EverythingObject | typeof RemoveObject | typeof NoRetainedChild => {
    if (!isNode(object)) return RemoveObject;

    switch (object.type) {
        case NodeType.Function:
            return object.body;
        case NodeType.FunctionSelf:
        case NodeType.Parameter:
            return NoRetainedChild;
        case NodeType.Literal:
            return object.object;
        case NodeType.Plus:
            return object.first;
        case NodeType.Gcd:
            return object.first;
        case NodeType.Times:
            // Multiplication has no child that preserves its meaning, so
            // deleting the object removes it (as it did before the outcome was
            // an explicit symbol).
            return RemoveObject;
        case NodeType.Equal:
            return object.first;
        case NodeType.Less:
            return object.first;
        case NodeType.And:
            return object.first;
        case NodeType.Or:
            return object.first;
        case NodeType.Xor:
            return object.first;
        case NodeType.Not:
        case NodeType.Negation:
        case NodeType.Reciprocal:
            return object.operand;
        case NodeType.SetCount:
        case NodeType.ListLength:
            return object.inner;
        case NodeType.QueryAtomsWithProperty:
            return object.property;
        case NodeType.QueryAtomsWithConstructor:
            return object.constructor;
        case NodeType.QueryConstructions:
            return object.constructor;
        case NodeType.PropertiesOf:
            return object.inner;
        case NodeType.CompositeFromSet:
            return object.set;
        case NodeType.HasASetItem:
            return object.inner;
        case NodeType.HasProperty:
            return object.subject;
        case NodeType.SetUnwrap:
            return object.set;
        case NodeType.IsAtom:
            return object.inner;
        case NodeType.IsConstruction:
            return object.inner;
        case NodeType.IsComposite:
            return object.inner;
        case NodeType.IsInteger:
            return object.inner;
        case NodeType.IsCharacter:
            return object.inner;
        case NodeType.IsText:
            return object.inner;
        case NodeType.IsByte:
            return object.inner;
        case NodeType.IsBytes:
            return object.inner;
        case NodeType.IsNode:
            return object.inner;
        case NodeType.IsCanonicalList:
            return object.inner;
        case NodeType.ConstructionConstructor:
            return object.construction;
        case NodeType.ConstructionValue:
            return object.construction;
        case NodeType.SetUnion:
            return object.first;
        case NodeType.SetIntersection:
            return object.first;
        case NodeType.SetDifference:
            return object.first;
        case NodeType.NewConstruction:
            return object.constructor;
        case NodeType.SetFilter:
        case NodeType.SetMap:
        case NodeType.SetEvery:
        case NodeType.SetAny:
            return object.set;
        case NodeType.QueryConstructionValues:
            return object.object;
        case NodeType.SetFold:
            return object.set;
        case NodeType.NewSet:
            return object.items[0] ?? defaultObject;
        case NodeType.NewComposite:
            return object.properties[0] ?? defaultObject;
        case NodeType.If:
            return object.condition;
        case NodeType.SetContains:
            return object.element;
        case NodeType.Call:
            return object.callee;
    }
};
