BEGIN;
-- Disabled follow-up for the existing archive-row feature; never turns it on.
-- Only replace the already private v1 helper bodies, preserving their ownership and ACLs.
DO $verify$
DECLARE guard_hash text; remove_hash text;
BEGIN
 IF (SELECT enabled FROM pn2_archive_row_private.control WHERE singleton) IS DISTINCT FROM false
 THEN RAISE EXCEPTION 'archive_stable_identity_requires_disabled_v1'; END IF;
 SELECT pg_catalog.md5(pg_catalog.replace(prosrc, pg_catalog.chr(13),'')) INTO guard_hash
 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('pn2_archive_row_private.prevent_reappearance()');
 SELECT pg_catalog.md5(pg_catalog.replace(prosrc, pg_catalog.chr(13),'')) INTO remove_hash
 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('pn2_archive_row_private.remove_entry(text,jsonb,bigint)');
 IF NOT coalesce(
  (guard_hash='9f4e6d7c23c923a05b37dbf21b18d842' AND remove_hash='0c97257bdcd14534ba8f555ef4889ad8')
   OR
  (guard_hash='8e36bbedc9826891b847523ac1ed12b3' AND remove_hash='d82367fa532b4ec70324947fc5b7efb1'),
  false)
 THEN RAISE EXCEPTION 'archive_stable_identity_contract_mismatch'; END IF;
 IF EXISTS (SELECT 1 FROM pn2_archive_row_private.removed)
 THEN RAISE EXCEPTION 'archive_stable_identity_existing_markers_need_review'; END IF;
END $verify$;
ALTER TABLE pn2_archive_row_private.removed ADD COLUMN IF NOT EXISTS registry_id text;
CREATE OR REPLACE FUNCTION pn2_archive_row_private.prevent_reappearance() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $guard$
BEGIN
 IF TG_OP='UPDATE' AND OLD.document->'reports' IS NOT DISTINCT FROM NEW.document->'reports' AND OLD.document->'contractRegistry' IS NOT DISTINCT FROM NEW.document->'contractRegistry' AND OLD.document->'projects' IS NOT DISTINCT FROM NEW.document->'projects' THEN
  RETURN NEW;
 END IF;
 IF EXISTS (
   SELECT 1 FROM pn2_archive_row_private.removed t
   JOIN LATERAL pg_catalog.jsonb_array_elements(NEW.document->'reports') r

     ON r->>'id'=t.report_id
   LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id=t.workspace_id AND s.report_id=t.report_id
   WHERE EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(r->'entries') k(id)
    WHERE k.id=t.entry_id OR k.id=('PN-'||t.registry_id)
     OR r->'snapshots'->k.id->>'registryId'=t.registry_id OR r->'snapshots'->k.id->>'registry_id'=t.registry_id OR s.payload->'snapshots'->k.id->>'registryId'=t.registry_id OR s.payload->'snapshots'->k.id->>'registry_id'=t.registry_id
     OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(NEW.document->'contractRegistry') g
       WHERE g->>'id'=t.registry_id AND g->>'year'=r->>'year' AND coalesce(g->>'funding','DOH')=coalesce(r->>'funding','DOH')
        AND g->>'projectId'=k.id)
     OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(NEW.document->'projects') pj
       WHERE pj->>'id'=k.id AND pj->>'year'=r->>'year' AND coalesce(pj->>'funding','DOH')=coalesce(r->>'funding','DOH')
        AND (pj->>'registryId'=t.registry_id OR pj->>'registry_id'=t.registry_id)))
     AND
   t.workspace_id=NEW.workspace_id
 ) THEN RAISE EXCEPTION 'รายการนี้ถูกลบออกจากรายงานย้อนหลังแล้ว'; END IF;
 RETURN NEW;
END $guard$;
CREATE OR REPLACE FUNCTION pn2_archive_row_private.remove_entry(p_report text,p_action jsonb,p_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $remove$
DECLARE
 uid constant uuid := '00000000-0000-0000-0000-000000000001';
 entry_key text; registry_key text; rev bigint; doc jsonb; selected jsonb;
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

 IF nullif(snapshot_payload->'snapshots'->entry_key->>'registryId','') IS NOT NULL AND nullif(snapshot_payload->'snapshots'->entry_key->>'registry_id','') IS NOT NULL
    AND snapshot_payload->'snapshots'->entry_key->>'registryId' <> snapshot_payload->'snapshots'->entry_key->>'registry_id'
 THEN RAISE EXCEPTION 'archive_registry_identity_unverified'; END IF;
 registry_key:=coalesce(nullif(snapshot_payload->'snapshots'->entry_key->>'registryId',''),
   nullif(snapshot_payload->'snapshots'->entry_key->>'registry_id',''));
 IF registry_key IS NULL THEN
  SELECT min(g->>'id') INTO registry_key FROM pg_catalog.jsonb_array_elements(doc->'contractRegistry') g
  WHERE g->>'year'=selected->>'year' AND coalesce(g->>'funding','DOH')=coalesce(selected->>'funding','DOH')
   AND (g->>'projectId'=entry_key OR ('PN-'||(g->>'id'))=entry_key) HAVING count(*)=1;
 END IF;
 IF registry_key IS NULL OR (SELECT count(*) FROM pg_catalog.jsonb_array_elements(doc->'contractRegistry') g
  WHERE g->>'id'=registry_key AND g->>'year'=selected->>'year'
  AND coalesce(g->>'funding','DOH')=coalesce(selected->>'funding','DOH'))<>1
  OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'contractRegistry') g
  WHERE g->>'year'=selected->>'year' AND coalesce(g->>'funding','DOH')=coalesce(selected->>'funding','DOH')
   AND ((g->>'id'<>registry_key AND (g->>'projectId'=entry_key OR ('PN-'||(g->>'id'))=entry_key))
    OR (g->>'id'=registry_key AND EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(selected->'entries') AS k(id)
      WHERE k.id<>entry_key AND (k.id=g->>'projectId' OR k.id=('PN-'||registry_key)
        OR snapshot_payload->'snapshots'->k.id->>'registryId'=registry_key OR snapshot_payload->'snapshots'->k.id->>'registry_id'=registry_key))))) THEN
  RAISE EXCEPTION 'archive_registry_identity_unverified';
 END IF;
 IF jsonb_typeof(coalesce(selected->'_archiveRemovedRegistryIds','[]'::jsonb))<>'array'
  OR coalesce(selected->'_archiveRemovedRegistryIds','[]'::jsonb) ? registry_key
 THEN RAISE EXCEPTION 'archive_registry_identity_already_removed'; END IF;
 next_entries:=(selected->'entries')-entry_key;
 SELECT pg_catalog.jsonb_agg(
   CASE WHEN r->>'id'=p_report THEN pg_catalog.jsonb_set(pg_catalog.jsonb_set(pg_catalog.jsonb_set(
       pg_catalog.jsonb_set(r,'{entries}',next_entries,false),'{_entryCount}',pg_catalog.to_jsonb(prior_count-1),true),
       '{_archiveRemovedEntryIds}',COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(entry_key),true),'{_archiveRemovedRegistryIds}',coalesce(selected->'_archiveRemovedRegistryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(registry_key),true)
   ELSE r END ORDER BY ord) INTO next_reports
 FROM pg_catalog.jsonb_array_elements(doc->'reports') WITH ORDINALITY AS q(r,ord);
 next_doc:=pg_catalog.jsonb_set(pg_catalog.jsonb_set(doc,'{reports}',next_reports,false),'{revision}',pg_catalog.to_jsonb(rev+1),false);
 DELETE FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report AND e.contract_id=entry_key;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'จำนวนแถวที่ลบไม่ตรงกัน'; END IF;
 UPDATE public.pn2_reports p SET payload=pg_catalog.jsonb_set(pg_catalog.jsonb_set(pg_catalog.jsonb_set(report_meta,'{_entryCount}',pg_catalog.to_jsonb(prior_count-1),true),
    '{_archiveRemovedEntryIds}',COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(entry_key),true),'{_archiveRemovedRegistryIds}',coalesce(selected->'_archiveRemovedRegistryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(registry_key),true)
 WHERE p.workspace_id=uid AND p.id=p_report AND p.locked;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'ไม่พบฉบับรายงาน'; END IF;
 UPDATE public.pn2_report_snapshots s SET payload=pg_catalog.jsonb_set(snapshot_payload,'{snapshots}',(snapshot_payload->'snapshots')-entry_key,false)
 WHERE s.workspace_id=uid AND s.report_id=p_report;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'ไม่พบสำเนารายงานย้อนหลัง'; END IF;
 INSERT INTO pn2_archive_row_private.removed(workspace_id,report_id,entry_id,removed_revision,registry_id) VALUES(uid,p_report,entry_key,rev+1,registry_key);
 UPDATE public.pn2_workspaces w SET document=next_doc,revision=rev+1,updated_at=pg_catalog.now()
 WHERE w.workspace_id=uid AND w.revision=rev RETURNING w.document INTO applied_doc;
 IF applied_doc IS DISTINCT FROM next_doc THEN RAISE EXCEPTION 'ข้อมูลจริงหลังลบไม่ตรงกัน จึงยกเลิกทั้งหมด'; END IF;
 INSERT INTO public.pn2_audit(workspace_id,revision,action)
 VALUES(uid,rev+1,'ลบหนึ่งรายการออกจากรายงานย้อนหลัง');
 RETURN pg_catalog.jsonb_build_object('archiveRowDeletion',
   pg_catalog.jsonb_build_object('version',1,'reportId',p_report,'entryId',entry_key,'revision',rev+1));
END $remove$;
notify pgrst, 'reload schema';
COMMIT;
