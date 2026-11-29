import type {EverythingObject} from "@/model";
import {ObjectType} from "@/model";
import {Atom} from "@/model/atoms";
import {nodeToObject, NodeType} from "@/model/nodes";

/**
 * The base constraint declares that the subject has exactly one
 * `property_constructor` (or `non_constructed_property`) construction, and that
 * the declared constraint is a node.
 *
 * This mirrors `property_constraint` in the Everything base knowledge. It is
 * hardcoded here because the base constraint is not expected to change often;
 * if it does, the frontend needs to be updated alongside the backend.
 */
const baseConstraint = (propertyConstructor: Atom): EverythingObject => {
    const parameter = (depth: bigint): EverythingObject =>
        nodeToObject({type: NodeType.Parameter, depth, rest: []});

    const literal = (object: EverythingObject): EverythingObject =>
        nodeToObject({type: NodeType.Literal, object, rest: []});

    const uniqueDeclaration = nodeToObject({
        type: NodeType.Equal,
        first: nodeToObject({
            type: NodeType.SetCount,
            inner: nodeToObject({
                type: NodeType.QueryConstructionValues,
                object: parameter(1n),
                propertyConstructor: literal(propertyConstructor),
                rest: [],
            }),
            rest: [],
        }),
        second: literal({type: ObjectType.Integer, value: 1n}),
        rest: [],
    });

    const constraintIsNode = nodeToObject({
        type: NodeType.IsNode,
        inner: parameter(0n),
        rest: [],
    });

    return nodeToObject({
        type: NodeType.Function,
        body: nodeToObject({
            type: NodeType.Function,
            body: nodeToObject({
                type: NodeType.And,
                first: uniqueDeclaration,
                second: constraintIsNode,
                rest: [],
            }),
            parameterName: undefined,
            rest: [],
        }),
        parameterName: undefined,
        rest: [],
    });
};

const requiredBaseConstraints = new Map<string, EverythingObject>([
    [
        Atom.PropertyConstructor.value.toString(),
        baseConstraint(Atom.PropertyConstructor),
    ],
    [
        Atom.NonConstructedProperty.value.toString(),
        baseConstraint(Atom.NonConstructedProperty),
    ],
]);

/**
 * Returns the constraint that the base knowledge requires for the given base
 * atom, if it is one of the two known base property constructors.
 */
export const requiredBaseConstraint = (
    atom: Atom,
): EverythingObject | undefined =>
    requiredBaseConstraints.get(atom.value.toString());
