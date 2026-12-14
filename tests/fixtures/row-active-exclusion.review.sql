begin;
set local lock_timeout = '2s';
set local statement_timeout = '15s';
alter table public.doh_highway_row_segments add constraint doh_highway_row_active_interval_excl
 exclude using gist (workspace_id with =, section_id with =, int4range(km_start_m,km_end_m,'[)') with &&,
 (case side when 'left' then int4range(0,1,'[)') when 'right' then int4range(1,2,'[)') else int4range(0,2,'[)') end) with &&)
 where (is_active);
commit;
