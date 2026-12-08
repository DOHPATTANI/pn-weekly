-- Additive, idempotent migration; preserve existing data.
-- Phase 1 Highway Registry: doh_highway_routes, doh_highway_control_sections, doh_highway_audit_log + pn2_highway_* RPCs.
begin;

create table if not exists public.doh_highway_routes (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  network_owner_code text not null default 'DOH',
  route_code text not null,
  official_name text not null,
  highway_class text not null default 'ทางหลวงแผ่นดิน',
  aliases jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  valid_from date,
  valid_to date,
  source_system text not null default 'manual',
  source_dataset_version text,
  source_record_id text,
  source_updated_at timestamptz,
  import_batch_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doh_highway_routes_owner_nonempty_chk check (btrim(network_owner_code) <> ''),
  constraint doh_highway_routes_code_nonempty_chk check (btrim(route_code) <> ''),
  constraint doh_highway_routes_name_nonempty_chk check (btrim(official_name) <> ''),
  constraint doh_highway_routes_aliases_array_chk check (jsonb_typeof(aliases) = 'array'),
  constraint doh_highway_routes_valid_dates_chk check (valid_to is null or valid_from is null or valid_to >= valid_from)
);

create unique index if not exists doh_highway_routes_owner_code_uidx
  on public.doh_highway_routes (workspace_id, network_owner_code, route_code);

create table if not exists public.doh_highway_control_sections (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  route_id text not null references public.doh_highway_routes(id),
  section_code text not null,
  section_name text not null,
  origin_name text,
  destination_name text,
  km_start_m integer not null check (km_start_m >= 0),
  km_end_m integer not null,
  bureau_code text,
  district_code text,
  subdistrict_code text,
  province_name text not null default 'ปัตตานี',
  amphoe_name text,
  tambon_name text,
  reference_geom jsonb,
  km_direction_status text not null default 'unconfirmed' check (km_direction_status in ('ascending','reversed','unconfirmed')),
  geometry_revision integer not null default 1 check (geometry_revision >= 1),
  is_active boolean not null default true,
  valid_from date,
  valid_to date,
  source_system text not null default 'manual',
  source_dataset_version text,
  source_record_id text,
  source_updated_at timestamptz,
  import_batch_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doh_highway_sections_km_range_chk check (km_end_m > km_start_m),
  constraint doh_highway_sections_code_nonempty_chk check (btrim(section_code) <> ''),
  constraint doh_highway_sections_name_nonempty_chk check (btrim(section_name) <> ''),
  constraint doh_highway_sections_valid_dates_chk check (valid_to is null or valid_from is null or valid_to >= valid_from)
);

create index if not exists doh_highway_sections_route_code_idx
  on public.doh_highway_control_sections (workspace_id, route_id, section_code);

create index if not exists doh_highway_sections_province_idx
  on public.doh_highway_control_sections (workspace_id, province_name, district_code, is_active);

create index if not exists doh_highway_sections_route_id_idx
  on public.doh_highway_control_sections (route_id);

create table if not exists public.doh_highway_audit_log (
  id bigserial primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  entity_kind text not null check (entity_kind in ('route','section')),
  entity_id text not null,
  action text not null,
  before_doc jsonb,
  after_doc jsonb,
  changed_at timestamptz not null default now()
);

create index if not exists doh_highway_audit_entity_idx
  on public.doh_highway_audit_log (workspace_id, entity_kind, entity_id, changed_at desc);

create index if not exists doh_highway_audit_changed_idx
  on public.doh_highway_audit_log (workspace_id, changed_at desc);

alter table public.doh_highway_routes enable row level security;
drop policy if exists shared_read on public.doh_highway_routes;
create policy shared_read on public.doh_highway_routes for select to anon, authenticated using (true);
revoke all on table public.doh_highway_routes from anon, authenticated;
grant select on table public.doh_highway_routes to anon, authenticated;

alter table public.doh_highway_control_sections enable row level security;
drop policy if exists shared_read on public.doh_highway_control_sections;
create policy shared_read on public.doh_highway_control_sections for select to anon, authenticated using (true);
revoke all on table public.doh_highway_control_sections from anon, authenticated;
grant select on table public.doh_highway_control_sections to anon, authenticated;

alter table public.doh_highway_audit_log enable row level security;
drop policy if exists shared_read on public.doh_highway_audit_log;
create policy shared_read on public.doh_highway_audit_log for select to anon, authenticated using (true);
revoke all on table public.doh_highway_audit_log from anon, authenticated;
grant select on table public.doh_highway_audit_log to anon, authenticated;
revoke all on sequence public.doh_highway_audit_log_id_seq from anon, authenticated;

create or replace function public.pn2_highway_list_registry(
  requested_province text default null,
  requested_query text default null,
  requested_include_inactive boolean default false
) returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_province text := nullif(btrim(coalesce(requested_province, '')), '');
  v_q text := btrim(coalesce(requested_query, ''));
  v_q_lower text := lower(v_q);
  v_q_digits text := case when v_q ~ '^[0-9]+$' then coalesce(nullif(ltrim(v_q, '0'), ''), '0') else null end;
  v_include_inactive boolean := coalesce(requested_include_inactive, false);
  v_routes jsonb;
  v_sections jsonb;
  v_audit jsonb;
begin
  if v_province in ('all', 'ทั้งหมด') then
    v_province := null;
  end if;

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
      s.bureau_code,
      s.district_code,
      s.subdistrict_code,
      s.province_name,
      s.amphoe_name,
      s.tambon_name,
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
          s.section_code, s.section_name, s.origin_name, s.destination_name,
          s.province_name, s.amphoe_name, s.tambon_name,
          s.bureau_code, s.district_code, s.subdistrict_code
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
      and (v_province is null or s.province_name = v_province)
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
      ms.bureau_code,
      ms.district_code,
      ms.subdistrict_code,
      ms.province_name,
      ms.amphoe_name,
      ms.tambon_name,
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
        (
          v_q = ''
          and (
            v_province is null
            or exists (
              select 1 from visible_sections vs
              where vs.route_id = r.id
            )
            or not exists (
              select 1 from public.doh_highway_control_sections any_s
              where any_s.workspace_id = r.workspace_id
                and any_s.route_id = r.id
                and (v_include_inactive or any_s.is_active)
            )
          )
        )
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
          'bureau_code', vs.bureau_code,
          'district_code', vs.district_code,
          'subdistrict_code', vs.subdistrict_code,
          'province_name', vs.province_name,
          'amphoe_name', vs.amphoe_name,
          'tambon_name', vs.tambon_name,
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
$fn$;

revoke all on function public.pn2_highway_list_registry(text, text, boolean) from public;
grant execute on function public.pn2_highway_list_registry(text, text, boolean) to anon, authenticated;

create or replace function public.pn2_highway_upsert_route(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text;
  v_owner text;
  v_code text;
  v_name text;
  v_class text;
  v_aliases jsonb;
  v_is_active boolean;
  v_valid_from date;
  v_valid_to date;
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
  v_owner := coalesce(nullif(btrim(coalesce(payload->>'network_owner_code', payload->>'networkOwnerCode', '')), ''), 'DOH');
  v_code := btrim(coalesce(payload->>'route_code', payload->>'routeCode', ''));
  v_name := btrim(coalesce(payload->>'official_name', payload->>'officialName', ''));
  v_class := coalesce(nullif(btrim(coalesce(payload->>'highway_class', payload->>'highwayClass', '')), ''), 'ทางหลวงแผ่นดิน');
  v_aliases := coalesce(payload->'aliases', '[]'::jsonb);
  v_is_active := coalesce((payload->>'is_active')::boolean, (payload->>'isActive')::boolean, true);
  v_valid_from := nullif(btrim(coalesce(payload->>'valid_from', payload->>'validFrom', '')), '')::date;
  v_valid_to := nullif(btrim(coalesce(payload->>'valid_to', payload->>'validTo', '')), '')::date;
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
  if v_valid_from is not null and v_valid_to is not null and v_valid_to < v_valid_from then
    raise exception 'วันที่สิ้นสุดผลบังคับต้องไม่น้อยกว่าวันที่เริ่มต้น';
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
      and r.network_owner_code = v_owner
      and r.route_code = v_code;

    if v_id is not null and v_conflict_id is not null then
      raise exception 'พบหมายเลขทางหลวงซ้ำในเจ้าของโครงข่ายเดียวกัน: % %', v_owner, v_code;
    end if;
    if v_id is null and v_conflict_id is not null then
      v_existing_id := v_conflict_id;
      v_id := v_conflict_id;
    end if;
  else
    select r.id into v_conflict_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and r.network_owner_code = v_owner
      and r.route_code = v_code
      and r.id <> v_existing_id;
    if v_conflict_id is not null then
      raise exception 'พบหมายเลขทางหลวงซ้ำในเจ้าของโครงข่ายเดียวกัน: % %', v_owner, v_code;
    end if;
  end if;

  if v_existing_id is not null then
    v_action := 'update';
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
    where r.workspace_id = v_uid and r.id = v_existing_id;

    update public.doh_highway_routes r
    set
      network_owner_code = v_owner,
      route_code = v_code,
      official_name = v_name,
      highway_class = v_class,
      aliases = v_aliases,
      is_active = v_is_active,
      valid_from = v_valid_from,
      valid_to = v_valid_to,
      source_system = v_source_system,
      source_dataset_version = v_source_dataset_version,
      source_record_id = v_source_record_id,
      source_updated_at = v_source_updated_at,
      import_batch_id = v_import_batch_id,
      updated_at = now()
    where r.workspace_id = v_uid and r.id = v_existing_id;
  else
    if v_id is null then
      v_id := 'HWY-R-' || upper(substr(md5(v_uid::text || '|' || v_owner || '|' || v_code || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));
    end if;

    insert into public.doh_highway_routes (
      id, workspace_id, network_owner_code, route_code, official_name, highway_class,
      aliases, is_active, valid_from, valid_to, source_system, source_dataset_version,
      source_record_id, source_updated_at, import_batch_id
    ) values (
      v_id, v_uid, v_owner, v_code, v_name, v_class,
      v_aliases, v_is_active, v_valid_from, v_valid_to, v_source_system, v_source_dataset_version,
      v_source_record_id, v_source_updated_at, v_import_batch_id
    );
  end if;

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
$fn$;

revoke all on function public.pn2_highway_upsert_route(jsonb) from public;
grant execute on function public.pn2_highway_upsert_route(jsonb) to anon, authenticated;

create or replace function public.pn2_highway_upsert_control_section(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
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
  v_bureau_code text;
  v_district_code text;
  v_subdistrict_code text;
  v_province_name text;
  v_amphoe_name text;
  v_tambon_name text;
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
  v_bureau_code := nullif(btrim(coalesce(payload->>'bureau_code', payload->>'bureauCode', '')), '');
  v_district_code := nullif(btrim(coalesce(payload->>'district_code', payload->>'districtCode', '')), '');
  v_subdistrict_code := nullif(btrim(coalesce(payload->>'subdistrict_code', payload->>'subdistrictCode', '')), '');
  v_province_name := coalesce(nullif(btrim(coalesce(payload->>'province_name', payload->>'provinceName', '')), ''), 'ปัตตานี');
  v_amphoe_name := nullif(btrim(coalesce(payload->>'amphoe_name', payload->>'amphoeName', '')), '');
  v_tambon_name := nullif(btrim(coalesce(payload->>'tambon_name', payload->>'tambonName', '')), '');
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
      bureau_code = v_bureau_code,
      district_code = v_district_code,
      subdistrict_code = v_subdistrict_code,
      province_name = v_province_name,
      amphoe_name = v_amphoe_name,
      tambon_name = v_tambon_name,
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
      km_start_m, km_end_m, bureau_code, district_code, subdistrict_code,
      province_name, amphoe_name, tambon_name, reference_geom, km_direction_status,
      geometry_revision, is_active, valid_from, valid_to, source_system,
      source_dataset_version, source_record_id, source_updated_at, import_batch_id
    ) values (
      v_id, v_uid, v_route_id, v_section_code, v_section_name, v_origin_name, v_destination_name,
      v_km_start_m, v_km_end_m, v_bureau_code, v_district_code, v_subdistrict_code,
      v_province_name, v_amphoe_name, v_tambon_name, v_geom, v_km_direction_status,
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
$fn$;

revoke all on function public.pn2_highway_upsert_control_section(jsonb) from public;
grant execute on function public.pn2_highway_upsert_control_section(jsonb) to anon, authenticated;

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
  v_kind text := btrim(coalesce(entity_kind, ''));
  v_target_id text := btrim(coalesce(target_id, ''));
  v_before jsonb;
  v_after jsonb;
  v_action text;
begin
  if v_kind not in ('route', 'section') then
    raise exception 'ประเภทข้อมูลไม่ถูกต้อง (ต้องเป็น route หรือ section)';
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
  else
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
  end if;
end;
$fn$;

revoke all on function public.pn2_highway_toggle_active(text, text, boolean) from public;
grant execute on function public.pn2_highway_toggle_active(text, text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
