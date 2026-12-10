-- Staged only; install after access-v1.sql in a private test project first.
-- Existing grants and original functions remain unchanged until cutover.
BEGIN;
CREATE OR REPLACE FUNCTION public.pn2_site_owner_write(p_action text,p_arguments jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $fn$
BEGIN
 IF public.pn2_site_owner_access() IS DISTINCT FROM true THEN
  RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='owner_required';
 END IF;
 IF jsonb_typeof(p_arguments) IS DISTINCT FROM 'object' OR
    p_arguments ?| ARRAY['workspace_id','workspaceId','role','actor','__proto__','constructor'] THEN
  RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='invalid_owner_arguments';
 END IF;
 CASE p_action
  WHEN 'pn2_patch_workspace' THEN
   RETURN public.pn2_patch_workspace(p_arguments->'changes',(p_arguments->>'expected_revision')::bigint,p_arguments->>'action');
  WHEN 'pn2_save_workspace' THEN
   RETURN public.pn2_save_workspace(p_arguments->'payload',(p_arguments->>'expected_revision')::bigint);
  WHEN 'pn2_save_entry' THEN
   RETURN public.pn2_save_entry(p_arguments->>'report_id',p_arguments->>'contract_id',p_arguments->'entry',p_arguments->'changes',(p_arguments->>'expected_revision')::bigint,p_arguments->>'action');
  WHEN 'pn2_amend_report_delta' THEN
   RETURN public.pn2_amend_report_delta(p_arguments->>'report_id',p_arguments->'entries_patch',(p_arguments->>'expected_revision')::bigint);
  WHEN 'pn2_import_workspace' THEN
   RETURN public.pn2_import_workspace(p_arguments->'payload',(p_arguments->>'expected_revision')::bigint,p_arguments->'source');
  WHEN 'pn2_import_changes' THEN
   RETURN public.pn2_import_changes(p_arguments->'changes',(p_arguments->>'expected_revision')::bigint,p_arguments->'source');
  WHEN 'pn2_highway_upsert_route' THEN
   RETURN public.pn2_highway_upsert_route(p_arguments->'payload');
  WHEN 'pn2_highway_upsert_control_section' THEN
   RETURN public.pn2_highway_upsert_control_section(p_arguments->'payload');
  WHEN 'pn2_highway_toggle_active' THEN
   IF COALESCE(p_arguments->>'entity_kind','') NOT IN ('route','section') OR
      jsonb_typeof(p_arguments->'next_active') IS DISTINCT FROM 'boolean' OR
      nullif(p_arguments->>'target_id','') IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='invalid_highway_target';
   END IF;
   RETURN public.pn2_highway_toggle_active(p_arguments->>'entity_kind',p_arguments->>'target_id',(p_arguments->>'next_active')::boolean);
  WHEN 'pn2_highway_stage_import' THEN
   RETURN public.pn2_highway_stage_import(p_arguments->'payload');
  WHEN 'pn2_highway_commit_import' THEN
   RETURN public.pn2_highway_commit_import(p_arguments->>'requested_batch_id');
  WHEN 'pn2_highway_discard_import' THEN
   RETURN public.pn2_highway_discard_import(p_arguments->>'requested_batch_id');
  ELSE
   RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='unsupported_owner_action';
 END CASE;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pn2_site_owner_write(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pn2_site_owner_write(text,jsonb) TO authenticated;
notify pgrst, 'reload schema';
commit;
