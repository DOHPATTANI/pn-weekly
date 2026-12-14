-- Scope only obsolete control-section metadata. Keep all row IDs and geometry.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '25s';
do $migration$
declare present_count integer;
begin
 select count(*) into present_count
 from pg_attribute
 where attrelid='public.doh_highway_control_sections'::regclass and not attisdropped
 and attname in ('bureau_code', 'district_code', 'subdistrict_code', 'province_name', 'amphoe_name', 'tambon_name');
 if present_count=0 then return; end if;
 if present_count<>6 then raise exception 'Unexpected partial control-section schema'; end if;
 if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='public.pn2_highway_toggle_active(text,text,boolean)'::regprocedure) is distinct from '36a66faedbf7130c3dcb9419682ba6b6' then
  raise exception 'Unexpected version of pn2_highway_toggle_active; no fields retired';
 end if;
 execute $definition$
CREATE OR REPLACE FUNCTION public.pn2_highway_toggle_active(entity_kind text, target_id text, next_active boolean)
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
$function$
$definition$;
 if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='public.pn2_highway_upsert_control_section(jsonb)'::regprocedure) is distinct from '206abab25d83f639b658ddc4cce30438' then
  raise exception 'Unexpected version of pn2_highway_upsert_control_section; no fields retired';
 end if;
 execute $definition$
CREATE OR REPLACE FUNCTION public.pn2_highway_upsert_control_section(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text;
  v_route_id text;
  v_section_code text;
  v_section_name text;
  v_origin_name text;
  v_destination_name text;
  v_km_start_raw text;
  v_km_end_raw text;
  v_km_start_m integer;
  v_km_end_m integer;
  v_has_geom_key boolean;
  v_geom jsonb;
  v_geom_type text;
  v_line jsonb;
  v_pt jsonb;
  v_lon numeric;
  v_lat numeric;
  v_km_direction_status text;
  v_is_active boolean;
  v_valid_from date;
  v_valid_to date;
  v_source_system text;
  v_source_dataset_version text;
  v_source_record_id text;
  v_source_updated_at timestamptz;
  v_import_batch_id text;
  v_existing_id text := null;
  v_existing_geom jsonb := null;
  v_existing_geom_rev integer := 1;
  v_next_geom_rev integer := 1;
  v_before jsonb := null;
  v_after jsonb := null;
  v_action text := 'create';
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'รูปแบบข้อมูลตอนควบคุมไม่ถูกต้อง';
  end if;

  v_id := nullif(btrim(coalesce(payload->>'id', '')), '');
  v_route_id := btrim(coalesce(payload->>'route_id', payload->>'routeId', ''));
  v_section_code := btrim(coalesce(payload->>'section_code', payload->>'sectionCode', ''));
  v_section_name := btrim(coalesce(payload->>'section_name', payload->>'sectionName', ''));
  v_origin_name := nullif(btrim(coalesce(payload->>'origin_name', payload->>'originName', '')), '');
  v_destination_name := nullif(btrim(coalesce(payload->>'destination_name', payload->>'destinationName', '')), '');
  v_km_start_raw := coalesce(payload->>'km_start_m', payload->>'kmStartM');
  v_km_end_raw := coalesce(payload->>'km_end_m', payload->>'kmEndM');
  v_km_direction_status := coalesce(nullif(btrim(coalesce(payload->>'km_direction_status', payload->>'kmDirectionStatus', '')), ''), 'unconfirmed');
  v_is_active := coalesce((payload->>'is_active')::boolean, (payload->>'isActive')::boolean, true);
  v_valid_from := nullif(btrim(coalesce(payload->>'valid_from', payload->>'validFrom', '')), '')::date;
  v_valid_to := nullif(btrim(coalesce(payload->>'valid_to', payload->>'validTo', '')), '')::date;
  v_source_system := coalesce(nullif(btrim(coalesce(payload->>'source_system', payload->>'sourceSystem', '')), ''), 'manual');
  v_source_dataset_version := nullif(btrim(coalesce(payload->>'source_dataset_version', payload->>'sourceDatasetVersion', '')), '');
  v_source_record_id := nullif(btrim(coalesce(payload->>'source_record_id', payload->>'sourceRecordId', '')), '');
  v_source_updated_at := nullif(btrim(coalesce(payload->>'source_updated_at', payload->>'sourceUpdatedAt', '')), '')::timestamptz;
  v_import_batch_id := nullif(btrim(coalesce(payload->>'import_batch_id', payload->>'importBatchId', '')), '');

  if v_route_id = '' then
    raise exception 'กรุณาระบุสายทางอ้างอิง (route_id)';
  end if;
  if not exists (
    select 1 from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_route_id
  ) then
    raise exception 'ไม่พบสายทางอ้างอิง: %', v_route_id;
  end if;
  if v_section_code = '' then
    raise exception 'กรุณาระบุรหัสตอนควบคุม (section_code)';
  end if;
  if v_section_name = '' then
    raise exception 'กรุณาระบุชื่อตอนควบคุม (section_name)';
  end if;

  if v_km_start_raw is null or btrim(v_km_start_raw) !~ '^-?[0-9]+$' then
    raise exception 'กม.เริ่มต้น (km_start_m) ต้องเป็นจำนวนเต็มหน่วยเมตร';
  end if;
  if v_km_end_raw is null or btrim(v_km_end_raw) !~ '^-?[0-9]+$' then
    raise exception 'กม.สิ้นสุด (km_end_m) ต้องเป็นจำนวนเต็มหน่วยเมตร';
  end if;
  v_km_start_m := btrim(v_km_start_raw)::integer;
  v_km_end_m := btrim(v_km_end_raw)::integer;

  if v_km_start_m < 0 then
    raise exception 'กม.เริ่มต้นต้องไม่น้อยกว่า 0 เมตร';
  end if;
  if v_km_end_m <= v_km_start_m then
    raise exception 'กม.สิ้นสุดต้องมากกว่า กม.เริ่มต้น';
  end if;
  if v_km_direction_status not in ('ascending', 'reversed', 'unconfirmed') then
    raise exception 'สถานะทิศ กม. ไม่ถูกต้อง';
  end if;
  if v_valid_from is not null and v_valid_to is not null and v_valid_to < v_valid_from then
    raise exception 'วันที่สิ้นสุดผลบังคับต้องไม่น้อยกว่าวันที่เริ่มต้น';
  end if;

  v_has_geom_key := (payload ? 'reference_geom') or (payload ? 'referenceGeom');
  if v_has_geom_key then
    v_geom := coalesce(payload->'reference_geom', payload->'referenceGeom');
    if v_geom is not null and jsonb_typeof(v_geom) = 'null' then
      v_geom := null;
    end if;
    if v_geom is not null then
      if jsonb_typeof(v_geom) <> 'object' then
        raise exception 'reference_geom ต้องเป็น GeoJSON object';
      end if;
      if v_geom->>'type' = 'Feature' and jsonb_typeof(v_geom->'geometry') = 'object' then
        v_geom := v_geom->'geometry';
      end if;
      v_geom_type := v_geom->>'type';
      if v_geom_type not in ('LineString', 'MultiLineString') then
        raise exception 'reference_geom รองรับเฉพาะ LineString หรือ MultiLineString';
      end if;
      if jsonb_typeof(v_geom->'coordinates') <> 'array' then
        raise exception 'reference_geom ขาด coordinates';
      end if;
      if v_geom_type = 'LineString' then
        if jsonb_array_length(v_geom->'coordinates') < 2 then
          raise exception 'LineString ต้องมีอย่างน้อย 2 จุดพิกัด';
        end if;
        for v_pt in select value from jsonb_array_elements(v_geom->'coordinates') loop
          if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
             or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
            raise exception 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง';
          end if;
          v_lon := (v_pt->>0)::numeric;
          v_lat := (v_pt->>1)::numeric;
          if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
            raise exception 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)';
          end if;
        end loop;
      else
        if jsonb_array_length(v_geom->'coordinates') < 1 then
          raise exception 'MultiLineString ต้องมีอย่างน้อย 1 เส้น';
        end if;
        for v_line in select value from jsonb_array_elements(v_geom->'coordinates') loop
          if jsonb_typeof(v_line) <> 'array' or jsonb_array_length(v_line) < 2 then
            raise exception 'แต่ละเส้นใน MultiLineString ต้องมีอย่างน้อย 2 จุดพิกัด';
          end if;
          for v_pt in select value from jsonb_array_elements(v_line) loop
            if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
               or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
              raise exception 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง';
            end if;
            v_lon := (v_pt->>0)::numeric;
            v_lat := (v_pt->>1)::numeric;
            if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
              raise exception 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)';
            end if;
          end loop;
        end loop;
      end if;
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_id is not null then
    select s.id, s.reference_geom, s.geometry_revision
      into v_existing_id, v_existing_geom, v_existing_geom_rev
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_id;
  end if;

  if v_existing_id is not null then
    v_action := 'update';
    if not v_has_geom_key then
      v_geom := v_existing_geom;
    end if;
    if v_geom is distinct from v_existing_geom then
      v_next_geom_rev := coalesce(v_existing_geom_rev, 1) + 1;
    else
      v_next_geom_rev := coalesce(v_existing_geom_rev, 1);
    end if;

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
    where s.workspace_id = v_uid and s.id = v_existing_id;

    update public.doh_highway_control_sections s
    set
      route_id = v_route_id,
      section_code = v_section_code,
      section_name = v_section_name,
      origin_name = v_origin_name,
      destination_name = v_destination_name,
      km_start_m = v_km_start_m,
      km_end_m = v_km_end_m,
      reference_geom = v_geom,
      km_direction_status = v_km_direction_status,
      geometry_revision = v_next_geom_rev,
      is_active = v_is_active,
      valid_from = v_valid_from,
      valid_to = v_valid_to,
      source_system = v_source_system,
      source_dataset_version = v_source_dataset_version,
      source_record_id = v_source_record_id,
      source_updated_at = v_source_updated_at,
      import_batch_id = v_import_batch_id,
      updated_at = now()
    where s.workspace_id = v_uid and s.id = v_existing_id;
  else
    if v_id is null then
      v_id := 'HWY-S-' || upper(substr(md5(v_uid::text || '|' || v_route_id || '|' || v_section_code || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));
    end if;

    insert into public.doh_highway_control_sections (
      id, workspace_id, route_id, section_code, section_name, origin_name, destination_name,
      km_start_m, km_end_m,
      reference_geom, km_direction_status,
      geometry_revision, is_active, valid_from, valid_to, source_system,
      source_dataset_version, source_record_id, source_updated_at, import_batch_id
    ) values (
      v_id, v_uid, v_route_id, v_section_code, v_section_name, v_origin_name, v_destination_name,
      v_km_start_m, v_km_end_m,
      v_geom, v_km_direction_status,
      1, v_is_active, v_valid_from, v_valid_to, v_source_system,
      v_source_dataset_version, v_source_record_id, v_source_updated_at, v_import_batch_id
    );
  end if;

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
  where s.workspace_id = v_uid and s.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_id, v_action, v_before, v_after
  );

  return jsonb_build_object(
    'section', v_after,
    'action', v_action
  );
end;
$function$
$definition$;
 alter table public.doh_highway_control_sections
  drop column bureau_code restrict,
  drop column district_code restrict,
  drop column subdistrict_code restrict,
  drop column province_name restrict,
  drop column amphoe_name restrict,
  drop column tambon_name restrict;
end $migration$;
notify pgrst,'reload schema';
commit;
