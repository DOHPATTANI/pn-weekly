-- Additive 0042/0201 preview drafts. Does not change or publish official ROW data.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';

create table if not exists public.doh_highway_row_endpoint_drafts_v1 (
 segment_id text primary key check (length(segment_id) between 1 and 128),
 section_id text not null check (section_id='HWY-S-6E46A27FF8F8'),
 source_system text not null check (source_system='doh_roadnet'),
 source_geometry_revision integer not null check (source_geometry_revision=1),
 ledger_context jsonb not null,
 coordinates jsonb not null,
 revision bigint not null check (revision>0),
 updated_at timestamptz not null default now()
);
alter table public.doh_highway_row_endpoint_drafts_v1 enable row level security;
revoke all on table public.doh_highway_row_endpoint_drafts_v1 from public,anon,authenticated;

create or replace function public.pn2_highway_row_endpoint_draft_source_v1(target_segment_id text)
returns jsonb language sql stable set search_path='' as $body$
 select jsonb_build_object('sectionId',s.id,'sourceSystem',s.source_system,
  'sourceGeometryRevision',s.geometry_revision,'rowGeometryRevision',w.geometry_revision,
  'rowUpdatedAt',w.updated_at,'kmStartM',w.km_start_m,'kmEndM',w.km_end_m,
  'side',w.side,'leftWidthM',w.row_width_left_m,'rightWidthM',w.row_width_right_m)
 from public.doh_highway_row_segments w
 join public.doh_highway_control_sections s on s.id=w.section_id and s.workspace_id=w.workspace_id
 join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
 where w.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
   and w.id=target_segment_id and w.is_active and s.is_active and r.is_active
   and s.id='HWY-S-6E46A27FF8F8' and s.section_code='0201' and r.route_code='0042'
   and s.source_system='doh_roadnet' and s.geometry_revision=1 and s.km_direction_status='ascending'
   and s.km_start_m=69759 and s.km_end_m=90000 and w.km_start_m>=69759 and w.km_end_m<=90000
   and s.reference_geom->>'type'='LineString'
   and case when jsonb_typeof(s.reference_geom->'coordinates')='array'
    then jsonb_array_length(s.reference_geom->'coordinates')=1508 else false end
$body$;

create or replace function public.pn2_highway_read_row_endpoint_draft_v1(target_segment_id text)
returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $body$
declare basis jsonb; saved public.doh_highway_row_endpoint_drafts_v1%rowtype;
begin
 if target_segment_id is not null and length(target_segment_id) between 1 and 128 then
  basis:=public.pn2_highway_row_endpoint_draft_source_v1(target_segment_id);
 end if;
 if basis is null then return jsonb_build_object('supportsRowEndpointDraftV1',true,'status','unsupported'); end if;
 select * into saved from public.doh_highway_row_endpoint_drafts_v1 d
 where d.segment_id=target_segment_id;
 return jsonb_build_object('supportsRowEndpointDraftV1',true,'status','ready',
  'expected',jsonb_build_object('basis',basis,'draftRevision',coalesce(saved.revision,0)),
  'draft',case when saved.segment_id is not null then
   jsonb_build_object('coordinates',saved.coordinates,'revision',saved.revision,
    'status',case when saved.ledger_context=basis then 'provisional' else 'needs-review' end) else null end);
end;
$body$;

create or replace function public.pn2_highway_save_row_endpoint_draft_v1(
 target_segment_id text, expected jsonb, proposed_coordinates jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='6s' set lock_timeout='2s' as $body$
declare basis jsonb; current_draft jsonb; p jsonb; next_revision bigint;
begin
 if target_segment_id is null or length(target_segment_id) not between 1 and 128
    or expected is null or pg_column_size(expected)>4096
    or proposed_coordinates is null or pg_column_size(proposed_coordinates)>512
    or jsonb_typeof(proposed_coordinates) is distinct from 'array' then
  raise exception using errcode='22023',message='ข้อมูลร่างไม่ถูกต้อง';
 end if;
 if jsonb_array_length(proposed_coordinates)<>2 or proposed_coordinates->0=proposed_coordinates->1 then
  raise exception using errcode='22023',message='ต้องระบุจุดร่าง A และ B ที่ไม่ซ้อนกัน';
 end if;
 for p in select value from jsonb_array_elements(proposed_coordinates) loop
  if jsonb_typeof(p) is distinct from 'array' then
   raise exception using errcode='22023',message='พิกัดร่างไม่ถูกต้อง';
  end if;
  if jsonb_array_length(p)<>2 or jsonb_typeof(p->0) is distinct from 'number'
     or jsonb_typeof(p->1) is distinct from 'number' then
   raise exception using errcode='22023',message='พิกัดร่างต้องเป็นลองจิจูดและละติจูด';
  end if;
  -- Bound editing to the nominated corridor region, not a claim of alignment or survey precision.
  if (p->>0)::numeric not between 100.99 and 101.19 or (p->>1)::numeric not between 6.69 and 6.84 then
   raise exception using errcode='22023',message='พิกัดร่างอยู่นอกขอบเขตทดสอบตอนควบคุมนี้';
  end if;
 end loop;
 if not pg_try_advisory_xact_lock(hashtextextended('pn-weekly-row-endpoint-draft-v1:'||target_segment_id,0)) then
  raise exception using errcode='40001',message='ร่างกำลังเปลี่ยน กรุณาโหลดใหม่';
 end if;
 -- Only lock the selected ledger/source rows briefly; this never alters neighbors.
 perform 1 from public.doh_highway_row_segments w
 join public.doh_highway_control_sections s on s.id=w.section_id and s.workspace_id=w.workspace_id
 join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
 where w.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
   and w.id=target_segment_id and w.section_id='HWY-S-6E46A27FF8F8' for share of w,s,r;
 current_draft:=public.pn2_highway_read_row_endpoint_draft_v1(target_segment_id);
 if current_draft->>'status' is distinct from 'ready' or current_draft->'expected' is distinct from expected then
  raise exception using errcode='40001',message='ร่างหรือช่วงเขตทางเปลี่ยน กรุณาโหลดและตรวจร่างใหม่';
 end if;
 basis:=current_draft->'expected'->'basis';
 if current_draft->'draft'->>'status'='provisional'
    and current_draft->'draft'->'coordinates'=proposed_coordinates then return current_draft; end if;
 next_revision:=(current_draft->'expected'->>'draftRevision')::bigint+1;
 insert into public.doh_highway_row_endpoint_drafts_v1 as d
   (segment_id,section_id,source_system,source_geometry_revision,ledger_context,coordinates,revision)
 values(target_segment_id,'HWY-S-6E46A27FF8F8','doh_roadnet',1,basis,proposed_coordinates,next_revision)
 on conflict(segment_id) do update set coordinates=excluded.coordinates,ledger_context=excluded.ledger_context,
    revision=excluded.revision,updated_at=now()
 where d.revision=next_revision-1 and d.source_geometry_revision=1
   and d.section_id='HWY-S-6E46A27FF8F8' and d.source_system='doh_roadnet';
 if not found then raise exception using errcode='40001',message='ร่างเปลี่ยน กรุณาโหลดใหม่'; end if;
 return public.pn2_highway_read_row_endpoint_draft_v1(target_segment_id);
end;
$body$;

revoke all on function public.pn2_highway_row_endpoint_draft_source_v1(text) from public,anon,authenticated;
revoke all on function public.pn2_highway_read_row_endpoint_draft_v1(text) from public,anon,authenticated;
revoke all on function public.pn2_highway_save_row_endpoint_draft_v1(text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.pn2_highway_read_row_endpoint_draft_v1(text) to anon,authenticated;
grant execute on function public.pn2_highway_save_row_endpoint_draft_v1(text,jsonb,jsonb) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
