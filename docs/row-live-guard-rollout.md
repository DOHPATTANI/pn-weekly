# ROW guard: install and rollback gate

This candidate moves the PostgreSQL 17 proof into a real migration. Any write path touching active right-of-way intervals (manual save, CSV commit, reactivation) is subject to the same database rule. Adjacent intervals and opposite-side overlaps are permitted; both-sides overlaps are not. No rows are edited by the migration. It does not enable the new CSV writer.

## Before any release
- Review exact tests on disposable PostgreSQL 17, including legacy save vs CSV commit, rollback, and retries.
- Verify live database engine/extension availability, migration roles, and active record quality with only checks and counts. Take a restorable checkpoint. Deploy in a reviewed short DDL window; the migration aborts on lock waits over two seconds or contaminated intervals.
- Confirm save, import and reactivation errors are presented in Thai without leaking details. Native guard readiness alone does not enable the separate revisioned import/receipt integration.

## Rollback
Use a reviewed rollback migration that drops only the constraint `doh_highway_row_active_interval_excl` with a bounded lock; restore the existing behavior without dropping the shared btree_gist extension or mutating records.

## Ordering and deployment
- The #271 no-op fix was released as the single reviewed `highway_row_csv_skip_unchanged` migration. Its applied ledger version is `20261214120208`; the source migration is `20261214112700`. Do not use a broad migration push or edit unrelated journal history to reconcile this difference.
- The unshipped interval guard is ordered after both versions (`20261214120300`). Ship only the scoped guard after verifying current live fingerprints and overlap counts.
