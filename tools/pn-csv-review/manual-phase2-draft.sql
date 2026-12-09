-- Additive draft; private supplement is keyed to the canonical interval, never exposed by default.
CREATE TABLE pn_csv_review_draft.pavement_source(segment_id text PRIMARY KEY REFERENCES public.doh_highway_pavement_segments(id) ON DELETE CASCADE,
 source jsonb NOT NULL CHECK(jsonb_typeof(source)='object' AND octet_length(source::text)<=8192));
CREATE TABLE pn_csv_review_draft.row_source(segment_id text PRIMARY KEY REFERENCES public.doh_highway_row_segments(id) ON DELETE CASCADE,
 source jsonb NOT NULL CHECK(jsonb_typeof(source)='object' AND octet_length(source::text)<=8192));
REVOKE ALL ON pn_csv_review_draft.pavement_source,pn_csv_review_draft.row_source FROM PUBLIC,anon,authenticated;
CREATE FUNCTION pn_csv_review_draft.apply_manual_phase2(p_kind text,p_section text,p_plan jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET lock_timeout='2s' AS $$
DECLARE
 w constant uuid:='00000000-0000-0000-0000-000000000001';
 specs constant jsonb:='{"pavement":{"surface_type":["required",200,true],"width_m":["positive",2,true],"lanes_left":["int",0],"lanes_right":["int",0],"median_type":["text",300],"median_width_m":["num",3],"road_type":["text",300],"road_form":["text",300],"mission":["text",300],"eq":["text",300],"tambon_name":["text",300],"amphoe_name":["text",300],"province_name":["text",300],"source_status":["text",300],"note":["text",1000]},"row":{"row_width_left_m":["num",2,true],"row_width_right_m":["num",2,true],"legal_reference":["text",500,true],"source_status":["text",300],"note":["text",1000]}}';
 step jsonb; edits jsonb; expected jsonb; cur jsonb; extra jsonb; spec jsonb; v jsonb; old_value jsonb;
 k text; t text; sid text; val numeric; n int; touched int; is_core boolean;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN('pavement','row') OR jsonb_typeof(p_plan) IS DISTINCT FROM 'array'
 OR jsonb_array_length(p_plan)<>1 THEN RAISE EXCEPTION 'csv_invalid_manual_plan'; END IF;
 step:=p_plan->0;sid:=step->>'segment_id';edits:=step->'patch';expected:=step->'expected';
 IF step->'manual' IS DISTINCT FROM 'true'::jsonb OR sid IS NULL OR length(sid)>200
 OR jsonb_typeof(edits) IS DISTINCT FROM 'object' OR jsonb_typeof(expected) IS DISTINCT FROM 'object'
 OR edits='{}'::jsonb OR octet_length(edits::text)>8192
 OR (SELECT count(*) FROM jsonb_object_keys(edits))<>(SELECT count(*) FROM jsonb_object_keys(expected))
 THEN RAISE EXCEPTION 'csv_invalid_manual_plan'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(w::text||':highway_p2',0));
 IF NOT EXISTS(SELECT 1 FROM public.doh_highway_control_sections s
 JOIN public.doh_highway_routes r ON r.id=s.route_id AND r.workspace_id=s.workspace_id
 WHERE s.id=p_section AND s.workspace_id=w AND s.is_active AND r.is_active AND r.network_owner_code='DOH'
 FOR SHARE OF s,r) THEN RAISE EXCEPTION 'csv_inactive_target'; END IF;
 IF p_kind='pavement' THEN
  SELECT to_jsonb(q) INTO cur FROM public.doh_highway_pavement_segments q
  WHERE q.workspace_id=w AND q.section_id=p_section AND q.id=sid AND q.is_active FOR UPDATE;
 ELSE
  SELECT to_jsonb(q) INTO cur FROM public.doh_highway_row_segments q
  WHERE q.workspace_id=w AND q.section_id=p_section AND q.id=sid AND q.is_active FOR UPDATE;
 END IF;
 IF cur IS NULL OR (cur->>'updated_at')::timestamptz IS DISTINCT FROM (step->>'updated_at')::timestamptz OR cur->'geometry_revision' IS DISTINCT FROM step->'geometry_revision'
 THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
 IF p_kind='pavement' THEN SELECT source INTO extra FROM pn_csv_review_draft.pavement_source WHERE segment_id=sid FOR UPDATE;
 ELSE SELECT source INTO extra FROM pn_csv_review_draft.row_source WHERE segment_id=sid FOR UPDATE; END IF;
 extra:=coalesce(extra,'{}'::jsonb);
 FOR k,v IN SELECT key,value FROM jsonb_each(edits) LOOP
  spec:=(specs->p_kind)->k;
  IF spec IS NULL OR NOT(expected?k) THEN RAISE EXCEPTION 'csv_invalid_manual_field'; END IF;
  t:=spec->>0;n:=(spec->>1)::int;is_core:=coalesce((spec->>2)::boolean,false);
  old_value:=CASE WHEN is_core THEN cur->k ELSE extra->k END;
  IF coalesce(old_value,'null') IS DISTINCT FROM expected->k THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
  IF v='null'::jsonb THEN
   IF t='required' THEN RAISE EXCEPTION 'csv_invalid_manual_field'; END IF;
  ELSIF t IN('text','required') THEN
   IF jsonb_typeof(v)<>'string' OR length(btrim(v#>>'{}')) NOT BETWEEN 1 AND n
   THEN RAISE EXCEPTION 'csv_invalid_manual_field'; END IF;
  ELSE
   IF jsonb_typeof(v)<>'number' THEN RAISE EXCEPTION 'csv_invalid_manual_field'; END IF;
   val:=(v#>>'{}')::numeric;
   IF val<0 OR val>=1000000 OR val<>trunc(val,n) OR (t='int' AND val>99) OR (t='positive' AND val<=0)
   THEN RAISE EXCEPTION 'csv_invalid_manual_field'; END IF;
  END IF;
  IF NOT is_core THEN
   IF v='null'::jsonb THEN extra:=extra-k; ELSE extra:=jsonb_set(extra,ARRAY[k],v,true); END IF;
  END IF;
 END LOOP;
 IF p_kind='pavement' THEN
  UPDATE public.doh_highway_pavement_segments q SET
  width_m=CASE WHEN edits?'width_m' THEN (edits->>'width_m')::numeric ELSE q.width_m END,
  surface_type=CASE WHEN edits?'surface_type' THEN edits->>'surface_type' ELSE q.surface_type END,updated_at=clock_timestamp()
  WHERE q.workspace_id=w AND q.section_id=p_section AND q.id=sid AND q.is_active;
 ELSE
  IF (CASE WHEN edits?'row_width_left_m' THEN edits->>'row_width_left_m' ELSE cur->>'row_width_left_m' END) IS NULL
  AND (CASE WHEN edits?'row_width_right_m' THEN edits->>'row_width_right_m' ELSE cur->>'row_width_right_m' END) IS NULL
  THEN RAISE EXCEPTION 'csv_invalid_manual_field'; END IF;
  UPDATE public.doh_highway_row_segments q SET
  row_width_left_m=CASE WHEN edits?'row_width_left_m' THEN (edits->>'row_width_left_m')::numeric ELSE q.row_width_left_m END,
  row_width_right_m=CASE WHEN edits?'row_width_right_m' THEN (edits->>'row_width_right_m')::numeric ELSE q.row_width_right_m END,
  legal_reference=CASE WHEN edits?'legal_reference' THEN edits->>'legal_reference' ELSE q.legal_reference END,updated_at=clock_timestamp()
  WHERE q.workspace_id=w AND q.section_id=p_section AND q.id=sid AND q.is_active;
 END IF;
 GET DIAGNOSTICS touched=ROW_COUNT;
 IF touched<>1 THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
 IF p_kind='pavement' THEN INSERT INTO pn_csv_review_draft.pavement_source(segment_id,source) VALUES(sid,extra)
 ON CONFLICT(segment_id) DO UPDATE SET source=excluded.source;
 ELSE INSERT INTO pn_csv_review_draft.row_source(segment_id,source) VALUES(sid,extra)
 ON CONFLICT(segment_id) DO UPDATE SET source=excluded.source; END IF;
 INSERT INTO public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
 VALUES(w,'section',p_section,'owner_manual_phase2',jsonb_build_object('segment_id',sid,'fields',expected),
 jsonb_build_object('segment_id',sid,'fields',edits));
 RETURN jsonb_build_object('committed',1);
END $$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.apply_manual_phase2(text,text,jsonb) FROM PUBLIC;

CREATE OR REPLACE FUNCTION pn_csv_review_draft.confirm(p_digest text,p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v pn_csv_review_draft.review_plan%ROWTYPE; r jsonb;
BEGIN
 SELECT * INTO v FROM pn_csv_review_draft.review_plan a
  WHERE a.digest=p_digest AND a.actor=p_actor AND a.kind IN ('pavement','row') AND a.expires_at>clock_timestamp() AND a.used_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','review_not_available'); END IF;
 BEGIN
  IF (v.payload->0->'manual')='true'::jsonb THEN r:=pn_csv_review_draft.apply_manual_phase2(v.kind,v.section_id,v.payload);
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

CREATE OR REPLACE FUNCTION public.pn2_owner_csv_snapshot(p_digest text,p_part text,p_section text DEFAULT NULL) RETURNS jsonb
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

 WHEN 'manual_row' THEN SELECT jsonb_agg(to_jsonb(t)||jsonb_build_object('roadnet_source',coalesce(m.source,'{}'::jsonb))) INTO out_doc
 FROM public.doh_highway_row_segments t LEFT JOIN pn_csv_review_draft.row_source m ON m.segment_id=t.id
 WHERE t.workspace_id=w AND t.section_id=p_section AND t.is_active;
 WHEN 'manual_pavement' THEN SELECT jsonb_agg(to_jsonb(t)||jsonb_build_object('roadnet_source',coalesce(m.source,'{}'::jsonb))) INTO out_doc
 FROM public.doh_highway_pavement_segments t LEFT JOIN pn_csv_review_draft.pavement_source m ON m.segment_id=t.id
 WHERE t.workspace_id=w AND t.section_id=p_section AND t.is_active;
 ELSE RAISE EXCEPTION 'invalid_part'; END CASE;
 RETURN coalesce(out_doc,'[]'::jsonb);
END $$;

-- Keep the live #37 scoped CSV grammar and add just the protected manual plan shape.
CREATE FUNCTION pn_csv_review_draft.owner_plan_matches_scope(p_kind text,p_section text,p_payload jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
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
END $$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.owner_plan_matches_scope(text,text,jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pn2_owner_csv_issue_review(p_digest text,p_review_digest text,p_kind text,p_section text,
 p_file_name text,p_file_hash text,p_payload jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a pn_csv_review_draft.invite%ROWTYPE;
BEGIN
 SELECT * INTO a FROM pn_csv_review_draft.invite i WHERE i.digest=p_digest AND NOT i.revoked AND i.expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF NOT pn_csv_review_draft.owner_plan_matches_scope(p_kind,p_section,p_payload) THEN RAISE EXCEPTION 'invalid_plan'; END IF;
 INSERT INTO pn_csv_review_draft.review_plan(digest,actor,kind,section_id,file_name,file_hash,payload,expires_at)
 VALUES(p_review_digest,a.id::text,p_kind,p_section,p_file_name,p_file_hash,p_payload,least(a.expires_at,clock_timestamp()+interval '10 minutes'));
END $$;

CREATE OR REPLACE FUNCTION public.pn2_owner_csv_apply_review(p_digest text,p_review_digest text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a pn_csv_review_draft.invite%ROWTYPE;
BEGIN
 SELECT * INTO a FROM pn_csv_review_draft.invite i WHERE i.digest=p_digest AND NOT i.revoked AND i.expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','review_not_available'); END IF;
 -- Recheck the stored scope under lock, including plans created before this narrowed release.
 IF NOT EXISTS(SELECT 1 FROM pn_csv_review_draft.review_plan p WHERE p.digest=p_review_digest
  AND p.actor=a.id::text AND p.kind IN ('pavement','row') AND p.section_id IS NOT NULL
  AND p.used_at IS NULL AND p.expires_at>clock_timestamp() AND pn_csv_review_draft.owner_plan_matches_scope(p.kind,p.section_id,p.payload) FOR UPDATE)
 THEN RETURN jsonb_build_object('status','review_not_available'); END IF;
 RETURN pn_csv_review_draft.confirm(p_review_digest,a.id::text);
END $$;