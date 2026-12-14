-- Synthetic PGlite prototype only. Not a migration or a published RPC.
create schema pn_row_csv_test;

-- A conservative two-dimensional GeoJSON LineString. This checks format,
-- coordinate bounds and nonzero length, not survey/chainage calibration.
create function pn_row_csv_test.checked_line(g jsonb) returns jsonb
language plpgsql immutable as $fn$
declare p jsonb; previous jsonb; count_points integer; distinct_consecutive boolean := false;
begin
  if jsonb_typeof(g) is distinct from 'object'
    or g->>'type' is distinct from 'LineString'
    or jsonb_typeof(g->'coordinates') is distinct from 'array'
    or g ? 'crs' or g ? 'bbox' then
    raise exception 'invalid ROW LineString';
  end if;
  count_points := jsonb_array_length(g->'coordinates');
  if count_points < 2 or count_points > 5000 then raise exception 'invalid ROW point count'; end if;
  for p in select value from jsonb_array_elements(g->'coordinates') loop
    if jsonb_typeof(p) is distinct from 'array' then raise exception 'invalid ROW coordinate'; end if;
    if jsonb_array_length(p) <> 2 or jsonb_typeof(p->0) is distinct from 'number'
      or jsonb_typeof(p->1) is distinct from 'number'
      or (p->>0)::numeric not between -180 and 180
      or (p->>1)::numeric not between -90 and 90 then
      raise exception 'invalid ROW coordinate';
    end if;
    if previous is not null and p <> previous then distinct_consecutive := true; end if;
    previous := p;
  end loop;
  if not distinct_consecutive then raise exception 'degenerate ROW LineString'; end if;
  return jsonb_build_object('type','LineString','coordinates',g->'coordinates');
end;
$fn$;

create function pn_row_csv_test.width(value text) returns numeric
language plpgsql immutable as $fn$
begin
  value := nullif(btrim(value),'');
  if value is null then return null; end if;
  if value !~ '^[0-9]{1,6}([.][0-9]{1,2})?$' then
    raise exception 'invalid ROW width';
  end if;
  return value::numeric(8,2);
end;
$fn$;

create function pn_row_csv_test.commit_rows(p_rows jsonb) returns jsonb
language plpgsql set search_path = pg_catalog, public as $fn$
declare
  workspace constant uuid := '00000000-0000-0000-0000-000000000001';
  item jsonb; src text; row_action text; row_id text; side_name text;
  start_m integer; end_m integer; prior_start integer; prior_end integer;
  route record;
  section record;
  old_row record;
  new_row record;
  g jsonb; before_doc jsonb; provenance jsonb; new_details jsonb;
  left_m numeric(8,2); right_m numeric(8,2); total_m numeric(8,2); legal text;
  claimed_ids text[] := '{}'; claim_key jsonb; claimed_grains jsonb := '[]';
  results jsonb := '[]';
begin
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'ROW selection must be an array'; end if;
  if jsonb_array_length(p_rows) not between 1 and 250 then raise exception 'ROW selection size not allowed'; end if;
  -- Registry edits, shared active toggles and the staged/open Phase 2
  -- writers use separate namespaces. Fixed global order is important.
  perform pg_advisory_xact_lock(hashtextextended(workspace::text || ':highway', 0));
  perform pg_advisory_xact_lock(hashtextextended(workspace::text || ':highway_p2', 0));

  for item in select value from jsonb_array_elements(p_rows) loop
    if jsonb_typeof(item) is distinct from 'object' then raise exception 'invalid ROW selection item'; end if;
    row_action := item->>'action';
    row_id := nullif(btrim(item->>'row_id'),'');
    side_name := item->>'side';
    src := item->>'geometry_source';
    if row_action is null or row_action not in ('insert','replace','remap')
      or side_name is null or side_name not in ('left','right','both')
      or src is null or src not in ('supplied_geojson','registered_full_line','preserve_existing')
      or (item->>'km_start_m') is null or (item->>'km_start_m') !~ '^[0-9]{1,9}$'
      or (item->>'km_end_m') is null or (item->>'km_end_m') !~ '^[0-9]{1,9}$' then
      raise exception 'invalid ROW action, side, bounds or source';
    end if;
    start_m := (item->>'km_start_m')::integer;
    end_m := (item->>'km_end_m')::integer;
    if start_m >= end_m then raise exception 'invalid ROW station range'; end if;

    select r.id,r.route_code,r.network_owner_code,r.updated_at into route
      from public.doh_highway_routes r
      where r.workspace_id=workspace and r.id=item->>'route_id' and r.is_active for share;
    if not found or route.route_code is distinct from item->>'route_code'
      or route.network_owner_code is distinct from item->>'network_owner_code'
      or route.updated_at is distinct from (item->>'expected_route_updated_at')::timestamptz then
      raise exception 'stale or inactive ROW route';
    end if;
    select s.id,s.route_id,s.section_code,s.updated_at,s.geometry_revision,s.km_start_m,s.km_end_m,
      s.km_direction_status,s.reference_geom into section
      from public.doh_highway_control_sections s
      where s.workspace_id=workspace and s.id=item->>'section_id' and s.is_active for share;
    if not found or section.route_id is distinct from route.id
      or section.section_code is distinct from item->>'section_code'
      or section.updated_at is distinct from (item->>'expected_section_updated_at')::timestamptz
      or section.geometry_revision is distinct from (item->>'expected_reference_revision')::integer
      or start_m < section.km_start_m or end_m > section.km_end_m then
      raise exception 'stale, inactive, or out-of-bounds ROW section';
    end if;
    claim_key := jsonb_build_object('section',section.id,'side',side_name,'start',start_m,'end',end_m);
    if (row_id is not null and row_id = any(claimed_ids))
      or claimed_grains @> jsonb_build_array(claim_key) then
      raise exception 'duplicate ROW claim';
    end if;
    if row_id is not null then claimed_ids := array_append(claimed_ids,row_id); end if;
    claimed_grains := claimed_grains || jsonb_build_array(claim_key);

    before_doc := null;
    new_details := '{}'::jsonb;
    prior_start := start_m; prior_end := end_m;
    if row_action='remap' then
      if (item->>'previous_km_start_m') is null or (item->>'previous_km_start_m') !~ '^[0-9]{1,9}$'
        or (item->>'previous_km_end_m') is null or (item->>'previous_km_end_m') !~ '^[0-9]{1,9}$' then
        raise exception 'ROW remap needs explicit previous station range';
      end if;
      prior_start := (item->>'previous_km_start_m')::integer;
      prior_end := (item->>'previous_km_end_m')::integer;
      if prior_start < section.km_start_m or prior_end > section.km_end_m or prior_start >= prior_end
        or (prior_start=start_m and prior_end=end_m) or src='preserve_existing' then
        raise exception 'ROW remap needs a distinct verified target with a new line';
      end if;
    elsif item ? 'previous_km_start_m' or item ? 'previous_km_end_m' then
      raise exception 'ROW previous range applies only to an explicit remap';
    end if;
    if row_action in ('replace','remap') then
      select r.section_id,r.side,r.km_start_m,r.km_end_m,r.updated_at,r.geometry_revision,
        r.geometry,r.details,to_jsonb(r) as audit_doc into old_row
        from public.doh_highway_row_segments r
        where r.workspace_id=workspace and r.id=row_id and r.is_active for update;
      if not found or old_row.section_id is distinct from section.id
        or old_row.side is distinct from side_name
        or old_row.km_start_m is distinct from prior_start or old_row.km_end_m is distinct from prior_end
        or old_row.updated_at is distinct from (item->>'expected_updated_at')::timestamptz
        or old_row.geometry_revision is distinct from (item->>'expected_geometry_revision')::integer then
        raise exception 'stale or changed immutable ROW segment';
      end if;
      before_doc := old_row.audit_doc;
      new_details := old_row.details;
    elsif row_id is not null or item ? 'expected_updated_at' or item ? 'expected_geometry_revision' then
      raise exception 'ROW insert cannot claim an existing revision';
    end if;
    -- Same-side or both-side overlap, half-open station ranges. Check inserts
    -- made earlier in this batch too. Never pick an arbitrary existing row.
    if exists (select 1 from public.doh_highway_row_segments r
       where r.workspace_id=workspace and r.section_id=section.id and r.is_active
         and (row_id is null or r.id<>row_id)
         and (r.side=side_name or r.side='both' or side_name='both')
         and r.km_start_m<end_m and start_m<r.km_end_m) then
      raise exception 'overlapping or ambiguous ROW segment';
    end if;
    if src='preserve_existing' then
      if row_action<>'replace' or item ? 'geometry' then
        raise exception 'ROW keep-line action cannot insert, remap, or supply a line';
      end if;
      g := old_row.geometry;
    elsif src='registered_full_line' then
      if start_m<>section.km_start_m or end_m<>section.km_end_m
        or section.km_direction_status<>'ascending' or item ? 'geometry' then
        raise exception 'ROW registered geometry needs the exact ascending full section and no supplied line';
      end if;
      g := pn_row_csv_test.checked_line(section.reference_geom);
    else
      g := pn_row_csv_test.checked_line(item->'geometry');
    end if;
    left_m := pn_row_csv_test.width(item->>'row_width_left_m');
    right_m := pn_row_csv_test.width(item->>'row_width_right_m');
    total_m := pn_row_csv_test.width(item->>'row_width_m');
    legal := nullif(btrim(item->>'legal_reference'),'');
    if length(legal)>2048 then raise exception 'ROW legal reference too long'; end if;
    if total_m is not null then new_details := jsonb_set(new_details,'{row_width_m}',to_jsonb(total_m),true); end if;

    if row_action in ('replace','remap') then
      update public.doh_highway_row_segments r
        set km_start_m=start_m,km_end_m=end_m,geometry=g,
          geometry_revision=r.geometry_revision+((g is distinct from r.geometry) or row_action='remap')::integer,
          row_width_left_m=coalesce(left_m,r.row_width_left_m),row_width_right_m=coalesce(right_m,r.row_width_right_m),
          legal_reference=coalesce(legal,r.legal_reference),details=new_details,
          updated_at=greatest(clock_timestamp(),r.updated_at+interval '1 microsecond')
        where r.id=row_id and r.workspace_id=workspace
        returning r.id,r.updated_at,r.geometry_revision,to_jsonb(r) as audit_doc into strict new_row;
    else
      insert into public.doh_highway_row_segments as r(id,workspace_id,section_id,km_start_m,km_end_m,side,
        geometry,row_width_left_m,row_width_right_m,legal_reference,details)
        values('HWY-ROW-'||replace(gen_random_uuid()::text,'-',''),workspace,section.id,start_m,end_m,side_name,
          g,left_m,right_m,legal,new_details)
        returning r.id,r.updated_at,r.geometry_revision,to_jsonb(r) as audit_doc into strict new_row;
    end if;
    provenance := jsonb_build_object('route_id',route.id,'reference_revision',section.geometry_revision,
      'geometry_source',src,'station_calibration_verified',false);
    insert into public.doh_highway_audit_log(workspace_id,entity_kind,entity_id,action,before_doc,after_doc)
      values(workspace,'section',section.id,'row_csv_geometry_'||row_action,before_doc,
        new_row.audit_doc||jsonb_build_object('_row_csv_geometry',provenance));
    results := results || jsonb_build_array(jsonb_build_object('id',new_row.id,
      'updated_at',new_row.updated_at,'geometry_revision',new_row.geometry_revision));
  end loop;
  -- Any uncaught error rolls back the whole statement, including the audit.
  return results;
end;
$fn$;

-- Synthetic persistent staging/receipt boundary. This schema is loaded only by tests.
create table pn_row_csv_test.preview_stage (
 handle uuid primary key,
 scope_hash text not null check(scope_hash ~ '^[0-9a-f]{64}$'),
 request_hash text not null check(request_hash ~ '^[0-9a-f]{64}$'),
 preview_hash text not null check(preview_hash ~ '^[0-9a-f]{64}$'),
 stage jsonb not null,
 expires_at timestamptz not null,
 superseded_at timestamptz,
 receipt jsonb
);

create function pn_row_csv_test.stage_preview(h uuid, s text, r text, p text, doc jsonb)
returns void language plpgsql set search_path=pg_catalog, public as $fn$
begin
 if jsonb_typeof(doc->'candidates') is distinct from 'array' or jsonb_typeof(doc->'shot') is distinct from 'object'
   or jsonb_typeof(doc->'csv') is distinct from 'string' then raise exception 'invalid fixture snapshot'; end if;
 insert into pn_row_csv_test.preview_stage(handle,scope_hash,request_hash,preview_hash,stage,expires_at)
 values(h,s,r,p,doc,clock_timestamp()+interval '5 minutes');
end;
$fn$;

create function pn_row_csv_test.rotate_preview(old_h uuid, old_p text, new_h uuid, s text, r text, p text, doc jsonb)
returns void language plpgsql set search_path=pg_catalog, public as $fn$
begin
 update pn_row_csv_test.preview_stage set superseded_at=clock_timestamp()
 where handle=old_h and preview_hash=old_p and receipt is null and superseded_at is null and expires_at>clock_timestamp();
 if not found then raise exception 'preview expired or superseded'; end if;
 perform pn_row_csv_test.stage_preview(new_h,s,r,p,doc);
end;
$fn$;

create function pn_row_csv_test.confirm_preview(h uuid, s text, r text, p text, selected jsonb, remaps jsonb)
returns jsonb language plpgsql set search_path=pg_catalog, public as $fn$
declare
 rec record;
 choice jsonb;
 candidate jsonb;
 n integer;
 confirmed integer[] := '{}';
 wanted integer[] := '{}';
 claimed integer[] := '{}';
 payloads jsonb := '[]';
 result jsonb;
begin
 select scope_hash,request_hash,preview_hash,superseded_at,expires_at,receipt,stage
 into rec from pn_row_csv_test.preview_stage where handle=h for update;
 if not found or rec.scope_hash is distinct from s or rec.request_hash is distinct from r or rec.preview_hash is distinct from p then
   raise exception 'preview binding mismatch'; end if;
 if rec.superseded_at is not null or rec.expires_at<=clock_timestamp() then raise exception 'preview expired or superseded'; end if;
 if jsonb_typeof(selected) is distinct from 'array' or jsonb_typeof(remaps) is distinct from 'array'
   or jsonb_array_length(selected) not between 1 and 250 or jsonb_array_length(remaps)>250 then
   raise exception 'invalid grouped selection'; end if;
 if rec.receipt is not null then
   if rec.receipt->'selected' is distinct from selected or rec.receipt->'remaps' is distinct from remaps then
     raise exception 'receipt selection mismatch'; end if;
   return jsonb_build_object('status','replayed','result',rec.receipt->'result');
 end if;
 for choice in select value from jsonb_array_elements(selected) loop
   if jsonb_typeof(choice) is distinct from 'number' or choice::text !~ '^[1-9][0-9]{0,8}$' then
     raise exception 'invalid grouped selection'; end if;
   n:=choice::text::integer;
   if n=any(claimed) then raise exception 'duplicate grouped selection'; end if;
   claimed:=array_append(claimed,n);
   select c into candidate from jsonb_array_elements(rec.stage->'candidates') c
     where (c->>'rowNumber')::integer=n;
   if not found then raise exception 'row not actionable in durable preview'; end if;
   if candidate->'payload'->>'action'='remap' then wanted:=array_append(wanted,n); end if;
   payloads:=payloads||jsonb_build_array(candidate->'payload');
 end loop;
 for choice in select value from jsonb_array_elements(remaps) loop
   if jsonb_typeof(choice) is distinct from 'number' or choice::text !~ '^[1-9][0-9]{0,8}$' then
     raise exception 'invalid remap confirmation'; end if;
   n:=choice::text::integer;
   if n=any(confirmed) then raise exception 'duplicate remap confirmation'; end if;
   confirmed:=array_append(confirmed,n);
 end loop;
 if not(wanted <@ confirmed and confirmed <@ wanted) then raise exception 'explicit remap confirmation required'; end if;
 result:=pn_row_csv_test.commit_rows(payloads);
 -- The receipt and complete grouped write share the same transaction.
 update pn_row_csv_test.preview_stage set receipt=jsonb_build_object('selected',selected,'remaps',remaps,'result',result)
 where handle=h;
 return jsonb_build_object('status','committed','result',result);
end;
$fn$;
