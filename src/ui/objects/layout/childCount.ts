import {ObjectType, type EverythingObject} from "@/model";
import {NodeType} from "@/model/nodes";

export const childCountOfObject = (object: EverythingObject): number => {
    switch (object.type) {
        case ObjectType.Atom:
        case ObjectType.Byte:
        case ObjectType.Character:
        case ObjectType.Integer:
        case ObjectType.Fraction:
        case ObjectType.Text:
        case NodeType.FunctionSelf:
        case NodeType.Parameter:
            return 0;
        case NodeType.Function:
        case NodeType.Literal:
        case NodeType.SetCount:
        case NodeType.HasASetItem:
        case NodeType.ListLength:
        case NodeType.Negation:
        case NodeType.Not:
        case NodeType.Reciprocal:
        case NodeType.QueryAtomsWithConstructor:
        case NodeType.QueryAtomsWithProperty:
        case NodeType.QueryConstructions:
        case NodeType.PropertiesOf:
        case NodeType.CompositeFromSet:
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
        case NodeType.ConstructionConstructor:
        case NodeType.ConstructionValue:
            return 1;
        case ObjectType.Construction:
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
        case NodeType.NewConstruction:
        case NodeType.SetFilter:
        case NodeType.SetMap:
        case NodeType.SetEvery:
        case NodeType.SetAny:
        case NodeType.QueryConstructionValues:
        case NodeType.Call:
            return 2;
        case NodeType.SetFold:
        case NodeType.If:
            return 3;
        case NodeType.NewSet:
            return object.items.length;
        case NodeType.NewComposite:
            return object.properties.length;
        case ObjectType.Composite:
            return object.properties.length;
        case ObjectType.Set:
            return object.items.length;
    }
};
