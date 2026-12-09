-- Candidate only: never run automatically or on live data. Retains stored import and audit records.
begin;
create schema pn_roadnet_private;
revoke all on schema pn_roadnet_private from public, anon, authenticated;

-- Existing canonical outputs/search and geometry remain available via restricted wrappers.
alter function public.pn2_highway_list_registry(text,text,boolean) set schema pn_roadnet_private;
alter function public.pn2_highway_list_segments(text,text,integer) set schema pn_roadnet_private;
revoke all on all functions in schema pn_roadnet_private from public, anon, authenticated;

revoke select on public.doh_highway_import_batches, public.doh_highway_import_rows,
  public.doh_highway_audit_log, public.doh_highway_row_segments from public, anon, authenticated;
-- These operations take only a batch ID/public app identity and return private source data.
-- Trusted existing owner access is unchanged; do not grant replacement write permissions here.
revoke execute on function public.pn2_highway_stage_import(jsonb),
  public.pn2_highway_commit_import(text), public.pn2_highway_discard_import(text)
  from public, anon, authenticated;

create function public.pn2_highway_list_registry(
  requested_province text default null,
  requested_query text default null,
  requested_include_inactive boolean default false
) returns jsonb language sql stable security definer
set search_path = pg_catalog, pg_temp set statement_timeout = '15s' as $fn$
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
$fn$;

create or replace function public.pn2_highway_list_import_batch(requested_batch_id text default null)
returns jsonb language sql stable security definer
set search_path = pg_catalog, pg_temp set statement_timeout = '15s' as $fn$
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
$fn$;

create function public.pn2_highway_list_segments(
  requested_section_id text default null,
  requested_kind text default 'pavement',
  requested_survey_year integer default null
) returns jsonb language sql stable security definer
set search_path = pg_catalog, pg_temp set statement_timeout = '15s' as $fn$
  with original as (
    select pn_roadnet_private.pn2_highway_list_segments(
      requested_section_id, requested_kind, requested_survey_year) as doc
  )
  select jsonb_build_object('kind',doc->'kind','section_id',doc->'section_id',
    'segments',coalesce((
      select jsonb_agg(seg - array['legal_reference','source_batch_id'] order by ordinal)
      from jsonb_array_elements(doc->'segments') with ordinality as x(seg,ordinal)
    ),'[]'::jsonb)) from original;
$fn$;

revoke all on function public.pn2_highway_list_registry(text,text,boolean),
  public.pn2_highway_list_import_batch(text), public.pn2_highway_list_segments(text,text,integer)
  from public, anon, authenticated;
grant execute on function public.pn2_highway_list_registry(text,text,boolean),
  public.pn2_highway_list_import_batch(text), public.pn2_highway_list_segments(text,text,integer)
  to anon, authenticated;

-- Fail closed if inherited or column-level privileges survive the direct revokes.
do $check$
declare who text; obj text;
begin
  foreach who in array array['anon','authenticated'] loop
    foreach obj in array array['doh_highway_import_batches','doh_highway_import_rows','doh_highway_audit_log','doh_highway_row_segments'] loop
      if has_any_column_privilege(who,'public.'||obj,'SELECT') then raise exception 'unexpected Roadnet direct SELECT'; end if;
    end loop;
    foreach obj in array array['pn2_highway_stage_import(jsonb)','pn2_highway_commit_import(text)','pn2_highway_discard_import(text)'] loop
      if has_function_privilege(who,'public.'||obj,'EXECUTE') then raise exception 'unexpected Roadnet write EXECUTE'; end if;
    end loop;
    if has_schema_privilege(who,'pn_roadnet_private','USAGE') then raise exception 'unexpected Roadnet helper schema USAGE'; end if;
  end loop;
end
$check$;
commit;
