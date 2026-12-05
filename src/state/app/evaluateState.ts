import {createContext, useContext} from "solid-js";

import {ObjectType, type EverythingObject} from "@/model";
import {nodeToObject, NodeType} from "@/model/nodes";
import {ObjectHistory} from "@/ui/objects/history";

/**
 * An initial expression that makes it obvious what evaluating does: `1 + 1`.
 */
const createInitialObject = (): EverythingObject =>
    nodeToObject({
        type: NodeType.Plus,
        first: nodeToObject({
            type: NodeType.Literal,
            object: {type: ObjectType.Integer, value: 1n},
            rest: [],
        }),
        second: nodeToObject({
            type: NodeType.Literal,
            object: {type: ObjectType.Integer, value: 1n},
            rest: [],
        }),
        rest: [],
    });

/**
 * Creates the object, undo/redo history and selection of the evaluate tab.
 *
 * `ObjectHistory` already enforces its own invariants and keeps a selection per
 * entry. This module only gives it a stable lifetime across tab changes; it is
 * runtime-only and owns its own signals.
 */
export const createInitialEvaluateHistory = (): ObjectHistory =>
    new ObjectHistory([createInitialObject()]);

export const EvaluateHistoryContext = createContext<ObjectHistory>();

export const useEvaluateHistory = () => useContext(EvaluateHistoryContext);
