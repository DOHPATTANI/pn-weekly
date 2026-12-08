# PN Weekly Roadnet — private-source / shared-summary candidate

Not a deployment migration. These files do not perform data changes, cleanup, re-import, or production verification. Run `node --test tools/roadnet-privacy/read-only.test.mjs` against a clean checkout with the repository's pinned PGlite dependency; the test builds a new in-memory database with synthetic markers and both checked-in Roadnet migrations.

| Path | Present shared behavior | Candidate shared behavior |
| --- | --- | --- |
| Registry search and history | Routes, sections, and full before/after payloads | Same approved reference routes/sections; audit event header without snapshots |
| Batch list and detail | Original file name/hash, raw and normalized rows, complete diagnostics | Batch statuses and counts; numeric ranges, enumerated side, and generic diagnostic presence only |
| Committed ROW list | Spans, widths, and free-text evidence | Same spans/widths and existing geometry; no legal reference or batch linkage |
| Direct tables and private helpers | Direct SELECT on batches, rows, audit, and ROW table | No shared-role direct SELECT to those four tables; helper schema inaccessible |
| Phase 2 input | Shared stage, commit, and discard endpoints | Stops shared stage/commit/discard; no newly granted writer |
| General PN reports and Phase 1 route registry | Existing behavior | Unchanged by this candidate |

Full source-based CSV/GeoJSON exports after reopening a batch on another browser, source filename, original diagnostics, full before/after audit diffs, and legal evidence are intentionally **not** available on the shared surface. Existing UI actions must be gated before any adoption; a SQL-only rollout would leave non-working actions in the UI. Existing input files, raw rows, snapshots, and evidence stay server-side and are not deleted. Approved map geometry is retained; this is not a new approval or validation of all stored map attributes.

For a full replacement, only an independently authorized, short-lived, exact PN-project / workspace / batch / action capability (or existing trusted operator channel) should read full exports, private diagnostics, evidence or snapshots. Issue/import guards must recheck active scope and expiry server-side and use transactional/idempotent writes for the exact allowed import, never anonymous write grants. Do not reuse credentials from another project. No issuer, API, actual access changes or supported cross-browser full export is included here.

Before any production proposal: review exact deployed catalog/privilege inheritance, confirm the PN release workflow and UI's gated controls with synthetic browser fixtures, test disposable managed PostgreSQL, separately audit current Phase 1 writer permissions, and approve the exact workflow change. No automatic reversal; re-enabling the previous broad grants would reopen exposure.
