-- Disposable review fixture, not a migration. No privileges are granted.
CREATE SCHEMA pn_csv_review_draft;
REVOKE ALL ON SCHEMA pn_csv_review_draft FROM PUBLIC;
CREATE FUNCTION pn_csv_review_draft.apply_phase2(
 p_kind text,p_section text,p_filename text,p_hash text,p_plan jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path='' SET lock_timeout='2s' AS $$
DECLARE
 w constant uuid:='00000000-0000-0000-0000-000000000001';
 n int; v jsonb; incoming jsonb; exp jsonb; fields text[]; old jsonb; other int;
 batch jsonb; result jsonb; rows_for_stage jsonb:='[]';
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('pavement_xml','row_csv') OR jsonb_typeof(p_plan) IS DISTINCT FROM 'array'
   OR p_filename IS NULL OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'csv_invalid_plan'; END IF;
 n:=jsonb_array_length(p_plan);
 IF n NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'csv_invalid_count'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(w::text||':highway_p2',0));
 IF p_kind='pavement_xml' THEN
  LOCK TABLE public.doh_highway_pavement_segments IN SHARE ROW EXCLUSIVE MODE;
  fields:=ARRAY['surface_type','width_m','geometry'];
 ELSE
  LOCK TABLE public.doh_highway_row_segments IN SHARE ROW EXCLUSIVE MODE;
  fields:=ARRAY['row_width_left_m','row_width_right_m','legal_reference','geometry'];
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.doh_highway_control_sections s JOIN public.doh_highway_routes r ON r.id=s.route_id AND r.workspace_id=s.workspace_id
   WHERE s.id=p_section AND s.workspace_id=w AND s.is_active AND r.is_active FOR SHARE OF s,r) THEN
  RAISE EXCEPTION 'csv_inactive_target';
 END IF;
 FOR v IN SELECT value FROM jsonb_array_elements(p_plan) LOOP
  incoming:=v->'normalized';exp:=v->'expected';
  IF jsonb_typeof(incoming) IS DISTINCT FROM 'object' OR incoming->>'section_id' IS DISTINCT FROM p_section
     OR incoming->>'km_start_m' IS NULL OR incoming->>'km_end_m' IS NULL
     OR NOT (incoming ?& fields)
     OR jsonb_typeof(exp) NOT IN ('null','object') OR exp IS NULL THEN RAISE EXCEPTION 'csv_invalid_row'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(rows_for_stage) e
    WHERE (e#>>'{normalized,km_start_m}')::int<(incoming->>'km_end_m')::int
      AND (incoming->>'km_start_m')::int<(e#>>'{normalized,km_end_m}')::int
      AND (e#>>'{normalized,side}'=incoming->>'side' OR 'both' IN (e#>>'{normalized,side}',incoming->>'side'))
      AND (p_kind='row_csv' OR (
        e#>>'{normalized,survey_year}'=incoming->>'survey_year' AND
        (e#>>'{normalized,lane}'=incoming->>'lane' OR 'all' IN (e#>>'{normalized,lane}',incoming->>'lane'))))
    ) THEN RAISE EXCEPTION 'csv_overlap_inside_file'; END IF;
  IF p_kind='pavement_xml' THEN
   SELECT count(*), (array_agg(to_jsonb(t)))[1] INTO other,old
   FROM public.doh_highway_pavement_segments t WHERE t.workspace_id=w AND t.is_active AND t.section_id=p_section
    AND t.survey_year=(incoming->>'survey_year')::int AND (t.side=incoming->>'side' OR 'both' IN (t.side,incoming->>'side'))
    AND (t.lane=incoming->>'lane' OR 'all' IN(t.lane,incoming->>'lane'))
    AND t.km_start_m<(incoming->>'km_end_m')::int AND (incoming->>'km_start_m')::int<t.km_end_m;
  ELSE
   SELECT count(*), (array_agg(to_jsonb(t)))[1] INTO other,old
   FROM public.doh_highway_row_segments t WHERE t.workspace_id=w AND t.is_active AND t.section_id=p_section
    AND (t.side=incoming->>'side' OR 'both' IN (t.side,incoming->>'side'))
    AND t.km_start_m<(incoming->>'km_end_m')::int AND (incoming->>'km_start_m')::int<t.km_end_m;
  END IF;
  IF exp='null' THEN
   IF other<>0 THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
  ELSE
   IF other<>1 OR old->>'id' IS DISTINCT FROM exp->>'id'
    OR (old->>'updated_at')::timestamptz IS DISTINCT FROM (exp->>'updated_at')::timestamptz
    OR old->'geometry_revision' IS DISTINCT FROM exp->'geometry_revision'
    OR old->'km_start_m' IS DISTINCT FROM incoming->'km_start_m'
    OR old->'km_end_m' IS DISTINCT FROM incoming->'km_end_m'
    OR old->>'side' IS DISTINCT FROM incoming->>'side'
    OR (p_kind='pavement_xml' AND old->>'lane' IS DISTINCT FROM incoming->>'lane')
    OR EXISTS(SELECT 1 FROM unnest(fields) f WHERE old->f IS DISTINCT FROM (exp->'fields')->f)
    THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
   IF NOT EXISTS(SELECT 1 FROM unnest(fields) f WHERE old->f IS DISTINCT FROM incoming->f)
    THEN CONTINUE; END IF;
  END IF;
  rows_for_stage:=rows_for_stage||jsonb_build_array(jsonb_build_object('row_no',jsonb_array_length(rows_for_stage)+1,'normalized',incoming));
 END LOOP;
 n:=jsonb_array_length(rows_for_stage);
 IF n=0 THEN RETURN jsonb_build_object('committed',0); END IF;
 batch:=public.pn2_highway_stage_import(jsonb_build_object('kind',p_kind,'file_name',p_filename,'file_sha256',p_hash,'rows',rows_for_stage))->'batch';
 IF batch->>'status' IS DISTINCT FROM 'staged' OR batch->>'id' IS NULL OR
   (batch->>'row_count')::int IS DISTINCT FROM n OR (batch->>'error_count')::int IS DISTINCT FROM 0
   OR (batch->>'warning_count')::int IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'csv_stage_rejected'; END IF;
 result:=public.pn2_highway_commit_import(batch->>'id');
 IF result#>>'{batch,status}' IS DISTINCT FROM 'committed' OR
   (result->>'committed')::int IS DISTINCT FROM n OR (result->>'skipped')::int IS DISTINCT FROM 0 THEN
  RAISE EXCEPTION 'csv_commit_rejected';
 END IF;
 RETURN jsonb_build_object('committed',n);
END $$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.apply_phase2(text,text,text,text,jsonb) FROM PUBLIC;
