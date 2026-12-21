begin;
set local lock_timeout = '2s';
set local statement_timeout = '30s';
-- No data import. Keep numeric exact and reject fractions smaller than 1 cm, rather than rounding.
do $ddl$
declare ext text; typ regtype;
begin
 select atttypid::regtype into typ from pg_attribute where attrelid='public.doh_highway_row_segments'::regclass and attname='km_start_m' and not attisdropped;
 if typ='numeric'::regtype then
  if not exists(select 1 from pg_constraint where conrelid='public.doh_highway_row_segments'::regclass and conname='doh_highway_row_station_decimal_chk') then raise exception 'Unexpected ROW numeric schema'; end if;
  return;
 end if;
 if typ is distinct from 'integer'::regtype or exists(select 1 from pg_attribute where attrelid='public.doh_highway_row_segments'::regclass and attname='side' and not attisdropped) then raise exception 'ROW side retirement required'; end if;
 alter table public.doh_highway_row_segments drop constraint doh_highway_row_active_interval_excl,
   drop column distance_km restrict,
   alter column km_start_m type numeric using km_start_m::numeric,
   alter column km_end_m type numeric using km_end_m::numeric;
 alter table public.doh_highway_row_segments
   add column distance_km numeric(12,5) generated always as ((km_end_m-km_start_m)/1000::numeric) stored,
   add constraint doh_highway_row_station_decimal_chk check(km_start_m between 0 and 2147483647 and km_end_m between 0 and 2147483647 and km_start_m=trunc(km_start_m,2) and km_end_m=trunc(km_end_m,2));
 select n.nspname into strict ext from pg_extension e join pg_namespace n on n.oid=e.extnamespace where e.extname='btree_gist';
 perform set_config('search_path',format('pg_catalog,public,%I',ext),true);
 alter table public.doh_highway_row_segments add constraint doh_highway_row_active_interval_excl
  exclude using gist(workspace_id with =,section_id with =,numrange(km_start_m,km_end_m,'[)') with &&) where(is_active);
end $ddl$;

-- Surgical transformations preserve deployed ordinary/CAS logic and every pavement branch.
do $rpc$
declare s text; d text; body text; branch int; start_marker text; finish_marker text; old text; new text; x text; n int;
begin
 foreach s in array array[
 'pn2_row_shape_input_error_v2(jsonb)','pn2_highway_upsert_row_segment(jsonb)',
 'pn2_highway_stage_import_internal_row_v1(jsonb)','pn2_highway_commit_import_internal_row_v1(text)',
 'pn2_highway_list_segments(text,text,integer)','pn2_highway_commit_row_csv_v1(text)'] loop
  d:=pg_get_functiondef(('public.'||s)::regprocedure);
  if position('-- row decimal v1' in d)>0 then continue; end if;
  body:=d;
  if s like 'pn2_row_shape%' then
   body:=replace(body,' if distance is not null then', $x$ if (start_m is not null and start_m !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$')
 or (end_m is not null and end_m !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$') then return 'ช่วง กม. รองรับทศนิยมไม่เกิน 2 ตำแหน่ง'; end if;
 if distance is not null then$x$);
   body:=replace(body,'{1,3})?$','{1,5})?$');
   body:=replace(body,$x$!~'^[0-9]{1,10}$'$x$,$x$!~'^[0-9]{1,10}(\.[0-9]{1,2})?$'$x$);
  elsif s like 'pn2_highway_upsert%' then
   body:=regexp_replace(body,'(v_km_(start|end)_m) integer (:= [^;]+)::integer;', '\1 numeric \3::numeric;', 'g');
   if position('v_km_start_m numeric' in body)=0 or position('v_km_end_m numeric' in body)=0 then raise exception 'Unexpected ROW upsert declaration'; end if;
  elsif s like 'pn2_highway_stage_import%' then
   foreach x in array array['start','end'] loop
    old:=format($x$when ex.km_%s_raw ~ '^-?[0-9]+$' then ex.km_%s_raw::integer$x$,x,x);
    new:=format($x$when v_kind='row_csv' and ex.km_%s_raw ~ '^[0-9]{1,10}(\.[0-9]{1,2})?$' then ex.km_%s_raw::numeric
        when v_kind<>'row_csv' and ex.km_%s_raw ~ '^-?[0-9]+$' then ex.km_%s_raw::integer$x$,x,x,x,x);
    if position(old in body)=0 then raise exception 'Unexpected shared stage kilometer parse'; end if;
    body:=replace(body,old,new);
   end loop;
  elsif s like 'pn2_highway_commit_import%' then
   branch:=position('-- kind = ''row_csv''' in body);
   if branch=0 then raise exception 'Unexpected shared commit ROW branch'; end if;
   x:=substr(body,branch);
   new:=regexp_replace(x,$x$(r.normalized->>'km_(start|end)_m'\))::integer$x$,'\1::numeric','g');
   if new=x then raise exception 'Missing ROW commit integer casts'; end if;
   body:=left(body,branch-1)||new;
  elsif s like 'pn2_highway_commit_row_csv%' then
   body:=regexp_replace(body,$x$(r.normalized->>'km_(start|end)_m'\))::integer$x$,'\1::numeric','g');
  else
   body:=replace(body,'''row_ledger_columns_v2'',true','''row_decimal_station_v1'',true,''row_ledger_columns_v2'',true');
  end if;
  if body=d then raise exception 'Unexpected deployed ROW function: %',s; end if;
  execute '-- row decimal v1'||chr(10)||replace(body,'AS $function$','AS $function$'||chr(10)||'-- row decimal v1');
 end loop;
end $rpc$;
-- Existing map math is whole-metre only. Never offer a fractional ROW to its integer writer.
do $map$
declare d text; a text:='  -- Full exact row identity catches legacy width/detail-only writes and any ABA within a timestamp.';
begin
 if to_regprocedure('public.pn2_highway_read_row_map_editor_v2(text,text)') is null then
  raise exception 'Expected live-shaped ROW v2 reader missing';
 end if;
 d:=pg_get_functiondef('public.pn2_highway_read_row_map_editor_v2(text,text)'::regprocedure);
 if position('ROW fractional map hold' in d)>0 then return; end if;
 if position(a in d)=0 then raise exception 'Unexpected ROW map reader body'; end if;
 execute replace(d,a,$x$  -- ROW fractional map hold
  if rw.km_start_m<>trunc(rw.km_start_m) or rw.km_end_m<>trunc(rw.km_end_m) then
   return jsonb_build_object('supportsRowMapEditorV2',true,'status','unsupported',
     'reason','fractional_station','maySave',false);
  end if;
$x$||a);
end $map$;
notify pgrst,'reload schema';
commit;
