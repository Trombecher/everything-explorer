---
name: SolidJS
description:
    "Write and review SolidJS 2.0 reactivity: state, derived values, effects,
    stores, async boundaries, and staged writes."
---

This project uses Solid 2.0 (`solid-js` 2.x with `@solidjs/web`). Components run
once; there is no re-render. Read `node_modules/solid-js/CHEATSHEET.md` before
writing Solid code, especially its last section, "What changed from 1.x".

Rules that matter most:

- Props are read, never destructured: `props.name` inside JSX, a memo, or an
  effect. `function Comp({ name })` loses reactivity. Pass values, not
  accessors: `<Child count={count()} />`.
- `createEffect(compute, apply)` takes two functions. The first reads reactive
  values and returns a result; the second receives it and performs side effects.
  One argument is an error. DO TO WRITE TO A SIGNAL IN A `createEffect` APPLY
  FUNCTION! If you are tempted to do this, this indicates that the signal you
  want to write to may be transformed to a computed `createSignal` (new in
  SolidJS 2.0).
- Stores are written through the draft:
  `setStore(s => { s.user.name = "Ada" })`. There are no path setters and no
  `produce`.
- Read reactive values inside JSX, a memo, or an effect, never at the top of a
  component body.
- Do not write a signal or store from a memo, an effect's compute function, or a
  component body. Write from event handlers, `onSettled`, or actions.

### Store-backed class values

The state layer stores class instances in `createStore` values. The store wraps
the instance in a proxy: `instanceof`, getters and methods still work, but

- never destructure a method (`const {withName} = state`); it loses `this`;
- do not use private `#fields`; brand checks run on the proxy and throw;
- getters are not own properties, so they are not in `snapshot` or JSON; persist
  own `readonly` fields or serialize explicitly.

Names that no longer exist, and what to use:

- `solid-js/web` -> `@solidjs/web`; `solid-js/store` -> `solid-js`
- `Suspense` -> `Loading`; `SuspenseList` -> `Reveal`; `ErrorBoundary` ->
  `Errored`
- `mergeProps` -> `merge`; `splitProps` -> `omit`; `unwrap` -> `snapshot`;
  `onMount` -> `onSettled`
- `createResource` -> an async `createMemo` or `createStore(fn)` read under
  `<Loading>`
- `createSelector` -> `createProjection`; `createComputed` -> `createMemo` or a
  two-function `createEffect`
- `batch` -> writes batch on a microtask (`flush()` applies them now); `on()` ->
  the compute half of `createEffect`
- `startTransition` / `useTransition` -> built in; `isPending()` reports an
  in-flight change
- `Index` -> `<For keyed={false}>`; `indexArray` -> `mapArray`; `createMutable`
  -> `createStore` with draft setters
- `onError` / `catchError` -> `<Errored>` or the `error` option of
  `createEffect`
- `classList` -> `class={{ active: isActive() }}`; `use:` directives ->
  `ref={factory(args)}`
- `Context.Provider` -> `<Context value={...}>`; `equalFn` -> `isEqual`;
  `getListener` -> `getObserver`

Tooling and verification:

- The dev server autostarts the Solid diagnostics bridge. With the app open,
  `GET http://localhost:1420/__solid/diagnostics` reports status, and
  `POST {"method":"begin"}` ... `POST {"method":"end"}` captures an artifact.
  Perform the interaction between the two calls, then read the returned
  diagnostics (and `whyDidRun`/`costs`) as evidence instead of assuming the
  change is correct. Keep one app tab under test; with several, the first
  responder wins.
- Where a test runner exists, `captureArtifact` plus `expectNoDiagnostics` (and
  `assertBudget`/`expectNoSilentHolds`) from `@solidjs/diagnostics` assert the
  same evidence in CI. This repo has no frontend test files; use the live
  endpoint above.
- The upstream docs live in `node_modules`, which OpenCode does not discover on
  its own, so `opencode.json` registers their directories as skill sources. Load
  them with the `skill` tool by ID (or read the file directly) as needed:
    - `solid-2.0` — the 2.0 primer.
    - `solid-2.0-cheatsheet` — the full API cheatsheet.
    - `reactivity-diagnostics` — every diagnostic code and its repair.
    - `agent-loops` — the capture, budget and attribution loops. Read the
      matching loop before a non-trivial verification: generation/codes,
      budgets, why-did-it-run, holds/responsiveness, or SSR.
    - `server-components` — server components and slots.
- A console warning with a bracketed code, such as
  `[REACTIVE_WRITE_IN_OWNED_SCOPE]`, is a defect. Look it up in the repair
  guide; do not suppress it.
- Lint with `eslint-plugin-solid/configs/v2` (or `v2-strict`).
- Docs: https://docs.solidjs.com/llms.txt; append `.md` to any page URL for its
  Markdown.
