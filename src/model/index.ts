/**
 * The public surface of the frontend object model.
 *
 * This module is a barrel only. Model leaf modules such as `./objects`,
 * `./objectTypes`, `./integers`, and `./nodes/encode` must import each other
 * directly instead of importing this barrel, so that widening the object model
 * does not create runtime module cycles.
 */
export * from "./objectTypes";
export * from "./objects";
export * from "./normalize";
export * from "./rational";
export * from "./equality";
