# RN Visual Editor

A local web-based prototype for opening React Native `.tsx` screen files, previewing them in a phone-sized canvas (mapped to web CSS), editing styles in a properties panel, and writing changes back to disk so a nearby Metro app can hot-reload.

## Product Context

- **What this demonstrates:** End-to-end style editing on real RN source files—parse TSX → edit in the browser → regenerate JSX and stage to the file on disk. Some screens use static “proxy” layouts when the parser cannot build a full tree (complex navigators, heavy custom components).
- **Who it’s for:** Developers or designers pairing with a local React Native codebase (the prototype is wired to a specific sibling app layout on disk). Stakeholders landing on GitHub get a sense of the workflow without running the tool.
- **Workflow / problem space:** Reducing the cycle from visual tweak to code change for RN screens that are expressible in the editor’s IR; reviewing a scoped diff before staging writes.
- **Real vs mocked:** File contents and the screen browser listings come from real paths on disk when the API allowlist permits. The **Calendar** preview is an intentional static layout proxy (non-editable, not tied to parsed JSX). The **Home** screen uses `HomeScreenProxyPreview` (static composition with local images under `public/home-proxy/`). Example JSX snippets also exist under `src/mocks/screens/` as `.txt` files; the running app does not load those automatically.

## Overview

RN Visual Editor is a Vite + React single-page app with a small Express sidecar. The UI loads TypeScript/React Native source through `/api` routes, parses it with Babel (`@babel/parser`, traverse, generator), resolves styles into something approximating web CSS, and renders a selectable component tree.

The Express server is restricted to an explicit list of root directories so it can read and write files without exposing the whole filesystem. **As checked into this repository, those roots and default file paths point at a particular machine and sibling folder**; anyone cloning the repo must update them before the app can load screens (see [Getting Started](#getting-started)).

There is no hosted database, authentication layer, or cloud deployment configuration in the tree—this is built for local development alongside a React Native project.

## Features

- **Toolbar & branding:** “RN Visual Editor” header with file name, undo/redo, **Diff** (style-only line comparison vs loaded source), and **Stage** (POST modified source to disk).
- **Screen browser:** Dropdown fed by `GET /api/browse` with categories (currently *Screens* and *Components*), search, and file pickers.
- **Component tree:** Left panel to select nodes in the parsed document.
- **Canvas:** Phone-frame preview; uses the custom renderer when the parse yields meaningful content.
- **Proxy previews:** Approximate, non-editable previews for **Calendar** (`Calendar.tsx`) and **Home** (`HomeScreen/index.tsx` — loads `HomeScreenVisualInstance.tsx` instead when that path is selected).
- **Property panel:** Edit resolved CSS-style properties on the selected node (persisted in the in-memory IR as edits).
- **Undo / redo:** Including keyboard shortcuts (⌘/Ctrl+Z and ⌘/Ctrl+Shift+Z).
- **Local file API:** `GET /api/file`, `POST /api/file`, `GET /api/list-screens`, `GET /api/browse` with path allowlisting and `.bak` backup before writes.
- **Constants resolution:** Server resolves some `export const` string literals from relative imports to help the parser (see `server/api.ts`).

## Tech stack

| Area | Technology |
|------|------------|
| UI | React 19, TypeScript |
| Bundler / dev | Vite 7, `@vitejs/plugin-react` |
| Styling | Plain CSS with design tokens (`src/index.css`, `App.css`, component inline styles) |
| Parsing / codegen | `@babel/parser`, `@babel/traverse`, `@babel/generator`, `@babel/types` |
| Local API | Express 5, `cors`, `tsx` for running the server |
| Process orchestration | `concurrently` (default `dev` runs Vite + API together) |
| Lint | ESLint 9 flat config, `typescript-eslint`, React Hooks / Refresh plugins |

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/<your-org>/rn-visual-editor.git
cd rn-visual-editor
```

### 2. Install dependencies

This repo uses **npm** (`package-lock.json`):

```bash
npm install
```

### 3. Point the app at your React Native sources

The server allowlist and browse categories use **absolute paths** under `server/api.ts` (`ALLOWED_ROOTS`, `BROWSE_CATEGORIES`, and the default in `GET /api/list-screens`). The client auto-loads paths from `src/App.tsx` (`DEFAULT_SCREEN`, `HOME_SCREEN`, `HOME_SCREEN_VISUAL_INSTANCE`).

Update those constants to match your machine and your RN app’s `src` tree, or the API will return `403` / file-not-found errors.

`ALLOWED_ROOTS` intentionally includes this repo’s `src/mocks` directory so you can extend the allowlist for fixture files if needed.

### 4. Environment variables (optional)

See [Environment variables](#environment-variables). Copy the example file if you want documented defaults in your shell:

```bash
cp .env.example .env
# Load into your environment as your tooling requires; Node does not load .env automatically for these scripts.
```

Ports can be overridden when starting dev (defaults: Vite **5173**, API **3001**):

```bash
VISUAL_EDITOR_VITE_PORT=5180 VISUAL_EDITOR_API_PORT=3010 npm run dev
```

(or use `npm run dev:alt`, which sets the same ports inline).

### 5. Run the development servers

```bash
npm run dev
```

This starts Vite and the Express API together.

### 6. Open the app

In the browser, open the URL Vite prints—by default **http://127.0.0.1:5173/** (the dev server binds to `127.0.0.1` per `vite.config.ts`). The UI proxies `/api` to the API port.

## Environment variables

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `VISUAL_EDITOR_VITE_PORT` | No | Dev-only: TCP port for the Vite server (default `5173`). Read in `vite.config.ts`. |
| `VISUAL_EDITOR_API_PORT` | No | Dev-only: TCP port for the Express API (default `3001`). Read in `vite.config.ts` (proxy target) and `server/api.ts`. |

No secrets are used by the app code paths above.

## Available scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Runs Vite and `tsx server/api.ts` in parallel (`concurrently`). |
| `npm run dev:alt` | Same as `dev` but with alternate ports `5180` / `3010` preset. |
| `npm run dev:client` | Vite only (API must be started separately for `/api` to work). |
| `npm run dev:server` | Express API only (`tsx server/api.ts`). |
| `npm run build` | `tsc -b` then `vite build` → static output in `dist/`. |
| `npm run preview` | Serves the production build locally (`vite preview`). |
| `npm run lint` | ESLint on the project. |

There is **no** `test` script in `package.json`.

## Project structure

```
rn-visual-editor/
├── server/
│   └── api.ts              # Express: file CRUD, browse, constants resolution
├── src/
│   ├── App.tsx             # Shell: loading, staging, diff modal, shortcuts
│   ├── main.tsx
│   ├── index.css           # Global tokens + UI styles
│   ├── codegen/            # JSX regeneration from IR
│   ├── editor/             # Toolbar, canvas, tree, property panel, hooks
│   ├── parser/             # TSX → intermediate representation
│   ├── renderer/           # IR → DOM preview (+ base CSS)
│   ├── resolver/           # RN styles → resolved CSS-ish map
│   ├── types/ir.ts         # IR types
│   └── mocks/screens/      # Example screen sources as .txt (not auto-loaded by UI)
├── public/                 # Static assets (e.g. home proxy images)
├── index.html
├── vite.config.ts          # Dev server, /api proxy, port env vars
├── eslint.config.js
├── tsconfig*.json
└── package.json
```

## Usage notes

- After editing styles, use **Stage** to write the generated source to the path currently loaded (`POST /api/file`). The server copies the previous file to `*.bak` first. Comments in `App.tsx` describe this as enabling Metro hot reload when the path lives inside your RN app.
- **Diff** opens a modal comparing loaded file vs generated output on lines touched by style edits (not a full-file diff).
- If no file path is associated with the document (or the path is not on the allowlist), staging shows an error toast.
- On first load, the app requests `DEFAULT_SCREEN` from the API; ensure that path exists and is allowed after you customize paths.

## Development notes

- **Architecture:** Parse → `IRDocument` → style resolution → React renderer for preview; edits accumulate on nodes; `codegen/jsx-writer.ts` emits updated TSX.
- **State:** `useEditorState` holds the IR, selection, hover, and undo/redo stacks (snapshots as JSON-serialized documents).
- **API assumptions:** Browser calls are relative `/api/...`; Vite proxies to Express only in dev. A production deployment would need an equivalent proxy or CORS setup—**not defined in this repo**.
- **Vite define:** `vite.config.ts` replaces `process.env` in the bundle; client code does not read Node env vars beyond what Vite injects at build time.
- **Limitations (from code/comments):** Many navigator-heavy or custom-component screens may not parse to a useful tree; the canvas explains this and points users to LogIn / Calendar / Home behaviors. Proxy previews are explicitly not wired to the editable IR.
- **Tests / CI:** No automated tests or CI workflow files are included.

## Deployment

- `npm run build` produces a static Vite bundle under `dist/`.
- The Express server is used for local filesystem access and is **not** integrated into the Vite build output.
- There is **no** `vercel.json`, Dockerfile, or platform-specific deploy config in the repository. Hosting the static build alone would **not** provide `/api` unless you deploy a separate backend or replace file operations with another approach.

## Contributing

1. Create a branch from `main`.
2. Make focused changes; run `npm run lint` and manual smoke tests (`npm run dev`).
3. Open a pull request describing behavior changes and any path or env assumptions you touched.

## License

No `LICENSE` file is present in this repository. Add one if you intend to distribute or accept contributions under explicit terms.

## Repository hygiene (current gaps)

Items that would make the repo easier for new contributors and reviewers:

| Gap | Notes |
|-----|--------|
| Machine-specific paths | `App.tsx` and `server/api.ts` embed absolute paths; consider config file or env-based roots. |
| No `LICENSE` | Legal terms are unspecified until a license is added. |
| No automated tests | No `test` script or CI; regressions rely on manual checks. |
| No screenshots / recording | Helpful for stakeholders and portfolio viewers. |
| `.env.example` | Provided for optional ports; app does not auto-load `.env` (documented above). |
| `exportOutput` UI | `App.tsx` includes a “Code Changes” modal tied to `exportOutput`, but nothing sets it—dead path as of current code. |
| `src/mocks/screens/*.txt` | Present on disk and partly covered by API allowlist, but the UI does not load them by default. |
