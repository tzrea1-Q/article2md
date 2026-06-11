# article2md Local UI Design Spec

## Product Shape

Build a local single-page task console for `article2md`. The UI is not a website, landing page, account system, database, or archive library. It is a thin local interface over the existing CLI capabilities so the user can archive articles without remembering command flags.

## Design Read

This is a local productivity tool for high-quality AI article archiving. The visual language should be calm, compact, and work-focused: light theme, restrained teal accent, clear form hierarchy, predictable controls, readable status output, and no marketing hero.

## First Screen

The first viewport must be the actual tool:

- Header with product name, local server status, and current output directory hint.
- Mode control for `Single URL` and `Batch URLs`.
- URL input:
  - Single mode uses one URL input.
  - Batch mode uses a multiline textarea and accepts the same URL-list semantics as the CLI: blank lines and full-line `#` comments are ignored.
- Options:
  - Output directory.
  - `skipExisting`.
  - `dryRun`.
  - `force`.
  - `imageRetries`.
  - `imageTimeoutMs`.
- Primary action: `Archive`.
- Secondary action: `Reset`.
- Result panel showing status, per-URL results, output paths, quality, warnings, and errors.

## Behavior

- `node .\src\index.js ui` starts a local HTTP server and prints the URL.
- The server serves static UI files from `src/ui/public`.
- `GET /api/config` returns normalized defaults loaded from `article2md.config.json`.
- `POST /api/archive` accepts JSON and dispatches:
  - Single mode to `saveArticle`.
  - Batch mode to `runBatch` using a temporary URL list generated from the submitted textarea.
- The response returns:
  - `ok: true` and a normalized result on success.
  - `ok: false` and an error message on request-level errors.
- Batch item failures do not make the whole request fail when `runBatch` succeeds.

## Constraints

- Reuse existing `saveArticle` and `runBatch`; do not duplicate article extraction or image logic.
- No external frontend framework in this batch.
- No database, history browser, background job system, auth, or remote deployment.
- The UI should work in modern Chromium.
- The UI should be responsive from desktop to narrow laptop/mobile widths.
- Keep visible copy short and practical.

## Visual System

- Theme: light neutral background with white tool surfaces.
- Accent: teal for primary action and selected mode.
- Radii: 8px for controls and panels.
- Typography: system sans-serif, dense but readable.
- Layout: two-column desktop workbench, collapsing to single-column on narrow screens.
- States: idle, running, success, warning, failed, and empty result.

## Acceptance Criteria

- `npm test` passes.
- `node .\src\index.js --help` lists `ui`.
- `node .\src\index.js ui --port 4312` starts a local server and prints `http://localhost:4312`.
- Browser can load the UI.
- `GET /api/config` returns defaults.
- `POST /api/archive` supports a dry-run single URL flow.
- `POST /api/archive` supports a dry-run batch flow and returns per-item status.
- UI renders without overlapping text at desktop and mobile widths.
