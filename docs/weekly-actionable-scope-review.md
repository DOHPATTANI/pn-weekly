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
