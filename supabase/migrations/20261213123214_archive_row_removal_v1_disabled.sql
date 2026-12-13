-- Install scoped archive-row removal disabled. Does not remove production data.
-- Reuses the existing report amendment RPC without changing its public grants.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='45s';
CREATE SCHEMA IF NOT EXISTS pn2_archive_row_private;
REVOKE ALL ON SCHEMA pn2_archive_row_private FROM PUBLIC;
CREATE TABLE IF NOT EXISTS pn2_archive_row_private.control (
 singleton boolean PRIMARY KEY CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO pn2_archive_row_private.control(singleton) VALUES(true) ON CONFLICT (singleton) DO NOTHING;
CREATE TABLE IF NOT EXISTS pn2_archive_row_private.removed (
 workspace_id uuid NOT NULL,
 report_id text NOT NULL,
 entry_id text NOT NULL,
 removed_revision bigint NOT NULL,
 PRIMARY KEY (workspace_id,report_id,entry_id)
);
REVOKE ALL ON ALL TABLES IN SCHEMA pn2_archive_row_private FROM PUBLIC;

-- Refuse accidental re-linking of a removed row. No business payload is retained.
CREATE OR REPLACE FUNCTION pn2_archive_row_private.prevent_reappearance() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $guard$
BEGIN
 IF TG_OP='UPDATE' AND OLD.document->'reports' IS NOT DISTINCT FROM NEW.document->'reports' THEN
  RETURN NEW;
 END IF;
 IF EXISTS (
   SELECT 1 FROM pn2_archive_row_private.removed t
   JOIN LATERAL pg_catalog.jsonb_array_elements(NEW.document->'reports') r
     ON r->>'id'=t.report_id AND r->'entries' ? t.entry_id
   WHERE t.workspace_id=NEW.workspace_id
 ) THEN RAISE EXCEPTION 'รายการนี้ถูกลบออกจากรายงานย้อนหลังแล้ว'; END IF;
 RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION pn2_archive_row_private.prevent_reappearance() FROM PUBLIC;
CREATE OR REPLACE TRIGGER pn2_archive_row_no_reappearance BEFORE INSERT OR UPDATE OF document
 ON public.pn2_workspaces FOR EACH ROW EXECUTE FUNCTION pn2_archive_row_private.prevent_reappearance();

-- Called only by the existing SECURITY DEFINER amendment endpoint.
-- Returns the single versioned receipt, never a business row or a cross-report change.
CREATE OR REPLACE FUNCTION pn2_archive_row_private.remove_entry(p_report text,p_action jsonb,p_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $remove$
DECLARE
 uid constant uuid := '00000000-0000-0000-0000-000000000001';
 entry_key text; rev bigint; doc jsonb; selected jsonb;
 report_meta jsonb; snapshot_payload jsonb; next_entries jsonb; next_reports jsonb; next_doc jsonb; applied_doc jsonb;
 prior_count integer; n integer;
BEGIN
 IF (SELECT enabled FROM pn2_archive_row_private.control WHERE singleton) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'ฟังก์ชันลบรายการย้อนหลังยังไม่พร้อมใช้งาน'; END IF;
 IF pg_catalog.jsonb_typeof(p_action) IS DISTINCT FROM 'object' OR
     p_action IS DISTINCT FROM pg_catalog.jsonb_build_object('entryId',p_action->'entryId') OR
     pg_catalog.jsonb_typeof(p_action->'entryId') IS DISTINCT FROM 'string'
 THEN RAISE EXCEPTION 'เลือกได้ครั้งละหนึ่งรายการ'; END IF;
 entry_key:=p_action->>'entryId';
 IF entry_key IS NULL OR pg_catalog.length(entry_key) NOT BETWEEN 1 AND 180
  OR p_report IS NULL OR pg_catalog.length(p_report) NOT BETWEEN 1 AND 180
  OR p_revision IS NULL OR p_revision<0
 THEN RAISE EXCEPTION 'ข้อมูลรายการหรือรายงานไม่ครบ'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 SELECT w.document,w.revision INTO STRICT doc,rev FROM public.pn2_workspaces w WHERE w.workspace_id=uid FOR UPDATE;
 IF rev IS DISTINCT FROM p_revision OR (doc->>'revision')::bigint IS DISTINCT FROM rev
 THEN RAISE EXCEPTION 'รายงานเปลี่ยนแล้ว กรุณาเปิดข้อมูลล่าสุดก่อนลบ'; END IF;
 SELECT r INTO STRICT selected FROM pg_catalog.jsonb_array_elements(doc->'reports') r WHERE r->>'id'=p_report;
 IF selected->'locked' IS DISTINCT FROM 'true'::jsonb OR pg_catalog.jsonb_typeof(selected->'entries') IS DISTINCT FROM 'object'
    OR NOT (selected->'entries' ? entry_key)
 THEN RAISE EXCEPTION 'ไม่พบรายการนี้ในรายงานย้อนหลัง'; END IF;
 -- Reject a deletion that would silently remove a needed carry-forward baseline.
 -- Another week retaining this entry must keep its own current source of comparison.
 IF EXISTS (
  SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'reports') s
  WHERE s->>'id'<>p_report
    AND s->>'start'>selected->>'end'
    AND COALESCE(s->>'funding','DOH')=COALESCE(selected->>'funding','DOH')
    AND s->>'year' IS NOT DISTINCT FROM selected->>'year'
    AND (s->'entries' ? entry_key OR (s->'locked' IS DISTINCT FROM 'true'::jsonb AND EXISTS (
      SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'projects') live
      WHERE live->>'id'=entry_key AND NULLIF(live->>'deletedAt','') IS NULL
    )))
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'reports') newer
       WHERE newer->>'end'>selected->>'end' AND newer->>'end'<s->>'start'
         AND COALESCE(newer->>'funding','DOH')=COALESCE(s->>'funding','DOH')
         AND newer->>'year' IS NOT DISTINCT FROM s->>'year'
         AND newer->'entries' ? entry_key
    )
 ) THEN RAISE EXCEPTION 'รายการนี้เป็นข้อมูลอ้างอิงของสัปดาห์ถัดไป จึงยังลบไม่ได้'; END IF;
 SELECT p.payload INTO STRICT report_meta FROM public.pn2_reports p WHERE p.workspace_id=uid AND p.id=p_report AND p.locked FOR UPDATE;
 SELECT s.payload INTO STRICT snapshot_payload FROM public.pn2_report_snapshots s WHERE s.workspace_id=uid AND s.report_id=p_report FOR UPDATE;
 SELECT pg_catalog.count(*) INTO prior_count FROM pg_catalog.jsonb_object_keys(selected->'entries');
 IF (selected ? '_archiveRemovedEntryIds' AND pg_catalog.jsonb_typeof(selected->'_archiveRemovedEntryIds') IS DISTINCT FROM 'array')
  OR COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb) ? entry_key
 THEN RAISE EXCEPTION 'สถานะการลบรายการไม่ตรงกัน'; END IF;
 IF report_meta IS DISTINCT FROM (selected-'entries'-'_storedSnapshot')
    OR (selected ? '_entryCount' AND (selected->>'_entryCount')::integer IS DISTINCT FROM prior_count)
    OR pg_catalog.jsonb_typeof(snapshot_payload->'snapshots') IS DISTINCT FROM 'object'
    OR NOT (snapshot_payload->'snapshots' ? entry_key)
    OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_object_keys(snapshot_payload->'snapshots'))<>prior_count
    OR (SELECT pg_catalog.count(*) FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report)<>prior_count
    OR NOT EXISTS (SELECT 1 FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report AND e.contract_id=entry_key)
 THEN RAISE EXCEPTION 'ข้อมูลรายงานและประวัติไม่ตรงกัน ระบบยังไม่ได้ลบ'; END IF;
 next_entries:=(selected->'entries')-entry_key;
 SELECT pg_catalog.jsonb_agg(
   CASE WHEN r->>'id'=p_report THEN pg_catalog.jsonb_set(pg_catalog.jsonb_set(
       pg_catalog.jsonb_set(r,'{entries}',next_entries,false),'{_entryCount}',pg_catalog.to_jsonb(prior_count-1),true),
       '{_archiveRemovedEntryIds}',COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(entry_key),true)
   ELSE r END ORDER BY ord) INTO next_reports
 FROM pg_catalog.jsonb_array_elements(doc->'reports') WITH ORDINALITY AS q(r,ord);
 next_doc:=pg_catalog.jsonb_set(pg_catalog.jsonb_set(doc,'{reports}',next_reports,false),'{revision}',pg_catalog.to_jsonb(rev+1),false);
 DELETE FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report AND e.contract_id=entry_key;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'จำนวนแถวที่ลบไม่ตรงกัน'; END IF;
 UPDATE public.pn2_reports p SET payload=pg_catalog.jsonb_set(pg_catalog.jsonb_set(report_meta,'{_entryCount}',pg_catalog.to_jsonb(prior_count-1),true),
    '{_archiveRemovedEntryIds}',COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(entry_key),true)
 WHERE p.workspace_id=uid AND p.id=p_report AND p.locked;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'ไม่พบฉบับรายงาน'; END IF;
 UPDATE public.pn2_report_snapshots s SET payload=pg_catalog.jsonb_set(snapshot_payload,'{snapshots}',(snapshot_payload->'snapshots')-entry_key,false)
 WHERE s.workspace_id=uid AND s.report_id=p_report;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'ไม่พบสำเนารายงานย้อนหลัง'; END IF;
 INSERT INTO pn2_archive_row_private.removed(workspace_id,report_id,entry_id,removed_revision) VALUES(uid,p_report,entry_key,rev+1);
 UPDATE public.pn2_workspaces w SET document=next_doc,revision=rev+1,updated_at=pg_catalog.now()
 WHERE w.workspace_id=uid AND w.revision=rev RETURNING w.document INTO applied_doc;
 IF applied_doc IS DISTINCT FROM next_doc THEN RAISE EXCEPTION 'ข้อมูลจริงหลังลบไม่ตรงกัน จึงยกเลิกทั้งหมด'; END IF;
 INSERT INTO public.pn2_audit(workspace_id,revision,action)
 VALUES(uid,rev+1,'ลบหนึ่งรายการออกจากรายงานย้อนหลัง');
 RETURN pg_catalog.jsonb_build_object('archiveRowDeletion',
   pg_catalog.jsonb_build_object('version',1,'reportId',p_report,'entryId',entry_key,'revision',rev+1));
END $remove$;
REVOKE ALL ON FUNCTION pn2_archive_row_private.remove_entry(text,jsonb,bigint) FROM PUBLIC;
CREATE OR REPLACE FUNCTION pn2_archive_row_private.capability(p_report jsonb,p_revision bigint)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $cap$
 SELECT CASE WHEN p_report->'locked'='true'::jsonb AND p_revision IS NOT NULL AND
    (SELECT enabled FROM pn2_archive_row_private.control WHERE singleton) IS TRUE
  THEN pg_catalog.jsonb_build_object('archiveRowDeletion',
    pg_catalog.jsonb_build_object('version',1,'reportId',p_report->>'id','revision',p_revision))
  ELSE '{}'::jsonb END
$cap$;
REVOKE ALL ON FUNCTION pn2_archive_row_private.capability(jsonb,bigint) FROM PUBLIC;
DO $adapter$
DECLARE
 original text;
 patched text;
 digest text;
 old_anchor constant text := E'BEGIN\n PERFORM pg_advisory_xact_lock';
 insert_anchor constant text := $branch$BEGIN
 IF pg_catalog.jsonb_typeof(entries_patch)='object' AND entries_patch ? '$archive-row-delete-v1' THEN
  IF entries_patch IS DISTINCT FROM pg_catalog.jsonb_build_object('$archive-row-delete-v1',entries_patch->'$archive-row-delete-v1')
  THEN RAISE EXCEPTION 'เลือกได้ครั้งละหนึ่งรายการ'; END IF;
  RETURN pn2_archive_row_private.remove_entry(report_id,entries_patch->'$archive-row-delete-v1',expected_revision);
 END IF;
 PERFORM pg_advisory_xact_lock$branch$;
 detail_anchor constant text := 'prior)) FROM public.pn2_workspaces w';
 detail_next constant text := 'prior)) || pn2_archive_row_private.capability(r,w.revision) FROM public.pn2_workspaces w';
BEGIN
 original:=pg_catalog.replace(pg_catalog.pg_get_functiondef(
  'public.pn2_amend_report_delta(text,jsonb,bigint)'::regprocedure),pg_catalog.chr(13),'');
 digest:=pg_catalog.md5(original);
 IF digest='57b7b5c156504d7f0493db93c9c90674' THEN
  patched:=pg_catalog.replace(original,old_anchor,insert_anchor);
  IF pg_catalog.md5(patched) IS DISTINCT FROM '757d93bcbd53621c1c5bf16043558d59'
  THEN RAISE EXCEPTION 'Unexpected amendment patch'; END IF;
  EXECUTE patched;
 ELSIF digest<>'757d93bcbd53621c1c5bf16043558d59' THEN
  RAISE EXCEPTION 'Unexpected amendment contract';
 END IF;
 original:=pg_catalog.replace(pg_catalog.pg_get_functiondef(
  'public.pn2_load_report_detail(text)'::regprocedure),pg_catalog.chr(13),'');
 digest:=pg_catalog.md5(original);
 IF digest='5451f6343f1f8f724f3adcfaa8b9580d' THEN
  patched:=pg_catalog.replace(original,detail_anchor,detail_next);
  IF pg_catalog.md5(patched) IS DISTINCT FROM '5d93de2322076bbcedb086a811aac202'
  THEN RAISE EXCEPTION 'Unexpected report detail patch'; END IF;
  EXECUTE patched;
 ELSIF digest<>'5d93de2322076bbcedb086a811aac202' THEN
  RAISE EXCEPTION 'Unexpected report detail contract';
 END IF;
END $adapter$;

notify pgrst, 'reload schema';
COMMIT;
