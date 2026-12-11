-- Apply after pavement-roadnet-v2-bindings.sql in a staged, separately reviewed release.
-- No endpoint, role or permission changes. Never hard-delete the target or its history.
CREATE OR REPLACE FUNCTION pn_csv_review_draft.archive_row_form(p_section text,p_plan jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET lock_timeout='2s' AS $$
DECLARE
 w constant uuid:='00000000-0000-0000-0000-000000000001';
 p jsonb; current_row public.doh_highway_row_segments%ROWTYPE;
BEGIN
 IF jsonb_typeof(p_plan) IS DISTINCT FROM 'array' OR jsonb_array_length(p_plan)<>1 THEN RAISE EXCEPTION 'csv_invalid_row_archive'; END IF;
 p:=p_plan->0;
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>5
  OR NOT(p ?& ARRAY['manual','form','segment_id','expected','fields'])
  OR p->'manual' IS DISTINCT FROM 'true'::jsonb OR p->>'form' IS DISTINCT FROM 'roadnet-row-remove-v1'
  OR p->'fields' IS DISTINCT FROM '{}'::jsonb OR jsonb_typeof(p->'segment_id') IS DISTINCT FROM 'string'
  OR length(p->>'segment_id') NOT BETWEEN 1 AND 200 OR jsonb_typeof(p->'expected') IS DISTINCT FROM 'object'
 THEN RAISE EXCEPTION 'csv_invalid_row_archive'; END IF;
 IF NOT(p->'expected'?&ARRAY['updated_at','geometry_revision']) OR (SELECT count(*) FROM jsonb_object_keys(p->'expected'))<>2
 THEN RAISE EXCEPTION 'csv_invalid_row_archive'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(w::text||':highway_p2',0));
 PERFORM 1 FROM public.doh_highway_control_sections s JOIN public.doh_highway_routes r ON r.id=s.route_id AND r.workspace_id=s.workspace_id
 WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code='DOH' FOR SHARE OF s,r;
 IF NOT FOUND THEN RAISE EXCEPTION 'csv_inactive_target'; END IF;
 SELECT * INTO current_row FROM public.doh_highway_row_segments
 WHERE workspace_id=w AND section_id=p_section AND id=p->>'segment_id' AND is_active FOR UPDATE;
 IF NOT FOUND OR to_jsonb(current_row.updated_at) IS DISTINCT FROM p#>'{expected,updated_at}'
   OR to_jsonb(current_row.geometry_revision) IS DISTINCT FROM p#>'{expected,geometry_revision}'
 THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
 UPDATE public.doh_highway_row_segments SET is_active=false, updated_at=clock_timestamp()
  WHERE workspace_id=w AND section_id=p_section AND id=current_row.id AND is_active;
 IF NOT FOUND THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
 INSERT INTO public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
 VALUES(w,'section',p_section,'owner_archive_row_form',
 jsonb_build_object('segment_id',current_row.id,'active',true,'km_start_m',current_row.km_start_m,'km_end_m',current_row.km_end_m,'side',current_row.side),
 jsonb_build_object('segment_id',current_row.id,'active',false));
 RETURN jsonb_build_object('committed',1);
END $$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.archive_row_form(text,jsonb) FROM PUBLIC, anon, authenticated, service_role;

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
 IF m->>'form'='roadnet-row-remove-v1' THEN
  IF p_kind<>'row' OR m->'manual' IS DISTINCT FROM 'true'::jsonb
   OR NOT(m?&ARRAY['manual','form','segment_id','expected','fields'])
   OR (SELECT count(*) FROM jsonb_object_keys(m))<>5
   OR m->'fields' IS DISTINCT FROM '{}'::jsonb OR jsonb_typeof(m->'expected') IS DISTINCT FROM 'object'
   OR jsonb_typeof(m->'segment_id') IS DISTINCT FROM 'string'
   OR length(m->>'segment_id') NOT BETWEEN 1 AND 200
  THEN RETURN false; END IF;
  RETURN m->'expected'?&ARRAY['updated_at','geometry_revision']
   AND (SELECT count(*) FROM jsonb_object_keys(m->'expected'))=2
   AND EXISTS(SELECT 1 FROM public.doh_highway_row_segments t
    WHERE t.workspace_id=w AND t.section_id=p_section AND t.id=m->>'segment_id' AND t.is_active);
 END IF;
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
  IF v.kind='row' AND v.payload->0->>'form'='roadnet-row-remove-v1' THEN
   r:=pn_csv_review_draft.archive_row_form(v.section_id,v.payload);
  ELSIF v.kind='pavement' AND v.payload->0->>'form'='roadnet-pavement-remove-v1' THEN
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

