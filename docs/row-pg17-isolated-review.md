# Disposable ROW CSV guard verification

This branch extracts the PG17 reproduction from #252 at `ad45d5f` onto `9997bfa`. It changes no application, migration, real database, access rules or release workflow. The PR-only PG17 container has no published port or production credentials. The test reads existing migration files and installs the proof-only schema and `btree_gist` solely in its synthetic database.

- Original test: legacy upsert vs candidate confirmation; rollback of an earlier grouped write when a later stale revision is rejected; exact same-handle receipt replay without a duplicate write, different selection rejected.
- Exclusion test: actual legacy upsert, activate, stage/commit and isolated constraint SQL. Distinct session barriers via `pg_blocking_pids` distinguish waiting from early validation. A competing activation or staged commit must fail with constraint `23P01`, not time out; verify row, audit and receipt counts, previous batch state, and no partially inserted adjacent row. A competing upsert proceeds if the blocker rolls back. Adjacent compatible legacy commit still passes.
- For local sequential proof, run `node tests/row-csv-postgres-contention.mjs --pglite-fixture`. This does not prove two-session behavior; only the hosted disposable PostgreSQL service runs that gate.

## Decision and rollback

Keep the capability disabled. The proposed native exclusion applies only to active ROW intervals, uses half-open bounds and side ranges (both blocks either side), and introduces no new advisory lock. Live inspection provided by parent: PostgreSQL 17.11; `btree_gist` is available 1.7 but not installed. Any production install would require separate review and approval, exact migration and extension-layout verification, bounded DDL lock and existing data preflight, Thai legacy errors and active parent/revision checks. To undo a future constraint, drop only `doh_highway_row_active_interval_excl` via reviewed rollback migration; never drop a shared extension as part of rollback. For this PR, revert the six test/docs files; nothing writes to production.
