-- Opt-in only: leave all existing archive amendment callers and cascade rules unchanged.
BEGIN;
CREATE OR REPLACE FUNCTION public.pn2_load_weekly_mobile_archive_progress_v1()
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
 SELECT jsonb_build_object('preservesPaidSuccessors',true,'protectsCurrentProgress',true);
$$;
-- Ongoing and expired share eligibility: verified incomplete work, never a complete
-- waiting-delivery/payment or paid status. Both sides of the deadline are allowed.
CREATE OR REPLACE FUNCTION public.pn2_weekly_mobile_progress_target_v1(document jsonb, report_id text, project_key text, archive_mode boolean)
RETURNS boolean LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE target jsonb; project jsonb; entry jsonb;
BEGIN
 SELECT r INTO target FROM jsonb_array_elements(document->'reports') r WHERE r->>'id'=report_id;
 IF target IS NULL OR coalesce((target->>'locked')::boolean,false) IS DISTINCT FROM archive_mode THEN RETURN false; END IF;
 entry:=target->'entries'->project_key;
 IF entry->>'payment' IS DISTINCT FROM 'รอส่งมอบงาน' OR NOT coalesce((entry->>'actual')::numeric >= 0 AND (entry->>'actual')::numeric < 100,false) THEN RETURN false; END IF;
 project:=target->'snapshots'->project_key;
 IF project IS NULL AND archive_mode THEN
  SELECT payload->'snapshots'->project_key INTO project FROM public.pn2_report_snapshots
   WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND pn2_report_snapshots.report_id=pn2_weekly_mobile_progress_target_v1.report_id;
 END IF;
 IF project IS NULL AND archive_mode THEN RETURN false; END IF;
 IF project IS NULL THEN SELECT p INTO project FROM jsonb_array_elements(document->'projects') p WHERE p->>'id'=project_key; END IF;
 RETURN coalesce(coalesce(nullif(project->>'originalEnd',''),project->>'end') ~ '^\d{4}-\d{2}-\d{2}$'
  AND coalesce(nullif(target->>'reference',''),target->>'end') ~ '^\d{4}-\d{2}-\d{2}$'
  AND nullif(coalesce(nullif(project->>'originalEnd',''),project->>'end'),'')::date IS NOT NULL
  AND nullif(coalesce(nullif(target->>'reference',''),target->>'end'),'')::date IS NOT NULL,false);
EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.pn2_weekly_mobile_progress_target_v1(jsonb,text,text,boolean) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.pn2_weekly_mobile_current_progress_v1(
 report_id text, contract_id text, entry jsonb, changes jsonb, expected_revision bigint, action text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET statement_timeout = '25s' AS $$
DECLARE document jsonb; current_revision bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('00000000-0000-0000-0000-000000000001',0));
 SELECT w.document,w.revision INTO document,current_revision FROM public.pn2_workspaces w
 WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid FOR UPDATE;
 IF document IS NULL OR expected_revision IS DISTINCT FROM current_revision THEN
  RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';
 END IF;
 IF NOT public.pn2_weekly_mobile_progress_target_v1(document,report_id,contract_id,false) THEN
  RAISE EXCEPTION 'แก้ผลงานได้เฉพาะรายการกำลังดำเนินการหรือหมดอายุสัญญา กรุณาเปิดข้อมูลล่าสุด';
 END IF;
 RETURN public.pn2_save_entry(report_id,contract_id,entry,changes,expected_revision,action);
END $$;
REVOKE ALL ON FUNCTION public.pn2_weekly_mobile_current_progress_v1(text,text,jsonb,jsonb,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_weekly_mobile_current_progress_v1(text,text,jsonb,jsonb,bigint,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.pn2_weekly_mobile_archive_progress_v1(
 report_id text, entries_patch jsonb, expected_revision bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET statement_timeout = '25s' AS $$
DECLARE
 workspace constant uuid := '00000000-0000-0000-0000-000000000001';
 before_doc jsonb; after_doc jsonb; target jsonb; project_key text; patch jsonb; result jsonb; current_revision bigint;
BEGIN
 IF jsonb_typeof(entries_patch) IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'รูปแบบการแก้ผลงานไม่ถูกต้อง';
 END IF;
 IF (SELECT count(1) FROM jsonb_each(entries_patch)) <> 1 THEN
  RAISE EXCEPTION 'แก้ไขผลงานได้ครั้งละหนึ่งสัญญา';
 END IF;
 SELECT e.key,e.value INTO project_key,patch FROM jsonb_each(entries_patch) e;
 IF jsonb_typeof(patch) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'รูปแบบการแก้ผลงานไม่ถูกต้อง';END IF;
 IF patch = '{}' OR EXISTS(SELECT 1 FROM jsonb_each(patch) e
    WHERE e.key NOT IN ('plan','weekly') OR CASE WHEN jsonb_typeof(e.value) = 'number'
    THEN (e.value #>> '{}')::numeric NOT BETWEEN 0 AND 100 ELSE true END) THEN
  RAISE EXCEPTION 'แก้ได้เฉพาะแผนสะสมและผลงานรายสัปดาห์ระหว่าง 0 ถึง 100';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(workspace::text,0));
 SELECT w.document,w.revision INTO before_doc,current_revision FROM public.pn2_workspaces w WHERE w.workspace_id=workspace FOR UPDATE;
 IF before_doc IS NULL OR expected_revision IS DISTINCT FROM current_revision THEN
  RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';
 END IF;
 SELECT r INTO target FROM jsonb_array_elements(before_doc->'reports') r WHERE r->>'id'=report_id;
 IF NOT public.pn2_weekly_mobile_progress_target_v1(before_doc,report_id,project_key,true) THEN
  RAISE EXCEPTION 'แก้ผลงานได้เฉพาะรายการกำลังดำเนินการหรือหมดอายุสัญญา กรุณาเปิดข้อมูลล่าสุด';
 END IF;

 -- Delegate the calculations to the existing transaction, then inspect authoritative
 -- workspace entries, not the client's capped recent history or a second read.
 result:=public.pn2_amend_report_delta(report_id,entries_patch,expected_revision);
 IF patch ? 'weekly' THEN
  SELECT w.document INTO after_doc FROM public.pn2_workspaces w WHERE w.workspace_id=workspace;
  IF EXISTS(
   SELECT 1 FROM jsonb_array_elements(before_doc->'reports') old_report
   LEFT JOIN jsonb_array_elements(after_doc->'reports') new_report ON new_report->>'id'=old_report->>'id'
   WHERE (old_report->>'end')::date>(target->>'end')::date
     AND old_report->'entries'->project_key->>'payment'='เบิกจ่ายแล้ว'
     AND (old_report->'entries'->project_key->>'weekly')::numeric
       IS DISTINCT FROM (new_report->'entries'->project_key->>'weekly')::numeric
  ) THEN
   -- Raising here rolls back the delegated save, projections, revision, and audit together.
   RAISE EXCEPTION 'บันทึกไม่ได้ เพราะจะเปลี่ยนเปอร์เซ็นต์ของสัปดาห์ที่เบิกจ่ายแล้ว กรุณาแก้เฉพาะแผนสะสม หรือคืนค่าผลงานรายสัปดาห์เดิม';
  END IF;
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pn2_load_weekly_mobile_archive_progress_v1() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pn2_weekly_mobile_archive_progress_v1(text,jsonb,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_weekly_mobile_archive_progress_v1() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pn2_weekly_mobile_archive_progress_v1(text,jsonb,bigint) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
