---
name: Frontend Node Support
description:
    Add, rename, or migrate frontend support for node kinds implemented in the
    Everything backend.
---

# Frontend Node Support

This skill describes how to surface a backend node kind in the Explorer UI and
how to migrate existing frontend nodes when the backend model changes. It
reflects the current state of the codebase and the conventions used by the
existing node implementations. All paths are relative to the repository root.

## Current architecture

The backend node implementation lives in the `everything` crate at
`../everything/crates/everything`, which the knowledge server
(`../everything/crates/everything_server`) depends on directly. Before changing
anything, identify the node in the backend:

- `../everything/crates/everything/src/compute/nodes/kind.rs` defines
  `NodeKind`, `NodeProperty`, the property-to-atom mapping, and property
  requirements.
- `../everything/crates/everything/src/model/atoms/mod.rs` contains the actual
  `NODE_*` atom values.
- `../everything/crates/everything/src/compute/nodes/raw/` shows how a node is
  detected and which properties are required.
- `../everything/crates/everything/src/compute/nodes/mod.rs` shows the node's
  runtime shape and evaluation semantics.

Compare the backend `NodeKind` enum with `src/model/nodes/types.ts` instead of
relying on a hard-coded list of supported or missing frontend nodes.

### Objects, composites, and sets

A node is not a distinct wire type. It is an ordinary **composite** whose
properties are constructions keyed by well-known node-property atoms:

```text
⟨node_add_first ·· <child>, node_add_second ·· <child⟩⟩
```

`EverythingObject` in `src/model/objects.ts` is the single frontend object
model. `src/model/index.ts` is a barrel that re-exports it together with the
other model modules. The union contains the raw object variants and the typed
`Node` union from `src/model/nodes/types.ts`:

- `ObjectType.Atom` is an atom reference.
- `ObjectType.Composite` has `properties`. Use it for nodes and arbitrary
  property collections.
- `ObjectType.Set` has `items` and is the canonical set specialization. Each
  item is encoded as a `contains ·· item` property. It does not mean that other
  atoms or composites are not sets in the open-set model.
- `ObjectType.Construction` has a `constructor` and a `value`.
- `ObjectType.Text`, `ObjectType.Integer`, `ObjectType.Character`, and
  `ObjectType.Byte` are the specialized value representations.
- `Node` is the typed node representation described below.

There is no separate rendering-only object union layered on top of the object
model, and the former alias that combined `EverythingObject` with `Node` is
gone. Rendering, layout, keyboard handling, titles, and history consume
`EverythingObject` directly and switch on `object.type`, which is either an
`ObjectType` symbol or a `NodeType` symbol. Those symbol namespaces are
disjoint, so `isNode` from `src/model/nodes/types.ts` is the compiler-checked
guard that separates them.

A typed node is a shallow, structural, composite-backed UI representation. It is
**not** a backend-validity proof: it makes no claim that every child is a
backend-valid executable node, that depths satisfy every backend restriction, or
that atom-defined nodes have been resolved against knowledge. Raw node-shaped
composites and typed nodes deliberately coexist, and a raw composite stays raw
while it is edited, even when its properties happen to complete a node-shaped
structure. Do not reintroduce an invariant that every node-shaped composite must
immediately become a typed node.

A composite with both `contains` properties and other properties is an open set.
Keep it as a `Composite` so no properties are hidden. `Atom.Contains` identifies
the set-item constructor. Helpers in `src/model/objects.ts` construct and
project contains properties (`containsProperty`, `itemOfContainsProperty`,
`setItemsToCompositeProperties`, `compositePropertiesToSetItems`). The shared
bigint lives in `src/model/atomValues.ts` to avoid an import cycle.

Never turn an old arbitrary `Set.elements` collection into new `Set.items`
without checking its semantics. Old structural sets became composites; only
actual mathematical item collections gained `contains` wrappers.

`defaultObject` is an empty `Composite`. Display normalization deliberately
leaves an empty generic composite unchanged, so defaults and DEL placeholders
render as `⟨⟩`. An explicitly specialized empty `Set` still renders as `{}`.

### Explicit normalization and lowering

`normalizeObject` in `src/model/normalize.ts` is the single explicit recognition
operation. It recursively chooses the best visual/editor representation:
canonicalized integers, characters, text, bytes, non-empty canonical sets, and
typed nodes, with the empty set becoming the empty composite. It reuses the
input object and unchanged subtrees by identity, never mutates its input, and
preserves `rest` properties and special fields such as function parameter names.

Call it only at deliberate state/result boundaries where the UI should show the
best representation immediately:

- seeding Things property histories
  (`src/ui/fixedPages/things/properties/createPropertySync.ts`);
- constructing an initial Evaluate object and storing a non-lazy result
  (`src/state/app/evaluateRuntime.ts`);
- each incoming lazy-result page before appending it to runtime state
  (`src/state/app/evaluateRuntime.ts`).

Do not call `normalizeObject` from rendering, layout, ordinary edit setters,
keyboard navigation, clipboard copy/paste, or clipboard previews. A clipboard
preview must show the actual representation that a paste inserts.

`objectToNode` in `src/model/nodes/decode.ts` is the plain, one-level
raw-composite recognizer behind explicit normalization and focused tests. It has
no cache: rendering and layout never call it, so the former
`canonicalObjectCache` and `objectNodeCache` are gone and must not come back. An
already-typed node is not a composite and yields `NotANode`.

`nodeToObject` in `src/model/nodes/encode.ts` lowers one typed node to the
composite that encodes it. Use it for lowering/serialization, for semantic
equality, and for intentional raw domain construction such as the expected
constraints in `src/ui/fixedPages/calendar` and `src/ui/fixedPages/validation`.
Do not use it to round-trip an editable view: UI constructors and edit paths
return typed nodes directly.

Equality has two explicit consumers in `src/model/equality.ts`:

- `objectsEqual` is semantic/knowledge equality across raw and specialized
  representations. Server/statement synchronization uses it, so a
  representation-only normalization is not a knowledge change.
- `objectRepresentationsEqual` is semantic equality **and** the same recursive
  editor representation. Undo history uses it, so a representation-only change
  such as a raw composite becoming a typed node is undoable.

### Wire and stored state

The generic object serializer in
`../everything/crates/everything_wire/src/object.rs` already supports nodes, so
adding an ordinary backend node kind needs **no Tauri IPC or HTTP wire
changes**. Adding frontend support is a TypeScript model/UI task plus
regenerating the atom constants.

The HTTP and stored-state schemas and formats do not change when the frontend
object model gains typed nodes:

- HTTP (`src/connect/wire.ts` and
  `../everything/crates/everything_wire/src/object.rs`):
    - `"composite"` with `properties` for arbitrary properties;
    - `"set"` with `items` for canonical sets.
- Stored state (`src/state/stored/object.ts`) uses the same conceptual split,
  but has its own compatibility requirements. Legacy stored
  `{type: "set", elements: [...]}` values decode as `Composite.properties`, not
  as canonical set items.

When a typed node is serialized, `objectToJsonObject` and `objectToStoredObject`
lower it with `nodeToObject` and then serialize the result recursively. The
decoders (`jsonObjectToObject` and `storedObjectToObject`) keep their current
behavior and deliberately do not classify nodes: a decoded node-shaped composite
stays raw until an explicit `normalizeObject` call. Clipboard operations store
and insert the actual object representation and never normalize.

Lazy iterator pages contain set **items**, not their `contains` wrappers, so
lazy evaluation results are displayed with `ObjectType.Set.items`.

## 1. Use the generated atom constants

The `Atom` namespace in `src/model/atoms.ts` is generated by the `codegen` crate
from the backend's `Atom::KNOWN_ATOMS`. Do not add atoms manually. After the
backend atom table changes, regenerate it with `cargo run -p codegen` (or the
full `nub run fix`), then use the generated `Atom.Node*` constants in the node
model.

Atom IDs are persistent identities:

- Do not generate a new ID for an existing backend node or property.
- Renaming a node, property, or TypeScript constant does not change its bigint
  ID.
- Match the current backend name, such as `NodeSetCount`, `NodePropertiesOf`,
  `NodeSetMapSet`, `NodeNewSetItem`, and `NodeIsComposite`.
- Do not add `Contains` a second time under a node alias: the set-item property
  constructor and the `SetContains` computation node are different concepts.

## 2. Extend or migrate the node model

In `src/model/nodes/types.ts`, add or rename the `NodeType` symbol, define a
node type with a `readonly type`, one field per semantic child, and
`readonly rest: readonly EverythingObject[]`, then add it to the `Node` union.
Use `bigint` for depth-like fields. Keep `rest` and special fields (such as
`parameterName`) intact: they preserve composite properties that the node model
does not interpret, so lowering and encoding do not silently drop user data.

The node is a member of `EverythingObject`, so no additional `ObjectType` symbol
or `ObjectType.Node` wrapper is needed. Every `NodeType` is a unique `Symbol()`,
and the `nodeTypeMarkers` table checked with `satisfies Record<NodeType, true>`
makes adding a `NodeType` without a valid `Node` case a compile error.

In `src/model/nodes/decode.ts`, add or update a detection block in
`objectToNode`:

- Use `singleAtomPropertyValue` for each required single-value property.
- Use `atomPropertyValues` for a repeatable property.
- Guard against an already detected different node kind with
  `if (finalNode) return NotANode;`.
- A missing or ambiguous required property means the kind does not match.
- Build `rest` with `withoutAtomConstructors` so only the recognized properties
  are removed. Constructions with non-atom constructors must be retained.

`objectToNode` is pure and uncached. Nodes are immutable, so identity is stable
for the row-width cache; do not add a recognition cache again.

In `src/model/nodes/encode.ts`, add or update the inverse `case`: produce an
`ObjectType.Composite` containing one `construction(atom, child)` per node
property, then spread `...node.rest`. Decode and encode must agree exactly,
otherwise the object changes merely by viewing or editing it. TypeScript
exhaustiveness checks will point out missing `NodeType` cases.

In `src/model/normalize.ts`, add the node to the exhaustive switch in
`normalizeNode` so normalization recurses into every child field and `rest`.
Adding a node also requires updating the layout, appearance, and view switches
listed in sections 3 to 5.

Special cases to preserve:

- `NewSetNode.items` is non-empty for a valid persistent new-set node. Encode
  each child with `Atom.NodeNewSetItem`; the node produces a canonical set of
  evaluated items, not an arbitrary composite.
- `QueryConstructionValuesNode.object` is the target whose properties are
  queried. It is not the set operand of the set-algebra nodes.
- `IsComposite` tests the intrinsic object category. There is no frontend
  `IsSet` node in the open-set model.

## 3. Render the node

Add or update a dispatch branch in `src/ui/objects/views/ObjectViewContent.tsx`.
The renderer map is keyed by `EverythingObject["type"]`, so a `NodeType` and an
`ObjectType` branch live side by side. Put new views next to their peers under
`src/ui/objects/views`: `scalars`, `operations`, `collections`, or `functions`.
Prefer reusing an existing view when the node has a conventional shape:

- One child: `views/operations/UnaryOperationView.tsx` through
  `src/ui/objects/operations/unaryOperation.ts`. Extend its `UnaryOperation`
  union, `unaryOperationIcon` map, `operandOf`, `withOperand`, and operand
  width-budget switch.
- Two children: `views/operations/BinaryOperationView.tsx` through
  `src/ui/objects/operations/binaryOperation.ts`. Extend `BinaryOperation`,
  `binaryOperationIcon`, `firstOf`, `secondOf`, `withFirst`, and `withSecond`.
- Three or more children, or a graph-like layout: create a dedicated view in
  `views/operations` modelled on `FoldOperationView.tsx` or
  `IfOperationView.tsx`. It should place child `ObjectView`s with paths
  `[...props.path, index]`, reconstruct the typed node directly (for example
  `{...props.node, [key]: newObject ?? defaultObject}`), handle deletion of
  required children, and hand `setObject` down so editing works.
- Function-like nodes and depth references use the existing
  `views/functions/FunctionObjectView.tsx` / `FunctionSelfObjectView.tsx` /
  `ParameterObjectView.tsx` patterns, including `EnclosingFunctionsContext` and
  the parameter-name field.

Typed nodes render from their own fields. A deliberately raw node-shaped
composite is rendered by the plain composite view until an explicit
`normalizeObject` call converts it. Do not classify it during rendering.

The view is responsible for selection paths, parent replacement, deletion
semantics, and width budgets, not only appearance.

## 4. Add or migrate an icon

If no suitable icon exists, add `src/ui/icons/<Name>Icon.tsx` and import the
Lucide icon directly from its path, for example
`import XIcon from "@lucide/solid/icons/x";`. Import directly from the icon path
rather than the package barrel. Component names must end with `Icon`. Register
the icon in the relevant object icon map or custom view.

Delimiter syntax is semantic:

- `AngleBracketIcon` (`⟨` / `⟩`) is for generic composites and `IsComposite`.
- `BraceIcon` (`{` / `}`) is for canonical sets, `NewSet`, and set-specific
  operations such as `SetUnwrap`.
- Do not replace braces globally; only generic composite presentation changed to
  angle brackets.

## 5. Update layout and appearance

Several switches are deliberately exhaustive and must be updated together:

- `src/ui/objects/layout/childCount.ts`: `childCountOfObject` returns the
  object's arity (0, 1, 2, 3, ...).
- `src/ui/objects/layout/rowWidth/index.ts`: `calculateRowLayoutWidthOfObject`
  computes the exact row-mode width, including icon widths, gaps, delimiters,
  commas, and every child width. This drives automatic row/column switching. The
  row-width cache is still important and is keyed by the actual object
  identities, including typed nodes; unchanged subtrees keep hitting it while
  they are edited. The recursive width calculation calls
  `calculateRowLayoutWidthOfObject` directly rather than deriving another
  representation. Add the node to the switch in `rowWidth/object.ts`
  (`rowWidthOfObjectWithoutCache`) and to the matching `rowWidth/*` module.
- `src/ui/objects/layout/iconWidths.ts`: add or rename a width entry if needed.
- `src/ui/objects/layout/widthBudgets.ts` and
  `src/ui/objects/layout/operandWidthBudgets.ts`: add or rename the child-budget
  helper and use it when passing widths down. Operand budgets for icon-prefixed
  unary nodes live in the latter.
- `src/ui/objects/objectViewAppearance.ts`: assign a color category and decide
  whether the object is centered in column mode
  (`objectInColumnModeIsItemsCenter`). A genuinely new visual category also
  requires extending `ObjectViewColorCategory`, its union, and
  `colorCategoryClasses`.
- `src/ui/objects/layout/layoutMode.ts`: usually no change;
  `calculateLayoutModeOfObject` derives row or column mode from arity and row
  width. Composite and Set collections both need delimiter-aware layout.

Prefer existing icon-width constants and category assignments over inventing new
visual conventions. Colors must use the semantic tokens described in the
color-management skill.

## 6. Editing and discoverability

In `src/ui/objects/editing/insertObject.ts`, add the creation hotkey to the
insertion table if the node should be creatable, selecting the relevant child
afterwards. The insertion helpers construct typed nodes directly, so the UI
shows the specialized representation immediately. The table also feeds
`isHandledKey` in `src/ui/objects/editing/keyboardShortcuts.ts`. Check for key
conflicts before choosing a shortcut.

Edit paths return typed nodes without a `nodeToObject` round-trip:

- operand updates go through `withOperand` or `withFirst` / `withSecond`, which
  spread the existing node and keep `rest`;
- collection views (Function, Literal, Parameter, FunctionSelf, SetCount,
  SetFold, If, NewSet, NewComposite) reconstruct the same node variant from
  their fields;
- Enter on `NewSet` / `NewComposite` appends to `items` / `properties` in place;
- query retyping goes through `retypeQueryNode` in
  `src/ui/objects/editing/queryNodeVariants.ts`;
- Shift+Backspace collapse goes through `replaceWithRetainedChild`, which
  returns the retained child object as-is.

Keep the deletion operations distinct:

- Shift+Backspace collapses a node and retains its most meaningful child
  (usually the first operand, set, queried object, or body). Add the retained
  child to `src/ui/objects/editing/replaceWithRetainedChild.ts`.
- DEL passes `undefined` to the parent. Collection parents drop the child;
  ordinary node/root parents replace it with `defaultObject`, which is the empty
  composite. Deleting the last `NewSet` item removes the now-invalid new-set
  node.
- Enter appends to `NewSetNode.items`, `Composite.properties`,
  `NewCompositeNode` properties, or `Set.items` as appropriate. Do not add a
  contains construction manually when editing the already-projected `Set.items`
  array.

For query-like node families, update
`src/ui/objects/editing/queryNodeVariants.ts` so digit-key retyping and
positional child retention also cover the variant. Preserve `rest`, and use
`QueryConstructionValuesNode.object` for the first child.

For nodes with labels, add a phrase to `src/i18n/phrases/objects.ts` and
translations to `src/i18n/english.ts` and `src/i18n/german.ts`; unused labels do
not need phrases.

Add the node to `createInitialObject2` in `src/ui/fixedPages/debug/fixtures.ts`
so the debug tab renders it. Keep the fixture groups in color-category order and
keep the cross-cutting "Raw and specialized counterparts" group, which pairs raw
composites with typed nodes and other specialized objects to make the
representation distinction visible. This is still the manual rendering harness,
but it is not the only test: the repository has Node-environment vitest tests
(`src/**/*.test.ts`, run with `nub run test`). Add pure model/editing/layout
tests next to the module under test; do not render components or use
jsdom/browser APIs.

## 7. Rename or migrate existing nodes

For an ordinary node rename, keep every atom ID stable and update the complete
surface in one pass:

1. `src/model/atoms.ts` constant names.
2. `NodeType`, the node interface, and fields in `types.ts`.
3. Encoding, decoding, and `normalizeNode`.
4. Unary/binary/custom views and `ObjectViewContent` dispatch.
5. Accessors, keyboard creation/collapse, and query retyping.
6. Child counts, row widths, icon widths, width budgets, appearance, and debug
   fixtures.
7. Searches for stale names, followed by all verification steps below.

When migrating pre-composite frontend code, the current names are:

| Old frontend name                 | Current name                         |
| --------------------------------- | ------------------------------------ |
| `Count`                           | `SetCount`                           |
| `ValuesOf`                        | `PropertiesOf`                       |
| `Contains`                        | `SetContains`                        |
| `Union` / `Intersection`          | `SetUnion` / `SetIntersection`       |
| `Filter` / `Map` / `Fold`         | `SetFilter` / `SetMap` / `SetFold`   |
| `Every` / `Any`                   | `SetEvery` / `SetAny`                |
| `Unwrap`                          | `SetUnwrap`                          |
| `IsSet`                           | `IsComposite`                        |
| `HasValue`                        | `HasASetItem`                        |
| `NewSetNode.values`               | `NewSetNode.items`                   |
| `QueryConstructionValuesNode.set` | `QueryConstructionValuesNode.object` |

Apply the corresponding `Node*` atom-alias rename without changing numeric IDs.
Set-taking nodes now operate on **items**, whereas `PropertiesOf` exposes all
properties as items. Do not mechanically preserve old set-operation test
expectations.

A broader object-model migration should be phased so each boundary remains
reviewable: migrate the Rust server and wire tests first, then the frontend
object/wire/stored models and collection rendering, then all node names and UI
consumers.

## 8. Verify

Run the normal fix pass and the tests:

```sh
nub run fix
nub run test
```

`nub run fix` runs codegen, `oxfmt`, `tsc --noEmit`, `oxlint --fix`,
`cargo fmt`, and clippy, and then:

```sh
nub run build
git diff --check
```

If the Rust server or wire representation changed, also run:

```sh
cd ../everything
cargo test -p everything_server
```

and, in this repository:

```sh
cargo check -p everything_explorer
```

Exercise the node in the running app:

- Use the debug tab to confirm rendering, selection, editing, deletion, icons,
  and row/column layout, with no unimplemented fallback or console errors.
  Confirm that the raw counterparts still render raw and the typed counterparts
  render as nodes.
- Check node encode/decode round-trips for every affected node, including `rest`
  properties with non-atom constructors, and confirm that serialization still
  emits the existing composite JSON/stored shapes.
- Build an expression in the evaluate tab and confirm the backend result. Edit
  operands of created nodes and confirm they stay specialized. For set nodes,
  use actual canonical set items and distinguish item operations from property
  operations. Check lazy-result paging where relevant.
- When a connection is needed, add a remote connection to
  `http://localhost:3000` as described in `AGENTS.md`.
