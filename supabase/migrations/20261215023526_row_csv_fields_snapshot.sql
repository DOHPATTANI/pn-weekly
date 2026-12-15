-- Review and confirm attributes only. Registered and existing geometry is never imported.
begin;

-- Keep the previously exposed signatures. Only the guarded entrypoints can
-- create or commit versioned batches; unguarded historical imports still work.
do $install$
begin
 if to_regprocedure('public.pn2_highway_stage_import_internal_row_v1(jsonb)') is null
  and to_regprocedure('public.pn2_highway_commit_import_internal_row_v1(text)') is null then
  alter function public.pn2_highway_stage_import(jsonb) rename to pn2_highway_stage_import_internal_row_v1;
  alter function public.pn2_highway_commit_import(text) rename to pn2_highway_commit_import_internal_row_v1;
 elsif to_regprocedure('public.pn2_highway_stage_import_internal_row_v1(jsonb)') is null
  or to_regprocedure('public.pn2_highway_commit_import_internal_row_v1(text)') is null then
  raise exception 'ROW CSV v1: incomplete previous installation';
 end if;
end
$install$;
revoke all on function public.pn2_highway_stage_import_internal_row_v1(jsonb),public.pn2_highway_commit_import_internal_row_v1(text) from public,anon,authenticated,service_role;

create or replace function public.pn2_highway_stage_import(payload jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='30s' as $$
begin
 if btrim(coalesce(payload->>'source_dataset_version',payload->>'sourceDatasetVersion','')) like 'row-csv-v1:%' then
  raise exception using errcode='22023',message='กรุณาตรวจไฟล์เขตทางจากหน้ารุ่นล่าสุด';
 end if;
 return public.pn2_highway_stage_import_internal_row_v1(payload);
end
$$;

create or replace function public.pn2_highway_commit_import(requested_batch_id text)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='30s' as $$
declare uid constant uuid:='00000000-0000-0000-0000-000000000001';
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0));
 if exists(select 1 from public.doh_highway_import_batches b where b.workspace_id=uid
  and b.id=btrim(coalesce(requested_batch_id,'')) and b.source_dataset_version like 'row-csv-v1:%') then
  raise exception using errcode='22023',message='กรุณายืนยันชุดเขตทางจากหน้ารุ่นล่าสุด';
 end if;
 return public.pn2_highway_commit_import_internal_row_v1(requested_batch_id);
end
$$;
revoke all on function public.pn2_highway_stage_import(jsonb),public.pn2_highway_commit_import(text) from public;
grant execute on function public.pn2_highway_stage_import(jsonb),public.pn2_highway_commit_import(text) to anon,authenticated,service_role;


create or replace function public.pn2_row_csv_scope_snapshot_v1(sections text[])
returns text language sql stable set search_path='' as $$
 select encode(sha256(convert_to(jsonb_build_object(
   'sections',coalesce((select jsonb_agg(jsonb_build_array(to_jsonb(s),to_jsonb(r)) order by s.id)
     from public.doh_highway_control_sections s join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id
     where s.workspace_id='00000000-0000-0000-0000-000000000001' and s.id=any(sections)), '[]'),
   'rows',coalesce((select jsonb_agg(to_jsonb(l) order by l.id)
     from public.doh_highway_row_segments l
     where l.workspace_id='00000000-0000-0000-0000-000000000001' and l.is_active and l.section_id=any(sections)), '[]')
 )::text,'UTF8')),'hex');
$$;
revoke all on function public.pn2_row_csv_scope_snapshot_v1(text[]) from public,anon,authenticated;

create or replace function public.pn2_highway_stage_row_csv_v1(payload jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='20s' set lock_timeout='2s' as $$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001';
 section_ids text[]; scope_version text; safe_rows jsonb; digest text; staged jsonb;
begin
 if jsonb_typeof(payload->'rows') is distinct from 'array' then
  raise exception using errcode='22023',message='กรุณาเลือกไฟล์ CSV เขตทาง';
 end if;
 if jsonb_array_length(payload->'rows') not between 1 and 2000 then
  raise exception using errcode='22023',message='ไฟล์เขตทางต้องมี 1 ถึง 2,000 แถว';
 end if;
 select array_agg(distinct e->'normalized'->>'section_id' order by e->'normalized'->>'section_id'),
  jsonb_agg(jsonb_build_object('row_no',e->'row_no','normalized',jsonb_build_object(
   'section_id',e->'normalized'->'section_id','side',e->'normalized'->'side',
   'km_start_m',e->'normalized'->'km_start_m','km_end_m',e->'normalized'->'km_end_m',
   'row_width_left_m',e->'normalized'->'row_width_left_m','row_width_right_m',e->'normalized'->'row_width_right_m',
   'row_width_m',e->'normalized'->'row_width_m','legal_reference',e->'normalized'->'legal_reference'),
   'errors',coalesce(e->'errors','[]')) order by pos)
 into section_ids,safe_rows from jsonb_array_elements(payload->'rows') with ordinality as f(e,pos);
 if array_position(section_ids,null) is not null then
  raise exception using errcode='22023',message='ระบุตอนควบคุมให้ครบทุกแถวก่อนนำเข้า';
 end if;

 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway',0));
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0));
 scope_version:='row-csv-v1:'||public.pn2_row_csv_scope_snapshot_v1(section_ids);
 digest:=encode(sha256(convert_to(jsonb_build_array(scope_version,safe_rows)::text,'UTF8')),'hex');
 staged:=public.pn2_highway_stage_import_internal_row_v1(jsonb_build_object('kind','row_csv','file_name',left(coalesce(payload->>'file_name','เขตทาง.csv'),160),
  'file_sha256',digest,'source_dataset_version',scope_version,'rows',safe_rows));
 return staged;
end
$$;

create or replace function public.pn2_highway_commit_row_csv_v1(requested_batch_id text)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='30s' set lock_timeout='2s' as $$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001';
 batch public.doh_highway_import_batches%rowtype; section_ids text[]; checked_rows integer; saved jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway',0));
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0));
 select b.* into batch from public.doh_highway_import_batches b
 where b.workspace_id=uid and b.id=requested_batch_id and b.kind='row_csv';
 if not found or coalesce(batch.source_dataset_version,'')!~'^row-csv-v1:[a-f0-9]{64}$' then
  raise exception using errcode='22023',message='กรุณาตรวจไฟล์เขตทางใหม่ก่อนยืนยัน';
 end if;
 if batch.status='committed' then return public.pn2_highway_commit_import_internal_row_v1(requested_batch_id); end if;
 if batch.status<>'staged' then raise exception using errcode='22023',message='ชุดนำเข้าเขตทางไม่อยู่ในสถานะที่ยืนยันได้'; end if;

 select array_agg(distinct r.normalized->>'section_id'),count(*)::integer
 into section_ids,checked_rows from public.doh_highway_import_rows r
 where r.workspace_id=uid and r.batch_id=batch.id and jsonb_array_length(r.errors)=0 and r.normalized is not null
  and r.normalized->>'geometry' is null;
 if checked_rows<>batch.row_count or checked_rows=0 or array_position(section_ids,null) is not null then
  raise exception using errcode='22023',message='ไฟล์มีแถวไม่ถูกต้อง กรุณาแก้ไฟล์แล้วตรวจใหม่';
 end if;
 if batch.source_dataset_version is distinct from 'row-csv-v1:'||public.pn2_row_csv_scope_snapshot_v1(section_ids) then
  raise exception using errcode='40001',message='ข้อมูลเขตทางเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจใหม่ก่อนบันทึก';
 end if;
 if exists(select 1 from public.doh_highway_import_rows r
  join public.doh_highway_control_sections s on s.workspace_id=uid and s.id=r.normalized->>'section_id'
  join public.doh_highway_routes rt on rt.workspace_id=uid and rt.id=s.route_id
  where r.workspace_id=uid and r.batch_id=batch.id and (not s.is_active or not rt.is_active
   or (r.normalized->>'km_start_m')::integer<s.km_start_m or (r.normalized->>'km_end_m')::integer>s.km_end_m)) then
  raise exception using errcode='22023',message='ช่วง กม. อยู่นอกตอนควบคุมหรือทะเบียนหยุดใช้งาน';
 end if;
 saved:=public.pn2_highway_commit_import_internal_row_v1(requested_batch_id);
 if coalesce((saved->'batch'->>'error_count')::int,-1)<>0 then
  raise exception using errcode='23P01',message='ช่วง กม. เขตทางทับซ้อนหรือไม่ถูกต้อง ไม่มีแถวถูกบันทึก';
 end if;
 return saved;
end
$$;
revoke all on function public.pn2_highway_stage_row_csv_v1(jsonb),public.pn2_highway_commit_row_csv_v1(text) from public;
grant execute on function public.pn2_highway_stage_row_csv_v1(jsonb),public.pn2_highway_commit_row_csv_v1(text) to anon,authenticated,service_role;

notify pgrst, 'reload schema';
commit;
