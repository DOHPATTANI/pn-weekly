-- Shared database rule for form saves, CSV commits, and reactivation.
-- Does not change privileges, RPC signatures, records, or geometry.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '20s';
set local search_path = pg_catalog, public, extensions;

do $guard$
declare
 ext_namespace text;
 existing_type "char";
 existing_marker text;
begin
 if exists (
  select 1 from public.doh_highway_row_segments
  where is_active is true and (
   workspace_id is null or section_id is null or km_start_m is null or km_end_m is null
   or km_start_m >= km_end_m or side is null or side not in ('left','right','both')
  )
 ) then
  raise exception using errcode='23514', message='พบช่วงเขตทางที่ข้อมูลไม่ครบหรือไม่ถูกต้อง ยังไม่ได้เปลี่ยนฐานข้อมูล';
 end if;

 select c.contype, obj_description(c.oid,'pg_constraint')
 into existing_type, existing_marker
 from pg_constraint c
 where c.conrelid='public.doh_highway_row_segments'::regclass
 and c.conname='doh_highway_row_active_interval_excl';
 if found then
  if existing_type='x' and existing_marker='PN Weekly ROW active interval guard v1' then return; end if;
  raise exception using errcode='42710', message='พบกติกากันช่วงทับชื่อเดียวกัน แต่ไม่ใช่รุ่นที่คาดไว้';
 end if;

 if to_regnamespace('extensions') is null then
  raise exception using errcode='3F000', message='ไม่พบ schema extensions สำหรับ btree_gist';
 end if;
 create extension if not exists btree_gist with schema extensions;
 select n.nspname into strict ext_namespace
 from pg_extension e join pg_namespace n on n.oid=e.extnamespace
 where e.extname='btree_gist';
 perform set_config('search_path',format('pg_catalog, public, %I',ext_namespace),true);

 -- Hold a bounded table lock so the existing-data check cannot race another writer.
 lock table public.doh_highway_row_segments in access exclusive mode;
 if exists (
  select 1 from public.doh_highway_row_segments
  where is_active is true and (
   workspace_id is null or section_id is null or km_start_m is null or km_end_m is null
   or km_start_m >= km_end_m or side is null or side not in ('left','right','both')
  )
 ) then
  raise exception using errcode='23514', message='พบช่วงเขตทางที่ข้อมูลไม่ครบหรือไม่ถูกต้อง ยังไม่ได้เปลี่ยนฐานข้อมูล';
 end if;
 if exists (
  select 1 from public.doh_highway_row_segments a
  join public.doh_highway_row_segments b on a.workspace_id=b.workspace_id and a.section_id=b.section_id and a.id<b.id
  where a.is_active is true and b.is_active is true
  and a.km_start_m<b.km_end_m and b.km_start_m<a.km_end_m
  and (a.side=b.side or a.side='both' or b.side='both')
 ) then
  raise exception using errcode='23P01', message='พบช่วงเขตทางทับซ้อนเดิม ยังไม่ได้เปลี่ยนฐานข้อมูล';
 end if;

 alter table public.doh_highway_row_segments add constraint doh_highway_row_active_interval_excl
 exclude using gist (
  workspace_id with =, section_id with =, int4range(km_start_m,km_end_m,'[)') with &&,
  (case side when 'left' then int4range(0,1,'[)') when 'right' then int4range(1,2,'[)') else int4range(0,2,'[)') end) with &&
 ) where (is_active);
 comment on constraint doh_highway_row_active_interval_excl on public.doh_highway_row_segments
 is 'PN Weekly ROW active interval guard v1';
end
$guard$;
notify pgrst, 'reload schema';
commit;
