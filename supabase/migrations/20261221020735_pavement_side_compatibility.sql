begin;
-- Phase 1: readers/writers no longer depend on the physical pavement side field.
-- ROW keeps its side rules. Earlier clients still receive a constant both value.
set local lock_timeout = '5s';
select pg_advisory_xact_lock(hashtextextended('00000000-0000-0000-0000-000000000001:highway', 0));
select pg_advisory_xact_lock(hashtextextended('00000000-0000-0000-0000-000000000001:highway_p2', 0));
lock table public.doh_highway_pavement_segments in access exclusive mode;
do $$
begin
  if exists (
    select 1 from pg_attribute where attrelid='public.doh_highway_pavement_segments'::regclass
      and attname='side' and not attisdropped
  ) then
    if exists (select 1 from public.doh_highway_pavement_segments where side is distinct from 'both') then
      raise exception 'พบบัญชีผิวทางที่ยังแยกฝั่ง กรุณาตรวจข้อมูลก่อนถอด side';
    end if;
  end if;
end $$;
do $$
begin
  if exists (
    select 1 from pg_attribute where attrelid='public.doh_highway_pavement_segments'::regclass
      and attname='side' and not attisdropped
  ) and not exists (
    select 1 from pg_constraint where conrelid='public.doh_highway_pavement_segments'::regclass
      and conname='doh_highway_pavement_unified_side_chk'
  ) then
    alter table public.doh_highway_pavement_segments
      add constraint doh_highway_pavement_unified_side_chk check (side='both');
  end if;
end $$;

-- Preserve either verified pavement CSV response contract; never enable an extra field on a tracked-only install.
do $pavement_list$
declare
  current_def text := replace(pg_get_functiondef('public.pn2_highway_list_segments(text,text,integer)'::regprocedure), E'\r\n', E'\n');
begin
  if strpos(current_def,'pavement-side-compat-v1')>0 then return; end if;
  if md5(current_def)='04aa14486eccf33a584102718b964a77' then
    execute $active$
CREATE OR REPLACE FUNCTION public.pn2_highway_list_segments(requested_section_id text DEFAULT NULL::text, requested_kind text DEFAULT 'pavement'::text, requested_survey_year integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
-- pavement-side-compat-v1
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
          'pavement_csv_note', p.details->>'note',
          'workspace_id', p.workspace_id,
          'section_id', p.section_id,
          'route_code', r.route_code,
          'section_code', cs.section_code,
          'section_name', cs.section_name,
          'survey_year', p.survey_year,
          'side', 'both', -- compatibility for earlier clients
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
        order by r.route_code, cs.section_code, p.km_start_m, p.survey_year, p.lane, p.id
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
  ) || case when v_kind='pavement' then jsonb_build_object('pavement_details_csv_v2',true) else '{}'::jsonb end;
end;
$function$;
$active$;
  elsif md5(current_def)='2e5220b0fc8924d21beb8c8ed96b3a38' then
    execute $tracked$
CREATE OR REPLACE FUNCTION public.pn2_highway_list_segments(requested_section_id text DEFAULT NULL::text, requested_kind text DEFAULT 'pavement'::text, requested_survey_year integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
-- pavement-side-compat-v1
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
          'side', 'both', -- compatibility for earlier clients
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
        order by r.route_code, cs.section_code, p.km_start_m, p.survey_year, p.lane, p.id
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
$function$;
$tracked$;
  else
    raise exception 'รุ่นคำสั่งอ่านบัญชีผิวทางไม่ตรงกับที่ตรวจไว้';
  end if;
end $pavement_list$;

CREATE OR REPLACE FUNCTION public.pn2_highway_pavement_distance_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '8s'
AS $function$
-- pavement-side-compat-v1
 select jsonb_build_object('kind','pavement-distance-v1','segments',coalesce(jsonb_agg(
   jsonb_build_object('id',p.id,'section_id',p.section_id,'km_start_m',p.km_start_m,
     'km_end_m',p.km_end_m,'side','both','lane',p.lane,'survey_year',p.survey_year,'is_active',p.is_active)
   || coalesce((select jsonb_object_agg(key,value)
     from jsonb_each(p.details) where key in ('road_type','roadType','road_form','roadForm',
      'lanes_left','lanesLeft','lanes_right','lanesRight','lanes_total','lanesTotal',
      'source_system','sourceSystem','isReadOnlySample')), '{}')
   order by r.route_code,cs.section_code,p.km_start_m,p.survey_year,p.lane,p.id),'[]'))
 from public.doh_highway_pavement_segments p
 join public.doh_highway_control_sections cs on cs.workspace_id=p.workspace_id and cs.id=p.section_id
 join public.doh_highway_routes r on r.workspace_id=cs.workspace_id and r.id=cs.route_id
 where p.workspace_id='00000000-0000-0000-0000-000000000001' and p.is_active;
$function$;

CREATE OR REPLACE FUNCTION public.pn2_highway_toggle_active(entity_kind text, target_id text, next_active boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
-- pavement-side-compat-v1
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
        'side', 'both',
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
      'side', 'both',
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
$function$;

CREATE OR REPLACE FUNCTION public.pn2_highway_upsert_pavement_segment(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
-- pavement-side-compat-v1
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
  if v_side <> 'both' then
    raise exception 'บัญชีผิวทางใช้หนึ่งแถวต่อช่วงทั้งสองฝั่ง ให้แยกข้อมูลด้วยช่องจราจรซ้ายและขวา';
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
      'side', 'both', 'lane', p.lane, 'surface_type', p.surface_type,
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
      'side', 'both', 'lane', p.lane, 'surface_type', p.surface_type,
      'width_m', p.width_m, 'km_start_m', p.km_start_m, 'km_end_m', p.km_end_m,
      'details', p.details, 'is_active', p.is_active
    )
    into v_id, v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid
      and p.is_active
      and p.section_id = v_section_id
      and p.survey_year = v_survey_year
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
      id, workspace_id, section_id, survey_year, lane, surface_type, width_m,
      km_start_m, km_end_m, geometry, details, is_active, geometry_revision
    ) values (
      v_id, v_uid, v_section_id, v_survey_year, v_lane, v_surface_type, v_width_m,
      v_km_start_m, v_km_end_m, v_geom, v_details, true, 1
    );
  end if;

  select jsonb_build_object(
    'id', p.id, 'section_id', p.section_id, 'survey_year', p.survey_year,
    'side', 'both', 'lane', p.lane, 'surface_type', p.surface_type,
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
$function$;

CREATE OR REPLACE FUNCTION public.pn2_highway_stage_import_internal_row_v1(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '30s'
AS $function$
-- pavement-side-compat-v1
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_kind text;
  v_file_name text;
  v_sha256 text;
  v_dataset_ver text;
  v_default_year integer := null;
  v_default_year_raw text;
  v_rows_json jsonb;
  v_batch_id text;
  v_row_count integer := 0;
  v_error_count integer := 0;
  v_warning_count integer := 0;
  v_dup_row_no integer;
  v_batch_doc jsonb;
  v_rows_doc jsonb;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'รูปแบบข้อมูลนำเข้า (payload) ไม่ถูกต้อง';
  end if;

  v_kind := btrim(coalesce(payload->>'kind', ''));
  v_file_name := btrim(coalesce(payload->>'file_name', payload->>'fileName', ''));
  v_sha256 := lower(btrim(coalesce(payload->>'file_sha256', payload->>'fileSha256', '')));
  v_dataset_ver := nullif(btrim(coalesce(payload->>'source_dataset_version', payload->>'sourceDatasetVersion', '')), '');
  v_default_year_raw := nullif(btrim(coalesce(payload->>'survey_year', payload->>'surveyYear', '')), '');
  v_rows_json := payload->'rows';

  if v_kind not in ('pavement_xml', 'row_csv') then
    raise exception 'ชนิดชุดนำเข้า (kind) ต้องเป็น pavement_xml หรือ row_csv';
  end if;
  if v_file_name = '' then
    raise exception 'กรุณาระบุชื่อไฟล์ (file_name)';
  end if;
  if v_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'ค่า file_sha256 ต้องเป็นรหัสฐานสิบหกความยาว 64 ตัวอักษร';
  end if;
  if v_default_year_raw is not null then
    if v_default_year_raw ~ '^[0-9]+$' and v_default_year_raw::integer between 1900 and 2700 then
      v_default_year := v_default_year_raw::integer;
    else
      raise exception 'ค่า survey_year ตั้งต้นไม่ถูกต้อง (ต้องเป็นปีระหว่าง 1900–2700)';
    end if;
  end if;
  if v_rows_json is null or jsonb_typeof(v_rows_json) <> 'array' then
    raise exception 'ฟิลด์ rows ต้องเป็น JSON array';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  if exists (
    select 1
    from public.doh_highway_import_batches b
    where b.workspace_id = v_uid
      and b.file_sha256 = v_sha256
      and b.status in ('staged', 'committed')
  ) then
    raise exception 'พบไฟล์ซ้ำ: ไฟล์นี้ (SHA-256: %) อยู่ในสถานะ staged หรือ committed แล้ว', v_sha256;
  end if;

  select dup.rno into v_dup_row_no
  from (
    select
      case
        when nullif(btrim(coalesce(e.elem->>'row_no', '')), '') ~ '^[0-9]+$'
          and (e.elem->>'row_no')::integer >= 1
        then (e.elem->>'row_no')::integer
        else e.ord::integer
      end as rno
    from jsonb_array_elements(v_rows_json) with ordinality as e(elem, ord)
    group by 1
    having count(*) > 1
    limit 1
  ) dup;

  if v_dup_row_no is not null then
    raise exception 'พบเลขแถว (row_no) ซ้ำในชุดนำเข้า: %', v_dup_row_no;
  end if;

  v_batch_id := 'HWY-B-' || upper(substr(md5(v_uid::text || '|' || v_kind || '|' || v_sha256 || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));

  insert into public.doh_highway_import_batches (
    id, workspace_id, kind, file_name, file_sha256, source_dataset_version, status
  ) values (
    v_batch_id, v_uid, v_kind, v_file_name, v_sha256, v_dataset_ver, 'staged'
  );

  with input_rows as (
    select
      case
        when nullif(btrim(coalesce(e.elem->>'row_no', '')), '') ~ '^[0-9]+$'
          and (e.elem->>'row_no')::integer >= 1
        then (e.elem->>'row_no')::integer
        else e.ord::integer
      end as row_no,
      case when jsonb_typeof(e.elem->'raw') = 'object' then e.elem->'raw' else '{}'::jsonb end as raw_doc,
      case when jsonb_typeof(e.elem->'normalized') = 'object' then e.elem->'normalized' else null end as norm_doc,
      case when jsonb_typeof(e.elem->'errors') = 'array' then e.elem->'errors' else '[]'::jsonb end as client_errors,
      case when jsonb_typeof(e.elem->'warnings') = 'array' then e.elem->'warnings' else '[]'::jsonb end as client_warnings
    from jsonb_array_elements(v_rows_json) with ordinality as e(elem, ord)
  ),
  extracted as (
    select
      ir.row_no,
      ir.raw_doc,
      ir.norm_doc,
      ir.client_errors,
      ir.client_warnings,
      nullif(btrim(coalesce(ir.norm_doc->>'section_id', ir.norm_doc->>'sectionId', '')), '') as section_id,
      nullif(btrim(coalesce(ir.norm_doc->>'survey_year', ir.norm_doc->>'surveyYear', '')), '') as year_raw,
      coalesce(ir.norm_doc->>'side', ir.norm_doc->>'direction', '') as side_raw,
      public.pn2_highway_normalize_side(coalesce(ir.norm_doc->>'side', ir.norm_doc->>'direction', '')) as side_val,
      coalesce(nullif(btrim(coalesce(ir.norm_doc->>'lane', '')), ''), 'all') as lane_val,
      nullif(btrim(coalesce(ir.norm_doc->>'surface_type', ir.norm_doc->>'surfaceType', '')), '') as surface_type,
      nullif(btrim(coalesce(ir.norm_doc->>'width_m', ir.norm_doc->>'widthM', '')), '') as width_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'row_width_left_m', ir.norm_doc->>'rowWidthLeftM', '')), '') as row_left_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'row_width_right_m', ir.norm_doc->>'rowWidthRightM', '')), '') as row_right_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'row_width_m', ir.norm_doc->>'rowWidthM', '')), '') as row_total_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'legal_reference', ir.norm_doc->>'legalReference', '')), '') as legal_reference,
      nullif(btrim(coalesce(ir.norm_doc->>'km_start_m', ir.norm_doc->>'kmStartM', '')), '') as km_start_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'km_end_m', ir.norm_doc->>'kmEndM', '')), '') as km_end_raw,
      public.pn2_highway_validate_geojson(ir.norm_doc->'geometry') as geom_check,
      cs.id as matched_section_id,
      cs.is_active as matched_section_active,
      cs.km_start_m as sec_km_start_m,
      cs.km_end_m as sec_km_end_m
    from input_rows ir
    left join public.doh_highway_control_sections cs
      on cs.workspace_id = v_uid
     and cs.id = nullif(btrim(coalesce(ir.norm_doc->>'section_id', ir.norm_doc->>'sectionId', '')), '')
  ),
  typed as (
    select
      ex.*,
      case
        when ex.year_raw is not null and ex.year_raw ~ '^[0-9]+$' and ex.year_raw::integer between 1900 and 2700
          then ex.year_raw::integer
        when ex.year_raw is null and v_default_year is not null
          then v_default_year
        else null
      end as survey_year,
      case
        when ex.km_start_raw ~ '^-?[0-9]+$' then ex.km_start_raw::integer
        else null
      end as km_start_m,
      case
        when ex.km_end_raw ~ '^-?[0-9]+$' then ex.km_end_raw::integer
        else null
      end as km_end_m,
      case
        when ex.width_raw is null then null
        when ex.width_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then ex.width_raw::numeric(8,2)
        else null
      end as width_m,
      case
        when ex.row_left_raw is not null and ex.row_left_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then ex.row_left_raw::numeric(8,2)
        when ex.row_left_raw is null and ex.row_right_raw is null and ex.row_total_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then
          case ex.side_val
            when 'left' then ex.row_total_raw::numeric(8,2)
            when 'both' then round((ex.row_total_raw::numeric / 2.0), 2)::numeric(8,2)
            else null
          end
        else null
      end as row_width_left_m,
      case
        when ex.row_right_raw is not null and ex.row_right_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then ex.row_right_raw::numeric(8,2)
        when ex.row_left_raw is null and ex.row_right_raw is null and ex.row_total_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then
          case ex.side_val
            when 'right' then ex.row_total_raw::numeric(8,2)
            when 'both' then round((ex.row_total_raw::numeric / 2.0), 2)::numeric(8,2)
            else null
          end
        else null
      end as row_width_right_m
    from extracted ex
  ),
  row_checked as (
    select
      t.*,
      (
        t.client_errors
        || case
          when t.norm_doc is null then
            case when jsonb_array_length(t.client_errors) = 0 then jsonb_build_array('ข้อมูล normalized ว่าง') else '[]'::jsonb end
          else (
            case when t.section_id is null then jsonb_build_array('กรุณาระบุตอนควบคุม (section_id)')
                 when t.matched_section_id is null then jsonb_build_array('ไม่พบตอนควบคุมที่ระบุในระบบ (' || t.section_id || ')')
                 when not t.matched_section_active then jsonb_build_array('ตอนควบคุมถูกปิดใช้งาน (' || t.section_id || ')')
                 else '[]'::jsonb end
            || case when t.km_start_m is null or t.km_start_m < 0 then jsonb_build_array('km_start_m ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป') else '[]'::jsonb end
            || case when t.km_end_m is null or (t.km_start_m is not null and t.km_end_m <= t.km_start_m) then jsonb_build_array('km_end_m ต้องเป็นจำนวนเต็มที่มากกว่า km_start_m') else '[]'::jsonb end
            || case when v_kind = 'pavement_xml' and t.side_val is distinct from 'both'
                 then jsonb_build_array('บัญชีผิวทางใช้หนึ่งแถวต่อช่วงทั้งสองฝั่ง ให้แยกข้อมูลด้วยช่องจราจรซ้ายและขวา')
                 when t.side_val is null then jsonb_build_array('side ไม่ถูกต้อง (' || t.side_raw || ') ต้องเป็น left, right หรือ both')
                 else '[]'::jsonb end
            || case when not coalesce((t.geom_check->>'valid')::boolean, false) then jsonb_build_array(coalesce(t.geom_check->>'error', 'geometry ไม่ถูกต้อง')) else '[]'::jsonb end
            || case when v_kind = 'pavement_xml' then (
                 case when t.survey_year is null then jsonb_build_array('กรุณาระบุปีสำรวจ (survey_year) ที่ถูกต้อง') else '[]'::jsonb end
                 || case when t.surface_type is null then jsonb_build_array('กรุณาระบุชนิดผิวทาง (surface_type)') else '[]'::jsonb end
                 || case when t.width_raw is not null and (t.width_m is null or t.width_m <= 0) then jsonb_build_array('width_m ต้องเป็นตัวเลขมากกว่า 0') else '[]'::jsonb end
               ) else (
                 case when t.row_left_raw is not null and (t.row_left_raw !~ '^-?[0-9]+(\.[0-9]+)?$' or t.row_left_raw::numeric < 0) then jsonb_build_array('row_width_left_m ต้องเป็นตัวเลข >= 0') else '[]'::jsonb end
                 || case when t.row_right_raw is not null and (t.row_right_raw !~ '^-?[0-9]+(\.[0-9]+)?$' or t.row_right_raw::numeric < 0) then jsonb_build_array('row_width_right_m ต้องเป็นตัวเลข >= 0') else '[]'::jsonb end
                 || case when t.row_total_raw is not null and (t.row_total_raw !~ '^-?[0-9]+(\.[0-9]+)?$' or t.row_total_raw::numeric < 0) then jsonb_build_array('row_width_m ต้องเป็นตัวเลข >= 0') else '[]'::jsonb end
               ) end
          )
        end
      ) as base_errors,
      (
        t.client_warnings
        || case
          when t.norm_doc is not null and t.matched_section_id is not null
               and t.km_start_m is not null and t.km_end_m is not null and t.km_end_m > t.km_start_m
               and (t.km_start_m < t.sec_km_start_m or t.km_end_m > t.sec_km_end_m)
          then jsonb_build_array('ช่วง กม. อยู่นอกช่วงตอนควบคุมอ้างอิง')
          else '[]'::jsonb
        end
        || case
          when t.norm_doc is not null and v_kind = 'row_csv'
               and t.row_left_raw is null and t.row_right_raw is null
               and t.row_total_raw is not null and t.side_val = 'both'
               and t.row_width_left_m is not null
          then jsonb_build_array('คำนวณความกว้างเขตทางซ้าย/ขวาจาก row_width_m รวมหารสอง')
          else '[]'::jsonb
        end
      ) as all_warnings,
      (
        t.norm_doc is not null
        and t.matched_section_id is not null
        and t.matched_section_active
        and t.km_start_m is not null and t.km_start_m >= 0
        and t.km_end_m is not null and t.km_end_m > t.km_start_m
        and t.side_val is not null
        and (v_kind <> 'pavement_xml' or t.survey_year is not null)
      ) as has_valid_interval
    from typed t
  ),
  overlap_checked as (
    select
      rc.*,
      (
        select min(prev.row_no)
        from row_checked prev
        where prev.row_no < rc.row_no
          and prev.has_valid_interval
          and rc.has_valid_interval
          and jsonb_array_length(prev.base_errors) = 0
          and prev.section_id = rc.section_id
          and (v_kind = 'pavement_xml' or prev.side_val = rc.side_val)
          and (
            v_kind <> 'pavement_xml'
            or (prev.survey_year = rc.survey_year and prev.lane_val = rc.lane_val)
          )
          and prev.km_start_m < rc.km_end_m
          and rc.km_start_m < prev.km_end_m
      ) as overlap_row_no
    from row_checked rc
  ),
  final_rows as (
    select
      oc.row_no,
      oc.raw_doc,
      case
        when oc.norm_doc is null then null
        else (case when v_kind = 'pavement_xml' then oc.norm_doc - 'side' else oc.norm_doc end) || jsonb_strip_nulls(jsonb_build_object(
          'section_id', oc.section_id,
          'survey_year', case when v_kind = 'pavement_xml' then oc.survey_year else null end,
          'side', case when v_kind = 'row_csv' then oc.side_val else null end,
          'lane', case when v_kind = 'pavement_xml' then oc.lane_val else null end,
          'surface_type', case when v_kind = 'pavement_xml' then oc.surface_type else null end,
          'width_m', case when v_kind = 'pavement_xml' then oc.width_m else null end,
          'row_width_left_m', case when v_kind = 'row_csv' then oc.row_width_left_m else null end,
          'row_width_right_m', case when v_kind = 'row_csv' then oc.row_width_right_m else null end,
          'legal_reference', case when v_kind = 'row_csv' then oc.legal_reference else null end,
          'km_start_m', oc.km_start_m,
          'km_end_m', oc.km_end_m
        )) || jsonb_build_object('geometry', oc.geom_check->'geom')
      end as stored_norm,
      (
        oc.base_errors
        || case
          when oc.overlap_row_no is not null
          then jsonb_build_array('ช่วง กม. ซ้ำซ้อนภายในชุดนำเข้ากับแถวที่ ' || oc.overlap_row_no::text)
          else '[]'::jsonb
        end
      ) as final_errors,
      oc.all_warnings as final_warnings
    from overlap_checked oc
  )
  insert into public.doh_highway_import_rows (
    workspace_id, batch_id, row_no, raw, normalized, errors, warnings
  )
  select
    v_uid, v_batch_id, fr.row_no, fr.raw_doc, fr.stored_norm, fr.final_errors, fr.final_warnings
  from final_rows fr
  order by fr.row_no;

  select
    count(*)::integer,
    count(*) filter (where jsonb_array_length(r.errors) > 0)::integer,
    count(*) filter (where jsonb_array_length(r.warnings) > 0)::integer
  into v_row_count, v_error_count, v_warning_count
  from public.doh_highway_import_rows r
  where r.batch_id = v_batch_id;

  update public.doh_highway_import_batches b
  set
    row_count = coalesce(v_row_count, 0),
    error_count = coalesce(v_error_count, 0),
    warning_count = coalesce(v_warning_count, 0)
  where b.id = v_batch_id;

  select jsonb_build_object(
    'id', b.id,
    'kind', b.kind,
    'file_name', b.file_name,
    'file_sha256', b.file_sha256,
    'source_dataset_version', b.source_dataset_version,
    'status', b.status,
    'row_count', b.row_count,
    'error_count', b.error_count,
    'warning_count', b.warning_count,
    'committed_count', b.committed_count,
    'skipped_count', b.skipped_count,
    'created_at', b.created_at,
    'committed_at', b.committed_at,
    'discarded_at', b.discarded_at
  ) into v_batch_doc
  from public.doh_highway_import_batches b
  where b.id = v_batch_id;

  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'row_no', r.row_no,
        'raw', r.raw,
        'normalized', r.normalized,
        'errors', r.errors,
        'warnings', r.warnings,
        'target_id', r.target_id
      )
      order by r.row_no
    )
    from public.doh_highway_import_rows r
    where r.batch_id = v_batch_id
  ), '[]'::jsonb) into v_rows_doc;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_batch_id, 'import_batch_stage', null, v_batch_doc
  );

  return jsonb_build_object(
    'batch', v_batch_doc,
    'rows', v_rows_doc
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.pn2_highway_commit_import_internal_row_v1(requested_batch_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '30s'
AS $function$
-- pavement-side-compat-v1
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_batch_id text := btrim(coalesce(requested_batch_id, ''));
  v_kind text;
  v_status text;
  v_before_batch jsonb;
  v_after_batch jsonb;
  v_committed integer := 0;
  v_skipped integer := 0;
  v_err_count integer := 0;
begin
  if v_batch_id = '' then
    raise exception 'กรุณาระบุรหัสชุดนำเข้า (batch_id)';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  select
    b.kind,
    b.status,
    jsonb_build_object(
      'id', b.id,
      'kind', b.kind,
      'file_name', b.file_name,
      'file_sha256', b.file_sha256,
      'source_dataset_version', b.source_dataset_version,
      'status', b.status,
      'row_count', b.row_count,
      'error_count', b.error_count,
      'warning_count', b.warning_count,
      'committed_count', b.committed_count,
      'skipped_count', b.skipped_count,
      'created_at', b.created_at,
      'committed_at', b.committed_at,
      'discarded_at', b.discarded_at
    ),
    b.committed_count,
    b.skipped_count
  into v_kind, v_status, v_before_batch, v_committed, v_skipped
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  if v_before_batch is null then
    raise exception 'ไม่พบชุดนำเข้า: %', v_batch_id;
  end if;

  if v_status = 'discarded' then
    raise exception 'ชุดนำเข้าถูกยกเลิกแล้ว ไม่สามารถยืนยันได้: %', v_batch_id;
  end if;

  if v_status = 'committed' then
    return jsonb_build_object(
      'batch', v_before_batch,
      'committed', v_committed,
      'skipped', v_skipped,
      'already_committed', true
    );
  end if;

  if v_kind = 'pavement_xml' then
    -- Do not silently reinterpret older staged rows recorded for a separate side.
    if exists (
      select 1 from public.doh_highway_import_rows r
      where r.workspace_id = v_uid and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0 and r.normalized is not null
        and public.pn2_highway_normalize_side(coalesce(r.normalized->>'side', r.normalized->>'direction', '')) is distinct from 'both'
    ) then
      raise exception 'บัญชีผิวทางใช้หนึ่งแถวต่อช่วงทั้งสองฝั่ง ให้แยกข้อมูลด้วยช่องจราจรซ้ายและขวา กรุณาตรวจตัวอย่างใหม่';
    end if;

    -- Flag non-exact overlap against existing active pavement segments
    with overlap_hits as (
      select
        r.id as import_row_id,
        min(seg.id) as conflict_seg_id
      from public.doh_highway_import_rows r
      join public.doh_highway_pavement_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.survey_year = (r.normalized->>'survey_year')::integer
       and seg.lane = coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all')
       and seg.km_start_m < (r.normalized->>'km_end_m')::integer
       and (r.normalized->>'km_start_m')::integer < seg.km_end_m
       and not (
         seg.km_start_m = (r.normalized->>'km_start_m')::integer
         and seg.km_end_m = (r.normalized->>'km_end_m')::integer
       )
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      group by r.id
    )
    update public.doh_highway_import_rows r
    set errors = r.errors || jsonb_build_array('ช่วง กม. ทับซ้อนกับช่วงผิวทางที่ใช้งานอยู่ (' || oh.conflict_seg_id || ')')
    from overlap_hits oh
    where r.id = oh.import_row_id;

    -- Check the preview identity/revision before any change to current pavement records.
    if exists (
      select 1
      from public.doh_highway_import_rows r
      left join public.doh_highway_pavement_segments p
        on p.workspace_id = v_uid and p.is_active
       and p.section_id = r.normalized->>'section_id'
       and p.survey_year = (r.normalized->>'survey_year')::integer
       and p.lane = coalesce(nullif(btrim(r.normalized->>'lane'),''),'all')
       and p.km_start_m = (r.normalized->>'km_start_m')::integer
       and p.km_end_m = (r.normalized->>'km_end_m')::integer
      where r.workspace_id = v_uid and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and jsonb_typeof(r.normalized->'pavement_details_v2') = 'object'
        and (
          p.id is distinct from nullif(r.normalized->>'pavement_expected_id','')
          or p.updated_at is distinct from nullif(r.normalized->>'pavement_expected_updated_at','')::timestamptz
        )
    ) then
      raise exception 'ข้อมูลผิวทางเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจข้อมูลก่อนนำเข้าอีกครั้ง';
    end if;

    -- Exact KM match -> update existing active segment (bump geometry_revision if geometry changed)
    with exact_matches as (
      select distinct on (seg.id)
        r.id as import_row_id,
        r.row_no,
        seg.id as seg_id,
        seg.section_id,
        r.normalized->>'surface_type' as new_surface_type,
        (r.normalized->>'width_m')::numeric(8,2) as new_width_m,
        case when jsonb_typeof(r.normalized->'pavement_details_v2') = 'object' then (
          select coalesce(jsonb_object_agg(d.key,d.value),'{}'::jsonb)
          from jsonb_each(r.normalized->'pavement_details_v2') d
          where case
            when d.key in ('lanes_left','lanes_right') then jsonb_typeof(d.value) = 'number' and (d.value #>> '{}') ~ '^[0-4]$'
            when d.key = 'median_width_m' then jsonb_typeof(d.value) = 'number' and (d.value #>> '{}') ~ '^[0-9]{1,4}(\.[0-9]{1,3})?$'
            when d.key = 'lane_details' then case when jsonb_typeof(d.value) = 'array' then
              jsonb_array_length(d.value) <= 8 and not exists (
                select 1 from jsonb_array_elements(d.value) as detail_entry(value)
                where jsonb_typeof(detail_entry.value) <> 'object' or coalesce(detail_entry.value->>'lane','') !~ '^[LR][1-4]$'
                  or coalesce(length(detail_entry.value->>'surface_type'),0) > 60 or coalesce(length(detail_entry.value->>'shoulder_type'),0) > 60
              ) else false end
            when d.key in ('median_type','eq','mission','road_type','road_form','province_name','amphoe_name','tambon_name','note') then
              jsonb_typeof(d.value) = 'string' and length(d.value #>> '{}') between 1 and (case when d.key='note' then 300 else 80 end)
            else false
          end
        ) else null end as new_details,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as new_geom,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'survey_year', seg.survey_year,
          'side', 'both',
          'lane', seg.lane,
          'surface_type', seg.surface_type,
          'width_m', seg.width_m,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as before_doc
      from public.doh_highway_import_rows r
      join public.doh_highway_pavement_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.survey_year = (r.normalized->>'survey_year')::integer
       and seg.lane = coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all')
       and seg.km_start_m = (r.normalized->>'km_start_m')::integer
       and seg.km_end_m = (r.normalized->>'km_end_m')::integer
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by seg.id, r.row_no
    ),
    updated_segs as (
      update public.doh_highway_pavement_segments seg
      set
        surface_type = case when em.new_details is not null then seg.surface_type else em.new_surface_type end,
        width_m = case when em.new_details is not null then seg.width_m else em.new_width_m end,
        details = case when em.new_details is not null then coalesce(seg.details,'{}'::jsonb) || em.new_details else seg.details end,
        geometry = case when em.new_details is not null then seg.geometry else em.new_geom end,
        geometry_revision = case
          when em.new_details is null and em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1
          else seg.geometry_revision
        end,
        source_batch_id = v_batch_id,
        updated_at = now()
      from exact_matches em
      where seg.id = em.seg_id
      returning
        em.import_row_id,
        seg.id as seg_id,
        seg.section_id,
        em.before_doc,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'survey_year', seg.survey_year,
          'side', 'both',
          'lane', seg.lane,
          'surface_type', seg.surface_type,
          'width_m', seg.width_m,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as after_doc
    ),
    mark_updated as (
      update public.doh_highway_import_rows r
      set target_id = us.seg_id
      from updated_segs us
      where r.id = us.import_row_id
      returning us.seg_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid, 'section', us.section_id, 'import_pavement_update', us.before_doc, us.after_doc
    from updated_segs us;

    -- Remaining error-free rows with target_id is null -> insert new pavement segments
    with new_candidates as (
      select distinct on (
        r.normalized->>'section_id',
        (r.normalized->>'survey_year')::integer,
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer
      )
        r.id as import_row_id,
        'HWY-PV-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,
        r.normalized->>'section_id' as section_id,
        (r.normalized->>'survey_year')::integer as survey_year,
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all') as lane,
        r.normalized->>'surface_type' as surface_type,
        (r.normalized->>'width_m')::numeric(8,2) as width_m,
        (r.normalized->>'km_start_m')::integer as km_start_m,
        (r.normalized->>'km_end_m')::integer as km_end_m,
        case when jsonb_typeof(r.normalized->'pavement_details_v2') = 'object' then (
          select coalesce(jsonb_object_agg(d.key,d.value),'{}'::jsonb)
          from jsonb_each(r.normalized->'pavement_details_v2') d
          where case
            when d.key in ('lanes_left','lanes_right') then jsonb_typeof(d.value) = 'number' and (d.value #>> '{}') ~ '^[0-4]$'
            when d.key = 'median_width_m' then jsonb_typeof(d.value) = 'number' and (d.value #>> '{}') ~ '^[0-9]{1,4}(\.[0-9]{1,3})?$'
            when d.key = 'lane_details' then case when jsonb_typeof(d.value) = 'array' then
              jsonb_array_length(d.value) <= 8 and not exists (
                select 1 from jsonb_array_elements(d.value) as detail_entry(value)
                where jsonb_typeof(detail_entry.value) <> 'object' or coalesce(detail_entry.value->>'lane','') !~ '^[LR][1-4]$'
                  or coalesce(length(detail_entry.value->>'surface_type'),0) > 60 or coalesce(length(detail_entry.value->>'shoulder_type'),0) > 60
              ) else false end
            when d.key in ('median_type','eq','mission','road_type','road_form','province_name','amphoe_name','tambon_name','note') then
              jsonb_typeof(d.value) = 'string' and length(d.value #>> '{}') between 1 and (case when d.key='note' then 300 else 80 end)
            else false
          end
        ) else null end as new_details,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as geometry
      from public.doh_highway_import_rows r
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and r.target_id is null
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by
        r.normalized->>'section_id',
        (r.normalized->>'survey_year')::integer,
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer,
        r.row_no
    ),
    inserted_segs as (
      insert into public.doh_highway_pavement_segments (
        id, workspace_id, section_id, survey_year, lane, surface_type, width_m,
        km_start_m, km_end_m, geometry, source_batch_id, is_active, geometry_revision, details
      )
      select
        nc.new_id, v_uid, nc.section_id, nc.survey_year, nc.lane, nc.surface_type, nc.width_m,
        nc.km_start_m, nc.km_end_m, nc.geometry, v_batch_id, true, 1, coalesce(nc.new_details,'{}'::jsonb)
      from new_candidates nc
      returning
        id, section_id, survey_year, lane, surface_type, width_m,
        km_start_m, km_end_m, geometry_revision, source_batch_id, is_active
    ),
    mark_inserted as (
      update public.doh_highway_import_rows r
      set target_id = nc.new_id
      from new_candidates nc
      where r.id = nc.import_row_id
      returning nc.new_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid,
      'section',
      ins.section_id,
      'import_pavement_create',
      null,
      jsonb_build_object(
        'id', ins.id,
        'section_id', ins.section_id,
        'survey_year', ins.survey_year,
        'side', 'both',
        'lane', ins.lane,
        'surface_type', ins.surface_type,
        'width_m', ins.width_m,
        'km_start_m', ins.km_start_m,
        'km_end_m', ins.km_end_m,
        'geometry_revision', ins.geometry_revision,
        'source_batch_id', ins.source_batch_id,
        'is_active', ins.is_active
      )
    from inserted_segs ins;

  else
    -- kind = 'row_csv'
    with overlap_hits as (
      select
        r.id as import_row_id,
        min(seg.id) as conflict_seg_id
      from public.doh_highway_import_rows r
      join public.doh_highway_row_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.km_start_m < (r.normalized->>'km_end_m')::integer
       and (r.normalized->>'km_start_m')::integer < seg.km_end_m
       and not (
         seg.km_start_m = (r.normalized->>'km_start_m')::integer
         and seg.km_end_m = (r.normalized->>'km_end_m')::integer
       )
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      group by r.id
    )
    update public.doh_highway_import_rows r
    set errors = r.errors || jsonb_build_array('ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (' || oh.conflict_seg_id || ')')
    from overlap_hits oh
    where r.id = oh.import_row_id;

    with exact_matches as (
      select distinct on (seg.id)
        r.id as import_row_id,
        r.row_no,
        seg.id as seg_id,
        seg.section_id,
        (r.normalized->>'row_width_left_m')::numeric(8,2) as new_left_m,
        (r.normalized->>'row_width_right_m')::numeric(8,2) as new_right_m,
        nullif(btrim(coalesce(r.normalized->>'legal_reference', '')), '') as new_legal_ref,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as new_geom,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'side', seg.side,
          'row_width_left_m', seg.row_width_left_m,
          'row_width_right_m', seg.row_width_right_m,
          'legal_reference', seg.legal_reference,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as before_doc
      from public.doh_highway_import_rows r
      join public.doh_highway_row_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.km_start_m = (r.normalized->>'km_start_m')::integer
       and seg.km_end_m = (r.normalized->>'km_end_m')::integer
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by seg.id, r.row_no
    ),
    updated_segs as (
      update public.doh_highway_row_segments seg
      set
        row_width_left_m = coalesce(em.new_left_m, seg.row_width_left_m),
        row_width_right_m = coalesce(em.new_right_m, seg.row_width_right_m),
        legal_reference = coalesce(em.new_legal_ref, seg.legal_reference),
        geometry = coalesce(em.new_geom, seg.geometry),
        geometry_revision = case
          when em.new_geom is not null and em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1
          else seg.geometry_revision
        end,
        source_batch_id = v_batch_id,
        updated_at = now()
      from exact_matches em
      where seg.id = em.seg_id
        and (
          (em.new_left_m is not null and em.new_left_m is distinct from seg.row_width_left_m)
          or (em.new_right_m is not null and em.new_right_m is distinct from seg.row_width_right_m)
          or (em.new_legal_ref is not null and em.new_legal_ref is distinct from seg.legal_reference)
          or (em.new_geom is not null and em.new_geom is distinct from seg.geometry)
        )
      returning
        em.import_row_id,
        seg.id as seg_id,
        seg.section_id,
        em.before_doc,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'side', seg.side,
          'row_width_left_m', seg.row_width_left_m,
          'row_width_right_m', seg.row_width_right_m,
          'legal_reference', seg.legal_reference,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as after_doc
    ),
    mark_updated as (
      update public.doh_highway_import_rows r
      set target_id = us.seg_id
      from updated_segs us
      where r.id = us.import_row_id
      returning us.seg_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid, 'section', us.section_id, 'import_row_update', us.before_doc, us.after_doc
    from updated_segs us;

    with new_candidates as (
      select distinct on (
        r.normalized->>'section_id',
        coalesce(r.normalized->>'side', 'both'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer
      )
        r.id as import_row_id,
        'HWY-ROW-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,
        r.normalized->>'section_id' as section_id,
        (r.normalized->>'km_start_m')::integer as km_start_m,
        (r.normalized->>'km_end_m')::integer as km_end_m,
        coalesce(r.normalized->>'side', 'both') as side,
        (r.normalized->>'row_width_left_m')::numeric(8,2) as row_width_left_m,
        (r.normalized->>'row_width_right_m')::numeric(8,2) as row_width_right_m,
        nullif(btrim(coalesce(r.normalized->>'legal_reference', '')), '') as legal_reference,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as geometry
      from public.doh_highway_import_rows r
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and r.target_id is null
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
        and not exists (
          select 1
          from public.doh_highway_row_segments seg
          where seg.workspace_id = v_uid and seg.is_active
            and seg.section_id = r.normalized->>'section_id'
            and seg.side = coalesce(r.normalized->>'side', 'both')
            and seg.km_start_m = (r.normalized->>'km_start_m')::integer
            and seg.km_end_m = (r.normalized->>'km_end_m')::integer
        )
      order by
        r.normalized->>'section_id',
        coalesce(r.normalized->>'side', 'both'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer,
        r.row_no
    ),
    inserted_segs as (
      insert into public.doh_highway_row_segments (
        id, workspace_id, section_id, km_start_m, km_end_m, side,
        row_width_left_m, row_width_right_m, legal_reference, geometry,
        source_batch_id, is_active, geometry_revision
      )
      select
        nc.new_id, v_uid, nc.section_id, nc.km_start_m, nc.km_end_m, nc.side,
        nc.row_width_left_m, nc.row_width_right_m, nc.legal_reference, nc.geometry,
        v_batch_id, true, 1
      from new_candidates nc
      returning
        id, section_id, km_start_m, km_end_m, side, row_width_left_m, row_width_right_m,
        legal_reference, geometry_revision, source_batch_id, is_active
    ),
    mark_inserted as (
      update public.doh_highway_import_rows r
      set target_id = nc.new_id
      from new_candidates nc
      where r.id = nc.import_row_id
      returning nc.new_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid,
      'section',
      ins.section_id,
      'import_row_create',
      null,
      jsonb_build_object(
        'id', ins.id,
        'section_id', ins.section_id,
        'km_start_m', ins.km_start_m,
        'km_end_m', ins.km_end_m,
        'side', ins.side,
        'row_width_left_m', ins.row_width_left_m,
        'row_width_right_m', ins.row_width_right_m,
        'legal_reference', ins.legal_reference,
        'geometry_revision', ins.geometry_revision,
        'source_batch_id', ins.source_batch_id,
        'is_active', ins.is_active
      )
    from inserted_segs ins;
  end if;

  select
    count(*) filter (where r.target_id is not null)::integer,
    count(*) filter (where r.target_id is null)::integer,
    count(*) filter (where jsonb_array_length(r.errors) > 0)::integer
  into v_committed, v_skipped, v_err_count
  from public.doh_highway_import_rows r
  where r.workspace_id = v_uid and r.batch_id = v_batch_id;

  update public.doh_highway_import_batches b
  set
    status = 'committed',
    committed_at = now(),
    committed_count = coalesce(v_committed, 0),
    skipped_count = coalesce(v_skipped, 0),
    error_count = coalesce(v_err_count, 0)
  where b.workspace_id = v_uid and b.id = v_batch_id;

  select jsonb_build_object(
    'id', b.id,
    'kind', b.kind,
    'file_name', b.file_name,
    'file_sha256', b.file_sha256,
    'source_dataset_version', b.source_dataset_version,
    'status', b.status,
    'row_count', b.row_count,
    'error_count', b.error_count,
    'warning_count', b.warning_count,
    'committed_count', b.committed_count,
    'skipped_count', b.skipped_count,
    'created_at', b.created_at,
    'committed_at', b.committed_at,
    'discarded_at', b.discarded_at
  ) into v_after_batch
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_batch_id, 'import_batch_commit', v_before_batch, v_after_batch
  );

  return jsonb_build_object(
    'batch', v_after_batch,
    'committed', coalesce(v_committed, 0),
    'skipped', coalesce(v_skipped, 0),
    'already_committed', false
  );
end;
$function$;

notify pgrst, 'reload schema';

commit;
