import {normalizeObject, type EverythingObject} from "@/model";
import type {Node} from "@/model/nodes";

export type Block = EverythingObject | Node;

/**
 * Temporary bridge for the block-based view and layout code.
 *
 * The object model now contains typed nodes directly, so rendering consumes the
 * normalized object itself. This alias and conversion remain until the view and
 * layout code use `EverythingObject` directly.
 */
export const objectToBlock = (object: EverythingObject): Block =>
    normalizeObject(object);
