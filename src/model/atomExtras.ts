import {ObjectType} from ".";
import type {Atom} from "./atoms";

/**
 * Atoms that the frontend uses but that the Everything backend does not
 * declare.
 *
 * The generated module `atoms.ts` spreads these into the `Atom` object.
 */
export const frontendAtoms = {
    /**
     * The property constructor for the names of an atom.
     */
    Name: {
        type: ObjectType.Atom,
        value: 2168675532473521068209426099129078617n,
    },
    /**
     * Annotation on function nodes that names their parameter.
     */
    ParameterName: {
        type: ObjectType.Atom,
        value: 2169830255009180635251211412954087391n,
    },
} as const satisfies Record<string, Atom>;
