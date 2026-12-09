import type {EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";
import {generateId, type Id} from "@/state/id";

import type {ConnectionId} from "./connection";
import {EvaluateRuntime} from "./evaluateRuntime";

export type TabPageId = Id;

/**
 * The evaluate variant of an open tab page.
 *
 * The runtime belongs to the tab page, so it survives switching to another page
 * and is released when the tab page is closed.
 */
export type EvaluateTabPage = {
    readonly id: TabPageId;
    readonly kind: typeof TabPageKind.Evaluate;
    readonly connectionId: ConnectionId;
    readonly runtime: EvaluateRuntime;
};

/**
 * One open tab page.
 *
 * This is a discriminated union: a new tab page kind adds a member instead of
 * adding an optional field to an existing one.
 */
export type OpenTabPage = EvaluateTabPage;

export const createEvaluateTabPage = (
    connectionId: ConnectionId,
    initialObject: EverythingObject,
    id: TabPageId = generateId(),
): OpenTabPage => ({
    id,
    kind: TabPageKind.Evaluate,
    connectionId,
    runtime: new EvaluateRuntime(initialObject),
});
