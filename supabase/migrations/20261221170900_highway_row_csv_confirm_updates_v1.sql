-- Confirm reviewed width corrections only. The ordinary ROW create/import APIs are unchanged.
begin;
create or replace function public.pn2_highway_confirm_row_csv_updates_v1(
  reviewed_rows jsonb, selected_depot_id uuid default null
) returns jsonb
language plpgsql security definer set search_path=''
as $body$
declare
  uid constant uuid := '00000000-0000-0000-0000-000000000001';
  entry jsonb; patch jsonb; expected jsonb;
  prior public.doh_highway_row_segments;
  saved public.doh_highway_row_segments;
  left_m numeric(8,2); right_m numeric(8,2);
  updated int := 0; skipped int := 0;
begin
  if jsonb_typeof(reviewed_rows) is distinct from 'array' then
    raise exception using errcode='22023',message='รูปแบบรายการตรวจเขตทางไม่ถูกต้อง';
  end if;
  if jsonb_array_length(reviewed_rows)>5000 then
    raise exception using errcode='22023',message='ยืนยันรายการเขตทางได้ไม่เกิน 5,000 แถวต่อครั้ง';
  end if;
  if jsonb_array_length(reviewed_rows)=0 then
    return jsonb_build_object('updated',0,'skipped',0);
  end if;

  -- Same order as ROW map and exact CSV writers. Row locks also protect against ordinary deletion.
  if not pg_try_advisory_xact_lock_shared(hashtextextended(uid::text||':highway',0))
    or not pg_try_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0)) then
    raise exception using errcode='40001',message='ข้อมูลเขตทางกำลังเปลี่ยน กรุณาตรวจไฟล์อีกครั้ง';
  end if;
  if exists(select 1 from jsonb_array_elements(reviewed_rows) as x(e)
            group by e#>>'{expected,id}' having count(*)>1) then
    raise exception using errcode='22023',message='ไฟล์มีรายการเขตทางซ้ำ';
  end if;

  for entry in select e from jsonb_array_elements(reviewed_rows) as x(e) order by e#>>'{expected,id}' loop
    patch := entry->'normalized';
    expected := entry->'expected';
    if jsonb_typeof(patch) is distinct from 'object' or jsonb_typeof(expected) is distinct from 'object' then
      raise exception using errcode='22023',message='รูปแบบรายการตรวจเขตทางไม่ถูกต้อง';
    end if;
    if (patch - array['section_id','km_start_m','km_end_m','row_width_left_m','row_width_right_m']) <> '{}'::jsonb
      or (expected - array['id','updated_at','row_edit_version_v1']) <> '{}'::jsonb
      or jsonb_typeof(expected->'id') is distinct from 'string'
      or coalesce(length(btrim(expected->>'id')),0) not between 1 and 128
      or jsonb_typeof(expected->'updated_at') is distinct from 'string'
      or coalesce(expected->>'updated_at','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}(:?[0-9]{2})?)$'
      or jsonb_typeof(patch->'section_id') is distinct from 'string'
      or coalesce(length(btrim(patch->>'section_id')),0) not between 1 and 128
      or coalesce(patch->>'km_start_m','') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$'
      or coalesce(patch->>'km_end_m','') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$'
      or coalesce(patch->>'row_width_left_m','') !~ '^([0-9]{1,6}(\.[0-9]{1,2})?)?$'
      or coalesce(patch->>'row_width_right_m','') !~ '^([0-9]{1,6}(\.[0-9]{1,2})?)?$'
      or ((expected ? 'row_edit_version_v1') and coalesce(expected->>'row_edit_version_v1','') !~ '^[0-9a-f]{64}$')
    then
      raise exception using errcode='22023',message='ข้อมูลยืนยันรายการเขตทางไม่ถูกต้อง';
    end if;

    select rw.* into prior
    from public.doh_highway_row_segments rw
    join public.doh_highway_control_sections cs on cs.workspace_id=uid and cs.id=rw.section_id
    join public.doh_highway_routes r on r.workspace_id=uid and r.id=cs.route_id
    where rw.workspace_id=uid and rw.id=expected->>'id' and rw.is_active
      and rw.section_id=patch->>'section_id' and cs.is_active and r.is_active
      and rw.km_start_m=(patch->>'km_start_m')::numeric
      and rw.km_end_m=(patch->>'km_end_m')::numeric
      and rw.km_start_m>=cs.km_start_m and rw.km_end_m<=cs.km_end_m
      and (selected_depot_id is null or cs.depot_id=selected_depot_id)
    for update of rw for share of cs,r;
    if not found or prior.updated_at is distinct from (expected->>'updated_at')::timestamptz then
      raise exception using errcode='40001',message='รายการเขตทางไม่ตรงกับผลตรวจเดิม กรุณาตรวจไฟล์อีกครั้ง';
    end if;
    if (expected ? 'row_edit_version_v1' or exists (
      select 1 from public.doh_highway_row_map_placements_v2 m where m.workspace_id=uid and m.row_id=prior.id
    )) and public.pn2_row_ordinary_edit_version_v1(prior) is distinct from (expected->>'row_edit_version_v1') then
      raise exception using errcode='40001',message='ข้อมูลแผนที่เขตทางไม่ตรงกับผลตรวจเดิม กรุณาตรวจไฟล์อีกครั้ง';
    end if;

    left_m := coalesce(nullif(patch->>'row_width_left_m','')::numeric,prior.row_width_left_m);
    right_m := coalesce(nullif(patch->>'row_width_right_m','')::numeric,prior.row_width_right_m);
    if left_m is not distinct from prior.row_width_left_m and right_m is not distinct from prior.row_width_right_m then
      skipped := skipped+1;
      continue;
    end if;
    update public.doh_highway_row_segments rw
      set row_width_left_m=left_m,row_width_right_m=right_m,
          updated_at=greatest(clock_timestamp(),prior.updated_at+interval '1 microsecond')
      where rw.workspace_id=uid and rw.id=prior.id returning * into strict saved;
    insert into public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
      values(uid,'section',prior.section_id,'import_row_update',
        jsonb_build_object('id',prior.id,'row_width_left_m',prior.row_width_left_m,'row_width_right_m',prior.row_width_right_m),
        jsonb_build_object('id',saved.id,'row_width_left_m',saved.row_width_left_m,'row_width_right_m',saved.row_width_right_m));
    updated := updated+1;
  end loop;
  return jsonb_build_object('updated',updated,'skipped',skipped);
end;
$body$;
revoke all on function public.pn2_highway_confirm_row_csv_updates_v1(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.pn2_highway_confirm_row_csv_updates_v1(jsonb,uuid) to anon,authenticated;
create or replace function public.pn2_highway_row_csv_update_capability_v1()
returns jsonb language sql stable set search_path=pg_catalog as $fn$
 select jsonb_build_object('supportsRowCsvUpdatesV1',true)
$fn$;
revoke all on function public.pn2_highway_row_csv_update_capability_v1() from public,anon,authenticated,service_role;
grant execute on function public.pn2_highway_row_csv_update_capability_v1() to anon,authenticated;
notify pgrst,'reload schema';
commit;
