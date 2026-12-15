-- Add an internal section reference to the current contract-segment projection.
-- The contract payload and all historical snapshots remain authoritative and unchanged.
begin;

alter table public.pn2_registry_segments add column if not exists highway_section_id text;
create unique index if not exists doh_highway_sections_workspace_id_uidx
 on public.doh_highway_control_sections(workspace_id,id);
create index if not exists pn2_registry_segments_highway_section_idx
 on public.pn2_registry_segments(workspace_id,highway_section_id) where highway_section_id is not null;

do $migration$
begin
 if not exists (
  select 1 from pg_constraint
  where conrelid='public.pn2_registry_segments'::regclass and conname='pn2_registry_segments_highway_section_fk'
 ) then
  alter table public.pn2_registry_segments
   add constraint pn2_registry_segments_highway_section_fk foreign key(workspace_id,highway_section_id)
   references public.doh_highway_control_sections(workspace_id,id) on delete no action not valid;
 end if;
end
$migration$;

create or replace function public.pn2_registry_resolve_highway_section(
 scope_id uuid, segment jsonb, road_no text, control_section text, strict_explicit boolean
) returns text language plpgsql stable set search_path='' as $function$
declare
 explicit_id text := nullif(btrim(segment->>'highwaySectionId'),'');
 explicit_route text := nullif(btrim(segment->>'highwayRouteId'),'');
 road_code text := nullif(btrim(road_no),'');
 control_code text := nullif(btrim(control_section),'');
 matches integer;
 linked_id text;
begin
 if explicit_id is not null then
  select s.id into linked_id
  from public.doh_highway_control_sections s
  join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id
  where s.workspace_id=scope_id and s.id=explicit_id
    and (explicit_route is null or explicit_route=r.id)
    and (road_code is null or road_code=r.route_code
      or (road_code~'^[0-9]+$' and r.route_code~'^[0-9]+$' and ltrim(road_code,'0')=ltrim(r.route_code,'0')))
    and (control_code is null or control_code=s.section_code
      or (control_code~'^[0-9]+$' and s.section_code~'^[0-9]+$' and ltrim(control_code,'0')=ltrim(s.section_code,'0')));
  if linked_id is null and strict_explicit then
   raise exception using errcode='23514',message='ตอนควบคุมที่อ้างอิงไม่ตรงกับทะเบียนทางหลวง กรุณาเลือกใหม่';
  end if;
  return linked_id;
 end if;
 if coalesce(road_code,'')!~'^[0-9]+$' or coalesce(control_code,'')!~'^[0-9]+$' then return null; end if;
 select count(*),min(s.id) into matches,linked_id
 from public.doh_highway_control_sections s
 join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id
 where s.workspace_id=scope_id and s.is_active and r.is_active
   and (explicit_route is null or explicit_route=r.id)
   and r.route_code~'^[0-9]+$' and ltrim(r.route_code,'0')=ltrim(road_code,'0')
   and s.section_code~'^[0-9]+$' and ltrim(s.section_code,'0')=ltrim(control_code,'0');
 return case when matches=1 then linked_id end;
end
$function$;

-- The existing AFTER-payload projection recreates these rows in the same transaction.
-- Resolve by exact parent key and ordinal; no client or projection rewrite is needed.
create or replace function public.pn2_registry_segment_highway_link()
returns trigger language plpgsql set search_path='' as $function$
declare segment jsonb;
begin
 select (r.payload->'segments')->(new.ordinal-1) into segment
 from public.pn2_contract_registry r where r.workspace_id=new.workspace_id and r.id=new.registry_id;
 new.highway_section_id:=public.pn2_registry_resolve_highway_section(
  new.workspace_id,segment,new.road_no,new.control_section,true
 );
 return new;
end
$function$;

revoke all on function public.pn2_registry_resolve_highway_section(uuid,jsonb,text,text,boolean) from public,anon,authenticated;
revoke all on function public.pn2_registry_segment_highway_link() from public,anon,authenticated;
drop trigger if exists pn2_registry_segment_highway_link on public.pn2_registry_segments;
create trigger pn2_registry_segment_highway_link before insert on public.pn2_registry_segments
 for each row execute function public.pn2_registry_segment_highway_link();

-- Preexisting ambiguous, malformed or contradictory rows retain no key; never guess their identity.
with candidates as materialized (
 select s.workspace_id,s.registry_id,s.ordinal,
  public.pn2_registry_resolve_highway_section(
   s.workspace_id,(r.payload->'segments')->(s.ordinal-1),s.road_no,s.control_section,false
  ) as section_id
 from public.pn2_registry_segments s
 join public.pn2_contract_registry r on r.workspace_id=s.workspace_id and r.id=s.registry_id
 where s.highway_section_id is null
)
update public.pn2_registry_segments s
set highway_section_id=c.section_id
from candidates c
where (s.workspace_id,s.registry_id,s.ordinal)=(c.workspace_id,c.registry_id,c.ordinal)
 and c.section_id is not null;

alter table public.pn2_registry_segments validate constraint pn2_registry_segments_highway_section_fk;
notify pgrst, 'reload schema';
commit;
