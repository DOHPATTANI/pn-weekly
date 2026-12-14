# Weekly actionable read experiment (disabled)

The test-only SQL models a projection for an exact current draft report, fiscal year, funding source and workspace revision. A paid row is excluded from the default list only when its payment evidence is consistent; paid history, corrections, locked reports and unsupported filters continue through the existing full-workspace path. Totals still include every eligible contract. The projection is display data, never a mutation payload. No production runtime file, migration, deploy job, grants or RLS are changed.

Run the self-contained checks:
  node --test --test-concurrency=1 tests/weekly-scoped-read.test.mjs tests/weekly-screen-scope-guard.test.mjs

The optional compatibility review tests an opt-in pn2_load_screen marker with a disposable PGlite database and an authorized read-only fixture directory (PN_REVIEW_DEFINITIONS). Run node --test tests/weekly-screen-compat.test.mjs only with that fixture. No live database should be contacted. The broad pn2_load_report_detail RPC is not a drop-in replacement for the projection.

Before activation: verify the versioned server contract and ACL against the current definitions in a non-production environment; require exact scope and revision parity; prove legacy/no-marker calls, old-server fallback, paid status/date inconsistencies and case-specific notes/names/baselines; verify cached/offline scope, no mixed workspace writes, and server-side revision/payment-state recheck in the same save transaction. Keep manual corrections and history on the verified complete-workspace route. Measure first useful paint, request count and transferred bytes in comparable runs; synthetic payload counts alone are not live performance claims. Rollback is disabling the entry point; currently it has no production entry point.

## Authorized routine compatibility check (2026-12-14)
- On COM-FEE, a catalog-only read supplied the current screen and scope routine definitions to a disposable PGlite database with synthetic rows. The routine definitions were not committed, and the temporary fixture was removed.
- The existing compatibility test passed unchanged default body bytes across six representative scopes, masked anon/authenticated/public-role behavior and scope ACL/definition preservation through local install and rollback. The weekly projection and fallback passed on the same fixture.
- This is a compatibility test, not activation. The live application and database were not changed. A server-side stale-payment check and deliberate manual correction/locked/offline parity still gate wiring.

## Disposable write interlock (2026-12-14)
`src/operations.js` flushOutbox rebases against remote data and resubmits the current revision; comparison of individually changed fields therefore does not itself establish that a contract is still unpaid. The checked-in `20261018105756_task_scoped_personnel_and_writes.sql` definition of pn2_save_entry locks and verifies workspace revision and checks incoming payment values, but the ordinary write branch does not reject an already-paid old entry, and the lifecycle delegation occurs before old_entry is read. These are source observations, not a claim about production runtime parity or an observed overwrite.

The fixture holds the workspace lock, checks revision and reads stored payment evidence before mutating each target, with mixed batches rolled back on any conflict. Ordinary changes cannot alter payment lifecycle in this model; those edits remain on the existing full flow. A changed paid row requires an explicit single-row manual correction; a no-op does not increment revision. The fixture protects a paid label or an existing date conservatively even when a legacy row is inconsistent.

Run: node --test --test-concurrency=1 tests/weekly-write-interlock.test.mjs

The scenario simulates another committed payment followed by a stale request and a rebase onto the current revision; it does not claim two-session load testing. Before activation, use exact authorized deployed writer definitions in an isolated PostgreSQL instance and prove lock parity across online save, bulk review, offline retries, lifecycle, and archive/manual routes. Validate normalized and document projections, legacy date evidence and fresh confirmation after changes to any relevant row. A client boolean in this fixture represents workflow, not identity or authorization. Do not wire the model to production or deploy it as an RPC.

## Real PostgreSQL contention check (CI service only)
The standalone weekly-scope-contention-qa workflow runs a PostgreSQL 17 container and connects only to its mapped loopback port using disposable credentials. It does not deploy or read project secrets. The script watches pg_blocking_pids before releasing each holder, proves both lock orders, checks stale and fresh-revision rollback against complete synthetic state, and requires a new confirmation after the reviewed revision becomes stale. The service establishes behavior of the model, not of the deployed writer or its other entry points. It must pass as its own QA check before citing two-session evidence.
