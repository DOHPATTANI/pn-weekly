begin;
-- Phase 2: physically retire the pavement side after phase-1 functions are installed.
-- Rollback: restore side with default both before reverting the old app/RPC contract.
set local lock_timeout = '5s';
select pg_advisory_xact_lock(hashtextextended('00000000-0000-0000-0000-000000000001:highway', 0));
select pg_advisory_xact_lock(hashtextextended('00000000-0000-0000-0000-000000000001:highway_p2', 0));
lock table public.doh_highway_pavement_segments in access exclusive mode;
do $$
begin
  if exists (
    select 1 from pg_attribute where attrelid='public.doh_highway_pavement_segments'::regclass
      and attname='side' and not attisdropped
  ) then
    if exists (select 1 from public.doh_highway_pavement_segments where side is distinct from 'both') then
      raise exception 'พบบัญชีผิวทางที่ยังแยกฝั่ง กรุณาตรวจข้อมูลก่อนถอด side';
    end if;
  end if;
end $$;
do $$
declare target text;
begin
  foreach target in array array[
    'public.pn2_highway_list_segments(text,text,integer)',
    'public.pn2_highway_pavement_distance_v1()',
    'public.pn2_highway_toggle_active(text,text,boolean)',
    'public.pn2_highway_upsert_pavement_segment(jsonb)',
    'public.pn2_highway_stage_import_internal_row_v1(jsonb)',
    'public.pn2_highway_commit_import_internal_row_v1(text)'
  ] loop
    if strpos(coalesce(pg_get_functiondef(to_regprocedure(target)),''), 'pavement-side-compat-v1')=0 then
      raise exception 'ฐานข้อมูลยังไม่พร้อมถอด side ของบัญชีผิวทาง';
    end if;
  end loop;
end $$;

create unique index if not exists doh_highway_pavement_active_lane_key_uidx
  on public.doh_highway_pavement_segments (workspace_id, section_id, survey_year, lane, km_start_m, km_end_m)
  where is_active;

alter table public.doh_highway_pavement_segments drop column if exists side restrict;
notify pgrst, 'reload schema';

commit;
