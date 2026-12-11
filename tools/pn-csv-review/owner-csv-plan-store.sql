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
