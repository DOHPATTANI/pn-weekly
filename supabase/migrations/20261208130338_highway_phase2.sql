-- Additive, idempotent migration; preserve existing data and Phase 1 / pn2_* tables.
-- Phase 2 Highway Pavement & ROW Segments + Staged Import Pipeline + Audit Logging.
begin;

create table if not exists public.doh_highway_import_batches (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  kind text not null check (kind in ('pavement_xml', 'row_csv')),
  file_name text not null,
  file_sha256 text not null,
  source_dataset_version text,
  status text not null default 'staged' check (status in ('staged', 'committed', 'discarded')),
  row_count integer not null default 0 check (row_count >= 0),
  error_count integer not null default 0 check (error_count >= 0),
  warning_count integer not null default 0 check (warning_count >= 0),
  committed_count integer not null default 0 check (committed_count >= 0),
  skipped_count integer not null default 0 check (skipped_count >= 0),
  created_at timestamptz not null default now(),
  committed_at timestamptz,
  discarded_at timestamptz,
  constraint doh_highway_import_batches_filename_chk check (btrim(file_name) <> ''),
  constraint doh_highway_import_batches_sha256_chk check (file_sha256 ~ '^[0-9a-f]{64}$')
);

create unique index if not exists doh_highway_import_batches_active_sha_uidx
  on public.doh_highway_import_batches (workspace_id, file_sha256)
  where status in ('staged', 'committed');

create index if not exists doh_highway_import_batches_created_idx
  on public.doh_highway_import_batches (workspace_id, created_at desc);

create table if not exists public.doh_highway_import_rows (
  id bigserial primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  batch_id text not null references public.doh_highway_import_batches(id) on delete cascade,
  row_no integer not null check (row_no >= 1),
  raw jsonb not null default '{}'::jsonb,
  normalized jsonb,
  errors jsonb not null default '[]'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  target_id text,
  created_at timestamptz not null default now(),
  constraint doh_highway_import_rows_errors_array_chk check (jsonb_typeof(errors) = 'array'),
  constraint doh_highway_import_rows_warnings_array_chk check (jsonb_typeof(warnings) = 'array')
);

create unique index if not exists doh_highway_import_rows_batch_row_uidx
  on public.doh_highway_import_rows (batch_id, row_no);

create index if not exists doh_highway_import_rows_ws_batch_idx
  on public.doh_highway_import_rows (workspace_id, batch_id, row_no);

create table if not exists public.doh_highway_pavement_segments (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  section_id text not null references public.doh_highway_control_sections(id),
  survey_year integer not null check (survey_year between 1900 and 2700),
  side text not null default 'both' check (side in ('left', 'right', 'both')),
  lane text not null default 'all',
  surface_type text not null,
  width_m numeric(8,2) check (width_m is null or width_m > 0),
  km_start_m integer not null check (km_start_m >= 0),
  km_end_m integer not null,
  geometry jsonb,
  source_batch_id text references public.doh_highway_import_batches(id),
  is_active boolean not null default true,
  geometry_revision integer not null default 1 check (geometry_revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doh_highway_pavement_lane_nonempty_chk check (btrim(lane) <> ''),
  constraint doh_highway_pavement_surface_nonempty_chk check (btrim(surface_type) <> ''),
  constraint doh_highway_pavement_km_range_chk check (km_end_m > km_start_m)
);

create index if not exists doh_highway_pavement_section_id_idx
  on public.doh_highway_pavement_segments (section_id);

create index if not exists doh_highway_pavement_batch_id_idx
  on public.doh_highway_pavement_segments (source_batch_id)
  where source_batch_id is not null;

create index if not exists doh_highway_pavement_lookup_idx
  on public.doh_highway_pavement_segments (workspace_id, section_id, survey_year, is_active, km_start_m);

create unique index if not exists doh_highway_pavement_active_key_uidx
  on public.doh_highway_pavement_segments (workspace_id, section_id, survey_year, side, lane, km_start_m, km_end_m)
  where is_active;

create table if not exists public.doh_highway_row_segments (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  section_id text not null references public.doh_highway_control_sections(id),
  km_start_m integer not null check (km_start_m >= 0),
  km_end_m integer not null,
  side text not null default 'both' check (side in ('left', 'right', 'both')),
  row_width_left_m numeric(8,2) check (row_width_left_m is null or row_width_left_m >= 0),
  row_width_right_m numeric(8,2) check (row_width_right_m is null or row_width_right_m >= 0),
  legal_reference text,
  geometry jsonb,
  source_batch_id text references public.doh_highway_import_batches(id),
  is_active boolean not null default true,
  geometry_revision integer not null default 1 check (geometry_revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doh_highway_row_km_range_chk check (km_end_m > km_start_m)
);

create index if not exists doh_highway_row_section_id_idx
  on public.doh_highway_row_segments (section_id);

create index if not exists doh_highway_row_batch_id_idx
  on public.doh_highway_row_segments (source_batch_id)
  where source_batch_id is not null;

create index if not exists doh_highway_row_lookup_idx
  on public.doh_highway_row_segments (workspace_id, section_id, is_active, km_start_m);

create unique index if not exists doh_highway_row_active_key_uidx
  on public.doh_highway_row_segments (workspace_id, section_id, side, km_start_m, km_end_m)
  where is_active;

-- Shared-access RLS: select-only for anon/authenticated, direct writes denied.
alter table public.doh_highway_import_batches enable row level security;
drop policy if exists shared_read on public.doh_highway_import_batches;
create policy shared_read on public.doh_highway_import_batches for select to anon, authenticated using (true);
revoke all on table public.doh_highway_import_batches from anon, authenticated;
grant select on table public.doh_highway_import_batches to anon, authenticated;

alter table public.doh_highway_import_rows enable row level security;
drop policy if exists shared_read on public.doh_highway_import_rows;
create policy shared_read on public.doh_highway_import_rows for select to anon, authenticated using (true);
revoke all on table public.doh_highway_import_rows from anon, authenticated;
grant select on table public.doh_highway_import_rows to anon, authenticated;
revoke all on sequence public.doh_highway_import_rows_id_seq from anon, authenticated;

alter table public.doh_highway_pavement_segments enable row level security;
drop policy if exists shared_read on public.doh_highway_pavement_segments;
create policy shared_read on public.doh_highway_pavement_segments for select to anon, authenticated using (true);
revoke all on table public.doh_highway_pavement_segments from anon, authenticated;
grant select on table public.doh_highway_pavement_segments to anon, authenticated;

alter table public.doh_highway_row_segments enable row level security;
drop policy if exists shared_read on public.doh_highway_row_segments;
create policy shared_read on public.doh_highway_row_segments for select to anon, authenticated using (true);
revoke all on table public.doh_highway_row_segments from anon, authenticated;
grant select on table public.doh_highway_row_segments to anon, authenticated;

-- Internal helpers (not directly callable by anon/authenticated)
create or replace function public.pn2_highway_validate_geojson(raw_geom jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public, pg_temp
as $fn$
declare
  v_geom jsonb := raw_geom;
  v_type text;
  v_line jsonb;
  v_pt jsonb;
  v_lon numeric;
  v_lat numeric;
begin
  if v_geom is null or jsonb_typeof(v_geom) = 'null' then
    return jsonb_build_object('valid', true, 'geom', null, 'error', null);
  end if;
  if jsonb_typeof(v_geom) <> 'object' then
    return jsonb_build_object('valid', false, 'geom', null, 'error', 'geometry ต้องเป็น GeoJSON object');
  end if;
  if v_geom->>'type' = 'Feature' then
    if v_geom->'geometry' is null or jsonb_typeof(v_geom->'geometry') = 'null' then
      return jsonb_build_object('valid', true, 'geom', null, 'error', null);
    end if;
    if jsonb_typeof(v_geom->'geometry') <> 'object' then
      return jsonb_build_object('valid', false, 'geom', null, 'error', 'GeoJSON Feature ขาด geometry ที่ถูกต้อง');
    end if;
    v_geom := v_geom->'geometry';
  end if;

  v_type := v_geom->>'type';
  if v_type not in ('LineString', 'MultiLineString') then
    return jsonb_build_object('valid', false, 'geom', null, 'error', 'รองรับเฉพาะ GeoJSON LineString หรือ MultiLineString');
  end if;
  if jsonb_typeof(v_geom->'coordinates') <> 'array' then
    return jsonb_build_object('valid', false, 'geom', null, 'error', 'GeoJSON ขาด coordinates');
  end if;

  if v_type = 'LineString' then
    if jsonb_array_length(v_geom->'coordinates') < 2 then
      return jsonb_build_object('valid', false, 'geom', null, 'error', 'LineString ต้องมีอย่างน้อย 2 จุดพิกัด');
    end if;
    for v_pt in select value from jsonb_array_elements(v_geom->'coordinates') loop
      if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
         or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
        return jsonb_build_object('valid', false, 'geom', null, 'error', 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง');
      end if;
      v_lon := (v_pt->>0)::numeric;
      v_lat := (v_pt->>1)::numeric;
      if v_lon >= 4 and v_lon <= 22 and v_lat >= 96 and v_lat <= 107 then
        return jsonb_build_object('valid', false, 'geom', null, 'error', 'พบพิกัดสลับแกน [lat, lon] กรุณาใช้ลำดับ [lon, lat]');
      end if;
      if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
        return jsonb_build_object('valid', false, 'geom', null, 'error', 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)');
      end if;
    end loop;
  else
    if jsonb_array_length(v_geom->'coordinates') < 1 then
      return jsonb_build_object('valid', false, 'geom', null, 'error', 'MultiLineString ต้องมีอย่างน้อย 1 เส้น');
    end if;
    for v_line in select value from jsonb_array_elements(v_geom->'coordinates') loop
      if jsonb_typeof(v_line) <> 'array' or jsonb_array_length(v_line) < 2 then
        return jsonb_build_object('valid', false, 'geom', null, 'error', 'แต่ละเส้นใน MultiLineString ต้องมีอย่างน้อย 2 จุดพิกัด');
      end if;
      for v_pt in select value from jsonb_array_elements(v_line) loop
        if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
           or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
          return jsonb_build_object('valid', false, 'geom', null, 'error', 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง');
        end if;
        v_lon := (v_pt->>0)::numeric;
        v_lat := (v_pt->>1)::numeric;
        if v_lon >= 4 and v_lon <= 22 and v_lat >= 96 and v_lat <= 107 then
          return jsonb_build_object('valid', false, 'geom', null, 'error', 'พบพิกัดสลับแกน [lat, lon] กรุณาใช้ลำดับ [lon, lat]');
        end if;
        if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
          return jsonb_build_object('valid', false, 'geom', null, 'error', 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)');
        end if;
      end loop;
    end loop;
  end if;

  return jsonb_build_object(
    'valid', true,
    'geom', jsonb_build_object('type', v_type, 'coordinates', v_geom->'coordinates'),
    'error', null
  );
end;
$fn$;

revoke all on function public.pn2_highway_validate_geojson(jsonb) from public, anon, authenticated;

create or replace function public.pn2_highway_normalize_side(raw_side text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $fn$
  select case lower(btrim(coalesce(raw_side, '')))
    when '' then 'both'
    when 'both' then 'both'
    when 'lt+rt' then 'both'
    when 'l+r' then 'both'
    when 'all' then 'both'
    when 'ทั้งหมด' then 'both'
    when 'ทั้งสองข้าง' then 'both'
    when 'ทั้งสองฝั่ง' then 'both'
    when 'left' then 'left'
    when 'lt' then 'left'
    when 'l' then 'left'
    when 'ซ้าย' then 'left'
    when 'ฝั่งซ้าย' then 'left'
    when 'right' then 'right'
    when 'rt' then 'right'
    when 'r' then 'right'
    when 'ขวา' then 'right'
    when 'ฝั่งขวา' then 'right'
    else null
  end;
$fn$;

revoke all on function public.pn2_highway_normalize_side(text) from public, anon, authenticated;

-- 1) Stage import batch + rows with server-side validation (KM, section, bounds, intra-batch overlap)
create or replace function public.pn2_highway_stage_import(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '30s'
as $fn$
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
            || case when t.side_val is null then jsonb_build_array('side ไม่ถูกต้อง (' || t.side_raw || ') ต้องเป็น left, right หรือ both') else '[]'::jsonb end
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
          and prev.side_val = rc.side_val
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
        else oc.norm_doc || jsonb_strip_nulls(jsonb_build_object(
          'section_id', oc.section_id,
          'survey_year', case when v_kind = 'pavement_xml' then oc.survey_year else null end,
          'side', oc.side_val,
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
$fn$;

revoke all on function public.pn2_highway_stage_import(jsonb) from public;
grant execute on function public.pn2_highway_stage_import(jsonb) to anon, authenticated;

-- 2) List one staged/committed/discarded batch + its rows (or list recent batches if batch_id is null)
create or replace function public.pn2_highway_list_import_batch(requested_batch_id text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_batch_id text := nullif(btrim(coalesce(requested_batch_id, '')), '');
  v_batch_doc jsonb := null;
  v_rows_doc jsonb := '[]'::jsonb;
  v_batches_doc jsonb := '[]'::jsonb;
begin
  if v_batch_id is not null then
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
    where b.workspace_id = v_uid and b.id = v_batch_id;

    if v_batch_doc is null then
      raise exception 'ไม่พบชุดนำเข้า: %', v_batch_id;
    end if;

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
      where r.workspace_id = v_uid and r.batch_id = v_batch_id
    ), '[]'::jsonb) into v_rows_doc;

    return jsonb_build_object(
      'batch', v_batch_doc,
      'rows', v_rows_doc
    );
  end if;

  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', rb.id,
        'kind', rb.kind,
        'file_name', rb.file_name,
        'file_sha256', rb.file_sha256,
        'source_dataset_version', rb.source_dataset_version,
        'status', rb.status,
        'row_count', rb.row_count,
        'error_count', rb.error_count,
        'warning_count', rb.warning_count,
        'committed_count', rb.committed_count,
        'skipped_count', rb.skipped_count,
        'created_at', rb.created_at,
        'committed_at', rb.committed_at,
        'discarded_at', rb.discarded_at
      )
      order by rb.created_at desc, rb.id desc
    )
    from (
      select
        b.id, b.kind, b.file_name, b.file_sha256, b.source_dataset_version,
        b.status, b.row_count, b.error_count, b.warning_count,
        b.committed_count, b.skipped_count, b.created_at, b.committed_at, b.discarded_at
      from public.doh_highway_import_batches b
      where b.workspace_id = v_uid
      order by b.created_at desc, b.id desc
      limit 25
    ) rb
  ), '[]'::jsonb) into v_batches_doc;

  return jsonb_build_object(
    'batch', null,
    'rows', '[]'::jsonb,
    'batches', v_batches_doc
  );
end;
$fn$;

revoke all on function public.pn2_highway_list_import_batch(text) from public;
grant execute on function public.pn2_highway_list_import_batch(text) to anon, authenticated;

-- 3) Commit staged import batch (idempotent if already committed; set-based, skips error/overlapping rows)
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

    -- Exact KM match -> update existing active segment (bump geometry_revision if geometry changed)
    with exact_matches as (
      select distinct on (seg.id)
        r.id as import_row_id,
        r.row_no,
        seg.id as seg_id,
        seg.section_id,
        r.normalized->>'surface_type' as new_surface_type,
        (r.normalized->>'width_m')::numeric(8,2) as new_width_m,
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
        surface_type = em.new_surface_type,
        width_m = em.new_width_m,
        geometry = em.new_geom,
        geometry_revision = case
          when em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1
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
        km_start_m, km_end_m, geometry, source_batch_id, is_active, geometry_revision
      )
      select
        nc.new_id, v_uid, nc.section_id, nc.survey_year, nc.side, nc.lane, nc.surface_type, nc.width_m,
        nc.km_start_m, nc.km_end_m, nc.geometry, v_batch_id, true, 1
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
        row_width_left_m = em.new_left_m,
        row_width_right_m = em.new_right_m,
        legal_reference = em.new_legal_ref,
        geometry = em.new_geom,
        geometry_revision = case
          when em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1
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

revoke all on function public.pn2_highway_commit_import(text) from public;
grant execute on function public.pn2_highway_commit_import(text) to anon, authenticated;

-- 4) Discard staged import batch (only staged batches may be discarded)
create or replace function public.pn2_highway_discard_import(requested_batch_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_batch_id text := btrim(coalesce(requested_batch_id, ''));
  v_status text;
  v_before_batch jsonb;
  v_after_batch jsonb;
begin
  if v_batch_id = '' then
    raise exception 'กรุณาระบุรหัสชุดนำเข้า (batch_id)';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  select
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
    )
  into v_status, v_before_batch
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  if v_before_batch is null then
    raise exception 'ไม่พบชุดนำเข้า: %', v_batch_id;
  end if;

  if v_status <> 'staged' then
    raise exception 'ยกเลิกได้เฉพาะชุดนำเข้าที่อยู่ในสถานะ staged เท่านั้น (สถานะปัจจุบัน: %)', v_status;
  end if;

  update public.doh_highway_import_batches b
  set status = 'discarded', discarded_at = now()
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
    v_uid, 'section', v_batch_id, 'import_batch_discard', v_before_batch, v_after_batch
  );

  return jsonb_build_object('batch', v_after_batch);
end;
$fn$;

revoke all on function public.pn2_highway_discard_import(text) from public;
grant execute on function public.pn2_highway_discard_import(text) to anon, authenticated;

-- 5) List active pavement or row segments (optionally filtered by section_id and survey_year)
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
        jsonb_build_object(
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
        jsonb_build_object(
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
