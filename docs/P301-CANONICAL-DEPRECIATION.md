# P.3-01 canonical depreciation catalog (staged)

This is a web-only refactor from the clean c80df269 release. No schema change, provider or role change, real data rewrite, or new RPC/grant.

- Normal working screens already receive `settings.depreciationCatalog` through `pn2_load_screen`. The existing workspace cache retains it for offline use. When missing or invalid, new calculation is pending, shows a retry message, and never invents a zero rate or classifies an item as an expense. Complete previously confirmed explicit values remain readable; P.3-01 edits wait for the catalog. There is no catalog seed write-back from the app.
- All-year P.3-01 export keeps its slim existing RPC and joins the catalog from a workspace snapshot only when both replies have the same revision. When the current workspace does not match, the browser requests the same authorized screen source before refusing an inconsistent export. It never sends the catalog back to Supabase.
- Historical reports/records are not rewritten; repository rate and fiscal-year calculation formulas are unchanged. The 84-row baseline fixture is retained under tests, not bundled. 576 exact source-rule results match the prior build for every code and named variant. A changed synthetic source life changes the calculated result, verifying use of live-sourced values.
- A read-only production aggregate matched catalog shape/content against the old seed through PostgreSQL JSONB digest, and confirmed that the screen and export revisions agreed while the slim export omitted the catalog. No individual real records were retrieved or copied into this change.

Review locally with `npm test`, `node tests/p301-export-dto.mjs`, `npm run build`, and the existing isolated browser QA at `npm run qa`. Compare the private draft against the same clean baseline, not the unrelated developing main branch.
