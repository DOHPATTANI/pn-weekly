begin;

-- Returned public registry CSV can amend Description only. Never use the
-- general section upsert here: an absent/replaced ID must not create a row.
create or replace function public.pn2_highway_commit_control_section_csv_review_v1(rows jsonb, confirmed boolean)
returns jsonb language plpgsql security definer
set search_path=pg_catalog set statement_timeout='15s' set lock_timeout='2s' as $fn$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001';
 item jsonb; scope jsonb; patch jsonb; new_name text;
 prior public.doh_highway_control_sections%rowtype;
 saved public.doh_highway_control_sections%rowtype;
 receipt jsonb:='[]'::jsonb;
 unchanged integer:=0;
begin
 if confirmed is distinct from true or jsonb_typeof(rows) is distinct from 'array' or pg_column_size(rows)>2000000 then
  raise exception using errcode='22023',message='กรุณาตรวจไฟล์และยืนยันเฉพาะรายการแก้ไขก่อนบันทึก';
 end if;
 if jsonb_array_length(rows)>500 then
  raise exception using errcode='22023',message='รองรับการยืนยันครั้งละไม่เกิน 500 รายการ';
 end if;
 if exists(select 1 from jsonb_array_elements(rows) v where jsonb_typeof(v) is distinct from 'object') then
  raise exception using errcode='22023',message='รูปแบบรายการแก้ไขตอนควบคุมไม่ถูกต้อง';
 end if;
 for item in select value from jsonb_array_elements(rows) loop
  scope:=item->'expected';patch:=item->'patch';new_name:=patch->>'section_name';
  if item-array['row_no','expected','patch']<>'{}'::jsonb
    or jsonb_typeof(item->'row_no') is distinct from 'number'
    or coalesce(item->>'row_no','')!~'^[1-9][0-9]{0,5}$'
    or jsonb_typeof(scope) is distinct from 'object'
    or scope-array['section_id','route_id','route_code','section_code','km_start_m','km_end_m','depot_id','updated_at','section_name']<>'{}'::jsonb
    or not scope?&array['section_id','route_id','route_code','section_code','km_start_m','km_end_m','depot_id','updated_at','section_name']
    or exists(select 1 from unnest(array['section_id','route_id','route_code','section_code','updated_at','section_name']) key
          where jsonb_typeof(scope->key) is distinct from 'string' or btrim(scope->>key)='')
    or length(scope->>'section_id')>128 or length(scope->>'route_id')>128
    or length(scope->>'route_code')>128 or length(scope->>'section_code')>128
    or length(scope->>'updated_at')>64
    or jsonb_typeof(scope->'km_start_m') is distinct from 'number'
    or jsonb_typeof(scope->'km_end_m') is distinct from 'number'
    or coalesce(scope->>'km_start_m','')!~'^[0-9]{1,10}$'
    or coalesce(scope->>'km_end_m','')!~'^[0-9]{1,10}$'
    or (scope->'depot_id'<>'null'::jsonb and (
         jsonb_typeof(scope->'depot_id') is distinct from 'string'
         or coalesce(scope->>'depot_id','')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
    or jsonb_typeof(patch) is distinct from 'object' or patch-'section_name'<>'{}'::jsonb
    or jsonb_typeof(patch->'section_name') is distinct from 'string'
    or length(new_name) not between 1 and 300 or new_name<>btrim(new_name) or new_name~'[[:cntrl:]]'
  then raise exception using errcode='22023',message='อนุญาตให้แก้เฉพาะชื่อตอนที่จับคู่กับทะเบียนเดิมได้'; end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(rows) v group by v->'expected'->>'section_id' having count(*)>1) then
  raise exception using errcode='22023',message='พบตอนเดิมซ้ำในรายการยืนยัน';
 end if;

 -- Match the registry and depot writers' lock order, even for a multi-row batch.
 if jsonb_array_length(rows)>0 and not pg_try_advisory_xact_lock(hashtextextended(uid::text||':highway',0)) then
  raise exception using errcode='40001',message='ทะเบียนกำลังเปลี่ยน กรุณาตรวจไฟล์อีกครั้ง';
 end if;
 for item in select value from jsonb_array_elements(rows) loop
  scope:=item->'expected';new_name:=item->'patch'->>'section_name';
  select s.* into prior from public.doh_highway_control_sections s
   join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id and r.is_active
   where s.workspace_id=uid and s.is_active and s.id=scope->>'section_id'
    and s.route_id=scope->>'route_id' and r.route_code=scope->>'route_code' and s.section_code=scope->>'section_code'
    and s.km_start_m=(scope->>'km_start_m')::integer and s.km_end_m=(scope->>'km_end_m')::integer
    and s.depot_id is not distinct from (scope->>'depot_id')::uuid
    and s.updated_at=(scope->>'updated_at')::timestamptz and s.section_name=scope->>'section_name'
   for update of s,r;
  if not found then
   raise exception using errcode='40001',message='ข้อมูลตอนควบคุมหรือหมวดเปลี่ยน กรุณาตรวจไฟล์อีกครั้ง';
  end if;
  if prior.section_name=new_name then unchanged:=unchanged+1;continue;end if;

  update public.doh_highway_control_sections s set section_name=new_name,updated_at=clock_timestamp()
   where s.workspace_id=uid and s.id=prior.id returning s.* into saved;
  if not found or saved.section_name<>new_name or
     to_jsonb(saved)-array['section_name','updated_at'] is distinct from to_jsonb(prior)-array['section_name','updated_at'] then
   raise exception using errcode='40001',message='ตรวจผลบันทึกชื่อตอนเดิมไม่ได้ จึงยกเลิกการบันทึกทั้งชุด';
  end if;
  insert into public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
   values(uid,'section',prior.id,'update',
     jsonb_build_object('id',prior.id,'section_name',prior.section_name),
     jsonb_build_object('id',saved.id,'section_name',saved.section_name));
  receipt:=receipt||jsonb_build_array(jsonb_build_object('row_no',item->'row_no','section_id',saved.id,
     'section_name',saved.section_name,'updated_at',saved.updated_at));
 end loop;
 return jsonb_build_object('supportsControlSectionCsvReviewV1',true,'status','saved',
    'changed_count',jsonb_array_length(receipt),'unchanged_count',unchanged,'updated_rows',receipt);
end;
$fn$;

revoke all on function public.pn2_highway_commit_control_section_csv_review_v1(jsonb,boolean) from public,anon,authenticated,service_role;
grant execute on function public.pn2_highway_commit_control_section_csv_review_v1(jsonb,boolean) to anon,authenticated;
create or replace function public.pn2_highway_control_section_csv_capability_v1()
returns jsonb language sql stable set search_path=pg_catalog as $fn$
 select jsonb_build_object('supportsControlSectionCsvReviewV1',true)
$fn$;
revoke all on function public.pn2_highway_control_section_csv_capability_v1() from public,anon,authenticated,service_role;
grant execute on function public.pn2_highway_control_section_csv_capability_v1() to anon,authenticated;
commit;
notify pgrst, 'reload schema';
