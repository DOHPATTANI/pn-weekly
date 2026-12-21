-- Add the canonical depot catalog; no real seed or existing assignment changes.
begin;

create table if not exists public.doh_highway_maintenance_depots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  depot_code text not null check (depot_code <> '' and depot_code = btrim(depot_code)),
  depot_name text not null check (depot_name <> '' and depot_name = btrim(depot_name)),
  unique (workspace_id, id),
  unique (workspace_id, depot_code),
  unique (workspace_id, depot_name)
);
alter table public.doh_highway_maintenance_depots enable row level security;
revoke all on table public.doh_highway_maintenance_depots from public, anon, authenticated;

alter table public.doh_highway_control_sections add column if not exists depot_id uuid;
do $$
begin
  if not exists (select from pg_constraint where conrelid = 'public.doh_highway_control_sections'::regclass and conname = 'doh_highway_sections_depot_fk') then
    alter table public.doh_highway_control_sections
      add constraint doh_highway_sections_depot_fk foreign key (workspace_id, depot_id)
      references public.doh_highway_maintenance_depots(workspace_id, id);
  end if;
end;
$$;
create index if not exists doh_highway_sections_depot_idx
  on public.doh_highway_control_sections (workspace_id, depot_id) where depot_id is not null;

-- Keep current registry matching intact; enrich only the exact sections it returned.
create schema if not exists pn_highway_depot_private;
revoke all on schema pn_highway_depot_private from public, anon, authenticated;

do $$
begin
  if to_regprocedure('pn_highway_depot_private.pn2_highway_list_registry(text,text,boolean)') is null then
    alter function public.pn2_highway_list_registry(text,text,boolean) set schema pn_highway_depot_private;
  end if;
end;
$$;
revoke all on function pn_highway_depot_private.pn2_highway_list_registry(text,text,boolean) from public, anon, authenticated;

create or replace function public.pn2_highway_list_registry(
  requested_province text default null,
  requested_query text default null,
  requested_include_inactive boolean default false
) returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, pg_temp
set statement_timeout = '15s'
as $$
declare
  v_workspace constant uuid := '00000000-0000-0000-0000-000000000001';
  v_registry jsonb := pn_highway_depot_private.pn2_highway_list_registry(
    requested_province, requested_query, requested_include_inactive);
begin
  return v_registry || jsonb_build_object(
    'depot_assignment_v1', true,
    'depots', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', d.id, 'code', d.depot_code, 'name', d.depot_name
    ) order by d.depot_code, d.id), '[]'::jsonb)
    from public.doh_highway_maintenance_depots d where d.workspace_id = v_workspace),
    'sections', (select coalesce(jsonb_agg(item.doc || jsonb_build_object(
      'depot_id', s.depot_id) order by item.ordinal), '[]'::jsonb)
    from jsonb_array_elements(v_registry->'sections') with ordinality as item(doc, ordinal)
    join public.doh_highway_control_sections s on s.workspace_id = v_workspace and s.id = item.doc->>'id')
  );
end;
$$;
revoke all on function public.pn2_highway_list_registry(text,text,boolean) from public;
grant execute on function public.pn2_highway_list_registry(text,text,boolean) to anon, authenticated;

-- Old clients keep the original writer. A changed depot must go through this
-- versioned RPC; invoking it against an old schema cannot silently save without the depot.
create or replace function public.pn2_highway_save_section_depot_v1(
  payload jsonb, requested_depot uuid, expected_depot uuid
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, pg_temp
set statement_timeout = '15s'
as $$
declare
  v_workspace constant uuid := '00000000-0000-0000-0000-000000000001';
  v_id text := nullif(btrim(payload->>'id'), '');
  v_prior uuid;
  v_result jsonb;
begin
  if requested_depot is not null and not exists (
    select from public.doh_highway_maintenance_depots where workspace_id = v_workspace and id = requested_depot
  ) then
    raise exception 'ไม่พบหมวดทางหลวงในทะเบียน';
  end if;
  -- Follow the original registry writer's lock order before locking a section.
  perform pg_advisory_xact_lock(hashtextextended(v_workspace::text || ':highway', 0));
  if v_id is not null then
    select depot_id into v_prior from public.doh_highway_control_sections
      where workspace_id = v_workspace and id = v_id for update;
    if not found or v_prior is distinct from expected_depot then
      raise exception 'หมวดทางหลวงเปลี่ยนแล้ว กรุณาโหลดตอนควบคุมใหม่';
    end if;
  end if;
  v_result := public.pn2_highway_upsert_control_section(payload);
  v_id := v_result #>> '{section,id}';
  if requested_depot is distinct from v_prior then
    update public.doh_highway_control_sections set depot_id = requested_depot
      where workspace_id = v_workspace and id = v_id;
    if not found then raise exception 'ไม่พบตอนควบคุมหลังบันทึก'; end if;
    insert into public.doh_highway_audit_log (workspace_id, entity_kind, entity_id, action, before_doc, after_doc)
      values (v_workspace, 'section', v_id, 'update_depot',
      jsonb_build_object('depot_id', v_prior), jsonb_build_object('depot_id', requested_depot));
  end if;
  return jsonb_set(v_result, '{section,depot_id}', coalesce(to_jsonb(requested_depot),'null'::jsonb));
end;
$$;
revoke all on function public.pn2_highway_save_section_depot_v1(jsonb,uuid,uuid) from public;
grant execute on function public.pn2_highway_save_section_depot_v1(jsonb,uuid,uuid) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
