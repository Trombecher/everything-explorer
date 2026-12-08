/**
 * Asserts that a value from an exhaustiveness-checked union is unreachable.
 *
 * Use this as the final `default` arm of a `switch` over a discriminated union.
 * Adding a variant is then a compile error at the call site, and a violation at
 * runtime can only come from a bug, so the thrown message names the invariant.
 */
export const assertNever = (value: never): never => {
    // The parameter type is `never`, which by definition has no values, so a
    // reachable call proves that the caller's exhaustiveness check is wrong.
    throw new Error(
        `there is a bug in the code; invariant \`a value of type never is never reached\` is violated: ${String(
            value,
        )}`,
    );
};

/**
 * Formats an unknown thrown value for display to the user.
 *
 * The technical detail is preserved; callers decide how to present it next to a
 * translated message.
 */
export const errorMessage = (error: unknown): string =>
    error instanceof Error ? error.message : String(error);

/**
 * Narrows an unknown value to a plain record.
 *
 * Arrays are excluded because an array is not a string-keyed record of unknown
 * values: it has a numeric index signature and methods, so treating it as a
 * record would be a lie about its shape.
 */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

export type DeepReadonly<T> = T extends (...args: any[]) => any
    ? T
    : T extends Date | RegExp
      ? T
      : T extends Map<infer K, infer V>
        ? ReadonlyMap<DeepReadonly<K>, DeepReadonly<V>>
        : T extends Set<infer U>
          ? ReadonlySet<DeepReadonly<U>>
          : T extends Promise<infer U>
            ? Promise<DeepReadonly<U>>
            : T extends readonly unknown[]
              ? {readonly [K in keyof T]: DeepReadonly<T[K]>}
              : T extends object
                ? {readonly [K in keyof T]: DeepReadonly<T[K]>}
                : T;

/**
 * Narrows a discriminated union value by checking its type variant.
 *
 * This is a type-safe variant guard that checks if an object with a `type`
 * property matches a specific variant, and returns the object with narrowed
 * type if it does.
 *
 * When the value's `type` discriminant equals the given variant, the object is
 * returned with its type narrowed to that variant so its variant-specific
 * payload is accessible. If the discriminants differ, `undefined` is returned,
 * so callers should narrow with a truthiness check.
 *
 * @typeParam O - The object type, must have a `type` property
 * @typeParam T - The specific variant type to check for (inferred from valid
 *   type values of O)
 * @param obj - The object to narrow, which has a discriminant `type` property
 * @param variant - The variant type to check for
 * @returns The object narrowed to the specific variant type, or `undefined` if
 *   the type doesn't match
 */
export const variant = <O extends {type: unknown}, T extends O["type"]>(
    obj: O,
    variant: T,
): (O & {type: T}) | undefined => {
    if (obj.type === variant) {
        // The discriminant equality check `obj.type === variant` proves that
        // `obj` is in the `type: T` branch of the union, so this narrowing cast
        // is sound.
        return obj as O & {type: T};
    }
    return undefined;
};
