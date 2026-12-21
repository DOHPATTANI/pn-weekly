begin;

-- Limit both fields and geometry shared through this on-demand read.
create or replace function public.pn2_highway_history_fields_v1(doc jsonb)
returns jsonb language sql immutable set search_path=pg_catalog as $$
 select case when doc is null then null else coalesce(jsonb_object_agg(k,v),'{}'::jsonb) end
 from jsonb_each(case when jsonb_typeof(doc)='object' then doc else '{}'::jsonb end) as t(k,v)
 where k=any(array['route_code','routeCode','official_name','officialName','highway_class','highwayClass','section_code','sectionCode',
 'section_name','sectionName','origin_name','originName','destination_name','destinationName','km_start_m','kmStartM',
 'km_end_m','kmEndM','is_active','isActive','province_name','provinceName','amphoe_name','amphoeName','tambon_name','tambonName',
 'depot_id','depotId','depot_code','depotCode','depot_name','depotName','geometry_revision','geometryRevision','km_direction_status','kmDirectionStatus',
 'survey_year','surveyYear','lane','side','surface_type','surfaceType','width_m','widthM','distance_km','distanceKm',
 'row_width_m','rowWidthM','row_width_left_m','rowWidthLeftM','row_width_right_m','rowWidthRightM','lanes_total','lanesTotal',
 'lanes_left','lanesLeft','lanes_right','lanesRight','road_type','roadType','road_form','roadForm','median_type','medianType',
 'median_width_m','medianWidthM','mission','eq','eq1','eq2'])
 and (jsonb_typeof(v) in ('number','boolean','null') or (jsonb_typeof(v)='string' and length(v#>>'{}')<=400));
$$;

create or replace function public.pn2_highway_history_document_v1(doc jsonb, uid uuid)
returns jsonb language sql stable set search_path=pg_catalog as $$
 with flat as (
  select case when jsonb_typeof(doc->'details')='object' then (doc-'details')||(doc->'details') else doc end doc
 ), depot as (
  select d.depot_name from public.doh_highway_maintenance_depots d,flat f
  where d.workspace_id=uid and d.id::text=coalesce(f.doc->>'depot_id',f.doc->>'depotId') limit 1
 ), lanes as (
  select string_agg(lane||': '||concat_ws(' / ',surface,shoulder),', ' order by lane) summary
  from (select left(b->>'lane',4) lane,left(coalesce(b->>'surface_type',b->>'surfaceType'),40) surface,
        left(coalesce(b->>'shoulder_type',b->>'shoulderType'),40) shoulder
        from flat f cross join lateral jsonb_array_elements(case when jsonb_typeof(coalesce(f.doc->'lane_details',f.doc->'laneDetails'))='array'
           then coalesce(f.doc->'lane_details',f.doc->'laneDetails') else '[]'::jsonb end) b
        where b->>'lane' ~ '^[LR][1-9][0-9]?$' order by b->>'lane' limit 12) t
 )
 select case when f.doc is null then null else
 (public.pn2_highway_history_fields_v1(f.doc)-'depot_id'-'depotId')||
 jsonb_strip_nulls(jsonb_build_object('depot_name',(select depot_name from depot),'lane_detail_summary',(select summary from lanes)))
 end from flat f
$$;

create or replace function public.pn2_highway_history_line_v1(geom jsonb, rev bigint, direction text)
returns jsonb language sql immutable set search_path=pg_catalog as $$
 select case when jsonb_typeof(geom->'coordinates')='array' then
 jsonb_strip_nulls(jsonb_build_object('side',direction,'geometry_revision',rev,'point_count',jsonb_array_length(geom->'coordinates'),
  'point_start',geom#>'{coordinates,0}','point_end',geom#>'{coordinates,-1}')) end
$$;

create index if not exists doh_highway_audit_ledger_record_v1_idx
 on public.doh_highway_audit_log (workspace_id,(coalesce(after_doc->>'id',before_doc->>'id')),changed_at desc,id desc)
 where action in ('pavement_create','pavement_update','import_pavement_create','import_pavement_update','pavement_deactivate','pavement_reactivate',
 'row_create','row_update','import_row_create','import_row_update','row_deactivate','row_reactivate');

create or replace function public.pn2_highway_record_history_v1(record_kind text, record_id text, page_offset integer default 0, snapshot_at timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog set statement_timeout='12s' as $$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001';
 cutoff timestamptz:=least(coalesce(snapshot_at,statement_timestamp()),statement_timestamp());
 entries jsonb; next_page boolean;
begin
 if record_kind is null or record_kind not in ('route','section','pavement','row') or nullif(btrim(record_id),'') is null
   or length(record_id)>200 or page_offset is null or page_offset not between 0 and 100000
 then raise exception 'ระบุรายการประวัติไม่ถูกต้อง' using errcode='22023';end if;
 with audit as (
  select 'a:'||l.id as k,l.changed_at,l.action,
   public.pn2_highway_history_document_v1(l.before_doc,uid) before_doc,
   public.pn2_highway_history_document_v1(l.after_doc,uid) after_doc
  from public.doh_highway_audit_log l where l.workspace_id=uid and l.changed_at<=cutoff and
   ((record_kind in ('route','section') and l.entity_kind=record_kind and l.entity_id=record_id and
      l.action in ('create','update','deactivate','reactivate','delete','update_depot')) or
    (record_kind in ('pavement','row') and l.entity_kind='section' and
     coalesce(l.after_doc->>'id',l.before_doc->>'id')=record_id and
     (l.after_doc->>'id' is null or l.after_doc->>'id'=record_id) and
     (l.before_doc->>'id' is null or l.before_doc->>'id'=record_id) and
     ((record_kind='pavement' and l.action in ('pavement_create','pavement_update','import_pavement_create','import_pavement_update','pavement_deactivate','pavement_reactivate')) or
      (record_kind='row' and l.action in ('row_create','row_update','import_row_create','import_row_update','row_deactivate','row_reactivate')))))
 ), direction_lines as (
  select 'd:'||v.section_id||':'||v.side||':'||v.revision k,v.saved_at changed_at,'direction_line_update' action,
   public.pn2_highway_history_line_v1(coalesce(prev.geometry,g.source_geometry),v.revision-1,v.side)
     ||jsonb_build_object('section_code',s.section_code) before_doc,
   public.pn2_highway_history_line_v1(v.geometry,v.revision,v.side)||jsonb_build_object('section_code',s.section_code) after_doc
  from public.doh_highway_direction_scope_v2 g join public.doh_highway_control_sections s on s.id=g.section_id and s.workspace_id=uid
  join public.doh_highway_direction_versions_v2 v on v.section_id=g.section_id and v.side=g.side
  left join public.doh_highway_direction_versions_v2 prev on prev.section_id=v.section_id and prev.side=v.side and prev.revision=v.revision-1
  where v.saved_at<=cutoff and g.workspace_id=uid and
    ((record_kind='route' and g.route_id=record_id) or (record_kind='section' and g.section_id=record_id))
 ), row_lines as (
  select 'r:'||v.revision k,v.placed_at changed_at,'direction_line_update' action,
   public.pn2_highway_history_line_v1(prev.geometry,prev.revision,null) before_doc,
   public.pn2_highway_history_line_v1(v.geometry,v.revision,null) after_doc
  from public.doh_highway_row_map_placements_v2 v
  left join public.doh_highway_row_map_placements_v2 prev on prev.workspace_id=uid and prev.row_id=v.row_id and prev.revision=v.revision-1
  where record_kind='row' and v.workspace_id=uid and v.row_id=record_id and v.placed_at<=cutoff
 ), pavement_lines as (
  select 'p:'||v.side||':'||v.revision k,v.saved_at changed_at,'direction_line_update' action,
   public.pn2_highway_history_line_v1(prev.geometry,prev.revision,v.side) before_doc,
   public.pn2_highway_history_line_v1(v.geometry,v.revision,v.side) after_doc
  from public.doh_pavement_direction_segment_versions_v1 v
  join public.doh_highway_pavement_segments p on p.id=v.pavement_id and p.workspace_id=uid
  left join public.doh_pavement_direction_segment_versions_v1 prev on prev.pavement_id=v.pavement_id and prev.side=v.side and prev.revision=v.revision-1
  where record_kind='pavement' and v.pavement_id=record_id and v.saved_at<=cutoff
 ), page as (
  select * from (select * from audit union all select * from direction_lines union all select * from row_lines union all select * from pavement_lines) as events
  order by changed_at desc,k desc offset page_offset limit 41
 ), numbered as (
  select *,row_number() over(order by changed_at desc,k desc) as n from page
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',k,'action',action,'changedAt',changed_at,'beforeDoc',before_doc,'afterDoc',after_doc) order by n)
  filter(where n<=40),'[]'::jsonb), count(*)>40 into entries,next_page from numbered;
 return jsonb_build_object('supportsHighwayRecordHistoryV1',true,'kind',record_kind,'id',record_id,'entries',entries,
  'snapshotAt',cutoff,'nextOffset',case when next_page then page_offset+40 end);
end $$;

revoke all on function public.pn2_highway_history_fields_v1(jsonb),public.pn2_highway_history_document_v1(jsonb,uuid),public.pn2_highway_history_line_v1(jsonb,bigint,text),
 public.pn2_highway_record_history_v1(text,text,integer,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.pn2_highway_record_history_v1(text,text,integer,timestamptz) to anon,authenticated;
notify pgrst,'reload schema';
commit;
