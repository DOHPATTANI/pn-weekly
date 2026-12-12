-- Open-access highway pavement & ROW segment upserts and soft-deactivation.
-- Preserves existing data and adds details jsonb + direct RPCs for Shared Open Access.
begin;

alter table public.doh_highway_pavement_segments
  add column if not exists details jsonb not null default '{}'::jsonb;

alter table public.doh_highway_row_segments
  add column if not exists details jsonb not null default '{}'::jsonb;

create or replace function public.pn2_highway_toggle_active(
  entity_kind text,
  target_id text,
  next_active boolean
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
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
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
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
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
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
      'bureau_code', s.bureau_code,
      'district_code', s.district_code,
      'subdistrict_code', s.subdistrict_code,
      'province_name', s.province_name,
      'amphoe_name', s.amphoe_name,
      'tambon_name', s.tambon_name,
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
      'bureau_code', s.bureau_code,
      'district_code', s.district_code,
      'subdistrict_code', s.subdistrict_code,
      'province_name', s.province_name,
      'amphoe_name', s.amphoe_name,
      'tambon_name', s.tambon_name,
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
$fn$;

revoke all on function public.pn2_highway_toggle_active(text, text, boolean) from public;
grant execute on function public.pn2_highway_toggle_active(text, text, boolean) to anon, authenticated;

create or replace function public.pn2_highway_upsert_pavement_segment(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text := nullif(btrim(coalesce(payload->>'id', payload->>'segment_id', payload->>'segmentId', '')), '');
  v_section_id text := nullif(btrim(coalesce(payload->>'section_id', payload->>'sectionId', '')), '');
  v_survey_year integer := nullif(btrim(coalesce(payload->>'survey_year', payload->>'surveyYear', '')), '')::integer;
  v_side text := lower(coalesce(nullif(btrim(coalesce(payload->>'side', '')), ''), 'both'));
  v_lane text := coalesce(nullif(btrim(coalesce(payload->>'lane', '')), ''), 'all');
  v_surface_type text := nullif(btrim(coalesce(payload->>'surface_type', payload->>'surfaceType', '')), '');
  v_width_m numeric(8,2) := nullif(btrim(coalesce(payload->>'width_m', payload->>'widthM', '')), '')::numeric(8,2);
  v_km_start_m integer := nullif(btrim(coalesce(payload->>'km_start_m', payload->>'kmStartM', '')), '')::integer;
  v_km_end_m integer := nullif(btrim(coalesce(payload->>'km_end_m', payload->>'kmEndM', '')), '')::integer;
  v_geom jsonb := case when payload ? 'geometry' and jsonb_typeof(payload->'geometry') = 'object' then payload->'geometry' else null end;
  v_details jsonb;
  v_conflict_id text;
  v_before jsonb;
  v_after jsonb;
  v_is_update boolean := false;
begin
  if v_section_id is null then
    raise exception 'กรุณาระบุตอนควบคุม (section_id)';
  end if;
  if not exists (
    select 1 from public.doh_highway_control_sections cs
    where cs.workspace_id = v_uid and cs.id = v_section_id and cs.is_active
  ) then
    raise exception 'ไม่พบตอนควบคุมที่ใช้งานอยู่: %', v_section_id;
  end if;
  if v_survey_year is null or v_survey_year < 1900 or v_survey_year > 2700 then
    raise exception 'กรุณาระบุปีสำรวจให้ถูกต้อง';
  end if;
  if v_side not in ('left', 'right', 'both') then
    raise exception 'ฝั่งทางไม่ถูกต้อง (ต้องเป็น left, right หรือ both)';
  end if;
  if v_surface_type is null then
    raise exception 'กรุณาระบุชนิดผิวทาง';
  end if;
  if v_width_m is not null and v_width_m <= 0 then
    raise exception 'ความกว้างผิวทางต้องมากกว่า 0';
  end if;
  if v_km_start_m is null or v_km_end_m is null or v_km_start_m < 0 or v_km_end_m <= v_km_start_m then
    raise exception 'ช่วง กม. ไม่ถูกต้อง (กม. สิ้นสุดต้องมากกว่า กม. เริ่มต้น)';
  end if;

  v_details := jsonb_strip_nulls(jsonb_build_object(
    'lanes_left', case when nullif(btrim(coalesce(payload->>'lanes_left', payload->>'lanesLeft', '')), '') is not null
                       then (payload->>'lanes_left')::integer else null end,
    'lanes_right', case when nullif(btrim(coalesce(payload->>'lanes_right', payload->>'lanesRight', '')), '') is not null
                        then (payload->>'lanes_right')::integer else null end,
    'lane_details', case when payload ? 'lane_details' and jsonb_typeof(payload->'lane_details') = 'array'
                         then payload->'lane_details' else null end,
    'median_type', nullif(btrim(coalesce(payload->>'median_type', payload->>'medianType', '')), ''),
    'median_width_m', case when nullif(btrim(coalesce(payload->>'median_width_m', payload->>'medianWidthM', '')), '') is not null
                           then coalesce(payload->>'median_width_m', payload->>'medianWidthM')::numeric(8,3) else null end,
    'eq', nullif(btrim(coalesce(payload->>'eq', '')), ''),
    'mission', nullif(btrim(coalesce(payload->>'mission', '')), ''),
    'road_type', nullif(btrim(coalesce(payload->>'road_type', payload->>'roadType', '')), ''),
    'road_form', nullif(btrim(coalesce(payload->>'road_form', payload->>'roadForm', '')), ''),
    'province_name', nullif(btrim(coalesce(payload->>'province_name', payload->>'provinceName', '')), ''),
    'amphoe_name', nullif(btrim(coalesce(payload->>'amphoe_name', payload->>'amphoeName', '')), ''),
    'tambon_name', nullif(btrim(coalesce(payload->>'tambon_name', payload->>'tambonName', '')), ''),
    'note', nullif(btrim(coalesce(payload->>'note', '')), '')
  ));

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  if v_id is not null then
    select jsonb_build_object(
      'id', p.id, 'section_id', p.section_id, 'survey_year', p.survey_year,
      'side', p.side, 'lane', p.lane, 'surface_type', p.surface_type,
      'width_m', p.width_m, 'km_start_m', p.km_start_m, 'km_end_m', p.km_end_m,
      'details', p.details, 'is_active', p.is_active
    ) into v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_id;

    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  if not v_is_update then
    select p.id, jsonb_build_object(
      'id', p.id, 'section_id', p.section_id, 'survey_year', p.survey_year,
      'side', p.side, 'lane', p.lane, 'surface_type', p.surface_type,
      'width_m', p.width_m, 'km_start_m', p.km_start_m, 'km_end_m', p.km_end_m,
      'details', p.details, 'is_active', p.is_active
    )
    into v_id, v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid
      and p.is_active
      and p.section_id = v_section_id
      and p.survey_year = v_survey_year
      and p.side = v_side
      and p.lane = v_lane
      and p.km_start_m = v_km_start_m
      and p.km_end_m = v_km_end_m
    limit 1;
    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  select min(p.id) into v_conflict_id
  from public.doh_highway_pavement_segments p
  where p.workspace_id = v_uid
    and p.is_active
    and p.id <> coalesce(v_id, '')
    and p.section_id = v_section_id
    and p.survey_year = v_survey_year
    and p.side = v_side
    and p.lane = v_lane
    and p.km_start_m < v_km_end_m
    and v_km_start_m < p.km_end_m;

  if v_conflict_id is not null then
    raise exception 'ช่วง กม. ทับซ้อนกับช่วงผิวทางที่ใช้งานอยู่ (%)', v_conflict_id;
  end if;

  if v_is_update then
    update public.doh_highway_pavement_segments p
    set
      section_id = v_section_id,
      survey_year = v_survey_year,
      side = v_side,
      lane = v_lane,
      surface_type = v_surface_type,
      width_m = v_width_m,
      km_start_m = v_km_start_m,
      km_end_m = v_km_end_m,
      geometry = coalesce(v_geom, p.geometry),
      geometry_revision = case
        when v_geom is not null and v_geom is distinct from p.geometry then p.geometry_revision + 1
        else p.geometry_revision
      end,
      details = v_details,
      is_active = true,
      updated_at = now()
    where p.workspace_id = v_uid and p.id = v_id;
  else
    v_id := coalesce(
      v_id,
      'HWY-PV-' || upper(substr(md5(v_uid::text || '|' || v_section_id || '|' || v_km_start_m::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12))
    );
    insert into public.doh_highway_pavement_segments (
      id, workspace_id, section_id, survey_year, side, lane, surface_type, width_m,
      km_start_m, km_end_m, geometry, details, is_active, geometry_revision
    ) values (
      v_id, v_uid, v_section_id, v_survey_year, v_side, v_lane, v_surface_type, v_width_m,
      v_km_start_m, v_km_end_m, v_geom, v_details, true, 1
    );
  end if;

  select jsonb_build_object(
    'id', p.id, 'section_id', p.section_id, 'survey_year', p.survey_year,
    'side', p.side, 'lane', p.lane, 'surface_type', p.surface_type,
    'width_m', p.width_m, 'km_start_m', p.km_start_m, 'km_end_m', p.km_end_m,
    'details', p.details, 'is_active', p.is_active, 'updated_at', p.updated_at
  ) into v_after
  from public.doh_highway_pavement_segments p
  where p.workspace_id = v_uid and p.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_section_id,
    case when v_is_update then 'pavement_update' else 'pavement_create' end,
    v_before, v_after
  );

  return jsonb_build_object('segment', v_after, 'updated', v_is_update);
end;
$fn$;

revoke all on function public.pn2_highway_upsert_pavement_segment(jsonb) from public;
grant execute on function public.pn2_highway_upsert_pavement_segment(jsonb) to anon, authenticated;

create or replace function public.pn2_highway_upsert_row_segment(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text := nullif(btrim(coalesce(payload->>'id', payload->>'segment_id', payload->>'segmentId', '')), '');
  v_section_id text := nullif(btrim(coalesce(payload->>'section_id', payload->>'sectionId', '')), '');
  v_side text := lower(coalesce(nullif(btrim(coalesce(payload->>'side', '')), ''), 'both'));
  v_km_start_m integer := nullif(btrim(coalesce(payload->>'km_start_m', payload->>'kmStartM', '')), '')::integer;
  v_km_end_m integer := nullif(btrim(coalesce(payload->>'km_end_m', payload->>'kmEndM', '')), '')::integer;
  v_left_m numeric(8,2) := nullif(btrim(coalesce(payload->>'row_width_left_m', payload->>'rowWidthLeftM', '')), '')::numeric(8,2);
  v_right_m numeric(8,2) := nullif(btrim(coalesce(payload->>'row_width_right_m', payload->>'rowWidthRightM', '')), '')::numeric(8,2);
  v_total_m numeric(8,2) := nullif(btrim(coalesce(payload->>'row_width_m', payload->>'rowWidthM', '')), '')::numeric(8,2);
  v_legal_ref text := nullif(btrim(coalesce(payload->>'legal_reference', payload->>'legalReference', '')), '');
  v_geom jsonb := case when payload ? 'geometry' and jsonb_typeof(payload->'geometry') = 'object' then payload->'geometry' else null end;
  v_details jsonb;
  v_conflict_id text;
  v_before jsonb;
  v_after jsonb;
  v_is_update boolean := false;
begin
  if v_section_id is null then
    raise exception 'กรุณาระบุตอนควบคุม (section_id)';
  end if;
  if not exists (
    select 1 from public.doh_highway_control_sections cs
    where cs.workspace_id = v_uid and cs.id = v_section_id and cs.is_active
  ) then
    raise exception 'ไม่พบตอนควบคุมที่ใช้งานอยู่: %', v_section_id;
  end if;
  if v_side not in ('left', 'right', 'both') then
    raise exception 'ฝั่งทางไม่ถูกต้อง (ต้องเป็น left, right หรือ both)';
  end if;
  if v_km_start_m is null or v_km_end_m is null or v_km_start_m < 0 or v_km_end_m <= v_km_start_m then
    raise exception 'ช่วง กม. ไม่ถูกต้อง (กม. สิ้นสุดต้องมากกว่า กม. เริ่มต้น)';
  end if;
  if v_left_m is null and v_right_m is null and v_total_m is not null then
    if v_side = 'left' then v_left_m := v_total_m;
    elsif v_side = 'right' then v_right_m := v_total_m;
    else
      v_left_m := round((v_total_m / 2.0), 2)::numeric(8,2);
      v_right_m := round((v_total_m / 2.0), 2)::numeric(8,2);
    end if;
  end if;
  if (v_left_m is not null and v_left_m < 0) or (v_right_m is not null and v_right_m < 0) then
    raise exception 'ความกว้างเขตทางต้องไม่ติดลบ';
  end if;

  v_details := jsonb_strip_nulls(jsonb_build_object('row_width_m', v_total_m));

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  if v_id is not null then
    select jsonb_build_object(
      'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m, 'side', rw.side, 'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m, 'legal_reference', rw.legal_reference,
      'is_active', rw.is_active
    ) into v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_id;

    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  if not v_is_update then
    select rw.id, jsonb_build_object(
      'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m, 'side', rw.side, 'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m, 'legal_reference', rw.legal_reference,
      'is_active', rw.is_active
    )
    into v_id, v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid
      and rw.is_active
      and rw.section_id = v_section_id
      and rw.side = v_side
      and rw.km_start_m = v_km_start_m
      and rw.km_end_m = v_km_end_m
    limit 1;
    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  select min(rw.id) into v_conflict_id
  from public.doh_highway_row_segments rw
  where rw.workspace_id = v_uid
    and rw.is_active
    and rw.id <> coalesce(v_id, '')
    and rw.section_id = v_section_id
    and rw.side = v_side
    and rw.km_start_m < v_km_end_m
    and v_km_start_m < rw.km_end_m;

  if v_conflict_id is not null then
    raise exception 'ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (%)', v_conflict_id;
  end if;

  if v_is_update then
    update public.doh_highway_row_segments rw
    set
      section_id = v_section_id,
      km_start_m = v_km_start_m,
      km_end_m = v_km_end_m,
      side = v_side,
      row_width_left_m = v_left_m,
      row_width_right_m = v_right_m,
      legal_reference = v_legal_ref,
      geometry = coalesce(v_geom, rw.geometry),
      geometry_revision = case
        when v_geom is not null and v_geom is distinct from rw.geometry then rw.geometry_revision + 1
        else rw.geometry_revision
      end,
      details = v_details,
      is_active = true,
      updated_at = now()
    where rw.workspace_id = v_uid and rw.id = v_id;
  else
    v_id := coalesce(
      v_id,
      'HWY-ROW-' || upper(substr(md5(v_uid::text || '|' || v_section_id || '|' || v_km_start_m::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12))
    );
    insert into public.doh_highway_row_segments (
      id, workspace_id, section_id, km_start_m, km_end_m, side,
      row_width_left_m, row_width_right_m, legal_reference, geometry, details, is_active, geometry_revision
    ) values (
      v_id, v_uid, v_section_id, v_km_start_m, v_km_end_m, v_side,
      v_left_m, v_right_m, v_legal_ref, v_geom, v_details, true, 1
    );
  end if;

  select jsonb_build_object(
    'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
    'km_end_m', rw.km_end_m, 'side', rw.side, 'row_width_left_m', rw.row_width_left_m,
    'row_width_right_m', rw.row_width_right_m, 'legal_reference', rw.legal_reference,
    'details', rw.details, 'is_active', rw.is_active, 'updated_at', rw.updated_at
  ) into v_after
  from public.doh_highway_row_segments rw
  where rw.workspace_id = v_uid and rw.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_section_id,
    case when v_is_update then 'row_update' else 'row_create' end,
    v_before, v_after
  );

  return jsonb_build_object('segment', v_after, 'updated', v_is_update);
end;
$fn$;

revoke all on function public.pn2_highway_upsert_row_segment(jsonb) from public;
grant execute on function public.pn2_highway_upsert_row_segment(jsonb) to anon, authenticated;

create or replace function public.pn2_highway_list_segments(
  requested_section_id text default null,
  requested_kind text default 'pavement',
  requested_survey_year integer default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_section_id text := nullif(btrim(coalesce(requested_section_id, '')), '');
  v_kind text := lower(btrim(coalesce(requested_kind, 'pavement')));
  v_segments jsonb := '[]'::jsonb;
begin
  if v_section_id in ('all', 'ทั้งหมด') then
    v_section_id := null;
  end if;

  if v_kind not in ('pavement', 'row') then
    raise exception 'ชนิดข้อมูลต้องเป็น pavement หรือ row';
  end if;

  if v_kind = 'pavement' then
    select coalesce((
      select jsonb_agg(
        coalesce(p.details, '{}'::jsonb) || jsonb_build_object(
          'id', p.id,
          'workspace_id', p.workspace_id,
          'section_id', p.section_id,
          'route_code', r.route_code,
          'section_code', cs.section_code,
          'section_name', cs.section_name,
          'survey_year', p.survey_year,
          'side', p.side,
          'lane', p.lane,
          'surface_type', p.surface_type,
          'width_m', p.width_m,
          'km_start_m', p.km_start_m,
          'km_end_m', p.km_end_m,
          'length_m', p.km_end_m - p.km_start_m,
          'geometry', p.geometry,
          'source_batch_id', p.source_batch_id,
          'is_active', p.is_active,
          'geometry_revision', p.geometry_revision,
          'created_at', p.created_at,
          'updated_at', p.updated_at
        )
        order by r.route_code, cs.section_code, p.km_start_m, p.survey_year, p.side, p.lane, p.id
      )
      from public.doh_highway_pavement_segments p
      join public.doh_highway_control_sections cs
        on cs.workspace_id = p.workspace_id and cs.id = p.section_id
      join public.doh_highway_routes r
        on r.workspace_id = cs.workspace_id and r.id = cs.route_id
      where p.workspace_id = v_uid
        and p.is_active
        and (v_section_id is null or p.section_id = v_section_id)
        and (requested_survey_year is null or p.survey_year = requested_survey_year)
    ), '[]'::jsonb) into v_segments;
  else
    select coalesce((
      select jsonb_agg(
        coalesce(rw.details, '{}'::jsonb) || jsonb_build_object(
          'id', rw.id,
          'workspace_id', rw.workspace_id,
          'section_id', rw.section_id,
          'route_code', r.route_code,
          'section_code', cs.section_code,
          'section_name', cs.section_name,
          'km_start_m', rw.km_start_m,
          'km_end_m', rw.km_end_m,
          'length_m', rw.km_end_m - rw.km_start_m,
          'side', rw.side,
          'row_width_left_m', rw.row_width_left_m,
          'row_width_right_m', rw.row_width_right_m,
          'legal_reference', rw.legal_reference,
          'geometry', rw.geometry,
          'source_batch_id', rw.source_batch_id,
          'is_active', rw.is_active,
          'geometry_revision', rw.geometry_revision,
          'created_at', rw.created_at,
          'updated_at', rw.updated_at
        )
        order by r.route_code, cs.section_code, rw.km_start_m, rw.side, rw.id
      )
      from public.doh_highway_row_segments rw
      join public.doh_highway_control_sections cs
        on cs.workspace_id = rw.workspace_id and cs.id = rw.section_id
      join public.doh_highway_routes r
        on r.workspace_id = cs.workspace_id and r.id = cs.route_id
      where rw.workspace_id = v_uid
        and rw.is_active
        and (v_section_id is null or rw.section_id = v_section_id)
    ), '[]'::jsonb) into v_segments;
  end if;

  return jsonb_build_object(
    'kind', v_kind,
    'section_id', v_section_id,
    'segments', v_segments
  );
end;
$fn$;

revoke all on function public.pn2_highway_list_segments(text, text, integer) from public;
grant execute on function public.pn2_highway_list_segments(text, text, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
