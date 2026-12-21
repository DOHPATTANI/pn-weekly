begin;

-- Only explicitly validated uploaded alignments are visible here. The official
-- section reference axis stays untouched and is not a fallback for this API.
create table if not exists public.doh_highway_operational_sources_v1 (
 section_id text primary key references public.doh_highway_control_sections(id) on delete cascade,
 route_id text not null references public.doh_highway_routes(id),
 km_start_m integer not null check(km_start_m>=0),
 km_end_m integer not null check(km_end_m>km_start_m),
 source_file_sha256 text not null check(source_file_sha256 ~ '^[0-9a-f]{64}$'),
 shared_geometry jsonb,
 left_source_id text not null check(length(left_source_id) between 1 and 200),
 right_source_id text check(length(right_source_id) between 1 and 200),
 check ((shared_geometry is not null and right_source_id is null and public.pn2_highway_direction_line_valid_v2(shared_geometry))
     or (shared_geometry is null and right_source_id is not null and left_source_id<>right_source_id))
);
alter table public.doh_highway_operational_sources_v1 enable row level security;
revoke all on public.doh_highway_operational_sources_v1 from public,anon,authenticated,service_role;

create or replace function public.pn2_highway_read_operational_source_v1()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 with eligible as materialized (
  select o.section_id,o.route_id,o.km_start_m,o.km_end_m,o.shared_geometry
  from public.doh_highway_operational_sources_v1 o
  join public.doh_highway_control_sections s
   on s.id=o.section_id and s.route_id=o.route_id and (s.km_start_m,s.km_end_m)=(o.km_start_m,o.km_end_m)
   and s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid and s.is_active
  join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id and r.is_active
  where o.shared_geometry is not null or 2=(
   select count(*) from public.doh_highway_direction_scope_v2 g
   where g.section_id=s.id and g.route_id=s.route_id and g.workspace_id=s.workspace_id and g.read_enabled
    and (g.km_start_m,g.km_end_m,g.km_direction_status,g.source_file_sha256)=(o.km_start_m,o.km_end_m,s.km_direction_status,o.source_file_sha256)
    and g.source_id=case g.side when 'left' then o.left_source_id else o.right_source_id end)
 ), section_lines as (
  select e.section_id,e.km_start_m,e.km_end_m,'both'::text side,e.shared_geometry geometry
  from eligible e where e.shared_geometry is not null
  union all
  select e.section_id,e.km_start_m,e.km_end_m,d.side,get.payload->'geometry'
  from eligible e cross join (values ('left'),('right')) d(side)
  cross join lateral (select public.pn2_highway_read_direction_line_v2('control',e.section_id,e.section_id,d.side) payload) get
  where e.shared_geometry is null and get.payload->>'status'='ready'
 ), pavement_lines as (
  select p.id segment_id,p.section_id,p.km_start_m,p.km_end_m,d.side,get.payload->'geometry' geometry
  from public.doh_highway_pavement_segments p join eligible e on e.section_id=p.section_id
  -- The source reader also checks that the saved overlay receipt still matches
  -- the exact ledger row and current approved directional scope.
  cross join (values ('left'),('right')) d(side)
  cross join lateral (select public.pn2_highway_read_pavement_direction_v1(p.id,p.section_id,d.side) payload) get
  where p.workspace_id='00000000-0000-0000-0000-000000000001'::uuid and p.is_active
   and e.shared_geometry is null and p.km_start_m>=e.km_start_m and p.km_end_m<=e.km_end_m
   and exists(select 1 from public.doh_pavement_direction_segment_versions_v1 v where v.pavement_id=p.id and v.side=d.side)
   and get.payload->>'status'='ready' and get.payload->>'hasStoredGeometry'='true'
 )
 select jsonb_build_object('operational_source_v1',jsonb_build_object(
   'section_lines',coalesce((select jsonb_agg(to_jsonb(l) order by l.section_id,l.side) from section_lines l),'[]'::jsonb),
   'pavement_lines',coalesce((select jsonb_agg(to_jsonb(l) order by l.segment_id,l.side) from pavement_lines l),'[]'::jsonb)))
$$;
revoke all on function public.pn2_highway_read_operational_source_v1() from public,anon,authenticated,service_role;
grant execute on function public.pn2_highway_read_operational_source_v1() to anon,authenticated;

-- Owner-run SQL only. A preview is read-only; supplying that exact receipt for
-- an identical payload applies just the eligible rows in one transaction.
create or replace function public.pn2_highway_load_operational_source_v1(batch jsonb, expected_preview jsonb default null)
returns jsonb language plpgsql set search_path=pg_catalog set lock_timeout='4s' as $$
declare
 approved_sha constant text:='c21da34228552c77152d4ec9cdd06f2727893b0e6febc474b1e3ae22e09ffca2';
 input_rows jsonb:=batch->'features';
 registered jsonb;
 considered integer;
 rejected_group integer;
 shared_count integer;
 paired_count integer;
 held_count integer;
 added_count integer;
 receipt jsonb;
begin
 if batch->>'schema' is distinct from 'pn-weekly-operational-source-preview-v1'
    or batch->>'source_sha256' is distinct from approved_sha
    or jsonb_typeof(input_rows) is distinct from 'array'
    or octet_length(batch::text)>2000000 then
  raise exception 'Operational source format, size or source hash mismatch';
 end if;
 if jsonb_array_length(input_rows) not between 1 and 200 then
  raise exception 'Operational source feature count out of range';
 end if;
 if exists(select 1 from jsonb_array_elements(input_rows) x where jsonb_typeof(x)<>'object') then
  raise exception 'Operational source feature is not an object';
 end if;
 if expected_preview is not null then
  lock table public.doh_highway_operational_sources_v1 in share row exclusive mode;
  lock table public.doh_highway_routes,public.doh_highway_control_sections,public.doh_highway_direction_scope_v2 in share mode;
 end if;
 with input as materialized (
  select f.section_id,f.route_code,f.section_code,f.km_start_m,f.km_end_m,f.source_id,f.direction,f.geometry
  from jsonb_to_recordset(input_rows) f(section_id text,route_code text,section_code text,km_start_m integer,km_end_m integer,source_id text,direction text,geometry jsonb)
 ), matched as materialized (
  select i.*,s.route_id,case i.direction when 'A_TO_B' then 'left' when 'B_TO_A' then 'right' end as side,
         g.side is not null as approved
  from input i join public.doh_highway_control_sections s
   on s.id=i.section_id and s.section_code=i.section_code and (s.km_start_m,s.km_end_m)=(i.km_start_m,i.km_end_m)
   and s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid and s.is_active
  join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id and r.route_code=i.route_code and r.is_active
  left join public.doh_highway_direction_scope_v2 g on g.section_id=s.id and g.route_id=s.route_id and g.workspace_id=s.workspace_id and g.read_enabled
   and (g.km_start_m,g.km_end_m,g.km_direction_status,g.source_file_sha256)=(s.km_start_m,s.km_end_m,s.km_direction_status,approved_sha)
   and g.side=case i.direction when 'A_TO_B' then 'left' when 'B_TO_A' then 'right' end
   and g.source_id=i.source_id and g.source_geometry=i.geometry
  where i.direction in ('BOTH','A_TO_B','B_TO_A') and length(btrim(i.source_id)) between 1 and 200
    and length(i.source_id)<=200 and public.pn2_highway_direction_line_valid_v2(i.geometry)
 ), grouped as (
  select section_id,route_id,km_start_m,km_end_m,
   count(*) n,count(*) filter(where direction='BOTH') as both_n,
   count(*) filter(where side='left') as left_n,count(*) filter(where side='right') as right_n,
   max(source_id) filter(where direction='BOTH' or side='left') as left_id,
   max(source_id) filter(where side='right') as right_id,
   (jsonb_agg(geometry) filter(where direction='BOTH'))->0 as shared_geometry,
   bool_and(approved) as approved_pair
  from matched group by section_id,route_id,km_start_m,km_end_m
 ), prepared as (
  select g.*,(n=1 and both_n=1) as shared_ok,(n=2 and left_n=1 and right_n=1 and left_id<>right_id) as pair_shape
  from grouped g
 )
 select (select count(*) from matched),
   count(*) filter(where not (shared_ok or pair_shape)),
   count(*) filter(where shared_ok),
   count(*) filter(where pair_shape and approved_pair),
   count(*) filter(where pair_shape and not approved_pair),
   coalesce(jsonb_agg(jsonb_build_object('section_id',section_id,'route_id',route_id,'km_start_m',km_start_m,'km_end_m',km_end_m,
      'source_file_sha256',approved_sha,'shared_geometry',shared_geometry,'left_source_id',left_id,'right_source_id',right_id) order by section_id)
      filter(where shared_ok or (pair_shape and approved_pair)),'[]'::jsonb)
 into considered,rejected_group,shared_count,paired_count,held_count,registered
 from prepared;
 if considered<>jsonb_array_length(input_rows) then
  raise exception 'An operational line has invalid geometry or lacks an exact active route/section/station match';
 end if;
 if rejected_group<>0 then raise exception 'Duplicate or incomplete operational line group'; end if;
 if exists(select 1 from jsonb_populate_recordset(null::public.doh_highway_operational_sources_v1,registered) n
    join public.doh_highway_operational_sources_v1 o using(section_id) where to_jsonb(n)<>to_jsonb(o)) then
  raise exception 'Operational source differs from an already installed alignment';
 end if;
 receipt:=jsonb_build_object('source_sha256',approved_sha,'shared_sections',shared_count,'paired_sections',paired_count,
  'held_pair_sections',held_count,'eligible_sha256',encode(sha256(convert_to(registered::text,'UTF8')),'hex'),
  'batch_sha256',encode(sha256(convert_to(batch::text,'UTF8')),'hex'));
 if expected_preview is null then return receipt; end if;
 if receipt<>expected_preview then raise exception 'Operational source preview has changed; check the file and re-preview'; end if;
 insert into public.doh_highway_operational_sources_v1
   (section_id,route_id,km_start_m,km_end_m,source_file_sha256,shared_geometry,left_source_id,right_source_id)
 select n.section_id,n.route_id,n.km_start_m,n.km_end_m,n.source_file_sha256,n.shared_geometry,n.left_source_id,n.right_source_id
 from jsonb_populate_recordset(null::public.doh_highway_operational_sources_v1,registered) n
 on conflict (section_id) do nothing;
 get diagnostics added_count=row_count;
 return receipt||jsonb_build_object('added_sections',added_count);
end;
$$;
revoke all on function public.pn2_highway_load_operational_source_v1(jsonb,jsonb) from public,anon,authenticated,service_role;
commit;
notify pgrst, 'reload schema';
