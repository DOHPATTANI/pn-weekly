-- Control Section hard-delete guard v2: recognize WS5/WS6 incoming RESTRICT FKs
-- and count references in those 4 tables so linked rows safely block deletion.
-- Also adds the missing single-workspace CHECK on doh_highway_direction_scope_v2.
begin;
set local lock_timeout='2s';
set local statement_timeout='12s';

do $hardening$
begin
  if not exists (
    select 1
    from pg_constraint c
    where c.conrelid = 'public.doh_highway_direction_scope_v2'::regclass
      and c.conname = 'doh_highway_direction_scope_v2_workspace_id_check'
  ) then
    alter table public.doh_highway_direction_scope_v2
      add constraint doh_highway_direction_scope_v2_workspace_id_check
      check (workspace_id = '00000000-0000-0000-0000-000000000001'::uuid);
  end if;
end;
$hardening$;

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
    or (c.conrelid='public.doh_highway_row_map_scope_v2'::regclass and c.conname='doh_highway_row_map_scope_v2_section_id_fkey')
    or (c.conrelid='public.doh_highway_row_map_width_evidence_v2'::regclass and c.conname='doh_highway_row_map_width_evidence_v2_section_id_fkey')
    or (c.conrelid='public.doh_highway_row_map_placements_v2'::regclass and c.conname='doh_highway_row_map_placements_v2_section_id_fkey')
    or (c.conrelid='public.doh_highway_direction_scope_v2'::regclass and c.conname='doh_highway_direction_scope_v2_section_id_fkey')
   )))
  and (select count(*) from pg_constraint c where c.contype='f'
    and c.confrelid='public.doh_highway_control_sections'::regclass)=7 into schema_supported;

 select jsonb_build_object(
  'contracts',(select count(distinct c.registry_id) from public.pn2_registry_segments c
    where c.workspace_id=uid and c.highway_section_id=target_section_id),
  'pavement',(select count(*) from public.doh_highway_pavement_segments p where p.section_id=target_section_id),
  'row',(select count(*) from public.doh_highway_row_segments w where w.section_id=target_section_id),
  'provisionalDrafts',(select count(*) from public.doh_highway_row_endpoint_drafts_v1 d where d.section_id=target_section_id),
  'rowMapScope',(select count(*) from public.doh_highway_row_map_scope_v2 rms where rms.section_id=target_section_id),
  'rowMapWidthEvidence',(select count(*) from public.doh_highway_row_map_width_evidence_v2 rmw where rmw.section_id=target_section_id),
  'rowMapPlacements',(select count(*) from public.doh_highway_row_map_placements_v2 rmp where rmp.section_id=target_section_id),
  'directionScope',(select count(*) from public.doh_highway_direction_scope_v2 ds where ds.section_id=target_section_id),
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

revoke all on function public.pn2_highway_read_control_section_delete_v1(text) from public,anon,authenticated;
grant execute on function public.pn2_highway_read_control_section_delete_v1(text) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
