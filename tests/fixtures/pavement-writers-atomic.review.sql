-- Isolated draft. Call once per affected (section, survey, side, lane) after:
-- selecting only known main-road records and applying the full proposed write set.
create function pg_temp.validate_main_chain(before_rows jsonb, after_rows jsonb)
returns void language plpgsql set search_path='' as $guard$
declare new_gap int8range; old_gaps int8range[]; seen_old_gaps int8range[] := '{}'; matches int8range[];
begin
 if exists(select 1 from jsonb_to_recordset(after_rows) r(a bigint,b bigint)
  where r.a is null or r.b is null or r.a<0 or r.b<=r.a)
 then raise exception using errcode='22023',message='ช่วง กม. ของทางหลักไม่ถูกต้อง'; end if;
 if exists(
  select 1 from (select a,max(b) over(order by a,b rows between unbounded preceding and 1 preceding) p
   from jsonb_to_recordset(after_rows) r(a bigint,b bigint)) s where a<p)
 then raise exception using errcode='23514',message='ช่วง กม. ของทางหลักทับกัน'; end if;
 select coalesce(array_agg(int8range(p,a,'[)')),'{}') into old_gaps
 from (select a,max(b) over(order by a,b rows between unbounded preceding and 1 preceding) p
       from jsonb_to_recordset(before_rows) r(a bigint,b bigint)) s where a>p;
 for new_gap in
  select int8range(p,a,'[)')
  from (select a,lag(b) over(order by a,b) p
        from jsonb_to_recordset(after_rows) r(a bigint,b bigint)) s where a>p
 loop
  select array_agg(origin) into matches from unnest(old_gaps) origin where new_gap <@ origin;
  if coalesce(cardinality(matches),0)<>1 or matches[1]=any(seen_old_gaps)
  then raise exception using errcode='23514',message='ช่วง กม. ของทางหลักต้องต่อเนื่องกัน'; end if;
  seen_old_gaps:=array_append(seen_old_gaps,matches[1]);
 end loop;
end $guard$;

-- QA-only adapter. Exercise concrete write RPCs, including active-state changes.
create function pg_temp.pavement_main_scope()
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_object_agg(g.group_key,g.spans),'{}'::jsonb)
 from (select jsonb_build_array(section_id,survey_year,side,lane)::text group_key,
              jsonb_agg(jsonb_build_object('a',km_start_m,'b',km_end_m)
                        order by km_start_m,km_end_m,id) spans
       from public.doh_highway_pavement_segments
       where workspace_id='00000000-0000-0000-0000-000000000001'
         and is_active and coalesce(details->>'road_type',details->>'roadType')='ทางหลัก'
       group by section_id,survey_year,side,lane) g;
$$;

create function pg_temp.prove_pavement_writer(op text, payload jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
 scope constant text:='00000000-0000-0000-0000-000000000001';
 previous jsonb; following jsonb; k text; receipt jsonb;
begin
 -- Take registry first for toggle and keep the same order as #291.
 perform pg_advisory_xact_lock(hashtextextended(scope||':highway',0));
 perform pg_advisory_xact_lock(hashtextextended(scope||':highway_p2',0));
 previous:=pg_temp.pavement_main_scope();
 case op
  when 'manual' then receipt:=public.pn2_highway_upsert_pavement_segment(payload);
  when 'csv' then receipt:=public.pn2_highway_commit_import(payload->>'id');
  when 'toggle' then receipt:=public.pn2_highway_toggle_active('pavement',payload->>'id',(payload->>'is_active')::boolean);
  else raise exception 'unsupported test operation';
 end case;
 following:=pg_temp.pavement_main_scope();
 for k in select before_key from jsonb_object_keys(previous) before_key
          union select after_key from jsonb_object_keys(following) after_key
 loop
  if previous->k is distinct from following->k then
   perform pg_temp.validate_main_chain(coalesce(previous->k,'[]'),coalesce(following->k,'[]'));
  end if;
 end loop;
 return receipt;
end $$;
