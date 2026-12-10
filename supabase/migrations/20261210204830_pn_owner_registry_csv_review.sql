-- Additive private owner-reviewed highway registry CSV; independent of ledger imports.
begin;
create table if not exists pn_site_owner_private.registry_csv_review (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 entries jsonb not null,
 result jsonb
);
alter table pn_site_owner_private.registry_csv_review enable row level security;
revoke all on pn_site_owner_private.registry_csv_review from public, anon, authenticated;

create or replace function pn_site_owner_private.registry_csv_current(p_row jsonb)
returns jsonb language plpgsql stable set search_path='' as $f$
declare
 w constant uuid := '00000000-0000-0000-0000-000000000001';
 rt public.doh_highway_routes;
 sec public.doh_highway_control_sections;
 n integer;
begin
 select count(*) into n from public.doh_highway_routes r
 where r.workspace_id=w and r.network_owner_code='DOH'
   and ltrim(r.route_code,'0')=ltrim(p_row->>'route_code','0');
 if n>1 then raise exception 'registry_csv_ambiguous_route'; end if;
 if n=1 then
  select r.* into rt from public.doh_highway_routes r
  where r.workspace_id=w and r.network_owner_code='DOH'
    and ltrim(r.route_code,'0')=ltrim(p_row->>'route_code','0');
  select count(*) into n from public.doh_highway_control_sections s
  where s.workspace_id=w and s.route_id=rt.id
    and ltrim(s.section_code,'0')=ltrim(p_row->>'section_code','0')
    and s.km_start_m=(p_row->>'km_start_m')::integer and s.km_end_m=(p_row->>'km_end_m')::integer;
  if n>1 then raise exception 'registry_csv_ambiguous_section'; end if;
  if n=1 then
   select s.* into sec from public.doh_highway_control_sections s
   where s.workspace_id=w and s.route_id=rt.id
     and ltrim(s.section_code,'0')=ltrim(p_row->>'section_code','0')
     and s.km_start_m=(p_row->>'km_start_m')::integer and s.km_end_m=(p_row->>'km_end_m')::integer;
  elsif exists(select 1 from public.doh_highway_control_sections s
   where s.workspace_id=w and s.route_id=rt.id
     and ltrim(s.section_code,'0')=ltrim(p_row->>'section_code','0')
     and s.km_start_m<(p_row->>'km_end_m')::integer and s.km_end_m>(p_row->>'km_start_m')::integer) then
   raise exception 'registry_csv_overlapping_section';
  end if;
 end if;
 return jsonb_build_object('route',case when rt.id is null then null else to_jsonb(rt) end,
  'section',case when sec.id is null then null else to_jsonb(sec)-'reference_geom' end);
end;
$f$;
revoke all on function pn_site_owner_private.registry_csv_current(jsonb) from public, anon, authenticated;

create or replace function pn_site_owner_private.review_registry_csv(p_rows jsonb)
returns jsonb language plpgsql set search_path='' as $f$
declare
 w constant uuid := '00000000-0000-0000-0000-000000000001';
 item jsonb; row_data jsonb; prior jsonb; changes jsonb; section_before jsonb;
 reviewed jsonb := '[]'; preview jsonb := '[]'; seen jsonb := '{}';
 key text; stage_id uuid; total integer; dup integer := 0;
 start_m integer; end_m integer; code text; sec text; name text; district text; proclamation text;
 status text;
begin
 if public.pn2_site_owner_access() is distinct from true then raise exception 'owner_required' using errcode='42501'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'registry_csv_invalid_rows'; end if;
 total:=jsonb_array_length(p_rows);
 if total not between 1 and 250 or octet_length(p_rows::text)>275000 then raise exception 'registry_csv_size'; end if;
 perform pg_advisory_xact_lock(hashtextextended(w::text||':highway',0));
 for item in select value from jsonb_array_elements(p_rows) loop
  if jsonb_typeof(item) is distinct from 'object' or
     (item - array['route_code','section_code','section_name','km_start_m','km_end_m','district_code','valid_from'])<>'{}'::jsonb
     or jsonb_typeof(item->'route_code') is distinct from 'string'
     or jsonb_typeof(item->'section_code') is distinct from 'string'
     or jsonb_typeof(item->'section_name') is distinct from 'string'
     or jsonb_typeof(item->'km_start_m') is distinct from 'number'
     or jsonb_typeof(item->'km_end_m') is distinct from 'number'
     or coalesce(jsonb_typeof(item->'district_code'),'null') not in ('null','string')
     or coalesce(jsonb_typeof(item->'valid_from'),'null') not in ('null','string')
  then raise exception 'registry_csv_invalid_row'; end if;
  code:=btrim(item->>'route_code'); sec:=btrim(item->>'section_code');
  name:=btrim(item->>'section_name'); district:=nullif(btrim(item->>'district_code'),'');
  proclamation:=nullif(btrim(item->>'valid_from'),'');
  if code!~'^[0-9]{1,8}$' or code~'^0+$' or sec!~'^[0-9]{1,8}$'
     or char_length(name) not between 1 and 250 or coalesce(char_length(district),0)>24
     or (item->>'km_start_m')!~'^[0-9]{1,9}$' or (item->>'km_end_m')!~'^[0-9]{1,9}$'
     or (proclamation is not null and proclamation!~'^\d{4}-\d{2}-\d{2}$')
  then raise exception 'registry_csv_invalid_row'; end if;
  start_m:=(item->>'km_start_m')::integer; end_m:=(item->>'km_end_m')::integer;
  if end_m<=start_m then raise exception 'registry_csv_invalid_range'; end if;
  if proclamation is not null then proclamation:=((proclamation)::date)::text; end if;
  code:=lpad(ltrim(code,'0'),greatest(4,length(ltrim(code,'0'))),'0');
  sec:=lpad(ltrim(sec,'0'),greatest(4,length(ltrim(sec,'0'))),'0');
  changes:=jsonb_strip_nulls(jsonb_build_object('section_name',name,'district_code',district,'valid_from',proclamation));
  row_data:=jsonb_build_object('route_code',code,'section_code',sec,'km_start_m',start_m,'km_end_m',end_m)||changes;
  key:=concat_ws('|',code,sec,start_m,end_m);
  if seen ? key then
   if (seen->key) is distinct from row_data then raise exception 'registry_csv_conflicting_duplicate'; end if;
   dup:=dup+1; continue;
  end if;
  if exists(select 1 from jsonb_each(seen) v where v.value->>'route_code'=code and v.value->>'section_code'=sec
        and (v.value->>'km_start_m')::integer<end_m and (v.value->>'km_end_m')::integer>start_m)
  then raise exception 'registry_csv_overlapping_input'; end if;
  seen:=seen||jsonb_build_object(key,row_data);
  prior:=pn_site_owner_private.registry_csv_current(row_data);
  section_before:=case when jsonb_typeof(prior->'section')='object' then prior->'section' else null end;
  if section_before is not null and proclamation is not null and section_before->>'valid_to' is not null
     and proclamation::date>(section_before->>'valid_to')::date
  then raise exception 'registry_csv_invalid_validity'; end if;
  status:=case when section_before is null then 'new' when section_before @> changes then 'unchanged' else 'changed' end;
  reviewed:=reviewed||jsonb_build_array(jsonb_build_object('row',row_data,'changes',changes,'status',status,'before',prior));
  preview:=preview||jsonb_build_array(jsonb_build_object('route_code',code,'section_code',sec,'km_start_m',start_m,'km_end_m',end_m,
     'status',status,'new_route',jsonb_typeof(prior->'route')='null',
     'before',(select jsonb_object_agg(k,section_before->k) from jsonb_object_keys(changes) as kk(k)), 'after',changes));
 end loop;
 delete from pn_site_owner_private.registry_csv_review
  where owner_id=auth.uid() and ((result is null and created_at<now()-interval '15 minutes') or created_at<now()-interval '7 days');
 if (select count(*) from pn_site_owner_private.registry_csv_review where owner_id=auth.uid() and result is null)>=10
 then raise exception 'registry_csv_too_many_open_reviews'; end if;
 insert into pn_site_owner_private.registry_csv_review(owner_id,entries)
 values(auth.uid(),jsonb_build_object('reviewed',reviewed,'duplicates',dup)) returning id into stage_id;
 return jsonb_build_object('review_id',stage_id,'expires_at',now()+interval '15 minutes','rows',preview,'duplicates',dup);
end;
$f$;
revoke all on function pn_site_owner_private.review_registry_csv(jsonb) from public, anon, authenticated;

create or replace function pn_site_owner_private.confirm_registry_csv(p_id uuid)
returns jsonb language plpgsql set search_path='' as $f$
declare
 w constant uuid := '00000000-0000-0000-0000-000000000001';
 staged pn_site_owner_private.registry_csv_review;
 item jsonb; row_data jsonb; route_code text; route_id text; rt jsonb; sec jsonb; payload jsonb;
 added integer:=0; changed integer:=0; skipped integer:=0; routes integer:=0; outcome jsonb;
begin
 if public.pn2_site_owner_access() is distinct from true then raise exception 'owner_required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(w::text||':highway',0));
 select * into staged from pn_site_owner_private.registry_csv_review
 where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'registry_csv_review_not_found'; end if;
 if staged.result is not null then return staged.result; end if;
 if staged.created_at<now()-interval '15 minutes' then raise exception 'registry_csv_review_expired'; end if;
 for item in select value from jsonb_array_elements(staged.entries->'reviewed') loop
  if pn_site_owner_private.registry_csv_current(item->'row') is distinct from item->'before'
  then raise exception 'registry_csv_review_stale'; end if;
 end loop;
 for item in select value from jsonb_array_elements(staged.entries->'reviewed') loop
  if item->>'status'='unchanged' then skipped:=skipped+1; continue; end if;
  row_data:=item->'row'; route_code:=row_data->>'route_code';
  rt:=pn_site_owner_private.registry_csv_current(row_data)->'route';
  route_id:=rt->>'id'; sec:=item->'before'->'section';
  if route_id is null then
   rt:=public.pn2_highway_upsert_route(jsonb_build_object('route_code',route_code,'network_owner_code','DOH',
    'official_name','ทางหลวงแผ่นดินหมายเลข '||route_code,'source_system','doh_roadnet','import_batch_id',p_id));
   route_id:=rt->'route'->>'id';
   if route_id is null then raise exception 'registry_csv_route_save_failed'; end if;
   routes:=routes+1;
  end if;
  if jsonb_typeof(sec)='object' then
   payload:=sec||(item->'changes');
   changed:=changed+1;
  else
   payload:=(row_data-'route_code')||jsonb_build_object('route_id',route_id,'source_system','doh_roadnet');
   added:=added+1;
  end if;
  perform public.pn2_highway_upsert_control_section(payload||jsonb_build_object('import_batch_id',p_id));
 end loop;
 outcome:=jsonb_build_object('review_id',p_id,'added',added,'changed',changed,'unchanged',skipped,
   'duplicates',staged.entries->'duplicates','routes_added',routes);
 update pn_site_owner_private.registry_csv_review set result=outcome,entries='{}'::jsonb where id=p_id;
 return outcome;
end;
$f$;
revoke all on function pn_site_owner_private.confirm_registry_csv(uuid) from public, anon, authenticated;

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
  WHEN 'pn2_highway_registry_csv_status' THEN
   IF p_arguments <> '{}'::jsonb THEN RAISE EXCEPTION 'invalid_registry_csv_args'; END IF;
   RETURN jsonb_build_object('contract','pn_registry_csv_v1','ready',
    to_regclass('pn_site_owner_private.registry_csv_review') is not null
    and to_regprocedure('pn_site_owner_private.review_registry_csv(jsonb)') is not null
    and to_regprocedure('pn_site_owner_private.confirm_registry_csv(uuid)') is not null);
  WHEN 'pn2_highway_review_registry_csv' THEN
   IF p_arguments-ARRAY['rows'] <> '{}'::jsonb THEN RAISE EXCEPTION 'invalid_registry_csv_args'; END IF;
   RETURN pn_site_owner_private.review_registry_csv(p_arguments->'rows');
  WHEN 'pn2_highway_confirm_registry_csv' THEN
   IF p_arguments-ARRAY['review_id'] <> '{}'::jsonb OR jsonb_typeof(p_arguments->'review_id') IS DISTINCT FROM 'string'
   THEN RAISE EXCEPTION 'invalid_registry_csv_args'; END IF;
   RETURN pn_site_owner_private.confirm_registry_csv((p_arguments->>'review_id')::uuid);
  ELSE
   RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='unsupported_owner_action';
 END CASE;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pn2_site_owner_write(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pn2_site_owner_write(text,jsonb) TO authenticated;
notify pgrst, 'reload schema';
commit;
