---
name: TypeScript Guidance
description: "Use this skill whenever writing TypeScript."
---

## Paradigm: immutable data

Use immutable data structures, like classes and objects with readonly fields and
values, wherever possible. VERY important for data that functions input and
output.

- Mark fields `readonly`, including the fields of a `props` object whose shape
  we declare. Use `readonly T[]` (or `ReadonlyArray<T>`) and
  `Readonly<Record<...>>` for collections in parameters and return types, even
  when current callers do not mutate them.
- Never expose an internal mutable array or object.
- Reuse unchanged children when updating an immutable value; rebuilding
  everything breaks identity for downstream consumers.
- Do not mutate function parameters or values owned by another function.
- Represent mutually exclusive states as discriminated unions, not as optional
  fields on one type.
- When a class protects invariants, keep the constructor private and expose a
  validating factory; every transition returns a new value. If a type documents
  an invariant, its constructor must enforce it (private constructor + factory);
  otherwise do not claim the invariant.
- Use `readonly`, private constructors and factories for immutability, not
  `Object.freeze`. `readonly` is compile-time only; do not rely on
  `Object.freeze` for deep immutability, and do not freeze some comparable
  values but not others.

_Local_ mutability of data structures in a function's body is allowed, since we
can reason about this data more easily and it does not escape the function. One
driving reason for local mutability is performance.

## Paradigm: total functions and throw behaviour

Synchronous code must be total, i.e. terminate eventually. This is particularly
important for functions. The function MUST terminate and MUST NOT throw for
every combination of parameter values, implicit parameters (like SolidJS
context), and environments.

### Async

Expected failures are error values, not rejections:

- An async function that can fail for an expected reason returns
  `Promise<T | ErrorValue>`.
- Promises MUST NOT reject for expected failures. Reject only for a proven bug /
  proven-unreachable invariant (see the defensive throw below).
- If a value that may fail escapes the place that handles it (another function,
  a hook/`use*`, shared state), its type MUST include the error value and
  callers MUST handle it.
- Component-local async work whose only consumer is a SolidJS `<Errored/>`
  boundary MAY reject the error value. This is the local UI exception: a
  `Promise<T | ErrorValue>` may be narrowed to `Promise<T>` by rejecting the
  error value only at the point where the result is displayed by `<Errored/>`,
  and the result must not escape that component.
- Async memos and handlers that cannot throw must resolve a descriptive error
  value (a symbol); do not resolve `undefined` and do not reject.

Never throw to validate a caller's argument. If an argument can be invalid, the
return type must include the corresponding error value. If a dependency throws
for an expected condition (parsing, I/O, `JSON.parse`), catch it at the boundary
and translate it into an error value.

Do not use `console.error` (or a silent fallback) as the handling of an expected
or impossible branch. Either assert the proven-unreachable branch with the
defensive throw below, or implement defined behaviour with an error value.
Logging is allowed inside an error boundary that also handles the error.

Prefer writing pure functions, functions that do not alter the environment; but
this is not always possible. Total-ness is more important.

If you can PROVE that an invariant is always true (and the type system does not
help you), you MAY write a defensive throw expression which throws if the
invariant is false and has the following purposes:

1. it serves as a defensive check against bad code (and bad proof reasoning) and
2. can narrow types which is beneficial to any downstream use of the data.

When writing such throw expressions, please also include a **comment** that
states the **reason** why the branch is unreachable (i.e. why the invariant
holds). The error message should name the violated invariant.

## Paradigm: error management

Use symbols to denote unique values. Use them to denote error values that have
no parameters. When checking for error values, prefer to check directly against
the error value (symbol), instead of stuff like `typeof ... === "symbol"`.

- Declare error symbols next to the function or class that produces them and
  export them with it. Name them after the concrete failure
  (`ConnectionDoesNotExist`, `InvalidPanelWidth`), not `Error` or `Failed`.
- Declare each symbol once at module scope. Never create a new `Symbol()` per
  call; identity is the discriminator.
- If a function has several failure modes, a module-local union alias keeps the
  return type readable; keep the symbols themselves next to the code.
- `undefined` means "no value exists" (a lookup miss or optional data). Do not
  use `undefined` to mean "the input was rejected" or to represent a distinct
  outcome (for example "remove this object" or "no names available"). Return a
  specific, descriptive symbol instead. This includes parser helpers that turn
  text into a typed value.
- Do not use thrown `Error` objects or string error codes for expected failures.
- Error symbols are runtime-only. Do not put them in persisted or wire data;
  serialize a stable string or numeric code instead.
- Handle every error value explicitly. Direct comparison to the symbol also
  narrows the union in the type system.
- When a caller has proved that a specific error value cannot occur, assert it
  with the defensive throw pattern above instead of silently falling back.
- Do not convert an error union into a throw at a higher layer just to simplify
  the caller. The union is the API. Only assert proven-unreachable branches.
- Use symbols for internal discriminated unions too. String discriminants are
  only for serialized wire/storage types.

### Exhaustiveness

- Every `switch`/conditional over a variant union must be exhaustive.
- Do not use a `default` branch (or a final catch-all `case`) to handle more
  than one real variant, and do not rely on fallthrough.
- List every variant explicitly. If the compiler cannot see exhaustiveness, add
  a final `default` that asserts the value is `never` (for example via an
  `assertNever(value: never)` helper), so adding a variant is a compile error.

For errors that carry data, use a discriminated union whose discriminant is a
symbol:

```ts
export namespace ParseIssue {
    export const UnexpectedToken = Symbol();
    export const OutOfRange = Symbol();
}

export type ParseIssue =
    | {readonly kind: typeof ParseIssue.UnexpectedToken; readonly token: string}
    | {readonly kind: typeof ParseIssue.OutOfRange; readonly value: number};
```

## Boundaries and untrusted data

- Type external input as `unknown` and narrow it before use.
- Validate every real boundary, including "trusted" Tauri IPC: a mismatch
  between the Rust and TypeScript API is unsoundness. Validate the result and
  throw on an invalid shape, because such a mismatch is a programming bug (a
  proven-unreachable invariant), not an expected failure.
- Validate the exact shape, not a loose supertype. For example, a bigint encoded
  as a JSON string must be validated by a decimal-string schema before
  `BigInt(...)` is called.
- Do not use `as` or `!` to silence a mismatch; use a type guard or a validating
  parser. A cast is acceptable when it is immediately justified by a runtime
  check (for example narrowing after `typeof x === "object"`, or the
  implementation of a type guard) and carries a comment explaining the check.
  Indexed-access `!` is acceptable when a preceding check (for example equal
  lengths) proves the index exists; add a comment if it is not obvious.
- Keep wire/storage types separate from internal types and translate at the
  boundary. Do not use a wire/storage type alias as the internal type.
- A parser for untrusted input returns a value or an error value; it does not
  throw for invalid data. `JSON.parse` and zod's throwing `.parse` must be
  wrapped/translated or replaced with a non-throwing parser (`safeParse`).

## Example for throw and error management

```ts
const NotANonNegativeSafeInteger = Symbol();

const factorial = (n: number): number | typeof NotANonNegativeSafeInteger => {
    if (!Number.isSafeInteger(n) || n < 0) return NotANonNegativeSafeInteger;

    if (n === 0) return 1;

    const inner = factorial(n - 1);

    if (inner === NotANonNegativeSafeInteger) {
        // Proven never to happen: `Number.isSafeInteger(n) && n >= 0 && n !== 0`
        // implies `Number.isSafeInteger(n - 1) && n - 1 >= 0`, so
        // `factorial(n - 1)` cannot return NotANonNegativeSafeInteger.

        throw new Error(
            "there is a bug in the code; invariant `Number.isSafeInteger(n - 1) && n - 1 >= 0` is violated",
        );
    }

    return n * inner;
};
```
