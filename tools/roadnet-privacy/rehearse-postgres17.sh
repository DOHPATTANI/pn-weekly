#!/usr/bin/env bash
# Isolated CI only. No URLs, secrets, managed project or persisted volumes.
set -euo pipefail
name="pn-roadnet-privacy-${RANDOM}-$$"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
docker run --detach --name "$name" --network none --env POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine >/dev/null
for attempt in {1..60}; do
  if docker exec "$name" pg_isready -q --host 127.0.0.1 --username postgres; then break; fi
  sleep 1
done
psql() { docker exec -i "$name" psql -X -v ON_ERROR_STOP=1 -U postgres "$@"; }
psql -Atc "select current_setting('server_version_num')::int between 170000 and 179999" | grep -qx t
psql -c 'create role anon nologin; create role authenticated nologin;'
psql -c 'create database privacy_drift;'
for database in postgres privacy_drift; do
  psql -d "$database" < supabase/migrations/20261208112158_highway_registry.sql
  psql -d "$database" < supabase/migrations/20261208130338_highway_phase2.sql
done
psql <<'SQL'
      insert into public.doh_highway_routes(id,route_code,official_name) values ('route','0042','Fixture');
      insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m)
        values ('section','route','0201','Fixture section',100,200);
      insert into public.doh_highway_import_batches(id,kind,file_name,file_sha256,row_count)
        values ('batch','row_csv','PRIVATE_SENTINEL_DO_NOT_DISPLAY.csv',repeat('a',64),1);
      insert into public.doh_highway_import_rows(batch_id,row_no,raw,normalized,errors,warnings)
        values ('batch',1,'{"officer":"PRIVATE_SENTINEL_DO_NOT_DISPLAY"}',
          '{"km_start_m":100,"km_end_m":150,"side":"both","legal_reference":"PRIVATE_SENTINEL_DO_NOT_DISPLAY","unapproved":"PRIVATE_SENTINEL_DO_NOT_DISPLAY"}',
          '["PRIVATE_SENTINEL_DO_NOT_DISPLAY"]','["PRIVATE_SENTINEL_DO_NOT_DISPLAY"]');
      insert into public.doh_highway_row_segments(id,section_id,km_start_m,km_end_m,legal_reference,
        row_width_left_m,row_width_right_m,source_batch_id)
        values('row','section',100,150,'PRIVATE_SENTINEL_DO_NOT_DISPLAY',8,9,'batch');
      insert into public.doh_highway_audit_log(entity_kind,entity_id,action,before_doc,after_doc)
        values('section','section','update','{"old_note":"PRIVATE_SENTINEL_DO_NOT_DISPLAY"}','{"new_note":"PRIVATE_SENTINEL_DO_NOT_DISPLAY"}');
SQL
psql < tools/roadnet-privacy/read-only.candidate.sql
psql <<'SQL'
create function pg_temp.check_shared() returns void language plpgsql as $test$
declare registry jsonb; detail jsonb; batches jsonb; segments jsonb; relation_name text; writer text;
begin
  registry := public.pn2_highway_list_registry();
  detail := public.pn2_highway_list_import_batch('batch');
  batches := public.pn2_highway_list_import_batch();
  segments := public.pn2_highway_list_segments('section','row');
  if (registry #>> '{routes,0,route_code}' = '0042'
    and registry #>> '{sections,0,section_code}' = '0201'
    and exists (select from jsonb_array_elements(registry->'audit') x where x->>'entity_id' = 'section' and x->>'action' = 'update')
    and detail #> '{rows,0,normalized}' = '{"km_start_m":100,"km_end_m":150,"side":"both"}'::jsonb
    and batches #>> '{batches,0,row_count}' = '1'
    and (segments #>> '{segments,0,row_width_left_m}')::numeric = 8) is not true then
    raise exception 'shared output contract changed: route %, section %, audit update %, normalized %, count %, width %',
      registry #>> '{routes,0,route_code}', registry #>> '{sections,0,section_code}',
      exists (select from jsonb_array_elements(registry->'audit') x where x->>'entity_id' = 'section' and x->>'action' = 'update'),
      detail #> '{rows,0,normalized}', batches #>> '{batches,0,row_count}', segments #>> '{segments,0,row_width_left_m}';
  end if;
  if jsonb_build_array(registry,detail,batches,segments)::text like '%PRIVATE_SENTINEL_DO_NOT_DISPLAY%'
     or exists (select from jsonb_array_elements(registry->'audit') x where x ?| array['before_doc','after_doc'])
     or (detail #> '{rows,0}') ? 'raw'
     or (batches #> '{batches,0}') ?| array['file_name','file_sha256']
     or (segments #> '{segments,0}') ?| array['legal_reference','source_batch_id'] then
    raise exception 'unexpected private content in shared output';
  end if;
  foreach relation_name in array array['doh_highway_import_batches','doh_highway_import_rows','doh_highway_audit_log','doh_highway_row_segments'] loop
    if has_any_column_privilege(current_user, 'public.'||relation_name,'SELECT') then raise exception 'direct privilege present'; end if;
    begin
      execute format('select 1 from public.%I limit 0', relation_name);
      raise exception 'direct table read succeeded';
    exception when insufficient_privilege then null;
    end;
  end loop;
  foreach writer in array array['pn2_highway_stage_import(jsonb)','pn2_highway_commit_import(text)','pn2_highway_discard_import(text)'] loop
    if has_function_privilege(current_user, 'public.'||writer,'EXECUTE') then raise exception 'write privilege present'; end if;
  end loop;
  if has_schema_privilege(current_user,'pn_roadnet_private','USAGE')
    or exists (select from pg_proc p join pg_namespace n on p.pronamespace=n.oid
       where n.nspname='pn_roadnet_private' and has_function_privilege(current_user,p.oid,'EXECUTE'))
    then raise exception 'private helper privilege present';
  end if;
end
$test$;
set role anon; select pg_temp.check_shared(); reset role;
set role authenticated; select pg_temp.check_shared(); reset role;
do $test$
begin
  if (select raw->>'officer' from public.doh_highway_import_rows where batch_id='batch') is distinct from 'PRIVATE_SENTINEL_DO_NOT_DISPLAY'
     or (select before_doc->>'old_note' from public.doh_highway_audit_log where entity_id='section') is distinct from 'PRIVATE_SENTINEL_DO_NOT_DISPLAY'
     or (select legal_reference from public.doh_highway_row_segments where id='row') is distinct from 'PRIVATE_SENTINEL_DO_NOT_DISPLAY' then
    raise exception 'retained source data changed';
  end if;
end
$test$;
SQL
psql -d privacy_drift -c 'create role roadnet_fixture_shadow; grant roadnet_fixture_shadow to anon; grant select(raw) on public.doh_highway_import_rows to roadnet_fixture_shadow'
if result="$(psql -d privacy_drift < tools/roadnet-privacy/read-only.candidate.sql 2>&1)"; then
  echo "Candidate did not reject privilege drift" >&2; exit 1
fi
grep -q 'unexpected Roadnet direct SELECT' <<< "$result"
psql -d privacy_drift -Atc "select to_regnamespace('pn_roadnet_private') is null and has_function_privilege('anon','public.pn2_highway_stage_import(jsonb)','EXECUTE')" | grep -qx t
echo "PostgreSQL 17 synthetic checks passed (shared reads, private denial, role drift, atomic rollback)"

# Continue from the successfully installed exact Phase 2 boundary.
psql -c "create role roadnet_fixture_phase1_shadow; grant roadnet_fixture_phase1_shadow to authenticated;
  grant execute on function public.pn2_highway_upsert_route(jsonb) to roadnet_fixture_phase1_shadow"
if result="$(psql < tools/roadnet-privacy/phase1-freeze.candidate.sql 2>&1)"; then
  echo "Phase 1 freeze accepted an inherited write privilege" >&2; exit 1
fi
grep -q 'PN Roadnet read-only release contract mismatch' <<< "$result"
psql -Atc "select to_regprocedure('public.pn2_roadnet_readonly_release_compatibility()') is null
  and has_function_privilege('anon','public.pn2_highway_toggle_active(text,text,boolean)','EXECUTE')" | grep -qx t
psql -c "revoke execute on function public.pn2_highway_upsert_route(jsonb) from roadnet_fixture_phase1_shadow"
psql < tools/roadnet-privacy/phase1-freeze.candidate.sql
for role in anon authenticated; do
  psql -Atc "set role $role; select public.pn2_roadnet_readonly_release_compatibility() =
    '{\"contract_version\":1,\"registry_writes_blocked\":true,\"phase2_writes_blocked\":true,\"shared_read_summaries_safe\":true,\"read_only_ready\":true}'::jsonb" | grep -qx t
done
psql -Atc "select has_function_privilege(current_user,'public.pn2_highway_upsert_route(jsonb)','EXECUTE')
  and has_function_privilege(current_user,'public.pn2_highway_upsert_control_section(jsonb)','EXECUTE')
  and has_function_privilege(current_user,'public.pn2_highway_toggle_active(text,text,boolean)','EXECUTE')
  and exists(select from public.doh_highway_routes where id='route')
  and exists(select from public.doh_highway_control_sections where id='section')" | grep -qx t
psql <<'SQL'
grant update(official_name) on public.doh_highway_routes to roadnet_fixture_phase1_shadow;
do $test$
begin
  if (public.pn2_roadnet_readonly_release_compatibility() ->> 'registry_writes_blocked') is distinct from 'false' then
    raise exception 'phase 1 status accepted direct column-write drift';
  end if;
end
$test$;
revoke update(official_name) on public.doh_highway_routes from roadnet_fixture_phase1_shadow;
alter function public.pn2_highway_list_segments(text,text,integer) reset statement_timeout;
do $test$
begin
  if (public.pn2_roadnet_readonly_release_compatibility() ->> 'shared_read_summaries_safe') is distinct from 'false' then
    raise exception 'phase 1 status accepted changed Phase 2 wrapper settings';
  end if;
end
$test$;
SQL
echo "PostgreSQL 17 Phase 1 follow-up checks passed (owner preserved, shared status, inherited writer drift, atomic rollback)"
