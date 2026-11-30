import type {ConnectionClient} from "@/connect";
import {jsonObjectToObject} from "@/connect/wire";
import type {BaseKnowledgeAtom} from "@/generated/baseKnowledge";
import {ObjectType} from "@/model";
import type {Atom} from "@/model/atoms";

/**
 * Adds every statement of the given base knowledge to the knowledge base of the
 * given connection.
 *
 * The generated data groups the statements by subject atom, so one request per
 * subject is enough. The server ignores objects that the subject already has,
 * which makes this operation idempotent.
 */
export const addBaseKnowledge = async (
    connectionClient: ConnectionClient,
    groups: readonly BaseKnowledgeAtom[],
): Promise<void> => {
    for (const group of groups) {
        const atom: Atom = {type: ObjectType.Atom, value: BigInt(group.atom)};

        await connectionClient.changeStatements(atom, {
            add: group.objects.map(jsonObjectToObject),
            remove: [],
        });
    }
};
