# `app2`: independent state modules

This folder is the replacement for the monolithic `AppState` in `../app`. It is
not wired into the UI yet; the old state stays in place while the modules are
reviewed and migrated one by one.

## Idea

Every module owns **one immutable value class** and stores it in a Solid store:

```ts
const [state, setState] = createStore(ConnectionState.empty());

setState(current => current.withAddedConnection(connection) ?? current);
```

The class is the invariant boundary:

- A constructor is private when the class has invariants to protect.
- A static `create`/`restore` factory validates the input.
- Every change is a `with…` method that returns a new instance (or
  `undefined`/`this` when the transition is invalid or a no-op).
- The store therefore only ever publishes values that satisfy the invariants.
- No feature module receives a raw store setter.

Class instances are **wrappable** by Solid's store (their prototype chain ends
at `Object.prototype`), so `instanceof`, getters and methods keep working on the
store proxy. Several consequences are listed under “Issues” below.

## Modules

| Module                | Value class       | Persisted | Depends on    |
| --------------------- | ----------------- | --------- | ------------- |
| `connectionState.ts`  | `ConnectionState` | partly    | —             |
| `preferencesState.ts` | `Preferences`     | yes       | —             |
| `clipboardState.ts`   | `Clipboard`       | yes       | —             |
| `navigationState.ts`  | `Navigation`      | no        | connections   |
| `atomSearchState.ts`  | — (keyed record)  | no        | connections   |
| `validationState.ts`  | — (tagged signal) | no        | connections   |
| `layoutState.ts`      | `PanelLayout`     | no        | —             |
| `evaluateState.ts`    | `ObjectHistory`   | no        | —             |
| `persistence.ts`      | —                 | —         | all persisted |

`index.ts` is only a composition root. It returns independent modules; it does
not reintroduce a shared store.

## The three formerly reset states

The old `AppState` reset `currentTab`, `atomsSearchText` and `validation` from
an `onConnectionChanged` callback. None of the new modules has a callback. They
derive:

- **Navigation.** `Navigation.requestedTab` is what the user selected.
  `NavigationState.currentTab` is a memo: a knowledge-base tab falls back to
  `Tab.Home` while disconnected and becomes visible again on reconnect. The
  requested value is never lost, so reconnecting returns to the old tab.
- **Atom search.** Text is stored per `connectionKey`. `AtomSearchState.text`
  reads the active connection's key and returns `""` when there is none. A
  connect/disconnect does not mutate the search state at all; the result is
  simply derived.
- **Validation.** A snapshot is tagged with the `ConnectionClient` that produced
  it. `ValidationState.status` only exposes the snapshot when the tag equals the
  active client. Results from an old client can never be shown for a new one,
  and no “is this still the current client?” check is needed in the view.

## Persistence

`persistence.ts` currently bridges to the old stored `InternalAppState` so the
existing versioned serializer can be reused. `PersistedAppModules` is the
explicit allow-list of serialized state; runtime fields such as the active
client, search text and validation never get into it.

The intended end state is one serializer per module and one effect per module
(or one coalesced effect over the allow-listed snapshots). Do **not** serialize
the store proxies directly: `ConnectionClient` is runtime-only and would leak
into JSON.

## Issues to address before/while migrating

### 1. Index-based identity

`ConnectionState.lastUsedConnectionIndex` is an index. Inserting or removing a
connection shifts it, and every transition has to adjust it. The code does that,
but the invariant is fragile and already needed an explicit fixup in the old
implementation. `connectionKey` is the better identity.

Recommended next step: replace the index with a remembered `connectionKey` (or a
stable connection id) and derive the index. This also makes persistence survive
reordering.

`connectionKey` compares URIs exactly. Normalize remote URLs (for example, strip
trailing slashes) and local paths before constructing a `Connection`; the “no
duplicate URI” invariant is only as good as the normalization in front of it.

### 2. Async transitions and races

`ConnectionState` is pure and synchronous; `createConnectionState` owns the
async operations. An async method must not use the snapshot it started from —
the list, names or active client may have changed while waiting. The module
re-resolves connections by key and uses a generation counter plus an operation
queue:

- A newer intent supersedes an older one.
- A queued `disconnect` can stop a server that an earlier `connect` started.
- Reconnecting never publishes a client for a removed connection.

This is correct for the current single-backend model, but it is not
cancellation: the app still waits for an in-flight Tauri call. If the backend
ever supports multiple servers, the generation counter must become an explicit
per-request cancellation token.

### 3. `ConnectionClient` identity vs connection identity

Every `connect` creates a new `ConnectionClient`. That is useful for validation
(a reconnect starts from `Idle`, so a stale result cannot be shown), but it
throws away runtime state that conceptually belongs to the knowledge base. That
is why `AtomSearchState` keys by `connectionKey`, not by client. Choose the key
per module deliberately:

- client identity: results that must not outlive a reconnect;
- connection key: UI state that should survive a reconnect.

### 4. Store proxies and class instances

- `instanceof` and methods work through the store proxy, but **do not
  destructure methods**: `const {withName} = state` loses `this`.
- Private `#fields` would break on the proxy (brand checks run against the
  proxy, not the backing object). The classes use `public readonly` fields.
- Do not wrap class instances in `DeepReadonly<T>`: it strips methods and
  getters in the type system, even though the runtime proxy keeps them.
- Avoid `Object.freeze` on class instances. The store may need to create a draft
  backing; freezing the array fields is fine (stores never write their sources),
  but freezing the value object itself is not worth the risk.
- Getters are not own properties, so `snapshot` and JSON do not see them.
  Persisted data should be own `readonly` fields or explicit serializers.
- `ConnectionClient` is immutable and is stored like any other class value. The
  plain store serves the same proxy for the same backing value, so identity
  comparisons and `WeakMap` keys stay stable. Only a projection/family store
  re-wraps a value from another family; if the client is ever kept there, key
  that state by `url`/`connectionKey` (or mark the client raw deliberately).

### 5. Structural sharing

Immutable replacement is only cheap if unchanged children keep their identity.
Every `with…` method maps/filters and reuses unchanged connection and slot
objects. If a method rebuilds all children, every `<For>` row re-runs on every
unrelated transition. Keep structural sharing when adding transitions.

A top-level replacement still invalidates readers of the changed top-level
field. For keyed lists, a projected store (`createStore(fn, seed, {key})` or
`createProjection`) can preserve row identity; the current modules instead rely
on stable child identity and non-keyed `<For>`.

### 6. Cross-module dependencies

Dependencies point one way: navigation/search/validation → connections.
Connections must not import them, or the modules become a hidden global state
again. If a module needs to react to another module, prefer derivation over an
imperative callback. If a callback is unavoidable (for example, pruning search
text when a connection is removed), make it an explicit action in the
composition root, not in `ConnectionState`.

Search text and clipboard entries for removed connections currently stay in
their stores. They are small and unreachable, but they are a leak. A later
`forgetConnection(key)` action or a projected store keyed by the live connection
keys can prune them.

### 7. Validation is tagged, not per-connection

`ValidationState` keeps only the latest tagged snapshot. This matches the old
“clear on connection change” behaviour. If the product later wants to keep a
result per knowledge base, switch to a keyed store. Do not store promises or
iterators in that store; only the serializable snapshot belongs there.

An in-flight validation still keeps running after disconnect or tab change. That
is intentional (the old app did the same), but it means the server can send
progress after the UI no longer shows it. Cancellation needs an
`AbortController`/request token on `ConnectionClient`, not a state module.

### 8. `create` returning `undefined`

A factory returning `undefined` is easy to ignore. The transition methods
currently are used as `current.withX(...) ?? current`, which makes an invalid
transition a no-op. That is safe for UI-driven changes, but it hides programmer
errors (wrong index, duplicate connection). For code that must fail loudly, call
`connection(index)` first (it throws) or assert the result. Do not use `create`
for untrusted persisted data; use `restore`.

### 9. Persistence migration

`persistence.ts` maps to the old v1 format. When modules are wired in, keep the
old key and version until the migration is complete, then either:

- write one JSON document with one version and a section per module, or
- write one key per module (`connections`, `preferences`, `clipboard`).

The second option gives independent failure domains but needs a migration for
the existing single `appState` key. `ConnectionState.connectionClient` must be
dropped by either serializer; it is runtime-only.

### 10. Ownership

Create modules inside the app root (`createAppModules`), never at module scope.
They register effects and event listeners (browser language). Module-scope state
would survive HMR and break SSR/test isolation, and `onSettled` needs an owner.
