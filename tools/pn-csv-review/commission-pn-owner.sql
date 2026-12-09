BEGIN;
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
-- Disposable review fixture, not a migration. No privileges are granted.
CREATE SCHEMA IF NOT EXISTS pn_csv_review_draft;
REVOKE ALL ON SCHEMA pn_csv_review_draft FROM PUBLIC;
CREATE FUNCTION pn_csv_review_draft.apply_registry(p_plan jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET lock_timeout='2s' AS $$
DECLARE
 w constant uuid:='00000000-0000-0000-0000-000000000001';
 fields constant text[]:=ARRAY['section_name','district_code','subdistrict_code','valid_from'];
 v jsonb; vals jsonb; exp jsonb; route_code text; route_key text; section_code text; start_m int; end_m int;
 rid text; old jsonb; hits int; applied int:=0; routes_created jsonb:='{}'; reply jsonb;
BEGIN
 IF jsonb_typeof(p_plan) IS DISTINCT FROM 'array' OR jsonb_array_length(p_plan) NOT BETWEEN 1 AND 500
   THEN RAISE EXCEPTION 'csv_invalid_plan'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(w::text||':highway',0));
 LOCK TABLE public.doh_highway_routes, public.doh_highway_control_sections IN SHARE ROW EXCLUSIVE MODE;
 FOR v IN SELECT value FROM jsonb_array_elements(p_plan) LOOP
  route_code:=v->>'routeCode'; route_key:=ltrim(route_code,'0'); section_code:=v->>'sectionCode';
  start_m:=(v->>'start')::int; end_m:=(v->>'end')::int;
  IF v->>'owner' IS DISTINCT FROM 'DOH' OR route_code IS NULL OR route_code !~ '^[0-9]{1,12}$'
    OR section_code IS NULL OR section_code !~ '^[0-9]{1,12}$' OR start_m IS NULL OR end_m IS NULL OR end_m<=start_m
    OR v->>'status' IS NULL OR v->>'status' NOT IN ('added','changed')
    THEN RAISE EXCEPTION 'csv_invalid_section'; END IF;
  vals:=(v->'values')-ARRAY['section_code','km_start_m','km_end_m'];
  exp:=v->'expected';
  IF jsonb_typeof(vals) IS DISTINCT FROM 'object' OR vals='{}'
    OR EXISTS(SELECT 1 FROM jsonb_object_keys(vals) k WHERE NOT(k=ANY(fields)))
    OR EXISTS(SELECT 1 FROM jsonb_each(vals) j WHERE jsonb_typeof(j.value) IS DISTINCT FROM 'string' OR btrim(j.value#>>'{}')='')
    THEN RAISE EXCEPTION 'csv_invalid_changes'; END IF;
  SELECT count(*),min(r.id) INTO hits,rid FROM public.doh_highway_routes r
   WHERE r.workspace_id=w AND r.network_owner_code='DOH' AND ltrim(r.route_code,'0')=route_key;
  IF v->>'routeId' IS NULL THEN
   IF hits=0 AND v->>'status'='added' THEN
    reply:=public.pn2_highway_upsert_route(jsonb_build_object('network_owner_code','DOH','route_code',route_code,
     'official_name','ทางหลวงแผ่นดินหมายเลข '||route_code,'source_system','doh_roadnet'));
    rid:=reply#>>'{route,id}';
    IF rid IS NULL THEN RAISE EXCEPTION 'csv_route_write_failed'; END IF;
    routes_created:=routes_created||jsonb_build_object(route_key,rid);
   ELSIF hits<>1 OR rid IS DISTINCT FROM routes_created->>route_key THEN RAISE EXCEPTION 'csv_stale_route'; END IF;
  ELSIF hits<>1 OR rid IS DISTINCT FROM v->>'routeId' OR NOT EXISTS(
   SELECT 1 FROM public.doh_highway_routes r WHERE r.workspace_id=w AND r.id=rid AND r.is_active
  ) THEN RAISE EXCEPTION 'csv_stale_route';
  END IF;
  SELECT count(*),(array_agg(to_jsonb(s)))[1] INTO hits,old FROM public.doh_highway_control_sections s
   WHERE s.workspace_id=w AND s.route_id=rid AND s.km_start_m<end_m AND start_m<s.km_end_m;
  IF v->>'status'='added' THEN
   IF hits<>0 OR NOT(vals?'section_name') THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
   vals:=vals||jsonb_build_object('route_id',rid,'section_code',section_code,'km_start_m',start_m,'km_end_m',end_m,'source_system','doh_roadnet');
  ELSE
   IF hits<>1 OR old->>'id' IS DISTINCT FROM v->>'sectionId' OR old->>'is_active' IS DISTINCT FROM 'true'
    OR ltrim(old->>'section_code','0') IS DISTINCT FROM ltrim(section_code,'0')
    OR (old->>'km_start_m')::int IS DISTINCT FROM start_m OR (old->>'km_end_m')::int IS DISTINCT FROM end_m
    OR jsonb_typeof(exp) IS DISTINCT FROM 'object'
    OR EXISTS(SELECT 1 FROM jsonb_object_keys(vals) k WHERE (old->k) IS DISTINCT FROM (exp->k))
    THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
   IF NOT EXISTS(SELECT 1 FROM jsonb_object_keys(vals) k WHERE (old->k) IS DISTINCT FROM (vals->k)) THEN CONTINUE; END IF;
   -- Scalar RPC rewrites its fields; the locked authoritative row preserves unspecified values.
   vals:=(old-'reference_geom')||vals;
  END IF;
  reply:=public.pn2_highway_upsert_control_section(vals);
  IF reply#>>'{section,id}' IS NULL THEN RAISE EXCEPTION 'csv_section_write_failed'; END IF;
  applied:=applied+1;
 END LOOP;
 RETURN jsonb_build_object('committed',applied);
END $$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.apply_registry(jsonb) FROM PUBLIC;
-- Disposable proof. Do not install via normal workspace sync. No new grants.
CREATE SCHEMA IF NOT EXISTS pn_csv_review_draft;
REVOKE ALL ON SCHEMA pn_csv_review_draft FROM PUBLIC;
CREATE TABLE pn_csv_review_draft.review_plan (
 digest text PRIMARY KEY CHECK(digest ~ '^[0-9a-f]{64}$'),
 actor text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('registry','pavement','row')),
 section_id text,
 file_name text NOT NULL, file_hash text NOT NULL CHECK(file_hash ~ '^[0-9a-f]{64}$'),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='array'),
 expires_at timestamptz NOT NULL,
 used_at timestamptz
);
REVOKE ALL ON TABLE pn_csv_review_draft.review_plan FROM PUBLIC;
CREATE FUNCTION pn_csv_review_draft.confirm(p_digest text,p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v pn_csv_review_draft.review_plan%ROWTYPE; r jsonb;
BEGIN
 SELECT * INTO v FROM pn_csv_review_draft.review_plan a
  WHERE a.digest=p_digest AND a.actor=p_actor AND a.expires_at>clock_timestamp() AND a.used_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','review_not_available'); END IF;
 BEGIN
  IF v.kind='registry' THEN r:=pn_csv_review_draft.apply_registry(v.payload);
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
END $$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.confirm(text,text) FROM PUBLIC;
-- Service facade. Install together with phase2-confirm, registry-confirm and plan-store,
-- through the exact separately approved deployment, never normal schema sync.
CREATE TABLE pn_csv_review_draft.invite (
 digest text PRIMARY KEY CHECK(digest ~ '^[0-9a-f]{64}$'),
 id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 expires_at timestamptz NOT NULL,
 revoked boolean NOT NULL DEFAULT false
);
REVOKE ALL ON TABLE pn_csv_review_draft.invite FROM PUBLIC;

CREATE FUNCTION public.pn2_owner_csv_authorize(p_digest text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',i.id,'expiresMs',floor(extract(epoch FROM i.expires_at)*1000),
  'projectRef','iiuearxdsbilcpsfzhyp','permission','roadnet:import')
 FROM pn_csv_review_draft.invite i WHERE i.digest=p_digest AND NOT i.revoked AND i.expires_at>now()
$$;

CREATE FUNCTION public.pn2_owner_csv_snapshot(p_digest text,p_part text,p_section text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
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
 ELSE RAISE EXCEPTION 'invalid_part'; END CASE;
 RETURN coalesce(out_doc,'[]'::jsonb);
END $$;

CREATE FUNCTION public.pn2_owner_csv_issue_review(p_digest text,p_review_digest text,p_kind text,p_section text,
 p_file_name text,p_file_hash text,p_payload jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a pn_csv_review_draft.invite%ROWTYPE;
BEGIN
 SELECT * INTO a FROM pn_csv_review_draft.invite i WHERE i.digest=p_digest AND NOT i.revoked AND i.expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'invalid_plan'; END IF;
 INSERT INTO pn_csv_review_draft.review_plan(digest,actor,kind,section_id,file_name,file_hash,payload,expires_at)
 VALUES(p_review_digest,a.id::text,p_kind,p_section,p_file_name,p_file_hash,p_payload,least(a.expires_at,clock_timestamp()+interval '10 minutes'));
END $$;

CREATE FUNCTION public.pn2_owner_csv_apply_review(p_digest text,p_review_digest text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a pn_csv_review_draft.invite%ROWTYPE;
BEGIN
 SELECT * INTO a FROM pn_csv_review_draft.invite i WHERE i.digest=p_digest AND NOT i.revoked AND i.expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','review_not_available'); END IF;
 RETURN pn_csv_review_draft.confirm(p_review_digest,a.id::text);
END $$;
REVOKE ALL ON FUNCTION public.pn2_owner_csv_authorize(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pn2_owner_csv_snapshot(text,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pn2_owner_csv_issue_review(text,text,text,text,text,text,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pn2_owner_csv_apply_review(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pn2_owner_csv_authorize(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.pn2_owner_csv_snapshot(text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.pn2_owner_csv_issue_review(text,text,text,text,text,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.pn2_owner_csv_apply_review(text,text) TO service_role;

COMMIT;