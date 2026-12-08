import type {ConnectionClient} from "@/connect";
import {isRequestFailure, type RequestFailure} from "@/connect/errors";
import {
    construction,
    objectsEqual,
    ObjectType,
    type EverythingObject,
} from "@/model";
import {Atom} from "@/model/atoms";

import {requiredBaseConstraint} from "./requiredBaseConstraints";

/**
 * A statement that repairs a validation issue by declaring a missing property.
 */
export type MissingStatement = {
    readonly atom: Atom;
    readonly property: EverythingObject;
};

/**
 * The value used when the knowledge does not tell us which constraint a
 * declaration should use.
 *
 * This is intentionally only a placeholder: an empty composite is a valid
 * object, but it is not a node, so a constraint using it will not accept any
 * subject or value. The user can replace it in the properties panel.
 */
const placeholderValue: EverythingObject = {
    type: ObjectType.Composite,
    properties: [],
};

/**
 * The statement that makes a required base atom a property constructor.
 *
 * The base knowledge pins the constraints of these atoms, so this uses the
 * required constraint whenever it is known. That repairs the base atom issue
 * completely instead of leaving a placeholder behind.
 */
export const baseAtomPropertyConstructorStatement = (
    atom: Atom,
): MissingStatement => ({
    atom,
    property: construction(
        Atom.PropertyConstructor,
        requiredBaseConstraint(atom) ?? placeholderValue,
    ),
});

/**
 * The statement that declares an object as a property constructor.
 *
 * The diagnostic only names the constructor, not the constraint it should use.
 * For a base atom the required constraint is known; otherwise the empty
 * composite is used as a placeholder value. Only atoms can be subjects of
 * knowledge statements; a composite carries its declarations as members, so
 * there is no statement to add for a composite constructor.
 */
export const propertyConstructorStatement = (
    object: EverythingObject,
): MissingStatement | undefined =>
    object.type === ObjectType.Atom
        ? {
              atom: object,
              property: construction(
                  Atom.PropertyConstructor,
                  requiredBaseConstraint(object) ?? placeholderValue,
              ),
          }
        : undefined;

/**
 * The statement that declares an object as a non-constructed property.
 *
 * This mirrors the query result of the validator: the property is used as an
 * atom or composite directly instead of through a construction, so the missing
 * declaration is `non_constructed_property`.
 */
export const nonConstructedPropertyStatement = (
    object: EverythingObject,
): MissingStatement | undefined =>
    object.type === ObjectType.Atom
        ? {
              atom: object,
              property: construction(
                  Atom.NonConstructedProperty,
                  placeholderValue,
              ),
          }
        : undefined;

/**
 * Adds a missing declaration to the knowledge.
 *
 * The subject is queried first so that pressing the button twice (or on a stale
 * result) does not add the same declaration again.
 */
export const addMissingStatement = async (
    connectionClient: ConnectionClient,
    statement: MissingStatement,
): Promise<void | RequestFailure> => {
    const existingProperties = await connectionClient.propertiesOfObject(
        statement.atom,
    );

    if (isRequestFailure(existingProperties)) return existingProperties;

    if (
        existingProperties.some(property =>
            objectsEqual(property, statement.property),
        )
    ) {
        return;
    }

    return connectionClient.changeStatements(statement.atom, {
        add: [statement.property],
        remove: [],
    });
};
