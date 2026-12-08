# Calendar View — Implementation Plan

Status: design agreed, ready for implementation.

## 1. Summary

Add the first built-in, optional, domain-specific view: a calendar. It is hidden
by default and enabled through a global setting. It is embedded in the app
(trusted code), not loaded as an external plugin.

Do **not** build an external plugin loader yet. Plugins would need sandboxing,
capability-scoped knowledge access, a permission manifest, integrity/trust UX,
and a stable public API. The built-in optional view exercises the same seam
without that risk.

The calendar uses a **fixed domain model**, not a per-knowledge-base schema. The
feature owns fixed atom ids and validates the required vocabulary in the active
knowledge base. If the vocabulary is missing or invalid, the view shows the
specific problems and offers a repair action. It never silently presents an
invalid model as an empty calendar.

## 2. Settled model decisions

- An **event is any atom** with:
    - a `starts_at` property,
    - an `ends_at` property,
    - a `name` property,
    - plus arbitrary other properties ("stuff") that must be preserved by edits.
- There is **no separate event marker**. An event is identified by its
  `starts_at`/`ends_at` properties.
- The event title is the atom's `name`. The first `name` is the displayed title.
- Times are stored normalized in **UTC**, as rational seconds after the Unix
  epoch.
- The UI displays and authors times in the **local time zone**.
- Every event has both a start and an end date-time.
- **Temporal value shape: option 3.** The value of `starts_at` is a bare
  `date_time_unix` construction whose value is a composite containing a
  `duration` construction:

    ```
    %event% is starts_at ·· (
        date_time_unix ·· ⟨
            duration ·· <rational seconds since epoch>
        ⟩
    )

    %event% is ends_at ·· (
        date_time_unix ·· ⟨
            duration ·· <rational seconds since epoch>
        ⟩
    )

    %event% is name ·· "Title"

    # arbitrary additional properties are allowed
    ```

    Expanded:

    - `starts_at ·· X` is a construction whose value is `X`.
    - `X = date_time_unix ·· Y` is a bare construction.
    - `Y = ⟨duration ·· R⟩` is a composite containing a `duration` property.
    - `R` is a rational number (integer or canonical `numerator`/`denominator`
      composite).

    This means `date_time_unix` is a value (its constraint is only checked
    structurally), while `duration` is a property of a composite (its constraint
    fires with that composite as subject).

- A rational number is represented exactly:
    - an integer object when the denominator is `1`,
    - otherwise the canonical composite with one `numerator` and one
      `denominator` property, reduced by `gcd`, denominator positive, numerator
      non-zero.
- Delete means **delete the entire event atom**: remove all of its properties,
  after confirmation that shows how many properties will be lost. "Stuff" is
  deleted too.
- New events always get a `name`.

## 3. View infrastructure

### 3.1 View catalog

Currently, adding a view touches `View`, `ViewList`, `App.tsx`, `ViewButton`'s
phrase map, and `viewRequiresConnection`. Centralize the metadata.

Add `src/state/viewCatalog.ts`:

```ts
export type ViewDescriptor = {
    readonly view: View;
    readonly id: string; // stable persisted id
    readonly requiresConnection: boolean;
    readonly optional: boolean;
};

export const viewOrder: readonly View[] = [
    View.Home,
    View.Things,
    View.Validation,
    View.Blobs,
    View.InstanceProperties,
    View.Calendar,
    View.Connections,
    View.AppSettings,
    View.Debug,
];

export const viewDescriptors = {
    // ...
} as const satisfies Record<View, ViewDescriptor>;
```

Add `View.Calendar` to `src/state/common.ts`.

`requiresConnection` replaces the hardcoded `viewRequiresConnection` function.
`id` is the stable string used in persisted settings. Unknown ids are ignored on
restore.

Add `src/ui/views/registry.tsx` mapping every `View` to its phrase, icon,
component, and optional settings description. Use `satisfies Record<View, ...>`
so adding a view forces all metadata to be filled in.

- Core views use static imports.
- The calendar uses `lazy(() => import("@/views/calendar/CalendarView"))` so its
  code and domain model are not in the initial bundle.
- `ViewButton` preloads the lazy component on pointer enter/focus, if available.

### 3.2 Rendering

Replace the hardcoded `Switch` in `src/ui/App.tsx` with the registry. Use Solid
2's `dynamic(() => entry.component)` (or an equivalent memoized component
lookup).

Wrap the active view in:

- `<Loading>` for lazy imports / initial async work,
- `<Errored>` with a per-view retry fallback.

This ensures a broken domain view (which parses user-controlled knowledge)
cannot take down the shell, and is the isolation a future plugin host would
need.

### 3.3 Enablement

Add `enabledOptionalViews` to `src/state/app/preferencesState.ts`:

```ts
export class Preferences {
    public constructor(
        public readonly languageSetting: LanguageSetting,
        public readonly themeSetting: ThemeSetting,
        public readonly enabledOptionalViews: ReadonlySet<View> = new Set(),
    ) {}

    public isOptionalViewEnabled(view: View): boolean { ... }
    public withOptionalViewEnabled(view: View, enabled: boolean): Preferences { ... }
}
```

The default is an empty set, so every optional view is hidden by default.

Do **not** add a per-knowledge-base view config store. The calendar's model is
fixed. The only persisted calendar-related setting is the global enable toggle.

### 3.4 Availability guard

Update `currentViewFor` in `src/state/app/navigationState.ts`:

```ts
const descriptor = viewDescriptor(view);
const available =
    (!descriptor.optional || preferences.isOptionalViewEnabled(view))
    && (!descriptor.requiresConnection || connections.isConnected());
```

An unavailable requested view degrades to `View.Home`. This handles a stale
request, a disabled view, and a disconnected knowledge base uniformly.

`useCurrentView` must read `Preferences` in addition to navigation and
connections.

### 3.5 Sidebar and settings

- `src/ui/sidebar/ViewList.tsx`: render connection-scoped entries from the
  catalog, filtered through `enabledOptionalViews`.
- `src/ui/sidebar/AppNav.tsx`: render global entries from the catalog.
- `src/ui/sidebar/ViewButton.tsx`: get the label/icon/component from the
  registry instead of the local `viewToPhrase` map.
- Add `src/ui/tabs/settings/ViewsSettings.tsx`, rendered from
  `SettingsView.tsx`. It lists optional views from the catalog; each row has
  icon, label, description, and a toggle.
- Add a reusable `src/ui/reuse/Switch.tsx` around Kobalte's `Switch`, styled
  with the existing surface/line/primary tokens.
- Reuse `Phrase.Views` for the section heading and add the remaining phrases.

### 3.6 Persistence

Extend `src/state/stored/v2.ts`:

```ts
enabledOptionalViews?: string[];
```

- Restore only ids that map to known **optional** views; drop unknown ids
  individually.
- Serialize the current enabled set as ids.
- Keep the stored `version` at `"2"`. The field is optional and additive, so old
  files restore with no optional views, and old app versions ignore the unknown
  field instead of falling back to an empty connection state (which a version
  bump would cause).
- `serializeAppState`/`deserializeAppState` in v2 add/read the field; v1's base
  parser stays untouched.

Provider, `InitialAppStates`, `state/app/index.ts`, and `environmentSync`
already pass `Preferences`; no new state module is required.

## 4. Rational model

Add `src/model/rational.ts` and export it from `src/model/index.ts`.

```ts
export type Rational = {
    readonly numerator: bigint;
    readonly denominator: bigint;
};

export const rationalValueOf = (
    object: EverythingObject,
): Rational | undefined;

export const rationalObject = (value: Rational): EverythingObject;

export const compareRational = (a: Rational, b: Rational): -1 | 0 | 1;
```

Rules:

- `rationalValueOf`:
    - accepts an integer via `integerValueOf`;
    - accepts a composite with exactly one `numerator` and one `denominator`
      property (`Atom.Numerator`, `Atom.Denominator`), whose values are
      integers;
    - validates denominator > 0, numerator != 0, and coprimality;
    - returns `undefined` for anything else.
- `rationalObject`:
    - normalizes sign into the numerator;
    - reduces by `gcd`;
    - returns an integer object when the denominator is `1`;
    - returns `Atom.Zero` for zero.
- `compareRational` compares by cross-multiplication with BigInts; never by
  converting to `number`.
- Add `addRational`/`subtractRational` only if needed for overlap/duration
  display; keep exact BigInt arithmetic.

Use exact rationals for sorting, overlap tests, and end>=start validation.
Convert to `number`/`Date` only at the display/edit boundary.

## 5. Calendar fixed model

Add `src/views/calendar/calendarModel.ts`.

### 5.1 Fixed atoms

Generate the ids once (ULIDs via `generateAtomId()`), commit them, and never
change or reuse them:

| Constant                    | Intended name    | Id                        |
| --------------------------- | ---------------- | ------------------------- |
| `CalendarAtom.StartsAt`     | `starts_at`      | generated once, committed |
| `CalendarAtom.EndsAt`       | `ends_at`        | generated once, committed |
| `CalendarAtom.DateTimeUnix` | `date_time_unix` | generated once, committed |
| `CalendarAtom.Duration`     | `duration`       | generated once, committed |

`name` is the built-in `Atom.Name` and not part of the repair set.

### 5.2 Requirements

Define the required properties as concrete `EverythingObject` values so the same
data drives validation and repair:

```ts
export type CalendarRequirement = {
    readonly atom: Atom;
    readonly requiredProperties: readonly EverythingObject[];
};

export const calendarRequirements: readonly CalendarRequirement[];
```

Required properties are `property_constructor ·· <constraint>` for each fixed
constructor atom. For v1, use the documented always-accepting
property-constructor constraint if no stronger constraint is defined yet; the
calendar itself enforces the structural shape on read/write. If stronger
constraints are desired, replace the constraint objects in this one module
without changing the adapter.

Add readable `name ·· "starts_at"` etc. properties in the repair data to keep
the knowledge base understandable. They are labels, not identity; validation
must not depend on them.

A model version is represented in code (`CALENDAR_MODEL_VERSION = 1`). If future
app versions must coexist with a knowledge base and cannot repair forward
automatically, add a fixed `calendar_model_version` atom with an integer
property. Not required for v1.

### 5.3 Validation

Add a validator (in `calendarModel.ts` or `knowledge.ts`) that, for each
requirement:

1. Calls `client.propertiesOfObject(requirement.atom)`.
2. Checks that every required property exists with the exact expected structure,
   using `objectsEqual`.
3. Collects issues:
    - atom has none of the required properties (effectively missing),
    - property missing,
    - property value incompatible (wrong constraint object, etc.).

Run the validation on the active-connection key and on explicit recheck. Do not
load or write events until it passes.

### 5.4 Repair action

"Set up calendar model" (or "Fix calendar model"):

- For each missing/incompatible required property, add the expected property.
- For incompatible values, remove the actual property and add the expected one,
  with a confirmation because the atom is a reserved domain atom.
- For a missing atom, adding its properties creates it.
- Use one `changeStatements(atom, {add, remove})` per atom; serialize the calls.
- Be idempotent: running the repair twice produces no further changes.
- Never touch event atoms or non-model atoms.
- Revalidate after repair. If the server rejects the write or the knowledge
  becomes invalid, show the error instead of pretending success.

Model-invalid UI:

- Explain that the active knowledge base does not have a usable calendar model.
- List each issue with atom id/name and missing/incompatible property.
- Buttons: "Set up calendar model", "Recheck".
- Disable "New event" and editing until valid.

## 6. Calendar feature

Directory:

```
src/views/calendar/
    calendarModel.ts     // fixed ids, requirements, validation, repair
    model.ts             // CalendarEvent, temporal unwrap/build, day bucketing
    knowledge.ts         // ConnectionClient read/write adapter
    CalendarView.tsx     // toolbar, month grid, states
    EventEditor.tsx      // create/edit dialog
    ModelPanel.tsx       // invalid model issues + repair/recheck
    TemporalField.tsx    // local date-time input/display helpers (if needed)
```

### 6.1 Event domain type

```ts
export type CalendarEvent = {
    readonly atom: Atom;
    readonly title: string;
    readonly start: Rational; // seconds since epoch, UTC
    readonly end: Rational; // seconds since epoch, UTC
};
```

Derived display values are computed per render and not stored in the domain
model:

- local `Date` for start/end,
- local day keys,
- formatted times,
- overlap spans.

### 6.2 Read path

1. Query atoms carrying the `starts_at` constructor:

    ```ts
    client.evaluateObject(
        nodeToObject({
            type: NodeType.QueryAtomsWithConstructor,
            constructor: CalendarAtom.StartsAt,
            rest: [],
        }),
    );
    ```

    Page through a lazy iterator until exhausted. Delete the iterator if the
    view is disposed before exhaustion.

2. For each candidate atom, fetch `propertiesOfObject(atom)` with bounded
   concurrency (e.g. 8 in flight) so large knowledge bases do not flood the
   server.

3. Find **top-level** `starts_at` and `ends_at` constructions. If either is
   missing, report an incomplete event. If there is more than one of either,
   report an ambiguous event.

4. Decode the temporal value using the **option 3** shape:

    ```ts
    // starts_at ·· (date_time_unix ·· ⟨duration ·· r⟩)
    const outer = startsAtConstruction;
    const dateTime = outer.value; // must be a construction
    const durationComposite = dateTime.value; // must be a composite
    const durationProperty = findConstruction(
        durationComposite,
        CalendarAtom.Duration,
    );
    const seconds = rationalValueOf(durationProperty.value);
    ```

    - The outer construction's constructor must be `CalendarAtom.DateTimeUnix`.
    - The date-time value must be a composite.
    - The composite must contain exactly one `duration` property.
    - The duration value must decode with `rationalValueOf`.

    Any failure marks the event malformed; it is skipped and reported, not
    allowed to crash the view.

5. Read the title from the first `name` construction with a text value. Fall
   back to the atom id if there is no name.

6. Validate `start <= end` with `compareRational`.

7. Sort events by exact start, then atom id for stability.

8. Bucket each event onto every local day it overlaps, treating the span as
   half-open `[start, end)`. A zero-length event appears on its start day. An
   event ending exactly at local midnight does not appear on the next day.

### 6.3 Write path

Build the option 3 temporal object exactly:

```ts
const durationComposite: EverythingObject = {
    type: ObjectType.Composite,
    properties: [construction(CalendarAtom.Duration, rationalObject(seconds))],
};

const temporalValue: EverythingObject = construction(
    CalendarAtom.DateTimeUnix,
    durationComposite,
);

const startsAt = construction(CalendarAtom.StartsAt, temporalValue);
const endsAt = construction(CalendarAtom.EndsAt, temporalValue);
```

Operations:

- **Create**
    - `generateAtomId()`
    - add `construction(Atom.Name, text(title))`
    - add `starts_at`, `ends_at`
    - `changeStatements(atom, {add: [...], remove: []})`
- **Edit title**
    - replace the displayed `name` construction; keep other names/aliases.
- **Edit start/end**
    - re-read the atom's properties before writing;
    - remove all top-level constructions using `starts_at`/`ends_at` (the model
      expects one each; removing all prevents duplicates after concurrent
      edits);
    - add the newly built start/end;
    - preserve every other property.
- **Move**
    - shift both start and end by the same local calendar-day delta, preserving
      wall-clock time and duration;
    - do the arithmetic with local date components and DST-safe day increments,
      not by adding fixed 86400-second offsets;
    - use the editor's date-time field as the reliable path; drag-to-move is an
      optional enhancement.
- **Delete entire atom**
    - read all current properties;
    - confirm, showing the property count and warning that "stuff" is removed;
    - `changeStatements(atom, {add: [], remove: allProperties})`;
    - the server drops the atom when its property map becomes empty.

Serialization and refresh:

- Serialize calendar writes through one async action per view; do not interleave
  add/remove requests.
- Refetch the event list after every successful write.
- Keep write errors visible in the editor; do not optimistically remove or
  mutate the event list on failure.
- There is no knowledge-base undo. The delete confirmation is the safety net.
- Last write wins. Re-reading before update avoids duplicate start/end
  properties, but does not provide conflict detection.

### 6.4 Time zone and DST

- The stored rational is an absolute instant (UTC epoch seconds).
- Display and author in the user's local zone using native `Date`/`Intl`.
- Convert authored local date-time components to epoch seconds with the local
  `Date` constructor; store the exact rational.
- A local wall-clock time can be ambiguous or nonexistent during DST changes.
  Pick the native `Date` result and document the behavior; do not attempt a
  custom time-zone database for v1.
- Multi-day iteration uses calendar-day increments, not fixed second counts.

### 6.5 UI

Toolbar:

- previous/next month, month label, today;
- "New event";
- model status / "Fix calendar model" if invalid;
- refresh/reload.

Month grid:

- 7 columns, weeks;
- day cells with events sorted by start;
- multi-day events may appear as chips on every overlapped day for v1; a
  spanning bar is a later enhancement;
- clicking an empty day opens "New event" prefilled with that day;
- clicking an event opens the editor;
- optionally an action to jump to the event atom in the Things view using
  `useSelectAtomInThingsView`.

Event editor:

- name/title (required; writes `name`);
- start and end local date-time fields (date + time);
- validate end >= start;
- show derived duration;
- save, cancel;
- delete with the destructive confirmation;
- busy/error states.

Event chips and day cells must remain usable on narrow layouts and with touch.

### 6.6 Errors and malformed data

- Malformed/incomplete events: count and show a warning panel. The valid events
  still render.
- Multiple start/end properties: ambiguous event; skip and warn.
- Invalid rational: skip and warn.
- Failed model validation: model panel; no event loading.
- Failed writes: keep the editor open and show the server error.
- A view-level `Errored` boundary catches unexpected exceptions.

## 7. Files to add or change

Add:

- `src/state/viewCatalog.ts`
- `src/ui/views/registry.tsx`
- `src/ui/tabs/settings/ViewsSettings.tsx`
- `src/ui/reuse/Switch.tsx`
- `src/model/rational.ts`
- `src/views/calendar/calendarModel.ts`
- `src/views/calendar/model.ts`
- `src/views/calendar/knowledge.ts`
- `src/views/calendar/CalendarView.tsx`
- `src/views/calendar/EventEditor.tsx`
- `src/views/calendar/ModelPanel.tsx`
- `src/i18n/phrases/calendar.ts`

Change:

- `src/state/common.ts` (`View.Calendar`)
- `src/state/app/preferencesState.ts` (enabled optional views)
- `src/state/app/navigationState.ts` (availability guard)
- `src/state/app/providers.tsx` / `initialStates.ts` if provider wiring changes
- `src/state/stored/v2.ts` (enabled optional views)
- `src/ui/App.tsx` (registry-driven, dynamic + Loading/Errored)
- `src/ui/sidebar/ViewList.tsx`
- `src/ui/sidebar/AppNav.tsx`
- `src/ui/sidebar/ViewButton.tsx`
- `src/ui/tabs/settings/SettingsView.tsx`
- `src/i18n/phrases/index.ts`
- `src/i18n/english.ts`
- `src/i18n/german.ts`
- `src/model/index.ts` (export rational)
- `AGENTS.md` (short "adding a view" section, optional but recommended)

Do not edit `src/model/atoms.ts` manually; it is generated. Fixed calendar atom
ids live in `calendarModel.ts`, not the generated built-in atom module.

## 8. Implementation order

1. **View infrastructure**
    - catalog, registry, availability guard, lazy + error boundary;
    - `enabledOptionalViews`, settings toggles, stored field, i18n;
    - verify the calendar entry stays hidden by default and appears only when
      connected + enabled.
2. **Rational model**
    - `rationalValueOf`, `rationalObject`, `compareRational`;
    - no frontend test files (project rule); cover through manual and any
      existing debug fixtures if useful.
3. **Calendar model**
    - fixed ids and requirement objects;
    - validation and repair;
    - model-invalid panel and recheck flow.
4. **Read-only calendar**
    - query, unwrap option 3, malformed-event reporting, local day bucketing,
      month grid, jump-to-Things.
5. **Editing**
    - create/update/move/delete, confirmations, serialized writes, refetch,
      error states.
6. **Hardening**
    - DST behavior, ambiguous/malformed events, large-knowledge loading
      concurrency, dispose/cancellation, remote write failures.
7. **Verification**
    - `nub run fix`;
    - manual browser-skill pass against `http://localhost:3000`.

## 9. Verification checklist

- `nub run fix` passes (codegen, formatting, typecheck, lint; backend
  unchanged).
- Calendar is hidden until enabled in App Settings.
- Calendar appears in the connection-scoped sidebar only while connected.
- Toggle persists through app reload (app settings file or localStorage).
- Invalid model:
    - shows specific missing/incompatible requirements;
    - repair is idempotent;
    - recheck succeeds;
    - event editing is disabled until valid.
- Create:
    - event atom gets `name`, `starts_at`, `ends_at`;
    - stored times are rational epoch seconds in UTC;
    - other properties are untouched.
- Edit/move:
    - start and end change consistently;
    - duration and local time of day are preserved by day moves;
    - unrelated properties survive.
- Delete:
    - confirmation shows property count;
    - all properties are removed;
    - atom disappears from the calendar and Things.
- Multi-day events appear on each overlapped local day; events ending at local
  midnight do not spill into the next day.
- Malformed event (missing end, invalid rational, multiple start/end) is
  reported and does not break the calendar.
- Remote write failure shows an error and does not lose the editor contents.
- Switching connections revalidates the model and reloads events.
- No regressions in existing core views, document tabs, persistence, settings,
  or sidebar layout.

## 10. Non-goals

- External plugin loading, sandboxing, signing, or permissions.
- Per-knowledge-base view configuration or schema pickers.
- Recurrence, all-day flags, per-event time zones, or event categories.
- Server-side date indexing or a new batch properties endpoint.
- Knowledge-base undo/redo for calendar writes.
- A spanning-bar multi-day event layout in v1 (chips on each day are enough).
