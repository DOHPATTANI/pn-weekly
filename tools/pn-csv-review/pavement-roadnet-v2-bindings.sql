-- Apply in the same transaction as pavement-roadnet-v2.sql. Keep the existing exact-source release pin.
CREATE OR REPLACE FUNCTION pn_csv_review_draft.owner_plan_matches_scope(p_kind text, p_section text, p_payload jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
 w constant uuid:='00000000-0000-0000-0000-000000000001';
 m jsonb; sid text;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN('pavement','row') OR p_section IS NULL OR length(p_section) NOT BETWEEN 1 AND 200
 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF jsonb_array_length(p_payload) NOT BETWEEN 1 AND 500
 OR NOT EXISTS(SELECT 1 FROM public.doh_highway_control_sections s
  JOIN public.doh_highway_routes r ON r.id=s.route_id AND r.workspace_id=s.workspace_id
  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code='DOH') THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload) x WHERE x?'manual') THEN
  RETURN NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload) x
   WHERE jsonb_typeof(x) IS DISTINCT FROM 'object' OR x#>>'{normalized,section_id}' IS DISTINCT FROM p_section);
 END IF;
 IF jsonb_array_length(p_payload)<>1 THEN RETURN false; END IF;
 m:=p_payload->0;
 IF m->>'form' IN ('roadnet-pavement-v1','roadnet-pavement-remove-v1') THEN
  IF p_kind<>'pavement' OR m->'manual' IS DISTINCT FROM 'true'::jsonb
   OR NOT(m?&ARRAY['manual','form','segment_id','expected','fields'])
   OR (SELECT count(*) FROM jsonb_object_keys(m))<>5
   OR jsonb_typeof(m->'fields') IS DISTINCT FROM 'object' OR octet_length((m->'fields')::text)>7900
  THEN RETURN false; END IF;
  IF m->>'form'='roadnet-pavement-remove-v1' AND (m->'fields'<>'{}'::jsonb OR m->'segment_id'='null'::jsonb) THEN RETURN false; END IF;
  IF m->'segment_id'='null'::jsonb THEN RETURN m->'expected' IS NOT DISTINCT FROM 'null'::jsonb; END IF;
  RETURN jsonb_typeof(m->'segment_id')='string' AND length(m->>'segment_id') BETWEEN 1 AND 200
   AND jsonb_typeof(m->'expected')='object' AND EXISTS(SELECT 1 FROM public.doh_highway_pavement_segments t
     WHERE t.workspace_id=w AND t.section_id=p_section AND t.id=m->>'segment_id' AND t.is_active);
 END IF;
 IF jsonb_typeof(m) IS DISTINCT FROM 'object' OR m->'manual' IS DISTINCT FROM 'true'::jsonb
 OR NOT(m?&ARRAY['manual','segment_id','updated_at','geometry_revision','expected','patch'])
 OR (SELECT count(*) FROM jsonb_object_keys(m))<>6
 OR jsonb_typeof(m->'segment_id') IS DISTINCT FROM 'string'
 OR jsonb_typeof(m->'updated_at') IS DISTINCT FROM 'string'
 OR length(m->>'updated_at') NOT BETWEEN 1 AND 64
 OR NOT pg_input_is_valid(m->>'updated_at','timestamptz')
 OR jsonb_typeof(m->'geometry_revision') IS DISTINCT FROM 'number'
 OR (m->>'geometry_revision') !~ '^[1-9][0-9]{0,9}$'
 OR jsonb_typeof(m->'expected') IS DISTINCT FROM 'object'
 OR jsonb_typeof(m->'patch') IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 IF m->'patch'='{}'::jsonb OR octet_length((m->'patch')::text)>8192
 OR EXISTS(SELECT 1 FROM jsonb_object_keys(m->'patch') k WHERE NOT (m->'expected'?k))
 OR EXISTS(SELECT 1 FROM jsonb_object_keys(m->'expected') k WHERE NOT (m->'patch'?k)) THEN RETURN false; END IF;
 sid:=m->>'segment_id';
 IF length(sid) NOT BETWEEN 1 AND 200 THEN RETURN false; END IF;
 IF p_kind='pavement' THEN RETURN EXISTS(SELECT 1 FROM public.doh_highway_pavement_segments t
  WHERE t.workspace_id=w AND t.section_id=p_section AND t.id=sid AND t.is_active);
 ELSE RETURN EXISTS(SELECT 1 FROM public.doh_highway_row_segments t
  WHERE t.workspace_id=w AND t.section_id=p_section AND t.id=sid AND t.is_active); END IF;
END $function$;

CREATE OR REPLACE FUNCTION pn_csv_review_draft.confirm(p_digest text, p_actor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v pn_csv_review_draft.review_plan%ROWTYPE; r jsonb;
BEGIN
 SELECT * INTO v FROM pn_csv_review_draft.review_plan a
  WHERE a.digest=p_digest AND a.actor=p_actor AND a.kind IN ('pavement','row') AND a.expires_at>clock_timestamp() AND a.used_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','review_not_available'); END IF;
 BEGIN
  IF v.kind='pavement' AND v.payload->0->>'form'='roadnet-pavement-remove-v1' THEN
   r:=pn_csv_review_draft.archive_pavement_form(v.section_id,v.payload);
  ELSIF v.kind='pavement' AND v.payload->0->>'form'='roadnet-pavement-v1' THEN
   r:=pn_csv_review_draft.apply_pavement_form(v.section_id,v.payload);
  ELSIF (v.payload->0->'manual')='true'::jsonb THEN r:=pn_csv_review_draft.apply_manual_phase2(v.kind,v.section_id,v.payload);
  ELSE r:=pn_csv_review_draft.apply_phase2(
   CASE WHEN v.kind='pavement' THEN 'pavement_xml' ELSE 'row_csv' END,v.section_id,v.file_name,v.file_hash,v.payload); END IF;
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM NOT IN ('csv_stale_or_overlap','csv_stale_route','csv_inactive_target') THEN RAISE; END IF;
  UPDATE pn_csv_review_draft.review_plan SET used_at=clock_timestamp() WHERE digest=v.digest;
  RETURN jsonb_build_object('status','stale');
 END;
 UPDATE pn_csv_review_draft.review_plan a SET used_at=clock_timestamp()
  WHERE a.digest=v.digest AND a.expires_at>clock_timestamp() AND a.used_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'review_expired'; END IF;
 RETURN jsonb_build_object('status','saved','committed',r->'committed');
END $function$;

CREATE OR REPLACE FUNCTION public.pn2_owner_csv_snapshot(p_digest text, p_part text, p_section text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE w constant uuid:='00000000-0000-0000-0000-000000000001'; out_doc jsonb;
BEGIN
 IF public.pn2_owner_csv_authorize(p_digest) IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
 CASE p_part
 WHEN 'routes' THEN SELECT jsonb_agg(to_jsonb(r)) INTO out_doc FROM public.doh_highway_routes r WHERE r.workspace_id=w;
 WHEN 'sections' THEN SELECT jsonb_agg(to_jsonb(s)) INTO out_doc FROM public.doh_highway_control_sections s WHERE s.workspace_id=w;
 WHEN 'chosen_section' THEN SELECT jsonb_agg(to_jsonb(s)||jsonb_build_object('route_code',r.route_code)) INTO out_doc
  FROM public.doh_highway_control_sections s JOIN public.doh_highway_routes r ON r.id=s.route_id AND r.workspace_id=s.workspace_id
  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code='DOH';
 WHEN 'row' THEN SELECT jsonb_agg(to_jsonb(t)) INTO out_doc FROM public.doh_highway_row_segments t WHERE t.workspace_id=w AND t.section_id=p_section;
 WHEN 'pavement' THEN SELECT jsonb_agg(to_jsonb(t)) INTO out_doc FROM public.doh_highway_pavement_segments t WHERE t.workspace_id=w AND t.section_id=p_section;

 WHEN 'manual_row' THEN SELECT jsonb_agg(to_jsonb(t)||jsonb_build_object('roadnet_source',coalesce(m.source,'{}'::jsonb))) INTO out_doc
 FROM public.doh_highway_row_segments t LEFT JOIN pn_csv_review_draft.row_source m ON m.segment_id=t.id
 WHERE t.workspace_id=w AND t.section_id=p_section AND t.is_active;
 WHEN 'manual_pavement' THEN SELECT jsonb_agg(to_jsonb(t)||jsonb_build_object('roadnet_source',coalesce(m.source,'{}'::jsonb))) INTO out_doc
 FROM public.doh_highway_pavement_segments t LEFT JOIN pn_csv_review_draft.pavement_source m ON m.segment_id=t.id
 WHERE t.workspace_id=w AND t.section_id=p_section AND t.is_active;
 WHEN 'form_pavement' THEN SELECT jsonb_agg(to_jsonb(t)||jsonb_build_object('roadnet_source',pn_csv_review_draft.pavement_form_source(to_jsonb(t)))) INTO out_doc
 FROM public.doh_highway_pavement_segments t
 WHERE t.workspace_id=w AND t.section_id=p_section AND t.is_active;
 ELSE RAISE EXCEPTION 'invalid_part'; END CASE;
 RETURN coalesce(out_doc,'[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.pn2_highway_list_segments(requested_section_id text DEFAULT NULL::text, requested_kind text DEFAULT 'pavement'::text, requested_survey_year integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
 WITH original AS (SELECT pn_roadnet_private.pn2_highway_list_segments(requested_section_id,requested_kind,requested_survey_year) doc)
 SELECT jsonb_build_object('kind',doc->'kind','section_id',doc->'section_id','segments',coalesce((
  SELECT jsonb_agg((seg-ARRAY['legal_reference','source_batch_id'])||coalesce(shaped.fields,'{}'::jsonb) ORDER BY ordinal)
  FROM jsonb_array_elements(doc->'segments') WITH ORDINALITY AS x(seg,ordinal)
  LEFT JOIN LATERAL (
   WITH source AS (SELECT pn_csv_review_draft.pavement_form_source(seg) v)
   SELECT coalesce((
    SELECT jsonb_object_agg(key,value) FROM source,LATERAL jsonb_each(v)
    WHERE key=ANY(ARRAY['lanes_total','lanes_left','lanes_right','median_type','median_width_m','eq','mission',
     'road_type','road_form','province_name','amphoe_name','tambon_name','distance_km','two_lane_distance_km'])
   ),'{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object('lane_details',(
    SELECT jsonb_agg(jsonb_build_object('lane',x->>'lane','surface_type',left(x->>'surface_type',60),
     'shoulder_type',left(x->>'shoulder_type',60)) ORDER BY ordinal)
    FROM source,LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(v->'lane_details')='array'
     THEN v->'lane_details' ELSE '[]'::jsonb END) WITH ORDINALITY AS a(x,ordinal)
    WHERE ordinal<=32 AND x->>'lane'~'^[LR]([1-9]|1[0-6])$'
   ))) fields
  ) shaped ON doc->>'kind'='pavement'
 ),'[]'::jsonb)) FROM original;
$function$;

DO $pin$
DECLARE def text; old_hash text:=md5($old$
  with original as (
    select pn_roadnet_private.pn2_highway_list_segments(
      requested_section_id, requested_kind, requested_survey_year) as doc
  )
  select jsonb_build_object('kind',doc->'kind','section_id',doc->'section_id',
    'segments',coalesce((
      select jsonb_agg((seg - array['legal_reference','source_batch_id'])
        || jsonb_strip_nulls(jsonb_build_object('tambon_name',names.tambon_name,'amphoe_name',names.amphoe_name)) order by ordinal)
      from jsonb_array_elements(doc->'segments') with ordinality as x(seg,ordinal)
      left join lateral (
        select min(v.tambon_name) as tambon_name, min(v.amphoe_name) as amphoe_name
        from (
          select distinct
            nullif(nullif(left(btrim(i.normalized->>'tambon_name'),100),''),'-') as tambon_name,
            nullif(nullif(left(btrim(i.normalized->>'amphoe_name'),100),''),'-') as amphoe_name
          from public.doh_highway_import_rows i
          join public.doh_highway_import_batches b
            on b.workspace_id=i.workspace_id and b.id=i.batch_id
           and b.status='committed' and b.kind='pavement_xml'
          where doc->>'kind'='pavement'
            and i.workspace_id=nullif(seg->>'workspace_id','')::uuid
            and i.batch_id=seg->>'source_batch_id'
            and i.target_id=seg->>'id'
            and i.normalized->>'section_id'=seg->>'section_id'
            and i.normalized->>'km_start_m'=seg->>'km_start_m'
            and i.normalized->>'km_end_m'=seg->>'km_end_m'
            and i.normalized->>'survey_year'=seg->>'survey_year'
            and i.normalized->>'side'=seg->>'side'
            and i.normalized->>'lane'=seg->>'lane'
        ) v
        having count(*)=1
      ) names on true
    ),'[]'::jsonb)) from original;
$old$); new_hash text:=md5($new$
 WITH original AS (SELECT pn_roadnet_private.pn2_highway_list_segments(requested_section_id,requested_kind,requested_survey_year) doc)
 SELECT jsonb_build_object('kind',doc->'kind','section_id',doc->'section_id','segments',coalesce((
  SELECT jsonb_agg((seg-ARRAY['legal_reference','source_batch_id'])||coalesce(shaped.fields,'{}'::jsonb) ORDER BY ordinal)
  FROM jsonb_array_elements(doc->'segments') WITH ORDINALITY AS x(seg,ordinal)
  LEFT JOIN LATERAL (
   WITH source AS (SELECT pn_csv_review_draft.pavement_form_source(seg) v)
   SELECT coalesce((
    SELECT jsonb_object_agg(key,value) FROM source,LATERAL jsonb_each(v)
    WHERE key=ANY(ARRAY['lanes_total','lanes_left','lanes_right','median_type','median_width_m','eq','mission',
     'road_type','road_form','province_name','amphoe_name','tambon_name','distance_km','two_lane_distance_km'])
   ),'{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object('lane_details',(
    SELECT jsonb_agg(jsonb_build_object('lane',x->>'lane','surface_type',left(x->>'surface_type',60),
     'shoulder_type',left(x->>'shoulder_type',60)) ORDER BY ordinal)
    FROM source,LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(v->'lane_details')='array'
     THEN v->'lane_details' ELSE '[]'::jsonb END) WITH ORDINALITY AS a(x,ordinal)
    WHERE ordinal<=32 AND x->>'lane'~'^[LR]([1-9]|1[0-6])$'
   ))) fields
  ) shaped ON doc->>'kind'='pavement'
 ),'[]'::jsonb)) FROM original;
$new$);
BEGIN
 def:=pg_get_functiondef('public.pn2_roadnet_readonly_release_compatibility()'::regprocedure);
 IF position(old_hash in def)=0 OR md5((SELECT prosrc FROM pg_proc WHERE oid='public.pn2_highway_list_segments(text,text,integer)'::regprocedure))<>new_hash
 THEN RAISE EXCEPTION 'unreviewed Roadnet public reader or release fingerprint'; END IF;
 EXECUTE replace(def,old_hash,new_hash);
 IF public.pn2_roadnet_readonly_release_compatibility()->>'read_only_ready' IS DISTINCT FROM 'true'
 THEN RAISE EXCEPTION 'Roadnet safety release contract failed'; END IF;
END
$pin$;
