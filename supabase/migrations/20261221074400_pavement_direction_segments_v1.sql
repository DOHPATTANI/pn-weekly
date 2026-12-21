begin;

-- Independent persisted versions: no UPDATE to the source, ledger, neighbour or other side.
-- Deliberately no cascading deletion of retained edit history.
create table if not exists public.doh_pavement_direction_segment_versions_v1 (
 pavement_id text not null,
 side text not null check(side in ('left','right')),
 revision bigint not null check(revision between 2 and 9007199254740991),
 scope jsonb not null,
 geometry jsonb not null check(public.pn2_highway_direction_line_valid_v2(geometry)),
 saved_at timestamptz not null default clock_timestamp(),
 primary key(pavement_id,side,revision)
);
alter table public.doh_pavement_direction_segment_versions_v1 enable row level security;
revoke all on public.doh_pavement_direction_segment_versions_v1 from public,anon,authenticated,service_role;

-- Length-weighted interpolation is an initial map position, not an official surveyed KM anchor.
-- Preserve the original traversal order (right-hand source is B to A).
create or replace function public.pn2_pavement_clip_direction_v1(line jsonb, first_fraction float8, last_fraction float8)
returns jsonb language sql immutable strict set search_path=pg_catalog as $$
 with pts as (
  select k, (xy->>0)::float8 x, (xy->>1)::float8 y
  from jsonb_array_elements(line->'coordinates') with ordinality t(xy,k)
 ), hops as (
  select k,x,y,lead(x) over(order by k) x2,lead(y) over(order by k) y2 from pts
 ), lengths as (
  select *,sqrt(power((x2-x)*cos(radians((y+y2)/2)),2)+power(y2-y,2)) len from hops where x2 is not null
 ), station as (
  select *,sum(len) over(order by k)-len a,sum(len) over(order by k) b,sum(len) over() total from lengths
 ), hits as (
  select k,x,y,x2,y2,(greatest(a,total*first_fraction)-a)/len t0,(least(b,total*last_fraction)-a)/len t1
  from station where len>0 and a<total*last_fraction and b>total*first_fraction and first_fraction between 0 and 1 and last_fraction between 0 and 1 and first_fraction<last_fraction
 ), ends as (
  select k,0 ord,jsonb_build_array(round((x+(x2-x)*t0)::numeric,8),round((y+(y2-y)*t0)::numeric,8)) pt from hits
  union all
  select k,1,jsonb_build_array(round((x+(x2-x)*t1)::numeric,8),round((y+(y2-y)*t1)::numeric,8)) from (select * from hits order by k desc limit 1) tail
 ), cleaned as (
  select *,lag(pt) over(order by k,ord) prev from ends
 )
 select jsonb_build_object('type','LineString','coordinates',coalesce(jsonb_agg(pt order by k,ord),'[]'::jsonb)) from cleaned where pt is distinct from prev
$$;

create or replace function public.pn2_highway_read_pavement_direction_v1(pavement_id text, section_id text, side text)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 with owned as (
  select p.id,p.km_start_m,p.km_end_m,p.lane,p.survey_year,p.geometry_revision,g.section_id,g.route_id,g.side,g.source_id,g.source_geometry,g.activation_revision,
   g.km_start_m section_start,g.km_end_m section_end,g.west,g.south,g.east,g.north,g.write_enabled
  from public.doh_highway_pavement_segments p
  join public.doh_highway_control_sections s on s.id=p.section_id and s.workspace_id=p.workspace_id and s.is_active
  join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id and r.is_active
  join public.doh_highway_direction_scope_v2 g on g.section_id=s.id and g.route_id=r.id and g.workspace_id=s.workspace_id and g.side=$3
   and (g.km_start_m,g.km_end_m,g.km_direction_status)=(s.km_start_m,s.km_end_m,s.km_direction_status)
  where p.id=$1 and s.id=$2 and p.workspace_id='00000000-0000-0000-0000-000000000001'
   and p.is_active and g.read_enabled and p.km_start_m>=s.km_start_m and p.km_end_m<=s.km_end_m
   and coalesce(case $3 when 'left' then coalesce(p.details->>'lanes_left',p.details->>'lanesLeft') when 'right' then coalesce(p.details->>'lanes_right',p.details->>'lanesRight') end,'') !~ '^0+$'
 ), based as (
  select o.*, jsonb_build_object('ownerType','pavement','ownerId',o.id,'routeId',o.route_id,'sectionId',o.section_id,'side',o.side,
   'sourceId',jsonb_build_array(o.source_id,o.geometry_revision,o.survey_year,o.lane,o.km_start_m,o.km_end_m)::text,'activationRevision',o.activation_revision) scope,
   case o.side when 'left' then
    public.pn2_pavement_clip_direction_v1(source_geometry,(o.km_start_m-o.section_start)::float8/(o.section_end-o.section_start),(o.km_end_m-o.section_start)::float8/(o.section_end-o.section_start))
   else public.pn2_pavement_clip_direction_v1(source_geometry,(o.section_end-o.km_end_m)::float8/(o.section_end-o.section_start),(o.section_end-o.km_start_m)::float8/(o.section_end-o.section_start))
   end initial_line
  from owned o
 ), visible as (
  select b.*,v.geometry saved,v.scope saved_scope,v.revision
  from based b left join lateral (
   select v.scope,v.geometry,v.revision from public.doh_pavement_direction_segment_versions_v1 v
   where v.pavement_id=b.id and v.side=b.side order by v.revision desc limit 1
  ) v on true
  where public.pn2_highway_direction_line_valid_v2(b.initial_line)
 )
 select coalesce((select jsonb_build_object('supportsDirectionalLinesV2',true,'supportsPavementDirectionSegmentsV1',true,'status','ready',
  'canWrite',v.write_enabled,
  'scope',v.scope,'revision',coalesce(v.revision,1),'hasStoredGeometry',coalesce(v.saved_scope=v.scope,false),'geometry',case when v.saved_scope=v.scope then v.saved else v.initial_line end,
  'bounds', jsonb_build_object('west',v.west,'east',v.east,'south',v.south,'north',v.north),
  'stationFrame', (
   select jsonb_build_object('dx',a.dx,'dy',a.dy,'min',min((p->>0)::numeric*a.dx+(p->>1)::numeric*a.dy),
    'max',max((p->>0)::numeric*a.dx+(p->>1)::numeric*a.dy))
   from (select (v.initial_line#>>'{coordinates,-1,0}')::numeric-(v.initial_line#>>'{coordinates,0,0}')::numeric dx,
                (v.initial_line#>>'{coordinates,-1,1}')::numeric-(v.initial_line#>>'{coordinates,0,1}')::numeric dy) a
    cross join jsonb_array_elements(v.initial_line->'coordinates') p group by a.dx,a.dy)
 ) from visible v),jsonb_build_object('supportsDirectionalLinesV2',true,'supportsPavementDirectionSegmentsV1',true,'status','unavailable','canWrite',false));
$$;

create or replace function public.pn2_highway_save_pavement_direction_v1(scope jsonb, expected_revision bigint, geometry jsonb, confirmed boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog set statement_timeout='25s' as $$
declare current_row jsonb; frame jsonb; station_frame jsonb; rev bigint; dx numeric; dy numeric;
begin
 if confirmed is distinct from true or scope->>'ownerType' is distinct from 'pavement'
   or public.pn2_highway_direction_line_valid_v2(geometry) is distinct from true
 then raise exception 'กรุณาตรวจแนวช่วงผิวทางและยืนยันก่อนบันทึก' using errcode='22023'; end if;
 perform 1 from public.doh_highway_pavement_segments p
 where p.id=scope->>'ownerId' and p.section_id=scope->>'sectionId' and p.is_active
  and p.workspace_id='00000000-0000-0000-0000-000000000001' for update;
 if not found then raise exception 'ช่วงผิวทางเปลี่ยน กรุณาเปิดใหม่' using errcode='40001'; end if;
 perform 1 from public.doh_highway_routes r where r.id=scope->>'routeId' and r.is_active for share;
 perform 1 from public.doh_highway_control_sections s where s.id=scope->>'sectionId' and s.is_active for share;
 perform 1 from public.doh_highway_direction_scope_v2 g where g.section_id=scope->>'sectionId' and g.side=scope->>'side' for share;
 current_row:=public.pn2_highway_read_pavement_direction_v1(scope->>'ownerId',scope->>'sectionId',scope->>'side');
 rev:=(current_row->>'revision')::bigint;
 if current_row->'canWrite' is distinct from 'true'::jsonb or current_row->'scope' is distinct from scope or rev is distinct from expected_revision
 then raise exception 'ช่วง ฝั่ง หรือแนวอ้างอิงเปลี่ยน กรุณาเปิดใหม่' using errcode='40001'; end if;
 frame:=current_row->'bounds';
 if public.pn2_highway_direction_inside_v2(geometry,(frame->>'west')::numeric,(frame->>'south')::numeric,(frame->>'east')::numeric,(frame->>'north')::numeric) is distinct from true
 then raise exception 'แนวที่แก้ออกนอกกรอบช่วงผิวทางที่เลือก' using errcode='22023'; end if;
 -- Preserve the selected span along the original within its approved lateral frame.
 -- The affine projection check holds between vertices, not only at the ends.
 station_frame:=current_row->'stationFrame';
 dx:=(station_frame->>'dx')::numeric;dy:=(station_frame->>'dy')::numeric;
 if coalesce(abs(dx)+abs(dy),0)=0 or exists(
  select 1 from jsonb_array_elements(geometry->'coordinates') p
  where (p->>0)::numeric*dx+(p->>1)::numeric*dy not between (station_frame->>'min')::numeric and (station_frame->>'max')::numeric
 ) then raise exception 'แนวที่แก้ออกนอกกรอบช่วงผิวทางที่เลือก' using errcode='22023'; end if;
 if current_row->'geometry'=geometry then return current_row; end if;
 insert into public.doh_pavement_direction_segment_versions_v1 values(scope->>'ownerId',scope->>'side',rev+1,scope,geometry,clock_timestamp());
 return public.pn2_highway_read_pavement_direction_v1(scope->>'ownerId',scope->>'sectionId',scope->>'side');
end $$;

revoke all on function public.pn2_pavement_clip_direction_v1(jsonb,float8,float8),
 public.pn2_highway_read_pavement_direction_v1(text,text,text),public.pn2_highway_save_pavement_direction_v1(jsonb,bigint,jsonb,boolean) from public,anon,authenticated,service_role;
grant execute on function public.pn2_highway_read_pavement_direction_v1(text,text,text),
 public.pn2_highway_save_pavement_direction_v1(jsonb,bigint,jsonb,boolean) to anon,authenticated;
notify pgrst,'reload schema';
commit;
