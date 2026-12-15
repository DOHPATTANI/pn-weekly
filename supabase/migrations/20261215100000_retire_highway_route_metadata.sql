-- Retire four route-only columns. Keep primary IDs, links, section dates and geometry.
-- The profile remains shared-open for existing RPCs; production-only signed-owner pilot gates remain unchanged.
begin;
set local lock_timeout = '5s';
lock table public.doh_highway_routes in access exclusive mode;

do $guard$
declare
  retired_columns constant text[] := array['network_owner_code','highway_class','valid_from','valid_to'];
  columns_left integer;
  pilot_present boolean := to_regprocedure('public.pn2_owner_csv_snapshot(text,text,text)') is not null or exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='pn_csv_review_draft');
  f record;
  id oid;
  actual_hash text;
  ddl text;
  source_body text;
  body_position integer;
  lines text[];
  patch jsonb;
  first_line integer;
  removed text[];
  added text[];
begin
  select count(*) into columns_left from pg_attribute
    where attrelid='public.doh_highway_routes'::regclass and attnum>0 and not attisdropped and attname=any(retired_columns);
  if columns_left not in (0,4) then raise exception 'Partial route field retirement; refusing to continue'; end if;
  if columns_left=0 and not exists(
     select 1 from pg_index i where i.indexrelid=to_regclass('public.doh_highway_routes_workspace_code_uidx')
       and i.indrelid='public.doh_highway_routes'::regclass and i.indisunique and i.indisvalid
       and i.indpred is null and i.indexprs is null and i.indnatts=2 and i.indnkeyatts=2
       and pg_get_indexdef(i.indexrelid,1,true)='workspace_id' and pg_get_indexdef(i.indexrelid,2,true)='route_code'
  ) then raise exception 'Missing exact replacement route uniqueness'; end if;
  if columns_left=4 then
    if exists(
      select 1 from public.doh_highway_routes
       where network_owner_code is distinct from 'DOH' or highway_class is distinct from 'ทางหลวงแผ่นดิน'
          or valid_from is not null or valid_to is not null
    ) or exists(
      select 1 from public.doh_highway_routes group by workspace_id,route_code having count(*)>1
    ) then raise exception 'Route metadata is not reversible or there is a workspace route-code collision'; end if;
  end if;

  for f in select * from (values
    ('public.pn2_highway_toggle_active(text,text,boolean)','e680b83b94b0d317da2de0387367115a','2750e080c6e3d41020871760f2524b6a',null::jsonb,false),
    ('public.pn2_highway_upsert_route(jsonb)','0d57c392594f58bb44d1ce9718dbc835','e691fa7a44643d64c6d7b12f888991a7',null::jsonb,false),
    ('public.pn2_owner_csv_snapshot(text,text,text)','8932a2cf58d6403147fe263beca87911','b0d93a79d638e0f702364f607b5b5325','[{"from":9,"remove":["  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH'';"],"insert":["  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active;"]}]'::jsonb,true),
    ((case when to_regprocedure('pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)') is null then 'public.pn2_highway_list_registry(text,text,boolean)' else 'pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)' end),(case when to_regprocedure('pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)') is null then '8f1635e7f51a2584e4524e1be590d805' else '825610382087be3c7555a27532b2e00d' end),(case when to_regprocedure('pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)') is null then 'ca4d114a5195351275f0a42d202be940' else '958a922d196e47d5cafba8fe089e5c05' end),'[{"from":150,"remove":["        order by vr.network_owner_code, vr.route_code, vr.id"],"insert":["        order by vr.route_code, vr.id"]},{"from":140,"remove":["          ''valid_from'', vr.valid_from,","          ''valid_to'', vr.valid_to,"],"insert":[]},{"from":137,"remove":["          ''highway_class'', vr.highway_class,"],"insert":[]},{"from":134,"remove":["          ''network_owner_code'', vr.network_owner_code,"],"insert":[]},{"from":117,"remove":["              r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text"],"insert":["              r.route_code, r.official_name, r.aliases::text"]},{"from":99,"remove":["      r.valid_from,","      r.valid_to,"],"insert":[]},{"from":96,"remove":["      r.highway_class,"],"insert":[]},{"from":93,"remove":["      r.network_owner_code,"],"insert":[]},{"from":48,"remove":["          r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text"],"insert":["          r.route_code, r.official_name, r.aliases::text"]},{"from":35,"remove":["      r.network_owner_code,"],"insert":[]}]'::jsonb,false),
    ('pn_csv_review_draft.apply_registry(jsonb)','098cfeb2f2a11b4fad9a5e6dfc9d59b3','4339b764f94d8478c0678bd9b1c8df7a','[{"from":28,"remove":["    reply:=public.pn2_highway_upsert_route(jsonb_build_object(''network_owner_code'',''DOH'',''route_code'',route_code,"],"insert":["    reply:=public.pn2_highway_upsert_route(jsonb_build_object(''route_code'',route_code,"]},{"from":25,"remove":["   WHERE r.workspace_id=w AND r.network_owner_code=''DOH'' AND ltrim(r.route_code,''0'')=route_key;"],"insert":["   WHERE r.workspace_id=w AND ltrim(r.route_code,''0'')=route_key;"]}]'::jsonb,true),
    ('pn_csv_review_draft.apply_manual_phase2(text,text,jsonb)','836b65a5f36b5691c8a575ef57b6b841','2e9fc1639498c4b2cc03f9826f3097fb','[{"from":18,"remove":[" WHERE s.id=p_section AND s.workspace_id=w AND s.is_active AND r.is_active AND r.network_owner_code=''DOH''"],"insert":[" WHERE s.id=p_section AND s.workspace_id=w AND s.is_active AND r.is_active"]}]'::jsonb,true),
    ('pn_csv_review_draft.owner_plan_matches_scope(text,text,jsonb)','146f2fbbcc9ae992e041c116247513aa','76d25cebe80b2bc70407e7878c9e97a3','[{"from":10,"remove":["  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH'') THEN RETURN false; END IF;"],"insert":["  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active) THEN RETURN false; END IF;"]}]'::jsonb,true),
    ('pn_csv_review_draft.apply_pavement_form(text,jsonb)','236f4865f2dfa7ee6fec8dc08fe4f0ef','18d06f35c4955c37c23c8de8586fe104','[{"from":59,"remove":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH''"],"insert":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active"]}]'::jsonb,true),
    ('pn_csv_review_draft.archive_pavement_form(text,jsonb)','2a7157a7c0b79c298d55efff255b9067','91b3a07f6e34893bf5090216da978d86','[{"from":15,"remove":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH'' FOR SHARE OF s,r;"],"insert":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active FOR SHARE OF s,r;"]}]'::jsonb,true),
    ('pn_csv_review_draft.archive_row_form(text,jsonb)','8dfc12cf759764b2eb3a5ef5cfd5e854','32e1087e0d3278bd52397deea7ea9204','[{"from":17,"remove":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH'' FOR SHARE OF s,r;"],"insert":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active FOR SHARE OF s,r;"]}]'::jsonb,true)
  ) as v(signature,before_md5,after_md5,edits,pilot) loop
    id:=to_regprocedure(f.signature);
    if f.pilot and not pilot_present then continue; end if;
    if id is null then raise exception 'Expected highway routine is absent: %',f.signature; end if;
    select md5(replace(prosrc,chr(13),'')) into actual_hash from pg_proc where oid=id;
    if actual_hash is distinct from (case when columns_left=0 then f.after_md5 else f.before_md5 end) then
      raise exception 'Unexpected highway routine version: %',f.signature;
    end if;
    if columns_left=0 or f.edits is null then continue; end if;
    -- Only exact lines of known definitions are edited, without checking in private bodies.
    ddl:=replace(pg_get_functiondef(id),chr(13),'');
    select replace(prosrc,chr(13),'') into strict source_body from pg_proc where oid=id;
    body_position:=strpos(ddl,source_body);
    if body_position=0 then raise exception 'Highway routine source could not be located: %',f.signature; end if;
    lines:=string_to_array(source_body,E'\n');
    for patch in select value from jsonb_array_elements(f.edits) loop
      first_line:=(patch->>'from')::integer+1;
      removed:=array(select jsonb_array_elements_text(patch->'remove'));
      added:=array(select jsonb_array_elements_text(patch->'insert'));
      if lines[first_line:first_line+cardinality(removed)-1] is distinct from removed then
        raise exception 'Highway routine fragment mismatch: %',f.signature;
      end if;
      lines:=lines[1:first_line-1] || added || lines[first_line+cardinality(removed):cardinality(lines)];
    end loop;
    execute overlay(ddl placing array_to_string(lines,E'\n') from body_position for length(source_body));
    if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid=id) is distinct from f.after_md5 then
      raise exception 'Highway routine rewrite did not match verified candidate: %',f.signature;
    end if;
  end loop;
  if columns_left=0 then return; end if;

  execute $ddl$CREATE OR REPLACE FUNCTION public.pn2_highway_toggle_active(entity_kind text, target_id text, next_active boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_kind text := lower(btrim(coalesce(entity_kind, '')));
  v_target_id text := btrim(coalesce(target_id, ''));
  v_before jsonb;
  v_after jsonb;
  v_action text;
  v_section_id text;
begin
  if v_kind not in ('route', 'section', 'pavement', 'row') then
    raise exception 'ประเภทข้อมูลไม่ถูกต้อง (ต้องเป็น route, section, pavement หรือ row)';
  end if;
  if v_target_id = '' then
    raise exception 'กรุณาระบุรหัสข้อมูล (target_id)';
  end if;
  if next_active is null then
    raise exception 'กรุณาระบุสถานะการใช้งาน (next_active)';
  end if;

  v_action := case when next_active then 'reactivate' else 'deactivate' end;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_kind = 'route' then
    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_before
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบสายทาง: %', v_target_id;
    end if;

    update public.doh_highway_routes r
    set is_active = next_active, updated_at = now()
    where r.workspace_id = v_uid and r.id = v_target_id;

    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_after
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'route', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'route',
      'route', v_after,
      'action', v_action
    );
  elsif v_kind = 'section' then
    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_before
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบตอนควบคุม: %', v_target_id;
    end if;

    update public.doh_highway_control_sections s
    set is_active = next_active, updated_at = now()
    where s.workspace_id = v_uid and s.id = v_target_id;

    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_after
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'section',
      'section', v_after,
      'action', v_action
    );
  elsif v_kind = 'pavement' then
    select
      p.section_id,
      jsonb_build_object(
        'id', p.id,
        'section_id', p.section_id,
        'survey_year', p.survey_year,
        'side', p.side,
        'lane', p.lane,
        'surface_type', p.surface_type,
        'width_m', p.width_m,
        'km_start_m', p.km_start_m,
        'km_end_m', p.km_end_m,
        'is_active', p.is_active,
        'updated_at', p.updated_at
      )
    into v_section_id, v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบช่วงผิวทาง: %', v_target_id;
    end if;

    update public.doh_highway_pavement_segments p
    set is_active = next_active, updated_at = now()
    where p.workspace_id = v_uid and p.id = v_target_id;

    select jsonb_build_object(
      'id', p.id,
      'section_id', p.section_id,
      'survey_year', p.survey_year,
      'side', p.side,
      'lane', p.lane,
      'surface_type', p.surface_type,
      'width_m', p.width_m,
      'km_start_m', p.km_start_m,
      'km_end_m', p.km_end_m,
      'is_active', p.is_active,
      'updated_at', p.updated_at
    ) into v_after
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_section_id, 'pavement_' || v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'pavement',
      'segment', v_after,
      'action', v_action
    );
  else
    select
      rw.section_id,
      jsonb_build_object(
        'id', rw.id,
        'section_id', rw.section_id,
        'km_start_m', rw.km_start_m,
        'km_end_m', rw.km_end_m,
        'side', rw.side,
        'row_width_left_m', rw.row_width_left_m,
        'row_width_right_m', rw.row_width_right_m,
        'legal_reference', rw.legal_reference,
        'is_active', rw.is_active,
        'updated_at', rw.updated_at
      )
    into v_section_id, v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบช่วงเขตทาง: %', v_target_id;
    end if;

    update public.doh_highway_row_segments rw
    set is_active = next_active, updated_at = now()
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    select jsonb_build_object(
      'id', rw.id,
      'section_id', rw.section_id,
      'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m,
      'side', rw.side,
      'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m,
      'legal_reference', rw.legal_reference,
      'is_active', rw.is_active,
      'updated_at', rw.updated_at
    ) into v_after
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_section_id, 'row_' || v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'row',
      'segment', v_after,
      'action', v_action
    );
  end if;
end;
$function$$ddl$;
  execute $ddl$CREATE OR REPLACE FUNCTION public.pn2_highway_upsert_route(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text;
  v_code text;
  v_name text;
  v_aliases jsonb;
  v_is_active boolean;
  v_source_system text;
  v_source_dataset_version text;
  v_source_record_id text;
  v_source_updated_at timestamptz;
  v_import_batch_id text;
  v_before jsonb := null;
  v_after jsonb := null;
  v_action text := 'create';
  v_existing_id text := null;
  v_conflict_id text := null;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'รูปแบบข้อมูลสายทางไม่ถูกต้อง';
  end if;

  v_id := nullif(btrim(coalesce(payload->>'id', '')), '');
  v_code := btrim(coalesce(payload->>'route_code', payload->>'routeCode', ''));
  v_name := btrim(coalesce(payload->>'official_name', payload->>'officialName', ''));
  v_aliases := coalesce(payload->'aliases', '[]'::jsonb);
  v_is_active := coalesce((payload->>'is_active')::boolean, (payload->>'isActive')::boolean, true);
  v_source_system := coalesce(nullif(btrim(coalesce(payload->>'source_system', payload->>'sourceSystem', '')), ''), 'manual');
  v_source_dataset_version := nullif(btrim(coalesce(payload->>'source_dataset_version', payload->>'sourceDatasetVersion', '')), '');
  v_source_record_id := nullif(btrim(coalesce(payload->>'source_record_id', payload->>'sourceRecordId', '')), '');
  v_source_updated_at := nullif(btrim(coalesce(payload->>'source_updated_at', payload->>'sourceUpdatedAt', '')), '')::timestamptz;
  v_import_batch_id := nullif(btrim(coalesce(payload->>'import_batch_id', payload->>'importBatchId', '')), '');

  if v_code = '' then
    raise exception 'กรุณาระบุหมายเลขทางหลวง (route_code)';
  end if;
  if v_name = '' then
    raise exception 'กรุณาระบุชื่อสายทางอย่างเป็นทางการ (official_name)';
  end if;
  if jsonb_typeof(v_aliases) <> 'array' then
    raise exception 'aliases ต้องเป็น JSON array';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_id is not null then
    select r.id into v_existing_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_id;
  end if;

  if v_existing_id is null then
    select r.id into v_conflict_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and r.route_code = v_code;

    if v_id is not null and v_conflict_id is not null then
      raise exception 'พบหมายเลขทางหลวงซ้ำ: %', v_code;
    end if;
    if v_id is null and v_conflict_id is not null then
      v_existing_id := v_conflict_id;
      v_id := v_conflict_id;
    end if;
  else
    select r.id into v_conflict_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and r.route_code = v_code
      and r.id <> v_existing_id;
    if v_conflict_id is not null then
      raise exception 'พบหมายเลขทางหลวงซ้ำ: %', v_code;
    end if;
  end if;

  if v_existing_id is not null then
    v_action := 'update';
    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_before
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_existing_id;

    update public.doh_highway_routes r
    set
      route_code = v_code,
      official_name = v_name,
      aliases = v_aliases,
      is_active = v_is_active,
      source_system = v_source_system,
      source_dataset_version = v_source_dataset_version,
      source_record_id = v_source_record_id,
      source_updated_at = v_source_updated_at,
      import_batch_id = v_import_batch_id,
      updated_at = now()
    where r.workspace_id = v_uid and r.id = v_existing_id;
  else
    if v_id is null then
      v_id := 'HWY-R-' || upper(substr(md5(v_uid::text || '|' || v_code || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));
    end if;

    insert into public.doh_highway_routes (
      id, workspace_id, route_code, official_name,
      aliases, is_active, source_system, source_dataset_version,
      source_record_id, source_updated_at, import_batch_id
    ) values (
      v_id, v_uid, v_code, v_name,
      v_aliases, v_is_active, v_source_system, v_source_dataset_version,
      v_source_record_id, v_source_updated_at, v_import_batch_id
    );
  end if;

  select jsonb_build_object(
    'id', r.id,
    'workspace_id', r.workspace_id,
    'route_code', r.route_code,
    'official_name', r.official_name,
    'aliases', r.aliases,
    'is_active', r.is_active,
    'source_system', r.source_system,
    'source_dataset_version', r.source_dataset_version,
    'source_record_id', r.source_record_id,
    'source_updated_at', r.source_updated_at,
    'import_batch_id', r.import_batch_id,
    'created_at', r.created_at,
    'updated_at', r.updated_at
  ) into v_after
  from public.doh_highway_routes r
  where r.workspace_id = v_uid and r.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'route', v_id, v_action, v_before, v_after
  );

  return jsonb_build_object(
    'route', v_after,
    'action', v_action
  );
end;
$function$$ddl$;

  create unique index doh_highway_routes_workspace_code_uidx on public.doh_highway_routes(workspace_id,route_code);
  drop index public.doh_highway_routes_owner_code_uidx;
  alter table public.doh_highway_routes
    drop constraint doh_highway_routes_owner_nonempty_chk,
    drop constraint doh_highway_routes_valid_dates_chk,
    drop column network_owner_code restrict,
    drop column highway_class restrict,
    drop column valid_from restrict,
    drop column valid_to restrict;
end $guard$;
notify pgrst, 'reload schema';
commit;
