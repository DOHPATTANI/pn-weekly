-- Keep recorded zero distinct from a missing lane count. Preserve the original details.
begin;
set local lock_timeout = '5s';
alter table public.doh_highway_pavement_segments
  add column if not exists lanes_total integer generated always as (
    case
      when coalesce(details->>'lanes_left', details->>'lanesLeft') ~ '^[0-9]{1,4}$'
       and coalesce(details->>'lanes_right', details->>'lanesRight') ~ '^[0-9]{1,4}$'
      then coalesce(details->>'lanes_left', details->>'lanesLeft')::integer
         + coalesce(details->>'lanes_right', details->>'lanesRight')::integer
    end
  ) stored;
do $$
begin
  if not exists (select 1 from pg_attribute
                where attrelid='public.doh_highway_pavement_segments'::regclass
                  and attname='lanes_total' and not attisdropped
                  and atttypid='integer'::regtype and attgenerated='s') then
    raise exception 'คอลัมน์จำนวนช่องจราจรรวมไม่ตรงกับโครงสร้างที่กำหนด';
  end if;
end $$;
notify pgrst, 'reload schema';
commit;
