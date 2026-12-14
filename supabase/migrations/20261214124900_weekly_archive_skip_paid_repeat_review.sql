-- Keep the server's archive confirmation requirement aligned with the paid review queue.
-- No changes to report data, paid provenance, integrity checks, or function privileges.
begin;
do $paid_review$
declare
 body text := pg_get_functiondef(to_regprocedure('public.pn2_save_workspace(jsonb,bigint)'));
 old_part text := $anchor$       and not (verified_paid_carry ? e.key) and not (amend_paid_carry ? e.key)
    then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;$anchor$;
 new_part text := $patch$       and not (verified_paid_carry ? e.key) and not (amend_paid_carry ? e.key)
       and (v->>'payment') IS DISTINCT FROM 'เบิกจ่ายแล้ว'
    then raise exception 'ต้องยืนยันทุกโครงการที่ยังไม่เบิกจ่ายก่อนปิดรายงาน';end if;$patch$;
begin
 if position(new_part in body)>0 or position(replace(new_part,E'\n',E'\r\n') in body)>0 then return; end if;
 if position(old_part in body)=0 then
  old_part:=replace(old_part,E'\n',E'\r\n');
  new_part:=replace(new_part,E'\n',E'\r\n');
 end if;
 if body is null or length(body)-length(replace(body,old_part,''))<>length(old_part) then
  raise exception 'รุ่นฟังก์ชันเก็บรายงานไม่ตรง กรุณาตรวจสอบก่อนอัปเดต';
 end if;
 execute replace(body,old_part,new_part);
end $paid_review$;
-- Confirm only the explicitly amended row if an already-archived payment is reversed.
-- The existing amendment caller confirms the edit and the function audits that transition.
do $paid_amend_review$
declare
 body text := pg_get_functiondef(to_regprocedure('public.pn2_amend_report(text,jsonb,bigint)'));
 old_part text := $anchor$  old_e:=r->'entries'->change.key;e:=old_e||change.value;
  changed_actual:=(e->>'actual')::numeric<>(old_e->>'actual')::numeric;$anchor$;
 new_part text := $patch$  old_e:=r->'entries'->change.key;e:=old_e||change.value;
  if coalesce((r->>'locked')::boolean,false)
     and not coalesce((old_e->>'confirmed')::boolean,false)
     and old_e->>'payment'='เบิกจ่ายแล้ว'
     and e->>'payment' in ('รอส่งมอบงาน','รอเบิกจ่าย')
  then e:=jsonb_set(e,'{confirmed}','true'::jsonb);end if;
  changed_actual:=(e->>'actual')::numeric<>(old_e->>'actual')::numeric;$patch$;
begin
 if position(new_part in body)>0 or position(replace(new_part,E'\n',E'\r\n') in body)>0 then return; end if;
 if position(old_part in body)=0 then
  old_part:=replace(old_part,E'\n',E'\r\n');
  new_part:=replace(new_part,E'\n',E'\r\n');
 end if;
 if body is null or length(body)-length(replace(body,old_part,''))<>length(old_part) then
  raise exception 'รุ่นฟังก์ชันแก้รายงานไม่ตรง กรุณาตรวจสอบก่อนอัปเดต';
 end if;
 execute replace(body,old_part,new_part);
end $paid_amend_review$;
notify pgrst,'reload schema';
commit;
