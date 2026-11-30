# Everything Explorer

![Everything Explorer showing the things browser and properties panel](./hero.png)

A cross-platform desktop app for browsing and editing
[Everything](https://github.com/Trombecher/everything) knowledge bases.
_Everything_ is a knowledge database built on a reflective object model with a
pure functional computation system, and Everything Explorer gives you a visual
way to work with it.

## Features

- **Things** – browse atoms, search by atom ID, and inspect their properties.
- **Editing** – add, change, and remove statements in the knowledge base.
- **Evaluate** – evaluate objects with the Everything computation system,
  including paged lazy results.
- **Validation** – validate the complete knowledge base and inspect structural
  diagnostics for invalid statements.
- **Connections** – create or open local knowledge bases, or connect to remote
  knowledge servers over HTTP.
- **Theming & i18n** – light and dark mode with English and German UI.

The application is in early development.

## Getting Started

Prerequisites: `nub`, the Rust toolchain pinned in `rust-toolchain.toml`, and
the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS.

The backend currently uses path dependencies on the
[Everything](https://github.com/Trombecher/everything) repository, so you must
clone its latest version as a sibling directory of this repository
(`../everything`). This will be changed to regular dependencies in the future.

```sh
nub install
nub run tauri dev
```

To run only the frontend in a browser (remote connections only, no local
knowledge bases):

```sh
nub run dev
```

Then open `http://localhost:1420`.

### Headless server (without Tauri)

The knowledge server is also available as `crates/knowledge_server` without
Tauri. Start one against a temporary knowledge base:

```sh
cargo run -p everything_explorer_server -- \
    /tmp/opencode/test.everything --create --base --port 3000
```

Then connect the frontend (running at `http://localhost:1420`) to
`http://localhost:3000` with a new remote connection. Use `--base-with-names`
instead of `--base` to also add names for the built-in atoms.

### Generated frontend modules

Some frontend modules mirror data owned by the Rust backend: the base knowledge
(`src/generated/baseKnowledge.ts`) and the built-in atoms
(`src/model/atoms.ts`). `nub run fix` regenerates them, formats the code,
type-checks it, and applies lint fixes. To only run the code generator, use:

```sh
cargo run -p codegen
```

## Architecture

The frontend is a SolidJS single-page app built with Vite and Tailwind CSS. The
Tauri v2 shell embeds the Tauri-free `knowledge_server` Axum server to serve
local knowledge bases.

All knowledge base traffic goes through the same HTTP API, whether the knowledge
base is local or remote. In the desktop app, the frontend connects to the
embedded local server instead of using Tauri IPC for data. This keeps a single
protocol implementation shared by local and remote usage.

- `crates/everything_explorer` – Tauri app shell and Tauri commands
- `crates/knowledge_server` – Tauri-free knowledge server library and headless
  binary (HTTP API and wire types)
- `crates/codegen` – generator for frontend modules that mirror backend data
- `src/connect` – HTTP client for knowledge servers
- `src/model` – object model and wire encoding
- `src/ui` – SolidJS views and components

## License

This project is [MIT-licensed](./LICENSE).
