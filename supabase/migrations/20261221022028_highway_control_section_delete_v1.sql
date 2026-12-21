-- Control Section hard-delete guard; no records are changed by installation.
begin;
set local lock_timeout='2s';
set local statement_timeout='12s';

create or replace function public.pn2_highway_read_control_section_delete_v1(target_section_id text)
returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='4s' as $body$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001'::uuid;
 authority record; links jsonb; schema_supported boolean; revision text;
 road_key text; control_key text; has_links boolean;
begin
 if target_section_id is null or length(target_section_id) not between 1 and 128 or btrim(target_section_id)<>target_section_id then
  raise exception using errcode='22023', message='กรุณาระบุตอนควบคุมที่ต้องการตรวจ';
 end if;
 select s.id,s.route_id,r.route_code,s.section_code,s.section_name,s.is_active,
  encode(sha256(convert_to(jsonb_build_array(to_jsonb(s),r.id,r.route_code,r.is_active)::text,'UTF8')),'hex') as digest
 into authority
 from public.doh_highway_control_sections s
 join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
 where s.workspace_id=uid and s.id=target_section_id;
 if not found then
  return jsonb_build_object('supportsControlSectionDeleteV1',true,'status','not-found','section',null,'expected',null);
 end if;
 revision:=authority.digest;
 road_key:=case when authority.route_code~'^[0-9]{1,4}$' then lpad(authority.route_code,4,'0') else null end;
 control_key:=case when authority.section_code~'^[0-9]{1,4}$' then lpad(authority.section_code,4,'0') else null end;

 -- Future FKs fail closed, including CASCADE/SET NULL even if currently empty.
 select not exists(select from pg_constraint c where c.contype='f'
  and c.confrelid='public.doh_highway_control_sections'::regclass and (
   c.confdeltype not in ('a','r') or c.condeferrable or not (
    (c.conrelid='public.doh_highway_pavement_segments'::regclass and c.conname='doh_highway_pavement_segments_section_id_fkey')
    or (c.conrelid='public.doh_highway_row_segments'::regclass and c.conname='doh_highway_row_segments_section_id_fkey')
    or (c.conrelid='public.pn2_registry_segments'::regclass and c.conname='pn2_registry_segments_highway_section_fk')
   )))
  and (select count(*) from pg_constraint c where c.contype='f'
    and c.confrelid='public.doh_highway_control_sections'::regclass)=3 into schema_supported;

 select jsonb_build_object(
  'contracts',(select count(distinct c.registry_id) from public.pn2_registry_segments c
    where c.workspace_id=uid and c.highway_section_id=target_section_id),
  'pavement',(select count(*) from public.doh_highway_pavement_segments p where p.section_id=target_section_id),
  'row',(select count(*) from public.doh_highway_row_segments w where w.section_id=target_section_id),
  'provisionalDrafts',(select count(*) from public.doh_highway_row_endpoint_drafts_v1 d where d.section_id=target_section_id),
  'imports',(select count(distinct b.id) from public.doh_highway_import_batches b
    join public.doh_highway_import_rows ir on ir.batch_id=b.id and ir.workspace_id=b.workspace_id
    where b.workspace_id=uid and b.status in ('staged','committed')
      and (ir.normalized->>'section_id'=target_section_id or ir.normalized->>'sectionId'=target_section_id)),
  'legacyContracts',(select count(distinct c.registry_id) from public.pn2_registry_segments c
    where c.workspace_id=uid and c.highway_section_id is null and road_key is not null and control_key is not null
     and btrim(c.road_no)~'^[0-9]{1,4}$' and lpad(btrim(c.road_no),4,'0')=road_key
     and btrim(c.control_section)~'^[0-9]{1,4}$' and lpad(btrim(c.control_section),4,'0')=control_key),
  'assetHistory',(select count(*) from public.pn2_asset_locations a
    where a.workspace_id=uid and road_key is not null and control_key is not null
     and btrim(a.road_no)~'^[0-9]{1,4}$' and lpad(btrim(a.road_no),4,'0')=road_key
     and btrim(a.control_section)~'^[0-9]{1,4}$' and lpad(btrim(a.control_section),4,'0')=control_key)
 ) into links;
 select exists(select from jsonb_each_text(links) where value::bigint>0) into has_links;
 return jsonb_build_object('supportsControlSectionDeleteV1',true,
  'status',case when schema_supported and not has_links then 'ready' else 'blocked' end,
  'schemaSupported',schema_supported,'links',links,
  'section',jsonb_build_object('id',authority.id,'routeCode',authority.route_code,'sectionCode',authority.section_code,
   'name',authority.section_name,'isActive',authority.is_active),
  'expected',case when schema_supported and not has_links then jsonb_build_object('sectionId',authority.id,'revision',revision) else null end);
end;
$body$;

create or replace function public.pn2_highway_delete_control_section_v1(target_section_id text,expected jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='6s' set lock_timeout='2s' as $body$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001'::uuid;
 before_section jsonb; current_preview jsonb; deleted_id text;
begin
 if target_section_id is null or length(target_section_id) not between 1 and 128 or btrim(target_section_id)<>target_section_id
   or jsonb_typeof(expected) is distinct from 'object' or pg_column_size(expected)>1024
   or expected->>'sectionId' is distinct from target_section_id
   or coalesce(expected->>'revision','')!~'^[a-f0-9]{64}$' then
  raise exception using errcode='22023', message='กรุณาเปิดตรวจรายการและยืนยันตอนควบคุมเดิมก่อนลบ';
 end if;
 -- Serialize with existing registry and ledger/import writers, in their established order.
 if not pg_try_advisory_xact_lock(hashtextextended(uid::text||':highway',0))
  or not pg_try_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0)) then
  raise exception using errcode='40001', message='ทะเบียนกำลังเปลี่ยน กรุณาเปิดตรวจอีกครั้ง';
 end if;
 -- Legacy natural-code links have no FK to this exact row; close the check/write race.
 lock table public.pn2_registry_segments,public.pn2_asset_locations in share mode;
 select to_jsonb(s) into before_section from public.doh_highway_control_sections s
  where s.workspace_id=uid and s.id=target_section_id for update;
 if not found then raise exception using errcode='40001',message='ไม่พบตอนควบคุมเดิม กรุณาโหลดรายการใหม่'; end if;
 current_preview:=public.pn2_highway_read_control_section_delete_v1(target_section_id);
 if current_preview->>'status'='blocked' then
  raise exception using errcode='23503',message='ยังมีรายการอ้างอิงหรือตรวจความเชื่อมโยงไม่ครบ จึงไม่ได้ลบตอนควบคุม';
 end if;
 if current_preview->>'status' is distinct from 'ready' or current_preview->'expected' is distinct from expected then
  raise exception using errcode='40001',message='ข้อมูลตอนควบคุมเปลี่ยน กรุณาตรวจและยืนยันใหม่';
 end if;
 delete from public.doh_highway_control_sections s where s.workspace_id=uid and s.id=target_section_id returning id into deleted_id;
 if deleted_id is distinct from target_section_id then
  raise exception using errcode='40001',message='ยืนยันรายการที่ลบไม่ได้ จึงยกเลิกการบันทึก';
 end if;
 -- Retain the timeline and complete removed record as historical evidence; no old audit entry is changed.
 insert into public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
 values(uid,'section',deleted_id,'section_delete',before_section,
  jsonb_build_object('id',deleted_id,'route_code',current_preview->'section'->>'routeCode',
   'section_code',before_section->>'section_code','deleted',true,'confirmed_revision',expected->>'revision'));
 return jsonb_build_object('supportsControlSectionDeleteV1',true,'status','deleted',
  'sectionId',deleted_id,'revision',expected->>'revision');
end;
$body$;

revoke all on function public.pn2_highway_read_control_section_delete_v1(text),
 public.pn2_highway_delete_control_section_v1(text,jsonb) from public,anon,authenticated;
grant execute on function public.pn2_highway_read_control_section_delete_v1(text),
 public.pn2_highway_delete_control_section_v1(text,jsonb) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
