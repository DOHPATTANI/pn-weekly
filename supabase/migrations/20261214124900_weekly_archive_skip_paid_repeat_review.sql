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
 if position(new_part in body)>0 then return; end if;
 if body is null or length(body)-length(replace(body,old_part,''))<>length(old_part) then
  raise exception 'รุ่นฟังก์ชันเก็บรายงานไม่ตรง กรุณาตรวจสอบก่อนอัปเดต';
 end if;
 execute replace(body,old_part,new_part);
end $paid_review$;
notify pgrst,'reload schema';
commit;
