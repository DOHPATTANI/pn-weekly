-- Portable final pavement baseline schema. Production seed receipts are not replayed.
begin;
set local lock_timeout='5s';
set local statement_timeout='25s';
create table if not exists public.doh_pavement_row_baseline_versions_v1 (
 pavement_id text not null,
 side text not null check(side='both'),
 revision bigint not null check(revision between 2 and 9007199254740991),
 scope jsonb not null check (scope->>'ownerType' is not distinct from 'pavement' and scope->>'ownerId' is not distinct from pavement_id and scope->>'side' is not distinct from side),
 geometry jsonb not null check(public.pn2_highway_direction_line_valid_v2(geometry)),
 saved_at timestamptz not null default clock_timestamp(),
 provenance text check(provenance is null or provenance in ('official_row_baseline','main_reference_for_parallel','pavement_row_reference')),
 primary key(pavement_id,side,revision)
);
alter table public.doh_pavement_row_baseline_versions_v1 enable row level security;
revoke all on public.doh_pavement_row_baseline_versions_v1 from public,anon,authenticated,service_role;

create or replace function public.pn2_highway_read_pavement_row_baseline_v1(pavement_id text, section_id text)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 with row_meta as materialized (
  select p.*,s.route_id,s.km_start_m section_start,s.km_end_m section_end,s.km_direction_status,s.reference_geom,s.geometry_revision section_revision,
   case when lower(btrim(coalesce(nullif(p.details->>'road_type',''),nullif(p.details->>'roadType',''),''))) in ('ทางขนาน','ทางคู่ขนาน','parallel','parallel road','frontage','frontage road') then 'parallel'
        when lower(btrim(coalesce(nullif(p.details->>'road_type',''),nullif(p.details->>'roadType',''),''))) in ('ทางหลัก','main','mainline','main road') then 'main'
        when lower(btrim(coalesce(p.details->>'road_form',p.details->>'roadForm',''))) in ('ทางขนาน','ทางคู่ขนาน','parallel','parallel road','frontage','frontage road') or lower(btrim(p.lane)) in ('parallel','frontage') then 'parallel'
        else 'unknown' end road_kind
  from public.doh_highway_pavement_segments p
  join public.doh_highway_control_sections s on s.id=p.section_id and s.workspace_id=p.workspace_id and s.is_active
  join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id and r.is_active
  where p.id=$1 and s.id=$2 and s.workspace_id='00000000-0000-0000-0000-000000000001'
    and p.is_active and p.km_start_m>=s.km_start_m and p.km_end_m<=s.km_end_m
 ), sources as materialized (
  select p.*,
   (p.km_start_m-p.section_start)::float8/(p.section_end-p.section_start) lo,
   (p.km_end_m-p.section_start)::float8/(p.section_end-p.section_start) hi,
   case when p.road_kind='parallel' and public.pn2_highway_direction_line_valid_v2(p.geometry) then 'pavement_row_reference'
        when p.road_kind='parallel' then 'main_reference_for_parallel'
        else 'official_row_baseline' end source_kind
  from row_meta p where p.road_kind in ('main','parallel')
 ), baselines as materialized (
  select p.*,case
   when p.source_kind='pavement_row_reference' then p.geometry
   when p.km_direction_status in ('ascending','reversed') and public.pn2_highway_direction_line_valid_v2(p.reference_geom)
     then case p.km_direction_status when 'reversed' then (
      select jsonb_build_object('type','LineString','coordinates',jsonb_agg(v.pt order by v.ord desc))
      from jsonb_array_elements(public.pn2_pavement_clip_direction_v1(p.reference_geom,1-p.hi,1-p.lo)->'coordinates') with ordinality v(pt,ord)
     ) else public.pn2_pavement_clip_direction_v1(p.reference_geom,p.lo,p.hi) end
   end initial_line
  from sources p
 ), based as materialized (
  select o.*,jsonb_build_object('ownerType','pavement','ownerId',o.id,'routeId',o.route_id,'sectionId',o.section_id,'side','both',
   'sourceId',jsonb_build_array('pavement-row-baseline-v1',o.road_kind,o.source_kind,o.km_start_m,o.km_end_m,
    o.section_revision,case when o.source_kind='pavement_row_reference' then o.geometry_revision end,md5(o.initial_line::text))::text,
   'activationRevision',o.section_revision) scope
  from baselines o
 ), visible as materialized (
  select b.*,v.geometry saved,v.scope saved_scope,v.revision,v.provenance
  from based b left join lateral (
   select v.scope,v.geometry,v.revision,v.provenance from public.doh_pavement_row_baseline_versions_v1 v
   where v.pavement_id=b.id and v.side='both' order by v.revision desc limit 1
  ) v on true
  where public.pn2_highway_direction_line_valid_v2(b.initial_line)
   and b.initial_line#>'{coordinates,0}' is distinct from b.initial_line#>'{coordinates,-1}'
 )
 select coalesce((select jsonb_build_object('supportsDirectionalLinesV2',true,'supportsPavementDirectionSegmentsV1',true,'supportsPavementBidirectionalSegmentsV1',true,'supportsPavementRoadKindIsolationV1',true,'roadKind',v.road_kind,'status','ready',
  'canWrite',true,
  'rowBaseline',true,'sourceProvenance',v.source_kind,'provenance',case when v.saved_scope=v.scope then v.provenance end,'scope',v.scope,'revision',coalesce(v.revision,1),'hasStoredGeometry',coalesce(v.saved_scope=v.scope,false),'geometry',case when v.saved_scope=v.scope then v.saved else v.initial_line end,
  'bounds', (
   select jsonb_build_object('west',min((p->>0)::numeric)-0.00030,'east',max((p->>0)::numeric)+0.00030,
    'south',min((p->>1)::numeric)-0.00030,'north',max((p->>1)::numeric)+0.00030)
   from jsonb_array_elements(v.initial_line->'coordinates') p
  ),
  'stationFrame', (
   select jsonb_build_object('dx',a.dx,'dy',a.dy,'min',min((p->>0)::numeric*a.dx+(p->>1)::numeric*a.dy),
    'max',max((p->>0)::numeric*a.dx+(p->>1)::numeric*a.dy))
   from (select (v.initial_line#>>'{coordinates,-1,0}')::numeric-(v.initial_line#>>'{coordinates,0,0}')::numeric dx,
                (v.initial_line#>>'{coordinates,-1,1}')::numeric-(v.initial_line#>>'{coordinates,0,1}')::numeric dy) a
    cross join jsonb_array_elements(v.initial_line->'coordinates') p group by a.dx,a.dy)
 ) from visible v),jsonb_build_object('supportsDirectionalLinesV2',true,'supportsPavementDirectionSegmentsV1',true,'supportsPavementBidirectionalSegmentsV1',true,'supportsPavementRoadKindIsolationV1',true,'roadKind',(select road_kind from row_meta),'status','unavailable','canWrite',false));
$$;

create or replace function public.pn2_highway_save_pavement_row_baseline_v1(scope jsonb, expected_revision bigint, geometry jsonb, confirmed boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog set statement_timeout='25s' as $$
declare current_row jsonb; frame jsonb; station_frame jsonb; rev bigint; dx numeric; dy numeric;
begin
 if confirmed is distinct from true or scope->>'ownerType' is distinct from 'pavement' or scope->>'side' is distinct from 'both'
   or public.pn2_highway_direction_line_valid_v2(geometry) is distinct from true
 then raise exception 'กรุณาตรวจแนวช่วงผิวทางและยืนยันก่อนบันทึก' using errcode='22023'; end if;
 perform 1 from public.doh_highway_pavement_segments p
 where p.id=scope->>'ownerId' and p.section_id=scope->>'sectionId' and p.is_active
  and p.workspace_id='00000000-0000-0000-0000-000000000001' for update;
 if not found then raise exception 'ช่วงผิวทางเปลี่ยน กรุณาเปิดใหม่' using errcode='40001'; end if;
 perform 1 from public.doh_highway_routes r where r.id=scope->>'routeId' and r.is_active for share;
 perform 1 from public.doh_highway_control_sections s where s.id=scope->>'sectionId' and s.is_active for share;
 current_row:=public.pn2_highway_read_pavement_row_baseline_v1(scope->>'ownerId',scope->>'sectionId');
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
 insert into public.doh_pavement_row_baseline_versions_v1(pavement_id,side,revision,scope,geometry,saved_at) values(scope->>'ownerId',scope->>'side',rev+1,scope,geometry,clock_timestamp());
 return public.pn2_highway_read_pavement_row_baseline_v1(scope->>'ownerId',scope->>'sectionId');
end $$;

revoke all on function public.pn2_highway_read_pavement_row_baseline_v1(text,text),public.pn2_highway_save_pavement_row_baseline_v1(jsonb,bigint,jsonb,boolean) from public,anon,authenticated,service_role;
grant execute on function public.pn2_highway_read_pavement_row_baseline_v1(text,text),
 public.pn2_highway_save_pavement_row_baseline_v1(jsonb,bigint,jsonb,boolean) to anon,authenticated;

notify pgrst,'reload schema';
commit;
