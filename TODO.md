# Project TODOs / Ideas

We one is finished, please remove it from this list. Some of them are bugs,
general issues, ideas, or drafts.

The numbers in parentheses are stable identifiers, not list numbering. They are
not renumbered when an item is removed, so that references such as "(4.)" in
other items stay valid.

## Primary

- (1) Revise some object icons, specifically

    - `QueryConstructionsIcon` (!)
    - `SetMapIcon` (!) (is it really that intuitive?)

    This may need human assistance.

- (5) Atom object view ability to search for atoms by their names.

- (6) Search bar searching atoms by name.

- (13) Decide what to put on the home screen. Release notes? Shortcut buttons
  for recently accessed things?

- (15) The atom properties are not reactive. This leads to objects not appearing
  in the view (when they should, sometimes). Change them to be reactive with
  websocket (worth?, subscribe / unsubscribe on unmount)? Should we just refetch
  or do optimistic updates in the UI? The remote server is mostly trusted and
  private (because we can run code on it), so we can send a little more
  requests. Add a button to refetch or automatic? Reactive via websockets would
  be really nice (then only for server->client updates? or whole apis?). SolidJS
  2.0 has first-class optimistic transitions.

- (20) Show more app info (either on homescreen or app settings), like commit
  hash, repo URL, project lead, when published and where the web is pulled from
  (just the URL).

- (21) Legal text info with all MIT licenses used in the project from libraries.
  (Is this required?). Maybe show in app settings?

- (23) Incorporate the "cloud" maskot (icon) of the app, maybe in the loading
  screen or in the app title.

- (25) Better UI in Evalute tab for lazy results (paging, skipping results,
  etc.).

- (26) Auto-quote found objects that are not nodes where nodes are expected with
  literal nodes. Configurable, always on, or only on key / button action?

- (30) Better UI for the if-node, maybe with arrows that adapt to the layout?
  (then we would need to measure height which I'd like to avoid).

- (34) Better UI for parameter nodes and self-nodes.

- (36) Add frontend tests for data validation and transformation, not yet for
  environments and code that need jsdom or browser stuff. Particularly, the
  state transition code is very important.

- (50) maybe get rid of "secondary" contexts applied in AppShell (Root.tsx),
  namely `ConnectionOperationsContext`, `AtomNamesContext`, and
  `TabPageRuntimesContext`? Functionality of those could be moved into the
  primary state contexts, no? Analysis required.

- (51) make some pages' **content** (not the panel) (particularly in the fixed
  pages) centered with a max width in the panel, such that options do not
  stretch, etc. Affected pages include app settings, etc.

- (52) Unification of instance properties.
    1. rename them to something like "Instance" or "Knowledge (Management)", or
       "Knowledge Base".
    2. put knowledge validation, bulk operations/delete, and general instance
       properties on this page.
    3. Also add the new tab page buttons (currently in the home view) onto this
       page.

- (53) currently, the connection glue code (secondary context) has this queue of
  promises which ensures that knowledge base writes happen sequentially, or at
  least, are sent sequentially and received, before sending the next one. This
  may be extended, globally, into the tauri backend (for writes, e.g. for app
  data), and into the connection client. This relocation of concerns shields the
  consumer of the tauri backend api and the connection client from issues and
  race conditions.

## Secondary

- (100) When editing objects, add a sidebar displaying the behaviour of the
  currently selected object/node.

- (101) The icons in the object view are a little too big, but currently they
  are pixel-perfect (so look the best). The objects may also be too spacy and
  the text is too large for large object expressions.

- (102) Rethink tab management. Maybe add vertical tabs that can be closed which
  have a tab kind (currently equivalent to the tabs).

- (105) A panel serving as a virtual keyboard, for mobile or desktop (touch)
  that provides visual buttons for all current operations.

- (106) Full text (name) search index into the backend (either in this crate or
  directly in the explorer). (5.) and (6.) may benefit from this.

- (107) App Ffont selection in the app settings?

- (108) More languages? Spanish? French?

- (109) Add small badges of common atom-properties for some selected set of
  properties for all atoms in the things view. For example a small badge under
  the atom name, indicating that it is a property constructor.

- (110) Interactive graph view of the database. Objects as nodes, directed edge
  means "is" (set inclusion).

- (111) Object normalization button to object views, which normalizes in-memory
  representation of specializations. (?)

- (113) App-wide action handling (maybe with action/command palette), showing
  key binds and descriptions?

- (114) Configurable hotkeys for actions.

- (115) `Workspace.lastUsedConnectionIndex` is an index, so inserting or
  removing a connection shifts it and every transition must adjust it. Replace
  it with a remembered `connectionKey` (or a stable connection id) and derive
  the index; this also makes persistence survive reordering. Normalize remote
  URLs (for example strip trailing slashes) and local paths before constructing
  a `Connection`, because `connectionKey` compares URIs exactly.

- (116) Removing a connection leaves its atom search text in the `AtomSearch`
  store forever. The store has `AtomSearch.withoutConnection(key)`, but the
  removal path never calls it; call it from `connectionOperations.remove` (or
  key the store by the live connection keys) to prune.

- (117) `Validation` keeps one tagged snapshot, not one per connection. If a
  result should be kept per knowledge base, key the validation state by
  `connectionKey`; store only the serializable snapshot, never promises or
  iterators.

- (120) add an operation that atomically renames an atom (id) into a different
  atom (id). This needs to be a knowledge base operation.

## Tertiary

- (10001) More views / plugins, like todo cards maybe. Or a calender. Or
  gallery.

- (10002) How do we incorporate (local) AI? MCP? I'd like for the user of
  Everything Explorer to write a prompt and the AI answers based on the stuff it
  queried the knowledge base with.
