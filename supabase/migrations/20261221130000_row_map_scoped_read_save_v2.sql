-- PN Weekly ROW map v2: scoped read/save without default enable or adoption.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';

-- Require the exact side-free ledger contract; no fallback to an earlier physical shape.
do $shape$
begin
 if exists(select from pg_attribute where attrelid='public.doh_highway_row_segments'::regclass
  and attname in ('side','legal_reference') and not attisdropped)
 or not exists(select from pg_constraint where conrelid='public.doh_highway_row_segments'::regclass
  and conname='doh_highway_row_active_interval_excl' and obj_description(oid,'pg_constraint')='PN Weekly ROW active interval guard v2 (no side)')
 or (select count(*) from pg_attribute where attrelid='public.doh_highway_row_segments'::regclass
  and attname in ('distance_km','row_width_m') and attgenerated='s' and not attisdropped)<>2 then
  raise exception 'ROW map v2 requires retired side/legal fields and generated width/distance';
 end if;
end;
$shape$;

-- No singleton, seed rows, or global enable. Provisioning an exact source scope is a separate reviewed operation.
create table if not exists public.doh_highway_row_map_scope_v2 (
 workspace_id uuid not null check(workspace_id='00000000-0000-0000-0000-000000000001'::uuid),
 section_id text not null references public.doh_highway_control_sections(id) on delete restrict,
 section_basis_identity text not null check(section_basis_identity~'^[a-f0-9]{64}$'),
 read_enabled boolean not null default false,
 allow_create boolean not null default false,
 allow_existing_rows boolean not null default false,
 check(read_enabled or not (allow_create or allow_existing_rows)),
 primary key(workspace_id,section_id)
);
alter table public.doh_highway_row_map_scope_v2 enable row level security;
revoke all on table public.doh_highway_row_map_scope_v2 from public,anon,authenticated,service_role;

-- Vetted operational evidence only; never populated from a map save, a legacy
-- form, or an arbitrary CSV commit. A separate, reviewed provenance decision
-- may provision exact width intervals for the confirmed source artifact.
create table if not exists public.doh_highway_row_map_width_evidence_v2 (
 id text primary key check(length(id) between 1 and 128),
 workspace_id uuid not null check(workspace_id='00000000-0000-0000-0000-000000000001'::uuid),
 section_id text not null references public.doh_highway_control_sections(id) on delete restrict,
 km_start_m integer not null check(km_start_m>=0),
 km_end_m integer not null check(km_end_m>km_start_m),
 left_width_m numeric(8,2) not null check(left_width_m>=0),
 right_width_m numeric(8,2) not null check(right_width_m>=0),
 section_basis_identity text not null check(section_basis_identity~'^[a-f0-9]{64}$'),
 artifact_sha256 text not null check(artifact_sha256~'^[a-f0-9]{64}$'),
 source_record_key text not null check(length(btrim(source_record_key)) between 1 and 200),
 active boolean not null default false,
 confirmed_at timestamptz not null default now(),
 check(coalesce(left_width_m,0)+coalesce(right_width_m,0)>0)
);
create index if not exists doh_highway_row_map_width_evidence_scope_v2
 on public.doh_highway_row_map_width_evidence_v2(workspace_id,section_id,section_basis_identity,km_start_m,km_end_m) where active;
alter table public.doh_highway_row_map_width_evidence_v2 enable row level security;
revoke all on table public.doh_highway_row_map_width_evidence_v2 from public,anon,authenticated,service_role;

-- Exact active canonical authority; a privileged reviewer can derive this
-- basis without turning on the website editor or synthesizing a user action.
create or replace function public.pn2_row_map_section_source_v2(section text)
returns jsonb language sql stable set search_path='' as $body$
 select jsonb_build_object('basis',jsonb_build_object('workspaceId',s.workspace_id,'sectionId',s.id,'routeId',r.id,
   'routeCode',r.route_code,'sectionCode',s.section_code,'kmStartM',s.km_start_m,'kmEndM',s.km_end_m,
   'kmDirectionStatus',s.km_direction_status,'sourceSystem',s.source_system,'sourceGeometryRevision',s.geometry_revision,
   'sourceDatasetVersion',to_jsonb(s)->'source_dataset_version','sourceRecordId',to_jsonb(s)->'source_record_id',
   'referenceIdentity',encode(sha256(convert_to(s.reference_geom::text,'UTF8')),'hex')),
   'geometry',s.reference_geom)
 from public.doh_highway_control_sections s
 join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
 where s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid and s.id=section and s.is_active and r.is_active
$body$;

create or replace function public.pn2_row_map_width_basis_v2(section text,ref_id text)
returns jsonb language sql stable set search_path='' as $body$
 with eligible as materialized (
  select e.*,encode(sha256(convert_to(to_jsonb(e)::text,'UTF8')),'hex') proof
  from public.doh_highway_row_map_width_evidence_v2 e where e.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
   and e.section_id=section and e.section_basis_identity=ref_id and e.active order by e.id limit 129
 )
 select jsonb_build_object('status',case when count(*)>128 then 'scope-too-large'
    when count(*)=0 then 'unverified' else 'available' end,
  'version',encode(sha256(convert_to(coalesce(jsonb_agg(proof order by id),'[]')::text,'UTF8')),'hex'),
  'intervals',case when count(*) between 1 and 128 then jsonb_agg(jsonb_build_object('id',id,'kmStartM',km_start_m,
   'kmEndM',km_end_m,'leftWidthM',left_width_m,'rightWidthM',right_width_m) order by km_start_m,km_end_m,id)
    else '[]'::jsonb end)
 from eligible;
$body$;

-- Approved placement revisions are independent of any legacy ROW geometry.
create table if not exists public.doh_highway_row_map_placements_v2 (
 workspace_id uuid not null check(workspace_id='00000000-0000-0000-0000-000000000001'::uuid),
 row_id text not null references public.doh_highway_row_segments(id) on delete restrict,
 section_id text not null references public.doh_highway_control_sections(id) on delete restrict,
 revision bigint not null check(revision between 1 and 9007199254740991),
 source_basis jsonb not null,
 legal_basis jsonb not null,
 geometry jsonb not null,
 placement_method text not null check(placement_method in ('registry-aligned-approximate','manual-within-row-width-approximate')),
 registry_cohort text,
 width_evidence_id text references public.doh_highway_row_map_width_evidence_v2(id) on delete restrict,
 width_evidence_digest text,
 path_witness jsonb,
 check((placement_method='manual-within-row-width-approximate')=
       (registry_cohort is not null and width_evidence_id is not null and width_evidence_digest is not null)),
 placed_at timestamptz not null default now(),
 primary key(workspace_id,row_id,revision)
);
alter table public.doh_highway_row_map_placements_v2 enable row level security;
revoke all on table public.doh_highway_row_map_placements_v2 from public,anon,authenticated,service_role;

-- Legacy upsert, checked CSV, prior draft and history definitions remain byte-unchanged.
-- A later ordinary row mutation invalidates readback via the complete row snapshot; it need not adopt map history.

create or replace function public.pn2_row_map_valid_coords_v2(coords jsonb, max_points integer, max_bytes integer)
returns boolean language plpgsql immutable set search_path='' as $body$
declare p jsonb; n integer; x numeric; y numeric; previous jsonb;
begin
 if coords is null or pg_column_size(coords)>max_bytes or jsonb_typeof(coords) is distinct from 'array' then
  return false;
 end if;
 n:=jsonb_array_length(coords);
 if n<2 or n>max_points then return false; end if;
 for p in select value from jsonb_array_elements(coords) loop
  if jsonb_typeof(p) is distinct from 'array' then return false; end if;
  if jsonb_array_length(p)<>2 or jsonb_typeof(p->0) is distinct from 'number'
    or jsonb_typeof(p->1) is distinct from 'number' then return false; end if;
  x:=(p->>0)::numeric; y:=(p->>1)::numeric;
  if x not between 96 and 107 or y not between 4 and 22 or p=previous then return false; end if;
  previous:=p;
 end loop;
 return true;
end;
$body$;

-- Use the same metric and orienting rules as the browser preview. This is
-- nominal proportional placement from official reference, not legal stationing.
create or replace function public.pn2_row_map_nominal_coords_v2(
 coords jsonb,direction text,min_km integer,max_km integer,start_m integer,end_m integer)
returns jsonb language plpgsql immutable set search_path='' as $body$
declare
 n integer; idx integer; i integer; pos integer; nominal_first integer;
 x double precision[]:=array[]::double precision[]; y double precision[]:=array[]::double precision[];
 cum double precision[]:=array[0::double precision]; points jsonb[]:=array[]::jsonb[];
 result jsonb[]:=array[]::jsonb[]; p jsonb; dx double precision; dy double precision;
 scale_x double precision; scale_y constant double precision:=6371008.8*pi()/180;
 goal_a double precision; goal_b double precision; fraction double precision;
begin
 if direction not in ('ascending','reversed') or direction is null or min_km>=max_km
   or start_m<min_km or end_m>max_km or start_m>=end_m then return null; end if;
 n:=jsonb_array_length(coords);
 for i in 1..n loop
  idx:=case when direction='ascending' then i-1 else n-i end; p:=coords->idx;
  x[i]:=(p->>0)::double precision; y[i]:=(p->>1)::double precision;
  points[i]:=jsonb_build_array(round(x[i]::numeric,8),round(y[i]::numeric,8));
  if i=1 then scale_x:=scale_y*cos(y[i]*pi()/180); else
   dx:=(x[i]-x[i-1])*scale_x; dy:=(y[i]-y[i-1])*scale_y; cum[i]:=cum[i-1]+sqrt(dx*dx+dy*dy);
  end if;
 end loop;
 if cum[n]<=0 then return null; end if;
 goal_a:=(start_m-min_km)::double precision/(max_km-min_km)*cum[n];
 goal_b:=(end_m-min_km)::double precision/(max_km-min_km)*cum[n];
 pos:=2;
 while pos<n and cum[pos]<goal_a loop pos:=pos+1; end loop;
 -- Raw oriented 0-based edge corresponding to the first clipped edge.
 nominal_first:=case when cum[pos]=goal_a then pos-1 else pos-2 end;
 fraction:=(goal_a-cum[pos-1])/(cum[pos]-cum[pos-1]);
 result:=array[jsonb_build_array(round((x[pos-1]+(x[pos]-x[pos-1])*fraction)::numeric,8),
  round((y[pos-1]+(y[pos]-y[pos-1])*fraction)::numeric,8))];
 for i in pos..n loop
  if cum[i]>goal_a and cum[i]<goal_b then result:=array_append(result,points[i]); end if;
  if cum[i]>=goal_b then
   fraction:=(goal_b-cum[i-1])/(cum[i]-cum[i-1]);
   result:=array_append(result,jsonb_build_array(round((x[i-1]+(x[i]-x[i-1])*fraction)::numeric,8),
    round((y[i-1]+(y[i]-y[i-1])*fraction)::numeric,8)));
   exit;
  end if;
 end loop;
 -- Very close coordinates can quantize to the same 8-digit coordinate; reject an ambiguous result.
 if not public.pn2_row_map_valid_coords_v2(to_jsonb(result),20000,1500000) then return null; end if;
 return jsonb_build_object('coordinates',to_jsonb(result),'firstSourceSegment',nominal_first,
  'sourceVertices',n,'reversed',direction='reversed');
end;
$body$;

-- Match each candidate edge to the selected, ordered part of the official reference
-- and validate every resulting subedge against its own convex side-width strip.
-- The millimetre allowance below covers WGS84 quantization, not user movement.
create or replace function public.pn2_row_map_check_manual_envelope_v2(
 nominal jsonb,candidate jsonb,witness jsonb,left_w numeric,right_w numeric)
returns boolean language plpgsql immutable set search_path='' as $body$
declare
 n integer:=jsonb_array_length(nominal); m integer:=jsonb_array_length(candidate);
 lon double precision:=(nominal->0->>0)::double precision;
 lat double precision:=(nominal->0->>1)::double precision;
 sx double precision:=6371008.8*pi()/180*cos(lat*pi()/180);
 sy constant double precision:=6371008.8*pi()/180;
 epsilon constant double precision:=0.002;
 -- Number of changed candidate edges we can cross-check against the complete path in one transaction.
 edited_edge_budget constant integer:=512; edits integer:=0;
 x double precision[]:=array[]::double precision[]; y double precision[]:=array[]::double precision[];
 dist double precision[]:=array[0::double precision];
 px double precision[]:=array[]::double precision[]; py double precision[]:=array[]::double precision[];
 along double precision[]:=array[]::double precision[]; seg integer[]:=array[]::integer[];
 moved boolean[]:=array[]::boolean[]; edited_edge boolean[]:=array[]::boolean[];
 z jsonb; p jsonb; h integer; i integer; j integer; k integer; edge integer;
 v double precision; ux double precision; uy double precision; length_m double precision; nominal_point jsonb;
 signed_m double precision; axis_m double precision; start_m double precision; end_m double precision;
 t double precision; qx double precision; qy double precision; marks double precision[];
begin
 if jsonb_typeof(witness) is distinct from 'array' or jsonb_array_length(witness)<>m
   or pg_column_size(witness)>1000000 or n<2 or m<2 then return false; end if;
 for i in 1..n loop
  p:=nominal->(i-1); x[i]:=((p->>0)::double precision-lon)*sx; y[i]:=((p->>1)::double precision-lat)*sy;
  if i>1 then
   ux:=x[i]-x[i-1]; uy:=y[i]-y[i-1];
   dist[i]:=dist[i-1]+sqrt(ux*ux+uy*uy);
   if dist[i]-dist[i-1]<=epsilon then return false; end if;
  end if;
 end loop;
 for i in 1..m loop
  z:=witness->(i-1); p:=candidate->(i-1);
  if jsonb_typeof(z) is distinct from 'array' then return false; end if;
  if jsonb_array_length(z)<>2 or jsonb_typeof(z->0) is distinct from 'number'
    or jsonb_typeof(z->1) is distinct from 'number' or z->>0 !~ '^[0-9]{1,5}$'
    or (z->>1)::numeric not between 0 and 1 then return false; end if;
  h:=(z->>0)::integer+1; v:=(z->>1)::double precision;
  if h<1 or h>=n or (i=1 and (h<>1 or v<>0)) or (i=m and (h<>n-1 or v<>1)) then return false; end if;
  px[i]:=((p->>0)::double precision-lon)*sx; py[i]:=((p->>1)::double precision-lat)*sy;
  seg[i]:=h; length_m:=dist[h+1]-dist[h];
  along[i]:=dist[h]+v*length_m;
  if i>1 and along[i]-along[i-1]<=epsilon then return false; end if;
  ux:=(x[h+1]-x[h])/length_m; uy:=(y[h+1]-y[h])/length_m;
  axis_m:=(px[i]-x[h])*ux+(py[i]-y[h])*uy;
  signed_m:=ux*(py[i]-y[h])-uy*(px[i]-x[h]);
  if abs(axis_m-v*length_m)>epsilon or (signed_m>epsilon and signed_m>coalesce(left_w,0)::double precision)
    or (signed_m< -epsilon and -signed_m>coalesce(right_w,0)::double precision) then return false; end if;
  nominal_point:=jsonb_build_array(round((lon+(x[h]+ux*v*length_m)/sx)::numeric,8),
    round((lat+(y[h]+uy*v*length_m)/sy)::numeric,8));
  if p is distinct from nominal_point and
    ((signed_m>0 and coalesce(left_w,0)=0) or (signed_m<0 and coalesce(right_w,0)=0)) then return false; end if;
  moved[i]:=abs(signed_m)>epsilon;
 end loop;
 for edge in 1..m-1 loop
  edited_edge[edge]:=moved[edge] or moved[edge+1];
  if edited_edge[edge] then edits:=edits+1; end if;
  if edits>edited_edge_budget then return false; end if;
  for h in seg[edge]..seg[edge+1] loop
   start_m:=greatest(along[edge],dist[h]); end_m:=least(along[edge+1],dist[h+1]);
   if start_m>=end_m then continue; end if;
   length_m:=dist[h+1]-dist[h]; ux:=(x[h+1]-x[h])/length_m; uy:=(y[h+1]-y[h])/length_m;
   marks:=array[start_m,end_m];
   foreach v in array marks loop
    t:=(v-along[edge])/(along[edge+1]-along[edge]);
    qx:=px[edge]+(px[edge+1]-px[edge])*t; qy:=py[edge]+(py[edge+1]-py[edge])*t;
    axis_m:=(qx-x[h])*ux+(qy-y[h])*uy;
    signed_m:=ux*(qy-y[h])-uy*(qx-x[h]);
    if abs(axis_m-(v-dist[h]))>epsilon or (signed_m>epsilon and signed_m>coalesce(left_w,0)::double precision)
      or (signed_m< -epsilon and -signed_m>coalesce(right_w,0)::double precision) then return false; end if;
   end loop;
  end loop;
 end loop;
 -- Both endpoints maintain forward stationing; additionally reject edited intersections with nonadjacent edges.
 for i in 1..m-1 loop
  if not edited_edge[i] then continue; end if;
  for j in 1..m-1 loop
   if abs(i-j)<=1 then continue; end if;
   if greatest(px[i],px[i+1])<least(px[j],px[j+1]) or greatest(px[j],px[j+1])<least(px[i],px[i+1])
    or greatest(py[i],py[i+1])<least(py[j],py[j+1]) or greatest(py[j],py[j+1])<least(py[i],py[i+1]) then continue; end if;
   if (lseg(point(px[i],py[i]),point(px[i+1],py[i+1])) <-> lseg(point(px[j],py[j]),point(px[j+1],py[j+1])))<=epsilon then return false; end if;
  end loop;
 end loop;
 return true;
end;
$body$;

-- Independently reject association with another registry section or a distinct
-- arm of this section, and intersections of changed edges with foreign references.
create or replace function public.pn2_row_map_unambiguous_v2(
 target_section_id text, nominal jsonb,candidate jsonb,witness jsonb, first_edge integer,source_vertices integer,is_reversed boolean)
returns boolean language sql stable set search_path='' as $body$
 with metric as (
  select (nominal->0->>0)::double precision lon,(nominal->0->>1)::double precision lat,
   6371008.8*pi()/180*cos((nominal->0->>1)::double precision*pi()/180) sx,6371008.8*pi()/180 sy
 ), paired as (
  select ord,k cohort_edge,t cohort_frac,
   ((c->>0)::double precision-lon)*sx x,((c->>1)::double precision-lat)*sy y,
   (((a->>0)::double precision+((b->>0)::double precision-(a->>0)::double precision)*t)-lon)*sx ax,
   (((a->>1)::double precision+((b->>1)::double precision-(a->>1)::double precision)*t)-lat)*sy ay
  from jsonb_array_elements(candidate) with ordinality q(c,ord) cross join metric
  cross join lateral (select (witness->(ord::int-1)->>0)::int k,(witness->(ord::int-1)->>1)::double precision t) w
  cross join lateral (select nominal->k a,nominal->(k+1) b) endpoints
 ), local_path as materialized (
  select *,point(x,y) <-> point(ax,ay) radial,lead(x) over(order by ord) nx,lead(y) over(order by ord) ny,lead(cohort_edge) over(order by ord) next_edge,lead(cohort_frac) over(order by ord) next_frac,
   lead(point(x,y) <-> point(ax,ay)) over(order by ord) next_radial from paired
 ), active_lines as (
  select s.id,case when s.reference_geom->>'type'='LineString' then jsonb_build_array(s.reference_geom->'coordinates')
    when s.reference_geom->>'type'='MultiLineString' and jsonb_typeof(s.reference_geom->'coordinates')='array'
    then s.reference_geom->'coordinates' else '[]'::jsonb end raw
  from public.doh_highway_control_sections s
  join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
  where s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid and s.is_active and r.is_active
 ), numeric_vertices as (
  select id,part_ord,ord,((v->>0)::double precision-lon)*sx rx,((v->>1)::double precision-lat)*sy ry
  from active_lines cross join metric
  cross join lateral jsonb_array_elements(raw) with ordinality parts(line,part_ord)
  cross join lateral jsonb_array_elements(case when jsonb_typeof(line)='array' then line else '[]'::jsonb end)
   with ordinality vertices(v,ord)
  where jsonb_typeof(v)='array' and jsonb_typeof(v->0)='number' and jsonb_typeof(v->1)='number'
 ), registry_edges as materialized (
  select id,rx,ry,lead(rx) over par next_x,lead(ry) over par next_y,lead(ord) over par next_ord,ord
  from numeric_vertices window par as (partition by id,part_ord order by ord)
 ), edited_segments as (
  select *,case when is_reversed then source_vertices-2-(first_edge+next_edge-case when next_frac=0 then 1 else 0 end)
     else first_edge+cohort_edge+case when cohort_frac=1 then 1 else 0 end end edge_lo,
    case when is_reversed then source_vertices-2-(first_edge+cohort_edge+case when cohort_frac=1 then 1 else 0 end)
     else first_edge+next_edge-case when next_frac=0 then 1 else 0 end end edge_hi
  from local_path where next_edge is not null and greatest(radial,next_radial)>0.002
 ), bounded_edges as materialized (
  select *,least(rx,next_x) xmin,greatest(rx,next_x) xmax,least(ry,next_y) ymin,greatest(ry,next_y) ymax
  from registry_edges where next_ord=ord+1 and (rx<>next_x or ry<>next_y)
 )
 select not exists(
  select from local_path p join bounded_edges e
    on p.x+p.radial+0.002>=e.xmin and p.x-p.radial-0.002<=e.xmax
   and p.y+p.radial+0.002>=e.ymin and p.y-p.radial-0.002<=e.ymax
  cross join lateral (select (e.next_x-e.rx) dx,(e.next_y-e.ry) dy) vector
  cross join lateral (select least(1::double precision,greatest(0::double precision,
    ((p.x-e.rx)*dx+(p.y-e.ry)*dy)/(dx*dx+dy*dy))) t) projection
  cross join lateral (select point(e.rx+t*dx,e.ry+t*dy) q) closest
  where p.radial>0.002 and (point(p.x,p.y) <-> q)<=p.radial+0.002
    and (e.id<>target_section_id or (point(p.ax,p.ay) <-> q)>0.002)
 ) and not exists(
  select from local_path p join bounded_edges e
    on e.id<>target_section_id and greatest(p.x,p.nx)+greatest(p.radial,p.next_radial)+0.002>=e.xmin
   and least(p.x,p.nx)-greatest(p.radial,p.next_radial)-0.002<=e.xmax
   and greatest(p.y,p.ny)+greatest(p.radial,p.next_radial)+0.002>=e.ymin
   and least(p.y,p.ny)-greatest(p.radial,p.next_radial)-0.002<=e.ymax
  where p.nx is not null and greatest(p.radial,p.next_radial)>0.002
   and (lseg(point(p.x,p.y),point(p.nx,p.ny)) <-> lseg(point(e.rx,e.ry),point(e.next_x,e.next_y)))
    <=greatest(p.radial,p.next_radial)+0.002
 ) and not exists(
  -- Check each whole changed edge against distinct arms of the *same* section,
  -- including geometry before/after the selected chainage. Only intended raw
  -- edge indices are excluded (never geometry-based identity).
  select from edited_segments p join bounded_edges e on e.id=target_section_id and e.ord-1 not between p.edge_lo and p.edge_hi
   and greatest(p.x,p.nx)+0.002>=e.xmin and least(p.x,p.nx)-0.002<=e.xmax
   and greatest(p.y,p.ny)+0.002>=e.ymin and least(p.y,p.ny)-0.002<=e.ymax
  cross join lateral(select lseg(point(p.x,p.y),point(p.nx,p.ny)) l1,lseg(point(e.rx,e.ry),point(e.next_x,e.next_y)) l2) pair
  cross join lateral(select l1 # l2 intersection_point) hit
  where (l1 <-> l2)<=0.002 and not (
   -- A single ordinary join at an unchanged shared endpoint is not a crossing.
   e.ord-1 in (p.edge_lo-1,p.edge_hi+1) and intersection_point is not null and (
    (p.radial<=0.002 and ((point(p.x,p.y) <-> point(e.rx,e.ry))<=0.002 or (point(p.x,p.y) <-> point(e.next_x,e.next_y))<=0.002)
     and (point(p.x,p.y) <-> intersection_point)<=0.002)
    or (p.next_radial<=0.002 and ((point(p.nx,p.ny) <-> point(e.rx,e.ry))<=0.002 or (point(p.nx,p.ny) <-> point(e.next_x,e.next_y))<=0.002)
     and (point(p.nx,p.ny) <-> intersection_point)<=0.002)
   )
  )
 );
$body$;

-- Manual ownership considered every active official reference on this workspace.
-- Only manual placements use this cohort freshness token; no whole-registry work
-- on unplaced/nominal rows. A reference change can require reconfirmation, never
-- erase a confirmed journal entry.
create or replace function public.pn2_row_map_registry_cohort_v2()
returns text language sql stable set search_path='' as $body$
 select encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(
  s.id,s.route_id,r.route_code,s.section_code,s.km_start_m,s.km_end_m,s.km_direction_status,
  s.source_system,s.geometry_revision,encode(sha256(convert_to(s.reference_geom::text,'UTF8')),'hex'))
  order by s.id),'[]')::text,'UTF8')),'hex')
 from public.doh_highway_control_sections s
 join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
 where s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid and s.is_active and r.is_active
$body$;

create or replace function public.pn2_row_map_legal_basis_v2(rw public.doh_highway_row_segments)
returns jsonb language sql immutable set search_path='' as $body$
 select to_jsonb(rw)
$body$;

create or replace function public.pn2_highway_read_row_map_editor_v2(target_section_id text,target_segment_id text default null)
returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $body$
declare uid constant uuid:='00000000-0000-0000-0000-000000000001'::uuid;
 b jsonb; ref jsonb; rw public.doh_highway_row_segments%rowtype; rev text;
 placement public.doh_highway_row_map_placements_v2%rowtype; placement_current boolean:=false; current_cohort text;
 width_basis jsonb; current_evidence_digest text; source_doc jsonb; basis_id text;
 scope public.doh_highway_row_map_scope_v2%rowtype;
begin
 if target_section_id is not null and length(target_section_id) between 1 and 128
   and (target_segment_id is null or length(target_segment_id) between 1 and 128) then
  select * into scope from public.doh_highway_row_map_scope_v2
   where workspace_id=uid and section_id=target_section_id and read_enabled;
  if scope.section_id is not null then
  source_doc:=public.pn2_row_map_section_source_v2(target_section_id);
  b:=source_doc->'basis';ref:=source_doc->'geometry';
  end if;
 end if;
 if b is null then return jsonb_build_object('supportsRowMapEditorV2',true,'status','unsupported'); end if;
 basis_id:=encode(sha256(convert_to(b::text,'UTF8')),'hex');
 if basis_id is distinct from scope.section_basis_identity then
  return jsonb_build_object('supportsRowMapEditorV2',true,'status','unsupported');
 end if;
 width_basis:=public.pn2_row_map_width_basis_v2(target_section_id,basis_id);
 if ref->>'type'='LineString' and public.pn2_row_map_valid_coords_v2(ref->'coordinates',20000,1500000) then
  ref:=jsonb_build_object('coordinates',ref->'coordinates');
 else ref:=null; end if;
 if target_segment_id is not null then
  select * into rw from public.doh_highway_row_segments
   where workspace_id=uid and section_id=target_section_id and id=target_segment_id and is_active;
  if not found then return jsonb_build_object('supportsRowMapEditorV2',true,'status','unsupported'); end if;
  -- Full exact row identity catches legacy width/detail-only writes and any ABA within a timestamp.
  select * into placement from public.doh_highway_row_map_placements_v2
   where workspace_id=uid and row_id=rw.id and section_id=target_section_id order by revision desc limit 1;
  if placement.registry_cohort is not null then
   current_cohort:=public.pn2_row_map_registry_cohort_v2();
   select encode(sha256(convert_to(to_jsonb(e)::text,'UTF8')),'hex') into current_evidence_digest
   from public.doh_highway_row_map_width_evidence_v2 e
   where e.id=placement.width_evidence_id and e.workspace_id=uid and e.section_id=target_section_id
    and e.section_basis_identity=basis_id and e.active;
  end if;
  if placement.row_id is not null and placement.source_basis=b
    and placement.legal_basis=public.pn2_row_map_legal_basis_v2(rw) then
   placement_current:=placement.registry_cohort is null or
    (placement.registry_cohort=current_cohort and placement.width_evidence_digest is not distinct from current_evidence_digest
     and width_basis->>'status'='available' and (
      select count(*) from jsonb_array_elements(width_basis->'intervals') f(e)
      where (e->>'kmStartM')::int<rw.km_end_m and rw.km_start_m<(e->>'kmEndM')::int)=1);
  end if;
  rev:=encode(sha256(convert_to(jsonb_build_array(to_jsonb(rw),placement.revision,current_cohort,current_evidence_digest,placement_current)::text,'UTF8')),'hex');
 end if;
 return jsonb_build_object('supportsRowMapEditorV2',true,'status','ready','reference',ref,
  'maySave',case when target_segment_id is null then scope.allow_create else scope.allow_existing_rows end,
  'manualWidthBasis',width_basis-'version',
  'expected',jsonb_build_object('basis',b,'sectionBasisIdentity',basis_id,'rowRevision',rev,'widthEvidenceVersion',width_basis->>'version',
   'scopeVersion',encode(sha256(convert_to(to_jsonb(scope)::text,'UTF8')),'hex')),
  'row',case when rw.id is not null then jsonb_build_object('id',rw.id,'kmStartM',rw.km_start_m,
   'kmEndM',rw.km_end_m,'leftWidthM',rw.row_width_left_m,'rightWidthM',rw.row_width_right_m,
   'geometry',rw.geometry,'geometryRevision',rw.geometry_revision,
   'placement',case when placement.row_id is not null then jsonb_build_object(
    'geometry',case when placement_current then placement.geometry else null end,
    'revision',placement.revision,
    'sourceGeometryRevision',placement.source_basis->'sourceGeometryRevision',
    'placementMethod',placement.placement_method,'widthBasisId',placement.width_evidence_id,
    'status',case when placement_current then 'current' else 'stale' end) else null end) else null end);
end;
$body$;

create or replace function public.pn2_highway_save_row_map_editor_v2(
 target_section_id text,target_segment_id text,expected jsonb,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='6s' set lock_timeout='2s' as $body$
declare uid constant uuid:='00000000-0000-0000-0000-000000000001'::uuid;
 current_doc jsonb; after_doc jsonb; before_audit jsonb; after_audit jsonb;
 old_row public.doh_highway_row_segments%rowtype; min_km integer; max_km integer;
 start_m integer; end_m integer; left_m numeric; right_m numeric;
 geom jsonb; nominal jsonb; candidate jsonb; saved_id text; next_revision bigint;
 path_witness jsonb; placement_method text:='registry-aligned-approximate'; guard_left numeric; guard_right numeric;
 nominal_profile jsonb; registry_cohort text; evidence_count integer; overlapping_count integer; evidence_id text; evidence_digest text;
 proof public.doh_highway_row_map_width_evidence_v2%rowtype;
 editing boolean:=target_segment_id is not null;
begin
 if target_section_id is null or length(target_section_id) not between 1 and 128
   or (editing and length(target_segment_id) not between 1 and 128)
   or expected is null or pg_column_size(expected)>4096
   or jsonb_typeof(payload) is distinct from 'object' or pg_column_size(payload)>2510000 then
  raise exception using errcode='22023',message='ข้อมูลเขตทางไม่ถูกต้อง';
 end if;
 if (payload - array['km_start_m','km_end_m','row_width_left_m','row_width_right_m','geometry','path_witness'])<>'{}'::jsonb
   or jsonb_typeof(payload->'km_start_m') is distinct from 'number'
   or jsonb_typeof(payload->'km_end_m') is distinct from 'number'
   or jsonb_typeof(payload->'row_width_left_m') is distinct from 'number'
   or jsonb_typeof(payload->'row_width_right_m') is distinct from 'number' then
  raise exception using errcode='22023',message='รูปแบบเขตทางไม่ถูกต้อง';
 end if;
 if (payload->>'km_start_m')!~'^[0-9]{1,9}$' or (payload->>'km_end_m')!~'^[0-9]{1,9}$' then
  raise exception using errcode='22023',message='ระบุ กม. เป็นจำนวนเต็มเมตร';
 end if;
 start_m:=(payload->>'km_start_m')::integer; end_m:=(payload->>'km_end_m')::integer;
 left_m:=(payload->>'row_width_left_m')::numeric;right_m:=(payload->>'row_width_right_m')::numeric;
 geom:=payload->'geometry';
 if end_m<=start_m or left_m+right_m<=0
   or left_m not between 0 and 999999.99 or round(left_m,2)<>left_m
   or right_m not between 0 and 999999.99 or round(right_m,2)<>right_m then
  raise exception using errcode='22023',message='กรุณากรอกช่วง กม. และความกว้างซ้ายขวาตามข้อมูลจริง';
 end if;
 if jsonb_typeof(geom) is distinct from 'object' or geom->>'type' is distinct from 'LineString'
   or (geom - array['type','coordinates'])<>'{}'::jsonb
   or not public.pn2_row_map_valid_coords_v2(geom->'coordinates',20000,1500000) then
  raise exception using errcode='22023',message='พิกัดแนวเขตทางไม่ถูกต้อง';
 end if;

 -- Return the same OFF response before taking operational registry/ledger locks.
 if not exists(select from public.doh_highway_row_map_scope_v2 where workspace_id=uid and section_id=target_section_id
  and read_enabled and case when editing then allow_existing_rows else allow_create end) then
  raise exception using errcode='55000',message='ยังไม่เปิดบันทึกเขตทางจากแผนที่สำหรับตอนนี้';
 end if;
 -- Keep the registry source and ledger advisory lock order; leave existing CSV definitions untouched.
 if not pg_try_advisory_xact_lock_shared(hashtextextended(uid::text||':highway',0))
   or not pg_try_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0)) then
  raise exception using errcode='40001',message='บัญชีเขตทางกำลังเปลี่ยน กรุณาโหลดใหม่';
 end if;
 perform 1 from public.doh_highway_row_map_scope_v2 where workspace_id=uid and section_id=target_section_id
  and read_enabled and case when editing then allow_existing_rows else allow_create end for share;
 if not found then raise exception using errcode='55000',message='ยังไม่เปิดบันทึกเขตทางจากแผนที่สำหรับตอนนี้'; end if;
 select s.km_start_m,s.km_end_m into min_km,max_km from public.doh_highway_control_sections s
 join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
 where s.workspace_id=uid and s.id=target_section_id and s.is_active and r.is_active for share of s,r;
 if not found then raise exception using errcode='40001',message='ตอนควบคุมเปลี่ยนหรือไม่ได้เปิดใช้งาน'; end if;
 if start_m<min_km or end_m>max_km then
  raise exception using errcode='22023',message='ช่วง กม. อยู่นอกตอนควบคุมที่เลือก';
 end if;
 if editing then
  select * into old_row from public.doh_highway_row_segments
   where workspace_id=uid and section_id=target_section_id and id=target_segment_id and is_active for update;
  if not found then raise exception using errcode='40001',message='ไม่พบรายการเขตทางในตอนควบคุมที่เลือก'; end if;

 end if;
 current_doc:=public.pn2_highway_read_row_map_editor_v2(target_section_id,target_segment_id);
 if current_doc->'maySave' is distinct from 'true'::jsonb
  then raise exception using errcode='55000',message='ยังไม่เปิดบันทึกเขตทางจากแผนที่สำหรับตอนนี้'; end if;
 if current_doc->>'status' is distinct from 'ready' or current_doc->'expected' is distinct from expected then
  raise exception using errcode='40001',message='บัญชีหรือแนวอ้างอิงเปลี่ยน กรุณาโหลดและตรวจใหม่';
 end if;
 if jsonb_typeof(current_doc->'reference') is distinct from 'object' then
  raise exception using errcode='55000',message='ยังไม่มีแนวอ้างอิงในทะเบียนสำหรับตรวจช่วงนี้';
 end if;
 nominal_profile:=public.pn2_row_map_nominal_coords_v2(current_doc->'reference'->'coordinates',
   current_doc->'expected'->'basis'->>'kmDirectionStatus',min_km,max_km,start_m,end_m);
 nominal:=nominal_profile->'coordinates';
 -- Decimal normalization is representation precision, not an allowed lateral displacement.
 select jsonb_agg(jsonb_build_array(round((v->>0)::numeric,8),round((v->>1)::numeric,8)) order by pos)
 into candidate from jsonb_array_elements(geom->'coordinates') with ordinality f(v,pos);
 if nominal is null then raise exception using errcode='22023',message='ยังตรวจแนวอ้างอิงและลำดับ กม. ของช่วงนี้ไม่ได้'; end if;
 if candidate is distinct from nominal then
  if current_doc->'manualWidthBasis'->>'status' is distinct from 'available' then
   raise exception using errcode='22023',message='ยังไม่มีหลักฐานความกว้างที่ยืนยันสำหรับการขยับแนว ใช้แนวทะเบียนหรือตรวจหลักฐานก่อน';
  end if;
  select count(*)::integer,min(e->>'id') into evidence_count,evidence_id
  from jsonb_array_elements(current_doc->'manualWidthBasis'->'intervals') as f(e)
  where (e->>'kmStartM')::int=start_m and (e->>'kmEndM')::int=end_m;
  select count(*)::integer into overlapping_count
  from jsonb_array_elements(current_doc->'manualWidthBasis'->'intervals') as f(e)
  where (e->>'kmStartM')::int<end_m and start_m<(e->>'kmEndM')::int
   ;
  if evidence_count<>1 or overlapping_count<>1 then
   raise exception using errcode='22023',message='ต้องมีหลักฐานความกว้างที่ยืนยันและตรงช่วง กม. กับฝั่งทางเพียงชุดเดียว';
  end if;
  select * into proof from public.doh_highway_row_map_width_evidence_v2 e
   where e.id=evidence_id and e.workspace_id=uid and e.section_id=target_section_id
    and e.km_start_m=start_m and e.km_end_m=end_m
    and e.section_basis_identity=current_doc->'expected'->>'sectionBasisIdentity' and e.active for share;
  if not found then raise exception using errcode='40001',message='หลักฐานความกว้างเปลี่ยน กรุณาตรวจใหม่'; end if;
  if (current_doc->'expected'->>'widthEvidenceVersion') is distinct from
     (public.pn2_row_map_width_basis_v2(target_section_id,proof.section_basis_identity)->>'version') then
   raise exception using errcode='40001',message='หลักฐานความกว้างเปลี่ยน กรุณาตรวจใหม่';
  end if;
  evidence_digest:=encode(sha256(convert_to(to_jsonb(proof)::text,'UTF8')),'hex');
  -- An adjusted geometry transaction must not publish widths beyond the
  -- independent evidence. A separate explicit nominal/legal-data save remains
  -- possible and invalidates any manual placement whose basis changed.
  if left_m>proof.left_width_m or right_m>proof.right_width_m then
   raise exception using errcode='22023',message='ความกว้างที่กรอกเกินหลักฐานความกว้าง กรุณาตรวจหลักฐานหรือบันทึกข้อมูลตามแนวทะเบียนแยกก่อน';
  end if;
  guard_left:=least(left_m,proof.left_width_m);guard_right:=least(right_m,proof.right_width_m);
  if editing then
   guard_left:=least(guard_left,coalesce(old_row.row_width_left_m,0));
   guard_right:=least(guard_right,coalesce(old_row.row_width_right_m,0));
  end if;
  path_witness:=payload->'path_witness';
  if not public.pn2_row_map_check_manual_envelope_v2(nominal,candidate,path_witness,guard_left,guard_right) then
   raise exception using errcode='22023',message='แนวแก้อยู่นอกกรอบหรือระบุช่วงไม่ได้ กรุณายืนยันแนวอ้างอิงก่อนบันทึก';
  end if;
  if not public.pn2_row_map_unambiguous_v2(target_section_id,nominal,candidate,path_witness,
    (nominal_profile->>'firstSourceSegment')::integer,(nominal_profile->>'sourceVertices')::integer,
    (nominal_profile->>'reversed')::boolean) then
   raise exception using errcode='22023',message='แนวแก้ใกล้แนวอื่นหรือมีรอยตัดที่ยืนยันตอนควบคุมไม่ได้ กรุณาตรวจแนวอ้างอิง';
  end if;
  placement_method:='manual-within-row-width-approximate';
  registry_cohort:=public.pn2_row_map_registry_cohort_v2();
 end if;
 geom:=jsonb_build_object('type','LineString','coordinates',candidate);
 if exists(select from public.doh_highway_row_segments w where w.workspace_id=uid and w.section_id=target_section_id
   and w.is_active and w.id<>coalesce(target_segment_id,'')
   and w.km_start_m<end_m and start_m<w.km_end_m) then
  raise exception using errcode='23P01',message='ช่วง กม. ทับซ้อนกับบัญชีเขตทางฝั่งเดียวกัน';
 end if;
 if editing then
  if row(old_row.km_start_m,old_row.km_end_m,old_row.row_width_left_m,old_row.row_width_right_m)
     is not distinct from row(start_m,end_m,left_m,right_m)
     and current_doc->'row'->'placement'->>'status'='current'
     and current_doc->'row'->'placement'->'geometry'=geom then return current_doc; end if;
  before_audit:=(current_doc->'row')-'geometry'-'placement';
  saved_id:=target_segment_id;
  update public.doh_highway_row_segments set km_start_m=start_m,km_end_m=end_m,
   row_width_left_m=left_m,row_width_right_m=right_m,
   updated_at=clock_timestamp()
  where workspace_id=uid and section_id=target_section_id and id=saved_id and is_active returning * into old_row;
  if not found then raise exception using errcode='40001',message='รายการเขตทางเปลี่ยน กรุณาโหลดใหม่'; end if;
 else
  saved_id:='HWY-ROW-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.doh_highway_row_segments
   (id,workspace_id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m)
  values(saved_id,uid,target_section_id,start_m,end_m,left_m,right_m) returning * into old_row;
 end if;
 select coalesce(max(revision),0)+1 into next_revision from public.doh_highway_row_map_placements_v2
  where workspace_id=uid and row_id=saved_id;
 insert into public.doh_highway_row_map_placements_v2(workspace_id,row_id,section_id,revision,source_basis,legal_basis,geometry,placement_method,registry_cohort,width_evidence_id,width_evidence_digest,path_witness)
 values(uid,saved_id,target_section_id,next_revision,current_doc->'expected'->'basis',public.pn2_row_map_legal_basis_v2(old_row),geom,placement_method,registry_cohort,evidence_id,evidence_digest,path_witness);
 after_doc:=public.pn2_highway_read_row_map_editor_v2(target_section_id,saved_id);
 if after_doc->'row'->>'id' is distinct from saved_id or after_doc->'row'->'placement'->'geometry' is distinct from geom
    or (after_doc->'row'->'placement'->>'revision')::bigint is distinct from next_revision
    or after_doc->'row'->'placement'->>'placementMethod' is distinct from placement_method
    or after_doc->'row'->'placement'->>'widthBasisId' is distinct from evidence_id
    or after_doc->'row'->'placement'->>'status' is distinct from 'current' then
  raise exception using errcode='40001',message='ตรวจยืนยันข้อมูลเขตทางที่บันทึกไม่ได้';
 end if;
 after_audit:=(after_doc->'row')-'geometry'-'placement';
 insert into public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
 values(uid,'section',target_section_id,case when editing then 'row_update' else 'row_create' end,
  before_audit,after_audit);
 return after_doc;
end;
$body$;

revoke all on function public.pn2_row_map_valid_coords_v2(jsonb,integer,integer),
 public.pn2_row_map_nominal_coords_v2(jsonb,text,integer,integer,integer,integer),
 public.pn2_row_map_check_manual_envelope_v2(jsonb,jsonb,jsonb,numeric,numeric),
 public.pn2_row_map_unambiguous_v2(text,jsonb,jsonb,jsonb,integer,integer,boolean),
 public.pn2_row_map_registry_cohort_v2(),
 public.pn2_row_map_width_basis_v2(text,text),
 public.pn2_row_map_section_source_v2(text),
 public.pn2_row_map_legal_basis_v2(public.doh_highway_row_segments) from public,anon,authenticated;
revoke all on function public.pn2_highway_read_row_map_editor_v2(text,text),
 public.pn2_highway_save_row_map_editor_v2(text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.pn2_highway_read_row_map_editor_v2(text,text),
 public.pn2_highway_save_row_map_editor_v2(text,text,jsonb,jsonb) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
