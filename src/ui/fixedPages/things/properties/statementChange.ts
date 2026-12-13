import {objectsEqual, type EverythingObject} from "@/model";

/**
 * The statements that must be added and removed to turn one property list into
 * another.
 */
export type StatementChange = {
    readonly add: readonly EverythingObject[];
    readonly remove: readonly EverythingObject[];
};

/**
 * Computes the server-side statement diff between the synced properties and the
 * edited properties.
 *
 * The diff uses semantic equality ({@link objectsEqual}), so a
 * representation-only change — for example a raw integer composite replaced by
 * a specialized integer, or a typed node replaced by its raw composite encoding
 * — produces no statements. Genuine additions and removals are returned in the
 * order of their respective list.
 */
export const statementChange = (
    previous: readonly EverythingObject[],
    target: readonly EverythingObject[],
): StatementChange => ({
    add: target.filter(
        object => !previous.some(other => objectsEqual(other, object)),
    ),
    remove: previous.filter(
        object => !target.some(other => objectsEqual(other, object)),
    ),
});
