-- Disposable baseline reproducing the reviewed public read-only facade. No production data.
CREATE SCHEMA pn_roadnet_private;
REVOKE ALL ON SCHEMA pn_roadnet_private FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.pn2_highway_list_registry(text,text,boolean) SET SCHEMA pn_roadnet_private;
ALTER FUNCTION public.pn2_highway_list_segments(text,text,integer) SET SCHEMA pn_roadnet_private;
REVOKE ALL ON FUNCTION pn_roadnet_private.pn2_highway_list_registry(text,text,boolean),pn_roadnet_private.pn2_highway_list_segments(text,text,integer) FROM PUBLIC,anon,authenticated;
REVOKE EXECUTE ON FUNCTION public.pn2_highway_upsert_route(jsonb), public.pn2_highway_upsert_control_section(jsonb),public.pn2_highway_toggle_active(text,text,boolean),public.pn2_highway_stage_import(jsonb),public.pn2_highway_commit_import(text),public.pn2_highway_discard_import(text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON TABLE public.doh_highway_import_batches,public.doh_highway_import_rows,public.doh_highway_audit_log,public.doh_highway_row_segments FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pn2_highway_list_import_batch(requested_batch_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
  with scoped as (
    select b.id, b.kind, b.status, b.row_count, b.error_count, b.warning_count,
      b.committed_count, b.skipped_count, b.created_at, b.committed_at, b.discarded_at
    from public.doh_highway_import_batches b
    where b.workspace_id = '00000000-0000-0000-0000-000000000001'::uuid
      and (nullif(btrim(requested_batch_id),'') is null or b.id=btrim(requested_batch_id))
    order by b.created_at desc, b.id desc
    limit 25
  ), rows_safe as (
    select r.id, r.row_no,
      jsonb_strip_nulls(jsonb_build_object(
        'km_start_m', case when jsonb_typeof(r.normalized->'km_start_m')='number' then r.normalized->'km_start_m' end,
        'km_end_m', case when jsonb_typeof(r.normalized->'km_end_m')='number' then r.normalized->'km_end_m' end,
        'side', case when r.normalized->>'side' in ('left','right','both') then r.normalized->'side' end
      )) as normalized,
      case when jsonb_array_length(r.errors)>0 then '["ตรวจข้อมูลต้นฉบับอีกครั้ง"]'::jsonb else '[]'::jsonb end as errors,
      case when jsonb_array_length(r.warnings)>0 then '["รายการนี้มีคำเตือน"]'::jsonb else '[]'::jsonb end as warnings
    from public.doh_highway_import_rows r
    join scoped b on b.id=r.batch_id
    where nullif(btrim(requested_batch_id),'') is not null
      and r.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
  )
  select case when nullif(btrim(requested_batch_id),'') is null
    then jsonb_build_object('batch',null,'rows','[]'::jsonb,'batches',
      coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id desc) from scoped b),'[]'::jsonb))
    else jsonb_build_object('batch',(select to_jsonb(b) from scoped b),
      'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.row_no) from rows_safe r),'[]'::jsonb))
    end;
$function$;
CREATE OR REPLACE FUNCTION public.pn2_highway_list_registry(requested_province text DEFAULT NULL::text, requested_query text DEFAULT NULL::text, requested_include_inactive boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
  with original as (
    select pn_roadnet_private.pn2_highway_list_registry(
      requested_province, requested_query, requested_include_inactive) as doc
  )
  select jsonb_build_object(
    'routes', doc->'routes', 'sections', doc->'sections',
    'audit', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a->'id', 'entity_kind', a->'entity_kind', 'entity_id', a->'entity_id',
        'action', a->'action', 'changed_at', a->'changed_at'
      ) order by ordinal)
      from jsonb_array_elements(doc->'audit') with ordinality as x(a,ordinal)
    ), '[]'::jsonb)
  ) from original;
$function$;
CREATE OR REPLACE FUNCTION public.pn2_highway_list_segments(requested_section_id text DEFAULT NULL::text, requested_kind text DEFAULT 'pavement'::text, requested_survey_year integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
  with original as (
    select pn_roadnet_private.pn2_highway_list_segments(
      requested_section_id, requested_kind, requested_survey_year) as doc
  )
  select jsonb_build_object('kind',doc->'kind','section_id',doc->'section_id',
    'segments',coalesce((
      select jsonb_agg((seg - array['legal_reference','source_batch_id'])
        || jsonb_strip_nulls(jsonb_build_object('tambon_name',names.tambon_name,'amphoe_name',names.amphoe_name)) order by ordinal)
      from jsonb_array_elements(doc->'segments') with ordinality as x(seg,ordinal)
      left join lateral (
        select min(v.tambon_name) as tambon_name, min(v.amphoe_name) as amphoe_name
        from (
          select distinct
            nullif(nullif(left(btrim(i.normalized->>'tambon_name'),100),''),'-') as tambon_name,
            nullif(nullif(left(btrim(i.normalized->>'amphoe_name'),100),''),'-') as amphoe_name
          from public.doh_highway_import_rows i
          join public.doh_highway_import_batches b
            on b.workspace_id=i.workspace_id and b.id=i.batch_id
           and b.status='committed' and b.kind='pavement_xml'
          where doc->>'kind'='pavement'
            and i.workspace_id=nullif(seg->>'workspace_id','')::uuid
            and i.batch_id=seg->>'source_batch_id'
            and i.target_id=seg->>'id'
            and i.normalized->>'section_id'=seg->>'section_id'
            and i.normalized->>'km_start_m'=seg->>'km_start_m'
            and i.normalized->>'km_end_m'=seg->>'km_end_m'
            and i.normalized->>'survey_year'=seg->>'survey_year'
            and i.normalized->>'side'=seg->>'side'
            and i.normalized->>'lane'=seg->>'lane'
        ) v
        having count(*)=1
      ) names on true
    ),'[]'::jsonb)) from original;
$function$;
CREATE OR REPLACE FUNCTION public.pn2_roadnet_readonly_release_compatibility()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
  with shared(role_oid) as (values (to_regrole('anon')), (to_regrole('authenticated'))),
  reg_writers(sig) as (values
    ('public.pn2_highway_upsert_route(jsonb)'),
    ('public.pn2_highway_upsert_control_section(jsonb)'),
    ('public.pn2_highway_toggle_active(text,text,boolean)')),
  import_writers(sig) as (values
    ('public.pn2_highway_stage_import(jsonb)'),
    ('public.pn2_highway_commit_import(text)'),
    ('public.pn2_highway_discard_import(text)')),
  reg_tables(rel) as (values ('public.doh_highway_routes'), ('public.doh_highway_control_sections')),
  import_tables(rel, private_read) as (values
    ('public.doh_highway_import_batches',true), ('public.doh_highway_import_rows',true),
    ('public.doh_highway_audit_log',true), ('public.doh_highway_row_segments',true),
    ('public.doh_highway_pavement_segments',false)),
  wrappers(sig, source_md5) as (values
    ('public.pn2_highway_list_registry(text,text,boolean)','e7df0e3bd7ca981e950ba67d7feb484d'),
    ('public.pn2_highway_list_import_batch(text)','eeff9d916aa178e085bc0d6b578059f4'),
    ('public.pn2_highway_list_segments(text,text,integer)','2e967147194a26ff22ec659b3daaa2f9')),
  private_helpers(fn, args) as (values
    ('pn2_highway_list_registry','text, text, boolean'),
    ('pn2_highway_list_segments','text, text, integer')),
  registry as (
    select
      (select bool_and(has_function_privilege(role_oid,to_regprocedure(sig),'EXECUTE') is false)
       from shared cross join reg_writers)
      and (select bool_and(
        has_any_column_privilege(role_oid,to_regclass(rel),'INSERT, UPDATE') is false
        and has_table_privilege(role_oid,to_regclass(rel),'DELETE, TRUNCATE') is false)
        from shared cross join reg_tables) as ready
  ), imports as (
    select
      (select bool_and(has_function_privilege(role_oid,to_regprocedure(sig),'EXECUTE') is false)
       from shared cross join import_writers)
      and (select bool_and(
        has_any_column_privilege(role_oid,to_regclass(rel),'INSERT, UPDATE') is false
        and has_table_privilege(role_oid,to_regclass(rel),'DELETE, TRUNCATE') is false)
        from shared cross join import_tables) as ready
  ), reads as (
    select
      (select bool_and(
        has_function_privilege(role_oid,p.oid,'EXECUTE') is true
        and coalesce(p.prosecdef and p.provolatile='s'
          and p.proconfig @> array['search_path=pg_catalog, pg_temp','statement_timeout=15s']
          and md5(p.prosrc)=w.source_md5, false))
        from shared cross join wrappers w left join pg_proc p on p.oid=to_regprocedure(w.sig))
      and (select bool_and(
        has_any_column_privilege(role_oid,to_regclass(rel),'SELECT') is false)
        from shared cross join import_tables where private_read)
      and (select bool_and(
        has_schema_privilege(role_oid,to_regnamespace('pn_roadnet_private'),'USAGE') is false)
        from shared)
      and (select bool_and(
        has_function_privilege(role_oid,p.oid,'EXECUTE') is false)
        from shared cross join private_helpers h
        left join pg_proc p on p.pronamespace=to_regnamespace('pn_roadnet_private')
          and p.proname=h.fn and oidvectortypes(p.proargtypes)=h.args) as ready
  )
  select jsonb_build_object('contract_version',1,
    'registry_writes_blocked',registry.ready,
    'phase2_writes_blocked',imports.ready,
    'shared_read_summaries_safe',reads.ready,
    'read_only_ready',registry.ready and imports.ready and reads.ready)
  from registry cross join imports cross join reads;
$function$;

GRANT EXECUTE ON FUNCTION public.pn2_highway_list_registry(text,text,boolean),public.pn2_highway_list_import_batch(text),public.pn2_highway_list_segments(text,text,integer),public.pn2_roadnet_readonly_release_compatibility() TO anon,authenticated;
