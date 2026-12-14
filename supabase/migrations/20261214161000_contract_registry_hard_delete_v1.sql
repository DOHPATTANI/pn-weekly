-- Add a confirmed physical-delete RPC. Existing clients are unchanged until explicitly migrated.
begin;

create or replace function public.pn2_delete_registry_contract_v1(requested_registry_id text, expected_revision bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '10s'
as $delete$
declare
 uid constant uuid := '00000000-0000-0000-0000-000000000001';
 registry_row public.pn2_contract_registry%rowtype;
 project_row public.pn2_contracts%rowtype;
 pid text; olddoc jsonb; newdoc jsonb; saved_doc jsonb; rev bigint; n integer;
 registry_items jsonb; project_items jsonb;
 data_keys constant text[] := array['contractRegistry','projects','revision','audit'];
 audit_action text;
begin
 if nullif(btrim(requested_registry_id),'') is null or expected_revision is null then
  raise exception using errcode='22023',message='กรุณาเลือกสัญญาและโหลดข้อมูลล่าสุดก่อนลบ';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 select w.document,w.revision into olddoc,rev from public.pn2_workspaces w where w.workspace_id=uid for update;
 if not found or rev is distinct from expected_revision then
  raise exception using errcode='40001',message='ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่ก่อนยืนยันลบ';
 end if;
 select c.* into registry_row from public.pn2_contract_registry c
 where c.workspace_id=uid and c.id=requested_registry_id for update;
 if not found then raise exception using errcode='P0002',message='ไม่พบสัญญาที่เลือก'; end if;
 pid:=registry_row.project_id;
 if pid is not null then
  select c.* into project_row from public.pn2_contracts c where c.workspace_id=uid and c.id=pid for update;
  if not found or project_row.registry_id is distinct from registry_row.id then
   raise exception using errcode='23503',message='สัญญานี้เชื่อมข้อมูลไม่ครบ จึงยังไม่ลบ';
  end if;
 end if;
 if exists(select 1 from public.pn2_contracts c where c.workspace_id=uid and c.registry_id=registry_row.id and c.id is distinct from pid)
 or (pid is not null and exists(select 1 from public.pn2_contract_registry c where c.workspace_id=uid and c.project_id=pid and c.id<>registry_row.id))
 then raise exception using errcode='23503',message='พบสัญญาอื่นเชื่อมกับรายการนี้ จึงยังไม่ลบ'; end if;

 -- Do not silently remove historical reporting or asset-accounting information.
 if exists(select 1 from public.pn2_entries e where e.workspace_id=uid and (e.contract_id=pid
     or position(to_jsonb(registry_row.id)::text in coalesce(e.contract_snapshot::text,''))>0
     or (pid is not null and position(to_jsonb(pid)::text in coalesce(e.contract_snapshot::text,''))>0)))
 or exists(select 1 from public.pn2_report_snapshots s where s.workspace_id=uid and
    (position(to_jsonb(registry_row.id)::text in s.payload::text)>0 or
     (pid is not null and position(to_jsonb(pid)::text in s.payload::text)>0)))
 or exists(select 1 from public.pn2_p301_records p where p.workspace_id=uid and p.registry_id=registry_row.id)
 or exists(select 1 from jsonb_array_elements(olddoc->'reports') r cross join lateral jsonb_each(r) j
   where j.key not in ('_archiveRemovedEntryIds','_archiveRemovedRegistryIds') and
    (position(to_jsonb(registry_row.id)::text in j.value::text)>0 or
     (pid is not null and position(to_jsonb(pid)::text in j.value::text)>0)))
 then raise exception using errcode='23503',message='สัญญานี้ยังมีรายงานหรือประวัติสินทรัพย์อ้างอิง จึงไม่ลบข้อมูล'; end if;

 select coalesce(jsonb_agg(v order by i) filter(where (v->>'id') is distinct from registry_row.id),'[]') into registry_items
 from jsonb_array_elements(olddoc->'contractRegistry') with ordinality a(v,i);
 select coalesce(jsonb_agg(v order by i) filter(where pid is null or (v->>'id') is distinct from pid),'[]') into project_items
 from jsonb_array_elements(olddoc->'projects') with ordinality a(v,i);
 if jsonb_array_length(olddoc->'contractRegistry')-jsonb_array_length(registry_items) is distinct from 1
 or jsonb_array_length(olddoc->'projects')-jsonb_array_length(project_items) is distinct from (case when pid is null then 0 else 1 end)
 then raise exception using errcode='40001',message='ทะเบียนกับข้อมูลหลักไม่ตรงกัน กรุณาโหลดข้อมูลใหม่'; end if;

 -- Clear the circular references by deferring the already-deferrable FKs for this transaction.
 set constraints all deferred;
 delete from public.pn2_contract_registry where workspace_id=uid and id=registry_row.id;
 get diagnostics n=row_count;
 if n<>1 then raise exception 'จำนวนสัญญาที่ลบไม่ตรง'; end if;
 if pid is not null then
  delete from public.pn2_contracts where workspace_id=uid and id=pid;
  get diagnostics n=row_count;
  if n<>1 then raise exception 'จำนวนข้อมูลสัญญาที่ลบไม่ตรง'; end if;
 end if;
 audit_action:='ลบสัญญาถาวร '||registry_row.contract_no;
 newdoc:=olddoc||jsonb_build_object('revision',rev+1,'contractRegistry',registry_items,'projects',project_items,'audit',
   jsonb_build_array(jsonb_build_object('id','REGISTRY-DELETE-'||(rev+1),'at',now(),'action',audit_action))||coalesce(olddoc->'audit','[]'));
 update public.pn2_workspaces set document=newdoc,revision=rev+1,updated_at=now()
 where workspace_id=uid and revision=rev returning document into saved_doc;
 if not found or (saved_doc-data_keys) is distinct from (olddoc-data_keys)
 or saved_doc->'contractRegistry' is distinct from registry_items or saved_doc->'projects' is distinct from project_items
 then raise exception using errcode='40001',message='ผลการลบไม่ตรงกับรายการที่เลือก จึงยกเลิก'; end if;
 insert into public.pn2_audit(workspace_id,revision,action) values(uid,rev+1,audit_action);
 return jsonb_build_object('status','deleted','registryId',registry_row.id,'revision',rev+1);
end $delete$;

revoke all on function public.pn2_delete_registry_contract_v1(text,bigint) from public;
grant execute on function public.pn2_delete_registry_contract_v1(text,bigint) to anon, authenticated, service_role;
-- Bulk selection is atomic and shares the same protection as one confirmed row.
create or replace function public.pn2_delete_registry_contracts_v1(requested_registry_ids text[], expected_revision bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
set statement_timeout = '15s'
as $bulk$
declare selected_id text; next_rev bigint:=expected_revision; count_removed integer:=0;
begin
 if coalesce(cardinality(requested_registry_ids),0) not between 1 and 20
 or exists(select from unnest(requested_registry_ids) a(id) where nullif(btrim(id),'') is null)
 or (select count(distinct a.id) from unnest(requested_registry_ids) a(id)) is distinct from cardinality(requested_registry_ids)::bigint
 then raise exception using errcode='22023',message='โปรดเลือกสัญญาที่ไม่ซ้ำกัน 1 ถึง 20 รายการต่อครั้ง'; end if;
 foreach selected_id in array requested_registry_ids loop
  next_rev:=(public.pn2_delete_registry_contract_v1(selected_id,next_rev)->>'revision')::bigint;
  count_removed:=count_removed+1;
 end loop;
 return jsonb_build_object('status','deleted','count',count_removed,'revision',next_rev);
end $bulk$;
revoke all on function public.pn2_delete_registry_contracts_v1(text[],bigint) from public;
grant execute on function public.pn2_delete_registry_contracts_v1(text[],bigint) to anon, authenticated, service_role;
notify pgrst,'reload schema';
commit;
