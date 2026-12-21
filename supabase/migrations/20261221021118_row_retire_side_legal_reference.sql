-- ROW-only physical side/legal ref retirement; apply after pavement compatibility.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';

do $preflight$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001'::uuid;
 has_side boolean; has_legal boolean;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway',0));
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0));
 lock table public.doh_highway_row_segments in access exclusive mode;
 select exists(select from pg_attribute where attrelid='public.doh_highway_row_segments'::regclass and attname='side' and not attisdropped),
  exists(select from pg_attribute where attrelid='public.doh_highway_row_segments'::regclass and attname='legal_reference' and not attisdropped)
 into has_side,has_legal;
 if has_side is distinct from has_legal then raise exception 'ROW phase v2 has an incomplete prior physical shape'; end if;
 if has_side then
  if exists(select from public.doh_highway_row_segments where side is distinct from 'both') then
   raise exception using errcode='23514',message='พบประวัติเขตทางที่ไม่ใช่ทั้งสองฝั่ง ยังไม่ได้ตัดคอลัมน์';
  end if;
  if exists(select from public.doh_highway_row_segments where btrim(coalesce(legal_reference,''))<>'') then
   raise exception using errcode='23514',message='พบข้อมูลอ้างอิงเขตทางเดิม ยังไม่ได้ตัดคอลัมน์';
  end if;
  if exists(select from public.doh_highway_row_segments a
   join public.doh_highway_row_segments b on a.workspace_id=b.workspace_id and a.section_id=b.section_id and a.id<b.id
   where a.is_active and b.is_active and a.km_start_m<b.km_end_m and b.km_start_m<a.km_end_m) then
   raise exception using errcode='23P01',message='พบช่วงเขตทางทับซ้อนเมื่อไม่นับฝั่ง ยังไม่ได้ตัดคอลัมน์';
  end if;
 end if;
 if not exists(select from pg_attribute a join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
 where a.attrelid='public.doh_highway_row_segments'::regclass and a.attname='distance_km' and not a.attisdropped
  and a.attgenerated='s' and format_type(a.atttypid,a.atttypmod)='numeric(10,3)'
  and regexp_replace(pg_get_expr(d.adbin,d.adrelid),'[[:space:]()]','','g')='km_end_m-km_start_m::numeric/1000.0') then
   raise exception 'ROW distance_km must be the installed stored station difference';
 end if;
end;
$preflight$;

alter table public.doh_highway_row_segments
 add column if not exists row_width_m numeric(9,2) generated always as (row_width_left_m+row_width_right_m) stored;
do $width$
begin
 if not exists(select from pg_attribute a join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
 where a.attrelid='public.doh_highway_row_segments'::regclass and a.attname='row_width_m' and not a.attisdropped
  and a.attgenerated='s' and format_type(a.atttypid,a.atttypmod)='numeric(9,2)'
  and regexp_replace(pg_get_expr(d.adbin,d.adrelid),'[[:space:]()]','','g')='row_width_left_m+row_width_right_m') then
  raise exception 'ROW row_width_m must be the stored sum of recorded widths';
 end if;
end;
$width$;

-- Calculated CSV columns are checks only, not authorities for changing dimensions.
create or replace function public.pn2_row_shape_input_error_v2(doc jsonb)
returns text language plpgsql immutable set search_path='' as $body$
declare
 total text:=nullif(btrim(coalesce(doc->>'row_width_m',doc->>'rowWidthM')),'');
 left_m text:=nullif(btrim(coalesce(doc->>'row_width_left_m',doc->>'rowWidthLeftM')),'');
 right_m text:=nullif(btrim(coalesce(doc->>'row_width_right_m',doc->>'rowWidthRightM')),'');
 distance text:=nullif(btrim(coalesce(doc->>'distance_km',doc->>'distanceKm')),'');
 start_m text:=nullif(btrim(coalesce(doc->>'km_start_m',doc->>'kmStartM')),'');
 end_m text:=nullif(btrim(coalesce(doc->>'km_end_m',doc->>'kmEndM')),'');
begin
 if (nullif(btrim(doc->>'side'),'') is not null and public.pn2_highway_normalize_side(doc->>'side') is distinct from 'both')
 or (nullif(btrim(doc->>'direction'),'') is not null and public.pn2_highway_normalize_side(doc->>'direction') is distinct from 'both') then
  return 'บัญชีเขตทางไม่แยกเป็นรายการตามฝั่ง กรุณากรอกความกว้างซ้ายและขวาตามข้อมูลจริง';
 end if;
 if nullif(btrim(doc->>'legal_reference'),'') is not null or nullif(btrim(doc->>'legalReference'),'') is not null then
  return 'รูปแบบบัญชีเขตทางนี้ไม่มีช่องอ้างอิง โปรดตรวจไฟล์ก่อนยืนยัน';
 end if;
 if total is not null then
  if total!~'^[0-9]{1,7}(\.[0-9]{1,2})?$' or left_m is null or right_m is null
     or left_m!~'^[0-9]{1,6}(\.[0-9]{1,2})?$' or right_m!~'^[0-9]{1,6}(\.[0-9]{1,2})?$' then
   return 'กรอกความกว้างซ้ายและขวาตามข้อมูลจริง ไม่แบ่งจากความกว้างรวม';
  end if;
  if total::numeric<>left_m::numeric+right_m::numeric then return 'ความกว้างเขตทางทั้งหมดไม่ตรงกับผลรวมซ้ายและขวา'; end if;
 end if;
 if distance is not null then
  if distance!~'^[0-9]{1,7}(\.[0-9]{1,3})?$' or start_m is null or end_m is null
   or start_m!~'^[0-9]{1,10}$' or end_m!~'^[0-9]{1,10}$' then return 'ระยะทางต้องตรงกับช่วง กม.'; end if;
  if distance::numeric<>(end_m::numeric-start_m::numeric)/1000 then return 'ระยะทางไม่ตรงกับช่วง กม.'; end if;
 end if;
 return null;
end;
$body$;
revoke all on function public.pn2_row_shape_input_error_v2(jsonb) from public,anon,authenticated,service_role;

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
  v_km_start_m integer := nullif(btrim(coalesce(payload->>'km_start_m', payload->>'kmStartM', '')), '')::integer;
  v_km_end_m integer := nullif(btrim(coalesce(payload->>'km_end_m', payload->>'kmEndM', '')), '')::integer;
  v_left_m numeric(8,2) := nullif(btrim(coalesce(payload->>'row_width_left_m', payload->>'rowWidthLeftM', '')), '')::numeric(8,2);
  v_right_m numeric(8,2) := nullif(btrim(coalesce(payload->>'row_width_right_m', payload->>'rowWidthRightM', '')), '')::numeric(8,2);
  v_geom jsonb := case when payload ? 'geometry' and jsonb_typeof(payload->'geometry') = 'object' then payload->'geometry' else null end;
  v_conflict_id text;
  v_bad text;
  v_before jsonb;
  v_after jsonb;
  v_is_update boolean := false;
  v_insert_only boolean := coalesce(payload->'insert_only'='true'::jsonb,false);
begin
  if payload ? 'insert_only' and jsonb_typeof(payload->'insert_only') is distinct from 'boolean' then
    raise exception using errcode='22023',message='คำสั่งเพิ่มรายการเขตทางไม่ถูกต้อง';
  end if;
  if v_insert_only and v_id is not null then
    raise exception using errcode='22023',message='การเพิ่มรายการเขตทางใหม่ต้องไม่ระบุรหัสรายการเดิม';
  end if;
  v_bad:=public.pn2_row_shape_input_error_v2(payload);
  if v_bad is not null then raise exception using errcode='22023',message=v_bad; end if;
  if v_section_id is null then
    raise exception 'กรุณาระบุตอนควบคุม (section_id)';
  end if;
  if not exists (
    select 1 from public.doh_highway_control_sections cs
    where cs.workspace_id = v_uid and cs.id = v_section_id and cs.is_active
  ) then
    raise exception 'ไม่พบตอนควบคุมที่ใช้งานอยู่: %', v_section_id;
  end if;
  if v_km_start_m is null or v_km_end_m is null or v_km_start_m < 0 or v_km_end_m <= v_km_start_m then
    raise exception 'ช่วง กม. ไม่ถูกต้อง (กม. สิ้นสุดต้องมากกว่า กม. เริ่มต้น)';
  end if;
  if (v_left_m is not null and v_left_m < 0) or (v_right_m is not null and v_right_m < 0) then
    raise exception 'ความกว้างเขตทางต้องไม่ติดลบ';
  end if;


  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  if v_id is not null then
    select jsonb_build_object(
      'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m, 'side', 'both', 'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m, 'legal_reference', null,
      'is_active', rw.is_active
    ) into v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_id;

    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  if not v_is_update and not v_insert_only then
    select rw.id, jsonb_build_object(
      'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m, 'side', 'both', 'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m, 'legal_reference', null,
      'is_active', rw.is_active
    )
    into v_id, v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid
      and rw.is_active
      and rw.section_id = v_section_id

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

    and rw.km_start_m < v_km_end_m
    and v_km_start_m < rw.km_end_m;

  if v_conflict_id is not null then
    if v_insert_only then
      raise exception using errcode='23P01',message='ช่วง กม. นี้มีรายการเขตทางอยู่แล้ว กรุณาโหลดข้อมูลล่าสุดก่อนเพิ่มรายการ';
    end if;
    raise exception 'ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (%)', v_conflict_id;
  end if;

  if v_is_update then
    update public.doh_highway_row_segments rw
    set
      section_id = v_section_id,
      km_start_m = v_km_start_m,
      km_end_m = v_km_end_m,

      row_width_left_m = v_left_m,
      row_width_right_m = v_right_m,

      geometry = coalesce(v_geom, rw.geometry),
      geometry_revision = case
        when v_geom is not null and v_geom is distinct from rw.geometry then rw.geometry_revision + 1
        else rw.geometry_revision
      end,

      is_active = true,
      updated_at = now()
    where rw.workspace_id = v_uid and rw.id = v_id;
  else
    v_id := coalesce(
      v_id,
      'HWY-ROW-' || upper(substr(md5(v_uid::text || '|' || v_section_id || '|' || v_km_start_m::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12))
    );
    insert into public.doh_highway_row_segments (
      id, workspace_id, section_id, km_start_m, km_end_m,
      row_width_left_m, row_width_right_m, geometry, details, is_active, geometry_revision
    ) values (
      v_id, v_uid, v_section_id, v_km_start_m, v_km_end_m,
      v_left_m, v_right_m, v_geom, '{}'::jsonb, true, 1
    );
  end if;

  select jsonb_build_object(
    'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
    'km_end_m', rw.km_end_m, 'side', 'both', 'row_width_left_m', rw.row_width_left_m,
    'row_width_right_m', rw.row_width_right_m, 'legal_reference', null,
    'details', rw.details,'distance_km',rw.distance_km,'row_width_m',rw.row_width_m, 'is_active', rw.is_active, 'updated_at', rw.updated_at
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


-- Checked exact source replacements: unrelated branches remain byte-for-byte.
do $patch$
declare p jsonb; f text; old_fragment text; new_fragment text; actual integer;
begin
 if not exists(select from pg_attribute where attrelid='public.doh_highway_row_segments'::regclass
   and attname='side' and not attisdropped) then return; end if;
 for p in select value from jsonb_array_elements($replacements$[{"sig":"pn2_highway_stage_import_internal_row_v1(jsonb)","before":"  v_rows_json := payload->'rows';","after":"  v_rows_json := payload->'rows';\n  if v_kind='row_csv' and jsonb_typeof(v_rows_json)='array' then\n   select coalesce(jsonb_agg(\n    case when jsonb_typeof(e)='object' and jsonb_typeof(e->'normalized')='object' then\n     jsonb_set(jsonb_set(e,'{normalized}',\n       (case when bad is null then e->'normalized' else (e->'normalized') - array['row_width_m','rowWidthM'] end)\n       ||'{\"pn_row_shape_v2\":true}'::jsonb),'{errors}',case when jsonb_typeof(e->'errors')='array' then e->'errors' else '[]'::jsonb end\n       ||case when bad is null then '[]'::jsonb else jsonb_build_array(bad) end)\n    else e end order by pos),'[]'::jsonb)\n   into v_rows_json\n   from jsonb_array_elements(v_rows_json) with ordinality f(e,pos)\n   cross join lateral(select public.pn2_row_shape_input_error_v2(e->'normalized') bad) check_input;\n  end if;","count":1},{"sig":"pn2_highway_commit_import_internal_row_v1(text)","before":"  else\n    -- kind = 'row_csv'\n    with overlap_hits as (\n      select\n        r.id as import_row_id,\n        min(seg.id) as conflict_seg_id\n      from public.doh_highway_import_rows r\n      join public.doh_highway_row_segments seg\n        on seg.workspace_id = v_uid\n       and seg.is_active\n       and seg.section_id = r.normalized->>'section_id'\n       and seg.side = coalesce(r.normalized->>'side', 'both')\n       and seg.km_start_m < (r.normalized->>'km_end_m')::integer\n       and (r.normalized->>'km_start_m')::integer < seg.km_end_m\n       and not (\n         seg.km_start_m = (r.normalized->>'km_start_m')::integer\n         and seg.km_end_m = (r.normalized->>'km_end_m')::integer\n       )\n      where r.workspace_id = v_uid\n        and r.batch_id = v_batch_id\n        and jsonb_array_length(r.errors) = 0\n        and r.normalized is not null\n      group by r.id\n    )\n    update public.doh_highway_import_rows r\n    set errors = r.errors || jsonb_build_array('ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (' || oh.conflict_seg_id || ')')\n    from overlap_hits oh\n    where r.id = oh.import_row_id;\n\n    with exact_matches as (\n      select distinct on (seg.id)\n        r.id as import_row_id,\n        r.row_no,\n        seg.id as seg_id,\n        seg.section_id,\n        (r.normalized->>'row_width_left_m')::numeric(8,2) as new_left_m,\n        (r.normalized->>'row_width_right_m')::numeric(8,2) as new_right_m,\n        nullif(btrim(coalesce(r.normalized->>'legal_reference', '')), '') as new_legal_ref,\n        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'\n             then r.normalized->'geometry' else null end as new_geom,\n        jsonb_build_object(\n          'id', seg.id,\n          'section_id', seg.section_id,\n          'km_start_m', seg.km_start_m,\n          'km_end_m', seg.km_end_m,\n          'side', seg.side,\n          'row_width_left_m', seg.row_width_left_m,\n          'row_width_right_m', seg.row_width_right_m,\n          'legal_reference', seg.legal_reference,\n          'geometry_revision', seg.geometry_revision,\n          'source_batch_id', seg.source_batch_id,\n          'is_active', seg.is_active\n        ) as before_doc\n      from public.doh_highway_import_rows r\n      join public.doh_highway_row_segments seg\n        on seg.workspace_id = v_uid\n       and seg.is_active\n       and seg.section_id = r.normalized->>'section_id'\n       and seg.side = coalesce(r.normalized->>'side', 'both')\n       and seg.km_start_m = (r.normalized->>'km_start_m')::integer\n       and seg.km_end_m = (r.normalized->>'km_end_m')::integer\n      where r.workspace_id = v_uid\n        and r.batch_id = v_batch_id\n        and jsonb_array_length(r.errors) = 0\n        and r.normalized is not null\n      order by seg.id, r.row_no\n    ),\n    updated_segs as (\n      update public.doh_highway_row_segments seg\n      set\n        row_width_left_m = coalesce(em.new_left_m, seg.row_width_left_m),\n        row_width_right_m = coalesce(em.new_right_m, seg.row_width_right_m),\n        legal_reference = coalesce(em.new_legal_ref, seg.legal_reference),\n        geometry = coalesce(em.new_geom, seg.geometry),\n        geometry_revision = case\n          when em.new_geom is not null and em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1\n          else seg.geometry_revision\n        end,\n        source_batch_id = v_batch_id,\n        updated_at = now()\n      from exact_matches em\n      where seg.id = em.seg_id\n        and (\n          (em.new_left_m is not null and em.new_left_m is distinct from seg.row_width_left_m)\n          or (em.new_right_m is not null and em.new_right_m is distinct from seg.row_width_right_m)\n          or (em.new_legal_ref is not null and em.new_legal_ref is distinct from seg.legal_reference)\n          or (em.new_geom is not null and em.new_geom is distinct from seg.geometry)\n        )\n      returning\n        em.import_row_id,\n        seg.id as seg_id,\n        seg.section_id,\n        em.before_doc,\n        jsonb_build_object(\n          'id', seg.id,\n          'section_id', seg.section_id,\n          'km_start_m', seg.km_start_m,\n          'km_end_m', seg.km_end_m,\n          'side', seg.side,\n          'row_width_left_m', seg.row_width_left_m,\n          'row_width_right_m', seg.row_width_right_m,\n          'legal_reference', seg.legal_reference,\n          'geometry_revision', seg.geometry_revision,\n          'source_batch_id', seg.source_batch_id,\n          'is_active', seg.is_active\n        ) as after_doc\n    ),\n    mark_updated as (\n      update public.doh_highway_import_rows r\n      set target_id = us.seg_id\n      from updated_segs us\n      where r.id = us.import_row_id\n      returning us.seg_id\n    )\n    insert into public.doh_highway_audit_log (\n      workspace_id, entity_kind, entity_id, action, before_doc, after_doc\n    )\n    select\n      v_uid, 'section', us.section_id, 'import_row_update', us.before_doc, us.after_doc\n    from updated_segs us;\n\n    with new_candidates as (\n      select distinct on (\n        r.normalized->>'section_id',\n        coalesce(r.normalized->>'side', 'both'),\n        (r.normalized->>'km_start_m')::integer,\n        (r.normalized->>'km_end_m')::integer\n      )\n        r.id as import_row_id,\n        'HWY-ROW-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,\n        r.normalized->>'section_id' as section_id,\n        (r.normalized->>'km_start_m')::integer as km_start_m,\n        (r.normalized->>'km_end_m')::integer as km_end_m,\n        coalesce(r.normalized->>'side', 'both') as side,\n        (r.normalized->>'row_width_left_m')::numeric(8,2) as row_width_left_m,\n        (r.normalized->>'row_width_right_m')::numeric(8,2) as row_width_right_m,\n        nullif(btrim(coalesce(r.normalized->>'legal_reference', '')), '') as legal_reference,\n        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'\n             then r.normalized->'geometry' else null end as geometry\n      from public.doh_highway_import_rows r\n      where r.workspace_id = v_uid\n        and r.batch_id = v_batch_id\n        and r.target_id is null\n        and jsonb_array_length(r.errors) = 0\n        and r.normalized is not null\n        and not exists (\n          select 1\n          from public.doh_highway_row_segments seg\n          where seg.workspace_id = v_uid and seg.is_active\n            and seg.section_id = r.normalized->>'section_id'\n            and seg.side = coalesce(r.normalized->>'side', 'both')\n            and seg.km_start_m = (r.normalized->>'km_start_m')::integer\n            and seg.km_end_m = (r.normalized->>'km_end_m')::integer\n        )\n      order by\n        r.normalized->>'section_id',\n        coalesce(r.normalized->>'side', 'both'),\n        (r.normalized->>'km_start_m')::integer,\n        (r.normalized->>'km_end_m')::integer,\n        r.row_no\n    ),\n    inserted_segs as (\n      insert into public.doh_highway_row_segments (\n        id, workspace_id, section_id, km_start_m, km_end_m, side,\n        row_width_left_m, row_width_right_m, legal_reference, geometry,\n        source_batch_id, is_active, geometry_revision\n      )\n      select\n        nc.new_id, v_uid, nc.section_id, nc.km_start_m, nc.km_end_m, nc.side,\n        nc.row_width_left_m, nc.row_width_right_m, nc.legal_reference, nc.geometry,\n        v_batch_id, true, 1\n      from new_candidates nc\n      returning\n        id, section_id, km_start_m, km_end_m, side, row_width_left_m, row_width_right_m,\n        legal_reference, geometry_revision, source_batch_id, is_active\n    ),\n    mark_inserted as (\n      update public.doh_highway_import_rows r\n      set target_id = nc.new_id\n      from new_candidates nc\n      where r.id = nc.import_row_id\n      returning nc.new_id\n    )\n    insert into public.doh_highway_audit_log (\n      workspace_id, entity_kind, entity_id, action, before_doc, after_doc\n    )\n    select\n      v_uid,\n      'section',\n      ins.section_id,\n      'import_row_create',\n      null,\n      jsonb_build_object(\n        'id', ins.id,\n        'section_id', ins.section_id,\n        'km_start_m', ins.km_start_m,\n        'km_end_m', ins.km_end_m,\n        'side', ins.side,\n        'row_width_left_m', ins.row_width_left_m,\n        'row_width_right_m', ins.row_width_right_m,\n        'legal_reference', ins.legal_reference,\n        'geometry_revision', ins.geometry_revision,\n        'source_batch_id', ins.source_batch_id,\n        'is_active', ins.is_active\n      )\n    from inserted_segs ins;","after":"  else\n    -- kind = 'row_csv'\n    if exists(select from public.doh_highway_import_rows ro\n       where ro.workspace_id=v_uid and ro.batch_id=v_batch_id and ro.normalized is not null\n         and jsonb_array_length(ro.errors)=0 and ro.normalized->'pn_row_shape_v2' is distinct from 'true'::jsonb) then\n      raise exception using errcode='40001',message='ชุดตรวจเขตทางใช้รูปแบบเก่า กรุณาตรวจไฟล์ใหม่ก่อนยืนยัน';\n    end if;\n    with overlap_hits as (\n      select\n        r.id as import_row_id,\n        min(seg.id) as conflict_seg_id\n      from public.doh_highway_import_rows r\n      join public.doh_highway_row_segments seg\n        on seg.workspace_id = v_uid\n       and seg.is_active\n       and seg.section_id = r.normalized->>'section_id'\n       and seg.km_start_m < (r.normalized->>'km_end_m')::integer\n       and (r.normalized->>'km_start_m')::integer < seg.km_end_m\n       and not (\n         seg.km_start_m = (r.normalized->>'km_start_m')::integer\n         and seg.km_end_m = (r.normalized->>'km_end_m')::integer\n       )\n      where r.workspace_id = v_uid\n        and r.batch_id = v_batch_id\n        and jsonb_array_length(r.errors) = 0\n        and r.normalized is not null\n      group by r.id\n    )\n    update public.doh_highway_import_rows r\n    set errors = r.errors || jsonb_build_array('ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (' || oh.conflict_seg_id || ')')\n    from overlap_hits oh\n    where r.id = oh.import_row_id;\n\n    with exact_matches as (\n      select distinct on (seg.id)\n        r.id as import_row_id,\n        r.row_no,\n        seg.id as seg_id,\n        seg.section_id,\n        (r.normalized->>'row_width_left_m')::numeric(8,2) as new_left_m,\n        (r.normalized->>'row_width_right_m')::numeric(8,2) as new_right_m,\n        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'\n             then r.normalized->'geometry' else null end as new_geom,\n        jsonb_build_object(\n          'id', seg.id,\n          'section_id', seg.section_id,\n          'km_start_m', seg.km_start_m,\n          'km_end_m', seg.km_end_m,\n          'side', 'both',\n          'row_width_left_m', seg.row_width_left_m,\n          'row_width_right_m', seg.row_width_right_m,\n          'legal_reference', null,\n          'geometry_revision', seg.geometry_revision,\n          'source_batch_id', seg.source_batch_id,\n          'is_active', seg.is_active\n        ) as before_doc\n      from public.doh_highway_import_rows r\n      join public.doh_highway_row_segments seg\n        on seg.workspace_id = v_uid\n       and seg.is_active\n       and seg.section_id = r.normalized->>'section_id'\n       and seg.km_start_m = (r.normalized->>'km_start_m')::integer\n       and seg.km_end_m = (r.normalized->>'km_end_m')::integer\n      where r.workspace_id = v_uid\n        and r.batch_id = v_batch_id\n        and jsonb_array_length(r.errors) = 0\n        and r.normalized is not null\n      order by seg.id, r.row_no\n    ),\n    updated_segs as (\n      update public.doh_highway_row_segments seg\n      set\n        row_width_left_m = coalesce(em.new_left_m, seg.row_width_left_m),\n        row_width_right_m = coalesce(em.new_right_m, seg.row_width_right_m),\n        geometry = coalesce(em.new_geom, seg.geometry),\n        geometry_revision = case\n          when em.new_geom is not null and em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1\n          else seg.geometry_revision\n        end,\n        source_batch_id = v_batch_id,\n        updated_at = now()\n      from exact_matches em\n      where seg.id = em.seg_id\n        and (\n          (em.new_left_m is not null and em.new_left_m is distinct from seg.row_width_left_m)\n          or (em.new_right_m is not null and em.new_right_m is distinct from seg.row_width_right_m)\n          or (em.new_geom is not null and em.new_geom is distinct from seg.geometry)\n        )\n      returning\n        em.import_row_id,\n        seg.id as seg_id,\n        seg.section_id,\n        em.before_doc,\n        jsonb_build_object(\n          'id', seg.id,\n          'section_id', seg.section_id,\n          'km_start_m', seg.km_start_m,\n          'km_end_m', seg.km_end_m,\n          'side', 'both',\n          'row_width_left_m', seg.row_width_left_m,\n          'row_width_right_m', seg.row_width_right_m,\n          'legal_reference', null,\n          'geometry_revision', seg.geometry_revision,\n          'source_batch_id', seg.source_batch_id,\n          'is_active', seg.is_active\n        ) as after_doc\n    ),\n    mark_updated as (\n      update public.doh_highway_import_rows r\n      set target_id = us.seg_id\n      from updated_segs us\n      where r.id = us.import_row_id\n      returning us.seg_id\n    )\n    insert into public.doh_highway_audit_log (\n      workspace_id, entity_kind, entity_id, action, before_doc, after_doc\n    )\n    select\n      v_uid, 'section', us.section_id, 'import_row_update', us.before_doc, us.after_doc\n    from updated_segs us;\n\n    with new_candidates as (\n      select distinct on (\n        r.normalized->>'section_id',\n        (r.normalized->>'km_start_m')::integer,\n        (r.normalized->>'km_end_m')::integer\n      )\n        r.id as import_row_id,\n        'HWY-ROW-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,\n        r.normalized->>'section_id' as section_id,\n        (r.normalized->>'km_start_m')::integer as km_start_m,\n        (r.normalized->>'km_end_m')::integer as km_end_m,\n        (r.normalized->>'row_width_left_m')::numeric(8,2) as row_width_left_m,\n        (r.normalized->>'row_width_right_m')::numeric(8,2) as row_width_right_m,\n        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'\n             then r.normalized->'geometry' else null end as geometry\n      from public.doh_highway_import_rows r\n      where r.workspace_id = v_uid\n        and r.batch_id = v_batch_id\n        and r.target_id is null\n        and jsonb_array_length(r.errors) = 0\n        and r.normalized is not null\n        and not exists (\n          select 1\n          from public.doh_highway_row_segments seg\n          where seg.workspace_id = v_uid and seg.is_active\n            and seg.section_id = r.normalized->>'section_id'\n            and seg.km_start_m = (r.normalized->>'km_start_m')::integer\n            and seg.km_end_m = (r.normalized->>'km_end_m')::integer\n        )\n      order by\n        r.normalized->>'section_id',\n        (r.normalized->>'km_start_m')::integer,\n        (r.normalized->>'km_end_m')::integer,\n        r.row_no\n    ),\n    inserted_segs as (\n      insert into public.doh_highway_row_segments (\n        id, workspace_id, section_id, km_start_m, km_end_m,\n        row_width_left_m, row_width_right_m, geometry,\n        source_batch_id, is_active, geometry_revision\n      )\n      select\n        nc.new_id, v_uid, nc.section_id, nc.km_start_m, nc.km_end_m,\n        nc.row_width_left_m, nc.row_width_right_m, nc.geometry,\n        v_batch_id, true, 1\n      from new_candidates nc\n      returning\n        id, section_id, km_start_m, km_end_m, row_width_left_m, row_width_right_m,\n        geometry_revision, source_batch_id, is_active\n    ),\n    mark_inserted as (\n      update public.doh_highway_import_rows r\n      set target_id = nc.new_id\n      from new_candidates nc\n      where r.id = nc.import_row_id\n      returning nc.new_id\n    )\n    insert into public.doh_highway_audit_log (\n      workspace_id, entity_kind, entity_id, action, before_doc, after_doc\n    )\n    select\n      v_uid,\n      'section',\n      ins.section_id,\n      'import_row_create',\n      null,\n      jsonb_build_object(\n        'id', ins.id,\n        'section_id', ins.section_id,\n        'km_start_m', ins.km_start_m,\n        'km_end_m', ins.km_end_m,\n        'side', 'both',\n        'row_width_left_m', ins.row_width_left_m,\n        'row_width_right_m', ins.row_width_right_m,\n        'legal_reference', null,\n        'geometry_revision', ins.geometry_revision,\n        'source_batch_id', ins.source_batch_id,\n        'is_active', ins.is_active\n      )\n    from inserted_segs ins;","count":1},{"sig":"pn2_highway_list_segments(text,text,integer)","before":"'side', rw.side,","after":"'side', 'both',","count":1},{"sig":"pn2_highway_list_segments(text,text,integer)","before":"'legal_reference', rw.legal_reference,","after":"'legal_reference', null,\n          'distance_km', rw.distance_km,\n          'row_width_m', rw.row_width_m,","count":1},{"sig":"pn2_highway_list_segments(text,text,integer)","before":"rw.km_start_m, rw.side, rw.id","after":"rw.km_start_m, rw.id","count":1},{"sig":"pn2_highway_list_segments(text,text,integer)","before":"'segments', v_segments\n  )","after":"'segments', v_segments\n  ) || case when v_kind='row' then jsonb_build_object('row_ledger_columns_v2',true,'row_ledger_insert_only_v1',true) else '{}'::jsonb end","count":1},{"sig":"pn2_highway_toggle_active(text,text,boolean)","before":"'side', rw.side,","after":"'side', 'both',","count":2},{"sig":"pn2_highway_toggle_active(text,text,boolean)","before":"'legal_reference', rw.legal_reference,","after":"'legal_reference', null,","count":2},{"sig":"pn2_highway_stage_row_csv_v1(jsonb)","before":"'row_width_m',e->'normalized'->'row_width_m','legal_reference'","after":"'distance_km',e->'normalized'->'distance_km',\n   'row_width_m',e->'normalized'->'row_width_m','legal_reference'","count":1},{"sig":"pn2_highway_row_endpoint_draft_source_v1(text)","before":"'side',w.side,","after":"'side','both',","count":1}]$replacements$::jsonb) loop
  select pg_get_functiondef(to_regprocedure('public.'||(p->>'sig'))) into f;
  old_fragment:=p->>'before'; new_fragment:=p->>'after';
  actual:=(length(f)-length(replace(f,old_fragment,'')))/length(old_fragment);
  if f is null or actual is distinct from (p->>'count')::integer then
   raise exception 'Unexpected ROW source signature/anchor: % (% copies)',p->>'sig',actual;
  end if;
  execute replace(f,old_fragment,new_fragment);
 end loop;
end;
$patch$;


do $retire$
begin
 if not exists(select from pg_attribute where attrelid='public.doh_highway_row_segments'::regclass
   and attname='side' and not attisdropped) then
  if not exists(select from pg_constraint where conrelid='public.doh_highway_row_segments'::regclass
    and conname='doh_highway_row_active_interval_excl' and obj_description(oid,'pg_constraint')='PN Weekly ROW active interval guard v2 (no side)') then
   raise exception 'ROW side-free interval constraint is missing';
  end if;
  return;
 end if;
 alter table public.doh_highway_row_segments drop constraint doh_highway_row_active_interval_excl;
 drop index public.doh_highway_row_active_key_uidx;
 alter table public.doh_highway_row_segments drop column side restrict,drop column legal_reference restrict;
 create unique index doh_highway_row_active_key_uidx
  on public.doh_highway_row_segments(workspace_id,section_id,km_start_m,km_end_m) where is_active;
 execute format('set local search_path=pg_catalog,public,%I',(select n.nspname from pg_extension e
   join pg_namespace n on n.oid=e.extnamespace where e.extname='btree_gist'));
 alter table public.doh_highway_row_segments add constraint doh_highway_row_active_interval_excl
  exclude using gist(workspace_id with =,section_id with =,int4range(km_start_m,km_end_m,'[)') with &&) where(is_active);
 comment on constraint doh_highway_row_active_interval_excl on public.doh_highway_row_segments
  is 'PN Weekly ROW active interval guard v2 (no side)';
end;
$retire$;
notify pgrst, 'reload schema';
commit;
