-- Reviewed owner pavilion only. Existing account rows and privileges are not migrated.
-- Apply together with the matching service/Edge bundle after disposable validation.
CREATE OR REPLACE FUNCTION pn_csv_review_draft.pavement_form_source(seg jsonb)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH candidates AS (
  SELECT DISTINCT i.normalized AS doc
  FROM public.doh_highway_import_rows i
  JOIN public.doh_highway_import_batches b ON b.workspace_id=i.workspace_id AND b.id=i.batch_id
   AND b.status='committed' AND b.kind='pavement_xml'
  WHERE i.workspace_id=(seg->>'workspace_id')::uuid AND i.batch_id=seg->>'source_batch_id' AND i.target_id=seg->>'id'
   AND i.normalized->>'section_id'=seg->>'section_id'
   AND i.normalized->>'km_start_m'=seg->>'km_start_m' AND i.normalized->>'km_end_m'=seg->>'km_end_m'
   AND i.normalized->>'survey_year'=seg->>'survey_year' AND i.normalized->>'lane'=seg->>'lane'
   AND i.normalized->>'side'=seg->>'side'
 ), original AS (SELECT (jsonb_agg(doc)->0) AS doc FROM candidates HAVING count(*)=1)
 SELECT coalesce((SELECT doc FROM original),'{}'::jsonb)
  || coalesce((SELECT source FROM pn_csv_review_draft.pavement_source WHERE segment_id=seg->>'id'),'{}'::jsonb)
$$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.pavement_form_source(jsonb) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION pn_csv_review_draft.apply_pavement_form(p_section text,p_plan jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET lock_timeout='2s' AS $$
DECLARE
 w constant uuid:='00000000-0000-0000-0000-000000000001';
 keys constant text[]:=ARRAY['km_start_m','km_end_m','survey_year','lanes_left','lanes_right','surface_type','width_m',
  'median_type','median_width_m','eq','mission','road_type','road_form','province_name','amphoe_name','tambon_name','note','lane_details'];
 p jsonb; f jsonb; prior jsonb; oldp public.doh_highway_pavement_segments%ROWTYPE; sid text; before_source jsonb; after_source jsonb;
 span_start integer; span_end integer; a integer; b integer; yr integer; l integer; rgt integer; side_code text; lane_code text;
 k text; v jsonb; lane_record jsonb; expected_id text; len numeric; total integer; idx integer:=0;
BEGIN
 IF jsonb_typeof(p_plan) IS DISTINCT FROM 'array' OR jsonb_array_length(p_plan)<>1 THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 p:=p_plan->0; f:=p->'fields';prior:=p->'expected';
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>5
  OR NOT (p ?& ARRAY['manual','form','segment_id','expected','fields'])
  OR p->'manual' IS DISTINCT FROM 'true'::jsonb OR p->>'form' IS DISTINCT FROM 'roadnet-pavement-v1'
  OR jsonb_typeof(f) IS DISTINCT FROM 'object' OR NOT (f ?& keys)
  OR (SELECT count(*) FROM jsonb_object_keys(f))<>cardinality(keys) OR octet_length(f::text)>7900
 THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 FOR k IN SELECT unnest(ARRAY['km_start_m','km_end_m','survey_year','lanes_left','lanes_right']) LOOP
  IF jsonb_typeof(f->k) IS DISTINCT FROM 'number' OR (f->>k)!~'^\d{1,10}$'
    OR (f->>k)::numeric>2147483647 THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 END LOOP;
 a:=(f->>'km_start_m')::int; b:=(f->>'km_end_m')::int; yr:=(f->>'survey_year')::int;
 l:=(f->>'lanes_left')::int; rgt:=(f->>'lanes_right')::int;
 IF yr NOT BETWEEN 1900 AND 2700 OR l NOT BETWEEN 0 AND 16 OR rgt NOT BETWEEN 0 AND 16
  OR l+rgt<1 OR a>=b THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 total:=l+rgt;
 FOR k,v IN SELECT key,value FROM jsonb_each(f) WHERE key=ANY(ARRAY['surface_type','median_type','eq','mission','road_type','road_form','province_name','amphoe_name','tambon_name','note']) LOOP
  IF v='null'::jsonb THEN
   IF k='surface_type' THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
  ELSIF jsonb_typeof(v) IS DISTINCT FROM 'string' OR length(v#>>'{}') NOT BETWEEN 1 AND (CASE WHEN k='note' THEN 300 ELSE 80 END)
   OR btrim(v#>>'{}') IS DISTINCT FROM v#>>'{}' OR (v#>>'{}')~'[[:cntrl:]]'
  THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 END LOOP;
 IF (f->>'tambon_name' IS NOT NULL AND f->>'amphoe_name' IS NULL) OR
    (f->>'amphoe_name' IS NOT NULL AND f->>'province_name' IS NULL) THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 FOR k IN SELECT unnest(ARRAY['width_m','median_width_m']) LOOP
  IF f->k <> 'null'::jsonb THEN
   IF jsonb_typeof(f->k) IS DISTINCT FROM 'number'
    OR (f->>k) !~ '^\d{1,4}(\.\d{1,3})?$'
    OR (k='width_m' AND ((f->>k)::numeric<=0 OR trunc((f->>k)::numeric,2)<>(f->>k)::numeric))
   THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
  END IF;
 END LOOP;
 IF jsonb_typeof(f->'lane_details') IS DISTINCT FROM 'array' OR jsonb_array_length(f->'lane_details')<>total
 THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 FOR lane_record IN SELECT value FROM jsonb_array_elements(f->'lane_details') LOOP
  idx:=idx+1; expected_id:=CASE WHEN idx<=l THEN 'L'||idx ELSE 'R'||(idx-l) END;
  IF jsonb_typeof(lane_record) IS DISTINCT FROM 'object' OR lane_record->>'lane' IS DISTINCT FROM expected_id
   OR NOT(lane_record ?& ARRAY['lane','surface_type','shoulder_type']) OR
   (SELECT count(*) FROM jsonb_object_keys(lane_record))<>3
  THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
  FOR k,v IN SELECT key,value FROM jsonb_each(lane_record) WHERE key<>'lane' LOOP
   IF v<>'null'::jsonb AND (jsonb_typeof(v) IS DISTINCT FROM 'string' OR length(v#>>'{}') NOT BETWEEN 1 AND 60 OR (v#>>'{}')~'[[:cntrl:]]')
   THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
  END LOOP;
 END LOOP;
 PERFORM pg_advisory_xact_lock(hashtextextended(w::text||':highway_p2',0));
 SELECT s.km_start_m,s.km_end_m INTO span_start,span_end FROM public.doh_highway_control_sections s
 JOIN public.doh_highway_routes r ON r.id=s.route_id AND r.workspace_id=s.workspace_id
 WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code='DOH'
 FOR SHARE OF s,r;
 IF NOT FOUND OR a<span_start OR b>span_end THEN RAISE EXCEPTION 'csv_inactive_target'; END IF;
 IF p->'segment_id'='null'::jsonb THEN
  IF prior IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
  sid:='pn-pav-'||gen_random_uuid()::text;
  side_code:='both';lane_code:='all';before_source:='{}'::jsonb;
 ELSE
  IF jsonb_typeof(p->'segment_id') IS DISTINCT FROM 'string' OR length(p->>'segment_id') NOT BETWEEN 1 AND 200
   OR jsonb_typeof(prior) IS DISTINCT FROM 'object' OR NOT(prior?&ARRAY['updated_at','geometry_revision'])
  THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
  sid:=p->>'segment_id';
  SELECT * INTO oldp FROM public.doh_highway_pavement_segments WHERE workspace_id=w
   AND section_id=p_section AND id=sid AND is_active FOR UPDATE;
  IF NOT FOUND OR to_jsonb(oldp.updated_at) IS DISTINCT FROM prior->'updated_at'
   OR to_jsonb(oldp.geometry_revision) IS DISTINCT FROM prior->'geometry_revision'
  THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
  IF (oldp.km_start_m<>a OR oldp.km_end_m<>b) AND oldp.geometry IS NOT NULL
  THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
  side_code:=oldp.side;lane_code:=oldp.lane;
  before_source:=pn_csv_review_draft.pavement_form_source(to_jsonb(oldp));
 END IF;
 IF EXISTS(SELECT 1 FROM public.doh_highway_pavement_segments t WHERE t.workspace_id=w AND t.section_id=p_section
  AND t.id<>sid AND t.is_active AND t.survey_year=yr AND t.km_start_m<b AND a<t.km_end_m
  AND (t.side=side_code OR 'both' IN(t.side,side_code)) AND (t.lane=lane_code OR 'all' IN(t.lane,lane_code)))
 THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
 len:=(b-a)::numeric;
 after_source:=(before_source - ARRAY['geometry','source_index','source_record_id','legal_reference','raw','normalized'])
  || (f - ARRAY['km_start_m','km_end_m','surface_type','width_m','survey_year'])
  || jsonb_build_object('lanes_total',total,'distance_km',len/1000,'length_m',len,'two_lane_distance_km',round(len*total/2000,3));
 IF octet_length(after_source::text)>8192 THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 IF p->'segment_id'='null'::jsonb THEN
  INSERT INTO public.doh_highway_pavement_segments(id,workspace_id,section_id,survey_year,side,lane,surface_type,width_m,km_start_m,km_end_m)
  VALUES(sid,w,p_section,yr,side_code,lane_code,f->>'surface_type',(f->>'width_m')::numeric,a,b);
 ELSE
  UPDATE public.doh_highway_pavement_segments SET survey_year=yr,surface_type=f->>'surface_type',
   width_m=(f->>'width_m')::numeric,km_start_m=a,km_end_m=b,
   geometry_revision=oldp.geometry_revision+CASE WHEN oldp.km_start_m<>a OR oldp.km_end_m<>b THEN 1 ELSE 0 END,updated_at=clock_timestamp()
   WHERE workspace_id=w AND section_id=p_section AND id=sid;
 END IF;
 INSERT INTO pn_csv_review_draft.pavement_source(segment_id,source) VALUES(sid,after_source)
 ON CONFLICT(segment_id) DO UPDATE SET source=excluded.source;
 INSERT INTO public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
 VALUES(w,'section',p_section,'owner_manual_pavement_form',CASE WHEN oldp.id IS NULL THEN NULL ELSE
  jsonb_build_object('segment_id',sid,'km_start_m',oldp.km_start_m,'km_end_m',oldp.km_end_m,'survey_year',oldp.survey_year,
   'surface_type',oldp.surface_type,'width_m',oldp.width_m,'fields',before_source) END,
  jsonb_build_object('segment_id',sid,'fields',f,'distance_km',len/1000,'two_lane_distance_km',round(len*total/2000,3)));
 RETURN jsonb_build_object('committed',1);
END $$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.apply_pavement_form(text,jsonb) FROM PUBLIC, anon, authenticated, service_role;

-- Owner-only reviewed removal from active views. Never DELETE the segment or its source/history.
CREATE OR REPLACE FUNCTION pn_csv_review_draft.archive_pavement_form(p_section text,p_plan jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET lock_timeout='2s' AS $$
DECLARE
 w constant uuid:='00000000-0000-0000-0000-000000000001';
 p jsonb; current_row public.doh_highway_pavement_segments%ROWTYPE;
BEGIN
 IF jsonb_typeof(p_plan) IS DISTINCT FROM 'array' OR jsonb_array_length(p_plan)<>1 THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 p:=p_plan->0;
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>5
  OR NOT(p ?& ARRAY['manual','form','segment_id','expected','fields'])
  OR p->'manual' IS DISTINCT FROM 'true'::jsonb OR p->>'form' IS DISTINCT FROM 'roadnet-pavement-remove-v1'
  OR p->'fields' IS DISTINCT FROM '{}'::jsonb OR jsonb_typeof(p->'segment_id') IS DISTINCT FROM 'string'
  OR length(p->>'segment_id') NOT BETWEEN 1 AND 200 OR jsonb_typeof(p->'expected') IS DISTINCT FROM 'object'
 THEN RAISE EXCEPTION 'csv_invalid_pavement_form'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(w::text||':highway_p2',0));
 PERFORM 1 FROM public.doh_highway_control_sections s JOIN public.doh_highway_routes r ON r.id=s.route_id AND r.workspace_id=s.workspace_id
 WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code='DOH' FOR SHARE OF s,r;
 IF NOT FOUND THEN RAISE EXCEPTION 'csv_inactive_target'; END IF;
 SELECT * INTO current_row FROM public.doh_highway_pavement_segments
 WHERE workspace_id=w AND section_id=p_section AND id=p->>'segment_id' AND is_active FOR UPDATE;
 IF NOT FOUND OR to_jsonb(current_row.updated_at) IS DISTINCT FROM p#>'{expected,updated_at}'
   OR to_jsonb(current_row.geometry_revision) IS DISTINCT FROM p#>'{expected,geometry_revision}'
 THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
 UPDATE public.doh_highway_pavement_segments SET is_active=false, updated_at=clock_timestamp()
  WHERE workspace_id=w AND section_id=p_section AND id=current_row.id AND is_active;
 IF NOT FOUND THEN RAISE EXCEPTION 'csv_stale_or_overlap'; END IF;
 INSERT INTO public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
 VALUES(w,'section',p_section,'owner_archive_pavement_form',
 jsonb_build_object('segment_id',current_row.id,'active',true,'km_start_m',current_row.km_start_m,'km_end_m',current_row.km_end_m,'survey_year',current_row.survey_year),
 jsonb_build_object('segment_id',current_row.id,'active',false));
 RETURN jsonb_build_object('committed',1);
END $$;
REVOKE ALL ON FUNCTION pn_csv_review_draft.archive_pavement_form(text,jsonb) FROM PUBLIC, anon, authenticated, service_role;
