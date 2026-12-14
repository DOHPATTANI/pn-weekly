# Right-of-way CSV geometry atomic save (local prototype only)

Run **node --test tests/row-csv-atomic-prototype.test.mjs**. The harness applies the four relevant checked-in schema migrations to disposable PGlite and creates only the test-local **pn_row_csv_test** schema. It never uses a hosted URL, alters grants, invokes an existing write RPC, or starts a deployment.

## Proposed input and invariants

- One ordered JSON array (1 to 250 selected rows) per transaction. Explicit action **insert** or **replace**. Each item repeats route ID, owner and code, section ID and code, side, and integer station endpoints in metres. The version proof contains expected route and section timestamps and the section reference revision; a replacement additionally claims the existing ROW ID, expected timestamp and geometry revision. Preserve the exact timestamp string without JavaScript Date rounding. An insert cannot claim an existing row/version.
- Locks are the same workspace-scoped advisory keys as the existing writers: **:highway** first for registry changes/active toggles, then **:highway_p2** for import/upsert; active route and section rows are then protected with FOR SHARE, replacement targets with FOR UPDATE. Adjacency is allowed; partial or exact overlaps on the same side or with a both-side claim are rejected, even if earlier rows in the same batch created them. Disjoint side claims may overlap. Missing proofs, changed identities, out-of-bounds spans and duplicate claims fail closed.
- Accepted geometry sources are a supplied, structurally validated 2D GeoJSON LineString, or the active registered full-section line at its expected revision, with known ascending direction and identical station bounds. Coordinates must be numeric WGS84-range positions and the line nondegenerate. No split/interpolation or station matching is inferred. **Supplied geometry is not calibrated by this check**; if production requires certified survey station alignment, authoritative server-side calibration or signed source provenance is still required before release.
- Blank widths/references retain previous values. Explicit zero is a supplied width. A legacy aggregate in **details.row_width_m** is preserved unless explicitly provided and is never split into guessed side widths; other details keys are preserved. Distance remains the existing generated station difference. Replacement does not modify the original source batch, activity, section, side or endpoints; identical geometry does not bump its geometry revision. The audit uses the same section-entity convention and records the complete old/new ROW snapshots (including geometries), row identity and source/reference provenance inside the same transaction. It does not expose a restoration RPC.
- A later validation/write error aborts the whole call and its audit entries. Replaying a committed insert hits the overlap guard; replaying a replacement with the original proof fails stale. Neither is silently treated as a success.

## Before any release

The advisory locks coordinate cooperating writers; the existing exact-key unique index does not prevent all ambiguous overlapping intervals from other entry points. Audit all mutation/activation entry points and rehearse lock ordering, later-row failure and concurrent replacements using separate PostgreSQL sessions before exposing a production contract. PGlite tests check acquired locks and rollback in one session, not two-session contention. Do not assume existing data has no both-side overlaps. Bind confirmed selections and complete preview snapshots to the final transaction, validate and rate-limit input bytes, define audit retention and privileged restoration, and preserve the current access rules. Migration, RPC capability, UI and live rollout are intentionally out of scope for this prototype.

### Two-session PostgreSQL evidence (draft CI only)

The standalone PR-only workflow starts a private disposable PostgreSQL service (no published port, production credentials, deploy or writes outside the fixture). Session A uses the existing Open Access ROW upsert to change the fixture row inside an uncommitted transaction. The observer proves distinct session B is waiting on A's exact workspace advisory lock by matching both pg_locks tags and grant states. After A commits, B must return the stale-revision error, not a timeout; only A's row revision and audit remain, including after B attempted an adjacent insert first.

COM-FEE: run node tests/row-csv-postgres-contention.mjs --pglite-fixture for the sequential SQL rehearsal only. Real lock evidence is pending the first hosted run; PGlite is not a two-session substitute. This covers one legacy ROW writer versus the candidate, not all writer pairs or production lock availability.

### Fixture-only preview and confirmation boundary

The test adapter stores a private snapshot of the input CSV, exact scope proofs and review rows. A confirmation selects only actionable row numbers in that snapshot, explicitly confirms each remap and cannot provide a replacement geometry or scope. It consumes the preview before the scoped reread. A stale reread returns a new unconfirmed preview; a changed scope cannot submit old rows; a newer review supersedes an in-flight prior review. A race after the reread still reaches the fixture transaction locks and is rejected without automatic retry. Empty unchanged and unmatched rows never enter the commit payload.

This is not a runtime adapter or publishable RPC. It does not provide durable server-issued preview tokens, authorization, expiry/replay handling across processes, certified station calibration, global writer-path validation, or a deployment path. The existing UI remains strictly read-only. All writes in these tests go only to the isolated in-process PostgreSQL fixture.

### Durable receipt rehearsal (test schema only)

The disposable PGlite schema persists the opaque handle, scope hash, exact CSV request hash and revision-bound preview hash with the frozen candidates. The confirmation SQL accepts only the row-number group and explicit remaps, locks the staging row, verifies the hashes, expiry and selected candidates, and stores the exact replay receipt in the same transaction as the grouped ROW writes. An exact nonexpired replay returns the existing receipt without another audit or write; different selection fails. The scoped reread can atomically supersede a stale handle with a new, unconfirmed preview. A write racing after the reread either passes SQL revision and overlap verification or rolls back the group and receipt together.

The filesystem-backed regression closes the staging database and resumes confirmation and receipt replay from separate Node processes. This is still an isolated PGlite fixture, not a production capability or fresh two-session PostgreSQL lock test. Access policy, deployment, authenticated trust boundaries (if applicable), staging retention/cleanup and quotas, abuse controls, and production calibration are not implemented. No runtime adapter uses these functions and no changes were made to the UI, public RPCs, or migration directories.

### Browser adapter contract (inactive)

The unbundled `src/row-csv-confirmation.js` accepts only `pn-weekly/row-geometry-confirm-v1`. The preview is bound to the exact route, section, server-issued handle and snapshot hash. Confirmation carries only the handle and explicitly selected reviewed rows, never CSV bytes or replacement geometry. It has no legacy RPC fallback and reports stale or unknown outcomes rather than silently retrying a write.

The disposable database bridge proves the three server-side hashes and exact replay receipt are retained, including a lost client response, and that changed geometry requires a fresh preview. This fixture is not an available production transport. Before activation, the real server must supply the versioned capability, authoritative calibration/scope and lock compatibility; the UI must not announce a successful write without an exact receipt.

### Native overlap guard: legacy-writer rehearsal only

The PR-only PG17 service installs `btree_gist` in its disposable database and adds the proposed ROW-only partial exclusion constraint after existing receipt tests. Distinct psql sessions prove actual legacy activation and staged import commit block behind an uncommitted competing row and then reject on constraint SQLSTATE 23P01, not deadlock or timeout. A rejected mixed batch keeps its previous status and leaves no earlier adjacent row, audit, or durable receipt behind. The direct legacy upsert accepts a waiting write after the competing transaction rolls back; independent adjacent boundary and cross-side duplicate checks run through real RPCs. PGlite verifies the same exact legacy statements sequentially; it cannot verify two-session contention.

Live PostgreSQL 17.11 reports the extension available (1.7) but not installed. No production install, migration, capability RPC or deploy is included. Adding the exclusion constraint requires bounded DDL lock, compatible legacy error handling and verified parent/revision transactions, and removing only `doh_highway_row_active_interval_excl` is the constraint rollback. Do not drop a shared extension as rollback.

### Proof-only integration and release gates

This reanchored slice keeps the locked projections already in main’s SQL fixture. It contains no runtime imports for the planner or confirmation client and changes neither generated bundles nor migration files. Run `node --test tests/roadnet-csv-geometry-plan.test.mjs tests/row-csv-atomic-prototype.test.mjs tests/row-csv-confirmation-client.test.mjs`.

Before proposing activation:

1. Verify the interval guard independently on disposable PostgreSQL 17 and verify its migration and legacy error handling against the deployment baseline. The guard rejects overlaps but establishes neither source fidelity nor receipts.
2. Define the authoritative station calibration for the exact section, side and bounds. Reject unsupported partial registered lines and uncalibrated uploads; a valid GeoJSON LineString alone cannot prove a station match.
3. Implement and review the versioned server capability, frozen stage handle (scope, request hash, snapshot hash, expiry), and commit contract. Commit must recheck route/section/row versions and overlap under lock and save selected rows, audit and exact replay receipt atomically. No fallback to the legacy writer, even on response loss.
4. Rehearse current migrations and documented rollback in a disposable environment, with legacy writers racing stage/commit, stale retries, mixed-group rollback, receipt replay, and preview/cancel against synthetic fixtures. Validate Thai errors and bounded staging retention. Keep the browser writer inactive until a separate gated rollout is reviewed.
