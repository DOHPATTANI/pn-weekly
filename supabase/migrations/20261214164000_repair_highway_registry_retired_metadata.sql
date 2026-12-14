-- Keep the deployed audit-safe wrapper and its privileges unchanged.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '30s';
do $repair$
declare
 public_oid oid := to_regprocedure('public.pn2_highway_list_registry(text,text,boolean)');
 private_oid oid := to_regprocedure('pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)');
 target_oid oid;
 old_body text;
 old_definition text;
 new_body text := $registry_body$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_q text := btrim(coalesce(requested_query, ''));
  v_q_lower text := lower(v_q);
  v_q_digits text := case when v_q ~ '^[0-9]+$' then coalesce(nullif(ltrim(v_q, '0'), ''), '0') else null end;
  v_include_inactive boolean := coalesce(requested_include_inactive, false);
  v_routes jsonb;
  v_sections jsonb;
  v_audit jsonb;
begin
  with matched_sections as (
    select
      s.id,
      s.workspace_id,
      s.route_id,
      s.section_code,
      s.section_name,
      s.origin_name,
      s.destination_name,
      s.km_start_m,
      s.km_end_m,
      s.reference_geom,
      s.km_direction_status,
      s.geometry_revision,
      s.is_active,
      s.valid_from,
      s.valid_to,
      s.source_system,
      s.source_dataset_version,
      s.source_record_id,
      s.source_updated_at,
      s.import_batch_id,
      s.created_at,
      s.updated_at,
      r.network_owner_code,
      r.route_code,
      r.official_name,
      (
        v_q = ''
        or strpos(lower(concat_ws(' ',
          s.section_code, s.section_name, s.origin_name, s.destination_name
        )), v_q_lower) > 0
        or (v_q_digits is not null and coalesce(nullif(ltrim(s.section_code, '0'), ''), '0') = v_q_digits)
      ) as section_self_match,
      (
        v_q = ''
        or strpos(lower(concat_ws(' ',
          r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text
        )), v_q_lower) > 0
        or (v_q_digits is not null and coalesce(nullif(ltrim(r.route_code, '0'), ''), '0') = v_q_digits)
      ) as route_self_match
    from public.doh_highway_control_sections s
    join public.doh_highway_routes r
      on r.workspace_id = s.workspace_id
     and r.id = s.route_id
    where s.workspace_id = v_uid
      and (v_include_inactive or (s.is_active and r.is_active))
  ),
  visible_sections as (
    select
      ms.id,
      ms.workspace_id,
      ms.route_id,
      ms.section_code,
      ms.section_name,
      ms.origin_name,
      ms.destination_name,
      ms.km_start_m,
      ms.km_end_m,
      ms.reference_geom,
      ms.km_direction_status,
      ms.geometry_revision,
      ms.is_active,
      ms.valid_from,
      ms.valid_to,
      ms.source_system,
      ms.source_dataset_version,
      ms.source_record_id,
      ms.source_updated_at,
      ms.import_batch_id,
      ms.created_at,
      ms.updated_at,
      ms.route_code,
      ms.section_self_match,
      ms.route_self_match
    from matched_sections ms
    where v_q = '' or ms.section_self_match or ms.route_self_match
  ),
  visible_routes as (
    select
      r.id,
      r.workspace_id,
      r.network_owner_code,
      r.route_code,
      r.official_name,
      r.highway_class,
      r.aliases,
      r.is_active,
      r.valid_from,
      r.valid_to,
      r.source_system,
      r.source_dataset_version,
      r.source_record_id,
      r.source_updated_at,
      r.import_batch_id,
      r.created_at,
      r.updated_at
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and (v_include_inactive or r.is_active)
      and (
        v_q = ''
        or (
          v_q <> ''
          and (
            strpos(lower(concat_ws(' ',
              r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text
            )), v_q_lower) > 0
            or (v_q_digits is not null and coalesce(nullif(ltrim(r.route_code, '0'), ''), '0') = v_q_digits)
            or exists (
              select 1 from visible_sections vs
              where vs.route_id = r.id
            )
          )
        )
      )
  )
  select
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', vr.id,
          'workspace_id', vr.workspace_id,
          'network_owner_code', vr.network_owner_code,
          'route_code', vr.route_code,
          'official_name', vr.official_name,
          'highway_class', vr.highway_class,
          'aliases', vr.aliases,
          'is_active', vr.is_active,
          'valid_from', vr.valid_from,
          'valid_to', vr.valid_to,
          'source_system', vr.source_system,
          'source_dataset_version', vr.source_dataset_version,
          'source_record_id', vr.source_record_id,
          'source_updated_at', vr.source_updated_at,
          'import_batch_id', vr.import_batch_id,
          'created_at', vr.created_at,
          'updated_at', vr.updated_at
        )
        order by vr.network_owner_code, vr.route_code, vr.id
      )
      from visible_routes vr
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', vs.id,
          'workspace_id', vs.workspace_id,
          'route_id', vs.route_id,
          'section_code', vs.section_code,
          'section_name', vs.section_name,
          'origin_name', vs.origin_name,
          'destination_name', vs.destination_name,
          'km_start_m', vs.km_start_m,
          'km_end_m', vs.km_end_m,
          'reference_geom', vs.reference_geom,
          'km_direction_status', vs.km_direction_status,
          'geometry_revision', vs.geometry_revision,
          'is_active', vs.is_active,
          'valid_from', vs.valid_from,
          'valid_to', vs.valid_to,
          'source_system', vs.source_system,
          'source_dataset_version', vs.source_dataset_version,
          'source_record_id', vs.source_record_id,
          'source_updated_at', vs.source_updated_at,
          'import_batch_id', vs.import_batch_id,
          'created_at', vs.created_at,
          'updated_at', vs.updated_at
        )
        order by vs.route_code, vs.section_code, vs.km_start_m, vs.id
      )
      from visible_sections vs
    ), '[]'::jsonb)
  into v_routes, v_sections;

  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', al.id,
        'workspace_id', al.workspace_id,
        'entity_kind', al.entity_kind,
        'entity_id', al.entity_id,
        'action', al.action,
        'before_doc', al.before_doc,
        'after_doc', al.after_doc,
        'changed_at', al.changed_at
      )
      order by al.changed_at desc, al.id desc
    )
    from (
      select
        a.id,
        a.workspace_id,
        a.entity_kind,
        a.entity_id,
        a.action,
        a.before_doc,
        a.after_doc,
        a.changed_at
      from public.doh_highway_audit_log a
      where a.workspace_id = v_uid
      order by a.changed_at desc, a.id desc
      limit 200
    ) al
  ), '[]'::jsonb)
  into v_audit;

  return jsonb_build_object(
    'routes', v_routes,
    'sections', v_sections,
    'audit', v_audit
  );
end;
$registry_body$;
 fixed_digest text := '825610382087be3c7555a27532b2e00d';
begin
 if public_oid is null then raise exception 'ไม่พบฟังก์ชันอ่านทะเบียนทางหลวง'; end if;
 if private_oid is not null then
  -- Production: change the body behind the current public audit sanitizer only.
  if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid=public_oid) is distinct from 'e7df0e3bd7ca981e950ba67d7feb484d' then
   raise exception 'ฟังก์ชันอ่านทะเบียนทางหลวงสาธารณะไม่ตรงกับรุ่นที่ตรวจสอบ';
  end if;
  target_oid := private_oid;
 else
  -- A pristine ordered schema has no external wrapper; sanitize its public audit projection.
  target_oid := public_oid;
  new_body := replace(new_body, E'        ''workspace_id'', al.workspace_id,\n', '');
  new_body := replace(new_body, E'        ''before_doc'', al.before_doc,\n', '');
  new_body := replace(new_body, E'        ''after_doc'', al.after_doc,\n', '');
  fixed_digest := '8f1635e7f51a2584e4524e1be590d805';
 end if;
 select prosrc, pg_get_functiondef(oid) into strict old_body, old_definition from pg_proc where oid=target_oid;
 if md5(replace(old_body,chr(13),''))=fixed_digest then return; end if;
 if md5(replace(old_body,chr(13),'')) <> 'e032d82d76755f6d34774be0d45235a9'
    or strpos(old_definition,old_body)=0 or md5(new_body)<>fixed_digest then
  raise exception 'ฟังก์ชันอ่านทะเบียนทางหลวงไม่ตรงกับรุ่นที่ตรวจสอบ';
 end if;
 -- Keep existing name/defaults, owner, ACL, security, search path and timeout.
 -- requested_province remains a compatibility argument, not a section filter.
 execute replace(old_definition, old_body, new_body);
end
$repair$;
notify pgrst, 'reload schema';
commit;
