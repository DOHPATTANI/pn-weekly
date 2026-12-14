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
- The unshipped interval guard source is `20261214160000`. It follows #274 source `20261214124900`, #278 source `20261214141000` and applied ledger `20261214152840`, and the reserved #280 source `20261214150000`. Before attempting installation, confirm #280 is applied or explicitly withdrawn, and confirm its actual ledger version is strictly earlier than the guard. If the reservation/journal order changes or is unclear, stop and reserve a new guard version; do not rewrite an applied migration.
- Send only the reviewed guard to the release process. Do not pass it through a generic migration push, rerun a repair, or include another branch.

## Read-only production preflight

Run the following as a read-only, bounded check; retain only counts and version metadata, not row IDs or geometry:

```sql
begin read only;
set local statement_timeout = '10s';
set local lock_timeout = '2s';
select current_setting('server_version_num') as engine,
       to_regnamespace('extensions') is not null as extension_schema,
       exists (select 1 from pg_available_extensions where name='btree_gist') as extension_available;
select version from supabase_migrations.schema_migrations
where version >= '20261214120208'
order by version;
select count(*) as invalid_active_intervals
from public.doh_highway_row_segments
where is_active is true and (
  workspace_id is null or section_id is null or km_start_m is null or km_end_m is null
  or km_start_m >= km_end_m or side is null or side not in ('left','right','both')
);
select count(*) as overlapping_active_pairs
from public.doh_highway_row_segments a
join public.doh_highway_row_segments b
  on a.workspace_id=b.workspace_id and a.section_id=b.section_id and a.id<b.id
where a.is_active is true and b.is_active is true
  and a.km_start_m<b.km_end_m and b.km_start_m<a.km_end_m
  and (a.side=b.side or a.side='both' or b.side='both');
select c.contype, obj_description(c.oid,'pg_constraint') as marker,
       pg_get_constraintdef(c.oid) as definition
from pg_constraint c
where c.conrelid='public.doh_highway_row_segments'::regclass
  and c.conname='doh_highway_row_active_interval_excl';
rollback;
```

**Resume only** if both counts are zero, the PostgreSQL 17 native two-session suite passed the exact reviewed commit, the extension is available, all preceding migration receipts are checked, and the short DDL window and backup are confirmed. An unexpected constraint fingerprint, timeout, non-zero count, role/extension mismatch or out-of-order journal is a stop condition. After approved install, use the same read-only transaction to verify exactly one exclusion constraint with the correct definition and marker; do not create a test overlap in the production database. A failed transactional install needs no cleanup writes; re-run preflight before any retry.
