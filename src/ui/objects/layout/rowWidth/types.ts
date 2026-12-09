import type {EverythingObject} from "@/model";

/**
 * Computes the row layout width of an object, including the `objectToBlock`
 * canonicalization of the recursive width calculation.
 */
export type ObjectWidthInPixels = (object: EverythingObject) => number;
