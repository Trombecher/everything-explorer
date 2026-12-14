import type {ConnectionClient} from "@/connect";
import {isRequestFailure, type RequestFailure} from "@/connect/errors";
import {
    construction,
    objectsEqual,
    ObjectType,
    type EverythingObject,
} from "@/model";
import {Atom, type Atom as AtomType} from "@/model/atoms";
import {nodeToObject, NodeType} from "@/model/nodes";

/**
 * The fixed atoms of the calendar domain model.
 *
 * These ids are generated once (from ULIDs) and must never change or be reused:
 * they are the stable identity of the model in every knowledge base.
 */
export const CalendarAtom = {
    StartsAt: {
        type: ObjectType.Atom,
        value: 2172449822109057783388282681713856753n,
    },
    EndsAt: {
        type: ObjectType.Atom,
        value: 2172449822119516090321775537832148893n,
    },
    DateTimeUnix: {
        type: ObjectType.Atom,
        value: 2172449822120037019177578417022438546n,
    },
    DurationSeconds: {
        type: ObjectType.Atom,
        value: 2172753442908669098832357439268661072n,
    },
    // Retained for reading events saved with the original model.
    LegacyDuration: {
        type: ObjectType.Atom,
        value: 2172449822119613751014077587984624886n,
    },
} as const satisfies Record<string, AtomType>;

/**
 * The fixed model version implemented by this app.
 *
 * It is not stored in the knowledge base. Future versions can add a
 * model-version atom if forward repair is not possible.
 */
export const CALENDAR_MODEL_VERSION = 3;

/**
 * A property constraint that accepts every subject and every value.
 *
 * This is the documented always-accepting shape `subject |-> value |-> literal
 * true`. The calendar enforces the actual temporal structure on read and write;
 * stronger knowledge-level constraints can replace this one object without
 * changing the adapter.
 */
const alwaysAcceptingConstraint: EverythingObject = nodeToObject({
    type: NodeType.Function,
    body: nodeToObject({
        type: NodeType.Function,
        body: nodeToObject({
            type: NodeType.Literal,
            object: Atom.True,
            rest: [],
        }),
        parameterName: undefined,
        rest: [],
    }),
    parameterName: undefined,
    rest: [],
});

const propertyConstructorDeclaration = (): EverythingObject =>
    construction(Atom.PropertyConstructor, alwaysAcceptingConstraint);

export type CalendarRequirement = {
    readonly atom: AtomType;
    /**
     * A human-readable name for issue messages and the optional label property.
     */
    readonly name: string;
    readonly requiredProperties: readonly EverythingObject[];
};

/**
 * The required declarations of the calendar model.
 *
 * The same data drives validation and repair.
 */
export const calendarRequirements: readonly CalendarRequirement[] = [
    {
        atom: CalendarAtom.StartsAt,
        name: "starts_at",
        requiredProperties: [propertyConstructorDeclaration()],
    },
    {
        atom: CalendarAtom.EndsAt,
        name: "ends_at",
        requiredProperties: [propertyConstructorDeclaration()],
    },
    {
        atom: CalendarAtom.DateTimeUnix,
        name: "datetime_unix",
        requiredProperties: [propertyConstructorDeclaration()],
    },
    {
        atom: CalendarAtom.DurationSeconds,
        name: "duration_seconds",
        requiredProperties: [propertyConstructorDeclaration()],
    },
];

export namespace CalendarModelIssueKind {
    export const Missing = Symbol();
    export const Incompatible = Symbol();
}

export type CalendarModelIssueKind =
    | typeof CalendarModelIssueKind.Missing
    | typeof CalendarModelIssueKind.Incompatible;

export type CalendarModelIssue = {
    readonly kind: CalendarModelIssueKind;
    readonly atom: AtomType;
    readonly atomName: string;
    readonly propertyName: string;
};

export namespace CalendarModelValidation {
    export const Valid = Symbol();
    export const Invalid = Symbol();
}

export type CalendarModelValidation =
    | {readonly kind: typeof CalendarModelValidation.Valid}
    | {
          readonly kind: typeof CalendarModelValidation.Invalid;
          readonly issues: readonly CalendarModelIssue[];
      };

const isPropertyConstructorDeclaration = (
    property: EverythingObject,
): boolean =>
    property.type === ObjectType.Construction
    && property.constructor.type === ObjectType.Atom
    && property.constructor.value === Atom.PropertyConstructor.value;

const issuesFor = (
    requirement: CalendarRequirement,
    properties: readonly EverythingObject[],
): CalendarModelIssue[] => {
    const required = requirement.requiredProperties;
    const declarations = properties.filter(isPropertyConstructorDeclaration);
    const issues: CalendarModelIssue[] = [];

    for (const expected of required) {
        const exact = declarations.find(property =>
            objectsEqual(property, expected),
        );

        if (exact !== undefined) continue;

        issues.push({
            kind:
                declarations.length === 0
                    ? CalendarModelIssueKind.Missing
                    : CalendarModelIssueKind.Incompatible,
            atom: requirement.atom,
            atomName: requirement.name,
            propertyName: "property_constructor",
        });

        break;
    }

    if (
        declarations.some(
            declaration =>
                !required.some(expected => objectsEqual(declaration, expected)),
        )
        && !issues.some(
            issue => issue.kind === CalendarModelIssueKind.Incompatible,
        )
        && required.every(expected =>
            declarations.some(declaration =>
                objectsEqual(declaration, expected),
            ),
        )
    ) {
        issues.push({
            kind: CalendarModelIssueKind.Incompatible,
            atom: requirement.atom,
            atomName: requirement.name,
            propertyName: "property_constructor",
        });
    }

    return issues;
};

/**
 * Checks that every fixed calendar atom carries the required declarations.
 *
 * Returns a {@link RequestFailure} only when the server could not answer; a
 * knowledge base without a model is a successful validation with an invalid
 * verdict.
 */
export const validateCalendarModel = async (
    client: ConnectionClient,
): Promise<CalendarModelValidation | RequestFailure> => {
    const propertyLists = await Promise.all(
        calendarRequirements.map(requirement =>
            client.propertiesOfObject(requirement.atom),
        ),
    );

    const issues: CalendarModelIssue[] = [];

    for (let index = 0; index < calendarRequirements.length; index += 1) {
        const properties = propertyLists[index];
        const requirement = calendarRequirements[index];

        // Proven unreachable: both arrays are created from the same list.
        if (properties === undefined || requirement === undefined) continue;

        if (isRequestFailure(properties)) return properties;

        issues.push(...issuesFor(requirement, properties));
    }

    return issues.length === 0
        ? {kind: CalendarModelValidation.Valid}
        : {kind: CalendarModelValidation.Invalid, issues};
};

const nameProperty = (value: string): EverythingObject =>
    construction(Atom.Name, {type: ObjectType.Text, text: value});

/**
 * Whether the optional `name` profile is usable in this knowledge base.
 *
 * Label properties are a convenience, not part of the model identity, so a
 * failure to answer this query only skips them.
 */
const hasNameProfile = async (client: ConnectionClient): Promise<boolean> => {
    const properties = await client.propertiesOfObject(Atom.Name);

    return (
        !isRequestFailure(properties)
        && properties.some(isPropertyConstructorDeclaration)
    );
};

/**
 * Sets up or repairs the calendar model.
 *
 * Missing declarations are added; incompatible declarations are removed and
 * replaced. Every requirement is one `changeStatements` call, and the function
 * is idempotent: a second run produces no further changes. Event atoms and
 * unrelated atoms are never touched.
 */
export const repairCalendarModel = async (
    client: ConnectionClient,
): Promise<void | RequestFailure> => {
    const withNames = await hasNameProfile(client);

    for (const requirement of calendarRequirements) {
        const properties = await client.propertiesOfObject(requirement.atom);

        if (isRequestFailure(properties)) return properties;

        const declarations = properties.filter(
            isPropertyConstructorDeclaration,
        );
        const remove = declarations.filter(
            declaration =>
                !requirement.requiredProperties.some(expected =>
                    objectsEqual(declaration, expected),
                ),
        );
        const add = requirement.requiredProperties.filter(
            expected =>
                !declarations.some(declaration =>
                    objectsEqual(declaration, expected),
                ),
        );

        if (withNames) {
            const label = nameProperty(requirement.name);
            const hasLabel = properties.some(property =>
                objectsEqual(property, label),
            );

            if (!hasLabel) add.push(label);
        }

        if (add.length === 0 && remove.length === 0) continue;

        const failure = await client.changeStatements(requirement.atom, {
            add,
            remove,
        });

        if (isRequestFailure(failure)) return failure;
    }
};
