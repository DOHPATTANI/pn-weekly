begin;
create or replace function public.pn2_highway_direction_line_valid_v2(input_geom jsonb)
returns boolean language plpgsql immutable strict set search_path = pg_catalog as $$
declare points jsonb; point jsonb; x numeric; y numeric; first_point jsonb; distinct_point boolean := false;
begin
  if jsonb_typeof(input_geom) <> 'object' or input_geom - 'type' - 'coordinates' <> '{}'::jsonb or input_geom->>'type' is distinct from 'LineString' then return false; end if;
  points := input_geom->'coordinates';
  if jsonb_typeof(points) is distinct from 'array' then return false; end if;
  if jsonb_array_length(points) not between 2 and 10000 then return false; end if;
  for point in select value from jsonb_array_elements(points) loop
    if jsonb_typeof(point) is distinct from 'array' then return false; end if;
    if jsonb_array_length(point) <> 2 then return false; end if;
    if jsonb_typeof(point->0) <> 'number' or jsonb_typeof(point->1) <> 'number' then return false; end if;
    x := (point->>0)::numeric;
    y := (point->>1)::numeric;
    if x not between 96 and 107 or y not between 4 and 22 then return false; end if;
    if first_point is null then first_point := point; elsif point <> first_point then distinct_point := true; end if;
  end loop;
  return distinct_point;
end;
$$;

-- Explicit owner-approved coordinate envelope; structural scope only, not a
-- fit to legacy geometry. A rectangle is convex, so edges also stay inside it.
create or replace function public.pn2_highway_direction_inside_v2(g jsonb, west numeric, south numeric,east numeric,north numeric)
returns boolean language sql immutable strict set search_path=pg_catalog as $$
 select not exists(select 1 from jsonb_array_elements(g->'coordinates') p
  where (p->>0)::numeric not between west and east or (p->>1)::numeric not between south and north)
$$;

-- No configuration rows or line data are created by this migration.
create table if not exists public.doh_highway_direction_scope_v2 (
  section_id text not null references public.doh_highway_control_sections(id) on delete restrict,
  side text not null check (side in ('left','right')),
  workspace_id uuid not null,
  route_id text not null references public.doh_highway_routes(id) on delete restrict,
  km_start_m integer not null,
  km_end_m integer not null check (km_end_m>km_start_m),
  km_direction_status text not null check (km_direction_status in ('ascending','reversed')),
  west numeric not null check (west>=96),
  south numeric not null check (south>=4),
  east numeric not null check (east<=107 and east>west),
  north numeric not null check (north<=22 and north>south),
  source_id text not null check (length(btrim(source_id)) between 1 and 200),
  source_file_sha256 text not null check (source_file_sha256 ~ '^[0-9a-f]{64}$'),
  source_geometry jsonb not null check (public.pn2_highway_direction_line_valid_v2(source_geometry)),
  read_enabled boolean not null default false,
  write_enabled boolean not null default false check (not write_enabled or read_enabled),
  activation_revision bigint not null default 1 check (activation_revision between 1 and 9007199254740991),
  check (public.pn2_highway_direction_inside_v2(source_geometry,west,south,east,north)),
  primary key(section_id,side)
);
create table if not exists public.doh_highway_direction_versions_v2 (
  section_id text not null,
  side text not null,
  revision bigint not null check (revision between 2 and 9007199254740991),
  activation_revision bigint not null,
  geometry jsonb not null check (public.pn2_highway_direction_line_valid_v2(geometry)),
  saved_from text not null check (saved_from in ('registry','control')),
  saved_owner_id text not null,
  saved_at timestamptz not null default clock_timestamp(),
  primary key(section_id,side,revision),
  foreign key(section_id,side) references public.doh_highway_direction_scope_v2(section_id,side) on delete restrict
);
alter table public.doh_highway_direction_scope_v2 enable row level security;
alter table public.doh_highway_direction_versions_v2 enable row level security;
revoke all on public.doh_highway_direction_scope_v2,public.doh_highway_direction_versions_v2 from public,anon,authenticated,service_role;

-- Source approval is immutable; gate toggling invalidates outstanding receipts.
create or replace function public.pn2_highway_direction_gate_update_v2()
returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if (to_jsonb(new)-'read_enabled'-'write_enabled'-'activation_revision')
  is distinct from (to_jsonb(old)-'read_enabled'-'write_enabled'-'activation_revision')
 then raise exception 'เปลี่ยนต้นฉบับแนวเส้นเดิมไม่ได้'; end if;
 new.activation_revision:=old.activation_revision+
  ((new.read_enabled,new.write_enabled) is distinct from (old.read_enabled,old.write_enabled))::integer;
 return new;
end $$;
do $trg$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'pn2_highway_direction_gate_update_v2'
      and tgrelid = 'public.doh_highway_direction_scope_v2'::regclass
  ) then
    create trigger pn2_highway_direction_gate_update_v2 before update on public.doh_highway_direction_scope_v2
    for each row execute function public.pn2_highway_direction_gate_update_v2();
  end if;
end $trg$;

create or replace function public.pn2_highway_read_direction_line_v2(owner_type text,owner_id text,section_id text,side text)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce((
  select jsonb_build_object('supportsDirectionalLinesV2',true,'status','ready',
    'canWrite',g.write_enabled and owner_type in ('registry','control'),
    'scope',jsonb_build_object('ownerType',owner_type,'ownerId',owner_id,'routeId',r.id,
       'sectionId',s.id,'side',g.side,'sourceId',g.source_id,'activationRevision',g.activation_revision),
    'revision',coalesce(v.revision,1),'geometry',coalesce(v.geometry,g.source_geometry))
  from public.doh_highway_direction_scope_v2 g
  join public.doh_highway_control_sections s on s.id=g.section_id and s.workspace_id=g.workspace_id and s.route_id=g.route_id and s.is_active
    and (s.km_start_m,s.km_end_m,s.km_direction_status)=(g.km_start_m,g.km_end_m,g.km_direction_status)
  join public.doh_highway_routes r on r.id=g.route_id and r.workspace_id=g.workspace_id and r.is_active
  left join lateral (select t.revision,t.geometry from public.doh_highway_direction_versions_v2 t
    where t.section_id=g.section_id and t.side=g.side order by t.revision desc limit 1) v on true
  where g.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
    and g.section_id=$3 and g.side=$4 and g.read_enabled
    and case owner_type
      when 'registry' then r.id=owner_id
      when 'control' then s.id=owner_id
      when 'pavement' then exists(select 1 from public.doh_highway_pavement_segments p
        where p.id=owner_id and p.workspace_id=g.workspace_id and p.section_id=s.id and p.is_active)
      else false end
 ),jsonb_build_object('supportsDirectionalLinesV2',true,'status','unavailable','canWrite',false));
$$;

create or replace function public.pn2_highway_save_direction_line_v2(scope jsonb,expected_revision bigint,geometry jsonb,confirmed boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog set statement_timeout='25s' as $$
declare current_row jsonb; actual_revision bigint;
  bounds public.doh_highway_direction_scope_v2%rowtype;
  workspace constant uuid:='00000000-0000-0000-0000-000000000001';
begin
 if confirmed is distinct from true or scope->>'ownerType' is null or scope->>'ownerType' not in ('registry','control') then
   raise exception 'กรุณาเปิดและยืนยันจากตัวจัดการแนวเต็มตอนควบคุม' using errcode='22023';
 end if;
 if public.pn2_highway_direction_line_valid_v2(geometry) is distinct from true then
   raise exception 'พิกัดแนวเส้นไม่ถูกต้อง' using errcode='22023';
 end if;
 -- Hold ownership, activity and gate stable through the append. Same-side writers serialize here.
 perform 1 from public.doh_highway_routes r where r.id=scope->>'routeId' and r.workspace_id=workspace and r.is_active for share;
 if not found then raise exception 'ขอบเขตแนวเส้นเปลี่ยน กรุณาเปิดใหม่' using errcode='40001'; end if;
 perform 1 from public.doh_highway_control_sections s where s.id=scope->>'sectionId' and s.workspace_id=workspace
   and s.route_id=scope->>'routeId' and s.is_active for share;
 if not found then raise exception 'ขอบเขตแนวเส้นเปลี่ยน กรุณาเปิดใหม่' using errcode='40001'; end if;
 select * into bounds from public.doh_highway_direction_scope_v2 g where g.section_id=scope->>'sectionId'
   and g.side=scope->>'side' and g.workspace_id=workspace and g.route_id=scope->>'routeId' and g.write_enabled for update;
 if not found then raise exception 'ระบบยังไม่เปิดให้บันทึกแนวเส้นนี้' using errcode='40001'; end if;
 current_row:=public.pn2_highway_read_direction_line_v2(scope->>'ownerType',scope->>'ownerId',scope->>'sectionId',scope->>'side');
 actual_revision:=(current_row->>'revision')::bigint;
 if current_row->'canWrite' is distinct from 'true'::jsonb or current_row->'scope' is distinct from scope
    or actual_revision is distinct from expected_revision
 then raise exception 'แนวเส้นเปลี่ยน กรุณาเปิดและตรวจข้อมูลล่าสุด' using errcode='40001'; end if;
 if public.pn2_highway_direction_inside_v2(geometry,bounds.west,bounds.south,bounds.east,bounds.north) is distinct from true
 then raise exception 'แนวเส้นอยู่นอกขอบเขตต้นฉบับที่ยืนยันไว้ กรุณาตรวจแนวอ้างอิงก่อนบันทึก' using errcode='22023'; end if;
 if current_row->'geometry'=geometry then return current_row; end if;
 insert into public.doh_highway_direction_versions_v2(section_id,side,revision,activation_revision,geometry,saved_from,saved_owner_id)
 values(scope->>'sectionId',scope->>'side',actual_revision+1,(scope->>'activationRevision')::bigint,geometry,scope->>'ownerType',scope->>'ownerId');
 return public.pn2_highway_read_direction_line_v2(scope->>'ownerType',scope->>'ownerId',scope->>'sectionId',scope->>'side');
end $$;
revoke all on function public.pn2_highway_direction_gate_update_v2(),public.pn2_highway_direction_line_valid_v2(jsonb),
  public.pn2_highway_direction_inside_v2(jsonb,numeric,numeric,numeric,numeric),
  public.pn2_highway_read_direction_line_v2(text,text,text,text),public.pn2_highway_save_direction_line_v2(jsonb,bigint,jsonb,boolean)
from public,anon,authenticated,service_role;
grant execute on function public.pn2_highway_read_direction_line_v2(text,text,text,text),
 public.pn2_highway_save_direction_line_v2(jsonb,bigint,jsonb,boolean) to anon,authenticated;
notify pgrst,'reload schema';
commit;
