import type {EverythingObject} from "@/model";

/**
 * Computes the row layout width of an object, used for the recursive width
 * calculation.
 */
export type ObjectWidthInPixels = (object: EverythingObject) => number;
