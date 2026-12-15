-- Add a versioned read-only projection for distance calculations. No existing API or table changes.
begin;
create or replace function public.pn2_highway_pavement_distance_v1()
returns jsonb language sql stable security definer set search_path='' set statement_timeout='8s' as $projection$
 select jsonb_build_object('kind','pavement-distance-v1','segments',coalesce(jsonb_agg(
   jsonb_build_object('id',p.id,'section_id',p.section_id,'km_start_m',p.km_start_m,
     'km_end_m',p.km_end_m,'side',p.side,'lane',p.lane,'survey_year',p.survey_year,'is_active',p.is_active)
   || coalesce((select jsonb_object_agg(key,value)
     from jsonb_each(p.details) where key in ('road_type','roadType','road_form','roadForm',
      'lanes_left','lanesLeft','lanes_right','lanesRight','lanes_total','lanesTotal',
      'source_system','sourceSystem','isReadOnlySample')), '{}')
   order by r.route_code,cs.section_code,p.km_start_m,p.survey_year,p.side,p.lane,p.id),'[]'))
 from public.doh_highway_pavement_segments p
 join public.doh_highway_control_sections cs on cs.workspace_id=p.workspace_id and cs.id=p.section_id
 join public.doh_highway_routes r on r.workspace_id=cs.workspace_id and r.id=cs.route_id
 where p.workspace_id='00000000-0000-0000-0000-000000000001' and p.is_active;
$projection$;
revoke all on function public.pn2_highway_pavement_distance_v1() from public;
grant execute on function public.pn2_highway_pavement_distance_v1() to anon,authenticated;

notify pgrst, 'reload schema';
commit;
