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
- - Source order and live journal order are intentionally separate. The unshipped guard source is `20261214160000`: after the weekly guard and weekly reader sources, before the registry-repair source `20261214164000` in a clean schema rebuild. The live targeted migration receipts are #278 `20261214152840`, #284 `20261214164633`, and #280 `20261214174202`. Never insert, reorder, or repair prior live journal entries to mirror source order. Do not use `supabase db push`.
- Review any live apply as a new, single targeted change with its actual receipt recorded separately. Resume only after matching the existing weekly reader, public/private registry reader, and ROW write/import fingerprints against the reviewed baseline, confirming no dependency or version collision, and passing the native two-session check. Run the bounded preflight immediately before the approved window; redo it after any delay or failed attempt. Recheck the same fingerprints after install or scoped rollback; the guard must not replace any of these functions, ACLs, or settings.
Send only the reviewed guard to the release process. Do not pass it through a generic migration push, rerun a repair, or include another branch.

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
select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as args,
       md5(p.prosrc) as body_md5, p.proacl::text as acl,
       p.prosecdef as security_definer, p.proconfig as settings
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','pn_roadnet_private')
  and p.proname in ('pn2_load_weekly_scope_v2','pn2_highway_list_registry',
                    'pn2_highway_upsert_row_segment','pn2_highway_commit_import')
order by 1,2,3;
select c.contype, obj_description(c.oid,'pg_constraint') as marker,
       pg_get_constraintdef(c.oid) as definition
from pg_constraint c
where c.conrelid='public.doh_highway_row_segments'::regclass
  and c.conname='doh_highway_row_active_interval_excl';
rollback;
```

**Resume only** if both counts are zero, the PostgreSQL 17 native two-session suite passed the exact reviewed commit, the extension is available, all preceding migration receipts are checked, and the short DDL window and backup are confirmed. An unexpected constraint fingerprint, timeout, non-zero count, role/extension mismatch or out-of-order journal is a stop condition. After approved install, use the same read-only transaction to verify exactly one exclusion constraint with the correct definition and marker; do not create a test overlap in the production database. A failed transactional install needs no cleanup writes; re-run preflight before any retry.
