/**
 * An opaque identifier for state that is identified by identity instead of
 * position or content.
 */
export type Id = string;

/**
 * Generates a new, random identifier.
 *
 * The value is never derived from a counter or a timestamp, so it is not
 * monotonic: reordering, inserting or removing entities cannot make two ids
 * comparable. Callers treat ids as opaque strings.
 */
export const generateId = (): Id => crypto.randomUUID();
