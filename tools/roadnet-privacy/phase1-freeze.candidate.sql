-- PN Roadnet only. Apply after the exact reviewed Phase 2 approved-summary SQL.
-- Not an automatic migration; evaluate production separately before any use.
begin;
revoke execute on function public.pn2_highway_upsert_route(jsonb),
  public.pn2_highway_upsert_control_section(jsonb),
  public.pn2_highway_toggle_active(text,text,boolean)
  from public, anon, authenticated;

create function public.pn2_roadnet_readonly_release_compatibility()
returns jsonb
language sql stable security invoker
set search_path = pg_catalog, pg_temp
as $status$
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
    ('public.pn2_highway_list_segments(text,text,integer)','1872f0bd2bf5fa8d075d103f0a8dc351')),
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
$status$;

revoke all on function public.pn2_roadnet_readonly_release_compatibility()
  from public, anon, authenticated;
grant execute on function public.pn2_roadnet_readonly_release_compatibility()
  to anon, authenticated;

do $preflight$
begin
  if public.pn2_roadnet_readonly_release_compatibility()->'read_only_ready' is distinct from 'true'::jsonb then
    raise exception 'PN Roadnet read-only release contract mismatch; no access changes committed';
  end if;
end;
$preflight$;
commit;
