-- Preserve ordinary ROW paths unless the exact record has map placement history.
begin;
set local lock_timeout='2s';
set local statement_timeout='12s';

create or replace function public.pn2_row_ordinary_edit_version_v1(target_row public.doh_highway_row_segments)
returns text language sql immutable set search_path='' as $body$
 select encode(sha256(convert_to(to_jsonb(target_row)::text,'UTF8')),'hex')
$body$;
revoke all on function public.pn2_row_ordinary_edit_version_v1(public.doh_highway_row_segments)
 from public,anon,authenticated,service_role;

do $patch$
declare f text; start_at integer;
begin
 if to_regclass('public.doh_highway_row_map_placements_v2') is null then raise exception 'ROW map v2 placement schema is required'; end if;

 f:=pg_get_functiondef('public.pn2_highway_upsert_row_segment(jsonb)'::regprocedure);
 if strpos(f,'row-ordinary-upsert-map-cas-v1')=0 then
  if strpos(f,'v_insert_only boolean')=0 or strpos(f,'pg_advisory_xact_lock(hashtextextended(v_uid::text || '':highway_p2'', 0))')=0
   or (length(f)-length(replace(f,E'  if v_is_update then\n    update public.doh_highway_row_segments rw','')))
       <>length(E'  if v_is_update then\n    update public.doh_highway_row_segments rw') then
   raise exception 'Unexpected ROW upsert preimage';
  end if;
  f:=replace(f,E'  if v_is_update then\n    update public.doh_highway_row_segments rw',$sql$  -- row-ordinary-upsert-map-cas-v1: after the existing ledger advisory lock.
  if v_is_update and exists(select from public.doh_highway_row_map_placements_v2 m
    where m.workspace_id=v_uid and m.row_id=v_id) then
    if nullif(btrim(coalesce(payload->>'id',payload->>'segment_id',payload->>'segmentId','')),'') is distinct from v_id
      or jsonb_typeof(payload->'expected_row_edit_version_v1') is distinct from 'string'
      or not exists(select from public.doh_highway_row_segments current_row
       where current_row.workspace_id=v_uid and current_row.id=v_id and current_row.section_id=v_section_id
        and public.pn2_row_ordinary_edit_version_v1(current_row)=payload->>'expected_row_edit_version_v1') then
      raise exception using errcode='40001',
       message='รายการเขตทางเปลี่ยนหรือยังไม่ได้โหลดรุ่นล่าสุด กรุณาเปิดแก้ไขใหม่';
    end if;
  end if;

  if v_is_update then
    update public.doh_highway_row_segments rw$sql$);
  execute f;
 end if;

 f:=pg_get_functiondef('public.pn2_highway_list_segments(text,text,integer)'::regprocedure);
 if strpos(f,'row_ledger_edit_cas_v1')=0 then
  if strpos(f,'row_ledger_insert_only_v1')=0
   or (length(f)-length(replace(f,E'        )\n        order by r.route_code, cs.section_code, rw.km_start_m, rw.id','')))
       <>length(E'        )\n        order by r.route_code, cs.section_code, rw.km_start_m, rw.id') then
   raise exception 'Unexpected ROW list preimage';
  end if;
  if (length(f)-length(replace(f,'coalesce(rw.details, ''{}''::jsonb) || jsonb_build_object','')))
    <>length('coalesce(rw.details, ''{}''::jsonb) || jsonb_build_object') then raise exception 'Unexpected ROW detail anchor'; end if;
  f:=replace(f,'coalesce(rw.details, ''{}''::jsonb) || jsonb_build_object',
    '(coalesce(rw.details, ''{}''::jsonb)-''row_edit_version_v1'') || jsonb_build_object');
  f:=replace(f,E'        )\n        order by r.route_code, cs.section_code, rw.km_start_m, rw.id',$sql$        ) || case when exists(select from public.doh_highway_row_map_placements_v2 m
          where m.workspace_id=v_uid and m.row_id=rw.id) then
          jsonb_build_object('row_edit_version_v1',public.pn2_row_ordinary_edit_version_v1(rw))
          else '{}'::jsonb end
        order by r.route_code, cs.section_code, rw.km_start_m, rw.id$sql$);
  f:=replace(f,'''row_ledger_insert_only_v1'',true','''row_ledger_insert_only_v1'',true,''row_ledger_edit_cas_v1'',true');
  execute f;
 end if;

 f:=pg_get_functiondef('public.pn2_highway_commit_import(text)'::regprocedure);
 if strpos(f,'row-legacy-import-map-cas-v1')=0 then
  if strpos(f,'b.source_dataset_version like ''row-csv-v1:%''')=0
   or strpos(f,':highway_p2')=0 then raise exception 'Unexpected public legacy import commit preimage'; end if;
  start_at:=strpos(f,' return public.pn2_highway_commit_import_internal_row_v1(requested_batch_id);');
  if start_at=0 then raise exception 'Unexpected public legacy import commit anchor'; end if;
  f:=overlay(f placing $sql$
 -- row-legacy-import-map-cas-v1: only the checked ROW workflow proves a fresh full-row snapshot.
 if exists(select from public.doh_highway_import_batches b
    join public.doh_highway_import_rows i on i.batch_id=b.id and i.workspace_id=b.workspace_id
    join public.doh_highway_row_segments r on r.workspace_id=i.workspace_id and r.is_active
     and r.section_id=i.normalized->>'section_id'
     and r.km_start_m::text=i.normalized->>'km_start_m' and r.km_end_m::text=i.normalized->>'km_end_m'
    join public.doh_highway_row_map_placements_v2 m on m.workspace_id=r.workspace_id and m.row_id=r.id
   where b.workspace_id=uid and b.id=btrim(coalesce(requested_batch_id,'')) and b.kind='row_csv'
    and b.status='staged' and jsonb_array_length(i.errors)=0) then
  raise exception using errcode='40001',
   message='ไฟล์นี้มีรายการเขตทางที่ยืนยันบนแผนที่แล้ว กรุณาตรวจไฟล์ใหม่จากบัญชีเขตทางก่อนยืนยัน';
 end if;
$sql$ from start_at for 0);
  execute f;
 end if;
end;
$patch$;

notify pgrst,'reload schema';
commit;
