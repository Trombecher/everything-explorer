import {defaultObject, type EverythingObject} from "@/model";
import {NodeType, NotANode, objectToNode} from "@/model/nodes";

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
    const node = objectToNode(object);
    if (node === NotANode) return RemoveObject;

    switch (node.type) {
        case NodeType.Function:
            return node.body;
        case NodeType.FunctionSelf:
        case NodeType.Parameter:
            return NoRetainedChild;
        case NodeType.Literal:
            return node.object;
        case NodeType.Plus:
            return node.first;
        case NodeType.Times:
            // Multiplication has no child that preserves its meaning, so
            // deleting the object removes it (as it did before the outcome was
            // an explicit symbol).
            return RemoveObject;
        case NodeType.Equal:
            return node.first;
        case NodeType.Less:
            return node.first;
        case NodeType.And:
            return node.first;
        case NodeType.Or:
            return node.first;
        case NodeType.Xor:
            return node.first;
        case NodeType.Not:
            return node.operand;
        case NodeType.SetCount:
        case NodeType.ListLength:
            return node.inner;
        case NodeType.QueryAtomsWithProperty:
            return node.property;
        case NodeType.QueryAtomsWithConstructor:
            return node.constructor;
        case NodeType.QueryConstructions:
            return node.constructor;
        case NodeType.PropertiesOf:
            return node.inner;
        case NodeType.CompositeFromSet:
            return node.set;
        case NodeType.HasASetItem:
            return node.inner;
        case NodeType.HasProperty:
            return node.subject;
        case NodeType.SetUnwrap:
            return node.set;
        case NodeType.IsAtom:
            return node.inner;
        case NodeType.IsConstruction:
            return node.inner;
        case NodeType.IsComposite:
            return node.inner;
        case NodeType.IsInteger:
            return node.inner;
        case NodeType.IsCharacter:
            return node.inner;
        case NodeType.IsText:
            return node.inner;
        case NodeType.IsByte:
            return node.inner;
        case NodeType.IsBytes:
            return node.inner;
        case NodeType.IsNode:
            return node.inner;
        case NodeType.IsCanonicalList:
            return node.inner;
        case NodeType.ConstructionConstructor:
            return node.construction;
        case NodeType.ConstructionValue:
            return node.construction;
        case NodeType.SetUnion:
            return node.first;
        case NodeType.SetIntersection:
            return node.first;
        case NodeType.SetDifference:
            return node.first;
        case NodeType.NewConstruction:
            return node.constructor;
        case NodeType.SetFilter:
        case NodeType.SetMap:
        case NodeType.SetEvery:
        case NodeType.SetAny:
            return node.set;
        case NodeType.QueryConstructionValues:
            return node.object;
        case NodeType.SetFold:
            return node.set;
        case NodeType.NewSet:
            return node.items[0] ?? defaultObject;
        case NodeType.NewComposite:
            return node.properties[0] ?? defaultObject;
        case NodeType.If:
            return node.condition;
        case NodeType.SetContains:
            return node.element;
        case NodeType.Call:
            return node.callee;
    }
};
