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
