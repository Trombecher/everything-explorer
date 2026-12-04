---
name: SolidJS Reactivity
description:
    Write and review SolidJS 2.0 reactivity: state, derived values, effects,
    stores, async boundaries, and staged writes.
---

# SolidJS Reactivity (Solid 2.0)

This project runs on **Solid 2.0**: `solid-js` 2.0, `@solidjs/web` for the DOM
renderer and DOM JSX types, and `@solidjs/vite-plugin` (with
`"jsxImportSource": "@solidjs/web"`). The rules below describe the Solid 2
model, not the v1 compatibility shape. All paths are relative to the repository
root.

The short version: **an effect is the last step of the reactive graph**, where a
settled value leaves Solid and drives something Solid does not own. If a value
is merely copied from one reactive place to another, it is derived state and
does not need an effect. In Solid 2 an effect also separates a tracked
**compute** phase from an untracked **effect** phase.

## Ground rules

1. **State is a signal or a store.** Writable values live in `AppState` (see
   `src/state/app`) or in a component when they are genuinely local to it.
2. **Derived values are derived, not copied.** A value that can be computed from
   other reactive state is a plain accessor or a `createMemo`, never a second
   signal kept in step by an effect. For writable derived state use the function
   form `createSignal(fn)`.
3. **`createEffect(compute, effect)` only at an imperative boundary**: a settled
   reactive value drives the DOM, Tauri IPC, HTTP/WebSocket, `localStorage`, or
   a third-party widget. All reactive reads belong in `compute`; all writes,
   I/O, DOM work, and cleanup belong in `effect`.
4. **Interactions do their work where they happen.** A click or key press knows
   what happened and has the current values in hand; do not set a flag for an
   effect to observe.
5. **Runtime state that must outlive a component belongs in `AppState`.** Do not
   keep a local copy and mirror it back and forth.
6. **One-shot commands are callbacks, not state.** Focus, scroll, a toast, a
   "reload now" request: call the consumer directly or use a registry. A signal
   that is set and immediately cleared again is an event bus in disguise.
7. **Async data is read where it is rendered.** Async memos are read in JSX
   under a `<Loading>` boundary, or use `loadingValue` when the UI expects
   `value | undefined`. Do not copy a request result into a signal from an
   effect.
8. **Knowledge-base state is scoped to the connection.** Shared caches that
   depend on the active knowledge base live in a context created at the root,
   not in a module global, and the data records which connection it belongs to.
   A connection change must make old entries inert without a reset watcher.
9. **Never read a value right after writing it in the same synchronous flow.**
   Solid 2 stages writes to the next microtask. Derive the value instead, or
   call `flush()` at an imperative boundary. See
   [Staged writes](#staged-writes).

## What to use when

| Situation                                            | Use                                                                     |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| Writable state owned by a feature                    | `createSignal` / `AppState` signal / store                              |
| Value derived from state and read in JSX             | plain accessor or `createMemo`                                          |
| Writable derived value                               | `createSignal(fn)` (function form)                                      |
| State reset on a known event (connect, close, click) | do it in the event handler or setter                                    |
| "When X changes, do Y" without reading X in Y        | `createEffect(() => X, () => Y)` or `createReaction`                    |
| DOM, IPC, network, storage, third-party widget       | `createEffect(compute, effect)`                                         |
| Async request/result                                 | `createMemo(async () => ...)`, read under `<Loading>`                   |
| Async value that must not suspend                    | memo with `{loadingValue: undefined}`                                   |
| Is a changed answer still in flight?                 | `isPending(memo)`                                                       |
| Imperative re-fetch                                  | `refresh(source)` (+ `affects(target)` if it should present as pending) |
| Mutation that crosses an async gap                   | `action` + `createOptimistic` / `createOptimisticStore`                 |
| Value that must survive a tab switch                 | runtime signal on `AppState`                                            |

## The primitives in Solid 2

- **`createSignal`** — plain signal. The setter accepts a value or an updater
  `(prev) => next`. The function form `createSignal(fn)` is a writable derived
  signal: `fn` recomputes like a memo, while the setter can override the value
  locally until the next recompute.
- **`createMemo`** — derived value. The compute receives `prev` (undefined on
  the first run). The second argument is now an options object, not an
  `initialValue`. It may be async; async memos remember their last settled
  answer while a new one is in flight, and reads can suspend. It accepts
  `{loadingValue}` to declare a non-suspending placeholder.
- **`createEffect(compute, effect, options?)`** — split tracked compute and
  untracked effect. `compute` must be free of application writes; `effect`
  receives the computed value and may return cleanup. `{defer: true}` skips the
  initial execution until the first change. The effect bundle `{effect, error}`
  replaces `onError`/`catchError`.
- **`createTrackedEffect(fn)`** — one tracked callback when the split shape does
  not fit. It and `onSettled` cannot create nested primitives.
- **`createReaction(onInvalidate)`** — tracks dependencies once per `track()`
  call and runs the callback untracked. Still valid.
- **`onSettled(cb)`** — replaces `onMount`. It runs after the tree settles and
  returns cleanup from its callback.
- **`onCleanup(cb)`** — still valid at an owned, non-effect scope.
- **`flush(fn?)`** — drains the staged write queue synchronously. Only for
  imperative boundaries (event handlers); never call it inside an action
  transaction or an effect callback.
- **`action(fn)`** — generator/async generator for imperative workflows whose
  writes cross an async gap. Writes to ordinary state stay held by the
  transaction; optimistic writes are visible and revert on failure. Invoke from
  event handlers, never from a component/computation body.
- **`createStore`** — from `solid-js`. The setter receives a mutable **draft**:
  `setState(draft => { draft.user.name = "Ada"; })`. It takes no path arguments.
  Returning a value from the callback replaces/diffs the top level. `reconcile`
  now runs against the selected draft:
  `setState(draft => { reconcile(serverTodos, "id")(draft.todos); })`.
- **Store utilities** — `snapshot(store)` replaces `unwrap(store)`;
  `merge(props, defaults)` replaces `mergeProps` (an explicit `undefined`
  overrides); `omit(props, "a", "b")` replaces `splitProps`; `createProjection`
  replaces selector-shaped `createSelector`; `deep(store)` subscribes an effect
  to every nested property.
- **`from(source)`** — returns an async iterable for a computation to consume:
  `createMemo(() => from(source))`. It accepts a subscribe function, an
  Observable, or an async iterable.
- **Removed:** `createComputed`, `createResource`, `Suspense`, `ErrorBoundary`,
  `SuspenseList`, `batch`, `on`, `onMount`, `produce`, `createMutable`,
  `modifyMutable`, `createSelector`, `indexArray`, `splitProps`, `mergeProps`,
  `unwrap`, `observable`, `Dynamic`, `startTransition`, `useTransition`,
  `resetErrorBoundaries`, `enableScheduling`, `writeSignal`. Their replacements
  are in the tables below.

## Removed API → replacement

| Solid 1                           | Solid 2                                                                                       |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| `createComputed`                  | `createMemo`, split `createEffect`, or `createSignal(fn)`                                     |
| `batch`                           | rely on default batching; `flush()` only to observe                                           |
| `on(deps, fn)`                    | compute phase `() => deps`, effect `deps => fn(deps)`                                         |
| `onMount`                         | `onSettled` (return cleanup)                                                                  |
| `onError` / `catchError`          | `<Errored>` or the effect bundle `{effect, error}`                                            |
| `createResource`                  | `createMemo(async () => ...)` + `<Loading>`                                                   |
| `Suspense`                        | `<Loading>`                                                                                   |
| `ErrorBoundary`                   | `<Errored>` (fallback receives an error accessor)                                             |
| `SuspenseList`                    | `<Reveal>`                                                                                    |
| `Index`                           | `<For keyed={false}>` (item accessor, stable number index)                                    |
| `Context.Provider`                | `<Context value={...}>`                                                                       |
| `Dynamic` / `createDynamic`       | `dynamicComponent` (component-only) / `dynamic` (`@solidjs/web`, tag names)                   |
| `splitProps`                      | `omit`                                                                                        |
| `mergeProps`                      | `merge`                                                                                       |
| `unwrap(store)`                   | `snapshot(store)`                                                                             |
| `createSelector`                  | `createProjection` or function-form `createStore`                                             |
| `createDeferred` (idle deferral)  | same name, now an async memo that keeps its last answer; move scheduling policy outside Solid |
| `observable`                      | push changes from a split `createEffect`                                                      |
| `.loading` on a resource          | `<Loading>` for first load, `isPending(memo)` for refetch                                     |
| `.error` on a resource            | `<Errored>`                                                                                   |
| `.latest` on a resource           | a plain read (async memos keep their last answer)                                             |
| `refetch()`                       | `refresh(source)`                                                                             |
| `mutate()`                        | `action` + `createOptimistic`                                                                 |
| `startTransition`/`useTransition` | default async hold + `isPending`                                                              |

## Effects

```ts
createEffect(
    () => title(), // compute: reactive reads only
    title => {
        document.title = title; // effect: untracked, may write
    },
);
```

Rules:

- Only `compute` tracks. A read that appears only in `effect` will not
  re-trigger the effect.
- `effect` is the place for signal/store writes, DOM work, network/IPC, and
  logging. Return cleanup from `effect`, not `onCleanup`.
- A write to a source that the same effect tracks is a loop. Derive the value
  with a memo instead.
- `{defer: true}` skips the first run. Use it when another effect or the
  component's initial data already established the baseline.
- The effect's first run is queued; it is not a synchronous render.
- Do not call `flush()` inside an effect callback or an action transaction.

### Effect-based sync anti-patterns

```ts
// Do not: two sources of truth, one update behind.
const [text, setText] = createSignal("");
createEffect(
    () => props.value,
    value => setText(value),
);

// Do: derive it where it is read.
const text = () => props.value;
```

```ts
// Do not: a flag that an effect observes.
const [open, setOpen] = createSignal(false);
createEffect(
    () => open(),
    isOpen => {
        if (isOpen) setFields("");
    },
);

// Do: work in the handler that caused it.
const openDialog = () => {
    setFields("");
    setOpen(true);
};
```

The copy shape is diagnosed as `EFFECT_RELAY_TEAR`; an effect that writes a
source it reads is `EFFECT_WRITES_OWN_SOURCE`. Writes from component bodies and
memo computations are rejected in development as
`REACTIVE_WRITE_IN_OWNED_SCOPE`.

## Staged writes

Ordinary signal and store writes commit on the next microtask:

```ts
setCount(1);
count(); // still the old value
flush();
count(); // 1
```

Consequences and fixes:

- **Read-after-write is a bug.** Compute the value directly or restructure the
  flow. Example: after `setPath(path)`, do not call an accessor that reads the
  path again before `flush()`.
- **`flush()` at imperative boundaries only.** Event handlers may flush when
  they must observe the new state or DOM synchronously. Examples in this repo:
  selection focus (`src/ui/objects/selection.ts`), undo/redo focus
  (`src/ui/objects/undoRedoKeys.ts`), and Escape-then-blur field handlers
  (`ParameterNameField`, `ByteView`, `CharacterView`, `BigIntTextField`).
- **Do not add defensive flushes.** Only flush where a synchronous read actually
  follows the write.
- **Deferred effect + staged reset.** If a component mounts with already
  resolved async data and one effect resets history from that data while a
  second effect syncs the history, the second effect's initial compute can still
  see the pre-reset value. Mark the syncing effect `{defer: true}` (see
  `createPropertySync`).

## Stores

- `createStore` comes from `solid-js`; there is no `solid-js/store` subpath. The
  setter type is `StoreSetter<T> = (state: T) => T | void`.
- Mutate the draft. Removing a key is `delete draft.key`; ranges and filters
  become ordinary loops.
- `reconcile` again takes the target and runs against the draft.
- `snapshot(store)` for serialization or external code; `deep(store)` inside an
  effect compute when the effect must subscribe to every nested property.
- Store writes are staged exactly like signal writes, so the read-after-write
  rule applies.
- Do not nest accessors inside a store; store properties are plain values.

## Async reactivity

Solid 2 makes async data part of the reactive graph. An async computation holds
its input update until the new answer arrives, and everything else in the same
update waits with it. This is a behavior change from Solid 1 resources; choose
the refetch behavior per fetch.

### The patterns

```tsx
// Suspending: first load shows the boundary fallback; the old content stays
// visible during a later reload.
const user = createMemo(() => fetchUser(userId()));
<Loading fallback={<UserSkeleton />}>
    <UserProfile user={user()} />
</Loading>;
```

```tsx
// Show the fallback again when the subject changes.
<Loading on={userId()} fallback={<UserSkeleton />}>
    <UserProfile user={user()} />
</Loading>
```

```ts
// Non-suspending: keeps the Solid 1 `value | undefined` read shape.
const names = createMemo(async () => fetchNames(atom()), {
    loadingValue: undefined,
});

// `isPending` is false during the first flight when `loadingValue` is declared,
// and true while a changed answer is in flight.
if (isPending(names)) return undefined;
const loaded = names();
```

Key rules:

- **A `<Loading>` boundary only owns reads in a tracking scope.** Reading an
  async memo in JSX, a memo, or an effect compute works. Reading it only through
  an accessor that a child/effect defers is an untracked pending read:
  `PENDING_ASYNC_UNTRACKED_READ`. If a child component only stores the accessor
  for an effect, force a tracked read first, for example
  `<Show when={memo()}>{value => <Child value={value()} />}</Show>` inside the
  boundary. See `src/ui/tabs/things/properties/PropertiesPanel.tsx`.
- **`Show when={array}` gates on availability, not emptiness.** `[]` is truthy;
  add a separate `length > 0` check for an empty state.
- `<Loading on={...}>` receives **values**, not an accessor: `on={route()}` or
  `on={[query(), page()]}`. Passing a function warns `LOADING_ON_ACCESSOR`.
- `loadingValue` / `seedLoadingValue` prevent first-flight suspension and keep
  `isPending` false until the first real answer. Use them when the UI already
  handles `undefined` or a seed shape.
- `Errored`'s fallback receives an error accessor, so read it with `error()`.
- `latest(source)` is for imperative code that must inspect an in-flight value;
  a plain read already returns the last settled answer.
- `refresh(source)` re-asks without making `isPending` true; call
  `affects(target)` in the surrounding action when the reload should present as
  pending.
- Remove `startTransition`/`useTransition`; the default hold plus `isPending`
  covers them.
- For mutations, use `action` and `createOptimisticStore`/`createOptimistic`. Do
  not call `flush()` inside the action.

## Boundaries and control flow

- `<Loading>` replaces `Suspense`; `<Errored>` replaces `ErrorBoundary`;
  `<Reveal>` replaces `SuspenseList`.
- `<For keyed={false}>` replaces `Index`: the item is an accessor and the index
  is a stable plain number.
- `<Show when={value}>` passes an accessor to its function child, as before.
  `Switch`/`Match` are unchanged.
- `<Context value={value}>` replaces `<Context.Provider value={value}>`.
- `dynamicComponent(() => component)` is the component-only dynamic mount;
  `dynamic` from `@solidjs/web` is for a source that may be a tag name. Create
  the component once outside JSX, not inside a reactive expression.
- Solid 2's `useContext` throws `ContextNotFoundError` when a context has no
  provider and no default. Optional contexts must be created with a default, for
  example `createContext(false)` or `createContext(() => undefined)`, instead of
  handling `undefined` after the fact.

## JSX forms

- `class` accepts a string, an object, or a nested array. Object keys may hold
  several space-separated class names. This replaces `classList`.
- DOM attributes are lowercase: `tabindex`, `readonly`, `autocomplete`,
  `spellcheck`, `contenteditable`. `tabIndex` is a type error.
- ARIA pseudo-booleans are the literal union `"true" | "false"`, not booleans.
  `aria-expanded={open()}` is a type error; use
  `aria-expanded={open() ? "true" : "false"}`.
- Event props are camelCase (`onClick`, `onKeyDown`). A lowercase `onclick`
  compiles as a plain attribute and warns `LOWERCASE_EVENT_ATTRIBUTE`.
- `use:`, `on:`, `oncapture:`, `attr:`, `bool:`, `classList`, and `/*@once*/`
  are removed. Use `ref` callbacks, camelCase event props, standard attributes,
  `class` objects/arrays, and `untrack` for one-time reads.
- `omit(props, "a", "b")` returns a live reactive view of the rest props. Do not
  destructure it; read the omitted keys from `props` and spread the result.
- DOM JSX types (`JSX`, `JSX.HTMLAttributes`, etc.) come from `@solidjs/web`.
  Renderer-neutral `Component`, `ComponentProps`, and `Element` come from
  `solid-js`; `JSXElement` no longer exists.

## Project patterns

- **`AppState` composition** (`src/state/app`): feature modules expose accessors
  and guarded setters. Persisted fields go through `store.commit(draft => ...)`;
  runtime signals (panel widths, layout options, atom search text) stay in
  `AppState` so they survive tab changes. Derived members (for example
  `preferences.language()`) are plain functions, not signals.
- **Persistence** (`src/Root.tsx`, `src/ui/App.tsx`): writing app state to Tauri
  IPC or `localStorage`, applying the theme to the DOM, and applying the theme
  setting in the backend are legitimate split effects:
  `createEffect(() => serializeAppState(appState.state), state => ...)`.
- **Properties view** (`src/ui/tabs/things/properties`): the panel creates the
  suspending `properties` memo;
  `<Loading on={[selectedAtom, connectionClient()]}>` owns it and
  `<Show when={properties()}>` supplies the tracking-scope read.
  `PropertiesContent` mounts with the resolved array, and `createPropertySync`
  receives it as an accessor. The history-reset effect runs first; the network
  sync effect uses `{defer: true}` so it never syncs the pre-reset empty
  history.
- **Atom list** (`src/ui/tabs/things/createAtomList.ts`, `ThingsView.tsx`):
  async memo with no `loadingValue`, read inside
  `<Loading on={connectionClient()}>`. A failed fetch keeps the previous list
  (`previous ?? []`).
- **Atom names** (`src/ui/objects/createAtomName.ts`): async memo with
  `{loadingValue: undefined}` and an `isPending(names)` guard so a previous
  atom's names are never shown while a changed answer is in flight; errors
  resolve to `undefined`. `AtomView` writes the shared cache from an effect, not
  a computation.
- **Domain caches** (`src/ui/objects/atomNames.ts`): a store created at the root
  context, never a module global. Entries remember the connection client and are
  ignored after a change. `setName` uses the draft setter and an `untrack`ed
  unchanged check.
- **Scalar fields** (`ParameterNameField`, `TextView`, `ByteView`,
  `CharacterView`, `BigIntTextField`): the effect computes
  `{editing, formatted}` and only resets text/invalid when not editing. Escape
  resets the text and `flush()`es before `blur()` so the blur handler does not
  commit stale input.
- **Selection and focus** (`src/ui/objects/selection.ts`,
  `src/ui/objects/focus.ts`): selection paths are state; a focus request is a
  command. Path writes are followed by `flush()` before `requestFocus()` reads
  the new path. The focus consumer is one effect per rendered tree; an
  unconsumed request expires in a microtask. Never create one effect per
  rendered node for a global request.
- **Contexts** (`src/ui/objects/ObjectView.tsx`,
  `src/ui/objects/enclosingFunctions.ts`): optional contexts carry a default
  (`ObjectViewPreviewContext` → `false`, `EnclosingFunctionsContext` → an empty
  accessor) because Solid 2 throws instead of returning `undefined` when a
  provider is missing.
- **Reuse components** (`src/ui/reuse`): `class` arrays/objects instead of
  `classList`, `omit` instead of `splitProps`.
- **UI libraries**: Kobalte is `@kobalte/core` 2.0 (subpath imports unchanged);
  icons are `@lucide/solid/icons/<name>`, imported per icon, never from a
  barrel.

## Review checklist

- Does every `createEffect` drive something outside Solid (DOM, IPC, network,
  storage, third-party)? If not, move it earlier in the reactive sequence.
- Does the effect have a pure compute phase and an untracked effect phase? Are
  writes only in the effect phase?
- Is any signal written from an effect where a memo, accessor, or async memo
  could provide the value?
- Is an interaction routed through a flag that an effect observes?
- Does a component copy props into a signal and keep them in step with an
  effect? Derive it, or lift the state so there is one owner.
- Is the same information represented twice (`searchText` and `selectedId`,
  `open` and `reset fields`)? Collapse it to one representation.
- Is a value read synchronously right after a write? Derive it or use `flush()`
  at a genuine imperative boundary.
- Does an effect subscribe every rendered node to one global request? That is
  O(n) work per interaction; use one consumer.
- Are derived write-backs guarded with an identity/equality check, and do they
  avoid reading their own output?
- Is an async read inside `<Loading>` performed in a tracking scope? Is a
  non-suspending read using `loadingValue` and guarded with `isPending`?
- Does a newly created syncing effect run before an async reset has committed?
  Consider `{defer: true}`.
- Does any reset depend on the order of effects? Move it into an event.
- Are optional contexts created with a default?
- Is cache state that depends on the knowledge base scoped to the connection and
  created at the root instead of in a module global?

## Common mistakes

- `createEffect(() => setDerived(source()))` → use a memo or accessor.
- `createEffect(fn)` with one argument → `MISSING_EFFECT_FN`; split it.
- `createEffect(() => { if (props.open) setText(""); })` → reset in the open
  handler or `onOpenChange`.
- `setX(v); if (x() === v) ...` → the read is staged; derive or `flush()`.
- `setPath(p); requestFocus()` where `requestFocus` reads the path → `flush()`
  between the two.
- `setText(""); blur()` when the blur handler reads the text → `flush()` first.
- Mirroring `AppState` runtime state into a component signal and back → own the
  state in `AppState`.
- Creating an effect inside a `ref` callback for something unrelated to the
  element.
- Reading an async memo only through a deferred accessor/effect while expecting
  a `<Loading>` fallback → force a JSX read inside the boundary.
- Using `<Show when={array}>` as an emptiness check (`[]` is truthy).
- Passing `on={accessor}` to `<Loading>` instead of `on={accessor()}`.
- Writing a whole store map for every atom name → invalidates all object views.
- `tabIndex`, boolean `aria-expanded`, `classList`, `splitProps`, or
  `<Ctx.Provider>` in new Solid 2 code.

## Tooling and verification

- After a dependency change, restart the dev server and clear
  `node_modules/.vite` / `node_modules/.vite-temp`. A dev server started with
  the old `vite-plugin-solid` keeps emitting `solid-js/web` imports and fails
  with "`./web` is not exported"; a fresh server and cache fix it.
- Run `nub run fix` (codegen, oxfmt, `tsc --noEmit`, oxlint, then rustfmt and
  clippy) and `nub run build`.
- There are no frontend test files in this project (see `AGENTS.md`).
- Verify reactivity changes by exercising the affected flows in the running app:
  theme/language switch, connect/disconnect/reconnect, atom search and selection
  across tab switches, property add/remove/undo/redo and loading, dialog
  open/close/cancel, and arrow-key navigation in the evaluate and properties
  trees.
- Watch the console for Solid diagnostics and fix them rather than suppressing
  them. The ones most likely to matter here: `MISSING_EFFECT_FN`,
  `REACTIVE_WRITE_IN_OWNED_SCOPE`, `EFFECT_RELAY_TEAR`,
  `EFFECT_WRITES_OWN_SOURCE`, `STRICT_READ_UNTRACKED`,
  `PENDING_ASYNC_UNTRACKED_READ`, `ASYNC_OUTSIDE_LOADING_BOUNDARY`,
  `LOADING_ON_ACCESSOR`, `LOWERCASE_EVENT_ATTRIBUTE`, and `REACTIVITY_HALTED`.
