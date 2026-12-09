import type {EverythingObject} from "@/model";
import {TabPageKind} from "@/state/common";

import {EvaluateRuntime} from "./evaluateRuntime";

/**
 * The evaluate variant of an open tab page.
 *
 * The runtime belongs to the tab page, so it survives switching to another page
 * and is released when the tab page is closed.
 */
export type EvaluateTabPage = {
    readonly kind: typeof TabPageKind.Evaluate;
    readonly connectionKey: string;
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
    connectionKey: string,
    initialObject: EverythingObject,
): OpenTabPage => ({
    kind: TabPageKind.Evaluate,
    connectionKey,
    runtime: new EvaluateRuntime(initialObject),
});
