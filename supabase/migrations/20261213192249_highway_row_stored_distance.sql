-- Store derived station length internally without changing edit or export fields.
set lock_timeout = '5s';
alter table public.doh_highway_row_segments
 add column if not exists distance_km numeric(10,3) generated always as ((km_end_m - km_start_m)::numeric / 1000.0) stored;
do $check$
begin
 if not exists (
  select 1 from pg_catalog.pg_attribute a
  join pg_catalog.pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where a.attrelid = 'public.doh_highway_row_segments'::regclass
   and a.attname = 'distance_km' and not a.attisdropped
   and pg_catalog.format_type(a.atttypid,a.atttypmod) = 'numeric(10,3)' and a.attgenerated = 's'
   and pg_catalog.regexp_replace(pg_catalog.pg_get_expr(d.adbin, d.adrelid), '[[:space:]()]', '', 'g') = 'km_end_m-km_start_m::numeric/1000.0'
 ) then
  raise exception 'doh_highway_row_segments.distance_km is not the expected stored station difference';
 end if;
end;
$check$;
reset lock_timeout;
notify pgrst, 'reload schema';
