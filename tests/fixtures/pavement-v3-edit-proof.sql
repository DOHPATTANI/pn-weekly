-- Disposable prototype only: assumes fixtures contain only explicitly typed records.
ALTER TABLE public.doh_highway_pavement_segments
  ADD COLUMN road_type_key text CHECK (road_type_key IN ('main','parallel'));
UPDATE public.doh_highway_pavement_segments SET road_type_key = CASE details->>'road_type'
  WHEN 'ทางหลัก' THEN 'main' WHEN 'ทางขนาน' THEN 'parallel' END
WHERE details->>'road_type' IN ('ทางหลัก','ทางขนาน');
ALTER TABLE public.doh_highway_pavement_segments ALTER COLUMN road_type_key SET NOT NULL;
CREATE UNIQUE INDEX qa_pavement_type_key ON public.doh_highway_pavement_segments
  (workspace_id,section_id,survey_year,side,lane,km_start_m,km_end_m,road_type_key) WHERE is_active;
DROP INDEX public.doh_highway_pavement_active_key_uidx;
CREATE SCHEMA qa_pav;
CREATE TABLE qa_pav.stages(id text PRIMARY KEY, scope jsonb NOT NULL, rows jsonb NOT NULL, receipt jsonb);
CREATE FUNCTION qa_pav.snapshot(section text, yr int, sd text, ln text) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object('section',(SELECT to_jsonb(s) FROM public.doh_highway_control_sections s WHERE s.id=section AND is_active),
    'rows',COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM public.doh_highway_pavement_segments p
      WHERE p.section_id=section AND p.survey_year=yr AND p.side=sd AND p.lane=ln AND p.is_active),'[]'))
$$;
CREATE FUNCTION qa_pav.write_row(d jsonb) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE s text:=d->>'section'; y int:=(d->>'year')::int; sd text:=d->>'side'; l text:=d->>'lane';
  a int:=(d->>'start')::int; b int:=(d->>'end')::int; k text:=d->>'type'; row_id text:=d->>'id';
  bounds public.doh_highway_control_sections%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(s,0));
  SELECT * INTO STRICT bounds FROM public.doh_highway_control_sections WHERE id=s AND is_active;
  IF k NOT IN ('main','parallel') OR k IS NULL OR a IS NULL OR b IS NULL OR a<bounds.km_start_m OR b>bounds.km_end_m OR a>=b THEN
    RAISE EXCEPTION 'invalid typed pavement interval' USING ERRCODE='22023';
  END IF;
  IF d->>'action'='edit' THEN
    UPDATE public.doh_highway_pavement_segments p SET
      details=CASE WHEN NULLIF(BTRIM(d->>'note'),'') IS NULL THEN p.details
        ELSE jsonb_set(p.details,'{note}',to_jsonb(d->>'note')) END ||
        CASE WHEN NULLIF(BTRIM(d->>'mission'),'') IS NULL THEN '{}'::jsonb
        ELSE jsonb_build_object('mission',d->>'mission') END,
      updated_at=clock_timestamp()
    WHERE p.id=row_id AND p.section_id=s AND p.survey_year=y AND p.side=sd AND p.lane=l
      AND p.km_start_m=a AND p.km_end_m=b AND p.road_type_key=k AND p.is_active
      AND p.updated_at = (d->>'updated_at')::timestamptz;
    IF NOT FOUND THEN RAISE EXCEPTION 'stale or wrong-type target' USING ERRCODE='40001'; END IF;
    RETURN row_id;
  END IF;
  IF EXISTS(SELECT 1 FROM public.doh_highway_pavement_segments p WHERE
    p.section_id=s AND p.survey_year=y AND p.side=sd AND p.lane=l AND p.road_type_key=k
    AND p.is_active AND p.km_start_m=a AND p.km_end_m=b) THEN
    RAISE EXCEPTION 'same type and key' USING ERRCODE='23505';
  END IF;
  IF k='main' THEN
    IF EXISTS(SELECT 1 FROM public.doh_highway_pavement_segments p WHERE
      p.section_id=s AND p.survey_year=y AND p.side=sd AND p.lane=l AND p.road_type_key=k
      AND p.is_active AND p.km_start_m<b AND a<p.km_end_m) THEN
      RAISE EXCEPTION 'main overlap' USING ERRCODE='22023';
    END IF;
    IF a<>bounds.km_start_m AND NOT EXISTS(SELECT 1 FROM public.doh_highway_pavement_segments p WHERE
      p.section_id=s AND p.survey_year=y AND p.side=sd AND p.lane=l AND p.road_type_key=k
      AND p.is_active AND (p.km_end_m=a OR p.km_start_m=b)) THEN
      RAISE EXCEPTION 'new isolated main gap' USING ERRCODE='22023';
    END IF;
  END IF;
  INSERT INTO public.doh_highway_pavement_segments(id,section_id,survey_year,side,lane,km_start_m,km_end_m,surface_type,road_type_key,details)
    VALUES(row_id,s,y,sd,l,a,b,'AC.',k,jsonb_build_object('road_type',CASE k WHEN 'main' THEN 'ทางหลัก' ELSE 'ทางขนาน' END));
  RETURN row_id;
END $$;
CREATE FUNCTION qa_pav.stage(batch text, docs jsonb) RETURNS void
LANGUAGE sql AS $$
 INSERT INTO qa_pav.stages VALUES(batch,qa_pav.snapshot(docs->0->>'section',(docs->0->>'year')::int,docs->0->>'side',docs->0->>'lane'),docs,NULL)
$$;
CREATE FUNCTION qa_pav.confirm(batch text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE st qa_pav.stages%ROWTYPE; f jsonb; d jsonb; result jsonb:='[]';
BEGIN
 SELECT * INTO STRICT st FROM qa_pav.stages WHERE id=batch FOR UPDATE;
 IF st.receipt IS NOT NULL THEN RETURN st.receipt; END IF;
 f:=st.rows->0;
 PERFORM pg_advisory_xact_lock(hashtextextended(f->>'section',0));
 IF st.scope IS DISTINCT FROM qa_pav.snapshot(f->>'section',(f->>'year')::int,f->>'side',f->>'lane') THEN
   RAISE EXCEPTION 'stale review' USING ERRCODE='40001';
 END IF;
 FOR d IN SELECT value FROM jsonb_array_elements(st.rows) LOOP
   IF (d->>'section',d->>'year',d->>'side',d->>'lane') IS DISTINCT FROM (f->>'section',f->>'year',f->>'side',f->>'lane') THEN
     RAISE EXCEPTION 'mixed scope not supported in proof' USING ERRCODE='22023';
   END IF;
   result:=result||jsonb_build_array(qa_pav.write_row(d));
 END LOOP;
 UPDATE qa_pav.stages SET receipt=result WHERE id=batch;
 RETURN result;
END $$;
