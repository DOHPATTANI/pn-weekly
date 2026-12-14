-- Exact matched ROW fields only change when explicitly supplied and different.
begin;

-- Refuse to replace any unexpected definition. The two known baselines are the
-- checked-in schema and the observed production pavement compatibility version.
do $pn_row_preflight$
declare current_body text;
begin
 select md5(prosrc) into current_body from pg_proc
 where oid=to_regprocedure('public.pn2_highway_commit_import(text)');
 if current_body is null or current_body not in (
  'dd145e4d79387b3ff7a1529a023d5d02',
  'f425d9fcdb5413d93b0a7a63d3a2ebbd',
  '83eaae4215f2a9a579f2aa382c88d91a'
 ) then
  raise exception 'ระบบนำเข้าเปลี่ยนรุ่น กรุณาตรวจสอบก่อนปล่อยการแก้ไข';
 end if;
end $pn_row_preflight$;
create or replace function public.pn2_highway_commit_import(requested_batch_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '30s'
as $fn$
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
       and seg.side = coalesce(r.normalized->>'side', 'both')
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
       and p.side = coalesce(r.normalized->>'side','both')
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
          'side', seg.side,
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
       and seg.side = coalesce(r.normalized->>'side', 'both')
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
          'side', seg.side,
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
        coalesce(r.normalized->>'side', 'both'),
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer
      )
        r.id as import_row_id,
        'HWY-PV-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,
        r.normalized->>'section_id' as section_id,
        (r.normalized->>'survey_year')::integer as survey_year,
        coalesce(r.normalized->>'side', 'both') as side,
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
        coalesce(r.normalized->>'side', 'both'),
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer,
        r.row_no
    ),
    inserted_segs as (
      insert into public.doh_highway_pavement_segments (
        id, workspace_id, section_id, survey_year, side, lane, surface_type, width_m,
        km_start_m, km_end_m, geometry, source_batch_id, is_active, geometry_revision, details
      )
      select
        nc.new_id, v_uid, nc.section_id, nc.survey_year, nc.side, nc.lane, nc.surface_type, nc.width_m,
        nc.km_start_m, nc.km_end_m, nc.geometry, v_batch_id, true, 1, coalesce(nc.new_details,'{}'::jsonb)
      from new_candidates nc
      returning
        id, section_id, survey_year, side, lane, surface_type, width_m,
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
        'side', ins.side,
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
$fn$;
notify pgrst, 'reload schema';
commit;
