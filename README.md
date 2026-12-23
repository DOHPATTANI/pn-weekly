# PLANNET DOH

Vanilla ESM application with generated app.js/styles.css from src/manifest.json. Read Rules.md and AGENTS.md before changes. Main user documentation is MANUAL.md.

### Release numbering

The sidebar label in `index.html` remains the user-facing release number. Do not edit it manually. Prepare the complete intended product release on the current main, generate its runtime assets, then run the version command **once before staging/committing the final release**:

```sh
git fetch origin main
npm run release:prepare -- --base origin/main
# Explicit major release only (for example 28.39 → 29.0):
# npm run release:prepare -- --base origin/main --major
```

The command increments integer segments (28.9 → 28.10; 28.39 → 28.40), writes the canonical label and an adjacent committed unique intent marker, and is idempotent for the same intent. It never commits, tags, pushes, deploys or touches package/database versions, data, or source asset tokens. A stale/parallel intent must be reconciled with the current main and revalidated before merge. Do not reuse another release's marker; if two candidates reserve the same number, only the one whose marker follows the current main release may pass. Prepare on the rebased/merged current main and keep the intent in the same tested product release tree.

Docs, tests, diagnostics, workflow/tooling-only and DB-only migrations do not increment the visible web version. Published runtime artifacts, their manifest-listed sources, real shell/index changes, and changes to source/build behavior require a release intent. CI checks this read-only, including reruns/dispatch and unchanged-head ancestry; it never edits the label at deploy time. The one bounded marker-free legacy transition 28.38 → 28.39 is reserved for the already-prepared release; adopt managed release preparation after that deployment, and require the first managed 28.40 intent (or an explicit major). All later product changes require their own intent. CI scope removes only a verified label/intent metadata delta if every other index byte is identical; any shell, pin or malformed/stale marker change retains full checks.

Run `npm run test:release` for the release command/guard tests. After Pages publishes, verify the deployed label and asset fingerprints independently; PWA release identity stays bound to actual app/CSS/member digests, not the visible number.

### Highway and pavement runtime modules

- Edit `src/highway-controller.js` for shared highway registry state, loading, map/table bindings and ledger workflows; it generates `highway-controller.js`. Page renderers remain in `src/pages/`.
- Edit `src/pavement-roadnet-form.js`, `src/ledger-review.js` or `src/pavement-roadnet-dialog.js` for pavement form logic, ledger review controls or add/edit dialogs respectively; these generate `pavement-ledger.js`.
- The shell in `src/operations.js` creates the controller and supplies services and mutable shell values through live getters. Do not snapshot the active view, connectivity or selected scope; the controller owns its own registry state and calls shell services for effects.

After editing a source file, run `node tools.mjs source` and `node tools.mjs verify-source`. The order and generated outputs are declared in `src/manifest.json`; do not edit the generated modules directly.

Dashboard v27.3 pure projections and view models are in src/dashboard-selectors.js. See docs/DASHBOARD-DOCUMENT-v27.1.md and DESIGN.md for the flexible dashboard design mapping, and tests/dashboard-contract.mjs for focused invariants. Existing persistence/schema/report owners remain unchanged.

Dashboard layouts are UI-only presets in `DASHBOARD_LAYOUT_PRESETS`: `operational` is the default and `executive` omits optional presentation panels. Both use the same live view model and do not alter stored data, calculations, exports, or reports.

Checks: npm test, node --test tests/dashboard-contract.mjs, npm run qa, npm run qa:audit, node tools.mjs verify-schema, npm run build.

### Weekly screen revalidation

`src/weekly-revalidation.js` owns conditional reads and the `pn-weekly-raw-screen-v1` IndexedDB snapshot store. `src/operations.js` opts in only for the online default weekly scope with no pending workspace edits, and `src/cloud-client.js` sends the versioned marker to `pn2_load_screen`. The release shell enables this in both `index.html` and `404.html`. The first or changed read returns the full screen; a matching scope, revision and validator lets a later unchanged load reuse its verified snapshot. The ordinary loader remains the fallback; offline workspace storage and write semantics do not change.

Focused checks: `node --test tests/weekly-revalidation.test.mjs tests/paid-carry.review.test.mjs` and `node tests/weekly-revalidation.browser.mjs`. The paid queue is a separate capability: `tests/visual/weekly-paid-saved-queue.spec.ts` and `tests/weekly-manual-paid-edit.browser.mjs`.

The separate `pn2_load_weekly_scope_v2` reader is dormant in the default shell and serves a display-only projection for an exact, unlocked draft. A paid row with missing, invalid or out-of-order lifecycle dates stays visible; unsupported or mismatched scopes use the ordinary loader. The projection is never a save payload: editing begins only after the canonical full workspace has been verified and installed.

### Archived report row removal

Archived weekly row details can permanently remove one selected entry when the authoritative report-detail response advertises archive-row removal v1 for the current report and revision. The server refuses stale, mixed, cross-report or predecessor-changing operations. Contract registry, other reports and existing audit history are not rewritten. A per-report marker prevents the exact removed entry from being linked again; ordinary linking still applies to other entries.

The migration installs the capability off by default through the existing archive-amendment RPC grants; enable only after testing the exact frontend and database together. No restore link is offered.

### Local test runtime

Browser checks share `tools/test-runtime.mjs`: an explicit `PN_CHROMIUM` executable takes priority, an installed Playwright browser keeps the pinned CI browser build, and otherwise a locally installed Chromium/Chrome is selected. The installed Playwright executable is selected explicitly so a missing separate headless-shell package does not prevent a full-browser installation from running. Missing browsers produce setup guidance without downloading anything or skipping tests. `npm run test:runtime` checks browser selection independently. Project npm cache is stored under ignored `work/npm-cache` so installation does not depend on a writable home-directory cache.

See [environment readiness and access recovery](docs/ENVIRONMENT-READINESS.md) for confirmed access capabilities, exact network destinations and remaining owner-controlled configuration.

### Visual regression checks

Use `npm run test:visual` to run the Playwright dashboard visual suite. Screenshot comparison is intentionally gated until an approved deterministic visual target and baseline are supplied:

```bash
PLAYWRIGHT_VISUAL_APPROVED=1 PLAYWRIGHT_BASE_URL=https://your-approved-test-target npm run test:visual
```

When local browser dependencies are unavailable, use `docker compose -f docker-compose.visual.yml run --rm visual-test` with the same two environment variables. Playwright reports and failure artifacts are ignored; approved snapshots remain versioned with the test.

### Refreshing a deployed release with open tabs

A normal online refresh loads the latest complete release in that tab; tabs that were not refreshed stay on their own verified release until navigation. If the release is incomplete or the connection is offline, the refreshed tab keeps the last verified complete version. The verified release includes HTML, compiled CSS and JavaScript (including deferred pages), the bundled font, web app manifest and icons. External map/media services and workspace data keep their own loading behavior. No refresh writes contract data or forces other tabs to reload. For the first transition from an older service worker that does not support this feature, the existing update notice may still require closing all PN Weekly tabs once.
