# `app`: independent state modules

This folder is the app's state layer. The old mutable `AppState` and the
intermediate `InternalAppState` DTO have been removed. Persistence lives in
`../stored` and maps directly between the versioned storage format and the
classes here.

## Idea

Every class-state module exposes an immutable value class, a context, and an
accessor/setter pair. The provider creates one independent primitive per module
at the root: a signal for `ConnectionState`, and a store for the list-heavy
states.

```ts
const [connectionState, setConnectionState] = createSignal(initial);
<ConnectionStateContext
    value={signalStateHandle(connectionState, setConnectionState)}
>
    …
</ConnectionStateContext>;
```

`ConnectionState` uses a signal because its transitions always replace the whole
value. Connection changes are user-driven and rare, so coarse notification is
cheaper and simpler than mirroring the transitions into a store draft. The
store-backed modules use `createStore` so that a change to one item does not
re-run readers of the other items.

Consumers read the current value and return the next immutable value themselves:

```ts
const [state, setState] = useConnectionState();

const add = (connection: Connection) => {
    const next = state().withAddedConnection(connection);
    if (next !== ConnectionAlreadyExists) setState(() => next);
};
```

There is no store wrapper, no action object, and no hidden setter. The state
module only owns the class invariants and the context.

The class is the invariant boundary:

- A constructor is private when the class has invariants to protect.
- A static `create`/`restore` factory validates the input.
- Every change is a `with…` method that returns a new instance (`this` when the
  change is a no-op, or a module-local error symbol such as
  `ConnectionDoesNotExist` when the transition is invalid).
- The setter therefore only ever receives values that satisfy the invariants.

The store-backed classes are wrappable by Solid's store (their prototype chain
ends at `Object.prototype`), so `instanceof`, getters and methods keep working
on the store proxy. Plain stores serve the same proxy for the same backing
value, so identity comparisons and `WeakMap` keys stay stable. `ConnectionState`
is not proxied because it lives in a signal; consumers read the immutable value
itself.

## Modules

| Module                | State class       | Primitive      | Depends on  |
| --------------------- | ----------------- | -------------- | ----------- |
| `connectionState.ts`  | `ConnectionState` | `createSignal` | —           |
| `preferencesState.ts` | `Preferences`     | `createStore`  | —           |
| `clipboardState.ts`   | `Clipboard`       | `createStore`  | —           |
| `navigationState.ts`  | `Navigation`      | `createStore`  | connections |
| `atomSearchState.ts`  | `AtomSearch`      | `createStore`  | connections |
| `validationState.ts`  | `Validation`      | `createStore`  | connections |
| `layoutState.ts`      | `PanelLayout`     | `createStore`  | —           |
| `documentState.ts`    | `Documents`       | `createStore`  | connections |

`providers.tsx` is the composition root. It creates the stores and signals and
provides each context separately; it is not a global state object.

Document pane runtimes are deliberately **not** part of this layer: they live in
`src/ui/documents/documentRuntimes.ts` (see “Documents” in the derived state
section).

The browser language is runtime environment state, so it has its own signal
(`BrowserLanguageContext`) in `browserLanguage.ts` next to the preferences
store.

## Derived state

The old `AppState` reset `currentTab`, `atomsSearchText` and `validation` from
an `onConnectionChanged` callback. None of the new modules has a callback. They
derive:

- **Navigation.** `Navigation.requestedView` is what the user selected.
  `useCurrentView()` returns a memo: a knowledge-base view falls back to
  `View.Home` while disconnected and becomes visible again on reconnect. The
  requested value is never lost, so reconnecting returns to the old view.
- **Atom search.** `AtomSearch` stores one text per `connectionKey`.
  `useAtomSearchText()` reads the active connection's key and returns `""` when
  there is none. A connect/disconnect does not mutate the search state at all.
- **Validation.** `Validation` tags its snapshot with the `ConnectionClient`
  that produced it. `useValidationStatus()` only exposes the snapshot when the
  tag equals the active client. Results from an old client can never be shown
  for a new one.
- **Documents.** `Documents` keeps the open documents per `connectionKey` and
  remembers an active document per connection. `useActiveDocumentId()` derives
  the active document from the active connection key (so there is none while
  disconnected, without mutating the lists), and
  `useDocumentIdsOfActiveConnection()` returns the render list for the active
  connection. Switching connections only swaps the derived list and active id;
  it never mutates another connection's documents.

The state module owns documents, not their panes. Evaluation results, iterators,
the undo history and the result selection live in the document runtimes in
`src/ui/documents/`, keyed by document id and bound to the `ConnectionClient`
that created them. They are outside the state layer because they are
runtime-only: a client change disposes them, and none of it may be persisted.

The pure selectors (`currentViewFor`, `atomSearchTextFor`,
`validationStatusFor`, `resolvedLanguageFor`, `activeConnectionKey`) are
available for tests and non-component code. The `use…` hooks are thin
`createMemo` wrappers.

## Async operations

The state module deliberately contains no `connect`, `disconnect` or
`tryReconnectToLocalServer` helpers. Those operations need to await the Tauri
backend and then decide what the next state is; that decision belongs to the
caller. The app implements them in `src/ui/connectionOperations.ts`, which owns
the operation queue and generation counter and publishes through the same
setter:

```ts
const [state, setState] = useConnectionState();

const connect = async (connectionIndex: number) => {
    const selected = state().connections[connectionIndex];
    if (selected === undefined) return;

    const port = await backend.servePath(selected.filePath);
    const next = state().withActiveConnection(
        connectionIndex,
        new ConnectionClient(`http://localhost:${port}`),
    );

    if (next !== ConnectionDoesNotExist) setState(() => next);
};
```

The example above is the minimal caller-side flow. The app's shared operation
queue and generation counter live in `src/ui/connectionOperations.ts`, outside
the state modules, so state remains a pure immutable value layer.

## Persistence

`../stored/v1.ts` maps the v1 versioned storage format directly to and from the
classes in this folder; `../stored/v2.ts` extends it with the open documents and
is the current writer. `PersistedAppStates` is the explicit allow-list of
serialized state; runtime fields such as the active client, search text and
validation never get into it. `AppShell` (via `createEnvironmentSync` in
`src/ui/environmentSync.ts`) reads the four persisted stores and writes one
coalesced document.

The open documents are persisted in v2, but only their expressions (the document
payload). The active document, results, iterators, undo history and result
selection stay runtime-only: a restart restores the tab list and every
expression, but lands on `Home` (or `Debug` in dev) with no active document and
no results. A v1 file still loads; it has no document list, so the provider
fills in `Documents.empty()`. `Documents.restore` is the lenient reader: it
drops invalid entries, duplicate ids and documents of connections that no longer
exist. Removing a connection disposes its document runtimes and drops its
documents via `Documents.withoutConnection`.

The intended end state is one serializer per module and one effect per module
(or one coalesced effect over the allow-listed snapshots). Do **not** serialize
the store values directly: `ConnectionClient` is runtime-only and would leak
into JSON.

## Remaining issues

### 1. Index-based identity

`ConnectionState.lastUsedConnectionIndex` is an index. Inserting or removing a
connection shifts it, and every transition has to adjust it. The code does that,
but the invariant is fragile. `connectionKey` is the better identity.

Recommended next step: replace the index with a remembered `connectionKey` (or a
stable connection id) and derive the index. This also makes persistence survive
reordering.

`connectionKey` compares URIs exactly. Normalize remote URLs (for example, strip
trailing slashes) and local paths before constructing a `Connection`; the “no
duplicate URI” invariant is only as good as the normalization in front of it.

### 2. Async transitions and races

With the state module pure, every caller that performs an async operation must
re-read the state after the `await` and return a transition from the _current_
value, not from the snapshot it captured before waiting. Otherwise a removed
connection can be resurrected or a stale client can be published.

The app keeps that logic in `src/ui/connectionOperations.ts`: an operation
queue, a generation counter, key-based re-resolution after each await, and the
backend calls. It is explicitly outside the state modules and writes only
through the connection setter.

### 3. Connection identity vs client identity

Every `connect` creates a new `ConnectionClient`. That is useful for validation
(a reconnect starts from `Idle`, so a stale result cannot be shown), but it
discards runtime state that conceptually belongs to the knowledge base. That is
why `AtomSearch` keys by `connectionKey`, not by client. Choose the key per
module deliberately:

- client identity: results that must not outlive a reconnect;
- connection key: UI state that should survive a reconnect.

### 4. Store proxies and class instances

These notes apply to the store-backed classes (`Documents`, `Clipboard`, …).
`ConnectionState` is held in a signal and is never proxied.

- `instanceof` and methods work through the store proxy, but **do not
  destructure methods**: `const {withName} = state` loses `this`.
- Private `#fields` would break on the proxy (brand checks run against the
  proxy, not the backing object). The classes use `public readonly` fields.
- Do not wrap class instances in `DeepReadonly<T>`: it strips methods and
  getters in the type system, even though the runtime proxy keeps them.
- Avoid `Object.freeze` on the value object itself. The store may need a draft
  backing; freezing arrays/records that are replaced wholesale is fine.
- Getters are not own properties, so `snapshot` and JSON do not see them.
  Persisted data should be own `readonly` fields or explicit serializers.
- `ConnectionClient` is immutable. Inside `ConnectionState` it is the raw object
  created by `connect`, so identity comparisons are plain object identity. In
  the store-backed modules the plain store serves the same proxy for the same
  backing value, so identity comparisons and `WeakMap` keys stay stable there
  too. Only a projection/family store re-wraps a value from another family; if
  the client is ever kept there, key that state by `url`/`connectionKey` (or
  mark the client raw deliberately).

### 5. Structural sharing

Immutable replacement is only cheap if unchanged children keep their identity.
Every `with…` method maps/filters and reuses unchanged connection and slot
objects. If a method rebuilds all children, every `<For>` row re-runs on every
unrelated transition.

`ConnectionState` is the exception: it is a signal, so any connection transition
notifies every reader of `connections()`. That is intentional; transitions are
user-driven and rare. If a reader becomes hot, derive a memo for the field it
needs instead of reintroducing a store for the whole state.

A top-level replacement still invalidates readers of the changed top-level
field. For keyed lists, a projected store (`createStore(fn, seed, {key})` or
`createProjection`) can preserve row identity; the current modules instead rely
on stable child identity and non-keyed `<For>`.

### 6. Cross-module dependencies

Dependencies point one way: navigation/search/validation/documents →
connections. Connections must not import them, or the modules become a hidden
global state again. If a module needs to react to another module, prefer
derivation over an imperative callback.

The search texts and clipboard entries for removed connections currently stay in
their stores. They are small and unreachable, but they are a leak. A later
`AtomSearch.withoutConnection(key)` action in the removal path, or a projected
store keyed by the live connection keys, can prune them.

### 7. Validation is tagged, not per-connection

`Validation` keeps only the latest tagged snapshot. This matches the old “clear
on connection change” behaviour. If the product later wants to keep a result per
knowledge base, switch to a keyed store. Do not store promises or iterators in
that store; only the serializable snapshot belongs there.

An in-flight validation still keeps running after disconnect or switching views.
That is intentional (the old app did the same), but it means the server can send
progress after the UI no longer shows it. Cancellation needs an
`AbortController`/request token on `ConnectionClient`, not a state module.

### 8. Invalid transitions are symbols

A function that accepts caller-supplied values is total: invalid input returns a
module-local error symbol, never a throw. For example, `ConnectionState.create`
returns `ConnectionAlreadyExists`, `ConnectionDoesNotExist` or
`InvalidConnectionState`, and `PanelLayout.withPropertiesPanelWidth` returns
`InvalidPanelWidth`. The symbols are declared next to the class they protect and
are exported with it.

Compare directly to the symbol, so the branch also documents which failure it
handles:

```ts
const next = state.withActiveConnection(index, client);
if (next === ConnectionDoesNotExist) return state;
return next;
```

A `throw` must never report invalid input. It is only an unreachable assertion
after a proof, kept as a safeguard against future mistakes. An internal caller
that has proved the index came from the same state can assert the impossible
branch:

```ts
const next = state.withActiveConnection(index, client);
if (next === ConnectionDoesNotExist) {
    // Proven unreachable: `index` came from this same state.
    throw new Error("there is a bug in the caller (!)");
}
return next;
```

The `with…` methods use the same pattern to narrow their own return types: after
their preconditions, the errors that `create` can still report are proven
impossible, so the method asserts them and returns only the errors that remain
possible. `create` itself never throws, because its arguments can genuinely be
invalid. Do not use `create` for untrusted persisted data; use `restore`.

### 9. Persistence migration

`../stored/v1.ts` maps to the old v1 format and `../stored/v2.ts` to the current
one, and the shell still writes the single `appState` key (the version field
selects the reader). Keep that compatibility until a deliberate storage
migration, then either:

- write one JSON document with one version and a section per module, or
- write one key per module (`connections`, `preferences`, `clipboard`).

The second option gives independent failure domains but needs a migration for
the existing single `appState` key. `ConnectionState.connectionClient` must be
dropped by either serializer; it is runtime-only.

### 10. Ownership

Create the provider inside the app root, never the stores at module scope. The
provider registers effects and a browser-language listener. Module-scope state
would survive HMR and break SSR/test isolation, and `onSettled` needs an owner.
