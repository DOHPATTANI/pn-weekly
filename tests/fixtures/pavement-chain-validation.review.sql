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
