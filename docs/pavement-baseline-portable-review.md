# Portable pavement baseline schema (local review only)

New version: 20261222003200_pavement_baseline_portable_schema_v1.sql. The production receipts are immutable, and are not included in this package.

- 20261221203850 SHA-256: 3c7e662cfcc77f9ea652cc4c212aa17c7807e18e94b986379b2ba78f614e2cfe. Reuse table and direct privileges (lines 1–16), save RPC and execute grants (80–115).
- 20261221204005 SHA-256: 2a5ade3072cc37844fcf28c51e9480d595d3314901813006ef30f2fdd573285c. Reuse final read RPC (3–64) and notification/commit (66–67).
- Excludes the production-only lock, counts and batched seed (203850 lines 117–166). Empty installs must remain empty. No registry, legacy RPC or prior migration edits.
- HOLD any production dispatch and do not merge as release-ready while Git and the production migration ledger are unmatched. Record all missing versions with exact hashes and verify preinstalled schema before deciding the supported release procedure. Do not mark historical versions repaired to make a check pass. If this prototype is abandoned, remove it locally; do not drop the production table or stored lines.
