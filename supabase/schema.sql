-- PLANNET DOH v7.1: shared single-user workspace, NO Auth dependency. Safe to rerun.
-- Leaves all v1 tables and data untouched; uses pn2_* tables and RPCs; upgrades v2 in place.
begin;
grant usage on schema public to anon, authenticated;
create table if not exists public.pn2_workspaces (
 workspace_id uuid primary key ,
 revision bigint not null default 0,
 document jsonb not null,
 updated_at timestamptz not null default now()
);
create table if not exists public.pn2_fiscal_years(workspace_id uuid not null references public.pn2_workspaces(workspace_id) on delete cascade, year integer not null check(year between 2500 and 2700),primary key(workspace_id,year));
create table if not exists public.pn2_categories(workspace_id uuid not null references public.pn2_workspaces(workspace_id) on delete cascade,id text not null,name text not null,primary key(workspace_id,id),unique(workspace_id,name));
create table if not exists public.pn2_contracts(
 workspace_id uuid not null references public.pn2_workspaces(workspace_id) on delete cascade,id text not null,contract_no text not null,fiscal_year integer not null,category_id text not null,title text not null,
 start_date date not null,end_date date not null,base_days integer not null check(base_days>0),contractor text not null,supervisor text not null default '',archived boolean not null default false,payload jsonb not null,
 primary key(workspace_id,id),unique(workspace_id,fiscal_year,contract_no),foreign key(workspace_id,fiscal_year) references public.pn2_fiscal_years(workspace_id,year),foreign key(workspace_id,category_id) references public.pn2_categories(workspace_id,id),check(end_date>=start_date)
);
create table if not exists public.pn2_extensions(workspace_id uuid not null, id text not null,contract_id text not null,days integer not null check(days>0),approval_reference text not null,approved boolean not null,payload jsonb not null,primary key(workspace_id,id),foreign key(workspace_id,contract_id) references public.pn2_contracts(workspace_id,id) on delete cascade);
create table if not exists public.pn2_reports(workspace_id uuid not null references public.pn2_workspaces(workspace_id) on delete cascade,id text not null,fiscal_year integer,start_date date,end_date date,reference_date date,locked boolean not null,imported boolean not null,title text not null,payload jsonb not null,primary key(workspace_id,id),check(imported or (end_date-start_date=6 and reference_date=end_date and extract(isodow from end_date)=1)));
create unique index if not exists pn2_report_period_unique on public.pn2_reports(workspace_id,fiscal_year,start_date) where not imported;
create table if not exists public.pn2_entries(workspace_id uuid not null,report_id text not null,contract_id text not null,plan_percent numeric(5,2) not null check(plan_percent between 0 and 100),weekly_percent numeric(5,2) not null check(weekly_percent between 0 and 100),actual_percent numeric(5,2) not null check(actual_percent between 0 and 100),note text not null default '',payment_status text not null check(payment_status in ('รอส่งมอบงาน','รอเบิกจ่าย','เบิกจ่ายแล้ว')),confirmed boolean not null default false,contract_snapshot jsonb,primary key(workspace_id,report_id,contract_id),foreign key(workspace_id,report_id) references public.pn2_reports(workspace_id,id) on delete cascade,foreign key(workspace_id,contract_id) references public.pn2_contracts(workspace_id,id),check(payment_status<>'เบิกจ่ายแล้ว' or actual_percent=100));
create table if not exists public.pn2_audit(id bigint generated always as identity primary key,workspace_id uuid not null ,revision bigint not null,action text not null,created_at timestamptz not null default now());

-- v3 master registers, synchronized with the workspace in the same transaction.
create table if not exists public.pn2_contractors(workspace_id uuid not null references public.pn2_workspaces on delete cascade,id text not null,name text not null,archived boolean not null default false,primary key(workspace_id,id),unique(workspace_id,name));
create table if not exists public.pn2_supervisors(like public.pn2_contractors including all);
create table if not exists public.pn2_work_types(like public.pn2_contractors including all);
create table if not exists public.pn2_work_names(workspace_id uuid not null references public.pn2_workspaces on delete cascade,id text not null,name text not null,type_id text,archived boolean not null default false,primary key(workspace_id,id),unique(workspace_id,name));
create table if not exists public.pn2_funding_sources(workspace_id uuid not null references public.pn2_workspaces on delete cascade,id text not null,name text not null,primary key(workspace_id,id));
alter table public.pn2_contracts add column if not exists contractor_id text;
alter table public.pn2_contracts add column if not exists supervisor_id text;
alter table public.pn2_contracts add column if not exists work_name_id text;
alter table public.pn2_contracts add column if not exists work_type_id text;
alter table public.pn2_contracts add column if not exists funding_source text not null default 'DOH';
alter table public.pn2_reports add column if not exists funding_source text not null default 'DOH';
alter table public.pn2_entries add column if not exists payment_date date;
alter table public.pn2_entries add column if not exists delivery_date date;
alter table public.pn2_entries add column if not exists acceptance_date date;
alter table public.pn2_contracts drop constraint if exists pn2_contracts_workspace_id_fiscal_year_contract_no_key;
create unique index if not exists pn2_contract_no_funding_unique on public.pn2_contracts(workspace_id,fiscal_year,funding_source,contract_no);
drop index if exists public.pn2_report_period_unique;
create unique index if not exists pn2_report_period_funding_unique on public.pn2_reports(workspace_id,fiscal_year,funding_source,start_date) where not imported;


do $$begin
 if not exists(select 1 from pg_constraint where conname='pn2_contract_contractor_fk') then alter table public.pn2_contracts add constraint pn2_contract_contractor_fk foreign key(workspace_id,contractor_id) references public.pn2_contractors(workspace_id,id) deferrable initially deferred;end if;
 if not exists(select 1 from pg_constraint where conname='pn2_contract_supervisor_fk') then alter table public.pn2_contracts add constraint pn2_contract_supervisor_fk foreign key(workspace_id,supervisor_id) references public.pn2_supervisors(workspace_id,id) deferrable initially deferred;end if;
 if not exists(select 1 from pg_constraint where conname='pn2_contract_workname_fk') then alter table public.pn2_contracts add constraint pn2_contract_workname_fk foreign key(workspace_id,work_name_id) references public.pn2_work_names(workspace_id,id) deferrable initially deferred;end if;
 if not exists(select 1 from pg_constraint where conname='pn2_contract_worktype_fk') then alter table public.pn2_contracts add constraint pn2_contract_worktype_fk foreign key(workspace_id,work_type_id) references public.pn2_work_types(workspace_id,id) deferrable initially deferred;end if;
end $$;


-- หมวดทะเบียนสัญญาแบบ ก-3: แยกจาก pn2_contracts ที่รายงานรายสัปดาห์ใช้อ้างอิง
create table if not exists public.pn2_contract_registry(
 workspace_id uuid not null references public.pn2_workspaces(workspace_id),id text not null,
 contract_no text not null,fiscal_year integer not null,funding_source text not null,
 title text not null,work_code text,budget_account text,signed_date date,
 start_date date not null,end_date date not null,base_days integer not null check(base_days>0),
 contractor_raw text,contractor_id text,contractor_needs_review boolean not null default true,
 contract_value numeric(18,2),actual_cost numeric(18,2),quantity numeric(18,4),unit text,
 final_payment_date date,delivery_date date,acceptance_date date,work_type_id text,project_id text,payload jsonb not null,
 primary key(workspace_id,id),foreign key(workspace_id,contractor_id) references public.pn2_contractors(workspace_id,id) deferrable initially deferred,
 foreign key(workspace_id,work_type_id) references public.pn2_work_types(workspace_id,id) deferrable initially deferred,
 check(end_date>=start_date),check(contract_value>=0),check(actual_cost>=0),check(quantity>=0)
);
create unique index if not exists pn2_registry_contract_unique on public.pn2_contract_registry(workspace_id,fiscal_year,funding_source,regexp_replace(regexp_replace(contract_no,'^ป\s*\.?\s*น\s*\.?\s*',''),'\s','','g'));
create table if not exists public.pn2_registry_work_links(workspace_id uuid not null,work_code text not null,title text not null,work_type_id text,primary key(workspace_id,work_code,title));


-- v6: หลัก/รองของทะเบียนกลาง และความเชื่อมโยงกับรายสัปดาห์
create table if not exists public.pn2_budget_accounts(workspace_id uuid not null references public.pn2_workspaces(workspace_id),id text not null,name text not null,archived boolean not null default false,primary key(workspace_id,id),unique(workspace_id,name));
create table if not exists public.pn2_work_codes(workspace_id uuid not null references public.pn2_workspaces(workspace_id),id text not null,name text not null,archived boolean not null default false,primary key(workspace_id,id),unique(workspace_id,name));
create table if not exists public.pn2_work_name_codes(workspace_id uuid not null,work_name_id text not null,work_code_id text not null,primary key(workspace_id,work_name_id,work_code_id),foreign key(workspace_id,work_name_id) references public.pn2_work_names(workspace_id,id) deferrable initially deferred,foreign key(workspace_id,work_code_id) references public.pn2_work_codes(workspace_id,id) deferrable initially deferred);
alter table public.pn2_contract_registry add column if not exists budget_account_id text;
alter table public.pn2_contract_registry add column if not exists work_code_id text;
alter table public.pn2_contract_registry add column if not exists work_name_id text;
alter table public.pn2_contract_registry add column if not exists supervisor_id text;
alter table public.pn2_contract_registry add column if not exists archived boolean not null default false;
alter table public.pn2_contracts add column if not exists registry_id text;
do $$declare spec record;begin
 for spec in select * from (values
 ('pn2_registry_year_fk','pn2_contract_registry','fiscal_year','pn2_fiscal_years','year'),
 ('pn2_registry_funding_fk','pn2_contract_registry','funding_source','pn2_funding_sources','id'),
 ('pn2_registry_budget_fk','pn2_contract_registry','budget_account_id','pn2_budget_accounts','id'),
 ('pn2_registry_code_fk','pn2_contract_registry','work_code_id','pn2_work_codes','id'),
 ('pn2_registry_job_fk','pn2_contract_registry','work_name_id','pn2_work_names','id'),
 ('pn2_registry_supervisor_fk','pn2_contract_registry','supervisor_id','pn2_supervisors','id'),
 ('pn2_registry_project_fk','pn2_contract_registry','project_id','pn2_contracts','id'),
 ('pn2_contract_registry_fk','pn2_contracts','registry_id','pn2_contract_registry','id'),
 ('pn2_work_name_type_fk','pn2_work_names','type_id','pn2_work_types','id'),
 ('pn2_contract_year_fk','pn2_contracts','fiscal_year','pn2_fiscal_years','year'),
 ('pn2_contract_funding_fk','pn2_contracts','funding_source','pn2_funding_sources','id'),
 ('pn2_report_year_fk','pn2_reports','fiscal_year','pn2_fiscal_years','year'),
 ('pn2_report_funding_fk','pn2_reports','funding_source','pn2_funding_sources','id')
 ) as x(c,t,col,ref,refcol) loop
 if not exists(select 1 from pg_constraint where conname=spec.c and conrelid=('public.'||spec.t)::regclass) then
 execute format('alter table public.%I add constraint %I foreign key(workspace_id,%I) references public.%I(workspace_id,%I) deferrable initially deferred',spec.t,spec.c,spec.col,spec.ref,spec.refcol);end if;
 end loop;
end $$;
create index if not exists pn2_registry_filter_idx on public.pn2_contract_registry(workspace_id,funding_source,fiscal_year,archived,budget_account_id);
create index if not exists pn2_registry_project_idx on public.pn2_contract_registry(workspace_id,project_id);
create index if not exists pn2_entries_contract_idx on public.pn2_entries(workspace_id,contract_id,report_id);
create index if not exists pn2_reports_scope_end_idx on public.pn2_reports(workspace_id,funding_source,fiscal_year,end_date desc);
create index if not exists pn2_contracts_scope_idx on public.pn2_contracts(workspace_id,funding_source,fiscal_year);
create index if not exists pn2_audit_workspace_rev_idx on public.pn2_audit(workspace_id,revision desc);

-- v7: six-character master codes; legacy primary/foreign keys stay valid.
do $$declare t text;begin foreach t in array array['pn2_contractors','pn2_supervisors','pn2_work_types','pn2_work_names','pn2_work_codes','pn2_budget_accounts','pn2_fiscal_years'] loop
 execute format('alter table public.%I add column if not exists code text',t);
 execute format('create unique index if not exists %I on public.%I(workspace_id,code) where code is not null',t||'_code_unique',t);
end loop;end $$;

-- All public table writes go through the validating transactional RPC.
do $$declare t text;begin foreach t in array array['pn2_workspaces','pn2_fiscal_years','pn2_categories','pn2_contracts','pn2_extensions','pn2_reports','pn2_entries','pn2_audit','pn2_contractors','pn2_supervisors','pn2_work_types','pn2_work_names','pn2_funding_sources','pn2_contract_registry','pn2_registry_work_links','pn2_budget_accounts','pn2_work_codes','pn2_work_name_codes'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('drop policy if exists shared_read on public.%I',t);
 execute format('create policy shared_read on public.%I for select to anon, authenticated using (true)',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to anon, authenticated',t);
end loop;end $$;
create or replace function public.pn2_load_workspace() returns jsonb language sql security invoker set search_path='' as $$select document || jsonb_build_object('revision',revision) from public.pn2_workspaces where workspace_id='00000000-0000-0000-0000-000000000001'::uuid$$;
create or replace function public.pn2_save_workspace(payload jsonb,expected_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;new_locked boolean;existing jsonb;ext jsonb;extsum integer;expected_end date;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_array_elements(old_doc->'reports') where (value->>'locked')::boolean loop
   select value into existing from jsonb_array_elements(payload->'reports') where value->>'id'=v->>'id';
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(payload->'reports') loop
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'=r->>'id' and x->>'imported'='true') then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  for e in select * from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(payload->'projects') where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null and not exists(select 1 from jsonb_array_elements(coalesce(old_doc->'reports','[]')) x where x->>'id'=r->>'id' and x->>'locked'='true') then raise exception 'กรุณาระบุวันที่เบิกจ่าย';end if;
    select x->'entries'->e.key into prev from jsonb_array_elements(payload->'reports') x where (x->>'end')::date<(r->>'start')::date and x->'entries' ? e.key order by (x->>'end')::date desc limit 1;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and not exists(select 1 from jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x where x->>'id'=r->>'id' and x->>'locked'='true') then
     select value into p from jsonb_array_elements(payload->'projects') where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();
 delete from public.pn2_work_name_codes where workspace_id=uid;delete from public.pn2_contract_registry where workspace_id=uid;delete from public.pn2_registry_work_links where workspace_id=uid;
 -- Materialized relational records are refreshed in the SAME transaction.
 delete from public.pn2_entries where workspace_id=uid;delete from public.pn2_reports where workspace_id=uid;delete from public.pn2_extensions where workspace_id=uid;delete from public.pn2_contracts where workspace_id=uid;delete from public.pn2_categories where workspace_id=uid;delete from public.pn2_fiscal_years where workspace_id=uid;if old_doc->'contractors' is distinct from payload->'contractors' then delete from public.pn2_contractors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'contractors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'supervisors' is distinct from payload->'supervisors' then delete from public.pn2_supervisors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'supervisors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_work_names where workspace_id=uid;if old_doc->'workTypes' is distinct from payload->'workTypes' then delete from public.pn2_work_types existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workTypes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_funding_sources where workspace_id=uid;if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then delete from public.pn2_budget_accounts existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'workCodes' is distinct from payload->'workCodes' then delete from public.pn2_work_codes existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workCodes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}'));end loop;
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_supervisors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_supervisors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code',''));end loop;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}');end loop;
 end loop;
 for p in select value from jsonb_array_elements(payload->'projects')loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'));
  update public.pn2_contracts set registry_id=nullif(p->>'registryId',''),contractor_id=nullif(p->>'contractorId',''),supervisor_id=nullif(p->>'supervisorId',''),work_name_id=nullif(p->>'workNameId',''),work_type_id=nullif(p->>'workTypeId',''),funding_source=coalesce(p->>'funding','DOH') where workspace_id=uid and id=p->>'id';
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v);end loop;
 end loop;
 for r in select value from jsonb_array_elements(payload->'reports')loop
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots',coalesce(r->>'funding','DOH'));
  update public.pn2_reports set funding_source=coalesce(r->>'funding','DOH') where workspace_id=uid and id=r->>'id';
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,r->'snapshots'->entry_row.key,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row;
 end loop;

 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false));
  if nullif(v->>'workCode','') is not null then insert into public.pn2_registry_work_links values(uid,v->>'workCode',v->>'title',nullif(v->>'workTypeId','')) on conflict(workspace_id,work_code,title) do update set work_type_id=coalesce(excluded.work_type_id,public.pn2_registry_work_links.work_type_id);end if;
 end loop;

 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $$;
revoke all on function public.pn2_load_workspace() from public;revoke all on function public.pn2_save_workspace(jsonb,bigint) from public;
grant execute on function public.pn2_load_workspace() to anon, authenticated;grant execute on function public.pn2_save_workspace(jsonb,bigint) to anon, authenticated;
create or replace view public.pn2_live_status with(security_invoker=true) as
select c.workspace_id,c.id,c.contract_no,c.fiscal_year,c.title,c.end_date,
case when (now() at time zone 'Asia/Bangkok')::date>c.end_date then 'หมดอายุสัญญา' else 'อยู่ในอายุสัญญา' end contract_status,
c.base_days+coalesce((select sum(x.days) from public.pn2_extensions x where x.workspace_id=c.workspace_id and x.contract_id=c.id and x.approved),0) effective_days
from public.pn2_contracts c;
grant select on public.pn2_live_status to anon, authenticated;
create or replace view public.pn2_report_summary with(security_invoker=true) as
select workspace_id,report_id,count(*) total_contracts,count(*)filter(where actual_percent=100) completed,count(*)filter(where actual_percent<100) ongoing,count(*)filter(where payment_status='เบิกจ่ายแล้ว') paid,count(*)filter(where actual_percent=100 and payment_status='รอเบิกจ่าย') awaiting_payment,count(*)filter(where actual_percent=100 and payment_status='รอส่งมอบงาน') awaiting_delivery,round(avg(plan_percent),2) mean_plan_percent,round(avg(actual_percent),2) mean_actual_percent from public.pn2_entries group by workspace_id,report_id;
grant select on public.pn2_report_summary to anon, authenticated;
-- v4 controlled historical editing, no reason or extra confirmation required.
create table if not exists public.pn2_report_amendments(
 id bigint generated always as identity primary key,
 workspace_id uuid not null references public.pn2_workspaces(workspace_id),
 report_id text not null,changed_at timestamptz not null default now(),
 before_report jsonb not null,after_report jsonb not null,affected_reports jsonb not null
);
alter table public.pn2_report_amendments enable row level security;
drop policy if exists shared_read on public.pn2_report_amendments;
create policy shared_read on public.pn2_report_amendments for select to anon,authenticated using(true);
revoke all on public.pn2_report_amendments from anon,authenticated;
grant select on public.pn2_report_amendments to anon,authenticated;
create index if not exists pn2_amendment_report_idx on public.pn2_report_amendments(workspace_id,report_id,changed_at desc);
create or replace function public.pn2_amend_report(report_id text,entries_patch jsonb,expected_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;r jsonb;before_r jsonb;change record;e jsonb;old_e jsonb;prior numeric;changed_actual boolean;changed_weekly boolean;later jsonb;later_e jsonb;new_weekly numeric;affected jsonb:='[]';result jsonb;ts text:=now()::text;previous_flag text;has_changes boolean:=false;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into doc,rev from public.pn2_workspaces where workspace_id=uid for update;
 if doc is null then raise exception 'ไม่พบพื้นที่ข้อมูล';end if;
 if expected_revision<>rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 select value into r from jsonb_array_elements(doc->'reports') x where x->>'id'=report_id;
 if r is null then raise exception 'ไม่พบรายงาน';end if;before_r:=r;
 if jsonb_typeof(entries_patch)<>'object' or entries_patch='{}' then raise exception 'ไม่มีข้อมูลเปลี่ยนแปลง';end if;
 for change in select * from jsonb_each(entries_patch) loop
  if not (r->'entries' ? change.key) then raise exception 'ไม่พบสัญญาในรายงาน';end if;
  if jsonb_typeof(change.value)<>'object' or exists(select 1 from jsonb_object_keys(change.value) k where k not in ('plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate')) then raise exception 'ช่องแก้ไขไม่ถูกต้อง';end if;
  old_e:=r->'entries'->change.key;e:=old_e||change.value;
  changed_actual:=(e->>'actual')::numeric<>(old_e->>'actual')::numeric;
  changed_weekly:=(e->>'weekly')::numeric<>(old_e->>'weekly')::numeric;
  if changed_actual or changed_weekly then
   if nullif(r->>'start','') is null or nullif(r->>'end','') is null then raise exception 'รายงานไม่มีช่วงวันที่ จึงยังแก้เปอร์เซ็นต์ย้อนหลังไม่ได้';end if;
   select coalesce((x->'entries'->change.key->>'actual')::numeric,0) into prior from jsonb_array_elements(doc->'reports') x where x->>'id'<>report_id and (x->>'end')::date<(r->>'start')::date and x->'entries' ? change.key order by (x->>'end')::date desc limit 1;
   prior:=coalesce(prior,0);
   if changed_actual then e:=jsonb_set(e,'{weekly}',to_jsonb(round((e->>'actual')::numeric-prior,2)));else e:=jsonb_set(e,'{actual}',to_jsonb(round(prior+(e->>'weekly')::numeric,2)));end if;
  end if;
  if nullif(e->>'deliveryDate','')::date>nullif(e->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
  if e->>'payment'='เบิกจ่ายแล้ว' and nullif(e->>'acceptanceDate','')::date>nullif(e->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
  if e->>'payment'='เบิกจ่ายแล้ว' and nullif(e->>'paymentDate','') is not null then
   e:=jsonb_set(e,'{note}',to_jsonb(format('เบิกจ่ายแล้ว วันที่ %s %s %s',extract(day from (e->>'paymentDate')::date)::integer,(array['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'])[extract(month from (e->>'paymentDate')::date)::integer],extract(year from (e->>'paymentDate')::date)::integer+543)));
  elsif old_e->>'payment'='เบิกจ่ายแล้ว' and e->>'payment'<>'เบิกจ่ายแล้ว' and e->>'note' like 'เบิกจ่ายแล้ว วันที่ %' then e:=jsonb_set(e,'{note}','""');end if;
  if e<>old_e then has_changes:=true;end if;
  r:=jsonb_set(r,array['entries',change.key],e);
  if (e->>'actual')::numeric<>(old_e->>'actual')::numeric then
   prior:=(e->>'actual')::numeric;
   for later in select value from jsonb_array_elements(doc->'reports') x where (x->>'end')::date>(r->>'end')::date and x->'entries' ? change.key order by (x->>'end')::date loop
    later_e:=later->'entries'->change.key;new_weekly:=round((later_e->>'actual')::numeric-prior,2);
    if new_weekly<0 or new_weekly>100 then raise exception 'ผลงานสะสมใหม่มากกว่าสัปดาห์ถัดไป กรุณาตรวจผลงานสะสมให้สอดคล้องกัน';end if;
    if new_weekly<>(later_e->>'weekly')::numeric then
     later:=jsonb_set(later,array['entries',change.key,'weekly'],to_jsonb(new_weekly));
     later:=later||jsonb_build_object('modifiedAt',ts,'amendedVersion',coalesce((later->>'amendedVersion')::integer,0)+1);
     affected:=affected||jsonb_build_array(later->>'id');
     doc:=jsonb_set(doc,'{reports}',(select jsonb_agg(case when x->>'id'=later->>'id' then later else x end order by ord) from jsonb_array_elements(doc->'reports') with ordinality as v(x,ord)));
    end if;prior:=(later_e->>'actual')::numeric;
   end loop;
  end if;
 end loop;
 if not has_changes then raise exception 'ยังไม่มีข้อมูลเปลี่ยนแปลง';end if;
 r:=r||jsonb_build_object('modifiedAt',ts,'amendedVersion',coalesce((r->>'amendedVersion')::integer,0)+1);
 doc:=jsonb_set(doc,'{reports}',(select jsonb_agg(case when x->>'id'=report_id then r else x end order by ord) from jsonb_array_elements(doc->'reports') with ordinality as v(x,ord)));
 doc:=jsonb_set(doc,'{amendments}',(select jsonb_agg(x order by ord) from (select x,ord from jsonb_array_elements(jsonb_build_array(jsonb_build_object('reportId',report_id,'at',ts,'beforeEntries',before_r->'entries','afterEntries',r->'entries','affectedReports',affected))||coalesce(doc->'amendments','[]')) with ordinality as v(x,ord) limit 100) kept));
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(jsonb_build_object('id',md5(random()::text||ts),'at',ts,'action','แก้ไขรายงานย้อนหลัง '||(r->>'title')))||coalesce(doc->'audit','[]'));
 previous_flag:=current_setting('pn2.amending',true);perform set_config('pn2.amending','yes',true);
 -- v6: update only the lifecycle dates actually amended, never old snapshots or other dates.
 if doc ? 'contractRegistry' then
  for change in select * from jsonb_each(entries_patch) loop
   e:=r->'entries'->change.key;
   doc:=jsonb_set(doc,'{contractRegistry}',coalesce((select jsonb_agg(case when x->>'projectId'=change.key then x
    || case when change.value ? 'deliveryDate' then jsonb_build_object('deliveryDate',coalesce(e->>'deliveryDate','')) else '{}'::jsonb end
    || case when change.value ? 'acceptanceDate' then jsonb_build_object('acceptanceDate',coalesce(e->>'acceptanceDate','')) else '{}'::jsonb end
    || case when change.value ? 'paymentDate' then jsonb_build_object('finalPaymentDate',coalesce(e->>'paymentDate','')) else '{}'::jsonb end
    else x end) from jsonb_array_elements(doc->'contractRegistry') x),'[]'));
  end loop;
 end if;
 result:=public.pn2_save_workspace(doc,expected_revision);
 perform set_config('pn2.amending',coalesce(previous_flag,''),true);
 insert into public.pn2_report_amendments(workspace_id,report_id,before_report,after_report,affected_reports) values(uid,report_id,before_r,r,affected);
 select document into doc from public.pn2_workspaces where workspace_id=uid;
 return result||jsonb_build_object('document',doc);
end $$;
revoke all on function public.pn2_amend_report(text,jsonb,bigint) from public;
grant execute on function public.pn2_amend_report(text,jsonb,bigint) to anon,authenticated;

notify pgrst, 'reload schema';


commit;

-- หมวดตรวจสอบหลังติดตั้ง/อัปเกรด: ไม่เปลี่ยนข้อมูล
select 'สัญญา' item,count(*) total from public.pn2_contracts
union all select 'รายงาน',count(*) from public.pn2_reports
union all select 'ผลงานรายสัปดาห์',count(*) from public.pn2_entries
union all select 'ผู้รับจ้าง',count(*) from public.pn2_contractors
union all select 'ผู้ควบคุมงาน',count(*) from public.pn2_supervisors
union all select 'ชื่องาน',count(*) from public.pn2_work_names;

BEGIN;
-- Audited imports. Existing ordinary saves retain their historical-report guard.
CREATE TABLE IF NOT EXISTS public.pn2_import_archives(
 id uuid PRIMARY KEY,workspace_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 file_name text NOT NULL,format text NOT NULL,before_document jsonb NOT NULL,after_document jsonb NOT NULL,changes jsonb NOT NULL
);
ALTER TABLE public.pn2_import_archives ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pn2_import_archives FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pn2_import_diff(old_value jsonb,new_value jsonb,field_path text DEFAULT '') RETURNS jsonb
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE result jsonb:='[]';k text;left_obj jsonb;right_obj jsonb;
BEGIN
 IF old_value IS NOT DISTINCT FROM new_value THEN RETURN result;END IF;
 IF (old_value IS NULL OR jsonb_typeof(old_value)='array') AND (new_value IS NULL OR jsonb_typeof(new_value)='array') AND
 NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(old_value,'[]')||coalesce(new_value,'[]')) x WHERE jsonb_typeof(x)<>'object' OR NOT x ? 'id') THEN
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO left_obj FROM jsonb_array_elements(coalesce(old_value,'[]')) x;
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO right_obj FROM jsonb_array_elements(coalesce(new_value,'[]')) x;
  RETURN public.pn2_import_diff(left_obj,right_obj,field_path);
 END IF;
 IF (old_value IS NULL OR jsonb_typeof(old_value)='object') AND (new_value IS NULL OR jsonb_typeof(new_value)='object') THEN
  old_value:=coalesce(old_value,'{}');new_value:=coalesce(new_value,'{}');
  FOR k IN SELECT key FROM (SELECT jsonb_object_keys(old_value) AS key UNION SELECT jsonb_object_keys(new_value)) keys ORDER BY key LOOP
   IF k=ANY(ARRAY['revision','audit','importHistory','sourceArchive','masterSequences','yearCodes','updatedAt','sourceImported','sourceFile','sourceSheet','sourceRow','createdAt']) THEN CONTINUE;END IF;
   result:=result||public.pn2_import_diff(old_value->k,new_value->k,CASE WHEN field_path='' THEN k ELSE field_path||' / '||k END);
  END LOOP;
  RETURN result;
 END IF;
 RETURN jsonb_build_array(jsonb_build_object('path',field_path,'before',old_value,'after',new_value,'kind',CASE WHEN old_value IS NULL THEN 'added' WHEN new_value IS NULL THEN 'removed' ELSE 'updated' END));
END $$;
REVOKE ALL ON FUNCTION public.pn2_import_diff(jsonb,jsonb,text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pn2_import_workspace(payload jsonb,expected_revision bigint,source jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';old_doc jsonb;old_rev bigint;diff jsonb;run jsonb;labels jsonb;run_id uuid:=gen_random_uuid();result jsonb;prior_mode text;file_name text;format_name text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 SELECT document,revision INTO old_doc,old_rev FROM public.pn2_workspaces WHERE workspace_id=uid FOR UPDATE;
 old_rev:=coalesce(old_rev,0);old_doc:=coalesce(old_doc,'{}');
 IF expected_revision<>old_rev THEN RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนนำเข้า';END IF;
 IF jsonb_typeof(payload)<>'object' OR payload->>'version'<>'1' OR octet_length(payload::text)>30000000 THEN RAISE EXCEPTION 'รูปแบบหรือขนาดข้อมูลนำเข้าไม่ถูกต้อง';END IF;
 file_name:=left(coalesce(nullif(source->>'fileName',''),'ไฟล์นำเข้า'),250);format_name:=source->>'format';
 IF format_name NOT IN ('JSON','CSV','XLSX') OR format_name IS NULL THEN RAISE EXCEPTION 'รูปแบบไฟล์นำเข้าไม่ถูกต้อง';END IF;
 payload:=payload-'sourceArchive';diff:=public.pn2_import_diff(old_doc,payload);
 IF jsonb_array_length(diff)=0 THEN RETURN jsonb_build_object('revision',old_rev,'document',old_doc);END IF;
 SELECT coalesce(jsonb_object_agg(x->>'id',coalesce(x->>'contract',x->>'title',x->>'name',x->>'id')),'{}') INTO labels FROM (SELECT x FROM jsonb_each(old_doc) e CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e.value)='array' THEN e.value ELSE '[]' END) x WHERE x ? 'id' UNION ALL SELECT x FROM jsonb_each(payload) e CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e.value)='array' THEN e.value ELSE '[]' END) x WHERE x ? 'id') names;
 run:=jsonb_build_object('labels',labels,'id',run_id,'at',now(),'fileName',file_name,'format',format_name,'changes',diff);
 payload:=payload||jsonb_build_object('importHistory',jsonb_build_array(run)||coalesce(old_doc->'importHistory','[]'::jsonb));
 INSERT INTO public.pn2_import_archives(id,workspace_id,file_name,format,before_document,after_document,changes) VALUES(run_id,uid,file_name,format_name,old_doc,payload,diff);
 prior_mode:=current_setting('pn2.importing',true);PERFORM set_config('pn2.importing','yes',true);
 result:=public.pn2_save_workspace(payload,expected_revision);
 PERFORM set_config('pn2.importing',coalesce(prior_mode,''),true);
 RETURN result||jsonb_build_object('document',payload||result);
END $$;
REVOKE ALL ON FUNCTION public.pn2_import_workspace(jsonb,bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_import_workspace(jsonb,bigint,jsonb) TO anon,authenticated;

COMMIT;

-- Preserve current scoped writes and native personnel/route data; repair legacy view writes.
begin;
DO $repair$
DECLARE f record; body text;
BEGIN
 FOR f IN SELECT p.oid,pg_get_functiondef(p.oid) definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname='pn2_delete_removed_projection'
 LOOP
  body:=regexp_replace(f.definition,'DELETE FROM public\.pn2_registry_work_links[^;]*;','PERFORM 1;','gi');
  EXECUTE body;
 END LOOP;
END $repair$;
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;existing jsonb;ext jsonb;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select CASE WHEN nullif(current_setting('pn2.delta_report_ids',true),'') IS NULL THEN public.pn2_hydrate_document(document,false) ELSE public.pn2_hydrate_changed(document,current_setting('pn2.delta_report_ids')::jsonb) END,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 history_list:=payload->'reports';report_list:=history_list;project_list:=payload->'projects';
 delta_ids:=nullif(current_setting('pn2.delta_report_ids',true),'')::jsonb;
 if delta_ids is not null then select coalesce(jsonb_agg(x),'[]') into report_list from jsonb_array_elements(history_list) x where delta_ids @> jsonb_build_array(x->>'id');end if;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x where delta_ids is null or delta_ids @> jsonb_build_array(x->>'id');
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(history_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select key,value from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=coalesce(previous_entries->e.key,payload->'settings'->'reportBaselines'->(r->>'id')->e.key);
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();

 set constraints all deferred;
 perform public.pn2_delete_removed_projection(payload,old_doc);
 if old_doc->'years' is distinct from payload->'years' or old_doc->'yearCodes' is distinct from payload->'yearCodes' then
 insert into public.pn2_fiscal_years(workspace_id,year,code) select uid,(x.value#>>'{}')::integer,payload->'yearCodes'->>(x.value#>>'{}') from jsonb_array_elements(payload->'years') x(value) on conflict(workspace_id,year) do update set code=excluded.code where pn2_fiscal_years is distinct from excluded;
 end if;
 if old_doc->'categories' is distinct from payload->'categories' then
 insert into public.pn2_categories(workspace_id,id,name) select uid,x.value->>'id',x.value->>'name' from jsonb_array_elements(payload->'categories') x(value) on conflict(workspace_id,id) do update set name=excluded.name where pn2_categories is distinct from excluded;
 end if;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_contractors is distinct from excluded;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_personnel(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_personnel existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_personnel is distinct from excluded;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_types is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 if exists(select 1 from jsonb_array_elements(coalesce(payload->'workNames','[]')) x(value) where nullif(x.value->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types t where t.workspace_id=uid and t.id=x.value->>'typeId')) then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
 insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) select uid,x.value->>'id',x.value->>'name',nullif(x.value->>'typeId',''),coalesce((x.value->>'archived')::boolean,false),nullif(x.value->>'code','') from jsonb_array_elements(coalesce(payload->'workNames','[]')) x(value) on conflict(workspace_id,id) do update set name=excluded.name,type_id=excluded.type_id,archived=excluded.archived,code=excluded.code where pn2_work_names is distinct from excluded;
 end if;
 insert into public.pn2_funding_sources(workspace_id,id,name) select uid,x.value->>'id',x.value->>'name' from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]')) x(value) on conflict(workspace_id,id) do update set name=excluded.name where pn2_funding_sources is distinct from excluded;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_budget_accounts is distinct from excluded;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_codes is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 insert into public.pn2_work_name_codes(workspace_id,work_name_id,work_code_id) select uid,x.value->>'id',c.value#>>'{}' from jsonb_array_elements(coalesce(payload->'workNames','[]')) x(value) cross join lateral jsonb_array_elements(coalesce(x.value->'codeIds','[]')) c(value) on conflict do nothing;
 end if;
 if old_doc->'projects' is distinct from payload->'projects' then
 for p in select value from jsonb_array_elements(project_list) WHERE nullif(current_setting('pn2.changed_collections',true),'') IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(current_setting('pn2.changed_collections')::jsonb->'projects'->'upsert','[]')) q WHERE q->>'id'=value->>'id') loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source,registry_id,contractor_id,supervisor_id,work_name_id,work_type_id) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'),nullif(p->>'registryId',''),nullif(p->>'contractorId',''),nullif(p->>'supervisorId',''),nullif(p->>'workNameId',''),nullif(p->>'workTypeId','')) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,category_id=excluded.category_id,title=excluded.title,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor=excluded.contractor,supervisor=excluded.supervisor,archived=excluded.archived,payload=excluded.payload,contractor_id=excluded.contractor_id,supervisor_id=excluded.supervisor_id,work_name_id=excluded.work_name_id,work_type_id=excluded.work_type_id,funding_source=excluded.funding_source,registry_id=excluded.registry_id where pn2_contracts is distinct from excluded;
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  insert into public.pn2_extensions(workspace_id,id,contract_id,days,approval_reference,approved,payload) select uid,x.value->>'id',p->>'id',(x.value->>'days')::integer,x.value->>'reference',(x.value->>'approved')::boolean,x.value from jsonb_array_elements(coalesce(p->'extensions','[]')) x(value) on conflict(workspace_id,id) do update set contract_id=excluded.contract_id,days=excluded.days,approval_reference=excluded.approval_reference,approved=excluded.approved,payload=excluded.payload where pn2_extensions is distinct from excluded;
 end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list)loop
  if r=old_reports->(r->>'id') then continue;end if;
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots'-'settingsSnapshot',coalesce(r->>'funding','DOH')) on conflict(workspace_id,id) do update set fiscal_year=excluded.fiscal_year,start_date=excluded.start_date,end_date=excluded.end_date,reference_date=excluded.reference_date,locked=excluded.locked,imported=excluded.imported,title=excluded.title,payload=excluded.payload,funding_source=excluded.funding_source where pn2_reports is distinct from excluded;
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
 end loop;

 if old_doc->'contractRegistry' is distinct from payload->'contractRegistry' then
 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) WHERE nullif(current_setting('pn2.changed_collections',true),'') IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(current_setting('pn2.changed_collections')::jsonb->'contractRegistry'->'upsert','[]')) q WHERE q->>'id'=value->>'id') loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false)) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,funding_source=excluded.funding_source,title=excluded.title,work_code=excluded.work_code,budget_account=excluded.budget_account,signed_date=excluded.signed_date,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor_raw=excluded.contractor_raw,contractor_id=excluded.contractor_id,contractor_needs_review=excluded.contractor_needs_review,contract_value=excluded.contract_value,actual_cost=excluded.actual_cost,quantity=excluded.quantity,unit=excluded.unit,final_payment_date=excluded.final_payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date,work_type_id=excluded.work_type_id,project_id=excluded.project_id,payload=excluded.payload,budget_account_id=excluded.budget_account_id,work_code_id=excluded.work_code_id,work_name_id=excluded.work_name_id,supervisor_id=excluded.supervisor_id,archived=excluded.archived where pn2_contract_registry is distinct from excluded;
 end loop;

 end if;
 if old_doc->'contractors' is distinct from payload->'contractors' then
 update public.pn2_contractors c set address=coalesce(x->>'address',''),phone=coalesce(x->>'phone','') from jsonb_array_elements(payload->'contractors') x where c.workspace_id=uid and c.id=x->>'id' and row(c.address,c.phone) is distinct from row(coalesce(x->>'address',''),coalesce(x->>'phone',''));
 end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then UPDATE public.pn2_personnel n SET position_name=coalesce(x->>'position',''),person_roles=coalesce(x->'personRoles','[]') FROM jsonb_array_elements(payload->'supervisors') x WHERE n.workspace_id=uid AND n.id=x->>'id' AND row(n.position_name,n.person_roles) IS DISTINCT FROM row(coalesce(x->>'position',''),coalesce(x->'personRoles','[]'));end if;
 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;
CREATE OR REPLACE FUNCTION public.pn2_amend_report(report_id text, entries_patch jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;r jsonb;before_r jsonb;change record;e jsonb;old_e jsonb;prior numeric;changed_actual boolean;changed_weekly boolean;later jsonb;later_e jsonb;new_weekly numeric;affected jsonb:='[]';result jsonb;ts text:=now()::text;previous_flag text;has_changes boolean:=false;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into doc,rev from public.pn2_workspaces where workspace_id=uid for update;
 doc:=public.pn2_hydrate_changed(doc,coalesce((select jsonb_agg(x->>'id') from jsonb_array_elements(doc->'reports') x where x->>'id'=report_id or (exists(select 1 from jsonb_each(entries_patch) e where e.value ?| array['actual','weekly']) and exists(select 1 from jsonb_array_elements(doc->'reports') target where target->>'id'=report_id and coalesce(x->>'funding','DOH')=coalesce(target->>'funding','DOH') and x->>'year'=target->>'year' and x->>'end'>target->>'end'))),'[]'));
 if doc is null then raise exception 'ไม่พบพื้นที่ข้อมูล';end if;
 if expected_revision<>rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 select value into r from jsonb_array_elements(doc->'reports') x where x->>'id'=report_id;
 if r is null then raise exception 'ไม่พบรายงาน';end if;before_r:=r;
 if jsonb_typeof(entries_patch)<>'object' or entries_patch='{}' then raise exception 'ไม่มีข้อมูลเปลี่ยนแปลง';end if;
 for change in select key, value from jsonb_each(entries_patch) loop
  if not (r->'entries' ? change.key) then raise exception 'ไม่พบสัญญาในรายงาน';end if;
  if jsonb_typeof(change.value)<>'object' or exists(select 1 from jsonb_object_keys(change.value) k where k not in ('plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate')) then raise exception 'ช่องแก้ไขไม่ถูกต้อง';end if;
  old_e:=r->'entries'->change.key;e:=old_e||change.value;
  changed_actual:=(e->>'actual')::numeric<>(old_e->>'actual')::numeric;
  changed_weekly:=(e->>'weekly')::numeric<>(old_e->>'weekly')::numeric;
  if changed_actual or changed_weekly then
   if nullif(r->>'start','') is null or nullif(r->>'end','') is null then raise exception 'รายงานไม่มีช่วงวันที่ จึงยังแก้เปอร์เซ็นต์ย้อนหลังไม่ได้';end if;
   select coalesce((x->'entries'->change.key->>'actual')::numeric,0) into prior from jsonb_array_elements(doc->'reports') x where x->>'id'<>report_id and (x->>'end')::date<(r->>'start')::date and x->'entries' ? change.key order by (x->>'end')::date desc limit 1;
   prior:=coalesce(prior,(doc->'settings'->'reportBaselines'->report_id->change.key->>'actual')::numeric,0);
   if changed_actual then e:=jsonb_set(e,'{weekly}',to_jsonb(round((e->>'actual')::numeric-prior,2)));else e:=jsonb_set(e,'{actual}',to_jsonb(round(prior+(e->>'weekly')::numeric,2)));end if;
  end if;
  if nullif(e->>'deliveryDate','')::date>nullif(e->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
  if e->>'payment'='เบิกจ่ายแล้ว' and nullif(e->>'acceptanceDate','')::date>nullif(e->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
  if e->>'payment'='เบิกจ่ายแล้ว' and nullif(e->>'paymentDate','') is not null then
   e:=jsonb_set(e,'{note}',to_jsonb(format('เบิกจ่ายแล้ว วันที่ %s %s %s',extract(day from (e->>'paymentDate')::date)::integer,(array['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'])[extract(month from (e->>'paymentDate')::date)::integer],extract(year from (e->>'paymentDate')::date)::integer+543)));
  elsif old_e->>'payment'='เบิกจ่ายแล้ว' and e->>'payment'<>'เบิกจ่ายแล้ว' and e->>'note' like 'เบิกจ่ายแล้ว วันที่ %' then e:=jsonb_set(e,'{note}','""');end if;
  if e<>old_e then has_changes:=true;end if;
  r:=jsonb_set(r,array['entries',change.key],e);
  if (e->>'actual')::numeric<>(old_e->>'actual')::numeric then
   prior:=(e->>'actual')::numeric;
   for later in select value from jsonb_array_elements(doc->'reports') x where (x->>'end')::date>(r->>'end')::date and x->'entries' ? change.key order by (x->>'end')::date loop
    later_e:=later->'entries'->change.key;new_weekly:=round((later_e->>'actual')::numeric-prior,2);
    if new_weekly<0 or new_weekly>100 then raise exception 'ผลงานสะสมใหม่มากกว่าสัปดาห์ถัดไป กรุณาตรวจผลงานสะสมให้สอดคล้องกัน';end if;
    if new_weekly<>(later_e->>'weekly')::numeric then
     later:=jsonb_set(later,array['entries',change.key,'weekly'],to_jsonb(new_weekly));
     later:=later||jsonb_build_object('modifiedAt',ts,'amendedVersion',coalesce((later->>'amendedVersion')::integer,0)+1);
     affected:=affected||jsonb_build_array(later->>'id');
     doc:=jsonb_set(doc,'{reports}',(select jsonb_agg(case when x->>'id'=later->>'id' then later else x end order by ord) from jsonb_array_elements(doc->'reports') with ordinality as v(x,ord)));
    end if;prior:=(later_e->>'actual')::numeric;
   end loop;
  end if;
 end loop;
 if not has_changes then raise exception 'ยังไม่มีข้อมูลเปลี่ยนแปลง';end if;
 r:=r||jsonb_build_object('modifiedAt',ts,'amendedVersion',coalesce((r->>'amendedVersion')::integer,0)+1);
 doc:=jsonb_set(doc,'{reports}',(select jsonb_agg(case when x->>'id'=report_id then r else x end order by ord) from jsonb_array_elements(doc->'reports') with ordinality as v(x,ord)));
 doc:=jsonb_set(doc,'{amendments}',(select jsonb_agg(x order by ord) from (select x,ord from jsonb_array_elements(jsonb_build_array(jsonb_build_object('reportId',report_id,'at',ts,'beforeEntries',before_r->'entries','afterEntries',r->'entries','affectedReports',affected))||coalesce(doc->'amendments','[]')) with ordinality as v(x,ord) limit 100) kept));
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(jsonb_build_object('id',md5(random()::text||ts),'at',ts,'action','แก้ไขรายงานย้อนหลัง '||(r->>'title')))||coalesce(doc->'audit','[]'));
 previous_flag:=current_setting('pn2.amending',true);perform set_config('pn2.amending','yes',true);
 if doc ? 'contractRegistry' then
  for change in select key, value from jsonb_each(entries_patch) loop
   e:=r->'entries'->change.key;
   doc:=jsonb_set(doc,'{contractRegistry}',coalesce((select jsonb_agg(case when x->>'projectId'=change.key then x
    || case when change.value ? 'deliveryDate' then jsonb_build_object('deliveryDate',coalesce(e->>'deliveryDate','')) else '{}'::jsonb end
    || case when change.value ? 'acceptanceDate' then jsonb_build_object('acceptanceDate',coalesce(e->>'acceptanceDate','')) else '{}'::jsonb end
    || case when change.value ? 'paymentDate' then jsonb_build_object('finalPaymentDate',coalesce(e->>'paymentDate','')) else '{}'::jsonb end
    else x end) from jsonb_array_elements(doc->'contractRegistry') x),'[]'));
  end loop;
 end if;
 perform set_config('pn2.delta_report_ids',(affected||jsonb_build_array(report_id))::text,true);
 result:=public.pn2_save_workspace(doc,expected_revision);
 perform set_config('pn2.delta_report_ids','',true);
 perform set_config('pn2.amending',coalesce(previous_flag,''),true);
 insert into public.pn2_report_amendments(workspace_id,report_id,before_report,after_report,affected_reports) values(uid,report_id,before_r,r,affected);
 select public.pn2_hydrate_document(document,false) into doc from public.pn2_workspaces where workspace_id=uid;
 return result||jsonb_build_object('document',doc);
end $function$;
CREATE OR REPLACE FUNCTION public.pn2_release_compatibility() RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $check$
 SELECT jsonb_build_object('version','19.0.0','coldSnapshotsSafe',EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='pn2_amend_report' AND position('pn2_hydrate_changed(doc' in p.prosrc)>0),'viewWritesSafe',NOT EXISTS(
 SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'));
$check$;
GRANT EXECUTE ON FUNCTION public.pn2_release_compatibility() TO anon,authenticated;
notify pgrst, 'reload schema';
commit;
-- P.3-01 asset register (same additive SQL as the ordered migration).
-- Additive, idempotent migration; preserve existing data.
begin;
alter table public.pn2_contractors add column if not exists address text not null default '';
alter table public.pn2_contractors add column if not exists phone text not null default '';
alter table public.pn2_work_codes add column if not exists recognition_type text not null default 'asset' check(recognition_type in ('asset','expense'));
alter table public.pn2_work_codes add column if not exists asset_category text not null default '';
alter table public.pn2_work_codes add column if not exists gl_account text not null default '';
alter table public.pn2_work_codes add column if not exists useful_life_years integer not null default 0 check(useful_life_years between 0 and 100);
alter table public.pn2_work_codes add column if not exists depreciation_rate numeric(7,2) not null default 0 check(depreciation_rate between 0 and 100);
alter table public.pn2_work_codes add column if not exists default_feature text not null default '-';
alter table public.pn2_work_codes add column if not exists variants jsonb not null default '[]'::jsonb check(jsonb_typeof(variants)='array');
create table if not exists public.pn2_p301_records(
 workspace_id uuid not null, registry_id text not null, overrides jsonb not null default '{}'::jsonb check(jsonb_typeof(overrides)='object'),
 updated_at timestamptz not null default now(),primary key(workspace_id,registry_id),
 foreign key(workspace_id,registry_id) references public.pn2_contract_registry(workspace_id,id) on delete cascade deferrable initially deferred
);
alter table public.pn2_p301_records enable row level security;
do $policy$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='pn2_p301_records' and policyname='pn2_p301_shared_read') then
  create policy pn2_p301_shared_read on public.pn2_p301_records for select to anon,authenticated using(true);
 end if;
end $policy$;
grant select on public.pn2_p301_records to anon,authenticated;
create index if not exists pn2_work_codes_asset_class_idx on public.pn2_work_codes(workspace_id,recognition_type,asset_category);
-- Generated from p301WorkRule; tests compare native rules with the frontend defaults.
create or replace function public.pn2_p301_work_rule(work_code text) returns jsonb language sql immutable set search_path=public as $rules$
 select coalesce($map${"11100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11400":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"11600":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12400":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"13000":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"14110":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"20510":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"","usefulLifeYears":40,"depreciationRate":2.5,"defaultFeature":"อาคารหลัก","variants":[{"feature":"อาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":40,"rate":2.5},{"feature":"สิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":15,"rate":6.67}]},"20520":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"","usefulLifeYears":40,"depreciationRate":2.5,"defaultFeature":"อาคารหลัก","variants":[{"feature":"อาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":40,"rate":2.5},{"feature":"สิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":15,"rate":6.67}]},"20530":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"ปรับปรุงอาคารหลัก","variants":[{"feature":"ปรับปรุงอาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":10,"rate":10},{"feature":"ปรับปรุงสิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":5,"rate":20},{"feature":"ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)","recognitionType":"expense","usefulLifeYears":0,"rate":0}]},"20540":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"ปรับปรุงอาคารหลัก","variants":[{"feature":"ปรับปรุงอาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":10,"rate":10},{"feature":"ปรับปรุงสิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":5,"rate":20},{"feature":"ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)","recognitionType":"expense","usefulLifeYears":0,"rate":0}]},"21100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21600":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21700":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21800":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21900":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22000":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22600":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"23100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"24100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"31200":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31310":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":8,"depreciationRate":12.5,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":8,"rate":12.5,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33,"label":"ปรับปรุง/ซ่อมแซม"}]},"31320":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":8,"depreciationRate":12.5,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":8,"rate":12.5,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33,"label":"ปรับปรุง/ซ่อมแซม"}]},"31410":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31420":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31500":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31510":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"32100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"32300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]}}$map$::jsonb->work_code,'{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]}'::jsonb);
$rules$;
revoke execute on function public.pn2_p301_work_rule(text) from public,anon,authenticated;
create or replace function public.pn2_project_p301(input_doc jsonb,uid uuid) returns void language plpgsql set search_path=public as $projection$
begin
 insert into public.pn2_p301_records(workspace_id,registry_id,overrides)
 select uid,r.value->>'id',r.value->'p301' from jsonb_array_elements(coalesce(input_doc->'contractRegistry','[]'::jsonb)) r(value)
 join public.pn2_contract_registry c on c.workspace_id=uid and c.id=r.value->>'id'
 where jsonb_typeof(r.value->'p301')='object' and r.value->'p301'<>'{}'::jsonb
 on conflict(workspace_id,registry_id) do update set overrides=excluded.overrides,updated_at=now()
 where pn2_p301_records.overrides is distinct from excluded.overrides;
 delete from public.pn2_p301_records p where p.workspace_id=uid and not exists(
 select 1 from jsonb_array_elements(coalesce(input_doc->'contractRegistry','[]'::jsonb)) r(value)
 where r.value->>'id'=p.registry_id and jsonb_typeof(r.value->'p301')='object' and r.value->'p301'<>'{}'::jsonb);
 insert into public.pn2_work_codes(workspace_id,id,name,recognition_type,asset_category,gl_account,useful_life_years,depreciation_rate,default_feature,variants)
 select uid,rule.payload->>'id',rule.payload->>'name',coalesce(rule.payload->>'recognitionType','asset'),coalesce(rule.payload->>'assetCategory',''),coalesce(rule.payload->>'glAccount',''),coalesce(nullif(rule.payload->>'usefulLifeYears','')::integer,0),coalesce(nullif(rule.payload->>'depreciationRate','')::numeric,0),coalesce(rule.payload->>'defaultFeature','-'),coalesce(rule.payload->'variants','[]'::jsonb)
 from jsonb_array_elements(coalesce(input_doc->'workCodes','[]'::jsonb)) w(value)
 cross join lateral (select public.pn2_p301_work_rule(w.value->>'name')||w.value as payload) rule
 on conflict(workspace_id,id) do update set recognition_type=excluded.recognition_type,asset_category=excluded.asset_category,gl_account=excluded.gl_account,useful_life_years=excluded.useful_life_years,depreciation_rate=excluded.depreciation_rate,default_feature=excluded.default_feature,variants=excluded.variants
 where row(pn2_work_codes.recognition_type,pn2_work_codes.asset_category,pn2_work_codes.gl_account,pn2_work_codes.useful_life_years,pn2_work_codes.depreciation_rate,pn2_work_codes.default_feature,pn2_work_codes.variants)
 is distinct from row(excluded.recognition_type,excluded.asset_category,excluded.gl_account,excluded.useful_life_years,excluded.depreciation_rate,excluded.default_feature,excluded.variants);
end $projection$;
revoke execute on function public.pn2_project_p301(jsonb,uuid) from public,anon,authenticated;
create or replace function public.pn2_p301_projection_trigger() returns trigger language plpgsql set search_path=public as $trigger$
declare current_doc jsonb;
begin
 if old.document->'contractRegistry' is not distinct from new.document->'contractRegistry' and old.document->'workCodes' is not distinct from new.document->'workCodes' then return new;end if;
 select w.document into current_doc from public.pn2_workspaces w where w.workspace_id=new.workspace_id;
 perform public.pn2_project_p301(current_doc,new.workspace_id);
 return new;
end $trigger$;
revoke execute on function public.pn2_p301_projection_trigger() from public,anon,authenticated;
do $trigger_install$ begin
 if not exists(select 1 from pg_trigger where tgname='pn2_p301_project_at_commit' and tgrelid='public.pn2_workspaces'::regclass) then
  create constraint trigger pn2_p301_project_at_commit after update on public.pn2_workspaces deferrable initially deferred for each row execute function public.pn2_p301_projection_trigger();
 end if;
end $trigger_install$;
select public.pn2_project_p301(w.document,w.workspace_id) from public.pn2_workspaces w;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','20.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- Additive, idempotent migration; preserve existing data.
begin;
-- Projection must run before the existing SECURITY DEFINER save returns.
-- A deferred invoker trigger fires as anon after that boundary on PostgreSQL.
-- Keep helpers private; do not grant public projection writes or add new elevated RPCs.
drop trigger if exists pn2_p301_project_at_commit on public.pn2_workspaces;
drop function if exists public.pn2_p301_projection_trigger();
do $install$ declare definition text;anchor text:='return jsonb_build_object(''revision'',new_rev);'; begin
 select pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure) into definition;
 if position('perform public.pn2_project_p301(payload,uid)' in definition)=0 then
  if position(anchor in definition)=0 then raise exception 'Unknown save contract: cannot safely attach P301 projection';end if;
  execute replace(definition,anchor,'if old_doc->''contractRegistry'' is distinct from payload->''contractRegistry'' or old_doc->''workCodes'' is distinct from payload->''workCodes'' then perform public.pn2_project_p301(payload,uid);end if; '||anchor);
 end if;
end $install$;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','20.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0 and not exists(select 1 from pg_trigger where tgname='pn2_p301_project_at_commit' and tgrelid='public.pn2_workspaces'::regclass));
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';
-- Additive, idempotent migration; preserve existing data.
begin;
-- Fresh consolidated schema also needs this existing native segment relation.
create table if not exists public.pn2_registry_segments(workspace_id uuid not null,registry_id text not null,ordinal integer not null check(ordinal>0),road_no text,control_section text,section_name text,km_start text,km_end text,direction text,note text,primary key(workspace_id,registry_id,ordinal),foreign key(workspace_id,registry_id) references public.pn2_contract_registry(workspace_id,id) on delete cascade deferrable initially deferred);
alter table public.pn2_registry_segments enable row level security;
create table if not exists public.pn2_asset_locations(
 workspace_id uuid not null references public.pn2_workspaces(workspace_id) on delete cascade,id text not null,
 road_no text not null,control_section text not null,section_name text not null default '',
 primary key(workspace_id,id),unique(workspace_id,road_no,control_section),check(btrim(road_no)<>'' and btrim(control_section)<>'')
);
create table if not exists public.pn2_asset_project_links(
 workspace_id uuid not null,asset_id text not null,registry_id text not null,segment_ordinal integer not null,
 primary key(workspace_id,asset_id,registry_id,segment_ordinal),
 foreign key(workspace_id,asset_id) references public.pn2_asset_locations(workspace_id,id) on delete cascade,
 foreign key(workspace_id,registry_id,segment_ordinal) references public.pn2_registry_segments(workspace_id,registry_id,ordinal) on delete cascade deferrable initially deferred
);
alter table public.pn2_asset_locations enable row level security;
alter table public.pn2_asset_project_links enable row level security;
revoke all on public.pn2_asset_locations,public.pn2_asset_project_links from anon,authenticated;
create index if not exists pn2_asset_project_registry_idx on public.pn2_asset_project_links(workspace_id,registry_id,segment_ordinal);
create index if not exists pn2_asset_road_control_idx on public.pn2_asset_locations(workspace_id,road_no,control_section);
create or replace function public.pn2_project_asset_routes(input_doc jsonb,uid uuid) returns void language plpgsql set search_path='' as $projection$
begin
 if jsonb_typeof(input_doc) is distinct from 'object' then raise exception 'Asset projection requires a workspace document';end if;
 insert into public.pn2_asset_locations(workspace_id,id,road_no,control_section,section_name)
 select uid,'ROAD-'||md5(jsonb_build_array(btrim(s.road_no),btrim(s.control_section))::text),btrim(s.road_no),btrim(s.control_section),max(coalesce(s.section_name,''))
 from public.pn2_registry_segments s where s.workspace_id=uid and nullif(btrim(s.road_no),'') is not null and nullif(btrim(s.control_section),'') is not null
 group by btrim(s.road_no),btrim(s.control_section)
 on conflict(workspace_id,id) do update set section_name=excluded.section_name where pn2_asset_locations.section_name is distinct from excluded.section_name;
 insert into public.pn2_asset_project_links(workspace_id,asset_id,registry_id,segment_ordinal)
 select uid,a.id,s.registry_id,s.ordinal from public.pn2_registry_segments s join public.pn2_asset_locations a
 on a.workspace_id=s.workspace_id and a.road_no=btrim(s.road_no) and a.control_section=btrim(s.control_section) where s.workspace_id=uid
 on conflict(workspace_id,asset_id,registry_id,segment_ordinal) do nothing;
 delete from public.pn2_asset_project_links l where l.workspace_id=uid and not exists(select 1 from public.pn2_registry_segments s join public.pn2_asset_locations a on a.workspace_id=s.workspace_id and a.road_no=btrim(s.road_no) and a.control_section=btrim(s.control_section) where s.workspace_id=l.workspace_id and s.registry_id=l.registry_id and s.ordinal=l.segment_ordinal and a.id=l.asset_id);
 delete from public.pn2_asset_locations a where a.workspace_id=uid and not exists(select 1 from public.pn2_asset_project_links l where l.workspace_id=a.workspace_id and l.asset_id=a.id);
end $projection$;
revoke all on function public.pn2_project_asset_routes(jsonb,uuid) from public,anon,authenticated;
do $install$ declare definition text; begin
 select pg_get_functiondef('public.pn2_project_p301(jsonb,uuid)'::regprocedure) into definition;
 if position('perform public.pn2_project_asset_routes(input_doc,uid)' in definition)=0 then
  -- Function delimiter spelling is not stable in pg_get_functiondef. Insert before the last END in the body.
  select p.prosrc into definition from pg_proc p where p.oid='public.pn2_project_p301(jsonb,uuid)'::regprocedure;
  if definition !~* 'end\s*$' then raise exception 'Unknown P301 projection contract';end if;
  definition:=regexp_replace(definition,'end\s*$','perform public.pn2_project_asset_routes(input_doc,uid); end','i');
  execute 'create or replace function public.pn2_project_p301(input_doc jsonb,uid uuid) returns void language plpgsql set search_path=public as '||quote_literal(definition);
 end if;
end $install$;
select public.pn2_project_asset_routes(w.document,w.workspace_id) from public.pn2_workspaces w;
create or replace function public.pn2_load_asset_history(requested_route text default null,requested_control text default null,requested_year integer default null,requested_funding text default null)
returns jsonb language sql stable security definer set search_path='' set statement_timeout='15s' as $history$
 with scope as(select w.workspace_id,w.revision,w.document from public.pn2_workspaces w where w.workspace_id='00000000-0000-0000-0000-000000000001'::uuid),
 catalog as(select a.id,a.road_no,a.control_section,a.section_name,count(distinct c.id) as contract_count from scope w join public.pn2_asset_locations a on a.workspace_id=w.workspace_id join public.pn2_asset_project_links l on l.workspace_id=a.workspace_id and l.asset_id=a.id join public.pn2_contract_registry c on c.workspace_id=l.workspace_id and c.id=l.registry_id where (requested_year is null or c.fiscal_year=requested_year) and (requested_funding is null or c.funding_source=requested_funding) group by a.id,a.road_no,a.control_section,a.section_name),
 chosen as(select a.id,a.road_no,a.control_section,a.section_name from catalog a where (nullif(requested_route,'') is null or a.road_no=btrim(requested_route)) and (nullif(requested_control,'') is null or a.control_section=btrim(requested_control)) order by a.road_no,a.control_section limit 1),
 records as(select distinct c.id,c.fiscal_year,c.acceptance_date,c.signed_date,c.contract_no,c.payload from scope w join public.pn2_asset_project_links l on l.workspace_id=w.workspace_id join chosen a on a.id=l.asset_id join public.pn2_contract_registry c on c.workspace_id=l.workspace_id and c.id=l.registry_id where (requested_year is null or c.fiscal_year=requested_year) and (requested_funding is null or c.funding_source=requested_funding))
 select jsonb_build_object('revision',w.revision,'asset',(select jsonb_build_object('id',a.id,'routeNumber',a.road_no,'controlSection',a.control_section,'sectionName',a.section_name) from chosen a),'assets',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'routeNumber',a.road_no,'controlSection',a.control_section,'sectionName',a.section_name,'contractCount',a.contract_count) order by a.road_no,a.control_section) from catalog a),'[]'::jsonb),'contractRegistry',coalesce((select jsonb_agg(r.payload order by coalesce(r.acceptance_date,r.signed_date),r.fiscal_year,r.contract_no,r.id) from records r),'[]'::jsonb),'years',coalesce(w.document->'years','[]'::jsonb),'fundingSources',coalesce(w.document->'fundingSources','[]'::jsonb),'unlinkedContracts',(select count(1) from public.pn2_contract_registry c where c.workspace_id=w.workspace_id and (requested_year is null or c.fiscal_year=requested_year) and (requested_funding is null or c.funding_source=requested_funding) and not exists(select 1 from public.pn2_asset_project_links l where l.workspace_id=c.workspace_id and l.registry_id=c.id))) from scope w;
$history$;
revoke all on function public.pn2_load_asset_history(text,text,integer,text) from public;
grant execute on function public.pn2_load_asset_history(text,text,integer,text) to anon,authenticated;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','21.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null and position('perform public.pn2_project_asset_routes(input_doc,uid)' in pg_get_functiondef('public.pn2_project_p301(jsonb,uuid)'::regprocedure))>0);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- v22 authoritative sheet rules; business data is seeded through the audited import owner.
begin;
create or replace function public.pn2_p301_work_rule(work_code text) returns jsonb language sql immutable set search_path=public as $rules$
 select coalesce($map${"11100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}],"sourceRows":[2,3]},"11200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11400":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":10,"rate":10}],"sourceRows":[4]},"11600":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}],"sourceRows":[5,6]},"12100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}],"sourceRows":[7,8]},"12200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12400":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"13000":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}],"sourceRows":[9,10]},"14110":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"20500":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"20510":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"1205010101","usefulLifeYears":40,"depreciationRate":2.5,"defaultFeature":"-","variants":[{"feature":"อาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":40,"rate":2.5},{"feature":"สิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":15,"rate":6.67}],"sourceRows":[12,13]},"20520":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"1205020101","usefulLifeYears":40,"depreciationRate":2.5,"defaultFeature":"-","variants":[{"feature":"อาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":40,"rate":2.5},{"feature":"สิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":15,"rate":6.67}],"sourceRows":[15,16]},"20530":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"1205010101","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ปรับปรุงอาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":20,"rate":5},{"feature":"ปรับปรุงสิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":8,"rate":12.5},{"feature":"ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)","recognitionType":"expense","usefulLifeYears":0,"rate":0}],"sourceRows":[17,18,19]},"20540":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"1205020101","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ปรับปรุงอาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":20,"rate":5},{"feature":"ปรับปรุงสิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":8,"rate":12.5},{"feature":"ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)","recognitionType":"expense","usefulLifeYears":0,"rate":0}],"sourceRows":[20,21,22]},"21000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[24]},"21200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[25]},"21300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[26]},"21400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[27]},"21500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[28]},"21600":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[29]},"21700":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21800":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21900":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22000":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[31]},"22150":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[32]},"22200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[33]},"22250":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[34]},"22300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[35]},"22350":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[36]},"22400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[37]},"22500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[38]},"22600":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[39]},"23000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"23100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[41]},"23200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[42]},"23300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[43]},"23400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[44]},"24000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"24100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[46]},"24200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[47]},"25000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"25100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[49]},"25200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[50]},"25300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[51]},"25400":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[52]},"25500":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"1208050101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[53]},"25600":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33}],"sourceRows":[54]},"25700":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[55]},"25800":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[56]},"25900":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33}],"sourceRows":[57]},"26000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"26100":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33}],"sourceRows":[59]},"26200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[60]},"26300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[61]},"26400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[62]},"26500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[63]},"27000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"27100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[65]},"27200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[66]},"28000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"28100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[68]},"28200":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":15,"rate":6.67}],"sourceRows":[69]},"28300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[70]},"29000":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33}],"sourceRows":[72]},"31200":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31310":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":8,"depreciationRate":12.5,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":8,"rate":12.5,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33,"label":"ปรับปรุง/ซ่อมแซม"}]},"31320":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":8,"depreciationRate":12.5,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":8,"rate":12.5,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33,"label":"ปรับปรุง/ซ่อมแซม"}]},"31400":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[73]},"31410":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[74]},"31420":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[75]},"31500":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[76]},"31510":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31700":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":15,"rate":6.67}],"sourceRows":[77]},"31800":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[78]},"32000":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[79]},"32100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"32300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"33100":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[80]},"33200":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[81]},"33300":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[82]},"33400":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[83]},"33700":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[84]},"33800":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[85]}}$map$::jsonb->btrim(work_code),$fallback${"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]}$fallback$::jsonb);
$rules$;
revoke execute on function public.pn2_p301_work_rule(text) from public,anon,authenticated;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','22.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null and position('perform public.pn2_project_asset_routes(input_doc,uid)' in pg_get_functiondef('public.pn2_project_p301(jsonb,uuid)'::regprocedure))>0,'depreciationSourceReady',position('"20530"' in pg_get_functiondef('public.pn2_p301_work_rule(text)'::regprocedure))>0 and position('"sourceRows"' in pg_get_functiondef('public.pn2_p301_work_rule(text)'::regprocedure))>0);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- v23 additive catalog projections. The workspace JSON remains the audited write owner.
begin;
alter table public.pn2_p301_records add column if not exists day_count_method text not null default '365' check(day_count_method in ('actual','365','366'));
create table if not exists public.pn2_work_catalog_nodes(
 workspace_id uuid not null references public.pn2_workspaces(workspace_id),node_id text not null,work_code text not null,
 title text not null,node_kind text not null check(node_kind in ('project','activity','group','work')),parent_id text,
 units jsonb not null default '[]'::jsonb check(jsonb_typeof(units)='array'),source_page integer not null check(source_page>0),appendix_page integer,
 edition text not null,source_sha256 text not null,primary key(workspace_id,node_id),
 foreign key(workspace_id,parent_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred
);
create index if not exists pn2_catalog_parent_idx on public.pn2_work_catalog_nodes(workspace_id,parent_id,work_code);
create index if not exists pn2_catalog_code_idx on public.pn2_work_catalog_nodes(workspace_id,work_code,node_kind);
create table if not exists public.pn2_work_catalog_budget_links(
 workspace_id uuid not null,work_code_id text not null,budget_account_id text not null,node_id text not null,
 provenance text not null check(provenance in ('registry','manual')),primary key(workspace_id,work_code_id,budget_account_id),
 foreign key(workspace_id,work_code_id) references public.pn2_work_codes(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,budget_account_id) references public.pn2_budget_accounts(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,node_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred
);
create index if not exists pn2_catalog_budget_idx on public.pn2_work_catalog_budget_links(workspace_id,budget_account_id,work_code_id);
create index if not exists pn2_catalog_link_node_idx on public.pn2_work_catalog_budget_links(workspace_id,node_id);
create table if not exists public.pn2_registry_work_classifications(
 workspace_id uuid not null,registry_id text not null,work_code_id text,node_id text not null,
 project_node_id text,activity_node_id text,budget_account_id text,p301_work_code text not null,
 primary key(workspace_id,registry_id),
 foreign key(workspace_id,registry_id) references public.pn2_contract_registry(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,work_code_id) references public.pn2_work_codes(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,budget_account_id) references public.pn2_budget_accounts(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,node_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred,
 foreign key(workspace_id,project_node_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred,
 foreign key(workspace_id,activity_node_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred
);
create index if not exists pn2_registry_catalog_code_idx on public.pn2_registry_work_classifications(workspace_id,work_code_id);
create index if not exists pn2_registry_catalog_node_idx on public.pn2_registry_work_classifications(workspace_id,node_id);
create index if not exists pn2_registry_catalog_project_idx on public.pn2_registry_work_classifications(workspace_id,project_node_id,activity_node_id);
create index if not exists pn2_registry_catalog_activity_idx on public.pn2_registry_work_classifications(workspace_id,activity_node_id);
create index if not exists pn2_registry_catalog_budget_idx on public.pn2_registry_work_classifications(workspace_id,budget_account_id,project_node_id);
alter table public.pn2_work_catalog_nodes enable row level security;
alter table public.pn2_work_catalog_budget_links enable row level security;
alter table public.pn2_registry_work_classifications enable row level security;
-- Private projections: use existing workspace RPCs. No new direct API grants/policies.
revoke all on public.pn2_work_catalog_nodes,public.pn2_work_catalog_budget_links,public.pn2_registry_work_classifications from public,anon,authenticated;
create or replace function public.pn2_p301_depreciation_code(work_code text) returns text language sql immutable set search_path=public as $code$
 select coalesce($map${"10000":"10000","11000":"11000","11100":"11100","11110":"11100","11120":"11100","11200":"11200","11300":"11300","11400":"11400","11500":"11500","11600":"11600","11700":"11700","11710":"11710","11720":"11720","11730":"11730","11740":"11740","11750":"11750","11760":"11760","11770":"11770","11780":"11780","11790":"11790","11800":"11800","11810":"11810","11820":"11820","11830":"11830","11900":"11900","20000":"20000","20100":"20100","20200":"20200","20300":"20300","20400":"20400","20500":"20500","20510":"20510","20520":"20520","20530":"20530","20540":"20540","20550":"20550","20560":"20560","21000":"21000","21100":"21100","21110":"21100","21111":"21100","21112":"21100","21113":"21100","21114":"21100","21115":"21100","21116":"21100","21120":"21100","21121":"21100","21122":"21100","21123":"21100","21124":"21100","21130":"21100","21131":"21100","21132":"21100","21133":"21100","21200":"21200","21201":"21200","21300":"21300","21310":"21300","21311":"21300","21312":"21300","21320":"21300","21321":"21300","21322":"21300","21323":"21300","21324":"21300","21325":"21300","21400":"21400","21410":"21400","21411":"21400","21412":"21400","21420":"21400","21421":"21400","21422":"21400","21423":"21400","21430":"21400","21431":"21400","21432":"21400","21500":"21500","21510":"21500","21520":"21500","21521":"21500","21522":"21500","21530":"21500","21540":"21500","21550":"21500","21560":"21500","21570":"21500","21600":"21600","21610":"21600","21620":"21600","21630":"21600","21640":"21600","21650":"21600","21660":"21600","22000":"22000","22100":"22100","22200":"22200","22300":"22300","22400":"22400","22500":"22500","22600":"22600","23000":"23000","23100":"23100","23200":"23200","23300":"23300","23400":"23400","24000":"24000","24100":"24100","24200":"24200","25000":"25000","25100":"25100","25200":"25200","25300":"25300","25400":"25400","25500":"25500","25600":"25600","25700":"25700","25800":"25800","25900":"25900","26000":"26000","26100":"26100","26200":"26200","26300":"26300","26400":"26400","26500":"26500","27000":"27000","27100":"27100","27200":"27200","28000":"28000","28100":"28100","28200":"28200","28300":"28300","29000":"29000","29100":"29000","29200":"29000","30000":"30000","31000":"31000","31100":"31100","31200":"31200","31210":"31210","31220":"31220","31290":"31290","31300":"31300","31310":"31310","31320":"31320","31390":"31390","31400":"31400","31410":"31410","31411":"31410","31412":"31410","31413":"31410","31420":"31420","31421":"31420","31422":"31420","31430":"31400","31431":"31400","31432":"31400","31433":"31400","31434":"31400","31435":"31400","31500":"31500","31510":"31500","31520":"31500","31590":"31500","31600":"31600","31700":"31700","31710":"31700","31720":"31700","31800":"31800","31900":"31900","32000":"32000","32010":"32000","32020":"32000","33000":"33000","33100":"33100","33110":"33100","33120":"33100","33200":"33200","33210":"33200","33220":"33200","33230":"33200","33290":"33200","33300":"33300","33400":"33400","33500":"33500","33510":"33510","33520":"33520","33530":"33530","33700":"33700","33800":"33800","33810":"33800","33820":"33800"}$map$::jsonb->>trim(work_code),trim(work_code));
$code$;
create or replace function public.pn2_project_work_catalog(input_doc jsonb,uid uuid) returns void language plpgsql set search_path=public as $projection$
declare source jsonb:=input_doc->'settings'->'workCodeCatalog';
begin
 update public.pn2_p301_records p set day_count_method=coalesce(nullif(p.overrides->>'dayCountMethod',''),'365') where p.workspace_id=uid and p.day_count_method is distinct from coalesce(nullif(p.overrides->>'dayCountMethod',''),'365');
 if source is null or jsonb_typeof(source->'nodes') is distinct from 'array' then return;end if;
 if jsonb_array_length(source->'nodes')>2000 then raise exception 'Work catalog exceeds 2000 nodes';end if;
 insert into public.pn2_work_catalog_nodes(workspace_id,node_id,work_code,title,node_kind,parent_id,units,source_page,appendix_page,edition,source_sha256)
 select uid,n.value->>'id',n.value->>'code',n.value->>'name',n.value->>'kind',nullif(n.value->>'parentId',''),coalesce(n.value->'units','[]'::jsonb),(n.value->>'page')::integer,(n.value->>'appendixPage')::integer,source->>'version',source->>'sourceSha256'
 from jsonb_array_elements(source->'nodes') n(value)
 on conflict(workspace_id,node_id) do update set work_code=excluded.work_code,title=excluded.title,node_kind=excluded.node_kind,parent_id=excluded.parent_id,units=excluded.units,source_page=excluded.source_page,appendix_page=excluded.appendix_page,edition=excluded.edition,source_sha256=excluded.source_sha256
 where row(pn2_work_catalog_nodes.work_code,pn2_work_catalog_nodes.title,pn2_work_catalog_nodes.node_kind,pn2_work_catalog_nodes.parent_id,pn2_work_catalog_nodes.units,pn2_work_catalog_nodes.source_page,pn2_work_catalog_nodes.appendix_page,pn2_work_catalog_nodes.edition,pn2_work_catalog_nodes.source_sha256) is distinct from row(excluded.work_code,excluded.title,excluded.node_kind,excluded.parent_id,excluded.units,excluded.source_page,excluded.appendix_page,excluded.edition,excluded.source_sha256);
 delete from public.pn2_work_catalog_budget_links l where l.workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(input_doc->'settings'->'workCodeBudgetLinks','[]'::jsonb)) x(value) join public.pn2_work_codes c on c.workspace_id=uid and c.name=x.value->>'code' where c.id=l.work_code_id and x.value->>'budgetAccountId'=l.budget_account_id);
 insert into public.pn2_work_catalog_budget_links(workspace_id,work_code_id,budget_account_id,node_id,provenance)
 select distinct on(c.id,x.value->>'budgetAccountId') uid,c.id,x.value->>'budgetAccountId',n.node_id,x.value->>'source'
 from jsonb_array_elements(coalesce(input_doc->'settings'->'workCodeBudgetLinks','[]'::jsonb)) x(value)
 join public.pn2_work_codes c on c.workspace_id=uid and c.name=x.value->>'code'
 join public.pn2_work_catalog_nodes n on n.workspace_id=uid and n.work_code=c.name and n.node_id not like '%-admin'
 order by c.id,x.value->>'budgetAccountId',n.node_id
 on conflict(workspace_id,work_code_id,budget_account_id) do update set node_id=excluded.node_id,provenance=excluded.provenance where row(pn2_work_catalog_budget_links.node_id,pn2_work_catalog_budget_links.provenance) is distinct from row(excluded.node_id,excluded.provenance);
 with recursive paths(node_id,work_code,project_id,activity_id) as (
  select n.node_id,n.work_code,n.node_id,null::text from public.pn2_work_catalog_nodes n where n.workspace_id=uid and n.parent_id is null
  union all select n.node_id,n.work_code,p.project_id,case when n.node_kind='activity' then n.node_id else p.activity_id end from paths p join public.pn2_work_catalog_nodes n on n.workspace_id=uid and n.parent_id=p.node_id
 )
 insert into public.pn2_registry_work_classifications(workspace_id,registry_id,work_code_id,node_id,project_node_id,activity_node_id,budget_account_id,p301_work_code)
 select distinct on(r.id) uid,r.id,r.work_code_id,p.node_id,p.project_id,p.activity_id,r.budget_account_id,public.pn2_p301_depreciation_code(r.work_code)
 from public.pn2_contract_registry r join paths p on p.work_code=r.work_code and p.node_id not like '%-admin' where r.workspace_id=uid order by r.id,p.node_id
 on conflict(workspace_id,registry_id) do update set work_code_id=excluded.work_code_id,node_id=excluded.node_id,project_node_id=excluded.project_node_id,activity_node_id=excluded.activity_node_id,budget_account_id=excluded.budget_account_id,p301_work_code=excluded.p301_work_code
 where row(pn2_registry_work_classifications.work_code_id,pn2_registry_work_classifications.node_id,pn2_registry_work_classifications.project_node_id,pn2_registry_work_classifications.activity_node_id,pn2_registry_work_classifications.budget_account_id,pn2_registry_work_classifications.p301_work_code) is distinct from row(excluded.work_code_id,excluded.node_id,excluded.project_node_id,excluded.activity_node_id,excluded.budget_account_id,excluded.p301_work_code);
 delete from public.pn2_registry_work_classifications x where x.workspace_id=uid and not exists(select 1 from public.pn2_contract_registry r join public.pn2_work_catalog_nodes n on n.workspace_id=uid and n.work_code=r.work_code and n.node_id not like '%-admin' where r.workspace_id=uid and r.id=x.registry_id and n.node_id=x.node_id);
end $projection$;
revoke execute on function public.pn2_project_work_catalog(jsonb,uuid),public.pn2_p301_depreciation_code(text) from public,anon,authenticated;
-- Execute inside the established SECURITY DEFINER transaction, after native registry/master writes.
do $install$ declare definition text;anchor text:='return jsonb_build_object(''revision'',new_rev);';begin
 select pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure) into definition;
 if position('perform public.pn2_project_work_catalog(payload,uid)' in definition)=0 then
  if position(anchor in definition)=0 then raise exception 'Unknown save contract: catalog projection was not installed';end if;
  execute replace(definition,anchor,'if old_doc->''contractRegistry'' is distinct from payload->''contractRegistry'' or old_doc->''workCodes'' is distinct from payload->''workCodes'' or old_doc->''budgetAccounts'' is distinct from payload->''budgetAccounts'' or old_doc->''settings''->''workCodeCatalog'' is distinct from payload->''settings''->''workCodeCatalog'' or old_doc->''settings''->''workCodeBudgetLinks'' is distinct from payload->''settings''->''workCodeBudgetLinks'' then perform public.pn2_project_work_catalog(payload,uid);end if; '||anchor);
 end if;
end $install$;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','23.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null,'depreciationSourceReady',true,'workCatalogReady',to_regclass('public.pn2_registry_work_classifications') is not null and position('perform public.pn2_project_work_catalog(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- v26 audit correction: paged search uses actual change rows, never downloads cold history into the page.
-- Read-only surface follows the existing shared-workspace access contract. No business data rewrite.
begin;
CREATE OR REPLACE FUNCTION public.pn2_search_history(requested_page integer DEFAULT 1,requested_query text DEFAULT '',requested_kind text DEFAULT 'all') RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET statement_timeout='15s' AS $history$
BEGIN
 RETURN (WITH matching AS MATERIALIZED(
  SELECT r.id,r.ordinal,r.payload,c.value,c.ord
  FROM public.pn2_import_runs r
  CROSS JOIN LATERAL jsonb_array_elements(coalesce(r.payload->'changes','[]'::jsonb)) WITH ORDINALITY c(value,ord)
  WHERE r.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
   AND (coalesce(requested_kind,'all')='all' OR c.value->>'kind'=CASE requested_kind WHEN 'new' THEN 'added' WHEN 'updated' THEN 'updated' WHEN 'removed' THEN 'removed' ELSE '' END)
   AND (coalesce(btrim(requested_query),'')='' OR strpos(lower(concat_ws(' ',r.payload->>'fileName',r.payload->>'format',r.payload->>'source',c.value->>'path')),lower(btrim(requested_query)))>0)
 ), totals AS(SELECT count(*)::integer n FROM matching),
 paging AS(SELECT greatest(1,least(coalesce(requested_page,1),greatest(1,(n+24)/25))) p,n FROM totals),
 page_rows AS(SELECT id,ordinal,payload,value,ord FROM matching ORDER BY ordinal,ord LIMIT 25 OFFSET (SELECT (p-1)*25 FROM paging))
 SELECT jsonb_build_object('revision',(SELECT revision FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid),'page',(SELECT p FROM paging),'total',(SELECT n FROM paging),'pages',greatest(1,((SELECT n FROM paging)+24)/25),
 'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('run',payload-'changes','changeIndex',ord-1,'change',value||jsonb_build_object('before',public.pn2_history_preview(value->'before'),'after',public.pn2_history_preview(value->'after'))) ORDER BY ordinal,ord) FROM page_rows),'[]'::jsonb),
 'audit',coalesce((SELECT jsonb_agg(row_to_json(t)) FROM (SELECT action,created_at AS at FROM public.pn2_audit WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid ORDER BY id DESC LIMIT 20) t),'[]'::jsonb)));
END;
$history$;
REVOKE ALL ON FUNCTION public.pn2_search_history(integer,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_search_history(integer,text,text) TO anon,authenticated;
-- This index duplicates the primary key exactly. Keep the primary key and reverse lookup index.
DROP INDEX IF EXISTS public.pn2_entries_report_contract_idx;
-- Existing readiness flags stay backward compatible; the new client requires paged audit search too.
CREATE OR REPLACE FUNCTION public.pn2_release_compatibility() RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $check$
 SELECT jsonb_build_object('version','23.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null,'depreciationSourceReady',true,'workCatalogReady',to_regclass('public.pn2_registry_work_classifications') is not null and position('perform public.pn2_project_work_catalog(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'auditSearchReady',to_regprocedure('public.pn2_search_history(integer,text,text)') is not null);
$check$;
commit;
notify pgrst, 'reload schema';
-- PN-COMPLETE-ORDERED-MIGRATIONS: generated by node tools.mjs schema
-- Source: 20261015070325_optimize_workspace_timeouts.sql
-- PLANNET DOH: bounded RPC timeouts and cached report validation.
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;new_locked boolean;existing jsonb;ext jsonb;extsum integer;expected_end date;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 report_list:=payload->'reports';project_list:=payload->'projects';
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  for e in select * from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then raise exception 'กรุณาระบุวันที่เบิกจ่าย';end if;
    select x->'entries'->e.key into prev from jsonb_array_elements(report_list) x where nullif(x->>'end','')::date<(r->>'start')::date and x->'entries' ? e.key order by nullif(x->>'end','')::date desc limit 1;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();
 delete from public.pn2_work_name_codes where workspace_id=uid;delete from public.pn2_contract_registry where workspace_id=uid;delete from public.pn2_registry_work_links where workspace_id=uid;
 -- Materialized relational records are refreshed in the SAME transaction.
 delete from public.pn2_entries where workspace_id=uid;delete from public.pn2_reports where workspace_id=uid;delete from public.pn2_extensions where workspace_id=uid;delete from public.pn2_contracts where workspace_id=uid;delete from public.pn2_categories where workspace_id=uid;delete from public.pn2_fiscal_years where workspace_id=uid;if old_doc->'contractors' is distinct from payload->'contractors' then delete from public.pn2_contractors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'contractors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'supervisors' is distinct from payload->'supervisors' then delete from public.pn2_supervisors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'supervisors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_work_names where workspace_id=uid;if old_doc->'workTypes' is distinct from payload->'workTypes' then delete from public.pn2_work_types existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workTypes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_funding_sources where workspace_id=uid;if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then delete from public.pn2_budget_accounts existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'workCodes' is distinct from payload->'workCodes' then delete from public.pn2_work_codes existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workCodes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}'));end loop;
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_supervisors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_supervisors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code',''));end loop;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}') on conflict do nothing;end loop;
 end loop;
 for p in select value from jsonb_array_elements(project_list)loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'));
  update public.pn2_contracts set registry_id=nullif(p->>'registryId',''),contractor_id=nullif(p->>'contractorId',''),supervisor_id=nullif(p->>'supervisorId',''),work_name_id=nullif(p->>'workNameId',''),work_type_id=nullif(p->>'workTypeId',''),funding_source=coalesce(p->>'funding','DOH') where workspace_id=uid and id=p->>'id';
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v);end loop;
 end loop;
 for r in select value from jsonb_array_elements(report_list)loop
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots',coalesce(r->>'funding','DOH'));
  update public.pn2_reports set funding_source=coalesce(r->>'funding','DOH') where workspace_id=uid and id=r->>'id';
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,r->'snapshots'->entry_row.key,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row;
 end loop;

 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false));
  if nullif(v->>'workCode','') is not null then insert into public.pn2_registry_work_links values(uid,v->>'workCode',v->>'title',nullif(v->>'workTypeId','')) on conflict(workspace_id,work_code,title) do update set work_type_id=coalesce(excluded.work_type_id,public.pn2_registry_work_links.work_type_id);end if;
 end loop;

 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;
CREATE OR REPLACE FUNCTION public.pn2_load_workspace()
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $load$
DECLARE doc jsonb;rev bigint;
BEGIN
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 IF doc IS NULL THEN RETURN NULL;END IF;
 IF doc->>'revision'=rev::text THEN RETURN doc;END IF;
 RETURN doc||jsonb_build_object('revision',rev);
END $load$;

-- PostgREST reads these per-RPC limits after schema reload; other endpoints retain default limits.
ALTER FUNCTION public.pn2_load_workspace() SET statement_timeout='15s';
ALTER FUNCTION public.pn2_save_workspace(jsonb,bigint) SET statement_timeout='25s';
ALTER FUNCTION public.pn2_import_workspace(jsonb,bigint,jsonb) SET statement_timeout='25s';
ALTER FUNCTION public.pn2_amend_report(text,jsonb,bigint) SET statement_timeout='25s';
NOTIFY pgrst,'reload schema';

-- Source: 20261015073328_fix_weekly_report_creation.sql
-- Paid legacy draft compatibility and operational workspace performance.
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;new_locked boolean;existing jsonb;ext jsonb;extsum integer;expected_end date;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 report_list:=payload->'reports';project_list:=payload->'projects';
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(report_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select * from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=previous_entries->e.key;
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();
 delete from public.pn2_work_name_codes where workspace_id=uid;delete from public.pn2_contract_registry where workspace_id=uid;delete from public.pn2_registry_work_links where workspace_id=uid;
 -- Materialized relational records are refreshed in the SAME transaction.
 delete from public.pn2_entries where workspace_id=uid;delete from public.pn2_reports where workspace_id=uid;delete from public.pn2_extensions where workspace_id=uid;delete from public.pn2_contracts where workspace_id=uid;delete from public.pn2_categories where workspace_id=uid;delete from public.pn2_fiscal_years where workspace_id=uid;if old_doc->'contractors' is distinct from payload->'contractors' then delete from public.pn2_contractors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'contractors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'supervisors' is distinct from payload->'supervisors' then delete from public.pn2_supervisors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'supervisors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_work_names where workspace_id=uid;if old_doc->'workTypes' is distinct from payload->'workTypes' then delete from public.pn2_work_types existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workTypes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_funding_sources where workspace_id=uid;if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then delete from public.pn2_budget_accounts existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'workCodes' is distinct from payload->'workCodes' then delete from public.pn2_work_codes existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workCodes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}'));end loop;
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_supervisors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_supervisors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code',''));end loop;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}') on conflict do nothing;end loop;
 end loop;
 for p in select value from jsonb_array_elements(project_list)loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'));
  update public.pn2_contracts set registry_id=nullif(p->>'registryId',''),contractor_id=nullif(p->>'contractorId',''),supervisor_id=nullif(p->>'supervisorId',''),work_name_id=nullif(p->>'workNameId',''),work_type_id=nullif(p->>'workTypeId',''),funding_source=coalesce(p->>'funding','DOH') where workspace_id=uid and id=p->>'id';
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v);end loop;
 end loop;
 for r in select value from jsonb_array_elements(report_list)loop
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots',coalesce(r->>'funding','DOH'));
  update public.pn2_reports set funding_source=coalesce(r->>'funding','DOH') where workspace_id=uid and id=r->>'id';
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,r->'snapshots'->entry_row.key,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row;
 end loop;

 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false));
  if nullif(v->>'workCode','') is not null then insert into public.pn2_registry_work_links values(uid,v->>'workCode',v->>'title',nullif(v->>'workTypeId','')) on conflict(workspace_id,work_code,title) do update set work_type_id=coalesce(excluded.work_type_id,public.pn2_registry_work_links.work_type_id);end if;
 end loop;

 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;

-- Keep the compatible full backup RPC; the operational screen does not need multi-MB audit diffs.
CREATE OR REPLACE FUNCTION public.pn2_load_active_workspace()
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET statement_timeout='15s' AS $active$
DECLARE doc jsonb;rev bigint;
BEGIN
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 IF doc IS NULL THEN RETURN NULL;END IF;
 RETURN (doc-'importHistory')||jsonb_build_object('revision',rev);
END $active$;
CREATE OR REPLACE FUNCTION public.pn2_load_import_history()
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' SET statement_timeout='15s' AS $history$
 SELECT jsonb_build_object('revision',revision,'importHistory',coalesce(document->'importHistory','[]'::jsonb)) FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid
$history$;
REVOKE ALL ON FUNCTION public.pn2_load_active_workspace() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pn2_load_import_history() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_active_workspace(),public.pn2_load_import_history() TO anon,authenticated;
NOTIFY pgrst,'reload schema';

-- Source: 20261015083628_scoped_workspace_patch.sql
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;new_locked boolean;existing jsonb;ext jsonb;extsum integer;expected_end date;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 report_list:=payload->'reports';project_list:=payload->'projects';
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(report_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select * from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=previous_entries->e.key;
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();

 -- Weekly and settings edits do not rebuild unchanged contracts, masters or historical entries.
 if old_doc is not null and not exists (
  select 1 from unnest(array['projects','contractRegistry','categories','years','yearCodes','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']) k where old_doc->k is distinct from payload->k
 ) then
  delete from public.pn2_entries where workspace_id=uid and report_id in (select key from jsonb_each(old_reports) where not new_reports ? key);
  delete from public.pn2_reports where workspace_id=uid and not new_reports ? id;
 for r in select value from jsonb_array_elements(report_list)loop
  if r=old_reports->(r->>'id') then continue;end if;
  delete from public.pn2_entries where workspace_id=uid and report_id=r->>'id';
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots',coalesce(r->>'funding','DOH')) on conflict(workspace_id,id) do update set fiscal_year=excluded.fiscal_year,start_date=excluded.start_date,end_date=excluded.end_date,reference_date=excluded.reference_date,locked=excluded.locked,imported=excluded.imported,title=excluded.title,payload=excluded.payload,funding_source=excluded.funding_source;
  update public.pn2_reports set funding_source=coalesce(r->>'funding','DOH') where workspace_id=uid and id=r->>'id';
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,r->'snapshots'->entry_row.key,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row;
 end loop;
  insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','บันทึกข้อมูล'));
  return jsonb_build_object('revision',new_rev);
 end if;
 delete from public.pn2_work_name_codes where workspace_id=uid;delete from public.pn2_contract_registry where workspace_id=uid;delete from public.pn2_registry_work_links where workspace_id=uid;
 -- Materialized relational records are refreshed in the SAME transaction.
 delete from public.pn2_entries where workspace_id=uid;delete from public.pn2_reports where workspace_id=uid;delete from public.pn2_extensions where workspace_id=uid;delete from public.pn2_contracts where workspace_id=uid;delete from public.pn2_categories where workspace_id=uid;delete from public.pn2_fiscal_years where workspace_id=uid;if old_doc->'contractors' is distinct from payload->'contractors' then delete from public.pn2_contractors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'contractors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'supervisors' is distinct from payload->'supervisors' then delete from public.pn2_supervisors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'supervisors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_work_names where workspace_id=uid;if old_doc->'workTypes' is distinct from payload->'workTypes' then delete from public.pn2_work_types existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workTypes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_funding_sources where workspace_id=uid;if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then delete from public.pn2_budget_accounts existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'workCodes' is distinct from payload->'workCodes' then delete from public.pn2_work_codes existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workCodes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}'));end loop;
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_supervisors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_supervisors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code',''));end loop;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}') on conflict do nothing;end loop;
 end loop;
 for p in select value from jsonb_array_elements(project_list)loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'));
  update public.pn2_contracts set registry_id=nullif(p->>'registryId',''),contractor_id=nullif(p->>'contractorId',''),supervisor_id=nullif(p->>'supervisorId',''),work_name_id=nullif(p->>'workNameId',''),work_type_id=nullif(p->>'workTypeId',''),funding_source=coalesce(p->>'funding','DOH') where workspace_id=uid and id=p->>'id';
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v);end loop;
 end loop;
 for r in select value from jsonb_array_elements(report_list)loop
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots',coalesce(r->>'funding','DOH'));
  update public.pn2_reports set funding_source=coalesce(r->>'funding','DOH') where workspace_id=uid and id=r->>'id';
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,r->'snapshots'->entry_row.key,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row;
 end loop;

 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false));
  if nullif(v->>'workCode','') is not null then insert into public.pn2_registry_work_links values(uid,v->>'workCode',v->>'title',nullif(v->>'workTypeId','')) on conflict(workspace_id,work_code,title) do update set work_type_id=coalesce(excluded.work_type_id,public.pn2_registry_work_links.work_type_id);end if;
 end loop;

 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;


CREATE OR REPLACE FUNCTION public.pn2_load_scope(requested_funding text DEFAULT NULL,requested_year integer DEFAULT NULL,requested_report text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET statement_timeout='15s' AS $scope$
DECLARE doc jsonb;rev bigint;yr integer;fund text;report_rows jsonb;chosen text;
BEGIN
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 IF doc IS NULL THEN RETURN NULL;END IF;
 yr:=requested_year;
 IF yr IS NULL OR NOT doc->'years' @> to_jsonb(ARRAY[yr]) THEN SELECT max((x->>'year')::integer) INTO yr FROM jsonb_array_elements(doc->'projects') x;END IF;
 yr:=coalesce(yr,(SELECT max(value::integer) FROM jsonb_array_elements_text(doc->'years')),2569);
 fund:=requested_funding;
 IF fund IS NULL OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'fundingSources') x WHERE x->>'id'=fund) THEN
  SELECT coalesce(x->>'funding','DOH') INTO fund FROM jsonb_array_elements(doc->'projects') x WHERE (x->>'year')::integer=yr ORDER BY (coalesce(x->>'funding','DOH')='DOH') DESC LIMIT 1;
 END IF;fund:=coalesce(fund,'DOH');
 SELECT x->>'id' INTO chosen FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(x,ord)
 WHERE coalesce(x->>'funding','DOH')=fund AND coalesce((x->>'year')::integer,(SELECT (value->>'year')::integer FROM jsonb_each(coalesce(x->'snapshots','{}')) LIMIT 1))=yr
 ORDER BY (x->>'id'=requested_report) DESC NULLS LAST,nullif(x->>'end','') DESC,ord LIMIT 1;
 SELECT coalesce(jsonb_agg(CASE WHEN x->>'id'=chosen THEN x ELSE
 (x-'entries'-'snapshots')||jsonb_build_object('entries',CASE WHEN report_year=yr AND report_funding=fund THEN x->'entries' ELSE '{}'::jsonb END,'snapshots','{}'::jsonb,'year',report_year,'funding',report_funding,'_unloaded',true,'_entryCount',jsonb_object_length_compat) END ORDER BY ord),'[]'::jsonb) INTO report_rows
 FROM (SELECT x,ord,coalesce((x->>'year')::integer,(SELECT (value->>'year')::integer FROM jsonb_each(coalesce(x->'snapshots','{}')) LIMIT 1)) AS report_year,
 coalesce(x->>'funding','DOH') AS report_funding,(SELECT count(*) FROM jsonb_object_keys(coalesce(x->'entries','{}'))) AS jsonb_object_length_compat
 FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(x,ord)) rows;
 RETURN (doc-'importHistory')||jsonb_build_object('reports',report_rows,'revision',rev,'loadedScope',jsonb_build_object('funding',fund,'year',yr,'reportId',chosen));
END $scope$;

CREATE OR REPLACE FUNCTION public.pn2_patch_workspace(changes jsonb,expected_revision bigint,action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='25s' AS $patch$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;k text;item jsonb;upserts jsonb;removed jsonb;merged jsonb;old_ids jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id=uid FOR UPDATE;
 IF rev IS NULL OR rev<>expected_revision THEN RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';END IF;
 IF jsonb_typeof(changes)<>'object' OR octet_length(changes::text)>30000000 THEN RAISE EXCEPTION 'รูปแบบข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
 IF coalesce(changes->'values','{}'::jsonb)='{}'::jsonb AND coalesce(changes->'collections','{}'::jsonb)='{}'::jsonb THEN RETURN jsonb_build_object('revision',rev);END IF;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'values','{}')) LOOP
  IF k<>ALL(ARRAY['settings','years','yearCodes','masterSequences','issues']) THEN RAISE EXCEPTION 'ช่องข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  IF k='settings' THEN doc:=jsonb_set(doc,ARRAY[k],coalesce(doc->k,'{}'::jsonb)||item);ELSE doc:=jsonb_set(doc,ARRAY[k],item);END IF;
 END LOOP;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'collections','{}')) LOOP
  IF k<>ALL(ARRAY['projects','reports','contractRegistry','categories','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']) THEN RAISE EXCEPTION 'ชุดข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  removed:=coalesce(item->'remove','[]');
  IF jsonb_typeof(removed)<>'array' OR jsonb_typeof(coalesce(item->'upsert','[]'))<>'array' THEN RAISE EXCEPTION 'รูปแบบรายการไม่ถูกต้อง';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x WHERE jsonb_typeof(x)<>'object' OR nullif(x->>'id','') IS NULL OR x ? '_unloaded') THEN RAISE EXCEPTION 'ข้อมูลรายงานยังโหลดไม่ครบหรือไม่มีรหัส';END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(coalesce(item->'upsert','[]')))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x) THEN RAISE EXCEPTION 'รหัสรายการซ้ำ';END IF;
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO upserts FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x;
  SELECT coalesce(jsonb_object_agg(x->>'id',true),'{}') INTO old_ids FROM jsonb_array_elements(coalesce(doc->k,'[]')) x;
  SELECT coalesce(jsonb_agg(coalesce(upserts->(x->>'id'),x) ORDER BY ord),'[]') INTO merged FROM jsonb_array_elements(coalesce(doc->k,'[]')) WITH ORDINALITY v(x,ord) WHERE NOT removed @> jsonb_build_array(x->>'id');
  SELECT coalesce(jsonb_agg(x ORDER BY ord),'[]')||merged INTO merged FROM jsonb_array_elements(coalesce(item->'upsert','[]')) WITH ORDINALITY v(x,ord) WHERE NOT old_ids ? (x->>'id');
  doc:=jsonb_set(doc,ARRAY[k],merged);
 END LOOP;
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'at',now(),'action',left(coalesce(action,'บันทึกข้อมูล'),300)))||coalesce(doc->'audit','[]'));
 RETURN public.pn2_save_workspace(doc,expected_revision);
END $patch$;
REVOKE ALL ON FUNCTION public.pn2_load_scope(text,integer,text),public.pn2_patch_workspace(jsonb,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_scope(text,integer,text),public.pn2_patch_workspace(jsonb,bigint,text) TO anon,authenticated;
NOTIFY pgrst,'reload schema';

-- Source: 20261015085440_optimize_patch_validation.sql
-- Restrict validation to server-merged delta reports; full saves retain full validation.
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;new_locked boolean;existing jsonb;ext jsonb;extsum integer;expected_end date;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 history_list:=payload->'reports';report_list:=history_list;project_list:=payload->'projects';
 delta_ids:=nullif(current_setting('pn2.delta_report_ids',true),'')::jsonb;
 if delta_ids is not null then select coalesce(jsonb_agg(x),'[]') into report_list from jsonb_array_elements(history_list) x where delta_ids @> jsonb_build_array(x->>'id');end if;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x where delta_ids is null or delta_ids @> jsonb_build_array(x->>'id');
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(history_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select * from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=previous_entries->e.key;
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();

 -- Weekly and settings edits do not rebuild unchanged contracts, masters or historical entries.
 if old_doc is not null and not exists (
  select 1 from unnest(array['projects','contractRegistry','categories','years','yearCodes','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']) k where old_doc->k is distinct from payload->k
 ) then
  delete from public.pn2_entries where workspace_id=uid and report_id in (select key from jsonb_each(old_reports) where not new_reports ? key);
  delete from public.pn2_reports where workspace_id=uid and id in (select key from jsonb_each(old_reports)) and not new_reports ? id;
 for r in select value from jsonb_array_elements(report_list)loop
  if r=old_reports->(r->>'id') then continue;end if;
  delete from public.pn2_entries where workspace_id=uid and report_id=r->>'id';
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots',coalesce(r->>'funding','DOH')) on conflict(workspace_id,id) do update set fiscal_year=excluded.fiscal_year,start_date=excluded.start_date,end_date=excluded.end_date,reference_date=excluded.reference_date,locked=excluded.locked,imported=excluded.imported,title=excluded.title,payload=excluded.payload,funding_source=excluded.funding_source;
  update public.pn2_reports set funding_source=coalesce(r->>'funding','DOH') where workspace_id=uid and id=r->>'id';
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,r->'snapshots'->entry_row.key,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row;
 end loop;
  insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','บันทึกข้อมูล'));
  return jsonb_build_object('revision',new_rev);
 end if;
 delete from public.pn2_work_name_codes where workspace_id=uid;delete from public.pn2_contract_registry where workspace_id=uid;delete from public.pn2_registry_work_links where workspace_id=uid;
 -- Materialized relational records are refreshed in the SAME transaction.
 delete from public.pn2_entries where workspace_id=uid;delete from public.pn2_reports where workspace_id=uid;delete from public.pn2_extensions where workspace_id=uid;delete from public.pn2_contracts where workspace_id=uid;delete from public.pn2_categories where workspace_id=uid;delete from public.pn2_fiscal_years where workspace_id=uid;if old_doc->'contractors' is distinct from payload->'contractors' then delete from public.pn2_contractors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'contractors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'supervisors' is distinct from payload->'supervisors' then delete from public.pn2_supervisors existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'supervisors','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_work_names where workspace_id=uid;if old_doc->'workTypes' is distinct from payload->'workTypes' then delete from public.pn2_work_types existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workTypes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;delete from public.pn2_funding_sources where workspace_id=uid;if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then delete from public.pn2_budget_accounts existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;if old_doc->'workCodes' is distinct from payload->'workCodes' then delete from public.pn2_work_codes existing where workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(payload->'workCodes','[]')) incoming_row where incoming_row->>'id'=existing.id); end if;
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}'));end loop;
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_supervisors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_supervisors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code',''));end loop;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name');end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}') on conflict do nothing;end loop;
 end loop;
 for p in select value from jsonb_array_elements(project_list)loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'));
  update public.pn2_contracts set registry_id=nullif(p->>'registryId',''),contractor_id=nullif(p->>'contractorId',''),supervisor_id=nullif(p->>'supervisorId',''),work_name_id=nullif(p->>'workNameId',''),work_type_id=nullif(p->>'workTypeId',''),funding_source=coalesce(p->>'funding','DOH') where workspace_id=uid and id=p->>'id';
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v);end loop;
 end loop;
 for r in select value from jsonb_array_elements(report_list)loop
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots',coalesce(r->>'funding','DOH'));
  update public.pn2_reports set funding_source=coalesce(r->>'funding','DOH') where workspace_id=uid and id=r->>'id';
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,r->'snapshots'->entry_row.key,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row;
 end loop;

 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false));
  if nullif(v->>'workCode','') is not null then insert into public.pn2_registry_work_links values(uid,v->>'workCode',v->>'title',nullif(v->>'workTypeId','')) on conflict(workspace_id,work_code,title) do update set work_type_id=coalesce(excluded.work_type_id,public.pn2_registry_work_links.work_type_id);end if;
 end loop;

 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;



CREATE OR REPLACE FUNCTION public.pn2_patch_workspace(changes jsonb,expected_revision bigint,action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='25s' AS $patch$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;k text;item jsonb;upserts jsonb;removed jsonb;merged jsonb;old_ids jsonb;prior_delta text;delta_ids jsonb;result jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id=uid FOR UPDATE;
 IF rev IS NULL OR rev<>expected_revision THEN RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';END IF;
 IF jsonb_typeof(changes)<>'object' OR octet_length(changes::text)>30000000 THEN RAISE EXCEPTION 'รูปแบบข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
 IF coalesce(changes->'values','{}'::jsonb)='{}'::jsonb AND coalesce(changes->'collections','{}'::jsonb)='{}'::jsonb THEN RETURN jsonb_build_object('revision',rev);END IF;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'values','{}')) LOOP
  IF k<>ALL(ARRAY['settings','years','yearCodes','masterSequences','issues']) THEN RAISE EXCEPTION 'ช่องข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  IF k='settings' THEN doc:=jsonb_set(doc,ARRAY[k],coalesce(doc->k,'{}'::jsonb)||item);ELSE doc:=jsonb_set(doc,ARRAY[k],item);END IF;
 END LOOP;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'collections','{}')) LOOP
  IF k<>ALL(ARRAY['projects','reports','contractRegistry','categories','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']) THEN RAISE EXCEPTION 'ชุดข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  removed:=coalesce(item->'remove','[]');
  IF jsonb_typeof(removed)<>'array' OR jsonb_typeof(coalesce(item->'upsert','[]'))<>'array' THEN RAISE EXCEPTION 'รูปแบบรายการไม่ถูกต้อง';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x WHERE jsonb_typeof(x)<>'object' OR nullif(x->>'id','') IS NULL OR x ? '_unloaded') THEN RAISE EXCEPTION 'ข้อมูลรายงานยังโหลดไม่ครบหรือไม่มีรหัส';END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(coalesce(item->'upsert','[]')))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x) THEN RAISE EXCEPTION 'รหัสรายการซ้ำ';END IF;
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO upserts FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x;
  SELECT coalesce(jsonb_object_agg(x->>'id',true),'{}') INTO old_ids FROM jsonb_array_elements(coalesce(doc->k,'[]')) x;
  SELECT coalesce(jsonb_agg(coalesce(upserts->(x->>'id'),x) ORDER BY ord),'[]') INTO merged FROM jsonb_array_elements(coalesce(doc->k,'[]')) WITH ORDINALITY v(x,ord) WHERE NOT removed @> jsonb_build_array(x->>'id');
  SELECT coalesce(jsonb_agg(x ORDER BY ord),'[]')||merged INTO merged FROM jsonb_array_elements(coalesce(item->'upsert','[]')) WITH ORDINALITY v(x,ord) WHERE NOT old_ids ? (x->>'id');
  doc:=jsonb_set(doc,ARRAY[k],merged);
 END LOOP;
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'at',now(),'action',left(coalesce(action,'บันทึกข้อมูล'),300)))||coalesce(doc->'audit','[]'));
 prior_delta:=current_setting('pn2.delta_report_ids',true);
 IF NOT EXISTS(SELECT 1 FROM jsonb_object_keys(coalesce(changes->'collections','{}')) key WHERE key<>'reports')
 AND NOT EXISTS(SELECT 1 FROM jsonb_object_keys(coalesce(changes->'values','{}')) key WHERE key<>ALL(ARRAY['settings','issues','masterSequences'])) THEN
  SELECT coalesce(jsonb_agg(id),'[]') INTO delta_ids FROM (SELECT x->>'id' AS id FROM jsonb_array_elements(coalesce(changes->'collections'->'reports'->'upsert','[]')) x UNION SELECT value FROM jsonb_array_elements_text(coalesce(changes->'collections'->'reports'->'remove','[]'))) ids;
  PERFORM set_config('pn2.delta_report_ids',delta_ids::text,true);
 END IF;
 result:=public.pn2_save_workspace(doc,expected_revision);
 PERFORM set_config('pn2.delta_report_ids',coalesce(prior_delta,''),true);
 RETURN result;
END $patch$;

NOTIFY pgrst,'reload schema';

-- Source: 20261015124953_compact_csv_import.sql
-- Compact audited CSV/XLSX import. Merge against authoritative full document inside the transaction; never transmit unloaded reports.
CREATE OR REPLACE FUNCTION public.pn2_import_changes(changes jsonb,expected_revision bigint,source jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='25s' AS $patch$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;k text;item jsonb;upserts jsonb;removed jsonb;merged jsonb;old_ids jsonb;result jsonb;audit_entry jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id=uid FOR UPDATE;
 IF rev IS NULL OR rev<>expected_revision THEN RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';END IF;
 IF jsonb_typeof(changes)<>'object' OR octet_length(changes::text)>30000000 THEN RAISE EXCEPTION 'รูปแบบข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
 IF coalesce(changes->'values','{}'::jsonb)='{}'::jsonb AND coalesce(changes->'collections','{}'::jsonb)='{}'::jsonb THEN RETURN jsonb_build_object('revision',rev);END IF;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'values','{}')) LOOP
  IF k<>ALL(ARRAY['settings','years','yearCodes','masterSequences','issues']) THEN RAISE EXCEPTION 'ช่องข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  IF k='settings' THEN doc:=jsonb_set(doc,ARRAY[k],coalesce(doc->k,'{}'::jsonb)||item);ELSE doc:=jsonb_set(doc,ARRAY[k],item);END IF;
 END LOOP;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'collections','{}')) LOOP
  IF k<>ALL(ARRAY['projects','reports','contractRegistry','categories','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']) THEN RAISE EXCEPTION 'ชุดข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  removed:=coalesce(item->'remove','[]');
  IF jsonb_typeof(removed)<>'array' OR jsonb_typeof(coalesce(item->'upsert','[]'))<>'array' THEN RAISE EXCEPTION 'รูปแบบรายการไม่ถูกต้อง';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x WHERE jsonb_typeof(x)<>'object' OR nullif(x->>'id','') IS NULL OR x ? '_unloaded') THEN RAISE EXCEPTION 'ข้อมูลรายงานยังโหลดไม่ครบหรือไม่มีรหัส';END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(coalesce(item->'upsert','[]')))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x) THEN RAISE EXCEPTION 'รหัสรายการซ้ำ';END IF;
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO upserts FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x;
  SELECT coalesce(jsonb_object_agg(x->>'id',true),'{}') INTO old_ids FROM jsonb_array_elements(coalesce(doc->k,'[]')) x;
  SELECT coalesce(jsonb_agg(coalesce(upserts->(x->>'id'),x) ORDER BY ord),'[]') INTO merged FROM jsonb_array_elements(coalesce(doc->k,'[]')) WITH ORDINALITY v(x,ord) WHERE NOT removed @> jsonb_build_array(x->>'id');
  SELECT coalesce(jsonb_agg(x ORDER BY ord),'[]')||merged INTO merged FROM jsonb_array_elements(coalesce(item->'upsert','[]')) WITH ORDINALITY v(x,ord) WHERE NOT old_ids ? (x->>'id');
  doc:=jsonb_set(doc,ARRAY[k],merged);
 END LOOP;
 IF source->>'format' NOT IN ('CSV','XLSX') OR source->>'format' IS NULL THEN RAISE EXCEPTION 'ใช้สำหรับ CSV หรือ XLSX เท่านั้น';END IF;
 audit_entry:=jsonb_build_object('id',gen_random_uuid(),'at',now(),'action','นำเข้าไฟล์ '||left(coalesce(source->>'fileName','CSV'),250));
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(audit_entry)||coalesce(doc->'audit','[]'));
 result:=public.pn2_import_workspace(doc,expected_revision,source);
 IF (result->>'revision')::bigint>rev THEN RETURN (result-'document')||jsonb_build_object('importRun',result->'document'->'importHistory'->0,'auditEntry',audit_entry);END IF;
 RETURN result-'document';
END $patch$;
REVOKE ALL ON FUNCTION public.pn2_import_changes(jsonb,bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_import_changes(jsonb,bigint,jsonb) TO anon,authenticated;
NOTIFY pgrst,'reload schema';

-- Source: 20261015171321_v8_storage_and_incremental_projection.sql
-- Incremental projections: keep primary/foreign keys, validate with the existing domain rules.
ALTER TABLE public.pn2_contractors ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE public.pn2_contractors ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
ALTER TABLE public.pn2_fiscal_years ALTER CONSTRAINT pn2_fiscal_years_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_categories ALTER CONSTRAINT pn2_categories_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contracts_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contracts_workspace_id_fiscal_year_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contracts_workspace_id_category_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_extensions ALTER CONSTRAINT pn2_extensions_workspace_id_contract_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_reports ALTER CONSTRAINT pn2_reports_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_entries ALTER CONSTRAINT pn2_entries_workspace_id_report_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_entries ALTER CONSTRAINT pn2_entries_workspace_id_contract_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contractors ALTER CONSTRAINT pn2_contractors_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_work_names ALTER CONSTRAINT pn2_work_names_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_funding_sources ALTER CONSTRAINT pn2_funding_sources_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contract_contractor_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contract_supervisor_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contract_workname_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contract_worktype_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_contract_registry_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_contract_registry_workspace_id_contractor_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_contract_registry_workspace_id_work_type_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_budget_accounts ALTER CONSTRAINT pn2_budget_accounts_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_work_codes ALTER CONSTRAINT pn2_work_codes_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_work_name_codes ALTER CONSTRAINT pn2_work_name_codes_workspace_id_work_name_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_work_name_codes ALTER CONSTRAINT pn2_work_name_codes_workspace_id_work_code_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_registry_year_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_registry_funding_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_registry_budget_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_registry_code_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_registry_job_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_registry_supervisor_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contract_registry ALTER CONSTRAINT pn2_registry_project_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contract_registry_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_work_names ALTER CONSTRAINT pn2_work_name_type_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contract_year_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_contracts ALTER CONSTRAINT pn2_contract_funding_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_reports ALTER CONSTRAINT pn2_report_year_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_reports ALTER CONSTRAINT pn2_report_funding_fk DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.pn2_report_amendments ALTER CONSTRAINT pn2_report_amendments_workspace_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
CREATE OR REPLACE FUNCTION public.pn2_delete_removed_projection(input_doc jsonb) RETURNS void LANGUAGE plpgsql SET search_path='' AS $del$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';
BEGIN
DELETE FROM public.pn2_contractors t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'contractors','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_supervisors t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'supervisors','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_work_types t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'workTypes','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_work_names t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'workNames','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_work_codes t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'workCodes','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_budget_accounts t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'budgetAccounts','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_categories t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'categories','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_funding_sources t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'fundingSources','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_contracts t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'projects','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_reports t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'reports','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_contract_registry t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'contractRegistry','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_fiscal_years t WHERE workspace_id=uid AND NOT input_doc->'years' @> to_jsonb(ARRAY[t.year]);
DELETE FROM public.pn2_entries t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(input_doc->'reports') r WHERE r->>'id'=t.report_id AND r->'entries' ? t.contract_id);
DELETE FROM public.pn2_extensions t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(input_doc->'projects') p CROSS JOIN LATERAL jsonb_array_elements(coalesce(p->'extensions','[]')) x WHERE x->>'id'=t.id);
DELETE FROM public.pn2_work_name_codes t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(input_doc->'workNames') w WHERE w->>'id'=t.work_name_id AND w->'codeIds' @> to_jsonb(ARRAY[t.work_code_id]));
DELETE FROM public.pn2_registry_work_links t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(input_doc->'contractRegistry') r WHERE r->>'workCode'=t.work_code AND r->>'title'=t.title);
END $del$;
REVOKE ALL ON FUNCTION public.pn2_delete_removed_projection(jsonb) FROM PUBLIC;
-- Restrict validation to server-merged delta reports; full saves retain full validation.
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;new_locked boolean;existing jsonb;ext jsonb;extsum integer;expected_end date;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 history_list:=payload->'reports';report_list:=history_list;project_list:=payload->'projects';
 delta_ids:=nullif(current_setting('pn2.delta_report_ids',true),'')::jsonb;
 if delta_ids is not null then select coalesce(jsonb_agg(x),'[]') into report_list from jsonb_array_elements(history_list) x where delta_ids @> jsonb_build_array(x->>'id');end if;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x where delta_ids is null or delta_ids @> jsonb_build_array(x->>'id');
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(history_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select * from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=previous_entries->e.key;
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();

 set constraints all deferred;
 perform public.pn2_delete_removed_projection(payload);
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}')) on conflict(workspace_id,year) do update set code=excluded.code where pn2_fiscal_years is distinct from excluded;end loop;
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name') on conflict(workspace_id,id) do update set name=excluded.name where pn2_categories is distinct from excluded;end loop;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_contractors is distinct from excluded;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_supervisors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_supervisors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_supervisors is distinct from excluded;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_types is distinct from excluded;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,type_id=excluded.type_id,archived=excluded.archived,code=excluded.code where pn2_work_names is distinct from excluded;end loop;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name') on conflict(workspace_id,id) do update set name=excluded.name where pn2_funding_sources is distinct from excluded;end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_budget_accounts is distinct from excluded;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_codes is distinct from excluded;end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}') on conflict do nothing;end loop;
 end loop;
 for p in select value from jsonb_array_elements(project_list)loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source,registry_id,contractor_id,supervisor_id,work_name_id,work_type_id) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'),nullif(p->>'registryId',''),nullif(p->>'contractorId',''),nullif(p->>'supervisorId',''),nullif(p->>'workNameId',''),nullif(p->>'workTypeId','')) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,category_id=excluded.category_id,title=excluded.title,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor=excluded.contractor,supervisor=excluded.supervisor,archived=excluded.archived,payload=excluded.payload,contractor_id=excluded.contractor_id,supervisor_id=excluded.supervisor_id,work_name_id=excluded.work_name_id,work_type_id=excluded.work_type_id,funding_source=excluded.funding_source,registry_id=excluded.registry_id where pn2_contracts is distinct from excluded;
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v) on conflict(workspace_id,id) do update set contract_id=excluded.contract_id,days=excluded.days,approval_reference=excluded.approval_reference,approved=excluded.approved,payload=excluded.payload where pn2_extensions is distinct from excluded;end loop;
 end loop;
 for r in select value from jsonb_array_elements(report_list)loop
  if r=old_reports->(r->>'id') then continue;end if;
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots'-'settingsSnapshot',coalesce(r->>'funding','DOH')) on conflict(workspace_id,id) do update set fiscal_year=excluded.fiscal_year,start_date=excluded.start_date,end_date=excluded.end_date,reference_date=excluded.reference_date,locked=excluded.locked,imported=excluded.imported,title=excluded.title,payload=excluded.payload,funding_source=excluded.funding_source where pn2_reports is distinct from excluded;
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
 end loop;

 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false)) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,funding_source=excluded.funding_source,title=excluded.title,work_code=excluded.work_code,budget_account=excluded.budget_account,signed_date=excluded.signed_date,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor_raw=excluded.contractor_raw,contractor_id=excluded.contractor_id,contractor_needs_review=excluded.contractor_needs_review,contract_value=excluded.contract_value,actual_cost=excluded.actual_cost,quantity=excluded.quantity,unit=excluded.unit,final_payment_date=excluded.final_payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date,work_type_id=excluded.work_type_id,project_id=excluded.project_id,payload=excluded.payload,budget_account_id=excluded.budget_account_id,work_code_id=excluded.work_code_id,work_name_id=excluded.work_name_id,supervisor_id=excluded.supervisor_id,archived=excluded.archived where pn2_contract_registry is distinct from excluded;
  if nullif(v->>'workCode','') is not null then insert into public.pn2_registry_work_links values(uid,v->>'workCode',v->>'title',nullif(v->>'workTypeId','')) on conflict(workspace_id,work_code,title) do update set work_type_id=excluded.work_type_id where pn2_registry_work_links is distinct from excluded;end if;
 end loop;

 update public.pn2_contractors c set address=coalesce(x->>'address',''),phone=coalesce(x->>'phone','') from jsonb_array_elements(payload->'contractors') x where c.workspace_id=uid and c.id=x->>'id' and row(c.address,c.phone) is distinct from row(coalesce(x->>'address',''),coalesce(x->>'phone',''));
 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;



-- Cold immutable snapshots and append-only import history are kept outside the hot document.
CREATE TABLE IF NOT EXISTS public.pn2_import_runs(workspace_id uuid NOT NULL,id text NOT NULL,ordinal bigint NOT NULL,payload jsonb NOT NULL,PRIMARY KEY(workspace_id,id));
CREATE TABLE IF NOT EXISTS public.pn2_report_snapshots(workspace_id uuid NOT NULL,report_id text NOT NULL,payload jsonb NOT NULL,PRIMARY KEY(workspace_id,report_id));
ALTER TABLE public.pn2_import_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pn2_report_snapshots ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.pn2_hydrate_document(doc jsonb,with_history boolean DEFAULT false) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $hydrate$
 SELECT CASE WHEN doc IS NULL THEN NULL ELSE
 (doc-'importHistory')||jsonb_build_object('reports',(SELECT coalesce(jsonb_agg((r-'_storedSnapshot')||coalesce(s.payload,'{}') ORDER BY ord),'[]') FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND s.report_id=r->>'id'))
 ||CASE WHEN with_history THEN jsonb_build_object('importHistory',coalesce(doc->'importHistory',(SELECT jsonb_agg(payload ORDER BY ordinal) FROM public.pn2_import_runs WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid),'[]')) ELSE '{}'::jsonb END END
$hydrate$;
REVOKE ALL ON FUNCTION public.pn2_hydrate_document(jsonb,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_hydrate_document(jsonb,boolean) TO anon,authenticated;
CREATE OR REPLACE FUNCTION public.pn2_compact_document() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $compact$
DECLARE reports jsonb;r jsonb;ord bigint;bits jsonb;
BEGIN
 IF NEW.document ? 'importHistory' THEN
  INSERT INTO public.pn2_import_runs(workspace_id,id,ordinal,payload)
  SELECT NEW.workspace_id,x->>'id',pos,x FROM jsonb_array_elements(NEW.document->'importHistory') WITH ORDINALITY v(x,pos) WHERE nullif(x->>'id','') IS NOT NULL
  ON CONFLICT(workspace_id,id) DO UPDATE SET ordinal=excluded.ordinal,payload=excluded.payload WHERE row(pn2_import_runs.ordinal,pn2_import_runs.payload) IS DISTINCT FROM row(excluded.ordinal,excluded.payload);
 END IF;
 reports:='[]';
 FOR r,ord IN SELECT x,pos FROM jsonb_array_elements(NEW.document->'reports') WITH ORDINALITY v(x,pos) LOOP
  bits:='{}';IF r ? 'snapshots' THEN bits:=bits||jsonb_build_object('snapshots',r->'snapshots');END IF;IF r ? 'settingsSnapshot' THEN bits:=bits||jsonb_build_object('settingsSnapshot',r->'settingsSnapshot');END IF;
  IF bits<>'{}' THEN INSERT INTO public.pn2_report_snapshots VALUES(NEW.workspace_id,r->>'id',bits) ON CONFLICT(workspace_id,report_id) DO UPDATE SET payload=excluded.payload WHERE pn2_report_snapshots.payload IS DISTINCT FROM excluded.payload;END IF;
  reports:=reports||jsonb_build_array((r-'snapshots'-'settingsSnapshot')||jsonb_build_object('_storedSnapshot',true));
 END LOOP;
 DELETE FROM public.pn2_report_snapshots s WHERE workspace_id=NEW.workspace_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(reports) z WHERE z->>'id'=s.report_id);
 NEW.document:=(NEW.document-'importHistory')||jsonb_build_object('reports',reports);RETURN NEW;
END $compact$;
REVOKE ALL ON FUNCTION public.pn2_compact_document() FROM PUBLIC;
CREATE TRIGGER pn2_compact_workspace BEFORE INSERT OR UPDATE OF document ON public.pn2_workspaces FOR EACH ROW EXECUTE FUNCTION public.pn2_compact_document();
-- Migrate the existing document without changing its revision or any user data.
UPDATE public.pn2_workspaces SET document=document;
-- Keep established validation and amendment logic; hydrate only inside RPCs that need it.
DO $adapt$
DECLARE sig text;body text;
BEGIN
 FOREACH sig IN ARRAY ARRAY['pn2_save_workspace(jsonb,bigint)','pn2_patch_workspace(jsonb,bigint,text)','pn2_import_changes(jsonb,bigint,jsonb)','pn2_amend_report(text,jsonb,bigint)','pn2_import_workspace(jsonb,bigint,jsonb)'] LOOP
  body:=pg_get_functiondef(('public.'||sig)::regprocedure);
  body:=regexp_replace(body,'select document,revision','select public.pn2_hydrate_document(document,false),revision','gi');
  -- JSON replacement remains fully audited; CSV records only the changed data, never repeated full history.
  IF sig='pn2_import_workspace(jsonb,bigint,jsonb)' THEN
   body:=replace(body,$old$old_doc,payload,diff);$old$,$new$jsonb_build_object('storageFormat','delta-v1','changes',diff),jsonb_build_object('storageFormat','delta-v1','run',run),diff);$new$);
   body:=replace(body,$old$coalesce(old_doc->'importHistory','[]'::jsonb)$old$,$new$coalesce((select jsonb_agg(ir.payload order by ir.ordinal) from public.pn2_import_runs ir where ir.workspace_id=uid),'[]'::jsonb)$new$);
  END IF;
  EXECUTE body;
 END LOOP;
END $adapt$;
CREATE OR REPLACE FUNCTION public.pn2_load_workspace() RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT public.pn2_hydrate_document(document,true)||jsonb_build_object('revision',revision) FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid$$;
CREATE OR REPLACE FUNCTION public.pn2_load_active_workspace() RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT public.pn2_hydrate_document(document,false)||jsonb_build_object('revision',revision) FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid$$;
CREATE OR REPLACE FUNCTION public.pn2_load_import_history() RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$SELECT jsonb_build_object('revision',revision,'importHistory',coalesce((SELECT jsonb_agg(payload ORDER BY ordinal) FROM public.pn2_import_runs WHERE workspace_id=w.workspace_id),'[]')) FROM public.pn2_workspaces w WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid$$;
-- Scope reads only one frozen snapshot; older metadata does not carry logo copies.
DO $scope$
DECLARE body text;
BEGIN
 body:=pg_get_functiondef('public.pn2_load_scope(text,integer,text)'::regprocedure);
 body:=replace(body,$old$WHEN x->>'id'=chosen THEN x ELSE$old$,$new$WHEN x->>'id'=chosen THEN (x-'_storedSnapshot')||coalesce((select payload from public.pn2_report_snapshots where workspace_id='00000000-0000-0000-0000-000000000001'::uuid and report_id=chosen),'{}'::jsonb) ELSE$new$);
 body:=replace(body,'SECURITY INVOKER','SECURITY DEFINER');EXECUTE body;
END $scope$;
NOTIFY pgrst,'reload schema';
-- Compact scope with the selected report, six recent entry sets and explicit prior carry context.
CREATE OR REPLACE FUNCTION public.pn2_load_scope(requested_funding text DEFAULT NULL,requested_year integer DEFAULT NULL,requested_report text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='15s' AS $scope8$
DECLARE doc jsonb;rev bigint;yr integer;fund text;chosen text;selected_start text;recent jsonb;report_rows jsonb;prior jsonb;latest jsonb;
BEGIN
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 IF doc IS NULL THEN RETURN NULL;END IF;
 yr:=requested_year;IF yr IS NULL OR NOT doc->'years' @> to_jsonb(ARRAY[yr]) THEN SELECT max((p->>'year')::integer) INTO yr FROM jsonb_array_elements(doc->'projects') p;END IF;
 yr:=coalesce(yr,2569);fund:=requested_funding;
 IF fund IS NULL OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'fundingSources') p WHERE p->>'id'=fund) THEN SELECT coalesce(p->>'funding','DOH') INTO fund FROM jsonb_array_elements(doc->'projects') p WHERE (p->>'year')::integer=yr ORDER BY (coalesce(p->>'funding','DOH')='DOH') DESC LIMIT 1;END IF;fund:=coalesce(fund,'DOH');
 SELECT r->>'id',r->>'start' INTO chosen,selected_start FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr ORDER BY (r->>'id'=requested_report) DESC NULLS LAST,nullif(r->>'end','') DESC NULLS LAST,ord LIMIT 1;
 SELECT coalesce(jsonb_agg(id),'[]') INTO recent FROM (SELECT r->>'id' id FROM jsonb_array_elements(doc->'reports') r WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr ORDER BY nullif(r->>'end','') DESC NULLS LAST LIMIT 6) t;
 SELECT coalesce(jsonb_object_agg(key,value),'{}') INTO prior FROM (SELECT DISTINCT ON(e.key) e.key,e.value FROM jsonb_array_elements(doc->'reports') r CROSS JOIN LATERAL jsonb_each(r->'entries') e WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr AND r->>'end'<selected_start ORDER BY e.key,r->>'end' DESC) t;
 SELECT coalesce(jsonb_object_agg(key,value),'{}') INTO latest FROM (SELECT DISTINCT ON(e.key) e.key,e.value FROM jsonb_array_elements(doc->'reports') r CROSS JOIN LATERAL jsonb_each(r->'entries') e WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr AND nullif(r->>'end','') IS NOT NULL ORDER BY e.key,r->>'end' DESC) t;
 SELECT coalesce(jsonb_agg(CASE WHEN r->>'id'=chosen THEN (r-'_storedSnapshot')||coalesce(s.payload,'{}') ELSE
 (r-'entries'-'snapshots'-'settingsSnapshot'-'_storedSnapshot')||jsonb_build_object('entries',CASE WHEN recent @> jsonb_build_array(r->>'id') THEN r->'entries' ELSE '{}'::jsonb END,'snapshots','{}'::jsonb,'_unloaded',true,'_entryCount',(SELECT count(*) FROM jsonb_object_keys(r->'entries')),'_missingPaymentDates',(SELECT coalesce(jsonb_agg(jsonb_build_array(e.key,e.value)),'[]') FROM jsonb_each(r->'entries') e WHERE e.value->>'payment'='เบิกจ่ายแล้ว' AND coalesce(e.value->>'paymentDate','')='')) END ORDER BY ord),'[]') INTO report_rows
 FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND s.report_id=r->>'id';
 RETURN (doc-'importHistory')||jsonb_build_object('reports',report_rows,'revision',rev,'loadedScope',jsonb_build_object('funding',fund,'year',yr,'reportId',chosen,'previousEntries',prior,'latestEntries',latest));
END $scope8$;
CREATE OR REPLACE FUNCTION public.pn2_load_report_detail(requested_report text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $detail$
 SELECT jsonb_build_object('revision',w.revision,'report',(r-'_storedSnapshot')||coalesce(s.payload,'{}')) FROM public.pn2_workspaces w CROSS JOIN LATERAL jsonb_array_elements(w.document->'reports') r LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id=w.workspace_id AND s.report_id=r->>'id' WHERE w.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND r->>'id'=requested_report
$detail$;
REVOKE ALL ON FUNCTION public.pn2_load_report_detail(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_report_detail(text) TO anon,authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS pn2_one_name_per_work_code ON public.pn2_work_name_codes(workspace_id,work_code_id);
NOTIFY pgrst,'reload schema';
CREATE OR REPLACE FUNCTION public.pn2_save_entry(report_id text,contract_id text,entry jsonb,changes jsonb,expected_revision bigint,action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='25s' AS $entry8$
DECLARE selected_report jsonb;patch jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('00000000-0000-0000-0000-000000000001',0));
 IF jsonb_typeof(entry)<>'object' OR octet_length(entry::text)>100000 THEN RAISE EXCEPTION 'รูปแบบข้อมูลผลงานไม่ถูกต้อง';END IF;
 SELECT (public.pn2_load_report_detail(report_id))->'report' INTO selected_report;
 IF selected_report IS NULL OR NOT selected_report->'entries' ? contract_id THEN RAISE EXCEPTION 'ไม่พบสัญญาในรายงาน';END IF;
 IF coalesce((selected_report->>'locked')::boolean,false) THEN RAISE EXCEPTION 'รายงานถูกปิดแล้ว ใช้แก้ไขรายงานย้อนหลัง';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(coalesce(changes->'collections','{}')) k WHERE k<>ALL(ARRAY['projects','contractRegistry'])) OR coalesce(changes->'values','{}')<>'{}' THEN RAISE EXCEPTION 'ชุดข้อมูลแก้ไขผลงานไม่ถูกต้อง';END IF;
 selected_report:=jsonb_set(selected_report,ARRAY['entries',contract_id],entry);
 patch:=coalesce(changes,'{}')||jsonb_build_object('collections',coalesce(changes->'collections','{}')||jsonb_build_object('reports',jsonb_build_object('upsert',jsonb_build_array(selected_report),'remove','[]'::jsonb)));
 RETURN public.pn2_patch_workspace(patch,expected_revision,action);
END $entry8$;
REVOKE ALL ON FUNCTION public.pn2_save_entry(text,text,jsonb,jsonb,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_save_entry(text,text,jsonb,jsonb,bigint,text) TO anon,authenticated;
NOTIFY pgrst,'reload schema';
DO $amend8$
DECLARE body text;
BEGIN
 body:=pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure);
 body:=replace(body,'result:=public.pn2_save_workspace(doc,expected_revision);',$new$perform set_config('pn2.delta_report_ids',(affected||jsonb_build_array(report_id))::text,true);result:=public.pn2_save_workspace(doc,expected_revision);perform set_config('pn2.delta_report_ids','',true);$new$);
 body:=replace(body,'select document into doc','select public.pn2_hydrate_document(document,false) into doc');EXECUTE body;
END $amend8$;
CREATE OR REPLACE FUNCTION public.pn2_amend_report_delta(report_id text,entries_patch jsonb,expected_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='25s' AS $amenddelta$
DECLARE before_doc jsonb;after_doc jsonb;result jsonb;updates jsonb;registry_updates jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('00000000-0000-0000-0000-000000000001',0));
 SELECT document INTO before_doc FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 result:=public.pn2_amend_report(report_id,entries_patch,expected_revision);after_doc:=result->'document';
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',n->>'id','metadata',n-'entries'-'snapshots'-'settingsSnapshot','entries',(SELECT coalesce(jsonb_object_agg(e.key,e.value),'{}') FROM jsonb_each(n->'entries') e WHERE e.value IS DISTINCT FROM o->'entries'->e.key))),'[]') INTO updates FROM jsonb_array_elements(after_doc->'reports') n JOIN jsonb_array_elements(before_doc->'reports') o ON n->>'id'=o->>'id' WHERE (n-'snapshots'-'settingsSnapshot'-'_storedSnapshot') IS DISTINCT FROM (o-'_storedSnapshot');
 SELECT coalesce(jsonb_agg(n),'[]') INTO registry_updates FROM jsonb_array_elements(after_doc->'contractRegistry') n LEFT JOIN jsonb_array_elements(before_doc->'contractRegistry') o ON n->>'id'=o->>'id' WHERE n IS DISTINCT FROM o;
 RETURN jsonb_build_object('revision',result->'revision','reports',updates,'registry',registry_updates,'amendment',after_doc->'amendments'->0,'auditEntry',after_doc->'audit'->0);
END $amenddelta$;
REVOKE ALL ON FUNCTION public.pn2_amend_report_delta(text,jsonb,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_amend_report_delta(text,jsonb,bigint) TO anon,authenticated;
NOTIFY pgrst,'reload schema';

-- Snapshot source has been preserved in pn2_report_snapshots; avoid a second mutable copy in entry projections.
UPDATE public.pn2_entries SET contract_snapshot=NULL WHERE contract_snapshot IS NOT NULL;
ALTER TABLE public.pn2_contractors ADD CONSTRAINT pn2_contractor_contact_lengths CHECK(length(address)<=2000 AND length(phone)<=80);

DO $labels8$
DECLARE body text;
BEGIN
 body:=pg_get_functiondef('public.pn2_import_workspace(jsonb,bigint,jsonb)'::regprocedure);
 body:=replace(body,'run:=jsonb_build_object(',$new$labels:=(select coalesce(jsonb_object_agg(e.key,e.value),'{}') from jsonb_each(labels) e where exists(select 1 from jsonb_array_elements(diff) d where e.key=ANY(string_to_array(d->>'path',' / '))));run:=jsonb_build_object($new$);EXECUTE body;
END $labels8$;
ALTER TABLE public.pn2_import_runs ADD CONSTRAINT pn2_import_runs_workspace_fk FOREIGN KEY(workspace_id) REFERENCES public.pn2_workspaces(workspace_id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.pn2_report_snapshots ADD CONSTRAINT pn2_report_snapshots_workspace_fk FOREIGN KEY(workspace_id) REFERENCES public.pn2_workspaces(workspace_id) DEFERRABLE INITIALLY DEFERRED;
CREATE OR REPLACE FUNCTION public.pn2_load_report_detail(requested_report text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $detail8$
 SELECT jsonb_build_object('revision',w.revision,'report',(r-'_storedSnapshot')||coalesce(s.payload,'{}'),'previousEntries',(SELECT coalesce(jsonb_object_agg(key,value),'{}') FROM (SELECT DISTINCT ON(e.key) e.key,e.value FROM jsonb_array_elements(w.document->'reports') p CROSS JOIN LATERAL jsonb_each(p->'entries') e WHERE coalesce(p->>'funding','DOH')=coalesce(r->>'funding','DOH') AND p->>'year'=r->>'year' AND p->>'end'<r->>'start' ORDER BY e.key,p->>'end' DESC) prior)) FROM public.pn2_workspaces w CROSS JOIN LATERAL jsonb_array_elements(w.document->'reports') r LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id=w.workspace_id AND s.report_id=r->>'id' WHERE w.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND r->>'id'=requested_report
$detail8$;
ALTER TABLE public.pn2_report_snapshots ADD CONSTRAINT pn2_report_snapshots_report_fk FOREIGN KEY(workspace_id,report_id) REFERENCES public.pn2_reports(workspace_id,id) DEFERRABLE INITIALLY DEFERRED;
NOTIFY pgrst,'reload schema';

-- Source: 20261015174440_optimize_hydrated_backup_loading.sql
-- Materialize each cold collection once and insert revision before attaching the large history.
CREATE OR REPLACE FUNCTION public.pn2_hydrate_document(doc jsonb,with_history boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $hydrate8$
DECLARE hydrated_reports jsonb;history_rows jsonb;result jsonb;
BEGIN
 IF doc IS NULL THEN RETURN NULL;END IF;
 SELECT coalesce(jsonb_agg((r-'_storedSnapshot')||coalesce(s.payload,'{}') ORDER BY ord),'[]') INTO hydrated_reports
 FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND s.report_id=r->>'id';
 result:=jsonb_set(doc-'importHistory','{reports}',hydrated_reports);
 IF with_history THEN
  history_rows:=doc->'importHistory';
  IF history_rows IS NULL THEN SELECT coalesce(jsonb_agg(ir.payload ORDER BY ir.ordinal),'[]') INTO history_rows FROM public.pn2_import_runs ir WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;END IF;
  result:=jsonb_set(result,'{importHistory}',history_rows);
 END IF;
 RETURN result;
END $hydrate8$;
CREATE OR REPLACE FUNCTION public.pn2_load_workspace() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET statement_timeout='25s' AS $load8$
DECLARE doc jsonb;rev bigint;
BEGIN
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 IF doc IS NULL THEN RETURN NULL;END IF;
 RETURN public.pn2_hydrate_document(jsonb_set(doc,'{revision}',to_jsonb(rev)),true);
END $load8$;
CREATE OR REPLACE FUNCTION public.pn2_load_active_workspace() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET statement_timeout='15s' AS $active8$
DECLARE doc jsonb;rev bigint;
BEGIN
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 IF doc IS NULL THEN RETURN NULL;END IF;
 RETURN public.pn2_hydrate_document(jsonb_set(doc,'{revision}',to_jsonb(rev)),false);
END $active8$;
ALTER FUNCTION public.pn2_load_import_history() SET statement_timeout='25s';
-- The frozen snapshot has one authoritative source; clear obsolete relational copies.
UPDATE public.pn2_reports SET payload=payload-'settingsSnapshot' WHERE payload ? 'settingsSnapshot';
NOTIFY pgrst,'reload schema';

-- Source: 20261015174753_minimize_scope_quality_metadata.sql
-- Quality counts need the contract identity, not every old note and percentage.
DO $quality8$
DECLARE body text;
BEGIN
 body:=pg_get_functiondef('public.pn2_load_scope(text,integer,text)'::regprocedure);
 body:=replace(body,'jsonb_build_array(e.key,e.value)',$new$jsonb_build_array(e.key,'{}'::jsonb)$new$);
 EXECUTE body;
END $quality8$;
NOTIFY pgrst,'reload schema';

-- Source: 20261015175551_skip_unchanged_projection_collections.sql
-- Skip unchanged collections and find deleted entry keys once rather than scanning every stored entry.
CREATE OR REPLACE FUNCTION public.pn2_delete_removed_projection(input_doc jsonb,previous_doc jsonb) RETURNS void LANGUAGE plpgsql SET search_path='' AS $delete8$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';
BEGIN
IF previous_doc->'contractors' IS DISTINCT FROM input_doc->'contractors' THEN DELETE FROM public.pn2_contractors t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'contractors','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'supervisors' IS DISTINCT FROM input_doc->'supervisors' THEN DELETE FROM public.pn2_supervisors t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'supervisors','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'workTypes' IS DISTINCT FROM input_doc->'workTypes' THEN DELETE FROM public.pn2_work_types t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'workTypes','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'workNames' IS DISTINCT FROM input_doc->'workNames' THEN DELETE FROM public.pn2_work_names t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'workNames','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'workCodes' IS DISTINCT FROM input_doc->'workCodes' THEN DELETE FROM public.pn2_work_codes t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'workCodes','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'budgetAccounts' IS DISTINCT FROM input_doc->'budgetAccounts' THEN DELETE FROM public.pn2_budget_accounts t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'budgetAccounts','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'categories' IS DISTINCT FROM input_doc->'categories' THEN DELETE FROM public.pn2_categories t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'categories','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'fundingSources' IS DISTINCT FROM input_doc->'fundingSources' THEN DELETE FROM public.pn2_funding_sources t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'fundingSources','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'projects' IS DISTINCT FROM input_doc->'projects' THEN DELETE FROM public.pn2_contracts t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'projects','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'reports' IS DISTINCT FROM input_doc->'reports' THEN DELETE FROM public.pn2_reports t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'reports','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'contractRegistry' IS DISTINCT FROM input_doc->'contractRegistry' THEN DELETE FROM public.pn2_contract_registry t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(input_doc->'contractRegistry','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'years' IS DISTINCT FROM input_doc->'years' THEN DELETE FROM public.pn2_fiscal_years t WHERE workspace_id=uid AND NOT input_doc->'years' @> to_jsonb(ARRAY[t.year]);END IF;
IF previous_doc->'reports' IS DISTINCT FROM input_doc->'reports' THEN
 WITH old_rows AS MATERIALIZED(SELECT r->>'id' id,r->'entries' entries FROM jsonb_array_elements(coalesce(previous_doc->'reports','[]')) r),
 new_rows AS MATERIALIZED(SELECT r->>'id' id,r->'entries' entries FROM jsonb_array_elements(input_doc->'reports') r),
 changed AS MATERIALIZED(SELECT o.id,o.entries AS old_entries,coalesce(n.entries,'{}') AS new_entries FROM old_rows o LEFT JOIN new_rows n ON o.id=n.id WHERE o.entries IS DISTINCT FROM n.entries),
 removed AS(SELECT c.id,k FROM changed c CROSS JOIN LATERAL jsonb_object_keys(c.old_entries) k WHERE NOT c.new_entries ? k)
 DELETE FROM public.pn2_entries t USING removed WHERE t.workspace_id=uid AND t.report_id=removed.id AND t.contract_id=removed.k;
END IF;
IF previous_doc->'projects' IS DISTINCT FROM input_doc->'projects' THEN DELETE FROM public.pn2_extensions t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(input_doc->'projects') p CROSS JOIN LATERAL jsonb_array_elements(coalesce(p->'extensions','[]')) x WHERE x->>'id'=t.id);END IF;
IF previous_doc->'workNames' IS DISTINCT FROM input_doc->'workNames' THEN DELETE FROM public.pn2_work_name_codes t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(input_doc->'workNames') w WHERE w->>'id'=t.work_name_id AND w->'codeIds' @> to_jsonb(ARRAY[t.work_code_id]));END IF;
IF previous_doc->'contractRegistry' IS DISTINCT FROM input_doc->'contractRegistry' THEN DELETE FROM public.pn2_registry_work_links t WHERE workspace_id=uid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(input_doc->'contractRegistry') r WHERE r->>'workCode'=t.work_code AND r->>'title'=t.title);END IF;
END $delete8$;
REVOKE ALL ON FUNCTION public.pn2_delete_removed_projection(jsonb,jsonb) FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;new_locked boolean;existing jsonb;ext jsonb;extsum integer;expected_end date;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select public.pn2_hydrate_document(document,false),revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 history_list:=payload->'reports';report_list:=history_list;project_list:=payload->'projects';
 delta_ids:=nullif(current_setting('pn2.delta_report_ids',true),'')::jsonb;
 if delta_ids is not null then select coalesce(jsonb_agg(x),'[]') into report_list from jsonb_array_elements(history_list) x where delta_ids @> jsonb_build_array(x->>'id');end if;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x where delta_ids is null or delta_ids @> jsonb_build_array(x->>'id');
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(history_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select * from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=previous_entries->e.key;
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();

 set constraints all deferred;
 perform public.pn2_delete_removed_projection(payload,old_doc);
 if old_doc->'years' is distinct from payload->'years' or old_doc->'yearCodes' is distinct from payload->'yearCodes' then
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}')) on conflict(workspace_id,year) do update set code=excluded.code where pn2_fiscal_years is distinct from excluded;end loop;
 end if;
 if old_doc->'categories' is distinct from payload->'categories' then
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name') on conflict(workspace_id,id) do update set name=excluded.name where pn2_categories is distinct from excluded;end loop;
 end if;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_contractors is distinct from excluded;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_supervisors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_supervisors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_supervisors is distinct from excluded;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_types is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,type_id=excluded.type_id,archived=excluded.archived,code=excluded.code where pn2_work_names is distinct from excluded;end loop;
 end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name') on conflict(workspace_id,id) do update set name=excluded.name where pn2_funding_sources is distinct from excluded;end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_budget_accounts is distinct from excluded;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_codes is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}') on conflict do nothing;end loop;
 end loop;
 end if;
 if old_doc->'projects' is distinct from payload->'projects' then
 for p in select value from jsonb_array_elements(project_list)loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source,registry_id,contractor_id,supervisor_id,work_name_id,work_type_id) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'),nullif(p->>'registryId',''),nullif(p->>'contractorId',''),nullif(p->>'supervisorId',''),nullif(p->>'workNameId',''),nullif(p->>'workTypeId','')) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,category_id=excluded.category_id,title=excluded.title,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor=excluded.contractor,supervisor=excluded.supervisor,archived=excluded.archived,payload=excluded.payload,contractor_id=excluded.contractor_id,supervisor_id=excluded.supervisor_id,work_name_id=excluded.work_name_id,work_type_id=excluded.work_type_id,funding_source=excluded.funding_source,registry_id=excluded.registry_id where pn2_contracts is distinct from excluded;
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v) on conflict(workspace_id,id) do update set contract_id=excluded.contract_id,days=excluded.days,approval_reference=excluded.approval_reference,approved=excluded.approved,payload=excluded.payload where pn2_extensions is distinct from excluded;end loop;
 end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list)loop
  if r=old_reports->(r->>'id') then continue;end if;
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots'-'settingsSnapshot',coalesce(r->>'funding','DOH')) on conflict(workspace_id,id) do update set fiscal_year=excluded.fiscal_year,start_date=excluded.start_date,end_date=excluded.end_date,reference_date=excluded.reference_date,locked=excluded.locked,imported=excluded.imported,title=excluded.title,payload=excluded.payload,funding_source=excluded.funding_source where pn2_reports is distinct from excluded;
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
 end loop;

 if old_doc->'contractRegistry' is distinct from payload->'contractRegistry' then
 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false)) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,funding_source=excluded.funding_source,title=excluded.title,work_code=excluded.work_code,budget_account=excluded.budget_account,signed_date=excluded.signed_date,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor_raw=excluded.contractor_raw,contractor_id=excluded.contractor_id,contractor_needs_review=excluded.contractor_needs_review,contract_value=excluded.contract_value,actual_cost=excluded.actual_cost,quantity=excluded.quantity,unit=excluded.unit,final_payment_date=excluded.final_payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date,work_type_id=excluded.work_type_id,project_id=excluded.project_id,payload=excluded.payload,budget_account_id=excluded.budget_account_id,work_code_id=excluded.work_code_id,work_name_id=excluded.work_name_id,supervisor_id=excluded.supervisor_id,archived=excluded.archived where pn2_contract_registry is distinct from excluded;
  if nullif(v->>'workCode','') is not null then insert into public.pn2_registry_work_links values(uid,v->>'workCode',v->>'title',nullif(v->>'workTypeId','')) on conflict(workspace_id,work_code,title) do update set work_type_id=excluded.work_type_id where pn2_registry_work_links is distinct from excluded;end if;
 end loop;

 end if;
 if old_doc->'contractors' is distinct from payload->'contractors' then
 update public.pn2_contractors c set address=coalesce(x->>'address',''),phone=coalesce(x->>'phone','') from jsonb_array_elements(payload->'contractors') x where c.workspace_id=uid and c.id=x->>'id' and row(c.address,c.phone) is distinct from row(coalesce(x->>'address',''),coalesce(x->>'phone',''));
 end if;
 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;




NOTIFY pgrst,'reload schema';

-- Compact imports append a single cold run without reassembling all prior history.
-- Compact audited CSV/XLSX import. Merge against authoritative full document inside the transaction; never transmit unloaded reports.
CREATE OR REPLACE FUNCTION public.pn2_import_changes(changes jsonb,expected_revision bigint,source jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='25s' AS $patch$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;before_doc jsonb;diff jsonb;labels jsonb;run jsonb;run_id uuid:=gen_random_uuid();prior_import text;prior_delta text;delta_ids jsonb;rev bigint;k text;item jsonb;upserts jsonb;removed jsonb;merged jsonb;old_ids jsonb;result jsonb;audit_entry jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 SELECT public.pn2_hydrate_document(document,false),revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id=uid FOR UPDATE;
 IF rev IS NULL OR rev<>expected_revision THEN RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';END IF;
 before_doc:=doc;
 IF jsonb_typeof(changes)<>'object' OR octet_length(changes::text)>30000000 THEN RAISE EXCEPTION 'รูปแบบข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
 IF coalesce(changes->'values','{}'::jsonb)='{}'::jsonb AND coalesce(changes->'collections','{}'::jsonb)='{}'::jsonb THEN RETURN jsonb_build_object('revision',rev);END IF;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'values','{}')) LOOP
  IF k<>ALL(ARRAY['settings','years','yearCodes','masterSequences','issues']) THEN RAISE EXCEPTION 'ช่องข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  IF k='settings' THEN doc:=jsonb_set(doc,ARRAY[k],coalesce(doc->k,'{}'::jsonb)||item);ELSE doc:=jsonb_set(doc,ARRAY[k],item);END IF;
 END LOOP;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'collections','{}')) LOOP
  IF k<>ALL(ARRAY['projects','reports','contractRegistry','categories','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']) THEN RAISE EXCEPTION 'ชุดข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  removed:=coalesce(item->'remove','[]');
  IF jsonb_typeof(removed)<>'array' OR jsonb_typeof(coalesce(item->'upsert','[]'))<>'array' THEN RAISE EXCEPTION 'รูปแบบรายการไม่ถูกต้อง';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x WHERE jsonb_typeof(x)<>'object' OR nullif(x->>'id','') IS NULL OR x ? '_unloaded') THEN RAISE EXCEPTION 'ข้อมูลรายงานยังโหลดไม่ครบหรือไม่มีรหัส';END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(coalesce(item->'upsert','[]')))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x) THEN RAISE EXCEPTION 'รหัสรายการซ้ำ';END IF;
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO upserts FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x;
  SELECT coalesce(jsonb_object_agg(x->>'id',true),'{}') INTO old_ids FROM jsonb_array_elements(coalesce(doc->k,'[]')) x;
  SELECT coalesce(jsonb_agg(coalesce(upserts->(x->>'id'),x) ORDER BY ord),'[]') INTO merged FROM jsonb_array_elements(coalesce(doc->k,'[]')) WITH ORDINALITY v(x,ord) WHERE NOT removed @> jsonb_build_array(x->>'id');
  SELECT coalesce(jsonb_agg(x ORDER BY ord),'[]')||merged INTO merged FROM jsonb_array_elements(coalesce(item->'upsert','[]')) WITH ORDINALITY v(x,ord) WHERE NOT old_ids ? (x->>'id');
  doc:=jsonb_set(doc,ARRAY[k],merged);
 END LOOP;
 IF source->>'format' NOT IN ('CSV','XLSX') OR source->>'format' IS NULL THEN RAISE EXCEPTION 'ใช้สำหรับ CSV หรือ XLSX เท่านั้น';END IF;
 audit_entry:=jsonb_build_object('id',gen_random_uuid(),'at',now(),'action','นำเข้าไฟล์ '||left(coalesce(source->>'fileName','CSV'),250));
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(audit_entry)||coalesce(doc->'audit','[]'));
 diff:=public.pn2_import_diff(before_doc,doc);
 IF jsonb_array_length(diff)=0 THEN RETURN jsonb_build_object('revision',rev);END IF;
 SELECT coalesce(jsonb_object_agg(x->>'id',coalesce(x->>'contract',x->>'title',x->>'name',x->>'id')),'{}') INTO labels
 FROM (SELECT x FROM jsonb_each(before_doc) e CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e.value)='array' THEN e.value ELSE '[]' END) x WHERE x ? 'id' UNION ALL SELECT x FROM jsonb_each(doc) e CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e.value)='array' THEN e.value ELSE '[]' END) x WHERE x ? 'id') names
 WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(diff) d WHERE x->>'id'=ANY(string_to_array(d->>'path',' / ')));
 run:=jsonb_build_object('id',run_id,'labels',labels,'at',now(),'fileName',left(coalesce(source->>'fileName','CSV'),250),'format',source->>'format','changes',diff);
 INSERT INTO public.pn2_import_runs(workspace_id,id,ordinal,payload) SELECT uid,run_id::text,coalesce(min(ordinal),0)-1,run FROM public.pn2_import_runs WHERE workspace_id=uid;
 INSERT INTO public.pn2_import_archives(id,workspace_id,file_name,format,before_document,after_document,changes) VALUES(run_id,uid,run->>'fileName',run->>'format',jsonb_build_object('storageFormat','delta-v1','changes',diff),jsonb_build_object('storageFormat','delta-v1','run',run),diff);
 SELECT coalesce(jsonb_agg(id),'[]') INTO delta_ids FROM (SELECT x->>'id' id FROM jsonb_array_elements(coalesce(changes->'collections'->'reports'->'upsert','[]')) x UNION SELECT value FROM jsonb_array_elements_text(coalesce(changes->'collections'->'reports'->'remove','[]'))) changed_reports;
 prior_import:=current_setting('pn2.importing',true);prior_delta:=current_setting('pn2.delta_report_ids',true);
 PERFORM set_config('pn2.importing','yes',true);PERFORM set_config('pn2.delta_report_ids',delta_ids::text,true);
 result:=public.pn2_save_workspace(doc,expected_revision);
 PERFORM set_config('pn2.importing',coalesce(prior_import,''),true);PERFORM set_config('pn2.delta_report_ids',coalesce(prior_delta,''),true);
 RETURN result||jsonb_build_object('importRun',run,'auditEntry',audit_entry);
END $patch$;

NOTIFY pgrst,'reload schema';
-- Compact the report array in one aggregate, avoiding repeated growth/copies in a PL/pgSQL loop.
CREATE OR REPLACE FUNCTION public.pn2_compact_document() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $compactset8$
DECLARE reports jsonb;report_ids jsonb;
BEGIN
 IF NEW.document ? 'importHistory' THEN
  INSERT INTO public.pn2_import_runs(workspace_id,id,ordinal,payload)
  SELECT NEW.workspace_id,x->>'id',pos,x FROM jsonb_array_elements(NEW.document->'importHistory') WITH ORDINALITY v(x,pos) WHERE nullif(x->>'id','') IS NOT NULL
  ON CONFLICT(workspace_id,id) DO UPDATE SET ordinal=excluded.ordinal,payload=excluded.payload WHERE row(pn2_import_runs.ordinal,pn2_import_runs.payload) IS DISTINCT FROM row(excluded.ordinal,excluded.payload);
 END IF;
 INSERT INTO public.pn2_report_snapshots(workspace_id,report_id,payload)
 SELECT NEW.workspace_id,r->>'id',CASE WHEN r ? 'snapshots' THEN jsonb_build_object('snapshots',r->'snapshots') ELSE '{}'::jsonb END || CASE WHEN r ? 'settingsSnapshot' THEN jsonb_build_object('settingsSnapshot',r->'settingsSnapshot') ELSE '{}'::jsonb END
 FROM jsonb_array_elements(NEW.document->'reports') r WHERE r ? 'snapshots' OR r ? 'settingsSnapshot'
 ON CONFLICT(workspace_id,report_id) DO UPDATE SET payload=excluded.payload WHERE pn2_report_snapshots.payload IS DISTINCT FROM excluded.payload;
 SELECT coalesce(jsonb_agg((r-'snapshots'-'settingsSnapshot')||jsonb_build_object('_storedSnapshot',true) ORDER BY ord),'[]'),coalesce(jsonb_object_agg(r->>'id',true),'{}') INTO reports,report_ids FROM jsonb_array_elements(NEW.document->'reports') WITH ORDINALITY v(r,ord);
 DELETE FROM public.pn2_report_snapshots s WHERE workspace_id=NEW.workspace_id AND NOT report_ids ? s.report_id;
 NEW.document:=(NEW.document-'importHistory')||jsonb_build_object('reports',reports);RETURN NEW;
END $compactset8$;
NOTIFY pgrst,'reload schema';

-- Source: 20261016070159_v9_activity_and_report_actions.sql
-- Append-only activity events use the existing cold history store and shared-workspace access model.
CREATE OR REPLACE FUNCTION public.pn2_record_activity(event jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='10s' AS $$
DECLARE workspace uuid:='00000000-0000-0000-0000-000000000001';eid text;run jsonb;
BEGIN
 IF jsonb_typeof(event)<>'object' OR nullif(event->>'id','') IS NULL OR nullif(event->>'action','') IS NULL OR octet_length(event::text)>2000000 THEN RAISE EXCEPTION 'รูปแบบประวัติไม่ถูกต้อง';END IF;
 eid:=event->>'id';IF length(eid)>200 THEN RAISE EXCEPTION 'รหัสประวัติยาวเกินกำหนด';END IF;
 IF jsonb_typeof(coalesce(event->'changes','[]'))<>'array' THEN RAISE EXCEPTION 'รายละเอียดประวัติต้องเป็นรายการ';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(workspace::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.pn2_workspaces WHERE workspace_id=workspace) THEN RAISE EXCEPTION 'ยังไม่มีพื้นที่ข้อมูล';END IF;
 run:=jsonb_build_object('id',eid,'at',now(),'occurredAt',event->>'at','fileName',left(event->>'action',300),'format','ACTIVITY','labels',coalesce(event->'labels','{}'),'details',coalesce(event->'details','{}'),'changes',CASE WHEN jsonb_array_length(coalesce(event->'changes','[]'))>0 THEN event->'changes' ELSE jsonb_build_array(jsonb_build_object('path','การดำเนินการ','kind','activity','before',null,'after',coalesce(event->'details','{}'))) END);
 INSERT INTO public.pn2_import_runs(workspace_id,id,ordinal,payload) SELECT workspace,eid,coalesce(min(ordinal),0)-1,run FROM public.pn2_import_runs WHERE workspace_id=workspace ON CONFLICT(workspace_id,id) DO NOTHING;
 SELECT payload INTO run FROM public.pn2_import_runs WHERE workspace_id=workspace AND id=eid;
 RETURN run||jsonb_build_object('recorded',true);
END $$;
REVOKE ALL ON FUNCTION public.pn2_record_activity(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_record_activity(jsonb) TO anon,authenticated;
NOTIFY pgrst,'reload schema';

-- Source: 20261016173905_plannet_registry_relations.sql
-- Additive Plannet projections. Existing registry, report IDs and snapshots remain authoritative.
CREATE UNIQUE INDEX IF NOT EXISTS pn2_registry_source_identity
 ON public.pn2_contract_registry(workspace_id,fiscal_year,funding_source,(nullif(btrim(payload->>'sourceId'),'')))
 WHERE nullif(btrim(payload->>'sourceId'),'') IS NOT NULL;
CREATE TABLE IF NOT EXISTS public.pn2_registry_segments(
 workspace_id uuid NOT NULL,registry_id text NOT NULL,ordinal integer NOT NULL CHECK(ordinal>0),
 road_no text,control_section text,section_name text,km_start text,km_end text,direction text,note text,
 PRIMARY KEY(workspace_id,registry_id,ordinal),
 FOREIGN KEY(workspace_id,registry_id) REFERENCES public.pn2_contract_registry(workspace_id,id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE IF NOT EXISTS public.pn2_registry_personnel(
 workspace_id uuid NOT NULL,registry_id text NOT NULL,person_id text NOT NULL,
 role text NOT NULL CHECK(role IN('inspection','supervision')),ordinal integer NOT NULL CHECK(ordinal>0),
 PRIMARY KEY(workspace_id,registry_id,role,person_id),UNIQUE(workspace_id,registry_id,role,ordinal),
 FOREIGN KEY(workspace_id,registry_id) REFERENCES public.pn2_contract_registry(workspace_id,id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(workspace_id,person_id) REFERENCES public.pn2_supervisors(workspace_id,id) DEFERRABLE INITIALLY DEFERRED
);
ALTER TABLE public.pn2_registry_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pn2_registry_personnel ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.pn2_sync_registry_relations()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.payload->'segments' IS NOT DISTINCT FROM NEW.payload->'segments'
  AND OLD.payload->'committeeIds' IS NOT DISTINCT FROM NEW.payload->'committeeIds'
  AND OLD.payload->'supervisorIds' IS NOT DISTINCT FROM NEW.payload->'supervisorIds' THEN RETURN NEW;END IF;
 IF jsonb_typeof(coalesce(NEW.payload->'segments','[]'))<>'array' OR jsonb_typeof(coalesce(NEW.payload->'committeeIds','[]'))<>'array' OR jsonb_typeof(coalesce(NEW.payload->'supervisorIds','[]'))<>'array' THEN RAISE EXCEPTION 'ช่วงทางและบุคลากรต้องเป็นรายการ';END IF;
 DELETE FROM public.pn2_registry_segments WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id;
 INSERT INTO public.pn2_registry_segments SELECT NEW.workspace_id,NEW.id,ord::integer,x->>'routeNumber',x->>'controlSection',x->>'sectionName',x->>'kmStart',x->>'kmEnd',x->>'direction',x->>'routeNote' FROM jsonb_array_elements(coalesce(NEW.payload->'segments','[]')) WITH ORDINALITY a(x,ord);
 DELETE FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id;
 INSERT INTO public.pn2_registry_personnel SELECT NEW.workspace_id,NEW.id,x#>>'{}','inspection',ord::integer FROM jsonb_array_elements(coalesce(NEW.payload->'committeeIds','[]')) WITH ORDINALITY a(x,ord);
 INSERT INTO public.pn2_registry_personnel SELECT NEW.workspace_id,NEW.id,x#>>'{}','supervision',ord::integer FROM jsonb_array_elements(coalesce(NEW.payload->'supervisorIds','[]')) WITH ORDINALITY a(x,ord);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pn2_sync_registry_relations() FROM PUBLIC;
DROP TRIGGER IF EXISTS pn2_registry_relations ON public.pn2_contract_registry;
CREATE TRIGGER pn2_registry_relations AFTER INSERT OR UPDATE OF payload ON public.pn2_contract_registry FOR EACH ROW EXECUTE FUNCTION public.pn2_sync_registry_relations();

-- One payment note formatter retains explicit free-text remarks across all exports.
CREATE OR REPLACE FUNCTION public.pn2_format_paid_note(note text,paid_date date)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $note$
 SELECT format('เบิกจ่ายแล้ว วันที่ %s %s %s',extract(day from paid_date)::integer,(array['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'])[extract(month from paid_date)::integer],extract(year from paid_date)::integer+543)||CASE WHEN btrim(regexp_replace(coalesce(note,''),'^เบิกจ่ายแล้ว วันที่ [^·]*(·[[:space:]]*)?',''))<>'' THEN ' · '||btrim(regexp_replace(coalesce(note,''),'^เบิกจ่ายแล้ว วันที่ [^·]*(·[[:space:]]*)?','')) ELSE '' END;
$note$;
REVOKE ALL ON FUNCTION public.pn2_format_paid_note(text,date) FROM PUBLIC;
-- Extend the installed amendment function in place, preserving cold-data hydration and compact delta flags.
DO $v10$ DECLARE body text; BEGIN
 body:=pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure);
 IF position($old$|| case when change.value ? 'paymentDate' then jsonb_build_object('finalPaymentDate',coalesce(e->>'paymentDate','')) else '{}'::jsonb end$old$ IN body)=0 THEN RAISE EXCEPTION 'Missing amendment lifecycle anchor';END IF;
 body:=replace(body,$noteold$e:=jsonb_set(e,'{note}',to_jsonb(format('เบิกจ่ายแล้ว วันที่ %s %s %s',extract(day from (e->>'paymentDate')::date)::integer,(array['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'])[extract(month from (e->>'paymentDate')::date)::integer],extract(year from (e->>'paymentDate')::date)::integer+543)));$noteold$,$notenew$e:=jsonb_set(e,'{note}',to_jsonb(public.pn2_format_paid_note(e->>'note',(e->>'paymentDate')::date)));$notenew$);
 body:=replace(body,$old$|| case when change.value ? 'paymentDate' then jsonb_build_object('finalPaymentDate',coalesce(e->>'paymentDate','')) else '{}'::jsonb end$old$,$new$|| case when change.value ? 'paymentDate' then jsonb_build_object('finalPaymentDate',coalesce(e->>'paymentDate','')) else '{}'::jsonb end
    || case when (change.value ? 'note' OR (change.value ? 'paymentDate' AND e->>'payment'='เบิกจ่ายแล้ว')) AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'reports') newer WHERE newer->>'end'>r->>'end' AND newer->'entries' ? change.key) THEN jsonb_build_object('note',coalesce(e->>'note','')) ELSE '{}'::jsonb END
    || case when change.value ? 'payment' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'reports') newer WHERE newer->>'end'>r->>'end' AND newer->'entries' ? change.key) THEN jsonb_build_object('payment',coalesce(e->>'payment',''),'sourceStatus',CASE WHEN e->>'payment'='เบิกจ่ายแล้ว' THEN 'แล้วเสร็จ' ELSE '' END) ELSE '{}'::jsonb END$new$);EXECUTE body;
END $v10$;
NOTIFY pgrst,'reload schema';

-- Source: 20261017091813_personnel_assignments_and_road_catalog.sql
-- Reusable road identity and per-contract personnel positions/duties. No authentication changes.
ALTER TABLE public.pn2_registry_personnel ADD COLUMN IF NOT EXISTS position_name text NOT NULL DEFAULT '';
ALTER TABLE public.pn2_registry_personnel ADD COLUMN IF NOT EXISTS duty text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS pn2_registry_personnel_person_idx ON public.pn2_registry_personnel(workspace_id,person_id);
CREATE TABLE IF NOT EXISTS public.pn2_road_sections(
 workspace_id uuid NOT NULL REFERENCES public.pn2_workspaces(workspace_id) ON DELETE CASCADE,
 id text NOT NULL,road_no text NOT NULL DEFAULT '',control_section text NOT NULL DEFAULT '',section_name text NOT NULL DEFAULT '',
 PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,road_no,control_section,section_name)
);
ALTER TABLE public.pn2_road_sections ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.pn2_sync_road_catalog() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.document#>'{settings,roadSections}' IS NOT DISTINCT FROM NEW.document#>'{settings,roadSections}' THEN RETURN NEW;END IF;
 IF jsonb_typeof(coalesce(NEW.document#>'{settings,roadSections}','[]'))<>'array' THEN RAISE EXCEPTION 'ทะเบียนสายทางต้องเป็นรายการ';END IF;
 INSERT INTO public.pn2_road_sections(workspace_id,id,road_no,control_section,section_name)
 SELECT NEW.workspace_id,x->>'id',coalesce(x->>'routeNumber',''),coalesce(x->>'controlSection',''),coalesce(x->>'sectionName','') FROM jsonb_array_elements(coalesce(NEW.document#>'{settings,roadSections}','[]')) x
 ON CONFLICT(workspace_id,id) DO UPDATE SET road_no=excluded.road_no,control_section=excluded.control_section,section_name=excluded.section_name WHERE (pn2_road_sections.road_no,pn2_road_sections.control_section,pn2_road_sections.section_name) IS DISTINCT FROM (excluded.road_no,excluded.control_section,excluded.section_name);
 DELETE FROM public.pn2_road_sections t WHERE workspace_id=NEW.workspace_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(NEW.document#>'{settings,roadSections}','[]')) x WHERE x->>'id'=t.id);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pn2_sync_road_catalog() FROM PUBLIC;
CREATE TRIGGER pn2_road_catalog AFTER INSERT OR UPDATE OF document ON public.pn2_workspaces FOR EACH ROW EXECUTE FUNCTION public.pn2_sync_road_catalog();
CREATE OR REPLACE FUNCTION public.pn2_sync_registry_relations()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb;expected jsonb;group_key text;BEGIN
 IF TG_OP='UPDATE' AND OLD.payload->'segments' IS NOT DISTINCT FROM NEW.payload->'segments' AND OLD.payload->'committeeIds' IS NOT DISTINCT FROM NEW.payload->'committeeIds' AND OLD.payload->'supervisorIds' IS NOT DISTINCT FROM NEW.payload->'supervisorIds' AND OLD.payload->'personnelAssignments' IS NOT DISTINCT FROM NEW.payload->'personnelAssignments' THEN RETURN NEW;END IF;
 IF jsonb_typeof(coalesce(NEW.payload->'segments','[]'))<>'array' OR jsonb_typeof(coalesce(NEW.payload->'committeeIds','[]'))<>'array' OR jsonb_typeof(coalesce(NEW.payload->'supervisorIds','[]'))<>'array' THEN RAISE EXCEPTION 'ช่วงทางและบุคลากรต้องเป็นรายการ';END IF;
 DELETE FROM public.pn2_registry_segments WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id;
 INSERT INTO public.pn2_registry_segments SELECT NEW.workspace_id,NEW.id,ord::integer,x->>'routeNumber',x->>'controlSection',x->>'sectionName',x->>'kmStart',x->>'kmEnd',x->>'direction',x->>'routeNote' FROM jsonb_array_elements(coalesce(NEW.payload->'segments','[]')) WITH ORDINALITY a(x,ord);
 DELETE FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id;
 IF NEW.payload ? 'personnelAssignments' THEN
  IF jsonb_typeof(NEW.payload->'personnelAssignments')<>'array' THEN RAISE EXCEPTION 'รูปแบบบุคลากรไม่ถูกต้อง';END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.payload->'personnelAssignments') LOOP
   IF item->>'group' NOT IN('inspection','supervision') OR nullif(item->>'personId','') IS NULL OR coalesce(item->>'ordinal','') !~ '^[1-9][0-9]*$' THEN RAISE EXCEPTION 'ประเภท คีย์ หรือลำดับบุคลากรไม่ถูกต้อง';END IF;
   IF (item->>'group'='inspection' AND item->>'duty' NOT IN('ประธาน','กรรมการ')) OR (item->>'group'='supervision' AND item->>'duty' NOT IN('ผู้ควบคุมงาน','ผู้ช่วยผู้ควบคุมงาน')) OR item->>'duty' IS NULL THEN RAISE EXCEPTION 'บทบาทบุคลากรไม่ถูกต้อง';END IF;
   INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,position_name,duty) VALUES(NEW.workspace_id,NEW.id,item->>'personId',item->>'group',(item->>'ordinal')::integer,coalesce(item->>'position',''),item->>'duty');
  END LOOP;
  FOREACH group_key IN ARRAY ARRAY['inspection','supervision'] LOOP
   SELECT coalesce(jsonb_agg(person_id ORDER BY ordinal),'[]') INTO expected FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id AND role=group_key;
   IF expected IS DISTINCT FROM coalesce(NEW.payload->(CASE WHEN group_key='inspection' THEN 'committeeIds' ELSE 'supervisorIds' END),'[]') THEN RAISE EXCEPTION 'รายการบุคลากรและคีย์อ้างอิงไม่ตรงกัน';END IF;
   IF jsonb_array_length(expected)>0 AND (SELECT count(*) FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id AND role=group_key AND duty=CASE WHEN group_key='inspection' THEN 'ประธาน' ELSE 'ผู้ควบคุมงาน' END)<>1 THEN RAISE EXCEPTION 'ต้องมีประธานหรือผู้ควบคุมงานหลักเพียงหนึ่งคนต่อกลุ่ม';END IF;
  END LOOP;
 ELSE
  INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,duty) SELECT NEW.workspace_id,NEW.id,x#>>'{}','inspection',ord::integer,CASE WHEN ord=1 THEN 'ประธาน' ELSE 'กรรมการ' END FROM jsonb_array_elements(coalesce(NEW.payload->'committeeIds','[]')) WITH ORDINALITY a(x,ord);
  INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,duty) SELECT NEW.workspace_id,NEW.id,x#>>'{}','supervision',ord::integer,CASE WHEN ord=1 THEN 'ผู้ควบคุมงาน' ELSE 'ผู้ช่วยผู้ควบคุมงาน' END FROM jsonb_array_elements(coalesce(NEW.payload->'supervisorIds','[]')) WITH ORDINALITY a(x,ord);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pn2_sync_registry_relations() FROM PUBLIC;
-- Set legacy duty values without changing source documents, identities or report snapshots.
UPDATE public.pn2_registry_personnel SET duty=CASE WHEN role='inspection' THEN CASE WHEN ordinal=1 THEN 'ประธาน' ELSE 'กรรมการ' END ELSE CASE WHEN ordinal=1 THEN 'ผู้ควบคุมงาน' ELSE 'ผู้ช่วยผู้ควบคุมงาน' END END WHERE duty='';
NOTIFY pgrst,'reload schema';

-- Source: 20261017231300_scoped_registry_reads_and_delta_validation.sql
-- Smaller ordinary reads; historical backup/import APIs remain complete.
DO $migration$
DECLARE body text;
BEGIN
 body:=pg_get_functiondef('public.pn2_load_scope(text,integer,text)'::regprocedure);
 IF position('''projects'',(SELECT' in body)=0 THEN
  body:=replace(body,'''reports'',report_rows,', $scope$'projects',(SELECT coalesce(jsonb_agg(p),'[]'::jsonb) FROM jsonb_array_elements(doc->'projects') p WHERE (p->>'year')::integer=yr AND coalesce(p->>'funding','DOH')=fund),'contractRegistry',(SELECT coalesce(jsonb_agg(p),'[]'::jsonb) FROM jsonb_array_elements(coalesce(doc->'contractRegistry','[]')) p WHERE (p->>'year')::integer=yr AND coalesce(p->>'funding','DOH')=fund),'reports',report_rows,$scope$);
  EXECUTE body;
 END IF;
 -- Report validation still covers every explicitly updated/removed report, and
 -- JSON replacement continues through the full validation path. Global project
 -- validation, FK protection, revision lock and audited lifecycle remain intact.
 body:=pg_get_functiondef('public.pn2_patch_workspace(jsonb,bigint,text)'::regprocedure);
 body:=regexp_replace(body,'IF NOT EXISTS\(SELECT 1 FROM jsonb_object_keys\(coalesce\(changes->''collections'',''\{\}''\)\) key WHERE key<>''reports''\)\s+AND NOT EXISTS\(SELECT 1 FROM jsonb_object_keys\(coalesce\(changes->''values'',''\{\}''\)\) key WHERE key<>ALL\(ARRAY\[''settings'',''issues'',''masterSequences''\]\)\) THEN','IF true THEN');
 EXECUTE body;
 -- Keep the carried baseline after authorized old-report pruning.
 body:=pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure);
 IF position('reportBaselines' in body)=0 THEN
  body:=replace(body,'prev:=previous_entries->e.key;', 'prev:=coalesce(previous_entries->e.key,payload->''settings''->''reportBaselines''->(r->>''id'')->e.key);');
  EXECUTE body;
 END IF;
 body:=pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure);
 body:=replace(body,'prior:=coalesce(prior,0);','prior:=coalesce(prior,(doc->''settings''->''reportBaselines''->report_id->change.key->>''actual'')::numeric,0);');
 EXECUTE body;
 body:=pg_get_functiondef('public.pn2_import_workspace(jsonb,bigint,jsonb)'::regprocedure);
 body:=replace(body,'diff:=public.pn2_import_diff(old_doc,payload);','diff:=public.pn2_import_diff(old_doc-''importHistory'',payload-''importHistory'');');
 EXECUTE body;
END $migration$;
NOTIFY pgrst,'reload schema';

-- Remove retired identities before updating canonical road names to avoid
-- transient uniqueness conflicts when two source names consolidate.
CREATE OR REPLACE FUNCTION public.pn2_sync_road_catalog() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.document#>'{settings,roadSections}' IS NOT DISTINCT FROM NEW.document#>'{settings,roadSections}' THEN RETURN NEW;END IF;
 IF jsonb_typeof(coalesce(NEW.document#>'{settings,roadSections}','[]'))<>'array' THEN RAISE EXCEPTION 'ทะเบียนสายทางต้องเป็นรายการ';END IF;
 DELETE FROM public.pn2_road_sections t WHERE workspace_id=NEW.workspace_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(NEW.document#>'{settings,roadSections}','[]')) x WHERE x->>'id'=t.id);
 INSERT INTO public.pn2_road_sections(workspace_id,id,road_no,control_section,section_name)
 SELECT NEW.workspace_id,x->>'id',coalesce(x->>'routeNumber',''),coalesce(x->>'controlSection',''),coalesce(x->>'sectionName','') FROM jsonb_array_elements(coalesce(NEW.document#>'{settings,roadSections}','[]')) x
 ON CONFLICT(workspace_id,id) DO UPDATE SET road_no=excluded.road_no,control_section=excluded.control_section,section_name=excluded.section_name WHERE (pn2_road_sections.road_no,pn2_road_sections.control_section,pn2_road_sections.section_name) IS DISTINCT FROM (excluded.road_no,excluded.control_section,excluded.section_name);

 RETURN NEW;
END $$;

-- Cover active FK lookups identified by the Supabase performance advisor.
-- Legacy pn_* tables are unrelated to this shared workspace release.
CREATE INDEX IF NOT EXISTS pn2_registry_contractor_fk_idx ON public.pn2_contract_registry(workspace_id,contractor_id);
CREATE INDEX IF NOT EXISTS pn2_registry_type_fk_idx ON public.pn2_contract_registry(workspace_id,work_type_id);
CREATE INDEX IF NOT EXISTS pn2_registry_budget_fk_idx ON public.pn2_contract_registry(workspace_id,budget_account_id);
CREATE INDEX IF NOT EXISTS pn2_registry_workcode_fk_idx ON public.pn2_contract_registry(workspace_id,work_code_id);
CREATE INDEX IF NOT EXISTS pn2_registry_job_fk_idx ON public.pn2_contract_registry(workspace_id,work_name_id);
CREATE INDEX IF NOT EXISTS pn2_registry_supervisor_fk_idx ON public.pn2_contract_registry(workspace_id,supervisor_id);
CREATE INDEX IF NOT EXISTS pn2_contract_contractor_fk_idx ON public.pn2_contracts(workspace_id,contractor_id);
CREATE INDEX IF NOT EXISTS pn2_contract_funding_fk_idx ON public.pn2_contracts(workspace_id,funding_source);
CREATE INDEX IF NOT EXISTS pn2_contract_registry_fk_idx ON public.pn2_contracts(workspace_id,registry_id);
CREATE INDEX IF NOT EXISTS pn2_contract_supervisor_fk_idx ON public.pn2_contracts(workspace_id,supervisor_id);
CREATE INDEX IF NOT EXISTS pn2_contract_workname_fk_idx ON public.pn2_contracts(workspace_id,work_name_id);
CREATE INDEX IF NOT EXISTS pn2_contract_worktype_fk_idx ON public.pn2_contracts(workspace_id,work_type_id);
CREATE INDEX IF NOT EXISTS pn2_contract_category_fk_idx ON public.pn2_contracts(workspace_id,category_id);
CREATE INDEX IF NOT EXISTS pn2_extensions_contract_fk_idx ON public.pn2_extensions(workspace_id,contract_id);
CREATE INDEX IF NOT EXISTS pn2_reports_funding_fk_idx ON public.pn2_reports(workspace_id,funding_source);
CREATE INDEX IF NOT EXISTS pn2_worknames_type_fk_idx ON public.pn2_work_names(workspace_id,type_id);

-- Source: 20261018054604_avoid_reprocessing_cold_history_in_json_restore.sql
-- Import audit history belongs to the destination, not the active replacement
-- payload. Existing archived history remains intact; every new change is audited.
DO $json_history$
DECLARE body text;
BEGIN
 body:=pg_get_functiondef('public.pn2_import_workspace(jsonb,bigint,jsonb)'::regprocedure);
 body:=replace(body,'payload:=payload-''sourceArchive'';', 'payload:=payload-''sourceArchive''-''importHistory''-''importHistoryDeferred''-''importHistoryCached''-''loadedScope'';');
 body:=replace(body,'file_name,format_name,old_doc,payload,diff)', 'file_name,format_name,jsonb_build_object(''storageFormat'',''delta-v1'',''changes'',diff),jsonb_build_object(''storageFormat'',''delta-v1'',''run'',run),diff)');
 EXECUTE body;
END $json_history$;
NOTIFY pgrst,'reload schema';

-- Source: 20261018055038_compact_added_removed_audit_nodes.sql
-- Compact whole-node additions/removals while retaining exact before/after.
CREATE OR REPLACE FUNCTION public.pn2_import_diff(old_value jsonb,new_value jsonb,field_path text DEFAULT '') RETURNS jsonb
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE result jsonb:='[]';k text;left_obj jsonb;right_obj jsonb;
BEGIN
 IF old_value IS NOT DISTINCT FROM new_value THEN RETURN result;END IF;
 -- A whole added/removed node already contains every old/new field. Recursing
 -- through thousands of absent snapshot leaves caused quadratic JSON appends.
 IF old_value IS NULL OR new_value IS NULL THEN RETURN jsonb_build_array(jsonb_build_object('path',field_path,'before',old_value,'after',new_value,'kind',CASE WHEN old_value IS NULL THEN 'added' ELSE 'removed' END));END IF;
 IF (old_value IS NULL OR jsonb_typeof(old_value)='array') AND (new_value IS NULL OR jsonb_typeof(new_value)='array') AND
 NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(old_value,'[]')||coalesce(new_value,'[]')) x WHERE jsonb_typeof(x)<>'object' OR NOT x ? 'id') THEN
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO left_obj FROM jsonb_array_elements(coalesce(old_value,'[]')) x;
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO right_obj FROM jsonb_array_elements(coalesce(new_value,'[]')) x;
  RETURN public.pn2_import_diff(left_obj,right_obj,field_path);
 END IF;
 IF (old_value IS NULL OR jsonb_typeof(old_value)='object') AND (new_value IS NULL OR jsonb_typeof(new_value)='object') THEN
  old_value:=coalesce(old_value,'{}');new_value:=coalesce(new_value,'{}');
  FOR k IN SELECT key FROM (SELECT jsonb_object_keys(old_value) AS key UNION SELECT jsonb_object_keys(new_value)) keys ORDER BY key LOOP
   IF k=ANY(ARRAY['revision','audit','importHistory','sourceArchive','masterSequences','yearCodes','updatedAt','sourceImported','sourceFile','sourceSheet','sourceRow','createdAt']) THEN CONTINUE;END IF;
   result:=result||public.pn2_import_diff(old_value->k,new_value->k,CASE WHEN field_path='' THEN k ELSE field_path||' / '||k END);
  END LOOP;
  RETURN result;
 END IF;
 RETURN jsonb_build_array(jsonb_build_object('path',field_path,'before',old_value,'after',new_value,'kind',CASE WHEN old_value IS NULL THEN 'added' WHEN new_value IS NULL THEN 'removed' ELSE 'updated' END));
END $$;

NOTIFY pgrst,'reload schema';

-- Source: 20261018055453_append_json_audit_without_history_hydration.sql
-- Append one immutable run without hydrating/re-writing all previous history.
-- Supports both the original and capped-history JSON implementation.
DO $append_json_run$
DECLARE body text;start_at integer;end_at integer;
BEGIN
 body:=pg_get_functiondef('public.pn2_import_workspace(jsonb,bigint,jsonb)'::regprocedure);
 start_at:=position('payload:=payload||jsonb_build_object(''importHistory'',' in body);
 IF start_at>0 THEN
  end_at:=start_at+position(';' in substring(body from start_at))-1;
  body:=overlay(body placing $new$INSERT INTO public.pn2_import_runs(workspace_id,id,ordinal,payload) SELECT uid,run_id::text,coalesce(min(ordinal),0)-1,run FROM public.pn2_import_runs WHERE workspace_id=uid;
 payload:=payload-'importHistory';$new$ from start_at for end_at-start_at+1);
 ELSIF position('coalesce(min(ordinal),0)-1,run' in body)=0 THEN RAISE EXCEPTION 'Unrecognized JSON audit implementation';END IF;
 body:=replace(body,'WHERE token IS NOT NULL AND token<>''''','WHERE token IS NOT NULL AND token<>'''' AND length(token)<=200');
 EXECUTE body;
END $append_json_run$;
NOTIFY pgrst,'reload schema';

-- Source: 20261018105756_task_scoped_personnel_and_writes.sql
-- v13: compatible personnel rename and bounded task writes. No business record is removed.
ALTER TABLE public.pn2_supervisors RENAME TO pn2_personnel;
ALTER TABLE public.pn2_personnel ADD COLUMN position_name text NOT NULL DEFAULT '';
ALTER TABLE public.pn2_personnel ADD COLUMN person_roles jsonb NOT NULL DEFAULT '[]';
-- Preserve legacy relation name for read integrations. All internal writers move to the real table.
CREATE VIEW public.pn2_supervisors WITH (security_invoker=true) AS SELECT workspace_id,id,name,archived,code FROM public.pn2_personnel;
DO $migration$ DECLARE f record; BEGIN
 FOR f IN SELECT oid,pg_get_functiondef(oid) body FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f' AND prosrc LIKE '%pn2_supervisors%' LOOP
  EXECUTE replace(f.body,'pn2_supervisors','pn2_personnel');
 END LOOP;
END $migration$;
UPDATE public.pn2_personnel p SET position_name=coalesce(x->>'position',''),person_roles=coalesce(x->'personRoles','[]') FROM public.pn2_workspaces w CROSS JOIN LATERAL jsonb_array_elements(w.document->'supervisors') x WHERE p.workspace_id=w.workspace_id AND p.id=x->>'id';
DO $migration$ DECLARE f record; BEGIN
 FOR f IN SELECT oid,conname FROM pg_constraint WHERE conrelid='public.pn2_contracts'::regclass AND contype='f' AND confrelid='public.pn2_fiscal_years'::regclass ORDER BY oid OFFSET 1 LOOP
  EXECUTE format('ALTER TABLE public.pn2_contracts DROP CONSTRAINT %I',f.conname);
 END LOOP;
END $migration$;

-- Hydrate only reports whose content is actually changing. Other snapshots remain cold.
CREATE FUNCTION public.pn2_hydrate_changed(doc jsonb, ids jsonb) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_set(doc-'importHistory','{reports}',coalesce((SELECT jsonb_agg(CASE WHEN ids @> jsonb_build_array(r->>'id') THEN (r-'_storedSnapshot')||coalesce(s.payload,'{}') ELSE r END ORDER BY ord) FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND s.report_id=r->>'id'),'[]'))
$$;
CREATE OR REPLACE FUNCTION public.pn2_patch_workspace(changes jsonb, expected_revision bigint, action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;k text;item jsonb;upserts jsonb;removed jsonb;merged jsonb;old_ids jsonb;prior_delta text;delta_ids jsonb;result jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select public.pn2_hydrate_changed(document,coalesce((SELECT jsonb_agg(x->>'id') FROM jsonb_array_elements(coalesce(changes->'collections'->'reports'->'upsert','[]')) x),'[]')),revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id=uid FOR UPDATE;
 IF rev IS NULL OR rev<>expected_revision THEN RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';END IF;
 IF jsonb_typeof(changes)<>'object' OR octet_length(changes::text)>30000000 THEN RAISE EXCEPTION 'รูปแบบข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
 IF coalesce(changes->'values','{}'::jsonb)='{}'::jsonb AND coalesce(changes->'collections','{}'::jsonb)='{}'::jsonb THEN RETURN jsonb_build_object('revision',rev);END IF;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'values','{}')) LOOP
  IF k<>ALL(ARRAY['settings','years','yearCodes','masterSequences','issues']) THEN RAISE EXCEPTION 'ช่องข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  IF k='settings' THEN doc:=jsonb_set(doc,ARRAY[k],coalesce(doc->k,'{}'::jsonb)||item);ELSE doc:=jsonb_set(doc,ARRAY[k],item);END IF;
 END LOOP;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'collections','{}')) LOOP
  IF k<>ALL(ARRAY['projects','reports','contractRegistry','categories','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']) THEN RAISE EXCEPTION 'ชุดข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  removed:=coalesce(item->'remove','[]');
  IF jsonb_typeof(removed)<>'array' OR jsonb_typeof(coalesce(item->'upsert','[]'))<>'array' THEN RAISE EXCEPTION 'รูปแบบรายการไม่ถูกต้อง';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x WHERE jsonb_typeof(x)<>'object' OR nullif(x->>'id','') IS NULL OR x ? '_unloaded') THEN RAISE EXCEPTION 'ข้อมูลรายงานยังโหลดไม่ครบหรือไม่มีรหัส';END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(coalesce(item->'upsert','[]')))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x) THEN RAISE EXCEPTION 'รหัสรายการซ้ำ';END IF;
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO upserts FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x;
  SELECT coalesce(jsonb_object_agg(x->>'id',true),'{}') INTO old_ids FROM jsonb_array_elements(coalesce(doc->k,'[]')) x;
  SELECT coalesce(jsonb_agg(CASE WHEN k='contractRegistry' AND upserts ? (x->>'id') THEN (SELECT coalesce(jsonb_object_agg(key,value),'{}') FROM jsonb_each(x) WHERE key=ANY(ARRAY['sourceSheet','sourceRow','sourceEnd']))||(upserts->(x->>'id')) ELSE coalesce(upserts->(x->>'id'),x) END ORDER BY ord),'[]') INTO merged FROM jsonb_array_elements(coalesce(doc->k,'[]')) WITH ORDINALITY v(x,ord) WHERE NOT removed @> jsonb_build_array(x->>'id');
  SELECT coalesce(jsonb_agg(x ORDER BY ord),'[]')||merged INTO merged FROM jsonb_array_elements(coalesce(item->'upsert','[]')) WITH ORDINALITY v(x,ord) WHERE NOT old_ids ? (x->>'id');
  doc:=jsonb_set(doc,ARRAY[k],merged);
 END LOOP;
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'at',now(),'action',left(coalesce(action,'บันทึกข้อมูล'),300)))||coalesce(doc->'audit','[]'));
 prior_delta:=current_setting('pn2.delta_report_ids',true);
 IF true THEN
  SELECT coalesce(jsonb_agg(id),'[]') INTO delta_ids FROM (SELECT x->>'id' AS id FROM jsonb_array_elements(coalesce(changes->'collections'->'reports'->'upsert','[]')) x UNION SELECT value FROM jsonb_array_elements_text(coalesce(changes->'collections'->'reports'->'remove','[]'))) ids;
  PERFORM set_config('pn2.delta_report_ids',delta_ids::text,true);
 END IF;
 PERFORM set_config('pn2.changed_collections',coalesce(changes->'collections','{}')::text,true);
 result:=public.pn2_save_workspace(doc,expected_revision);
 PERFORM set_config('pn2.changed_collections','',true);
 PERFORM set_config('pn2.delta_report_ids',coalesce(prior_delta,''),true);
 RETURN result;
END $function$
;
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;new_locked boolean;existing jsonb;ext jsonb;extsum integer;expected_end date;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select CASE WHEN nullif(current_setting('pn2.delta_report_ids',true),'') IS NULL THEN public.pn2_hydrate_document(document,false) ELSE public.pn2_hydrate_changed(document,current_setting('pn2.delta_report_ids')::jsonb) END,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 history_list:=payload->'reports';report_list:=history_list;project_list:=payload->'projects';
 delta_ids:=nullif(current_setting('pn2.delta_report_ids',true),'')::jsonb;
 if delta_ids is not null then select coalesce(jsonb_agg(x),'[]') into report_list from jsonb_array_elements(history_list) x where delta_ids @> jsonb_build_array(x->>'id');end if;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x where delta_ids is null or delta_ids @> jsonb_build_array(x->>'id');
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(history_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select * from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=coalesce(previous_entries->e.key,payload->'settings'->'reportBaselines'->(r->>'id')->e.key);
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();

 set constraints all deferred;
 perform public.pn2_delete_removed_projection(payload,old_doc);
 if old_doc->'years' is distinct from payload->'years' or old_doc->'yearCodes' is distinct from payload->'yearCodes' then
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}')) on conflict(workspace_id,year) do update set code=excluded.code where pn2_fiscal_years is distinct from excluded;end loop;
 end if;
 if old_doc->'categories' is distinct from payload->'categories' then
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name') on conflict(workspace_id,id) do update set name=excluded.name where pn2_categories is distinct from excluded;end loop;
 end if;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_contractors is distinct from excluded;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_personnel(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_personnel existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_personnel is distinct from excluded;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_types is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,type_id=excluded.type_id,archived=excluded.archived,code=excluded.code where pn2_work_names is distinct from excluded;end loop;
 end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name') on conflict(workspace_id,id) do update set name=excluded.name where pn2_funding_sources is distinct from excluded;end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_budget_accounts is distinct from excluded;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_codes is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}') on conflict do nothing;end loop;
 end loop;
 end if;
 if old_doc->'projects' is distinct from payload->'projects' then
 for p in select value from jsonb_array_elements(project_list) WHERE nullif(current_setting('pn2.changed_collections',true),'') IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(current_setting('pn2.changed_collections')::jsonb->'projects'->'upsert','[]')) q WHERE q->>'id'=value->>'id') loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source,registry_id,contractor_id,supervisor_id,work_name_id,work_type_id) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'),nullif(p->>'registryId',''),nullif(p->>'contractorId',''),nullif(p->>'supervisorId',''),nullif(p->>'workNameId',''),nullif(p->>'workTypeId','')) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,category_id=excluded.category_id,title=excluded.title,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor=excluded.contractor,supervisor=excluded.supervisor,archived=excluded.archived,payload=excluded.payload,contractor_id=excluded.contractor_id,supervisor_id=excluded.supervisor_id,work_name_id=excluded.work_name_id,work_type_id=excluded.work_type_id,funding_source=excluded.funding_source,registry_id=excluded.registry_id where pn2_contracts is distinct from excluded;
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v) on conflict(workspace_id,id) do update set contract_id=excluded.contract_id,days=excluded.days,approval_reference=excluded.approval_reference,approved=excluded.approved,payload=excluded.payload where pn2_extensions is distinct from excluded;end loop;
 end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list)loop
  if r=old_reports->(r->>'id') then continue;end if;
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots'-'settingsSnapshot',coalesce(r->>'funding','DOH')) on conflict(workspace_id,id) do update set fiscal_year=excluded.fiscal_year,start_date=excluded.start_date,end_date=excluded.end_date,reference_date=excluded.reference_date,locked=excluded.locked,imported=excluded.imported,title=excluded.title,payload=excluded.payload,funding_source=excluded.funding_source where pn2_reports is distinct from excluded;
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
 end loop;

 if old_doc->'contractRegistry' is distinct from payload->'contractRegistry' then
 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) WHERE nullif(current_setting('pn2.changed_collections',true),'') IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(current_setting('pn2.changed_collections')::jsonb->'contractRegistry'->'upsert','[]')) q WHERE q->>'id'=value->>'id') loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false)) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,funding_source=excluded.funding_source,title=excluded.title,work_code=excluded.work_code,budget_account=excluded.budget_account,signed_date=excluded.signed_date,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor_raw=excluded.contractor_raw,contractor_id=excluded.contractor_id,contractor_needs_review=excluded.contractor_needs_review,contract_value=excluded.contract_value,actual_cost=excluded.actual_cost,quantity=excluded.quantity,unit=excluded.unit,final_payment_date=excluded.final_payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date,work_type_id=excluded.work_type_id,project_id=excluded.project_id,payload=excluded.payload,budget_account_id=excluded.budget_account_id,work_code_id=excluded.work_code_id,work_name_id=excluded.work_name_id,supervisor_id=excluded.supervisor_id,archived=excluded.archived where pn2_contract_registry is distinct from excluded;
 end loop;

 end if;
 if old_doc->'contractors' is distinct from payload->'contractors' then
 update public.pn2_contractors c set address=coalesce(x->>'address',''),phone=coalesce(x->>'phone','') from jsonb_array_elements(payload->'contractors') x where c.workspace_id=uid and c.id=x->>'id' and row(c.address,c.phone) is distinct from row(coalesce(x->>'address',''),coalesce(x->>'phone',''));
 end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then UPDATE public.pn2_personnel n SET position_name=coalesce(x->>'position',''),person_roles=coalesce(x->'personRoles','[]') FROM jsonb_array_elements(payload->'supervisors') x WHERE n.workspace_id=uid AND n.id=x->>'id' AND row(n.position_name,n.person_roles) IS DISTINCT FROM row(coalesce(x->>'position',''),coalesce(x->'personRoles','[]'));end if;
 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;

-- Redundant text pairs are a read model of registry rows, not a second writable catalogue.
DO $migration$ DECLARE f record; BEGIN
 FOR f IN SELECT pg_get_functiondef(oid) body FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='pn2_delete_removed_projection' LOOP
  EXECUTE regexp_replace(regexp_replace(f.body,'IF previous_doc->''contractRegistry'' IS DISTINCT FROM input_doc->''contractRegistry'' THEN DELETE FROM public.pn2_registry_work_links[^;]+;END IF;','','gi'),'DELETE FROM public.pn2_registry_work_links[^;]+;','','gi');
 END LOOP;
END $migration$;
DROP TABLE public.pn2_registry_work_links;
CREATE VIEW public.pn2_registry_work_links WITH (security_invoker=true) AS
 SELECT DISTINCT ON(workspace_id,work_code,title) workspace_id,work_code,title,work_type_id
 FROM public.pn2_contract_registry WHERE nullif(work_code,'') IS NOT NULL
 ORDER BY workspace_id,work_code,title,(work_type_id IS NULL),id;
GRANT SELECT ON public.pn2_registry_work_links TO anon,authenticated;
CREATE OR REPLACE FUNCTION public.pn2_load_scope(requested_funding text DEFAULT NULL::text, requested_year integer DEFAULT NULL::integer, requested_report text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '15s'
AS $function$
DECLARE doc jsonb;rev bigint;yr integer;fund text;chosen text;selected_start text;recent jsonb;report_rows jsonb;prior jsonb;latest jsonb;
BEGIN
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 IF doc IS NULL THEN RETURN NULL;END IF;
 yr:=requested_year;IF yr IS NULL OR NOT doc->'years' @> to_jsonb(ARRAY[yr]) THEN SELECT max((p->>'year')::integer) INTO yr FROM jsonb_array_elements(doc->'projects') p;END IF;
 yr:=coalesce(yr,2569);fund:=requested_funding;
 IF fund IS NULL OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'fundingSources') p WHERE p->>'id'=fund) THEN SELECT coalesce(p->>'funding','DOH') INTO fund FROM jsonb_array_elements(doc->'projects') p WHERE (p->>'year')::integer=yr ORDER BY (coalesce(p->>'funding','DOH')='DOH') DESC LIMIT 1;END IF;fund:=coalesce(fund,'DOH');
 SELECT r->>'id',r->>'start' INTO chosen,selected_start FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr ORDER BY (r->>'id'=requested_report) DESC NULLS LAST,nullif(r->>'end','') DESC NULLS LAST,ord LIMIT 1;
 SELECT coalesce(jsonb_agg(id),'[]') INTO recent FROM (SELECT r->>'id' id FROM jsonb_array_elements(doc->'reports') r WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr ORDER BY nullif(r->>'end','') DESC NULLS LAST LIMIT 6) t;
 SELECT coalesce(jsonb_object_agg(key,value),'{}') INTO prior FROM (SELECT DISTINCT ON(e.key) e.key,e.value FROM jsonb_array_elements(doc->'reports') r CROSS JOIN LATERAL jsonb_each(r->'entries') e WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr AND r->>'end'<selected_start ORDER BY e.key,r->>'end' DESC) t;
 SELECT coalesce(jsonb_object_agg(key,value),'{}') INTO latest FROM (SELECT DISTINCT ON(e.key) e.key,e.value FROM jsonb_array_elements(doc->'reports') r CROSS JOIN LATERAL jsonb_each(r->'entries') e WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr AND nullif(r->>'end','') IS NOT NULL ORDER BY e.key,r->>'end' DESC) t;
 SELECT coalesce(jsonb_agg(CASE WHEN r->>'id'=chosen THEN (r-'_storedSnapshot')||coalesce(s.payload,'{}') ELSE
 (r-'entries'-'snapshots'-'settingsSnapshot'-'_storedSnapshot')||jsonb_build_object('entries',CASE WHEN recent @> jsonb_build_array(r->>'id') THEN r->'entries' ELSE '{}'::jsonb END,'snapshots','{}'::jsonb,'_unloaded',true,'_entryCount',(SELECT count(*) FROM jsonb_object_keys(r->'entries')),'_missingPaymentDates',(SELECT coalesce(jsonb_agg(jsonb_build_array(e.key,'{}'::jsonb)),'[]') FROM jsonb_each(r->'entries') e WHERE e.value->>'payment'='เบิกจ่ายแล้ว' AND coalesce(e.value->>'paymentDate','')='')) END ORDER BY ord),'[]') INTO report_rows
 FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND s.report_id=r->>'id';
 RETURN (doc-'importHistory')||jsonb_build_object('projects',(SELECT coalesce(jsonb_agg(p),'[]'::jsonb) FROM (SELECT payload AS p FROM public.pn2_contracts WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND fiscal_year=yr AND funding_source=fund) v),'contractRegistry',(SELECT coalesce(jsonb_agg(p),'[]'::jsonb) FROM (SELECT payload AS p FROM public.pn2_contract_registry WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND fiscal_year=yr AND funding_source=fund) v),'reports',report_rows,'revision',rev,'loadedScope',jsonb_build_object('funding',fund,'year',yr,'reportId',chosen,'previousEntries',prior,'latestEntries',latest));
END $function$
;

-- Normal screens omit amendment bodies and source-sheet coordinates. Full backup/source imports keep them.
CREATE FUNCTION public.pn2_load_screen(requested_funding text DEFAULT NULL, requested_year integer DEFAULT NULL, requested_report text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='15s' AS $$
DECLARE d jsonb; BEGIN
 d:=public.pn2_load_scope(requested_funding,requested_year,requested_report);
 IF d IS NULL THEN RETURN NULL;END IF;
 d:=jsonb_set(d,'{settings}',(d->'settings')-'logo');
 RETURN jsonb_set(d-'amendments','{contractRegistry}',coalesce((SELECT jsonb_agg(r-ARRAY['sourceSheet','sourceRow','sourceEnd']) FROM jsonb_array_elements(d->'contractRegistry') r),'[]'))||jsonb_build_object('referenceDeferred',true);
END $$;
GRANT EXECUTE ON FUNCTION public.pn2_load_screen(text,integer,text) TO anon,authenticated;
CREATE FUNCTION public.pn2_load_branding(known_hash text DEFAULT '') RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $brand$
 SELECT CASE WHEN md5(coalesce(document#>>'{settings,logo}',''))=coalesce(known_hash,'') THEN jsonb_build_object('hash',known_hash,'notModified',true) ELSE jsonb_build_object('hash',md5(coalesce(document#>>'{settings,logo}','')),'logo',coalesce(document#>>'{settings,logo}','')) END FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid
$brand$;
GRANT EXECUTE ON FUNCTION public.pn2_load_branding(text) TO anon,authenticated;

-- A common weekly edit touches exactly one entry; other linked edits use the established patch validator.
CREATE OR REPLACE FUNCTION public.pn2_save_entry(report_id text, contract_id text, entry jsonb, changes jsonb, expected_revision bigint, action text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='25s' AS $$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;r jsonb;old_entry jsonb;previous jsonb;idx integer;p jsonb;patch jsonb;event jsonb;new_rev bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 IF jsonb_typeof(entry)<>'object' OR octet_length(entry::text)>100000 THEN RAISE EXCEPTION 'รูปแบบข้อมูลผลงานไม่ถูกต้อง';END IF;
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id=uid FOR UPDATE;
 IF rev IS NULL OR rev<>expected_revision THEN RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';END IF;
 SELECT value,(ord-1)::integer INTO r,idx FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(value,ord) WHERE value->>'id'=report_id;
 IF r IS NULL OR NOT r->'entries' ? contract_id THEN RAISE EXCEPTION 'ไม่พบสัญญาในรายงาน';END IF;
 IF coalesce((r->>'locked')::boolean,false) THEN RAISE EXCEPTION 'รายงานถูกปิดแล้ว ใช้แก้ไขรายงานย้อนหลัง';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(coalesce(changes->'collections','{}')) k WHERE k<>ALL(ARRAY['projects','contractRegistry'])) OR coalesce(changes->'values','{}')<>'{}' THEN RAISE EXCEPTION 'ชุดข้อมูลแก้ไขผลงานไม่ถูกต้อง';END IF;
 -- Lifecycle edits also update the linked registry/project and require that shared validation path.
 IF EXISTS(SELECT 1 FROM jsonb_each(coalesce(changes->'collections','{}')) c WHERE coalesce(c.value->'upsert','[]')<>'[]' OR coalesce(c.value->'remove','[]')<>'[]') THEN
  SELECT (public.pn2_load_report_detail(report_id))->'report' INTO r;
  r:=jsonb_set(r,ARRAY['entries',contract_id],entry);
  patch:=coalesce(changes,'{}')||jsonb_build_object('collections',coalesce(changes->'collections','{}')||jsonb_build_object('reports',jsonb_build_object('upsert',jsonb_build_array(r),'remove','[]'::jsonb)));
  RETURN public.pn2_patch_workspace(patch,expected_revision,action);
 END IF;
 old_entry:=r->'entries'->contract_id;
 IF old_entry=entry THEN RETURN jsonb_build_object('revision',rev);END IF;
 IF NOT entry ?& ARRAY['plan','weekly','actual','payment','note'] OR entry->>'plan' IS NULL OR entry->>'weekly' IS NULL OR entry->>'actual' IS NULL OR (entry->>'plan')::numeric NOT BETWEEN 0 AND 100 OR (entry->>'weekly')::numeric NOT BETWEEN 0 AND 100 OR (entry->>'actual')::numeric NOT BETWEEN 0 AND 100 THEN RAISE EXCEPTION 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';END IF;
 IF entry->>'payment' NOT IN ('รอส่งมอบงาน','รอเบิกจ่าย','เบิกจ่ายแล้ว') THEN RAISE EXCEPTION 'สถานะเบิกจ่ายไม่ถูกต้อง';END IF;
 IF nullif(entry->>'deliveryDate','')::date>nullif(entry->>'acceptanceDate','')::date OR (entry->>'payment'='เบิกจ่ายแล้ว' AND nullif(entry->>'acceptanceDate','')::date>nullif(entry->>'paymentDate','')::date) THEN RAISE EXCEPTION 'ลำดับวันที่ไม่ถูกต้อง';END IF;
 IF coalesce((r->>'imported')::boolean,false)=false THEN
  SELECT payload INTO p FROM public.pn2_contracts WHERE workspace_id=uid AND id=contract_id;
  IF p IS NULL OR coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') OR p->>'year'<>r->>'year' THEN RAISE EXCEPTION 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';END IF;
  SELECT e.payload INTO previous FROM (SELECT pr.end_date,jsonb_build_object('actual',pe.actual_percent,'payment',pe.payment_status,'paymentDate',coalesce(pe.payment_date::text,'')) payload FROM public.pn2_entries pe JOIN public.pn2_reports pr ON pr.workspace_id=pe.workspace_id AND pr.id=pe.report_id WHERE pe.workspace_id=uid AND pe.contract_id=pn2_save_entry.contract_id AND pr.end_date<(r->>'start')::date AND pr.fiscal_year=(r->>'year')::integer AND pr.funding_source=coalesce(r->>'funding','DOH') ORDER BY pr.end_date DESC LIMIT 1) e;
  previous:=coalesce(previous,doc->'settings'->'reportBaselines'->report_id->contract_id);
  IF abs((entry->>'actual')::numeric-coalesce((previous->>'actual')::numeric,0)-(entry->>'weekly')::numeric)>0.011 THEN RAISE EXCEPTION 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';END IF;
  IF entry->>'payment'='เบิกจ่ายแล้ว' AND nullif(entry->>'paymentDate','') IS NULL AND (coalesce(previous->>'payment','')<>'เบิกจ่ายแล้ว' OR nullif(previous->>'paymentDate','') IS NOT NULL) THEN RAISE EXCEPTION 'กรุณาบันทึกวันที่เบิกจ่าย';END IF;
 END IF;
 UPDATE public.pn2_entries t SET plan_percent=(entry->>'plan')::numeric,weekly_percent=(entry->>'weekly')::numeric,actual_percent=(entry->>'actual')::numeric,note=coalesce(entry->>'note',''),payment_status=entry->>'payment',confirmed=coalesce((entry->>'confirmed')::boolean,false),payment_date=nullif(entry->>'paymentDate','')::date,delivery_date=nullif(entry->>'deliveryDate','')::date,acceptance_date=nullif(entry->>'acceptanceDate','')::date WHERE t.workspace_id=uid AND t.report_id=pn2_save_entry.report_id AND t.contract_id=pn2_save_entry.contract_id;
 new_rev:=rev+1;event:=jsonb_build_object('id',gen_random_uuid(),'at',now(),'action',left(coalesce(action,'บันทึกผลงาน'),300));
 doc:=jsonb_set(doc,ARRAY['reports',idx::text,'entries',contract_id],entry);
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(event)||coalesce(doc->'audit','[]'));
 UPDATE public.pn2_workspaces SET document=jsonb_set(doc,'{revision}',to_jsonb(new_rev)),revision=new_rev,updated_at=now() WHERE workspace_id=uid;
 INSERT INTO public.pn2_audit(workspace_id,revision,action) VALUES(uid,new_rev,event->>'action');
 RETURN jsonb_build_object('revision',new_rev,'auditEntry',event);
END $$;

-- Source: 20261018130524_focused_history_and_latest_registry_year.sql
-- v14: latest populated registry year and paged cold audit. No business data deletion here.
CREATE OR REPLACE FUNCTION public.pn2_load_scope(requested_funding text DEFAULT NULL::text, requested_year integer DEFAULT NULL::integer, requested_report text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '15s'
AS $function$
DECLARE doc jsonb;rev bigint;yr integer;fund text;chosen text;selected_start text;recent jsonb;report_rows jsonb;prior jsonb;latest jsonb;
BEGIN
 SELECT document,revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid;
 IF doc IS NULL THEN RETURN NULL;END IF;
 yr:=requested_year;IF yr IS NULL OR NOT doc->'years' @> to_jsonb(ARRAY[yr]) THEN SELECT max(fiscal_year) INTO yr FROM public.pn2_contract_registry WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND payload->>'deletedAt' IS NULL AND (requested_funding IS NULL OR funding_source=requested_funding);IF yr IS NULL THEN SELECT max(fiscal_year) INTO yr FROM public.pn2_contract_registry WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND payload->>'deletedAt' IS NULL;END IF;END IF;
 yr:=coalesce(yr,2569);fund:=requested_funding;
 IF fund IS NULL OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'fundingSources') p WHERE p->>'id'=fund) THEN SELECT coalesce(p->>'funding','DOH') INTO fund FROM jsonb_array_elements(doc->'projects') p WHERE (p->>'year')::integer=yr ORDER BY (coalesce(p->>'funding','DOH')='DOH') DESC LIMIT 1;END IF;fund:=coalesce(fund,'DOH');
 SELECT r->>'id',r->>'start' INTO chosen,selected_start FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr ORDER BY (r->>'id'=requested_report) DESC NULLS LAST,nullif(r->>'end','') DESC NULLS LAST,ord LIMIT 1;
 SELECT coalesce(jsonb_agg(id),'[]') INTO recent FROM (SELECT r->>'id' id FROM jsonb_array_elements(doc->'reports') r WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr ORDER BY nullif(r->>'end','') DESC NULLS LAST LIMIT 6) t;
 SELECT coalesce(jsonb_object_agg(key,value),'{}') INTO prior FROM (SELECT DISTINCT ON(e.key) e.key,e.value FROM jsonb_array_elements(doc->'reports') r CROSS JOIN LATERAL jsonb_each(r->'entries') e WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr AND r->>'end'<selected_start ORDER BY e.key,r->>'end' DESC) t;
 SELECT coalesce(jsonb_object_agg(key,value),'{}') INTO latest FROM (SELECT DISTINCT ON(e.key) e.key,e.value FROM jsonb_array_elements(doc->'reports') r CROSS JOIN LATERAL jsonb_each(r->'entries') e WHERE coalesce(r->>'funding','DOH')=fund AND (r->>'year')::integer=yr AND nullif(r->>'end','') IS NOT NULL ORDER BY e.key,r->>'end' DESC) t;
 SELECT coalesce(jsonb_agg(CASE WHEN r->>'id'=chosen THEN (r-'_storedSnapshot')||coalesce(s.payload,'{}') ELSE
 (r-'entries'-'snapshots'-'settingsSnapshot'-'_storedSnapshot')||jsonb_build_object('entries',CASE WHEN recent @> jsonb_build_array(r->>'id') THEN r->'entries' ELSE '{}'::jsonb END,'snapshots','{}'::jsonb,'_unloaded',true,'_entryCount',(SELECT count(*) FROM jsonb_object_keys(r->'entries')),'_missingPaymentDates',(SELECT coalesce(jsonb_agg(jsonb_build_array(e.key,'{}'::jsonb)),'[]') FROM jsonb_each(r->'entries') e WHERE e.value->>'payment'='เบิกจ่ายแล้ว' AND coalesce(e.value->>'paymentDate','')='')) END ORDER BY ord),'[]') INTO report_rows
 FROM jsonb_array_elements(doc->'reports') WITH ORDINALITY v(r,ord) LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND s.report_id=r->>'id';
 RETURN (doc-'importHistory')||jsonb_build_object('projects',(SELECT coalesce(jsonb_agg(p),'[]'::jsonb) FROM (SELECT payload AS p FROM public.pn2_contracts WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND fiscal_year=yr AND funding_source=fund) v),'contractRegistry',(SELECT coalesce(jsonb_agg(p),'[]'::jsonb) FROM (SELECT payload AS p FROM public.pn2_contract_registry WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND fiscal_year=yr AND funding_source=fund) v),'reports',report_rows,'revision',rev,'loadedScope',jsonb_build_object('funding',fund,'year',yr,'reportId',chosen,'previousEntries',prior,'latestEntries',latest));
END $function$
;

CREATE FUNCTION public.pn2_history_preview(value jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN octet_length(value::text)>2400 THEN jsonb_build_object('_historyPreview',true,'label',CASE jsonb_typeof(value) WHEN 'array' THEN 'รายการข้อมูล' WHEN 'object' THEN 'ชุดข้อมูล' ELSE 'ข้อความ' END,'text',left(value::text,1600)) ELSE value END
$$;
CREATE FUNCTION public.pn2_load_history_page(requested_page integer DEFAULT 1) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' SET statement_timeout='15s' AS $$
 WITH runs AS MATERIALIZED(SELECT id,ordinal,payload FROM public.pn2_import_runs WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid),
 totals AS(SELECT coalesce(sum(jsonb_array_length(coalesce(payload->'changes','[]'))),0)::integer n FROM runs),
 paging AS(SELECT greatest(1,least(coalesce(requested_page,1),greatest(1,(n+24)/25))) p,n FROM totals),
 changes AS(SELECT r.id,r.ordinal,r.payload,c.value,c.ord FROM runs r CROSS JOIN LATERAL jsonb_array_elements(coalesce(r.payload->'changes','[]')) WITH ORDINALITY c(value,ord) ORDER BY r.ordinal,c.ord LIMIT 25 OFFSET (SELECT (p-1)*25 FROM paging))
 SELECT jsonb_build_object('revision',(SELECT revision FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid),'page',(SELECT p FROM paging),'total',(SELECT n FROM paging),'pages',greatest(1,((SELECT n FROM paging)+24)/25),'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('run',payload-'changes'-'labels'||jsonb_build_object('labels',coalesce(payload->'labels','{}')),'changeIndex',ord-1,'change',value||jsonb_build_object('before',public.pn2_history_preview(value->'before'),'after',public.pn2_history_preview(value->'after')))) FROM changes),'[]'),'audit',coalesce((SELECT jsonb_agg(row_to_json(t)) FROM (SELECT action,created_at AS at FROM public.pn2_audit WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid ORDER BY id DESC LIMIT 20) t),'[]'))
$$;
CREATE FUNCTION public.pn2_load_history_change(requested_run text,requested_index integer) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('run',payload-'changes','change',payload->'changes'->requested_index) FROM public.pn2_import_runs WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND id=requested_run
$$;
GRANT EXECUTE ON FUNCTION public.pn2_load_history_page(integer),public.pn2_load_history_change(text,integer) TO anon,authenticated;
CREATE OR REPLACE FUNCTION public.pn2_patch_workspace(changes jsonb, expected_revision bigint, action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
DECLARE uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;k text;item jsonb;upserts jsonb;removed jsonb;merged jsonb;old_ids jsonb;prior_delta text;delta_ids jsonb;result jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select public.pn2_hydrate_changed(document,coalesce((SELECT jsonb_agg(x->>'id') FROM jsonb_array_elements(coalesce(changes->'collections'->'reports'->'upsert','[]')) x),'[]')),revision INTO doc,rev FROM public.pn2_workspaces WHERE workspace_id=uid FOR UPDATE;
 IF rev IS NULL OR rev<>expected_revision THEN RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';END IF;
 IF jsonb_typeof(changes)<>'object' OR octet_length(changes::text)>30000000 THEN RAISE EXCEPTION 'รูปแบบข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
 IF coalesce(changes->'values','{}'::jsonb)='{}'::jsonb AND coalesce(changes->'collections','{}'::jsonb)='{}'::jsonb THEN RETURN jsonb_build_object('revision',rev);END IF;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'values','{}')) LOOP
  IF k<>ALL(ARRAY['settings','years','yearCodes','masterSequences','issues']) THEN RAISE EXCEPTION 'ช่องข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  IF k='settings' THEN doc:=jsonb_set(doc,ARRAY[k],coalesce(doc->k,'{}'::jsonb)||item);ELSE doc:=jsonb_set(doc,ARRAY[k],item);END IF;
 END LOOP;
 FOR k,item IN SELECT key,value FROM jsonb_each(coalesce(changes->'collections','{}')) LOOP
  IF k<>ALL(ARRAY['projects','reports','contractRegistry','categories','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']) THEN RAISE EXCEPTION 'ชุดข้อมูลเปลี่ยนแปลงไม่ถูกต้อง';END IF;
  removed:=coalesce(item->'remove','[]');
  IF jsonb_typeof(removed)<>'array' OR jsonb_typeof(coalesce(item->'upsert','[]'))<>'array' THEN RAISE EXCEPTION 'รูปแบบรายการไม่ถูกต้อง';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x WHERE jsonb_typeof(x)<>'object' OR nullif(x->>'id','') IS NULL OR x ? '_unloaded') THEN RAISE EXCEPTION 'ข้อมูลรายงานยังโหลดไม่ครบหรือไม่มีรหัส';END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(coalesce(item->'upsert','[]')))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x) THEN RAISE EXCEPTION 'รหัสรายการซ้ำ';END IF;
  SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}') INTO upserts FROM jsonb_array_elements(coalesce(item->'upsert','[]')) x;
  SELECT coalesce(jsonb_object_agg(x->>'id',true),'{}') INTO old_ids FROM jsonb_array_elements(coalesce(doc->k,'[]')) x;
  SELECT coalesce(jsonb_agg(CASE WHEN k='contractRegistry' AND upserts ? (x->>'id') THEN (SELECT coalesce(jsonb_object_agg(key,value),'{}') FROM jsonb_each(x) WHERE key=ANY(ARRAY['sourceSheet','sourceRow','sourceEnd']))||(upserts->(x->>'id')) ELSE coalesce(upserts->(x->>'id'),x) END ORDER BY ord),'[]') INTO merged FROM jsonb_array_elements(coalesce(doc->k,'[]')) WITH ORDINALITY v(x,ord) WHERE NOT removed @> jsonb_build_array(x->>'id');
  SELECT coalesce(jsonb_agg(x ORDER BY ord),'[]')||merged INTO merged FROM jsonb_array_elements(coalesce(item->'upsert','[]')) WITH ORDINALITY v(x,ord) WHERE NOT old_ids ? (x->>'id');
  doc:=jsonb_set(doc,ARRAY[k],merged);
 END LOOP;
 -- A shared master rename must reach linked projections outside the currently loaded year.
 FOREACH k IN ARRAY ARRAY['contractors','supervisors'] LOOP
  SELECT coalesce(jsonb_object_agg(x->>'id',x->>'name'),'{}') INTO upserts FROM jsonb_array_elements(coalesce(changes->'collections'->k->'upsert','[]')) x;
  IF upserts<>'{}' THEN
   SELECT coalesce(jsonb_agg(CASE WHEN upserts ? (x->>CASE WHEN k='contractors' THEN 'contractorId' ELSE 'supervisorId' END) THEN x||jsonb_build_object(CASE WHEN k='contractors' THEN 'contractor' ELSE 'supervisor' END,upserts->>(x->>CASE WHEN k='contractors' THEN 'contractorId' ELSE 'supervisorId' END)) ELSE x END ORDER BY ord),'[]') INTO merged FROM jsonb_array_elements(doc->'projects') WITH ORDINALITY v(x,ord);
   doc:=jsonb_set(doc,'{projects}',merged);
   SELECT coalesce(jsonb_agg(x),'[]') INTO removed FROM jsonb_array_elements(merged) x WHERE upserts ? (x->>CASE WHEN k='contractors' THEN 'contractorId' ELSE 'supervisorId' END) OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(changes->'collections'->'projects'->'upsert','[]')) q WHERE q->>'id'=x->>'id');
   changes:=jsonb_set(changes,'{collections,projects}',coalesce(changes->'collections'->'projects','{}')||jsonb_build_object('upsert',removed,'remove',coalesce(changes->'collections'->'projects'->'remove','[]')));
   IF k='contractors' THEN
    SELECT coalesce(jsonb_agg(CASE WHEN upserts ? (x->>'contractorId') THEN x||jsonb_build_object('contractorNeedsReview',coalesce((m->>'needsNameReview')::boolean,false)) ELSE x END ORDER BY ord),'[]') INTO merged FROM jsonb_array_elements(doc->'contractRegistry') WITH ORDINALITY v(x,ord) LEFT JOIN LATERAL(SELECT value m FROM jsonb_array_elements(doc->'contractors') WHERE value->>'id'=x->>'contractorId') lookup ON true;
    doc:=jsonb_set(doc,'{contractRegistry}',merged);
    SELECT coalesce(jsonb_agg(x),'[]') INTO removed FROM jsonb_array_elements(merged) x WHERE upserts ? (x->>'contractorId') OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(changes->'collections'->'contractRegistry'->'upsert','[]')) q WHERE q->>'id'=x->>'id');
    changes:=jsonb_set(changes,'{collections,contractRegistry}',coalesce(changes->'collections'->'contractRegistry','{}')||jsonb_build_object('upsert',removed,'remove',coalesce(changes->'collections'->'contractRegistry'->'remove','[]')));
   END IF;
  END IF;
 END LOOP;
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'at',now(),'action',left(coalesce(action,'บันทึกข้อมูล'),300)))||coalesce(doc->'audit','[]'));
 prior_delta:=current_setting('pn2.delta_report_ids',true);
 IF true THEN
  SELECT coalesce(jsonb_agg(id),'[]') INTO delta_ids FROM (SELECT x->>'id' AS id FROM jsonb_array_elements(coalesce(changes->'collections'->'reports'->'upsert','[]')) x UNION SELECT value FROM jsonb_array_elements_text(coalesce(changes->'collections'->'reports'->'remove','[]'))) ids;
  PERFORM set_config('pn2.delta_report_ids',delta_ids::text,true);
 END IF;
 PERFORM set_config('pn2.changed_collections',coalesce(changes->'collections','{}')::text,true);
 result:=public.pn2_save_workspace(doc,expected_revision);
 PERFORM set_config('pn2.changed_collections','',true);
 PERFORM set_config('pn2.delta_report_ids',coalesce(prior_delta,''),true);
 RETURN result;
END $function$
;


-- Source: 20261020090000_master_developer_rules_optimization.sql
-- ============================================================================
-- Migration: 20261020090000_master_developer_rules_optimization.sql
-- Repository: https://github.com/DOHPATTANI/pn-weekly.git
-- Purpose:
--   1. Add 6 composite indexes aligned with WHERE / JOIN / ORDER BY clauses
--   2. Eliminate all SELECT * in PL/pgSQL functions (pn2_save_workspace,
--      pn2_amend_report) and remove unused local variables
--   3. Preserve v14pn2_load_scope & pn2_patch_workspace behaviors
--   4. Reload PostgREST schema cache automatically on push
-- ============================================================================

begin;

create index if not exists pn2_reports_scope_end_idx
  on public.pn2_reports (workspace_id, funding_source, fiscal_year, end_date desc);

create index if not exists pn2_contracts_scope_idx
  on public.pn2_contracts (workspace_id, funding_source, fiscal_year)
  where not archived;

create index if not exists pn2_import_runs_ordinal_idx
  on public.pn2_import_runs (workspace_id, ordinal asc);

create index if not exists pn2_audit_workspace_rev_idx
  on public.pn2_audit (workspace_id, revision desc, created_at desc);

create index if not exists pn2_registry_segments_lookup_idx
  on public.pn2_registry_segments (workspace_id, registry_id, ordinal);

create index if not exists pn2_registry_personnel_lookup_idx
  on public.pn2_registry_personnel (workspace_id, registry_id, role, ordinal);

CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;existing jsonb;ext jsonb;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select CASE WHEN nullif(current_setting('pn2.delta_report_ids',true),'') IS NULL THEN public.pn2_hydrate_document(document,false) ELSE public.pn2_hydrate_changed(document,current_setting('pn2.delta_report_ids')::jsonb) END,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 history_list:=payload->'reports';report_list:=history_list;project_list:=payload->'projects';
 delta_ids:=nullif(current_setting('pn2.delta_report_ids',true),'')::jsonb;
 if delta_ids is not null then select coalesce(jsonb_agg(x),'[]') into report_list from jsonb_array_elements(history_list) x where delta_ids @> jsonb_build_array(x->>'id');end if;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x where delta_ids is null or delta_ids @> jsonb_build_array(x->>'id');
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(history_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select key, value from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=coalesce(previous_entries->e.key,payload->'settings'->'reportBaselines'->(r->>'id')->e.key);
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();

 set constraints all deferred;
 perform public.pn2_delete_removed_projection(payload,old_doc);
 if old_doc->'years' is distinct from payload->'years' or old_doc->'yearCodes' is distinct from payload->'yearCodes' then
 for v in select value from jsonb_array_elements(payload->'years')loop insert into public.pn2_fiscal_years(workspace_id,year,code) values(uid,(v#>>'{}')::integer,payload->'yearCodes'->>(v#>>'{}')) on conflict(workspace_id,year) do update set code=excluded.code where pn2_fiscal_years is distinct from excluded;end loop;
 end if;
 if old_doc->'categories' is distinct from payload->'categories' then
 for v in select value from jsonb_array_elements(payload->'categories')loop insert into public.pn2_categories values(uid,v->>'id',v->>'name') on conflict(workspace_id,id) do update set name=excluded.name where pn2_categories is distinct from excluded;end loop;
 end if;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_contractors is distinct from excluded;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_personnel(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_personnel existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_personnel is distinct from excluded;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_types is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]'))loop
  if nullif(v->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types where workspace_id=uid and id=v->>'typeId') then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
  insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) values(uid,v->>'id',v->>'name',nullif(v->>'typeId',''),coalesce((v->>'archived')::boolean,false),nullif(v->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,type_id=excluded.type_id,archived=excluded.archived,code=excluded.code where pn2_work_names is distinct from excluded;end loop;
 end if;
 for v in select value from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]'))loop insert into public.pn2_funding_sources values(uid,v->>'id',v->>'name') on conflict(workspace_id,id) do update set name=excluded.name where pn2_funding_sources is distinct from excluded;end loop;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_budget_accounts is distinct from excluded;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_codes is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 for v in select value from jsonb_array_elements(coalesce(payload->'workNames','[]')) loop
  for ext in select value from jsonb_array_elements(coalesce(v->'codeIds','[]')) loop insert into public.pn2_work_name_codes values(uid,v->>'id',ext#>>'{}') on conflict do nothing;end loop;
 end loop;
 end if;
 if old_doc->'projects' is distinct from payload->'projects' then
 for p in select value from jsonb_array_elements(project_list) WHERE nullif(current_setting('pn2.changed_collections',true),'') IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(current_setting('pn2.changed_collections')::jsonb->'projects'->'upsert','[]')) q WHERE q->>'id'=value->>'id') loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source,registry_id,contractor_id,supervisor_id,work_name_id,work_type_id) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'),nullif(p->>'registryId',''),nullif(p->>'contractorId',''),nullif(p->>'supervisorId',''),nullif(p->>'workNameId',''),nullif(p->>'workTypeId','')) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,category_id=excluded.category_id,title=excluded.title,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor=excluded.contractor,supervisor=excluded.supervisor,archived=excluded.archived,payload=excluded.payload,contractor_id=excluded.contractor_id,supervisor_id=excluded.supervisor_id,work_name_id=excluded.work_name_id,work_type_id=excluded.work_type_id,funding_source=excluded.funding_source,registry_id=excluded.registry_id where pn2_contracts is distinct from excluded;
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  for v in select value from jsonb_array_elements(p->'extensions')loop insert into public.pn2_extensions values(uid,v->>'id',p->>'id',(v->>'days')::integer,v->>'reference',(v->>'approved')::boolean,v) on conflict(workspace_id,id) do update set contract_id=excluded.contract_id,days=excluded.days,approval_reference=excluded.approval_reference,approved=excluded.approved,payload=excluded.payload where pn2_extensions is distinct from excluded;end loop;
 end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list)loop
  if r=old_reports->(r->>'id') then continue;end if;
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots'-'settingsSnapshot',coalesce(r->>'funding','DOH')) on conflict(workspace_id,id) do update set fiscal_year=excluded.fiscal_year,start_date=excluded.start_date,end_date=excluded.end_date,reference_date=excluded.reference_date,locked=excluded.locked,imported=excluded.imported,title=excluded.title,payload=excluded.payload,funding_source=excluded.funding_source where pn2_reports is distinct from excluded;
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
 end loop;

 if old_doc->'contractRegistry' is distinct from payload->'contractRegistry' then
 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) WHERE nullif(current_setting('pn2.changed_collections',true),'') IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(current_setting('pn2.changed_collections')::jsonb->'contractRegistry'->'upsert','[]')) q WHERE q->>'id'=value->>'id') loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false)) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,funding_source=excluded.funding_source,title=excluded.title,work_code=excluded.work_code,budget_account=excluded.budget_account,signed_date=excluded.signed_date,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor_raw=excluded.contractor_raw,contractor_id=excluded.contractor_id,contractor_needs_review=excluded.contractor_needs_review,contract_value=excluded.contract_value,actual_cost=excluded.actual_cost,quantity=excluded.quantity,unit=excluded.unit,final_payment_date=excluded.final_payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date,work_type_id=excluded.work_type_id,project_id=excluded.project_id,payload=excluded.payload,budget_account_id=excluded.budget_account_id,work_code_id=excluded.work_code_id,work_name_id=excluded.work_name_id,supervisor_id=excluded.supervisor_id,archived=excluded.archived where pn2_contract_registry is distinct from excluded;
 end loop;

 end if;
 if old_doc->'contractors' is distinct from payload->'contractors' then
 update public.pn2_contractors c set address=coalesce(x->>'address',''),phone=coalesce(x->>'phone','') from jsonb_array_elements(payload->'contractors') x where c.workspace_id=uid and c.id=x->>'id' and row(c.address,c.phone) is distinct from row(coalesce(x->>'address',''),coalesce(x->>'phone',''));
 end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then UPDATE public.pn2_personnel n SET position_name=coalesce(x->>'position',''),person_roles=coalesce(x->'personRoles','[]') FROM jsonb_array_elements(payload->'supervisors') x WHERE n.workspace_id=uid AND n.id=x->>'id' AND row(n.position_name,n.person_roles) IS DISTINCT FROM row(coalesce(x->>'position',''),coalesce(x->'personRoles','[]'));end if;
 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;

CREATE OR REPLACE FUNCTION public.pn2_amend_report(report_id text, entries_patch jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;r jsonb;before_r jsonb;change record;e jsonb;old_e jsonb;prior numeric;changed_actual boolean;changed_weekly boolean;later jsonb;later_e jsonb;new_weekly numeric;affected jsonb:='[]';result jsonb;ts text:=now()::text;previous_flag text;has_changes boolean:=false;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into doc,rev from public.pn2_workspaces where workspace_id=uid for update;
 if doc is null then raise exception 'ไม่พบพื้นที่ข้อมูล';end if;
 if expected_revision<>rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 select value into r from jsonb_array_elements(doc->'reports') x where x->>'id'=report_id;
 if r is null then raise exception 'ไม่พบรายงาน';end if;before_r:=r;
 if jsonb_typeof(entries_patch)<>'object' or entries_patch='{}' then raise exception 'ไม่มีข้อมูลเปลี่ยนแปลง';end if;
 for change in select key, value from jsonb_each(entries_patch) loop
  if not (r->'entries' ? change.key) then raise exception 'ไม่พบสัญญาในรายงาน';end if;
  if jsonb_typeof(change.value)<>'object' or exists(select 1 from jsonb_object_keys(change.value) k where k not in ('plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate')) then raise exception 'ช่องแก้ไขไม่ถูกต้อง';end if;
  old_e:=r->'entries'->change.key;e:=old_e||change.value;
  changed_actual:=(e->>'actual')::numeric<>(old_e->>'actual')::numeric;
  changed_weekly:=(e->>'weekly')::numeric<>(old_e->>'weekly')::numeric;
  if changed_actual or changed_weekly then
   if nullif(r->>'start','') is null or nullif(r->>'end','') is null then raise exception 'รายงานไม่มีช่วงวันที่ จึงยังแก้เปอร์เซ็นต์ย้อนหลังไม่ได้';end if;
   select coalesce((x->'entries'->change.key->>'actual')::numeric,0) into prior from jsonb_array_elements(doc->'reports') x where x->>'id'<>report_id and (x->>'end')::date<(r->>'start')::date and x->'entries' ? change.key order by (x->>'end')::date desc limit 1;
   prior:=coalesce(prior,(doc->'settings'->'reportBaselines'->report_id->change.key->>'actual')::numeric,0);
   if changed_actual then e:=jsonb_set(e,'{weekly}',to_jsonb(round((e->>'actual')::numeric-prior,2)));else e:=jsonb_set(e,'{actual}',to_jsonb(round(prior+(e->>'weekly')::numeric,2)));end if;
  end if;
  if nullif(e->>'deliveryDate','')::date>nullif(e->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
  if e->>'payment'='เบิกจ่ายแล้ว' and nullif(e->>'acceptanceDate','')::date>nullif(e->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
  if e->>'payment'='เบิกจ่ายแล้ว' and nullif(e->>'paymentDate','') is not null then
   e:=jsonb_set(e,'{note}',to_jsonb(format('เบิกจ่ายแล้ว วันที่ %s %s %s',extract(day from (e->>'paymentDate')::date)::integer,(array['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'])[extract(month from (e->>'paymentDate')::date)::integer],extract(year from (e->>'paymentDate')::date)::integer+543)));
  elsif old_e->>'payment'='เบิกจ่ายแล้ว' and e->>'payment'<>'เบิกจ่ายแล้ว' and e->>'note' like 'เบิกจ่ายแล้ว วันที่ %' then e:=jsonb_set(e,'{note}','""');end if;
  if e<>old_e then has_changes:=true;end if;
  r:=jsonb_set(r,array['entries',change.key],e);
  if (e->>'actual')::numeric<>(old_e->>'actual')::numeric then
   prior:=(e->>'actual')::numeric;
   for later in select value from jsonb_array_elements(doc->'reports') x where (x->>'end')::date>(r->>'end')::date and x->'entries' ? change.key order by (x->>'end')::date loop
    later_e:=later->'entries'->change.key;new_weekly:=round((later_e->>'actual')::numeric-prior,2);
    if new_weekly<0 or new_weekly>100 then raise exception 'ผลงานสะสมใหม่มากกว่าสัปดาห์ถัดไป กรุณาตรวจผลงานสะสมให้สอดคล้องกัน';end if;
    if new_weekly<>(later_e->>'weekly')::numeric then
     later:=jsonb_set(later,array['entries',change.key,'weekly'],to_jsonb(new_weekly));
     later:=later||jsonb_build_object('modifiedAt',ts,'amendedVersion',coalesce((later->>'amendedVersion')::integer,0)+1);
     affected:=affected||jsonb_build_array(later->>'id');
     doc:=jsonb_set(doc,'{reports}',(select jsonb_agg(case when x->>'id'=later->>'id' then later else x end order by ord) from jsonb_array_elements(doc->'reports') with ordinality as v(x,ord)));
    end if;prior:=(later_e->>'actual')::numeric;
   end loop;
  end if;
 end loop;
 if not has_changes then raise exception 'ยังไม่มีข้อมูลเปลี่ยนแปลง';end if;
 r:=r||jsonb_build_object('modifiedAt',ts,'amendedVersion',coalesce((r->>'amendedVersion')::integer,0)+1);
 doc:=jsonb_set(doc,'{reports}',(select jsonb_agg(case when x->>'id'=report_id then r else x end order by ord) from jsonb_array_elements(doc->'reports') with ordinality as v(x,ord)));
 doc:=jsonb_set(doc,'{amendments}',(select jsonb_agg(x order by ord) from (select x,ord from jsonb_array_elements(jsonb_build_array(jsonb_build_object('reportId',report_id,'at',ts,'beforeEntries',before_r->'entries','afterEntries',r->'entries','affectedReports',affected))||coalesce(doc->'amendments','[]')) with ordinality as v(x,ord) limit 100) kept));
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(jsonb_build_object('id',md5(random()::text||ts),'at',ts,'action','แก้ไขรายงานย้อนหลัง '||(r->>'title')))||coalesce(doc->'audit','[]'));
 previous_flag:=current_setting('pn2.amending',true);perform set_config('pn2.amending','yes',true);
 if doc ? 'contractRegistry' then
  for change in select key, value from jsonb_each(entries_patch) loop
   e:=r->'entries'->change.key;
   doc:=jsonb_set(doc,'{contractRegistry}',coalesce((select jsonb_agg(case when x->>'projectId'=change.key then x
    || case when change.value ? 'deliveryDate' then jsonb_build_object('deliveryDate',coalesce(e->>'deliveryDate','')) else '{}'::jsonb end
    || case when change.value ? 'acceptanceDate' then jsonb_build_object('acceptanceDate',coalesce(e->>'acceptanceDate','')) else '{}'::jsonb end
    || case when change.value ? 'paymentDate' then jsonb_build_object('finalPaymentDate',coalesce(e->>'paymentDate','')) else '{}'::jsonb end
    else x end) from jsonb_array_elements(doc->'contractRegistry') x),'[]'));
  end loop;
 end if;
 perform set_config('pn2.delta_report_ids',(affected||jsonb_build_array(report_id))::text,true);
 result:=public.pn2_save_workspace(doc,expected_revision);
 perform set_config('pn2.delta_report_ids','',true);
 perform set_config('pn2.amending',coalesce(previous_flag,''),true);
 insert into public.pn2_report_amendments(workspace_id,report_id,before_report,after_report,affected_reports) values(uid,report_id,before_r,r,affected);
 select public.pn2_hydrate_document(document,false) into doc from public.pn2_workspaces where workspace_id=uid;
 return result||jsonb_build_object('document',doc);
end $function$
;

NOTIFY pgrst, 'reload schema';

commit;

-- Source: 20261020152951_compatible_writes_and_batch_projection.sql
-- Preserve current scoped writes and native personnel/route data; repair legacy view writes.
begin;
DO $repair$
DECLARE f record; body text;
BEGIN
 FOR f IN SELECT p.oid,pg_get_functiondef(p.oid) definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname='pn2_delete_removed_projection'
 LOOP
  body:=regexp_replace(f.definition,'DELETE FROM public\.pn2_registry_work_links[^;]*;','PERFORM 1;','gi');
  EXECUTE body;
 END LOOP;
END $repair$;
CREATE OR REPLACE FUNCTION public.pn2_save_workspace(payload jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;existing jsonb;ext jsonb;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
 -- No user session, email, password, or Supabase Auth record required.
 -- Serializes the first insert too; optimistic revision prevents silent overwrites.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select CASE WHEN nullif(current_setting('pn2.delta_report_ids',true),'') IS NULL THEN public.pn2_hydrate_document(document,false) ELSE public.pn2_hydrate_changed(document,current_setting('pn2.delta_report_ids')::jsonb) END,revision into old_doc,old_rev from public.pn2_workspaces where workspace_id=uid for update;
 old_rev:=coalesce(old_rev,0);
 -- An empty bootstrap workspace may be initialized from the original JSON.
 if old_doc is not null and jsonb_array_length(old_doc->'projects')=0 and not exists(select 1 from jsonb_array_elements(old_doc->'reports') x where x->>'id'<>'EMPTY') then old_doc:=null;end if;
 if expected_revision<>old_rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then payload:=(payload-'importHistory')||jsonb_build_object('importHistory',coalesce(old_doc->'importHistory','[]'::jsonb));end if;
 if payload->>'version'<>'1' or jsonb_typeof(payload->'projects')<>'array' or jsonb_typeof(payload->'reports')<>'array' or jsonb_typeof(payload->'categories')<>'array' or jsonb_typeof(payload->'years')<>'array' or jsonb_array_length(payload->'reports')=0 then raise exception 'รูปแบบข้อมูลไม่ถูกต้อง';end if;
 if octet_length(payload::text)>30000000 then raise exception 'ข้อมูลเกินขนาด 30 MB';end if;
 -- Cache report collections once: repeated array expansion spilled megabytes to disk per report.
 history_list:=payload->'reports';report_list:=history_list;project_list:=payload->'projects';
 delta_ids:=nullif(current_setting('pn2.delta_report_ids',true),'')::jsonb;
 if delta_ids is not null then select coalesce(jsonb_agg(x),'[]') into report_list from jsonb_array_elements(history_list) x where delta_ids @> jsonb_build_array(x->>'id');end if;
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO old_reports FROM jsonb_array_elements(coalesce(old_doc->'reports','[]'::jsonb)) x where delta_ids is null or delta_ids @> jsonb_build_array(x->>'id');
 SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
 if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' then
  for v in select value from jsonb_each(old_reports) where (value->>'locked')::boolean loop
   existing:=new_reports->(v->>'id');
   if existing is null then raise exception 'ลบรายงานที่เก็บแล้วไม่ได้';end if;
   if existing<>v and current_setting('pn2.amending',true) is distinct from 'yes' then raise exception 'ใช้ปุ่มแก้ไขรายงานย้อนหลังเพื่อบันทึกประวัติ';end if;
  end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list) loop
  if r=old_reports->(r->>'id') and coalesce((r->>'locked')::boolean,false) then continue;end if;
  if coalesce((r->>'imported')::boolean,false) then
   if old_doc is not null and current_setting('pn2.importing',true) is distinct from 'yes' and coalesce(old_reports->(r->>'id')->>'imported','false')<>'true' then raise exception 'เพิ่มประวัตินำเข้าได้เฉพาะการเริ่มพื้นที่ข้อมูล';end if;
  else
   if (r->>'end')::date-(r->>'start')::date<>6 or (r->>'reference')::date<>(r->>'end')::date or extract(isodow from (r->>'end')::date)<>1 then raise exception 'รอบรายงานต้องเป็นอังคารถึงจันทร์';end if;
  end if;
  previous_entries:='{}'::jsonb;
  if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
   -- Read prior reports once per changed report, not once for every contract.
   SELECT coalesce(jsonb_object_agg(contract_id,entry),'{}'::jsonb) INTO previous_entries FROM (
    SELECT DISTINCT ON (item.key) item.key AS contract_id,item.value AS entry
    FROM jsonb_array_elements(history_list) WITH ORDINALITY AS hist(x,ord)
    CROSS JOIN LATERAL jsonb_each(x->'entries') item
    WHERE nullif(x->>'end','')::date<(r->>'start')::date
     AND coalesce(x->>'funding','DOH')=coalesce(r->>'funding','DOH')
     AND (x->>'year' IS NULL OR x->>'year'=r->>'year')
    ORDER BY item.key,nullif(x->>'end','')::date DESC,ord
   ) prior_rows;
  end if;
  for e in select key,value from jsonb_each(r->'entries') loop
   v:=e.value;
   if nullif(v->>'deliveryDate','')::date>nullif(v->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
   if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'acceptanceDate','')::date>nullif(v->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
   if (v->>'plan')::numeric not between 0 and 100 or (v->>'weekly')::numeric not between 0 and 100 or (v->>'actual')::numeric not between 0 and 100 then raise exception 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 และ 100';end if;
   if not coalesce((r->>'imported')::boolean,false) and current_setting('pn2.importing',true) is distinct from 'yes' then
    if (r->>'locked')::boolean then p:=r->'snapshots'->e.key;else select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;end if;
    if coalesce(p->>'funding','DOH')<>coalesce(r->>'funding','DOH') or (p->>'year')::integer<>(r->>'year')::integer then raise exception 'สัญญาไม่ตรงกับกลุ่มงบหรือปีงบประมาณของรายงาน';end if;
    prev:=coalesce(previous_entries->e.key,payload->'settings'->'reportBaselines'->(r->>'id')->e.key);
    -- An inherited paid legacy row may have no documented day. Keep it unknown in drafts.
    -- Newly paid rows still require a day, and closing any new report requires complete dates.
    if v->>'payment'='เบิกจ่ายแล้ว' and nullif(v->>'paymentDate','') is null
     and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true'
     and (coalesce((r->>'locked')::boolean,false) or coalesce(prev->>'payment','')<>'เบิกจ่ายแล้ว' or nullif(prev->>'paymentDate','') is not null)
     then raise exception 'สัญญา %: กรุณาบันทึกวันที่เบิกจ่ายก่อนปิดรายงาน',e.key;end if;
    prior_actual:=coalesce((prev->>'actual')::numeric,0);
    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
    if (r->>'locked')::boolean and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
     select value into p from jsonb_array_elements(project_list) where value->>'id'=e.key;
     if p is null or p<>(r->'snapshots'->e.key) then raise exception 'ข้อมูลสัญญาขณะปิดรายงานไม่ตรงกับทะเบียน';end if;
    end if;
   end if;
  end loop;
 end loop;
 new_rev:=old_rev+1;
 insert into public.pn2_workspaces(workspace_id,revision,document)values(uid,new_rev,payload||jsonb_build_object('revision',new_rev))on conflict(workspace_id)do update set revision=new_rev,document=excluded.document,updated_at=now();

 set constraints all deferred;
 perform public.pn2_delete_removed_projection(payload,old_doc);
 if old_doc->'years' is distinct from payload->'years' or old_doc->'yearCodes' is distinct from payload->'yearCodes' then
 insert into public.pn2_fiscal_years(workspace_id,year,code) select uid,(x.value#>>'{}')::integer,payload->'yearCodes'->>(x.value#>>'{}') from jsonb_array_elements(payload->'years') x(value) on conflict(workspace_id,year) do update set code=excluded.code where pn2_fiscal_years is distinct from excluded;
 end if;
 if old_doc->'categories' is distinct from payload->'categories' then
 insert into public.pn2_categories(workspace_id,id,name) select uid,x.value->>'id',x.value->>'name' from jsonb_array_elements(payload->'categories') x(value) on conflict(workspace_id,id) do update set name=excluded.name where pn2_categories is distinct from excluded;
 end if;

 if old_doc->'contractors' is distinct from payload->'contractors' then insert into public.pn2_contractors(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'contractors','[]')) AS master_row(value) left join public.pn2_contractors existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_contractors is distinct from excluded;end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then insert into public.pn2_personnel(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'supervisors','[]')) AS master_row(value) left join public.pn2_personnel existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_personnel is distinct from excluded;end if;
 if old_doc->'workTypes' is distinct from payload->'workTypes' then insert into public.pn2_work_types(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workTypes','[]')) AS master_row(value) left join public.pn2_work_types existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_types is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 if exists(select 1 from jsonb_array_elements(coalesce(payload->'workNames','[]')) x(value) where nullif(x.value->>'typeId','') is not null and not exists(select 1 from public.pn2_work_types t where t.workspace_id=uid and t.id=x.value->>'typeId')) then raise exception 'ประเภทงานของชื่องานไม่มีในทะเบียน';end if;
 insert into public.pn2_work_names(workspace_id,id,name,type_id,archived,code) select uid,x.value->>'id',x.value->>'name',nullif(x.value->>'typeId',''),coalesce((x.value->>'archived')::boolean,false),nullif(x.value->>'code','') from jsonb_array_elements(coalesce(payload->'workNames','[]')) x(value) on conflict(workspace_id,id) do update set name=excluded.name,type_id=excluded.type_id,archived=excluded.archived,code=excluded.code where pn2_work_names is distinct from excluded;
 end if;
 insert into public.pn2_funding_sources(workspace_id,id,name) select uid,x.value->>'id',x.value->>'name' from jsonb_array_elements(coalesce(payload->'fundingSources','[{"id":"DOH","name":"กรมทางหลวง"},{"id":"PROVINCE","name":"งบจังหวัด"}]')) x(value) on conflict(workspace_id,id) do update set name=excluded.name where pn2_funding_sources is distinct from excluded;

 if old_doc->'budgetAccounts' is distinct from payload->'budgetAccounts' then insert into public.pn2_budget_accounts(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'budgetAccounts','[]')) AS master_row(value) left join public.pn2_budget_accounts existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_budget_accounts is distinct from excluded;end if;
 if old_doc->'workCodes' is distinct from payload->'workCodes' then insert into public.pn2_work_codes(workspace_id,id,name,archived,code) select uid,master_row.value->>'id',master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','') from jsonb_array_elements(coalesce(payload->'workCodes','[]')) AS master_row(value) left join public.pn2_work_codes existing on existing.workspace_id=uid and existing.id=master_row.value->>'id' where existing.id is null or row(existing.name,existing.archived,existing.code) is distinct from row(master_row.value->>'name',coalesce((master_row.value->>'archived')::boolean,false),nullif(master_row.value->>'code','')) on conflict(workspace_id,id) do update set name=excluded.name,archived=excluded.archived,code=excluded.code where pn2_work_codes is distinct from excluded;end if;
 if old_doc->'workNames' is distinct from payload->'workNames' then
 insert into public.pn2_work_name_codes(workspace_id,work_name_id,work_code_id) select uid,x.value->>'id',c.value#>>'{}' from jsonb_array_elements(coalesce(payload->'workNames','[]')) x(value) cross join lateral jsonb_array_elements(coalesce(x.value->'codeIds','[]')) c(value) on conflict do nothing;
 end if;
 if old_doc->'projects' is distinct from payload->'projects' then
 for p in select value from jsonb_array_elements(project_list) WHERE nullif(current_setting('pn2.changed_collections',true),'') IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(current_setting('pn2.changed_collections')::jsonb->'projects'->'upsert','[]')) q WHERE q->>'id'=value->>'id') loop
  insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,supervisor,archived,payload,funding_source,registry_id,contractor_id,supervisor_id,work_name_id,work_type_id) values(uid,p->>'id',p->>'contract',(p->>'year')::integer,p->>'category',p->>'title',(p->>'start')::date,(p->>'end')::date,(p->>'duration')::integer,p->>'contractor',coalesce(p->>'supervisor',''),coalesce((p->>'archived')::boolean,false),p,coalesce(p->>'funding','DOH'),nullif(p->>'registryId',''),nullif(p->>'contractorId',''),nullif(p->>'supervisorId',''),nullif(p->>'workNameId',''),nullif(p->>'workTypeId','')) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,category_id=excluded.category_id,title=excluded.title,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor=excluded.contractor,supervisor=excluded.supervisor,archived=excluded.archived,payload=excluded.payload,contractor_id=excluded.contractor_id,supervisor_id=excluded.supervisor_id,work_name_id=excluded.work_name_id,work_type_id=excluded.work_type_id,funding_source=excluded.funding_source,registry_id=excluded.registry_id where pn2_contracts is distinct from excluded;
  if not exists(select 1 from public.pn2_funding_sources where workspace_id=uid and id=coalesce(p->>'funding','DOH')) then raise exception 'กลุ่มงบไม่มีในทะเบียน';end if;
  insert into public.pn2_extensions(workspace_id,id,contract_id,days,approval_reference,approved,payload) select uid,x.value->>'id',p->>'id',(x.value->>'days')::integer,x.value->>'reference',(x.value->>'approved')::boolean,x.value from jsonb_array_elements(coalesce(p->'extensions','[]')) x(value) on conflict(workspace_id,id) do update set contract_id=excluded.contract_id,days=excluded.days,approval_reference=excluded.approval_reference,approved=excluded.approved,payload=excluded.payload where pn2_extensions is distinct from excluded;
 end loop;
 end if;
 for r in select value from jsonb_array_elements(report_list)loop
  if r=old_reports->(r->>'id') then continue;end if;
  insert into public.pn2_reports(workspace_id,id,fiscal_year,start_date,end_date,reference_date,locked,imported,title,payload,funding_source) values(uid,r->>'id',(r->>'year')::integer,(r->>'start')::date,(r->>'end')::date,(r->>'reference')::date,(r->>'locked')::boolean,(r->>'imported')::boolean,r->>'title',r-'entries'-'snapshots'-'settingsSnapshot',coalesce(r->>'funding','DOH')) on conflict(workspace_id,id) do update set fiscal_year=excluded.fiscal_year,start_date=excluded.start_date,end_date=excluded.end_date,reference_date=excluded.reference_date,locked=excluded.locked,imported=excluded.imported,title=excluded.title,payload=excluded.payload,funding_source=excluded.funding_source where pn2_reports is distinct from excluded;
  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
 end loop;

 if old_doc->'contractRegistry' is distinct from payload->'contractRegistry' then
 for v in select value from jsonb_array_elements(coalesce(payload->'contractRegistry','[]')) WHERE nullif(current_setting('pn2.changed_collections',true),'') IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(current_setting('pn2.changed_collections')::jsonb->'contractRegistry'->'upsert','[]')) q WHERE q->>'id'=value->>'id') loop
  insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,work_code,budget_account,signed_date,start_date,end_date,base_days,contractor_raw,contractor_id,contractor_needs_review,contract_value,actual_cost,quantity,unit,final_payment_date,delivery_date,acceptance_date,work_type_id,project_id,payload,budget_account_id,work_code_id,work_name_id,supervisor_id,archived) values(uid,v->>'id',v->>'contract',(v->>'year')::integer,v->>'funding',v->>'title',v->>'workCode',v->>'budgetAccount',nullif(v->>'signedAt','')::date,(v->>'start')::date,(v->>'end')::date,(v->>'duration')::integer,v->>'contractorRaw',nullif(v->>'contractorId',''),coalesce((v->>'contractorNeedsReview')::boolean,true),nullif(v->>'contractValue','')::numeric,nullif(v->>'actualCost','')::numeric,nullif(v->>'quantity','')::numeric,v->>'unit',nullif(v->>'finalPaymentDate','')::date,nullif(v->>'deliveryDate','')::date,nullif(v->>'acceptanceDate','')::date,nullif(v->>'workTypeId',''),nullif(v->>'projectId',''),v,nullif(v->>'budgetAccountId',''),nullif(v->>'workCodeId',''),nullif(v->>'workNameId',''),nullif(v->>'supervisorId',''),coalesce((v->>'archived')::boolean,false)) on conflict(workspace_id,id) do update set contract_no=excluded.contract_no,fiscal_year=excluded.fiscal_year,funding_source=excluded.funding_source,title=excluded.title,work_code=excluded.work_code,budget_account=excluded.budget_account,signed_date=excluded.signed_date,start_date=excluded.start_date,end_date=excluded.end_date,base_days=excluded.base_days,contractor_raw=excluded.contractor_raw,contractor_id=excluded.contractor_id,contractor_needs_review=excluded.contractor_needs_review,contract_value=excluded.contract_value,actual_cost=excluded.actual_cost,quantity=excluded.quantity,unit=excluded.unit,final_payment_date=excluded.final_payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date,work_type_id=excluded.work_type_id,project_id=excluded.project_id,payload=excluded.payload,budget_account_id=excluded.budget_account_id,work_code_id=excluded.work_code_id,work_name_id=excluded.work_name_id,supervisor_id=excluded.supervisor_id,archived=excluded.archived where pn2_contract_registry is distinct from excluded;
 end loop;

 end if;
 if old_doc->'contractors' is distinct from payload->'contractors' then
 update public.pn2_contractors c set address=coalesce(x->>'address',''),phone=coalesce(x->>'phone','') from jsonb_array_elements(payload->'contractors') x where c.workspace_id=uid and c.id=x->>'id' and row(c.address,c.phone) is distinct from row(coalesce(x->>'address',''),coalesce(x->>'phone',''));
 end if;
 if old_doc->'supervisors' is distinct from payload->'supervisors' then UPDATE public.pn2_personnel n SET position_name=coalesce(x->>'position',''),person_roles=coalesce(x->'personRoles','[]') FROM jsonb_array_elements(payload->'supervisors') x WHERE n.workspace_id=uid AND n.id=x->>'id' AND row(n.position_name,n.person_roles) IS DISTINCT FROM row(coalesce(x->>'position',''),coalesce(x->'personRoles','[]'));end if;
 insert into public.pn2_audit(workspace_id,revision,action) values(uid,new_rev,coalesce(payload->'audit'->0->>'action','เริ่มพื้นที่ข้อมูล'));
 return jsonb_build_object('revision',new_rev);
end $function$
;
CREATE OR REPLACE FUNCTION public.pn2_amend_report(report_id text, entries_patch jsonb, expected_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001';doc jsonb;rev bigint;r jsonb;before_r jsonb;change record;e jsonb;old_e jsonb;prior numeric;changed_actual boolean;changed_weekly boolean;later jsonb;later_e jsonb;new_weekly numeric;affected jsonb:='[]';result jsonb;ts text:=now()::text;previous_flag text;has_changes boolean:=false;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select document,revision into doc,rev from public.pn2_workspaces where workspace_id=uid for update;
 doc:=public.pn2_hydrate_changed(doc,coalesce((select jsonb_agg(x->>'id') from jsonb_array_elements(doc->'reports') x where x->>'id'=report_id or (exists(select 1 from jsonb_each(entries_patch) e where e.value ?| array['actual','weekly']) and exists(select 1 from jsonb_array_elements(doc->'reports') target where target->>'id'=report_id and coalesce(x->>'funding','DOH')=coalesce(target->>'funding','DOH') and x->>'year'=target->>'year' and x->>'end'>target->>'end'))),'[]'));
 if doc is null then raise exception 'ไม่พบพื้นที่ข้อมูล';end if;
 if expected_revision<>rev then raise exception 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';end if;
 select value into r from jsonb_array_elements(doc->'reports') x where x->>'id'=report_id;
 if r is null then raise exception 'ไม่พบรายงาน';end if;before_r:=r;
 if jsonb_typeof(entries_patch)<>'object' or entries_patch='{}' then raise exception 'ไม่มีข้อมูลเปลี่ยนแปลง';end if;
 for change in select key, value from jsonb_each(entries_patch) loop
  if not (r->'entries' ? change.key) then raise exception 'ไม่พบสัญญาในรายงาน';end if;
  if jsonb_typeof(change.value)<>'object' or exists(select 1 from jsonb_object_keys(change.value) k where k not in ('plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate')) then raise exception 'ช่องแก้ไขไม่ถูกต้อง';end if;
  old_e:=r->'entries'->change.key;e:=old_e||change.value;
  changed_actual:=(e->>'actual')::numeric<>(old_e->>'actual')::numeric;
  changed_weekly:=(e->>'weekly')::numeric<>(old_e->>'weekly')::numeric;
  if changed_actual or changed_weekly then
   if nullif(r->>'start','') is null or nullif(r->>'end','') is null then raise exception 'รายงานไม่มีช่วงวันที่ จึงยังแก้เปอร์เซ็นต์ย้อนหลังไม่ได้';end if;
   select coalesce((x->'entries'->change.key->>'actual')::numeric,0) into prior from jsonb_array_elements(doc->'reports') x where x->>'id'<>report_id and (x->>'end')::date<(r->>'start')::date and x->'entries' ? change.key order by (x->>'end')::date desc limit 1;
   prior:=coalesce(prior,(doc->'settings'->'reportBaselines'->report_id->change.key->>'actual')::numeric,0);
   if changed_actual then e:=jsonb_set(e,'{weekly}',to_jsonb(round((e->>'actual')::numeric-prior,2)));else e:=jsonb_set(e,'{actual}',to_jsonb(round(prior+(e->>'weekly')::numeric,2)));end if;
  end if;
  if nullif(e->>'deliveryDate','')::date>nullif(e->>'acceptanceDate','')::date then raise exception 'วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ';end if;
  if e->>'payment'='เบิกจ่ายแล้ว' and nullif(e->>'acceptanceDate','')::date>nullif(e->>'paymentDate','')::date then raise exception 'วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ';end if;
  if e->>'payment'='เบิกจ่ายแล้ว' and nullif(e->>'paymentDate','') is not null then
   e:=jsonb_set(e,'{note}',to_jsonb(format('เบิกจ่ายแล้ว วันที่ %s %s %s',extract(day from (e->>'paymentDate')::date)::integer,(array['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'])[extract(month from (e->>'paymentDate')::date)::integer],extract(year from (e->>'paymentDate')::date)::integer+543)));
  elsif old_e->>'payment'='เบิกจ่ายแล้ว' and e->>'payment'<>'เบิกจ่ายแล้ว' and e->>'note' like 'เบิกจ่ายแล้ว วันที่ %' then e:=jsonb_set(e,'{note}','""');end if;
  if e<>old_e then has_changes:=true;end if;
  r:=jsonb_set(r,array['entries',change.key],e);
  if (e->>'actual')::numeric<>(old_e->>'actual')::numeric then
   prior:=(e->>'actual')::numeric;
   for later in select value from jsonb_array_elements(doc->'reports') x where (x->>'end')::date>(r->>'end')::date and x->'entries' ? change.key order by (x->>'end')::date loop
    later_e:=later->'entries'->change.key;new_weekly:=round((later_e->>'actual')::numeric-prior,2);
    if new_weekly<0 or new_weekly>100 then raise exception 'ผลงานสะสมใหม่มากกว่าสัปดาห์ถัดไป กรุณาตรวจผลงานสะสมให้สอดคล้องกัน';end if;
    if new_weekly<>(later_e->>'weekly')::numeric then
     later:=jsonb_set(later,array['entries',change.key,'weekly'],to_jsonb(new_weekly));
     later:=later||jsonb_build_object('modifiedAt',ts,'amendedVersion',coalesce((later->>'amendedVersion')::integer,0)+1);
     affected:=affected||jsonb_build_array(later->>'id');
     doc:=jsonb_set(doc,'{reports}',(select jsonb_agg(case when x->>'id'=later->>'id' then later else x end order by ord) from jsonb_array_elements(doc->'reports') with ordinality as v(x,ord)));
    end if;prior:=(later_e->>'actual')::numeric;
   end loop;
  end if;
 end loop;
 if not has_changes then raise exception 'ยังไม่มีข้อมูลเปลี่ยนแปลง';end if;
 r:=r||jsonb_build_object('modifiedAt',ts,'amendedVersion',coalesce((r->>'amendedVersion')::integer,0)+1);
 doc:=jsonb_set(doc,'{reports}',(select jsonb_agg(case when x->>'id'=report_id then r else x end order by ord) from jsonb_array_elements(doc->'reports') with ordinality as v(x,ord)));
 doc:=jsonb_set(doc,'{amendments}',(select jsonb_agg(x order by ord) from (select x,ord from jsonb_array_elements(jsonb_build_array(jsonb_build_object('reportId',report_id,'at',ts,'beforeEntries',before_r->'entries','afterEntries',r->'entries','affectedReports',affected))||coalesce(doc->'amendments','[]')) with ordinality as v(x,ord) limit 100) kept));
 doc:=jsonb_set(doc,'{audit}',jsonb_build_array(jsonb_build_object('id',md5(random()::text||ts),'at',ts,'action','แก้ไขรายงานย้อนหลัง '||(r->>'title')))||coalesce(doc->'audit','[]'));
 previous_flag:=current_setting('pn2.amending',true);perform set_config('pn2.amending','yes',true);
 if doc ? 'contractRegistry' then
  for change in select key, value from jsonb_each(entries_patch) loop
   e:=r->'entries'->change.key;
   doc:=jsonb_set(doc,'{contractRegistry}',coalesce((select jsonb_agg(case when x->>'projectId'=change.key then x
    || case when change.value ? 'deliveryDate' then jsonb_build_object('deliveryDate',coalesce(e->>'deliveryDate','')) else '{}'::jsonb end
    || case when change.value ? 'acceptanceDate' then jsonb_build_object('acceptanceDate',coalesce(e->>'acceptanceDate','')) else '{}'::jsonb end
    || case when change.value ? 'paymentDate' then jsonb_build_object('finalPaymentDate',coalesce(e->>'paymentDate','')) else '{}'::jsonb end
    else x end) from jsonb_array_elements(doc->'contractRegistry') x),'[]'));
  end loop;
 end if;
 perform set_config('pn2.delta_report_ids',(affected||jsonb_build_array(report_id))::text,true);
 result:=public.pn2_save_workspace(doc,expected_revision);
 perform set_config('pn2.delta_report_ids','',true);
 perform set_config('pn2.amending',coalesce(previous_flag,''),true);
 insert into public.pn2_report_amendments(workspace_id,report_id,before_report,after_report,affected_reports) values(uid,report_id,before_r,r,affected);
 select public.pn2_hydrate_document(document,false) into doc from public.pn2_workspaces where workspace_id=uid;
 return result||jsonb_build_object('document',doc);
end $function$;
CREATE OR REPLACE FUNCTION public.pn2_release_compatibility() RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $check$
 SELECT jsonb_build_object('version','19.0.0','coldSnapshotsSafe',EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='pn2_amend_report' AND position('pn2_hydrate_changed(doc' in p.prosrc)>0),'viewWritesSafe',NOT EXISTS(
 SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'));
$check$;
GRANT EXECUTE ON FUNCTION public.pn2_release_compatibility() TO anon,authenticated;
notify pgrst, 'reload schema';
commit;

-- Source: 20261020230140_add_p301_asset_register.sql
-- Additive, idempotent migration; preserve existing data.
begin;
alter table public.pn2_contractors add column if not exists address text not null default '';
alter table public.pn2_contractors add column if not exists phone text not null default '';
alter table public.pn2_work_codes add column if not exists recognition_type text not null default 'asset' check(recognition_type in ('asset','expense'));
alter table public.pn2_work_codes add column if not exists asset_category text not null default '';
alter table public.pn2_work_codes add column if not exists gl_account text not null default '';
alter table public.pn2_work_codes add column if not exists useful_life_years integer not null default 0 check(useful_life_years between 0 and 100);
alter table public.pn2_work_codes add column if not exists depreciation_rate numeric(7,2) not null default 0 check(depreciation_rate between 0 and 100);
alter table public.pn2_work_codes add column if not exists default_feature text not null default '-';
alter table public.pn2_work_codes add column if not exists variants jsonb not null default '[]'::jsonb check(jsonb_typeof(variants)='array');
create table if not exists public.pn2_p301_records(
 workspace_id uuid not null, registry_id text not null, overrides jsonb not null default '{}'::jsonb check(jsonb_typeof(overrides)='object'),
 updated_at timestamptz not null default now(),primary key(workspace_id,registry_id),
 foreign key(workspace_id,registry_id) references public.pn2_contract_registry(workspace_id,id) on delete cascade deferrable initially deferred
);
alter table public.pn2_p301_records enable row level security;
do $policy$ begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='pn2_p301_records' and policyname='pn2_p301_shared_read') then
  create policy pn2_p301_shared_read on public.pn2_p301_records for select to anon,authenticated using(true);
 end if;
end $policy$;
grant select on public.pn2_p301_records to anon,authenticated;
create index if not exists pn2_work_codes_asset_class_idx on public.pn2_work_codes(workspace_id,recognition_type,asset_category);
-- Generated from p301WorkRule; tests compare native rules with the frontend defaults.
create or replace function public.pn2_p301_work_rule(work_code text) returns jsonb language sql immutable set search_path=public as $rules$
 select coalesce($map${"11100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11400":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"11600":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12400":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"13000":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"14110":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"20510":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"","usefulLifeYears":40,"depreciationRate":2.5,"defaultFeature":"อาคารหลัก","variants":[{"feature":"อาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":40,"rate":2.5},{"feature":"สิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":15,"rate":6.67}]},"20520":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"","usefulLifeYears":40,"depreciationRate":2.5,"defaultFeature":"อาคารหลัก","variants":[{"feature":"อาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":40,"rate":2.5},{"feature":"สิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":15,"rate":6.67}]},"20530":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"ปรับปรุงอาคารหลัก","variants":[{"feature":"ปรับปรุงอาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":10,"rate":10},{"feature":"ปรับปรุงสิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":5,"rate":20},{"feature":"ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)","recognitionType":"expense","usefulLifeYears":0,"rate":0}]},"20540":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"ปรับปรุงอาคารหลัก","variants":[{"feature":"ปรับปรุงอาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":10,"rate":10},{"feature":"ปรับปรุงสิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":5,"rate":20},{"feature":"ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)","recognitionType":"expense","usefulLifeYears":0,"rate":0}]},"21100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21600":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21700":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21800":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21900":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22000":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22600":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"23100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"24100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"31200":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31310":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":8,"depreciationRate":12.5,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":8,"rate":12.5,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33,"label":"ปรับปรุง/ซ่อมแซม"}]},"31320":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":8,"depreciationRate":12.5,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":8,"rate":12.5,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33,"label":"ปรับปรุง/ซ่อมแซม"}]},"31410":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31420":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31500":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31510":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"32100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"32300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]}}$map$::jsonb->work_code,'{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]}'::jsonb);
$rules$;
revoke execute on function public.pn2_p301_work_rule(text) from public,anon,authenticated;
create or replace function public.pn2_project_p301(input_doc jsonb,uid uuid) returns void language plpgsql set search_path=public as $projection$
begin
 insert into public.pn2_p301_records(workspace_id,registry_id,overrides)
 select uid,r.value->>'id',r.value->'p301' from jsonb_array_elements(coalesce(input_doc->'contractRegistry','[]'::jsonb)) r(value)
 join public.pn2_contract_registry c on c.workspace_id=uid and c.id=r.value->>'id'
 where jsonb_typeof(r.value->'p301')='object' and r.value->'p301'<>'{}'::jsonb
 on conflict(workspace_id,registry_id) do update set overrides=excluded.overrides,updated_at=now()
 where pn2_p301_records.overrides is distinct from excluded.overrides;
 delete from public.pn2_p301_records p where p.workspace_id=uid and not exists(
 select 1 from jsonb_array_elements(coalesce(input_doc->'contractRegistry','[]'::jsonb)) r(value)
 where r.value->>'id'=p.registry_id and jsonb_typeof(r.value->'p301')='object' and r.value->'p301'<>'{}'::jsonb);
 insert into public.pn2_work_codes(workspace_id,id,name,recognition_type,asset_category,gl_account,useful_life_years,depreciation_rate,default_feature,variants)
 select uid,rule.payload->>'id',rule.payload->>'name',coalesce(rule.payload->>'recognitionType','asset'),coalesce(rule.payload->>'assetCategory',''),coalesce(rule.payload->>'glAccount',''),coalesce(nullif(rule.payload->>'usefulLifeYears','')::integer,0),coalesce(nullif(rule.payload->>'depreciationRate','')::numeric,0),coalesce(rule.payload->>'defaultFeature','-'),coalesce(rule.payload->'variants','[]'::jsonb)
 from jsonb_array_elements(coalesce(input_doc->'workCodes','[]'::jsonb)) w(value)
 cross join lateral (select public.pn2_p301_work_rule(w.value->>'name')||w.value as payload) rule
 on conflict(workspace_id,id) do update set recognition_type=excluded.recognition_type,asset_category=excluded.asset_category,gl_account=excluded.gl_account,useful_life_years=excluded.useful_life_years,depreciation_rate=excluded.depreciation_rate,default_feature=excluded.default_feature,variants=excluded.variants
 where row(pn2_work_codes.recognition_type,pn2_work_codes.asset_category,pn2_work_codes.gl_account,pn2_work_codes.useful_life_years,pn2_work_codes.depreciation_rate,pn2_work_codes.default_feature,pn2_work_codes.variants)
 is distinct from row(excluded.recognition_type,excluded.asset_category,excluded.gl_account,excluded.useful_life_years,excluded.depreciation_rate,excluded.default_feature,excluded.variants);
end $projection$;
revoke execute on function public.pn2_project_p301(jsonb,uuid) from public,anon,authenticated;
create or replace function public.pn2_p301_projection_trigger() returns trigger language plpgsql set search_path=public as $trigger$
declare current_doc jsonb;
begin
 if old.document->'contractRegistry' is not distinct from new.document->'contractRegistry' and old.document->'workCodes' is not distinct from new.document->'workCodes' then return new;end if;
 select w.document into current_doc from public.pn2_workspaces w where w.workspace_id=new.workspace_id;
 perform public.pn2_project_p301(current_doc,new.workspace_id);
 return new;
end $trigger$;
revoke execute on function public.pn2_p301_projection_trigger() from public,anon,authenticated;
do $trigger_install$ begin
 if not exists(select 1 from pg_trigger where tgname='pn2_p301_project_at_commit' and tgrelid='public.pn2_workspaces'::regclass) then
  create constraint trigger pn2_p301_project_at_commit after update on public.pn2_workspaces deferrable initially deferred for each row execute function public.pn2_p301_projection_trigger();
 end if;
end $trigger_install$;
select public.pn2_project_p301(w.document,w.workspace_id) from public.pn2_workspaces w;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','20.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- Source: 20261020232734_p301_projection_in_save_transaction.sql
-- Additive, idempotent migration; preserve existing data.
begin;
-- Projection must run before the existing SECURITY DEFINER save returns.
-- A deferred invoker trigger fires as anon after that boundary on PostgreSQL.
-- Keep helpers private; do not grant public projection writes or add new elevated RPCs.
drop trigger if exists pn2_p301_project_at_commit on public.pn2_workspaces;
drop function if exists public.pn2_p301_projection_trigger();
do $install$ declare definition text;anchor text:='return jsonb_build_object(''revision'',new_rev);'; begin
 select pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure) into definition;
 if position('perform public.pn2_project_p301(payload,uid)' in definition)=0 then
  if position(anchor in definition)=0 then raise exception 'Unknown save contract: cannot safely attach P301 projection';end if;
  execute replace(definition,anchor,'if old_doc->''contractRegistry'' is distinct from payload->''contractRegistry'' or old_doc->''workCodes'' is distinct from payload->''workCodes'' then perform public.pn2_project_p301(payload,uid);end if; '||anchor);
 end if;
end $install$;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','20.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0 and not exists(select 1 from pg_trigger where tgname='pn2_p301_project_at_commit' and tgrelid='public.pn2_workspaces'::regclass));
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- Source: 20261021005031_asset_route_history_and_report_layouts.sql
-- Additive, idempotent migration; preserve existing data.
begin;
-- Fresh consolidated schema also needs this existing native segment relation.
create table if not exists public.pn2_registry_segments(workspace_id uuid not null,registry_id text not null,ordinal integer not null check(ordinal>0),road_no text,control_section text,section_name text,km_start text,km_end text,direction text,note text,primary key(workspace_id,registry_id,ordinal),foreign key(workspace_id,registry_id) references public.pn2_contract_registry(workspace_id,id) on delete cascade deferrable initially deferred);
alter table public.pn2_registry_segments enable row level security;
create table if not exists public.pn2_asset_locations(
 workspace_id uuid not null references public.pn2_workspaces(workspace_id) on delete cascade,id text not null,
 road_no text not null,control_section text not null,section_name text not null default '',
 primary key(workspace_id,id),unique(workspace_id,road_no,control_section),check(btrim(road_no)<>'' and btrim(control_section)<>'')
);
create table if not exists public.pn2_asset_project_links(
 workspace_id uuid not null,asset_id text not null,registry_id text not null,segment_ordinal integer not null,
 primary key(workspace_id,asset_id,registry_id,segment_ordinal),
 foreign key(workspace_id,asset_id) references public.pn2_asset_locations(workspace_id,id) on delete cascade,
 foreign key(workspace_id,registry_id,segment_ordinal) references public.pn2_registry_segments(workspace_id,registry_id,ordinal) on delete cascade deferrable initially deferred
);
alter table public.pn2_asset_locations enable row level security;
alter table public.pn2_asset_project_links enable row level security;
revoke all on public.pn2_asset_locations,public.pn2_asset_project_links from anon,authenticated;
create index if not exists pn2_asset_project_registry_idx on public.pn2_asset_project_links(workspace_id,registry_id,segment_ordinal);
create index if not exists pn2_asset_road_control_idx on public.pn2_asset_locations(workspace_id,road_no,control_section);
create or replace function public.pn2_project_asset_routes(input_doc jsonb,uid uuid) returns void language plpgsql set search_path='' as $projection$
begin
 if jsonb_typeof(input_doc) is distinct from 'object' then raise exception 'Asset projection requires a workspace document';end if;
 insert into public.pn2_asset_locations(workspace_id,id,road_no,control_section,section_name)
 select uid,'ROAD-'||md5(jsonb_build_array(btrim(s.road_no),btrim(s.control_section))::text),btrim(s.road_no),btrim(s.control_section),max(coalesce(s.section_name,''))
 from public.pn2_registry_segments s where s.workspace_id=uid and nullif(btrim(s.road_no),'') is not null and nullif(btrim(s.control_section),'') is not null
 group by btrim(s.road_no),btrim(s.control_section)
 on conflict(workspace_id,id) do update set section_name=excluded.section_name where pn2_asset_locations.section_name is distinct from excluded.section_name;
 insert into public.pn2_asset_project_links(workspace_id,asset_id,registry_id,segment_ordinal)
 select uid,a.id,s.registry_id,s.ordinal from public.pn2_registry_segments s join public.pn2_asset_locations a
 on a.workspace_id=s.workspace_id and a.road_no=btrim(s.road_no) and a.control_section=btrim(s.control_section) where s.workspace_id=uid
 on conflict(workspace_id,asset_id,registry_id,segment_ordinal) do nothing;
 delete from public.pn2_asset_project_links l where l.workspace_id=uid and not exists(select 1 from public.pn2_registry_segments s join public.pn2_asset_locations a on a.workspace_id=s.workspace_id and a.road_no=btrim(s.road_no) and a.control_section=btrim(s.control_section) where s.workspace_id=l.workspace_id and s.registry_id=l.registry_id and s.ordinal=l.segment_ordinal and a.id=l.asset_id);
 delete from public.pn2_asset_locations a where a.workspace_id=uid and not exists(select 1 from public.pn2_asset_project_links l where l.workspace_id=a.workspace_id and l.asset_id=a.id);
end $projection$;
revoke all on function public.pn2_project_asset_routes(jsonb,uuid) from public,anon,authenticated;
do $install$ declare definition text; begin
 select pg_get_functiondef('public.pn2_project_p301(jsonb,uuid)'::regprocedure) into definition;
 if position('perform public.pn2_project_asset_routes(input_doc,uid)' in definition)=0 then
  -- Function delimiter spelling is not stable in pg_get_functiondef. Insert before the last END in the body.
  select p.prosrc into definition from pg_proc p where p.oid='public.pn2_project_p301(jsonb,uuid)'::regprocedure;
  if definition !~* 'end\s*$' then raise exception 'Unknown P301 projection contract';end if;
  definition:=regexp_replace(definition,'end\s*$','perform public.pn2_project_asset_routes(input_doc,uid); end','i');
  execute 'create or replace function public.pn2_project_p301(input_doc jsonb,uid uuid) returns void language plpgsql set search_path=public as '||quote_literal(definition);
 end if;
end $install$;
select public.pn2_project_asset_routes(w.document,w.workspace_id) from public.pn2_workspaces w;
create or replace function public.pn2_load_asset_history(requested_route text default null,requested_control text default null,requested_year integer default null,requested_funding text default null)
returns jsonb language sql stable security definer set search_path='' set statement_timeout='15s' as $history$
 with scope as(select w.workspace_id,w.revision,w.document from public.pn2_workspaces w where w.workspace_id='00000000-0000-0000-0000-000000000001'::uuid),
 catalog as(select a.id,a.road_no,a.control_section,a.section_name,count(distinct c.id) as contract_count from scope w join public.pn2_asset_locations a on a.workspace_id=w.workspace_id join public.pn2_asset_project_links l on l.workspace_id=a.workspace_id and l.asset_id=a.id join public.pn2_contract_registry c on c.workspace_id=l.workspace_id and c.id=l.registry_id where (requested_year is null or c.fiscal_year=requested_year) and (requested_funding is null or c.funding_source=requested_funding) group by a.id,a.road_no,a.control_section,a.section_name),
 chosen as(select a.id,a.road_no,a.control_section,a.section_name from catalog a where (nullif(requested_route,'') is null or a.road_no=btrim(requested_route)) and (nullif(requested_control,'') is null or a.control_section=btrim(requested_control)) order by a.road_no,a.control_section limit 1),
 records as(select distinct c.id,c.fiscal_year,c.acceptance_date,c.signed_date,c.contract_no,c.payload from scope w join public.pn2_asset_project_links l on l.workspace_id=w.workspace_id join chosen a on a.id=l.asset_id join public.pn2_contract_registry c on c.workspace_id=l.workspace_id and c.id=l.registry_id where (requested_year is null or c.fiscal_year=requested_year) and (requested_funding is null or c.funding_source=requested_funding))
 select jsonb_build_object('revision',w.revision,'asset',(select jsonb_build_object('id',a.id,'routeNumber',a.road_no,'controlSection',a.control_section,'sectionName',a.section_name) from chosen a),'assets',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'routeNumber',a.road_no,'controlSection',a.control_section,'sectionName',a.section_name,'contractCount',a.contract_count) order by a.road_no,a.control_section) from catalog a),'[]'::jsonb),'contractRegistry',coalesce((select jsonb_agg(r.payload order by coalesce(r.acceptance_date,r.signed_date),r.fiscal_year,r.contract_no,r.id) from records r),'[]'::jsonb),'years',coalesce(w.document->'years','[]'::jsonb),'fundingSources',coalesce(w.document->'fundingSources','[]'::jsonb),'unlinkedContracts',(select count(1) from public.pn2_contract_registry c where c.workspace_id=w.workspace_id and (requested_year is null or c.fiscal_year=requested_year) and (requested_funding is null or c.funding_source=requested_funding) and not exists(select 1 from public.pn2_asset_project_links l where l.workspace_id=c.workspace_id and l.registry_id=c.id))) from scope w;
$history$;
revoke all on function public.pn2_load_asset_history(text,text,integer,text) from public;
grant execute on function public.pn2_load_asset_history(text,text,integer,text) to anon,authenticated;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','21.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null and position('perform public.pn2_project_asset_routes(input_doc,uid)' in pg_get_functiondef('public.pn2_project_p301(jsonb,uuid)'::regprocedure))>0);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- Source: 20261021041807_integrate_sheet_depreciation_and_form_studios.sql
-- v22 authoritative sheet rules; business data is seeded through the audited import owner.
begin;
create or replace function public.pn2_p301_work_rule(work_code text) returns jsonb language sql immutable set search_path=public as $rules$
 select coalesce($map${"11100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}],"sourceRows":[2,3]},"11200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"11400":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":10,"rate":10}],"sourceRows":[4]},"11600":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}],"sourceRows":[5,6]},"12100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}],"sourceRows":[7,8]},"12200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"12400":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"13000":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}],"sourceRows":[9,10]},"14110":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":15,"rate":6.67}]},"20500":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"20510":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"1205010101","usefulLifeYears":40,"depreciationRate":2.5,"defaultFeature":"-","variants":[{"feature":"อาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":40,"rate":2.5},{"feature":"สิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":15,"rate":6.67}],"sourceRows":[12,13]},"20520":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"1205020101","usefulLifeYears":40,"depreciationRate":2.5,"defaultFeature":"-","variants":[{"feature":"อาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":40,"rate":2.5},{"feature":"สิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":15,"rate":6.67}],"sourceRows":[15,16]},"20530":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"1205010101","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ปรับปรุงอาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":20,"rate":5},{"feature":"ปรับปรุงสิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":8,"rate":12.5},{"feature":"ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)","recognitionType":"expense","usefulLifeYears":0,"rate":0}],"sourceRows":[17,18,19]},"20540":{"recognitionType":"asset","assetCategory":"สิ่งก่อสร้าง","glAccount":"1205020101","usefulLifeYears":20,"depreciationRate":5,"defaultFeature":"-","variants":[{"feature":"ปรับปรุงอาคารหลัก","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":20,"rate":5},{"feature":"ปรับปรุงสิ่งก่อสร้างประกอบ","assetCategory":"สิ่งก่อสร้าง","usefulLifeYears":8,"rate":12.5},{"feature":"ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)","recognitionType":"expense","usefulLifeYears":0,"rate":0}],"sourceRows":[20,21,22]},"21000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[24]},"21200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[25]},"21300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[26]},"21400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[27]},"21500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[28]},"21600":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[29]},"21700":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21800":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"21900":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22000":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"22100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[31]},"22150":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[32]},"22200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[33]},"22250":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[34]},"22300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[35]},"22350":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[36]},"22400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[37]},"22500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[38]},"22600":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[39]},"23000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"23100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[41]},"23200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[42]},"23300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[43]},"23400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[44]},"24000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"24100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[46]},"24200":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[47]},"25000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"25100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[49]},"25200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[50]},"25300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[51]},"25400":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[52]},"25500":{"recognitionType":"asset","assetCategory":"สะพาน","glAccount":"1208050101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สะพาน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[53]},"25600":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33}],"sourceRows":[54]},"25700":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[55]},"25800":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[56]},"25900":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33}],"sourceRows":[57]},"26000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"26100":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33}],"sourceRows":[59]},"26200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[60]},"26300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[61]},"26400":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[62]},"26500":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[63]},"27000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"27100":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[65]},"27200":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[66]},"28000":{"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]},"28100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"ถนน","usefulLifeYears":3,"rate":33.33}],"sourceRows":[68]},"28200":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":15,"rate":6.67}],"sourceRows":[69]},"28300":{"recognitionType":"expense","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[],"sourceRows":[70]},"29000":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":3,"depreciationRate":33.33,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33}],"sourceRows":[72]},"31200":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31310":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":8,"depreciationRate":12.5,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":8,"rate":12.5,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33,"label":"ปรับปรุง/ซ่อมแซม"}]},"31320":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":8,"depreciationRate":12.5,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":8,"rate":12.5,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":3,"rate":33.33,"label":"ปรับปรุง/ซ่อมแซม"}]},"31400":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[73]},"31410":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[74]},"31420":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[75]},"31500":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[76]},"31510":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10,"label":"ติดตั้งใหม่"},{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20,"label":"ปรับปรุง/ซ่อมแซม"}]},"31700":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":15,"depreciationRate":6.67,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":15,"rate":6.67}],"sourceRows":[77]},"31800":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[78]},"32000":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[79]},"32100":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"32300":{"recognitionType":"asset","assetCategory":"ถนน","glAccount":"1208010101","usefulLifeYears":7,"depreciationRate":14.29,"defaultFeature":"ลาดยาง","variants":[{"feature":"ลาดยาง","assetCategory":"ถนน","usefulLifeYears":7,"rate":14.29},{"feature":"คอนกรีต","assetCategory":"ถนน","usefulLifeYears":20,"rate":5}]},"33100":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[80]},"33200":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[81]},"33300":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[82]},"33400":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[83]},"33700":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":10,"depreciationRate":10,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":10,"rate":10}],"sourceRows":[84]},"33800":{"recognitionType":"asset","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","glAccount":"1208050101","usefulLifeYears":5,"depreciationRate":20,"defaultFeature":"-","variants":[{"feature":"-","assetCategory":"สินทรัพย์โครงสร้างพื้นฐานอื่น","usefulLifeYears":5,"rate":20}],"sourceRows":[85]}}$map$::jsonb->btrim(work_code),$fallback${"recognitionType":"asset","assetCategory":"","glAccount":"","usefulLifeYears":0,"depreciationRate":0,"defaultFeature":"-","variants":[]}$fallback$::jsonb);
$rules$;
revoke execute on function public.pn2_p301_work_rule(text) from public,anon,authenticated;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','22.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null and position('perform public.pn2_project_asset_routes(input_doc,uid)' in pg_get_functiondef('public.pn2_project_p301(jsonb,uuid)'::regprocedure))>0,'depreciationSourceReady',position('"20530"' in pg_get_functiondef('public.pn2_p301_work_rule(text)'::regprocedure))>0 and position('"sourceRows"' in pg_get_functiondef('public.pn2_p301_work_rule(text)'::regprocedure))>0);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- Source: 20261021084125_work_catalog_and_p301_day_basis.sql
-- v23 additive catalog projections. The workspace JSON remains the audited write owner.
begin;
alter table public.pn2_p301_records add column if not exists day_count_method text not null default '365' check(day_count_method in ('actual','365','366'));
create table if not exists public.pn2_work_catalog_nodes(
 workspace_id uuid not null references public.pn2_workspaces(workspace_id),node_id text not null,work_code text not null,
 title text not null,node_kind text not null check(node_kind in ('project','activity','group','work')),parent_id text,
 units jsonb not null default '[]'::jsonb check(jsonb_typeof(units)='array'),source_page integer not null check(source_page>0),appendix_page integer,
 edition text not null,source_sha256 text not null,primary key(workspace_id,node_id),
 foreign key(workspace_id,parent_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred
);
create index if not exists pn2_catalog_parent_idx on public.pn2_work_catalog_nodes(workspace_id,parent_id,work_code);
create index if not exists pn2_catalog_code_idx on public.pn2_work_catalog_nodes(workspace_id,work_code,node_kind);
create table if not exists public.pn2_work_catalog_budget_links(
 workspace_id uuid not null,work_code_id text not null,budget_account_id text not null,node_id text not null,
 provenance text not null check(provenance in ('registry','manual')),primary key(workspace_id,work_code_id,budget_account_id),
 foreign key(workspace_id,work_code_id) references public.pn2_work_codes(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,budget_account_id) references public.pn2_budget_accounts(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,node_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred
);
create index if not exists pn2_catalog_budget_idx on public.pn2_work_catalog_budget_links(workspace_id,budget_account_id,work_code_id);
create index if not exists pn2_catalog_link_node_idx on public.pn2_work_catalog_budget_links(workspace_id,node_id);
create table if not exists public.pn2_registry_work_classifications(
 workspace_id uuid not null,registry_id text not null,work_code_id text,node_id text not null,
 project_node_id text,activity_node_id text,budget_account_id text,p301_work_code text not null,
 primary key(workspace_id,registry_id),
 foreign key(workspace_id,registry_id) references public.pn2_contract_registry(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,work_code_id) references public.pn2_work_codes(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,budget_account_id) references public.pn2_budget_accounts(workspace_id,id) on delete cascade deferrable initially deferred,
 foreign key(workspace_id,node_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred,
 foreign key(workspace_id,project_node_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred,
 foreign key(workspace_id,activity_node_id) references public.pn2_work_catalog_nodes(workspace_id,node_id) deferrable initially deferred
);
create index if not exists pn2_registry_catalog_code_idx on public.pn2_registry_work_classifications(workspace_id,work_code_id);
create index if not exists pn2_registry_catalog_node_idx on public.pn2_registry_work_classifications(workspace_id,node_id);
create index if not exists pn2_registry_catalog_project_idx on public.pn2_registry_work_classifications(workspace_id,project_node_id,activity_node_id);
create index if not exists pn2_registry_catalog_activity_idx on public.pn2_registry_work_classifications(workspace_id,activity_node_id);
create index if not exists pn2_registry_catalog_budget_idx on public.pn2_registry_work_classifications(workspace_id,budget_account_id,project_node_id);
alter table public.pn2_work_catalog_nodes enable row level security;
alter table public.pn2_work_catalog_budget_links enable row level security;
alter table public.pn2_registry_work_classifications enable row level security;
-- Private projections: use existing workspace RPCs. No new direct API grants/policies.
revoke all on public.pn2_work_catalog_nodes,public.pn2_work_catalog_budget_links,public.pn2_registry_work_classifications from public,anon,authenticated;
create or replace function public.pn2_p301_depreciation_code(work_code text) returns text language sql immutable set search_path=public as $code$
 select coalesce($map${"10000":"10000","11000":"11000","11100":"11100","11110":"11100","11120":"11100","11200":"11200","11300":"11300","11400":"11400","11500":"11500","11600":"11600","11700":"11700","11710":"11710","11720":"11720","11730":"11730","11740":"11740","11750":"11750","11760":"11760","11770":"11770","11780":"11780","11790":"11790","11800":"11800","11810":"11810","11820":"11820","11830":"11830","11900":"11900","20000":"20000","20100":"20100","20200":"20200","20300":"20300","20400":"20400","20500":"20500","20510":"20510","20520":"20520","20530":"20530","20540":"20540","20550":"20550","20560":"20560","21000":"21000","21100":"21100","21110":"21100","21111":"21100","21112":"21100","21113":"21100","21114":"21100","21115":"21100","21116":"21100","21120":"21100","21121":"21100","21122":"21100","21123":"21100","21124":"21100","21130":"21100","21131":"21100","21132":"21100","21133":"21100","21200":"21200","21201":"21200","21300":"21300","21310":"21300","21311":"21300","21312":"21300","21320":"21300","21321":"21300","21322":"21300","21323":"21300","21324":"21300","21325":"21300","21400":"21400","21410":"21400","21411":"21400","21412":"21400","21420":"21400","21421":"21400","21422":"21400","21423":"21400","21430":"21400","21431":"21400","21432":"21400","21500":"21500","21510":"21500","21520":"21500","21521":"21500","21522":"21500","21530":"21500","21540":"21500","21550":"21500","21560":"21500","21570":"21500","21600":"21600","21610":"21600","21620":"21600","21630":"21600","21640":"21600","21650":"21600","21660":"21600","22000":"22000","22100":"22100","22200":"22200","22300":"22300","22400":"22400","22500":"22500","22600":"22600","23000":"23000","23100":"23100","23200":"23200","23300":"23300","23400":"23400","24000":"24000","24100":"24100","24200":"24200","25000":"25000","25100":"25100","25200":"25200","25300":"25300","25400":"25400","25500":"25500","25600":"25600","25700":"25700","25800":"25800","25900":"25900","26000":"26000","26100":"26100","26200":"26200","26300":"26300","26400":"26400","26500":"26500","27000":"27000","27100":"27100","27200":"27200","28000":"28000","28100":"28100","28200":"28200","28300":"28300","29000":"29000","29100":"29000","29200":"29000","30000":"30000","31000":"31000","31100":"31100","31200":"31200","31210":"31210","31220":"31220","31290":"31290","31300":"31300","31310":"31310","31320":"31320","31390":"31390","31400":"31400","31410":"31410","31411":"31410","31412":"31410","31413":"31410","31420":"31420","31421":"31420","31422":"31420","31430":"31400","31431":"31400","31432":"31400","31433":"31400","31434":"31400","31435":"31400","31500":"31500","31510":"31500","31520":"31500","31590":"31500","31600":"31600","31700":"31700","31710":"31700","31720":"31700","31800":"31800","31900":"31900","32000":"32000","32010":"32000","32020":"32000","33000":"33000","33100":"33100","33110":"33100","33120":"33100","33200":"33200","33210":"33200","33220":"33200","33230":"33200","33290":"33200","33300":"33300","33400":"33400","33500":"33500","33510":"33510","33520":"33520","33530":"33530","33700":"33700","33800":"33800","33810":"33800","33820":"33800"}$map$::jsonb->>trim(work_code),trim(work_code));
$code$;
create or replace function public.pn2_project_work_catalog(input_doc jsonb,uid uuid) returns void language plpgsql set search_path=public as $projection$
declare source jsonb:=input_doc->'settings'->'workCodeCatalog';
begin
 update public.pn2_p301_records p set day_count_method=coalesce(nullif(p.overrides->>'dayCountMethod',''),'365') where p.workspace_id=uid and p.day_count_method is distinct from coalesce(nullif(p.overrides->>'dayCountMethod',''),'365');
 if source is null or jsonb_typeof(source->'nodes') is distinct from 'array' then return;end if;
 if jsonb_array_length(source->'nodes')>2000 then raise exception 'Work catalog exceeds 2000 nodes';end if;
 insert into public.pn2_work_catalog_nodes(workspace_id,node_id,work_code,title,node_kind,parent_id,units,source_page,appendix_page,edition,source_sha256)
 select uid,n.value->>'id',n.value->>'code',n.value->>'name',n.value->>'kind',nullif(n.value->>'parentId',''),coalesce(n.value->'units','[]'::jsonb),(n.value->>'page')::integer,(n.value->>'appendixPage')::integer,source->>'version',source->>'sourceSha256'
 from jsonb_array_elements(source->'nodes') n(value)
 on conflict(workspace_id,node_id) do update set work_code=excluded.work_code,title=excluded.title,node_kind=excluded.node_kind,parent_id=excluded.parent_id,units=excluded.units,source_page=excluded.source_page,appendix_page=excluded.appendix_page,edition=excluded.edition,source_sha256=excluded.source_sha256
 where row(pn2_work_catalog_nodes.work_code,pn2_work_catalog_nodes.title,pn2_work_catalog_nodes.node_kind,pn2_work_catalog_nodes.parent_id,pn2_work_catalog_nodes.units,pn2_work_catalog_nodes.source_page,pn2_work_catalog_nodes.appendix_page,pn2_work_catalog_nodes.edition,pn2_work_catalog_nodes.source_sha256) is distinct from row(excluded.work_code,excluded.title,excluded.node_kind,excluded.parent_id,excluded.units,excluded.source_page,excluded.appendix_page,excluded.edition,excluded.source_sha256);
 delete from public.pn2_work_catalog_budget_links l where l.workspace_id=uid and not exists(select 1 from jsonb_array_elements(coalesce(input_doc->'settings'->'workCodeBudgetLinks','[]'::jsonb)) x(value) join public.pn2_work_codes c on c.workspace_id=uid and c.name=x.value->>'code' where c.id=l.work_code_id and x.value->>'budgetAccountId'=l.budget_account_id);
 insert into public.pn2_work_catalog_budget_links(workspace_id,work_code_id,budget_account_id,node_id,provenance)
 select distinct on(c.id,x.value->>'budgetAccountId') uid,c.id,x.value->>'budgetAccountId',n.node_id,x.value->>'source'
 from jsonb_array_elements(coalesce(input_doc->'settings'->'workCodeBudgetLinks','[]'::jsonb)) x(value)
 join public.pn2_work_codes c on c.workspace_id=uid and c.name=x.value->>'code'
 join public.pn2_work_catalog_nodes n on n.workspace_id=uid and n.work_code=c.name and n.node_id not like '%-admin'
 order by c.id,x.value->>'budgetAccountId',n.node_id
 on conflict(workspace_id,work_code_id,budget_account_id) do update set node_id=excluded.node_id,provenance=excluded.provenance where row(pn2_work_catalog_budget_links.node_id,pn2_work_catalog_budget_links.provenance) is distinct from row(excluded.node_id,excluded.provenance);
 with recursive paths(node_id,work_code,project_id,activity_id) as (
  select n.node_id,n.work_code,n.node_id,null::text from public.pn2_work_catalog_nodes n where n.workspace_id=uid and n.parent_id is null
  union all select n.node_id,n.work_code,p.project_id,case when n.node_kind='activity' then n.node_id else p.activity_id end from paths p join public.pn2_work_catalog_nodes n on n.workspace_id=uid and n.parent_id=p.node_id
 )
 insert into public.pn2_registry_work_classifications(workspace_id,registry_id,work_code_id,node_id,project_node_id,activity_node_id,budget_account_id,p301_work_code)
 select distinct on(r.id) uid,r.id,r.work_code_id,p.node_id,p.project_id,p.activity_id,r.budget_account_id,public.pn2_p301_depreciation_code(r.work_code)
 from public.pn2_contract_registry r join paths p on p.work_code=r.work_code and p.node_id not like '%-admin' where r.workspace_id=uid order by r.id,p.node_id
 on conflict(workspace_id,registry_id) do update set work_code_id=excluded.work_code_id,node_id=excluded.node_id,project_node_id=excluded.project_node_id,activity_node_id=excluded.activity_node_id,budget_account_id=excluded.budget_account_id,p301_work_code=excluded.p301_work_code
 where row(pn2_registry_work_classifications.work_code_id,pn2_registry_work_classifications.node_id,pn2_registry_work_classifications.project_node_id,pn2_registry_work_classifications.activity_node_id,pn2_registry_work_classifications.budget_account_id,pn2_registry_work_classifications.p301_work_code) is distinct from row(excluded.work_code_id,excluded.node_id,excluded.project_node_id,excluded.activity_node_id,excluded.budget_account_id,excluded.p301_work_code);
 delete from public.pn2_registry_work_classifications x where x.workspace_id=uid and not exists(select 1 from public.pn2_contract_registry r join public.pn2_work_catalog_nodes n on n.workspace_id=uid and n.work_code=r.work_code and n.node_id not like '%-admin' where r.workspace_id=uid and r.id=x.registry_id and n.node_id=x.node_id);
end $projection$;
revoke execute on function public.pn2_project_work_catalog(jsonb,uuid),public.pn2_p301_depreciation_code(text) from public,anon,authenticated;
-- Execute inside the established SECURITY DEFINER transaction, after native registry/master writes.
do $install$ declare definition text;anchor text:='return jsonb_build_object(''revision'',new_rev);';begin
 select pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure) into definition;
 if position('perform public.pn2_project_work_catalog(payload,uid)' in definition)=0 then
  if position(anchor in definition)=0 then raise exception 'Unknown save contract: catalog projection was not installed';end if;
  execute replace(definition,anchor,'if old_doc->''contractRegistry'' is distinct from payload->''contractRegistry'' or old_doc->''workCodes'' is distinct from payload->''workCodes'' or old_doc->''budgetAccounts'' is distinct from payload->''budgetAccounts'' or old_doc->''settings''->''workCodeCatalog'' is distinct from payload->''settings''->''workCodeCatalog'' or old_doc->''settings''->''workCodeBudgetLinks'' is distinct from payload->''settings''->''workCodeBudgetLinks'' then perform public.pn2_project_work_catalog(payload,uid);end if; '||anchor);
 end if;
end $install$;
create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
 select jsonb_build_object('version','23.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null,'depreciationSourceReady',true,'workCatalogReady',to_regclass('public.pn2_registry_work_classifications') is not null and position('perform public.pn2_project_work_catalog(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;
commit;
notify pgrst, 'reload schema';

-- Source: 20261022133000_v24_1_ux_and_performance_upgrade.sql
-- Migration: 20261022133000_v24_1_ux_and_performance_upgrade.sql
-- Created at: 2026-10-22T13:30:00+07:00 (Asia/Bangkok)
-- Master Developer Rules & PLANNET DOH v24.1:
-- 1. Create Composite Indexes for Scope filtering on reports/contracts
-- 2. Optimize RPC for On-Demand Report Detail & Idempotent

begin;

create index if not exists pn2_reports_scope_end_idx
  on public.pn2_reports (workspace_id, funding_source, fiscal_year, end_date desc);

create index if not exists pn2_contracts_scope_idx
  on public.pn2_contracts (workspace_id, funding_source, fiscal_year, archived);

create index if not exists pn2_entries_report_contract_idx
  on public.pn2_entries (workspace_id, report_id, contract_id);

create or replace function public.pn2_release_compatibility() returns jsonb language sql stable set search_path=public as $check$
  select jsonb_build_object('version','23.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null,'depreciationSourceReady',true,'workCatalogReady',to_regclass('public.pn2_registry_work_classifications') is not null and position('perform public.pn2_project_work_catalog(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0);
$check$;
grant execute on function public.pn2_release_compatibility() to anon,authenticated;

notify pgrst, 'reload schema';

commit;

-- Source: 20261024101337_fluid_ui_and_rpc_optimization.sql
-- v26 audit correction: paged search uses actual change rows, never downloads cold history into the page.
-- Read-only surface follows the existing shared-workspace access contract. No business data rewrite.
begin;
CREATE OR REPLACE FUNCTION public.pn2_search_history(requested_page integer DEFAULT 1,requested_query text DEFAULT '',requested_kind text DEFAULT 'all') RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET statement_timeout='15s' AS $history$
BEGIN
 RETURN (WITH matching AS MATERIALIZED(
  SELECT r.id,r.ordinal,r.payload,c.value,c.ord
  FROM public.pn2_import_runs r
  CROSS JOIN LATERAL jsonb_array_elements(coalesce(r.payload->'changes','[]'::jsonb)) WITH ORDINALITY c(value,ord)
  WHERE r.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
   AND (coalesce(requested_kind,'all')='all' OR c.value->>'kind'=CASE requested_kind WHEN 'new' THEN 'added' WHEN 'updated' THEN 'updated' WHEN 'removed' THEN 'removed' ELSE '' END)
   AND (coalesce(btrim(requested_query),'')='' OR strpos(lower(concat_ws(' ',r.payload->>'fileName',r.payload->>'format',r.payload->>'source',c.value->>'path')),lower(btrim(requested_query)))>0)
 ), totals AS(SELECT count(*)::integer n FROM matching),
 paging AS(SELECT greatest(1,least(coalesce(requested_page,1),greatest(1,(n+24)/25))) p,n FROM totals),
 page_rows AS(SELECT id,ordinal,payload,value,ord FROM matching ORDER BY ordinal,ord LIMIT 25 OFFSET (SELECT (p-1)*25 FROM paging))
 SELECT jsonb_build_object('revision',(SELECT revision FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid),'page',(SELECT p FROM paging),'total',(SELECT n FROM paging),'pages',greatest(1,((SELECT n FROM paging)+24)/25),
 'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('run',payload-'changes','changeIndex',ord-1,'change',value||jsonb_build_object('before',public.pn2_history_preview(value->'before'),'after',public.pn2_history_preview(value->'after'))) ORDER BY ordinal,ord) FROM page_rows),'[]'::jsonb),
 'audit',coalesce((SELECT jsonb_agg(row_to_json(t)) FROM (SELECT action,created_at AS at FROM public.pn2_audit WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid ORDER BY id DESC LIMIT 20) t),'[]'::jsonb)));
END;
$history$;
REVOKE ALL ON FUNCTION public.pn2_search_history(integer,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_search_history(integer,text,text) TO anon,authenticated;
-- This index duplicates the primary key exactly. Keep the primary key and reverse lookup index.
DROP INDEX IF EXISTS public.pn2_entries_report_contract_idx;
-- Existing readiness flags stay backward compatible; the new client requires paged audit search too.
CREATE OR REPLACE FUNCTION public.pn2_release_compatibility() RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $check$
 SELECT jsonb_build_object('version','23.0.0','viewWritesSafe',not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc ~* '(delete from|insert into) public[.]pn2_registry_work_links'),'coldSnapshotsSafe',position('pn2_hydrate_changed' in pg_get_functiondef('public.pn2_amend_report(text,jsonb,bigint)'::regprocedure))>0,'p301Ready',to_regclass('public.pn2_p301_records') is not null,'p301Transactional',position('perform public.pn2_project_p301(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'assetHistoryReady',to_regclass('public.pn2_asset_project_links') is not null,'depreciationSourceReady',true,'workCatalogReady',to_regclass('public.pn2_registry_work_classifications') is not null and position('perform public.pn2_project_work_catalog(payload,uid)' in pg_get_functiondef('public.pn2_save_workspace(jsonb,bigint)'::regprocedure))>0,'auditSearchReady',to_regprocedure('public.pn2_search_history(integer,text,text)') is not null);
$check$;
commit;
notify pgrst, 'reload schema';

-- Source: 20261024194536_scoped_p301_export.sql
-- Read-only, funding-scoped P301 export. Does not hydrate reports or import history.
begin;
CREATE OR REPLACE FUNCTION public.pn2_load_p301_export(requested_funding text DEFAULT 'DOH') RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' SET statement_timeout='15s' AS $export$
 WITH source AS (SELECT document,revision FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid),
 registry AS (SELECT r.value FROM source s CROSS JOIN LATERAL jsonb_array_elements(coalesce(s.document->'contractRegistry','[]')) r(value) WHERE coalesce(r.value->>'funding','DOH')=requested_funding AND coalesce(r.value->>'deletedAt','')='')
 SELECT jsonb_build_object('revision',s.revision,'activeFunding',requested_funding,'settings',jsonb_build_object('p301',coalesce(s.document#>'{settings,p301}','{}')),
 'contractRegistry',coalesce((SELECT jsonb_agg(value) FROM registry),'[]'),
 'contractors',coalesce((SELECT jsonb_agg(c.value) FROM jsonb_array_elements(coalesce(s.document->'contractors','[]')) c(value) WHERE EXISTS(SELECT 1 FROM registry r WHERE r.value->>'contractorId'=c.value->>'id')),'[]'),
 'workCodes',coalesce((SELECT jsonb_agg(c.value) FROM jsonb_array_elements(coalesce(s.document->'workCodes','[]')) c(value) WHERE EXISTS(SELECT 1 FROM registry r WHERE r.value->>'workCodeId'=c.value->>'id' OR r.value->>'workCode'=c.value->>'name')),'[]')) FROM source s;
$export$;
REVOKE ALL ON FUNCTION public.pn2_load_p301_export(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_p301_export(text) TO anon,authenticated;
notify pgrst, 'reload schema';
commit;

-- Source: 20261024194724_trim_p301_export_metadata.sql
-- Read-only, funding-scoped P301 export. Does not hydrate reports or import history.
begin;
CREATE OR REPLACE FUNCTION public.pn2_load_p301_export(requested_funding text DEFAULT 'DOH') RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' SET statement_timeout='15s' AS $export$
 WITH source AS (SELECT document,revision FROM public.pn2_workspaces WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid),
 registry AS (SELECT (SELECT jsonb_object_agg(k.key,k.value) FROM jsonb_each(r.value) k WHERE k.key=ANY(ARRAY['id','funding','year','contract','title','workCode','workCodeId','contractorId','contractorRaw','signedAt','acceptanceDate','actualCost','contractValue','segments','quantity','unit','p301'])) value FROM source s CROSS JOIN LATERAL jsonb_array_elements(coalesce(s.document->'contractRegistry','[]')) r(value) WHERE coalesce(r.value->>'funding','DOH')=requested_funding AND coalesce(r.value->>'deletedAt','')='')
 SELECT jsonb_build_object('revision',s.revision,'activeFunding',requested_funding,'settings',jsonb_build_object('p301',coalesce(s.document#>'{settings,p301}','{}')),
 'contractRegistry',coalesce((SELECT jsonb_agg(value) FROM registry),'[]'),
 'contractors',coalesce((SELECT jsonb_agg(c.value-ARRAY['dataChange','reviewedAt','sourceSheet','sourceRow','sourceEnd']) FROM jsonb_array_elements(coalesce(s.document->'contractors','[]')) c(value) WHERE EXISTS(SELECT 1 FROM registry r WHERE r.value->>'contractorId'=c.value->>'id')),'[]'),
 'workCodes',coalesce((SELECT jsonb_agg(c.value-ARRAY['dataChange','reviewedAt','sourceSheet','sourceRow','sourceEnd']) FROM jsonb_array_elements(coalesce(s.document->'workCodes','[]')) c(value) WHERE EXISTS(SELECT 1 FROM registry r WHERE r.value->>'workCodeId'=c.value->>'id' OR r.value->>'workCode'=c.value->>'name')),'[]')) FROM source s;
$export$;
REVOKE ALL ON FUNCTION public.pn2_load_p301_export(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_p301_export(text) TO anon,authenticated;
notify pgrst, 'reload schema';
commit;

-- Source: 20261208112158_highway_registry.sql
-- Additive, idempotent migration; preserve existing data.
-- Phase 1 Highway Registry: doh_highway_routes, doh_highway_control_sections, doh_highway_audit_log + pn2_highway_* RPCs.
begin;

create table if not exists public.doh_highway_routes (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  network_owner_code text not null default 'DOH',
  route_code text not null,
  official_name text not null,
  highway_class text not null default 'ทางหลวงแผ่นดิน',
  aliases jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  valid_from date,
  valid_to date,
  source_system text not null default 'manual',
  source_dataset_version text,
  source_record_id text,
  source_updated_at timestamptz,
  import_batch_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doh_highway_routes_owner_nonempty_chk check (btrim(network_owner_code) <> ''),
  constraint doh_highway_routes_code_nonempty_chk check (btrim(route_code) <> ''),
  constraint doh_highway_routes_name_nonempty_chk check (btrim(official_name) <> ''),
  constraint doh_highway_routes_aliases_array_chk check (jsonb_typeof(aliases) = 'array'),
  constraint doh_highway_routes_valid_dates_chk check (valid_to is null or valid_from is null or valid_to >= valid_from)
);

create unique index if not exists doh_highway_routes_owner_code_uidx
  on public.doh_highway_routes (workspace_id, network_owner_code, route_code);

create table if not exists public.doh_highway_control_sections (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  route_id text not null references public.doh_highway_routes(id),
  section_code text not null,
  section_name text not null,
  origin_name text,
  destination_name text,
  km_start_m integer not null check (km_start_m >= 0),
  km_end_m integer not null,
  bureau_code text,
  district_code text,
  subdistrict_code text,
  province_name text not null default 'ปัตตานี',
  amphoe_name text,
  tambon_name text,
  reference_geom jsonb,
  km_direction_status text not null default 'unconfirmed' check (km_direction_status in ('ascending','reversed','unconfirmed')),
  geometry_revision integer not null default 1 check (geometry_revision >= 1),
  is_active boolean not null default true,
  valid_from date,
  valid_to date,
  source_system text not null default 'manual',
  source_dataset_version text,
  source_record_id text,
  source_updated_at timestamptz,
  import_batch_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doh_highway_sections_km_range_chk check (km_end_m > km_start_m),
  constraint doh_highway_sections_code_nonempty_chk check (btrim(section_code) <> ''),
  constraint doh_highway_sections_name_nonempty_chk check (btrim(section_name) <> ''),
  constraint doh_highway_sections_valid_dates_chk check (valid_to is null or valid_from is null or valid_to >= valid_from)
);

create index if not exists doh_highway_sections_route_code_idx
  on public.doh_highway_control_sections (workspace_id, route_id, section_code);

create index if not exists doh_highway_sections_province_idx
  on public.doh_highway_control_sections (workspace_id, province_name, district_code, is_active);

create index if not exists doh_highway_sections_route_id_idx
  on public.doh_highway_control_sections (route_id);

create table if not exists public.doh_highway_audit_log (
  id bigserial primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  entity_kind text not null check (entity_kind in ('route','section')),
  entity_id text not null,
  action text not null,
  before_doc jsonb,
  after_doc jsonb,
  changed_at timestamptz not null default now()
);

create index if not exists doh_highway_audit_entity_idx
  on public.doh_highway_audit_log (workspace_id, entity_kind, entity_id, changed_at desc);

create index if not exists doh_highway_audit_changed_idx
  on public.doh_highway_audit_log (workspace_id, changed_at desc);

alter table public.doh_highway_routes enable row level security;
drop policy if exists shared_read on public.doh_highway_routes;
create policy shared_read on public.doh_highway_routes for select to anon, authenticated using (true);
revoke all on table public.doh_highway_routes from anon, authenticated;
grant select on table public.doh_highway_routes to anon, authenticated;

alter table public.doh_highway_control_sections enable row level security;
drop policy if exists shared_read on public.doh_highway_control_sections;
create policy shared_read on public.doh_highway_control_sections for select to anon, authenticated using (true);
revoke all on table public.doh_highway_control_sections from anon, authenticated;
grant select on table public.doh_highway_control_sections to anon, authenticated;

alter table public.doh_highway_audit_log enable row level security;
drop policy if exists shared_read on public.doh_highway_audit_log;
create policy shared_read on public.doh_highway_audit_log for select to anon, authenticated using (true);
revoke all on table public.doh_highway_audit_log from anon, authenticated;
grant select on table public.doh_highway_audit_log to anon, authenticated;
revoke all on sequence public.doh_highway_audit_log_id_seq from anon, authenticated;

create or replace function public.pn2_highway_list_registry(
  requested_province text default null,
  requested_query text default null,
  requested_include_inactive boolean default false
) returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_province text := nullif(btrim(coalesce(requested_province, '')), '');
  v_q text := btrim(coalesce(requested_query, ''));
  v_q_lower text := lower(v_q);
  v_q_digits text := case when v_q ~ '^[0-9]+$' then coalesce(nullif(ltrim(v_q, '0'), ''), '0') else null end;
  v_include_inactive boolean := coalesce(requested_include_inactive, false);
  v_routes jsonb;
  v_sections jsonb;
  v_audit jsonb;
begin
  if v_province in ('all', 'ทั้งหมด') then
    v_province := null;
  end if;

  with matched_sections as (
    select
      s.id,
      s.workspace_id,
      s.route_id,
      s.section_code,
      s.section_name,
      s.origin_name,
      s.destination_name,
      s.km_start_m,
      s.km_end_m,
      s.bureau_code,
      s.district_code,
      s.subdistrict_code,
      s.province_name,
      s.amphoe_name,
      s.tambon_name,
      s.reference_geom,
      s.km_direction_status,
      s.geometry_revision,
      s.is_active,
      s.valid_from,
      s.valid_to,
      s.source_system,
      s.source_dataset_version,
      s.source_record_id,
      s.source_updated_at,
      s.import_batch_id,
      s.created_at,
      s.updated_at,
      r.network_owner_code,
      r.route_code,
      r.official_name,
      (
        v_q = ''
        or strpos(lower(concat_ws(' ',
          s.section_code, s.section_name, s.origin_name, s.destination_name,
          s.province_name, s.amphoe_name, s.tambon_name,
          s.bureau_code, s.district_code, s.subdistrict_code
        )), v_q_lower) > 0
        or (v_q_digits is not null and coalesce(nullif(ltrim(s.section_code, '0'), ''), '0') = v_q_digits)
      ) as section_self_match,
      (
        v_q = ''
        or strpos(lower(concat_ws(' ',
          r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text
        )), v_q_lower) > 0
        or (v_q_digits is not null and coalesce(nullif(ltrim(r.route_code, '0'), ''), '0') = v_q_digits)
      ) as route_self_match
    from public.doh_highway_control_sections s
    join public.doh_highway_routes r
      on r.workspace_id = s.workspace_id
     and r.id = s.route_id
    where s.workspace_id = v_uid
      and (v_include_inactive or (s.is_active and r.is_active))
      and (v_province is null or s.province_name = v_province)
  ),
  visible_sections as (
    select
      ms.id,
      ms.workspace_id,
      ms.route_id,
      ms.section_code,
      ms.section_name,
      ms.origin_name,
      ms.destination_name,
      ms.km_start_m,
      ms.km_end_m,
      ms.bureau_code,
      ms.district_code,
      ms.subdistrict_code,
      ms.province_name,
      ms.amphoe_name,
      ms.tambon_name,
      ms.reference_geom,
      ms.km_direction_status,
      ms.geometry_revision,
      ms.is_active,
      ms.valid_from,
      ms.valid_to,
      ms.source_system,
      ms.source_dataset_version,
      ms.source_record_id,
      ms.source_updated_at,
      ms.import_batch_id,
      ms.created_at,
      ms.updated_at,
      ms.route_code,
      ms.section_self_match,
      ms.route_self_match
    from matched_sections ms
    where v_q = '' or ms.section_self_match or ms.route_self_match
  ),
  visible_routes as (
    select
      r.id,
      r.workspace_id,
      r.network_owner_code,
      r.route_code,
      r.official_name,
      r.highway_class,
      r.aliases,
      r.is_active,
      r.valid_from,
      r.valid_to,
      r.source_system,
      r.source_dataset_version,
      r.source_record_id,
      r.source_updated_at,
      r.import_batch_id,
      r.created_at,
      r.updated_at
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and (v_include_inactive or r.is_active)
      and (
        (
          v_q = ''
          and (
            v_province is null
            or exists (
              select 1 from visible_sections vs
              where vs.route_id = r.id
            )
            or not exists (
              select 1 from public.doh_highway_control_sections any_s
              where any_s.workspace_id = r.workspace_id
                and any_s.route_id = r.id
                and (v_include_inactive or any_s.is_active)
            )
          )
        )
        or (
          v_q <> ''
          and (
            strpos(lower(concat_ws(' ',
              r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text
            )), v_q_lower) > 0
            or (v_q_digits is not null and coalesce(nullif(ltrim(r.route_code, '0'), ''), '0') = v_q_digits)
            or exists (
              select 1 from visible_sections vs
              where vs.route_id = r.id
            )
          )
        )
      )
  )
  select
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', vr.id,
          'workspace_id', vr.workspace_id,
          'network_owner_code', vr.network_owner_code,
          'route_code', vr.route_code,
          'official_name', vr.official_name,
          'highway_class', vr.highway_class,
          'aliases', vr.aliases,
          'is_active', vr.is_active,
          'valid_from', vr.valid_from,
          'valid_to', vr.valid_to,
          'source_system', vr.source_system,
          'source_dataset_version', vr.source_dataset_version,
          'source_record_id', vr.source_record_id,
          'source_updated_at', vr.source_updated_at,
          'import_batch_id', vr.import_batch_id,
          'created_at', vr.created_at,
          'updated_at', vr.updated_at
        )
        order by vr.network_owner_code, vr.route_code, vr.id
      )
      from visible_routes vr
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', vs.id,
          'workspace_id', vs.workspace_id,
          'route_id', vs.route_id,
          'section_code', vs.section_code,
          'section_name', vs.section_name,
          'origin_name', vs.origin_name,
          'destination_name', vs.destination_name,
          'km_start_m', vs.km_start_m,
          'km_end_m', vs.km_end_m,
          'bureau_code', vs.bureau_code,
          'district_code', vs.district_code,
          'subdistrict_code', vs.subdistrict_code,
          'province_name', vs.province_name,
          'amphoe_name', vs.amphoe_name,
          'tambon_name', vs.tambon_name,
          'reference_geom', vs.reference_geom,
          'km_direction_status', vs.km_direction_status,
          'geometry_revision', vs.geometry_revision,
          'is_active', vs.is_active,
          'valid_from', vs.valid_from,
          'valid_to', vs.valid_to,
          'source_system', vs.source_system,
          'source_dataset_version', vs.source_dataset_version,
          'source_record_id', vs.source_record_id,
          'source_updated_at', vs.source_updated_at,
          'import_batch_id', vs.import_batch_id,
          'created_at', vs.created_at,
          'updated_at', vs.updated_at
        )
        order by vs.route_code, vs.section_code, vs.km_start_m, vs.id
      )
      from visible_sections vs
    ), '[]'::jsonb)
  into v_routes, v_sections;

  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', al.id,
        'workspace_id', al.workspace_id,
        'entity_kind', al.entity_kind,
        'entity_id', al.entity_id,
        'action', al.action,
        'before_doc', al.before_doc,
        'after_doc', al.after_doc,
        'changed_at', al.changed_at
      )
      order by al.changed_at desc, al.id desc
    )
    from (
      select
        a.id,
        a.workspace_id,
        a.entity_kind,
        a.entity_id,
        a.action,
        a.before_doc,
        a.after_doc,
        a.changed_at
      from public.doh_highway_audit_log a
      where a.workspace_id = v_uid
      order by a.changed_at desc, a.id desc
      limit 200
    ) al
  ), '[]'::jsonb)
  into v_audit;

  return jsonb_build_object(
    'routes', v_routes,
    'sections', v_sections,
    'audit', v_audit
  );
end;
$fn$;

revoke all on function public.pn2_highway_list_registry(text, text, boolean) from public;
grant execute on function public.pn2_highway_list_registry(text, text, boolean) to anon, authenticated;

create or replace function public.pn2_highway_upsert_route(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text;
  v_owner text;
  v_code text;
  v_name text;
  v_class text;
  v_aliases jsonb;
  v_is_active boolean;
  v_valid_from date;
  v_valid_to date;
  v_source_system text;
  v_source_dataset_version text;
  v_source_record_id text;
  v_source_updated_at timestamptz;
  v_import_batch_id text;
  v_before jsonb := null;
  v_after jsonb := null;
  v_action text := 'create';
  v_existing_id text := null;
  v_conflict_id text := null;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'รูปแบบข้อมูลสายทางไม่ถูกต้อง';
  end if;

  v_id := nullif(btrim(coalesce(payload->>'id', '')), '');
  v_owner := coalesce(nullif(btrim(coalesce(payload->>'network_owner_code', payload->>'networkOwnerCode', '')), ''), 'DOH');
  v_code := btrim(coalesce(payload->>'route_code', payload->>'routeCode', ''));
  v_name := btrim(coalesce(payload->>'official_name', payload->>'officialName', ''));
  v_class := coalesce(nullif(btrim(coalesce(payload->>'highway_class', payload->>'highwayClass', '')), ''), 'ทางหลวงแผ่นดิน');
  v_aliases := coalesce(payload->'aliases', '[]'::jsonb);
  v_is_active := coalesce((payload->>'is_active')::boolean, (payload->>'isActive')::boolean, true);
  v_valid_from := nullif(btrim(coalesce(payload->>'valid_from', payload->>'validFrom', '')), '')::date;
  v_valid_to := nullif(btrim(coalesce(payload->>'valid_to', payload->>'validTo', '')), '')::date;
  v_source_system := coalesce(nullif(btrim(coalesce(payload->>'source_system', payload->>'sourceSystem', '')), ''), 'manual');
  v_source_dataset_version := nullif(btrim(coalesce(payload->>'source_dataset_version', payload->>'sourceDatasetVersion', '')), '');
  v_source_record_id := nullif(btrim(coalesce(payload->>'source_record_id', payload->>'sourceRecordId', '')), '');
  v_source_updated_at := nullif(btrim(coalesce(payload->>'source_updated_at', payload->>'sourceUpdatedAt', '')), '')::timestamptz;
  v_import_batch_id := nullif(btrim(coalesce(payload->>'import_batch_id', payload->>'importBatchId', '')), '');

  if v_code = '' then
    raise exception 'กรุณาระบุหมายเลขทางหลวง (route_code)';
  end if;
  if v_name = '' then
    raise exception 'กรุณาระบุชื่อสายทางอย่างเป็นทางการ (official_name)';
  end if;
  if jsonb_typeof(v_aliases) <> 'array' then
    raise exception 'aliases ต้องเป็น JSON array';
  end if;
  if v_valid_from is not null and v_valid_to is not null and v_valid_to < v_valid_from then
    raise exception 'วันที่สิ้นสุดผลบังคับต้องไม่น้อยกว่าวันที่เริ่มต้น';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_id is not null then
    select r.id into v_existing_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_id;
  end if;

  if v_existing_id is null then
    select r.id into v_conflict_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and r.network_owner_code = v_owner
      and r.route_code = v_code;

    if v_id is not null and v_conflict_id is not null then
      raise exception 'พบหมายเลขทางหลวงซ้ำในเจ้าของโครงข่ายเดียวกัน: % %', v_owner, v_code;
    end if;
    if v_id is null and v_conflict_id is not null then
      v_existing_id := v_conflict_id;
      v_id := v_conflict_id;
    end if;
  else
    select r.id into v_conflict_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and r.network_owner_code = v_owner
      and r.route_code = v_code
      and r.id <> v_existing_id;
    if v_conflict_id is not null then
      raise exception 'พบหมายเลขทางหลวงซ้ำในเจ้าของโครงข่ายเดียวกัน: % %', v_owner, v_code;
    end if;
  end if;

  if v_existing_id is not null then
    v_action := 'update';
    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_before
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_existing_id;

    update public.doh_highway_routes r
    set
      network_owner_code = v_owner,
      route_code = v_code,
      official_name = v_name,
      highway_class = v_class,
      aliases = v_aliases,
      is_active = v_is_active,
      valid_from = v_valid_from,
      valid_to = v_valid_to,
      source_system = v_source_system,
      source_dataset_version = v_source_dataset_version,
      source_record_id = v_source_record_id,
      source_updated_at = v_source_updated_at,
      import_batch_id = v_import_batch_id,
      updated_at = now()
    where r.workspace_id = v_uid and r.id = v_existing_id;
  else
    if v_id is null then
      v_id := 'HWY-R-' || upper(substr(md5(v_uid::text || '|' || v_owner || '|' || v_code || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));
    end if;

    insert into public.doh_highway_routes (
      id, workspace_id, network_owner_code, route_code, official_name, highway_class,
      aliases, is_active, valid_from, valid_to, source_system, source_dataset_version,
      source_record_id, source_updated_at, import_batch_id
    ) values (
      v_id, v_uid, v_owner, v_code, v_name, v_class,
      v_aliases, v_is_active, v_valid_from, v_valid_to, v_source_system, v_source_dataset_version,
      v_source_record_id, v_source_updated_at, v_import_batch_id
    );
  end if;

  select jsonb_build_object(
    'id', r.id,
    'workspace_id', r.workspace_id,
    'network_owner_code', r.network_owner_code,
    'route_code', r.route_code,
    'official_name', r.official_name,
    'highway_class', r.highway_class,
    'aliases', r.aliases,
    'is_active', r.is_active,
    'valid_from', r.valid_from,
    'valid_to', r.valid_to,
    'source_system', r.source_system,
    'source_dataset_version', r.source_dataset_version,
    'source_record_id', r.source_record_id,
    'source_updated_at', r.source_updated_at,
    'import_batch_id', r.import_batch_id,
    'created_at', r.created_at,
    'updated_at', r.updated_at
  ) into v_after
  from public.doh_highway_routes r
  where r.workspace_id = v_uid and r.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'route', v_id, v_action, v_before, v_after
  );

  return jsonb_build_object(
    'route', v_after,
    'action', v_action
  );
end;
$fn$;

revoke all on function public.pn2_highway_upsert_route(jsonb) from public;
grant execute on function public.pn2_highway_upsert_route(jsonb) to anon, authenticated;

create or replace function public.pn2_highway_upsert_control_section(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text;
  v_route_id text;
  v_section_code text;
  v_section_name text;
  v_origin_name text;
  v_destination_name text;
  v_km_start_raw text;
  v_km_end_raw text;
  v_km_start_m integer;
  v_km_end_m integer;
  v_bureau_code text;
  v_district_code text;
  v_subdistrict_code text;
  v_province_name text;
  v_amphoe_name text;
  v_tambon_name text;
  v_has_geom_key boolean;
  v_geom jsonb;
  v_geom_type text;
  v_line jsonb;
  v_pt jsonb;
  v_lon numeric;
  v_lat numeric;
  v_km_direction_status text;
  v_is_active boolean;
  v_valid_from date;
  v_valid_to date;
  v_source_system text;
  v_source_dataset_version text;
  v_source_record_id text;
  v_source_updated_at timestamptz;
  v_import_batch_id text;
  v_existing_id text := null;
  v_existing_geom jsonb := null;
  v_existing_geom_rev integer := 1;
  v_next_geom_rev integer := 1;
  v_before jsonb := null;
  v_after jsonb := null;
  v_action text := 'create';
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'รูปแบบข้อมูลตอนควบคุมไม่ถูกต้อง';
  end if;

  v_id := nullif(btrim(coalesce(payload->>'id', '')), '');
  v_route_id := btrim(coalesce(payload->>'route_id', payload->>'routeId', ''));
  v_section_code := btrim(coalesce(payload->>'section_code', payload->>'sectionCode', ''));
  v_section_name := btrim(coalesce(payload->>'section_name', payload->>'sectionName', ''));
  v_origin_name := nullif(btrim(coalesce(payload->>'origin_name', payload->>'originName', '')), '');
  v_destination_name := nullif(btrim(coalesce(payload->>'destination_name', payload->>'destinationName', '')), '');
  v_km_start_raw := coalesce(payload->>'km_start_m', payload->>'kmStartM');
  v_km_end_raw := coalesce(payload->>'km_end_m', payload->>'kmEndM');
  v_bureau_code := nullif(btrim(coalesce(payload->>'bureau_code', payload->>'bureauCode', '')), '');
  v_district_code := nullif(btrim(coalesce(payload->>'district_code', payload->>'districtCode', '')), '');
  v_subdistrict_code := nullif(btrim(coalesce(payload->>'subdistrict_code', payload->>'subdistrictCode', '')), '');
  v_province_name := coalesce(nullif(btrim(coalesce(payload->>'province_name', payload->>'provinceName', '')), ''), 'ปัตตานี');
  v_amphoe_name := nullif(btrim(coalesce(payload->>'amphoe_name', payload->>'amphoeName', '')), '');
  v_tambon_name := nullif(btrim(coalesce(payload->>'tambon_name', payload->>'tambonName', '')), '');
  v_km_direction_status := coalesce(nullif(btrim(coalesce(payload->>'km_direction_status', payload->>'kmDirectionStatus', '')), ''), 'unconfirmed');
  v_is_active := coalesce((payload->>'is_active')::boolean, (payload->>'isActive')::boolean, true);
  v_valid_from := nullif(btrim(coalesce(payload->>'valid_from', payload->>'validFrom', '')), '')::date;
  v_valid_to := nullif(btrim(coalesce(payload->>'valid_to', payload->>'validTo', '')), '')::date;
  v_source_system := coalesce(nullif(btrim(coalesce(payload->>'source_system', payload->>'sourceSystem', '')), ''), 'manual');
  v_source_dataset_version := nullif(btrim(coalesce(payload->>'source_dataset_version', payload->>'sourceDatasetVersion', '')), '');
  v_source_record_id := nullif(btrim(coalesce(payload->>'source_record_id', payload->>'sourceRecordId', '')), '');
  v_source_updated_at := nullif(btrim(coalesce(payload->>'source_updated_at', payload->>'sourceUpdatedAt', '')), '')::timestamptz;
  v_import_batch_id := nullif(btrim(coalesce(payload->>'import_batch_id', payload->>'importBatchId', '')), '');

  if v_route_id = '' then
    raise exception 'กรุณาระบุสายทางอ้างอิง (route_id)';
  end if;
  if not exists (
    select 1 from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_route_id
  ) then
    raise exception 'ไม่พบสายทางอ้างอิง: %', v_route_id;
  end if;
  if v_section_code = '' then
    raise exception 'กรุณาระบุรหัสตอนควบคุม (section_code)';
  end if;
  if v_section_name = '' then
    raise exception 'กรุณาระบุชื่อตอนควบคุม (section_name)';
  end if;

  if v_km_start_raw is null or btrim(v_km_start_raw) !~ '^-?[0-9]+$' then
    raise exception 'กม.เริ่มต้น (km_start_m) ต้องเป็นจำนวนเต็มหน่วยเมตร';
  end if;
  if v_km_end_raw is null or btrim(v_km_end_raw) !~ '^-?[0-9]+$' then
    raise exception 'กม.สิ้นสุด (km_end_m) ต้องเป็นจำนวนเต็มหน่วยเมตร';
  end if;
  v_km_start_m := btrim(v_km_start_raw)::integer;
  v_km_end_m := btrim(v_km_end_raw)::integer;

  if v_km_start_m < 0 then
    raise exception 'กม.เริ่มต้นต้องไม่น้อยกว่า 0 เมตร';
  end if;
  if v_km_end_m <= v_km_start_m then
    raise exception 'กม.สิ้นสุดต้องมากกว่า กม.เริ่มต้น';
  end if;
  if v_km_direction_status not in ('ascending', 'reversed', 'unconfirmed') then
    raise exception 'สถานะทิศ กม. ไม่ถูกต้อง';
  end if;
  if v_valid_from is not null and v_valid_to is not null and v_valid_to < v_valid_from then
    raise exception 'วันที่สิ้นสุดผลบังคับต้องไม่น้อยกว่าวันที่เริ่มต้น';
  end if;

  v_has_geom_key := (payload ? 'reference_geom') or (payload ? 'referenceGeom');
  if v_has_geom_key then
    v_geom := coalesce(payload->'reference_geom', payload->'referenceGeom');
    if v_geom is not null and jsonb_typeof(v_geom) = 'null' then
      v_geom := null;
    end if;
    if v_geom is not null then
      if jsonb_typeof(v_geom) <> 'object' then
        raise exception 'reference_geom ต้องเป็น GeoJSON object';
      end if;
      if v_geom->>'type' = 'Feature' and jsonb_typeof(v_geom->'geometry') = 'object' then
        v_geom := v_geom->'geometry';
      end if;
      v_geom_type := v_geom->>'type';
      if v_geom_type not in ('LineString', 'MultiLineString') then
        raise exception 'reference_geom รองรับเฉพาะ LineString หรือ MultiLineString';
      end if;
      if jsonb_typeof(v_geom->'coordinates') <> 'array' then
        raise exception 'reference_geom ขาด coordinates';
      end if;
      if v_geom_type = 'LineString' then
        if jsonb_array_length(v_geom->'coordinates') < 2 then
          raise exception 'LineString ต้องมีอย่างน้อย 2 จุดพิกัด';
        end if;
        for v_pt in select value from jsonb_array_elements(v_geom->'coordinates') loop
          if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
             or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
            raise exception 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง';
          end if;
          v_lon := (v_pt->>0)::numeric;
          v_lat := (v_pt->>1)::numeric;
          if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
            raise exception 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)';
          end if;
        end loop;
      else
        if jsonb_array_length(v_geom->'coordinates') < 1 then
          raise exception 'MultiLineString ต้องมีอย่างน้อย 1 เส้น';
        end if;
        for v_line in select value from jsonb_array_elements(v_geom->'coordinates') loop
          if jsonb_typeof(v_line) <> 'array' or jsonb_array_length(v_line) < 2 then
            raise exception 'แต่ละเส้นใน MultiLineString ต้องมีอย่างน้อย 2 จุดพิกัด';
          end if;
          for v_pt in select value from jsonb_array_elements(v_line) loop
            if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
               or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
              raise exception 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง';
            end if;
            v_lon := (v_pt->>0)::numeric;
            v_lat := (v_pt->>1)::numeric;
            if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
              raise exception 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)';
            end if;
          end loop;
        end loop;
      end if;
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_id is not null then
    select s.id, s.reference_geom, s.geometry_revision
      into v_existing_id, v_existing_geom, v_existing_geom_rev
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_id;
  end if;

  if v_existing_id is not null then
    v_action := 'update';
    if not v_has_geom_key then
      v_geom := v_existing_geom;
    end if;
    if v_geom is distinct from v_existing_geom then
      v_next_geom_rev := coalesce(v_existing_geom_rev, 1) + 1;
    else
      v_next_geom_rev := coalesce(v_existing_geom_rev, 1);
    end if;

    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'bureau_code', s.bureau_code,
      'district_code', s.district_code,
      'subdistrict_code', s.subdistrict_code,
      'province_name', s.province_name,
      'amphoe_name', s.amphoe_name,
      'tambon_name', s.tambon_name,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_before
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_existing_id;

    update public.doh_highway_control_sections s
    set
      route_id = v_route_id,
      section_code = v_section_code,
      section_name = v_section_name,
      origin_name = v_origin_name,
      destination_name = v_destination_name,
      km_start_m = v_km_start_m,
      km_end_m = v_km_end_m,
      bureau_code = v_bureau_code,
      district_code = v_district_code,
      subdistrict_code = v_subdistrict_code,
      province_name = v_province_name,
      amphoe_name = v_amphoe_name,
      tambon_name = v_tambon_name,
      reference_geom = v_geom,
      km_direction_status = v_km_direction_status,
      geometry_revision = v_next_geom_rev,
      is_active = v_is_active,
      valid_from = v_valid_from,
      valid_to = v_valid_to,
      source_system = v_source_system,
      source_dataset_version = v_source_dataset_version,
      source_record_id = v_source_record_id,
      source_updated_at = v_source_updated_at,
      import_batch_id = v_import_batch_id,
      updated_at = now()
    where s.workspace_id = v_uid and s.id = v_existing_id;
  else
    if v_id is null then
      v_id := 'HWY-S-' || upper(substr(md5(v_uid::text || '|' || v_route_id || '|' || v_section_code || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));
    end if;

    insert into public.doh_highway_control_sections (
      id, workspace_id, route_id, section_code, section_name, origin_name, destination_name,
      km_start_m, km_end_m, bureau_code, district_code, subdistrict_code,
      province_name, amphoe_name, tambon_name, reference_geom, km_direction_status,
      geometry_revision, is_active, valid_from, valid_to, source_system,
      source_dataset_version, source_record_id, source_updated_at, import_batch_id
    ) values (
      v_id, v_uid, v_route_id, v_section_code, v_section_name, v_origin_name, v_destination_name,
      v_km_start_m, v_km_end_m, v_bureau_code, v_district_code, v_subdistrict_code,
      v_province_name, v_amphoe_name, v_tambon_name, v_geom, v_km_direction_status,
      1, v_is_active, v_valid_from, v_valid_to, v_source_system,
      v_source_dataset_version, v_source_record_id, v_source_updated_at, v_import_batch_id
    );
  end if;

  select jsonb_build_object(
    'id', s.id,
    'workspace_id', s.workspace_id,
    'route_id', s.route_id,
    'section_code', s.section_code,
    'section_name', s.section_name,
    'origin_name', s.origin_name,
    'destination_name', s.destination_name,
    'km_start_m', s.km_start_m,
    'km_end_m', s.km_end_m,
    'bureau_code', s.bureau_code,
    'district_code', s.district_code,
    'subdistrict_code', s.subdistrict_code,
    'province_name', s.province_name,
    'amphoe_name', s.amphoe_name,
    'tambon_name', s.tambon_name,
    'reference_geom', s.reference_geom,
    'km_direction_status', s.km_direction_status,
    'geometry_revision', s.geometry_revision,
    'is_active', s.is_active,
    'valid_from', s.valid_from,
    'valid_to', s.valid_to,
    'source_system', s.source_system,
    'source_dataset_version', s.source_dataset_version,
    'source_record_id', s.source_record_id,
    'source_updated_at', s.source_updated_at,
    'import_batch_id', s.import_batch_id,
    'created_at', s.created_at,
    'updated_at', s.updated_at
  ) into v_after
  from public.doh_highway_control_sections s
  where s.workspace_id = v_uid and s.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_id, v_action, v_before, v_after
  );

  return jsonb_build_object(
    'section', v_after,
    'action', v_action
  );
end;
$fn$;

revoke all on function public.pn2_highway_upsert_control_section(jsonb) from public;
grant execute on function public.pn2_highway_upsert_control_section(jsonb) to anon, authenticated;

create or replace function public.pn2_highway_toggle_active(
  entity_kind text,
  target_id text,
  next_active boolean
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_kind text := btrim(coalesce(entity_kind, ''));
  v_target_id text := btrim(coalesce(target_id, ''));
  v_before jsonb;
  v_after jsonb;
  v_action text;
begin
  if v_kind not in ('route', 'section') then
    raise exception 'ประเภทข้อมูลไม่ถูกต้อง (ต้องเป็น route หรือ section)';
  end if;
  if v_target_id = '' then
    raise exception 'กรุณาระบุรหัสข้อมูล (target_id)';
  end if;
  if next_active is null then
    raise exception 'กรุณาระบุสถานะการใช้งาน (next_active)';
  end if;

  v_action := case when next_active then 'reactivate' else 'deactivate' end;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_kind = 'route' then
    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_before
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบสายทาง: %', v_target_id;
    end if;

    update public.doh_highway_routes r
    set is_active = next_active, updated_at = now()
    where r.workspace_id = v_uid and r.id = v_target_id;

    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_after
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'route', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'route',
      'route', v_after,
      'action', v_action
    );
  else
    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'bureau_code', s.bureau_code,
      'district_code', s.district_code,
      'subdistrict_code', s.subdistrict_code,
      'province_name', s.province_name,
      'amphoe_name', s.amphoe_name,
      'tambon_name', s.tambon_name,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_before
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบตอนควบคุม: %', v_target_id;
    end if;

    update public.doh_highway_control_sections s
    set is_active = next_active, updated_at = now()
    where s.workspace_id = v_uid and s.id = v_target_id;

    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'bureau_code', s.bureau_code,
      'district_code', s.district_code,
      'subdistrict_code', s.subdistrict_code,
      'province_name', s.province_name,
      'amphoe_name', s.amphoe_name,
      'tambon_name', s.tambon_name,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_after
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'section',
      'section', v_after,
      'action', v_action
    );
  end if;
end;
$fn$;

revoke all on function public.pn2_highway_toggle_active(text, text, boolean) from public;
grant execute on function public.pn2_highway_toggle_active(text, text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- Source: 20261208130338_highway_phase2.sql
-- Additive, idempotent migration; preserve existing data and Phase 1 / pn2_* tables.
-- Phase 2 Highway Pavement & ROW Segments + Staged Import Pipeline + Audit Logging.
begin;

create table if not exists public.doh_highway_import_batches (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  kind text not null check (kind in ('pavement_xml', 'row_csv')),
  file_name text not null,
  file_sha256 text not null,
  source_dataset_version text,
  status text not null default 'staged' check (status in ('staged', 'committed', 'discarded')),
  row_count integer not null default 0 check (row_count >= 0),
  error_count integer not null default 0 check (error_count >= 0),
  warning_count integer not null default 0 check (warning_count >= 0),
  committed_count integer not null default 0 check (committed_count >= 0),
  skipped_count integer not null default 0 check (skipped_count >= 0),
  created_at timestamptz not null default now(),
  committed_at timestamptz,
  discarded_at timestamptz,
  constraint doh_highway_import_batches_filename_chk check (btrim(file_name) <> ''),
  constraint doh_highway_import_batches_sha256_chk check (file_sha256 ~ '^[0-9a-f]{64}$')
);

create unique index if not exists doh_highway_import_batches_active_sha_uidx
  on public.doh_highway_import_batches (workspace_id, file_sha256)
  where status in ('staged', 'committed');

create index if not exists doh_highway_import_batches_created_idx
  on public.doh_highway_import_batches (workspace_id, created_at desc);

create table if not exists public.doh_highway_import_rows (
  id bigserial primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  batch_id text not null references public.doh_highway_import_batches(id) on delete cascade,
  row_no integer not null check (row_no >= 1),
  raw jsonb not null default '{}'::jsonb,
  normalized jsonb,
  errors jsonb not null default '[]'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  target_id text,
  created_at timestamptz not null default now(),
  constraint doh_highway_import_rows_errors_array_chk check (jsonb_typeof(errors) = 'array'),
  constraint doh_highway_import_rows_warnings_array_chk check (jsonb_typeof(warnings) = 'array')
);

create unique index if not exists doh_highway_import_rows_batch_row_uidx
  on public.doh_highway_import_rows (batch_id, row_no);

create index if not exists doh_highway_import_rows_ws_batch_idx
  on public.doh_highway_import_rows (workspace_id, batch_id, row_no);

create table if not exists public.doh_highway_pavement_segments (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  section_id text not null references public.doh_highway_control_sections(id),
  survey_year integer not null check (survey_year between 1900 and 2700),
  side text not null default 'both' check (side in ('left', 'right', 'both')),
  lane text not null default 'all',
  surface_type text not null,
  width_m numeric(8,2) check (width_m is null or width_m > 0),
  km_start_m integer not null check (km_start_m >= 0),
  km_end_m integer not null,
  geometry jsonb,
  source_batch_id text references public.doh_highway_import_batches(id),
  is_active boolean not null default true,
  geometry_revision integer not null default 1 check (geometry_revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doh_highway_pavement_lane_nonempty_chk check (btrim(lane) <> ''),
  constraint doh_highway_pavement_surface_nonempty_chk check (btrim(surface_type) <> ''),
  constraint doh_highway_pavement_km_range_chk check (km_end_m > km_start_m)
);

create index if not exists doh_highway_pavement_section_id_idx
  on public.doh_highway_pavement_segments (section_id);

create index if not exists doh_highway_pavement_batch_id_idx
  on public.doh_highway_pavement_segments (source_batch_id)
  where source_batch_id is not null;

create index if not exists doh_highway_pavement_lookup_idx
  on public.doh_highway_pavement_segments (workspace_id, section_id, survey_year, is_active, km_start_m);

create unique index if not exists doh_highway_pavement_active_key_uidx
  on public.doh_highway_pavement_segments (workspace_id, section_id, survey_year, side, lane, km_start_m, km_end_m)
  where is_active;

create table if not exists public.doh_highway_row_segments (
  id text primary key,
  workspace_id uuid not null default '00000000-0000-0000-0000-000000000001'::uuid,
  section_id text not null references public.doh_highway_control_sections(id),
  km_start_m integer not null check (km_start_m >= 0),
  km_end_m integer not null,
  side text not null default 'both' check (side in ('left', 'right', 'both')),
  row_width_left_m numeric(8,2) check (row_width_left_m is null or row_width_left_m >= 0),
  row_width_right_m numeric(8,2) check (row_width_right_m is null or row_width_right_m >= 0),
  legal_reference text,
  geometry jsonb,
  source_batch_id text references public.doh_highway_import_batches(id),
  is_active boolean not null default true,
  geometry_revision integer not null default 1 check (geometry_revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doh_highway_row_km_range_chk check (km_end_m > km_start_m)
);

create index if not exists doh_highway_row_section_id_idx
  on public.doh_highway_row_segments (section_id);

create index if not exists doh_highway_row_batch_id_idx
  on public.doh_highway_row_segments (source_batch_id)
  where source_batch_id is not null;

create index if not exists doh_highway_row_lookup_idx
  on public.doh_highway_row_segments (workspace_id, section_id, is_active, km_start_m);

create unique index if not exists doh_highway_row_active_key_uidx
  on public.doh_highway_row_segments (workspace_id, section_id, side, km_start_m, km_end_m)
  where is_active;

-- Shared-access RLS: select-only for anon/authenticated, direct writes denied.
alter table public.doh_highway_import_batches enable row level security;
drop policy if exists shared_read on public.doh_highway_import_batches;
create policy shared_read on public.doh_highway_import_batches for select to anon, authenticated using (true);
revoke all on table public.doh_highway_import_batches from anon, authenticated;
grant select on table public.doh_highway_import_batches to anon, authenticated;

alter table public.doh_highway_import_rows enable row level security;
drop policy if exists shared_read on public.doh_highway_import_rows;
create policy shared_read on public.doh_highway_import_rows for select to anon, authenticated using (true);
revoke all on table public.doh_highway_import_rows from anon, authenticated;
grant select on table public.doh_highway_import_rows to anon, authenticated;
revoke all on sequence public.doh_highway_import_rows_id_seq from anon, authenticated;

alter table public.doh_highway_pavement_segments enable row level security;
drop policy if exists shared_read on public.doh_highway_pavement_segments;
create policy shared_read on public.doh_highway_pavement_segments for select to anon, authenticated using (true);
revoke all on table public.doh_highway_pavement_segments from anon, authenticated;
grant select on table public.doh_highway_pavement_segments to anon, authenticated;

alter table public.doh_highway_row_segments enable row level security;
drop policy if exists shared_read on public.doh_highway_row_segments;
create policy shared_read on public.doh_highway_row_segments for select to anon, authenticated using (true);
revoke all on table public.doh_highway_row_segments from anon, authenticated;
grant select on table public.doh_highway_row_segments to anon, authenticated;

-- Internal helpers (not directly callable by anon/authenticated)
create or replace function public.pn2_highway_validate_geojson(raw_geom jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public, pg_temp
as $fn$
declare
  v_geom jsonb := raw_geom;
  v_type text;
  v_line jsonb;
  v_pt jsonb;
  v_lon numeric;
  v_lat numeric;
begin
  if v_geom is null or jsonb_typeof(v_geom) = 'null' then
    return jsonb_build_object('valid', true, 'geom', null, 'error', null);
  end if;
  if jsonb_typeof(v_geom) <> 'object' then
    return jsonb_build_object('valid', false, 'geom', null, 'error', 'geometry ต้องเป็น GeoJSON object');
  end if;
  if v_geom->>'type' = 'Feature' then
    if v_geom->'geometry' is null or jsonb_typeof(v_geom->'geometry') = 'null' then
      return jsonb_build_object('valid', true, 'geom', null, 'error', null);
    end if;
    if jsonb_typeof(v_geom->'geometry') <> 'object' then
      return jsonb_build_object('valid', false, 'geom', null, 'error', 'GeoJSON Feature ขาด geometry ที่ถูกต้อง');
    end if;
    v_geom := v_geom->'geometry';
  end if;

  v_type := v_geom->>'type';
  if v_type not in ('LineString', 'MultiLineString') then
    return jsonb_build_object('valid', false, 'geom', null, 'error', 'รองรับเฉพาะ GeoJSON LineString หรือ MultiLineString');
  end if;
  if jsonb_typeof(v_geom->'coordinates') <> 'array' then
    return jsonb_build_object('valid', false, 'geom', null, 'error', 'GeoJSON ขาด coordinates');
  end if;

  if v_type = 'LineString' then
    if jsonb_array_length(v_geom->'coordinates') < 2 then
      return jsonb_build_object('valid', false, 'geom', null, 'error', 'LineString ต้องมีอย่างน้อย 2 จุดพิกัด');
    end if;
    for v_pt in select value from jsonb_array_elements(v_geom->'coordinates') loop
      if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
         or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
        return jsonb_build_object('valid', false, 'geom', null, 'error', 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง');
      end if;
      v_lon := (v_pt->>0)::numeric;
      v_lat := (v_pt->>1)::numeric;
      if v_lon >= 4 and v_lon <= 22 and v_lat >= 96 and v_lat <= 107 then
        return jsonb_build_object('valid', false, 'geom', null, 'error', 'พบพิกัดสลับแกน [lat, lon] กรุณาใช้ลำดับ [lon, lat]');
      end if;
      if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
        return jsonb_build_object('valid', false, 'geom', null, 'error', 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)');
      end if;
    end loop;
  else
    if jsonb_array_length(v_geom->'coordinates') < 1 then
      return jsonb_build_object('valid', false, 'geom', null, 'error', 'MultiLineString ต้องมีอย่างน้อย 1 เส้น');
    end if;
    for v_line in select value from jsonb_array_elements(v_geom->'coordinates') loop
      if jsonb_typeof(v_line) <> 'array' or jsonb_array_length(v_line) < 2 then
        return jsonb_build_object('valid', false, 'geom', null, 'error', 'แต่ละเส้นใน MultiLineString ต้องมีอย่างน้อย 2 จุดพิกัด');
      end if;
      for v_pt in select value from jsonb_array_elements(v_line) loop
        if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
           or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
          return jsonb_build_object('valid', false, 'geom', null, 'error', 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง');
        end if;
        v_lon := (v_pt->>0)::numeric;
        v_lat := (v_pt->>1)::numeric;
        if v_lon >= 4 and v_lon <= 22 and v_lat >= 96 and v_lat <= 107 then
          return jsonb_build_object('valid', false, 'geom', null, 'error', 'พบพิกัดสลับแกน [lat, lon] กรุณาใช้ลำดับ [lon, lat]');
        end if;
        if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
          return jsonb_build_object('valid', false, 'geom', null, 'error', 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)');
        end if;
      end loop;
    end loop;
  end if;

  return jsonb_build_object(
    'valid', true,
    'geom', jsonb_build_object('type', v_type, 'coordinates', v_geom->'coordinates'),
    'error', null
  );
end;
$fn$;

revoke all on function public.pn2_highway_validate_geojson(jsonb) from public, anon, authenticated;

create or replace function public.pn2_highway_normalize_side(raw_side text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $fn$
  select case lower(btrim(coalesce(raw_side, '')))
    when '' then 'both'
    when 'both' then 'both'
    when 'lt+rt' then 'both'
    when 'l+r' then 'both'
    when 'all' then 'both'
    when 'ทั้งหมด' then 'both'
    when 'ทั้งสองข้าง' then 'both'
    when 'ทั้งสองฝั่ง' then 'both'
    when 'left' then 'left'
    when 'lt' then 'left'
    when 'l' then 'left'
    when 'ซ้าย' then 'left'
    when 'ฝั่งซ้าย' then 'left'
    when 'right' then 'right'
    when 'rt' then 'right'
    when 'r' then 'right'
    when 'ขวา' then 'right'
    when 'ฝั่งขวา' then 'right'
    else null
  end;
$fn$;

revoke all on function public.pn2_highway_normalize_side(text) from public, anon, authenticated;

-- 1) Stage import batch + rows with server-side validation (KM, section, bounds, intra-batch overlap)
create or replace function public.pn2_highway_stage_import(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '30s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_kind text;
  v_file_name text;
  v_sha256 text;
  v_dataset_ver text;
  v_default_year integer := null;
  v_default_year_raw text;
  v_rows_json jsonb;
  v_batch_id text;
  v_row_count integer := 0;
  v_error_count integer := 0;
  v_warning_count integer := 0;
  v_dup_row_no integer;
  v_batch_doc jsonb;
  v_rows_doc jsonb;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'รูปแบบข้อมูลนำเข้า (payload) ไม่ถูกต้อง';
  end if;

  v_kind := btrim(coalesce(payload->>'kind', ''));
  v_file_name := btrim(coalesce(payload->>'file_name', payload->>'fileName', ''));
  v_sha256 := lower(btrim(coalesce(payload->>'file_sha256', payload->>'fileSha256', '')));
  v_dataset_ver := nullif(btrim(coalesce(payload->>'source_dataset_version', payload->>'sourceDatasetVersion', '')), '');
  v_default_year_raw := nullif(btrim(coalesce(payload->>'survey_year', payload->>'surveyYear', '')), '');
  v_rows_json := payload->'rows';

  if v_kind not in ('pavement_xml', 'row_csv') then
    raise exception 'ชนิดชุดนำเข้า (kind) ต้องเป็น pavement_xml หรือ row_csv';
  end if;
  if v_file_name = '' then
    raise exception 'กรุณาระบุชื่อไฟล์ (file_name)';
  end if;
  if v_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'ค่า file_sha256 ต้องเป็นรหัสฐานสิบหกความยาว 64 ตัวอักษร';
  end if;
  if v_default_year_raw is not null then
    if v_default_year_raw ~ '^[0-9]+$' and v_default_year_raw::integer between 1900 and 2700 then
      v_default_year := v_default_year_raw::integer;
    else
      raise exception 'ค่า survey_year ตั้งต้นไม่ถูกต้อง (ต้องเป็นปีระหว่าง 1900–2700)';
    end if;
  end if;
  if v_rows_json is null or jsonb_typeof(v_rows_json) <> 'array' then
    raise exception 'ฟิลด์ rows ต้องเป็น JSON array';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  if exists (
    select 1
    from public.doh_highway_import_batches b
    where b.workspace_id = v_uid
      and b.file_sha256 = v_sha256
      and b.status in ('staged', 'committed')
  ) then
    raise exception 'พบไฟล์ซ้ำ: ไฟล์นี้ (SHA-256: %) อยู่ในสถานะ staged หรือ committed แล้ว', v_sha256;
  end if;

  select dup.rno into v_dup_row_no
  from (
    select
      case
        when nullif(btrim(coalesce(e.elem->>'row_no', '')), '') ~ '^[0-9]+$'
          and (e.elem->>'row_no')::integer >= 1
        then (e.elem->>'row_no')::integer
        else e.ord::integer
      end as rno
    from jsonb_array_elements(v_rows_json) with ordinality as e(elem, ord)
    group by 1
    having count(*) > 1
    limit 1
  ) dup;

  if v_dup_row_no is not null then
    raise exception 'พบเลขแถว (row_no) ซ้ำในชุดนำเข้า: %', v_dup_row_no;
  end if;

  v_batch_id := 'HWY-B-' || upper(substr(md5(v_uid::text || '|' || v_kind || '|' || v_sha256 || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));

  insert into public.doh_highway_import_batches (
    id, workspace_id, kind, file_name, file_sha256, source_dataset_version, status
  ) values (
    v_batch_id, v_uid, v_kind, v_file_name, v_sha256, v_dataset_ver, 'staged'
  );

  with input_rows as (
    select
      case
        when nullif(btrim(coalesce(e.elem->>'row_no', '')), '') ~ '^[0-9]+$'
          and (e.elem->>'row_no')::integer >= 1
        then (e.elem->>'row_no')::integer
        else e.ord::integer
      end as row_no,
      case when jsonb_typeof(e.elem->'raw') = 'object' then e.elem->'raw' else '{}'::jsonb end as raw_doc,
      case when jsonb_typeof(e.elem->'normalized') = 'object' then e.elem->'normalized' else null end as norm_doc,
      case when jsonb_typeof(e.elem->'errors') = 'array' then e.elem->'errors' else '[]'::jsonb end as client_errors,
      case when jsonb_typeof(e.elem->'warnings') = 'array' then e.elem->'warnings' else '[]'::jsonb end as client_warnings
    from jsonb_array_elements(v_rows_json) with ordinality as e(elem, ord)
  ),
  extracted as (
    select
      ir.row_no,
      ir.raw_doc,
      ir.norm_doc,
      ir.client_errors,
      ir.client_warnings,
      nullif(btrim(coalesce(ir.norm_doc->>'section_id', ir.norm_doc->>'sectionId', '')), '') as section_id,
      nullif(btrim(coalesce(ir.norm_doc->>'survey_year', ir.norm_doc->>'surveyYear', '')), '') as year_raw,
      coalesce(ir.norm_doc->>'side', ir.norm_doc->>'direction', '') as side_raw,
      public.pn2_highway_normalize_side(coalesce(ir.norm_doc->>'side', ir.norm_doc->>'direction', '')) as side_val,
      coalesce(nullif(btrim(coalesce(ir.norm_doc->>'lane', '')), ''), 'all') as lane_val,
      nullif(btrim(coalesce(ir.norm_doc->>'surface_type', ir.norm_doc->>'surfaceType', '')), '') as surface_type,
      nullif(btrim(coalesce(ir.norm_doc->>'width_m', ir.norm_doc->>'widthM', '')), '') as width_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'row_width_left_m', ir.norm_doc->>'rowWidthLeftM', '')), '') as row_left_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'row_width_right_m', ir.norm_doc->>'rowWidthRightM', '')), '') as row_right_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'row_width_m', ir.norm_doc->>'rowWidthM', '')), '') as row_total_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'legal_reference', ir.norm_doc->>'legalReference', '')), '') as legal_reference,
      nullif(btrim(coalesce(ir.norm_doc->>'km_start_m', ir.norm_doc->>'kmStartM', '')), '') as km_start_raw,
      nullif(btrim(coalesce(ir.norm_doc->>'km_end_m', ir.norm_doc->>'kmEndM', '')), '') as km_end_raw,
      public.pn2_highway_validate_geojson(ir.norm_doc->'geometry') as geom_check,
      cs.id as matched_section_id,
      cs.is_active as matched_section_active,
      cs.km_start_m as sec_km_start_m,
      cs.km_end_m as sec_km_end_m
    from input_rows ir
    left join public.doh_highway_control_sections cs
      on cs.workspace_id = v_uid
     and cs.id = nullif(btrim(coalesce(ir.norm_doc->>'section_id', ir.norm_doc->>'sectionId', '')), '')
  ),
  typed as (
    select
      ex.*,
      case
        when ex.year_raw is not null and ex.year_raw ~ '^[0-9]+$' and ex.year_raw::integer between 1900 and 2700
          then ex.year_raw::integer
        when ex.year_raw is null and v_default_year is not null
          then v_default_year
        else null
      end as survey_year,
      case
        when ex.km_start_raw ~ '^-?[0-9]+$' then ex.km_start_raw::integer
        else null
      end as km_start_m,
      case
        when ex.km_end_raw ~ '^-?[0-9]+$' then ex.km_end_raw::integer
        else null
      end as km_end_m,
      case
        when ex.width_raw is null then null
        when ex.width_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then ex.width_raw::numeric(8,2)
        else null
      end as width_m,
      case
        when ex.row_left_raw is not null and ex.row_left_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then ex.row_left_raw::numeric(8,2)
        when ex.row_left_raw is null and ex.row_right_raw is null and ex.row_total_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then
          case ex.side_val
            when 'left' then ex.row_total_raw::numeric(8,2)
            when 'both' then round((ex.row_total_raw::numeric / 2.0), 2)::numeric(8,2)
            else null
          end
        else null
      end as row_width_left_m,
      case
        when ex.row_right_raw is not null and ex.row_right_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then ex.row_right_raw::numeric(8,2)
        when ex.row_left_raw is null and ex.row_right_raw is null and ex.row_total_raw ~ '^-?[0-9]+(\.[0-9]+)?$' then
          case ex.side_val
            when 'right' then ex.row_total_raw::numeric(8,2)
            when 'both' then round((ex.row_total_raw::numeric / 2.0), 2)::numeric(8,2)
            else null
          end
        else null
      end as row_width_right_m
    from extracted ex
  ),
  row_checked as (
    select
      t.*,
      (
        t.client_errors
        || case
          when t.norm_doc is null then
            case when jsonb_array_length(t.client_errors) = 0 then jsonb_build_array('ข้อมูล normalized ว่าง') else '[]'::jsonb end
          else (
            case when t.section_id is null then jsonb_build_array('กรุณาระบุตอนควบคุม (section_id)')
                 when t.matched_section_id is null then jsonb_build_array('ไม่พบตอนควบคุมที่ระบุในระบบ (' || t.section_id || ')')
                 when not t.matched_section_active then jsonb_build_array('ตอนควบคุมถูกปิดใช้งาน (' || t.section_id || ')')
                 else '[]'::jsonb end
            || case when t.km_start_m is null or t.km_start_m < 0 then jsonb_build_array('km_start_m ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป') else '[]'::jsonb end
            || case when t.km_end_m is null or (t.km_start_m is not null and t.km_end_m <= t.km_start_m) then jsonb_build_array('km_end_m ต้องเป็นจำนวนเต็มที่มากกว่า km_start_m') else '[]'::jsonb end
            || case when t.side_val is null then jsonb_build_array('side ไม่ถูกต้อง (' || t.side_raw || ') ต้องเป็น left, right หรือ both') else '[]'::jsonb end
            || case when not coalesce((t.geom_check->>'valid')::boolean, false) then jsonb_build_array(coalesce(t.geom_check->>'error', 'geometry ไม่ถูกต้อง')) else '[]'::jsonb end
            || case when v_kind = 'pavement_xml' then (
                 case when t.survey_year is null then jsonb_build_array('กรุณาระบุปีสำรวจ (survey_year) ที่ถูกต้อง') else '[]'::jsonb end
                 || case when t.surface_type is null then jsonb_build_array('กรุณาระบุชนิดผิวทาง (surface_type)') else '[]'::jsonb end
                 || case when t.width_raw is not null and (t.width_m is null or t.width_m <= 0) then jsonb_build_array('width_m ต้องเป็นตัวเลขมากกว่า 0') else '[]'::jsonb end
               ) else (
                 case when t.row_left_raw is not null and (t.row_left_raw !~ '^-?[0-9]+(\.[0-9]+)?$' or t.row_left_raw::numeric < 0) then jsonb_build_array('row_width_left_m ต้องเป็นตัวเลข >= 0') else '[]'::jsonb end
                 || case when t.row_right_raw is not null and (t.row_right_raw !~ '^-?[0-9]+(\.[0-9]+)?$' or t.row_right_raw::numeric < 0) then jsonb_build_array('row_width_right_m ต้องเป็นตัวเลข >= 0') else '[]'::jsonb end
                 || case when t.row_total_raw is not null and (t.row_total_raw !~ '^-?[0-9]+(\.[0-9]+)?$' or t.row_total_raw::numeric < 0) then jsonb_build_array('row_width_m ต้องเป็นตัวเลข >= 0') else '[]'::jsonb end
               ) end
          )
        end
      ) as base_errors,
      (
        t.client_warnings
        || case
          when t.norm_doc is not null and t.matched_section_id is not null
               and t.km_start_m is not null and t.km_end_m is not null and t.km_end_m > t.km_start_m
               and (t.km_start_m < t.sec_km_start_m or t.km_end_m > t.sec_km_end_m)
          then jsonb_build_array('ช่วง กม. อยู่นอกช่วงตอนควบคุมอ้างอิง')
          else '[]'::jsonb
        end
        || case
          when t.norm_doc is not null and v_kind = 'row_csv'
               and t.row_left_raw is null and t.row_right_raw is null
               and t.row_total_raw is not null and t.side_val = 'both'
               and t.row_width_left_m is not null
          then jsonb_build_array('คำนวณความกว้างเขตทางซ้าย/ขวาจาก row_width_m รวมหารสอง')
          else '[]'::jsonb
        end
      ) as all_warnings,
      (
        t.norm_doc is not null
        and t.matched_section_id is not null
        and t.matched_section_active
        and t.km_start_m is not null and t.km_start_m >= 0
        and t.km_end_m is not null and t.km_end_m > t.km_start_m
        and t.side_val is not null
        and (v_kind <> 'pavement_xml' or t.survey_year is not null)
      ) as has_valid_interval
    from typed t
  ),
  overlap_checked as (
    select
      rc.*,
      (
        select min(prev.row_no)
        from row_checked prev
        where prev.row_no < rc.row_no
          and prev.has_valid_interval
          and rc.has_valid_interval
          and jsonb_array_length(prev.base_errors) = 0
          and prev.section_id = rc.section_id
          and prev.side_val = rc.side_val
          and (
            v_kind <> 'pavement_xml'
            or (prev.survey_year = rc.survey_year and prev.lane_val = rc.lane_val)
          )
          and prev.km_start_m < rc.km_end_m
          and rc.km_start_m < prev.km_end_m
      ) as overlap_row_no
    from row_checked rc
  ),
  final_rows as (
    select
      oc.row_no,
      oc.raw_doc,
      case
        when oc.norm_doc is null then null
        else oc.norm_doc || jsonb_strip_nulls(jsonb_build_object(
          'section_id', oc.section_id,
          'survey_year', case when v_kind = 'pavement_xml' then oc.survey_year else null end,
          'side', oc.side_val,
          'lane', case when v_kind = 'pavement_xml' then oc.lane_val else null end,
          'surface_type', case when v_kind = 'pavement_xml' then oc.surface_type else null end,
          'width_m', case when v_kind = 'pavement_xml' then oc.width_m else null end,
          'row_width_left_m', case when v_kind = 'row_csv' then oc.row_width_left_m else null end,
          'row_width_right_m', case when v_kind = 'row_csv' then oc.row_width_right_m else null end,
          'legal_reference', case when v_kind = 'row_csv' then oc.legal_reference else null end,
          'km_start_m', oc.km_start_m,
          'km_end_m', oc.km_end_m
        )) || jsonb_build_object('geometry', oc.geom_check->'geom')
      end as stored_norm,
      (
        oc.base_errors
        || case
          when oc.overlap_row_no is not null
          then jsonb_build_array('ช่วง กม. ซ้ำซ้อนภายในชุดนำเข้ากับแถวที่ ' || oc.overlap_row_no::text)
          else '[]'::jsonb
        end
      ) as final_errors,
      oc.all_warnings as final_warnings
    from overlap_checked oc
  )
  insert into public.doh_highway_import_rows (
    workspace_id, batch_id, row_no, raw, normalized, errors, warnings
  )
  select
    v_uid, v_batch_id, fr.row_no, fr.raw_doc, fr.stored_norm, fr.final_errors, fr.final_warnings
  from final_rows fr
  order by fr.row_no;

  select
    count(*)::integer,
    count(*) filter (where jsonb_array_length(r.errors) > 0)::integer,
    count(*) filter (where jsonb_array_length(r.warnings) > 0)::integer
  into v_row_count, v_error_count, v_warning_count
  from public.doh_highway_import_rows r
  where r.batch_id = v_batch_id;

  update public.doh_highway_import_batches b
  set
    row_count = coalesce(v_row_count, 0),
    error_count = coalesce(v_error_count, 0),
    warning_count = coalesce(v_warning_count, 0)
  where b.id = v_batch_id;

  select jsonb_build_object(
    'id', b.id,
    'kind', b.kind,
    'file_name', b.file_name,
    'file_sha256', b.file_sha256,
    'source_dataset_version', b.source_dataset_version,
    'status', b.status,
    'row_count', b.row_count,
    'error_count', b.error_count,
    'warning_count', b.warning_count,
    'committed_count', b.committed_count,
    'skipped_count', b.skipped_count,
    'created_at', b.created_at,
    'committed_at', b.committed_at,
    'discarded_at', b.discarded_at
  ) into v_batch_doc
  from public.doh_highway_import_batches b
  where b.id = v_batch_id;

  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'row_no', r.row_no,
        'raw', r.raw,
        'normalized', r.normalized,
        'errors', r.errors,
        'warnings', r.warnings,
        'target_id', r.target_id
      )
      order by r.row_no
    )
    from public.doh_highway_import_rows r
    where r.batch_id = v_batch_id
  ), '[]'::jsonb) into v_rows_doc;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_batch_id, 'import_batch_stage', null, v_batch_doc
  );

  return jsonb_build_object(
    'batch', v_batch_doc,
    'rows', v_rows_doc
  );
end;
$fn$;

revoke all on function public.pn2_highway_stage_import(jsonb) from public;
grant execute on function public.pn2_highway_stage_import(jsonb) to anon, authenticated;

-- 2) List one staged/committed/discarded batch + its rows (or list recent batches if batch_id is null)
create or replace function public.pn2_highway_list_import_batch(requested_batch_id text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_batch_id text := nullif(btrim(coalesce(requested_batch_id, '')), '');
  v_batch_doc jsonb := null;
  v_rows_doc jsonb := '[]'::jsonb;
  v_batches_doc jsonb := '[]'::jsonb;
begin
  if v_batch_id is not null then
    select jsonb_build_object(
      'id', b.id,
      'kind', b.kind,
      'file_name', b.file_name,
      'file_sha256', b.file_sha256,
      'source_dataset_version', b.source_dataset_version,
      'status', b.status,
      'row_count', b.row_count,
      'error_count', b.error_count,
      'warning_count', b.warning_count,
      'committed_count', b.committed_count,
      'skipped_count', b.skipped_count,
      'created_at', b.created_at,
      'committed_at', b.committed_at,
      'discarded_at', b.discarded_at
    ) into v_batch_doc
    from public.doh_highway_import_batches b
    where b.workspace_id = v_uid and b.id = v_batch_id;

    if v_batch_doc is null then
      raise exception 'ไม่พบชุดนำเข้า: %', v_batch_id;
    end if;

    select coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'row_no', r.row_no,
          'raw', r.raw,
          'normalized', r.normalized,
          'errors', r.errors,
          'warnings', r.warnings,
          'target_id', r.target_id
        )
        order by r.row_no
      )
      from public.doh_highway_import_rows r
      where r.workspace_id = v_uid and r.batch_id = v_batch_id
    ), '[]'::jsonb) into v_rows_doc;

    return jsonb_build_object(
      'batch', v_batch_doc,
      'rows', v_rows_doc
    );
  end if;

  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', rb.id,
        'kind', rb.kind,
        'file_name', rb.file_name,
        'file_sha256', rb.file_sha256,
        'source_dataset_version', rb.source_dataset_version,
        'status', rb.status,
        'row_count', rb.row_count,
        'error_count', rb.error_count,
        'warning_count', rb.warning_count,
        'committed_count', rb.committed_count,
        'skipped_count', rb.skipped_count,
        'created_at', rb.created_at,
        'committed_at', rb.committed_at,
        'discarded_at', rb.discarded_at
      )
      order by rb.created_at desc, rb.id desc
    )
    from (
      select
        b.id, b.kind, b.file_name, b.file_sha256, b.source_dataset_version,
        b.status, b.row_count, b.error_count, b.warning_count,
        b.committed_count, b.skipped_count, b.created_at, b.committed_at, b.discarded_at
      from public.doh_highway_import_batches b
      where b.workspace_id = v_uid
      order by b.created_at desc, b.id desc
      limit 25
    ) rb
  ), '[]'::jsonb) into v_batches_doc;

  return jsonb_build_object(
    'batch', null,
    'rows', '[]'::jsonb,
    'batches', v_batches_doc
  );
end;
$fn$;

revoke all on function public.pn2_highway_list_import_batch(text) from public;
grant execute on function public.pn2_highway_list_import_batch(text) to anon, authenticated;

-- 3) Commit staged import batch (idempotent if already committed; set-based, skips error/overlapping rows)
create or replace function public.pn2_highway_commit_import(requested_batch_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '30s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_batch_id text := btrim(coalesce(requested_batch_id, ''));
  v_kind text;
  v_status text;
  v_before_batch jsonb;
  v_after_batch jsonb;
  v_committed integer := 0;
  v_skipped integer := 0;
  v_err_count integer := 0;
begin
  if v_batch_id = '' then
    raise exception 'กรุณาระบุรหัสชุดนำเข้า (batch_id)';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  select
    b.kind,
    b.status,
    jsonb_build_object(
      'id', b.id,
      'kind', b.kind,
      'file_name', b.file_name,
      'file_sha256', b.file_sha256,
      'source_dataset_version', b.source_dataset_version,
      'status', b.status,
      'row_count', b.row_count,
      'error_count', b.error_count,
      'warning_count', b.warning_count,
      'committed_count', b.committed_count,
      'skipped_count', b.skipped_count,
      'created_at', b.created_at,
      'committed_at', b.committed_at,
      'discarded_at', b.discarded_at
    ),
    b.committed_count,
    b.skipped_count
  into v_kind, v_status, v_before_batch, v_committed, v_skipped
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  if v_before_batch is null then
    raise exception 'ไม่พบชุดนำเข้า: %', v_batch_id;
  end if;

  if v_status = 'discarded' then
    raise exception 'ชุดนำเข้าถูกยกเลิกแล้ว ไม่สามารถยืนยันได้: %', v_batch_id;
  end if;

  if v_status = 'committed' then
    return jsonb_build_object(
      'batch', v_before_batch,
      'committed', v_committed,
      'skipped', v_skipped,
      'already_committed', true
    );
  end if;

  if v_kind = 'pavement_xml' then
    -- Flag non-exact overlap against existing active pavement segments
    with overlap_hits as (
      select
        r.id as import_row_id,
        min(seg.id) as conflict_seg_id
      from public.doh_highway_import_rows r
      join public.doh_highway_pavement_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.survey_year = (r.normalized->>'survey_year')::integer
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.lane = coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all')
       and seg.km_start_m < (r.normalized->>'km_end_m')::integer
       and (r.normalized->>'km_start_m')::integer < seg.km_end_m
       and not (
         seg.km_start_m = (r.normalized->>'km_start_m')::integer
         and seg.km_end_m = (r.normalized->>'km_end_m')::integer
       )
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      group by r.id
    )
    update public.doh_highway_import_rows r
    set errors = r.errors || jsonb_build_array('ช่วง กม. ทับซ้อนกับช่วงผิวทางที่ใช้งานอยู่ (' || oh.conflict_seg_id || ')')
    from overlap_hits oh
    where r.id = oh.import_row_id;

    -- Exact KM match -> update existing active segment (bump geometry_revision if geometry changed)
    with exact_matches as (
      select distinct on (seg.id)
        r.id as import_row_id,
        r.row_no,
        seg.id as seg_id,
        seg.section_id,
        r.normalized->>'surface_type' as new_surface_type,
        (r.normalized->>'width_m')::numeric(8,2) as new_width_m,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as new_geom,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'survey_year', seg.survey_year,
          'side', seg.side,
          'lane', seg.lane,
          'surface_type', seg.surface_type,
          'width_m', seg.width_m,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as before_doc
      from public.doh_highway_import_rows r
      join public.doh_highway_pavement_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.survey_year = (r.normalized->>'survey_year')::integer
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.lane = coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all')
       and seg.km_start_m = (r.normalized->>'km_start_m')::integer
       and seg.km_end_m = (r.normalized->>'km_end_m')::integer
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by seg.id, r.row_no
    ),
    updated_segs as (
      update public.doh_highway_pavement_segments seg
      set
        surface_type = em.new_surface_type,
        width_m = em.new_width_m,
        geometry = em.new_geom,
        geometry_revision = case
          when em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1
          else seg.geometry_revision
        end,
        source_batch_id = v_batch_id,
        updated_at = now()
      from exact_matches em
      where seg.id = em.seg_id
      returning
        em.import_row_id,
        seg.id as seg_id,
        seg.section_id,
        em.before_doc,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'survey_year', seg.survey_year,
          'side', seg.side,
          'lane', seg.lane,
          'surface_type', seg.surface_type,
          'width_m', seg.width_m,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as after_doc
    ),
    mark_updated as (
      update public.doh_highway_import_rows r
      set target_id = us.seg_id
      from updated_segs us
      where r.id = us.import_row_id
      returning us.seg_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid, 'section', us.section_id, 'import_pavement_update', us.before_doc, us.after_doc
    from updated_segs us;

    -- Remaining error-free rows with target_id is null -> insert new pavement segments
    with new_candidates as (
      select distinct on (
        r.normalized->>'section_id',
        (r.normalized->>'survey_year')::integer,
        coalesce(r.normalized->>'side', 'both'),
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer
      )
        r.id as import_row_id,
        'HWY-PV-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,
        r.normalized->>'section_id' as section_id,
        (r.normalized->>'survey_year')::integer as survey_year,
        coalesce(r.normalized->>'side', 'both') as side,
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all') as lane,
        r.normalized->>'surface_type' as surface_type,
        (r.normalized->>'width_m')::numeric(8,2) as width_m,
        (r.normalized->>'km_start_m')::integer as km_start_m,
        (r.normalized->>'km_end_m')::integer as km_end_m,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as geometry
      from public.doh_highway_import_rows r
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and r.target_id is null
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by
        r.normalized->>'section_id',
        (r.normalized->>'survey_year')::integer,
        coalesce(r.normalized->>'side', 'both'),
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer,
        r.row_no
    ),
    inserted_segs as (
      insert into public.doh_highway_pavement_segments (
        id, workspace_id, section_id, survey_year, side, lane, surface_type, width_m,
        km_start_m, km_end_m, geometry, source_batch_id, is_active, geometry_revision
      )
      select
        nc.new_id, v_uid, nc.section_id, nc.survey_year, nc.side, nc.lane, nc.surface_type, nc.width_m,
        nc.km_start_m, nc.km_end_m, nc.geometry, v_batch_id, true, 1
      from new_candidates nc
      returning
        id, section_id, survey_year, side, lane, surface_type, width_m,
        km_start_m, km_end_m, geometry_revision, source_batch_id, is_active
    ),
    mark_inserted as (
      update public.doh_highway_import_rows r
      set target_id = nc.new_id
      from new_candidates nc
      where r.id = nc.import_row_id
      returning nc.new_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid,
      'section',
      ins.section_id,
      'import_pavement_create',
      null,
      jsonb_build_object(
        'id', ins.id,
        'section_id', ins.section_id,
        'survey_year', ins.survey_year,
        'side', ins.side,
        'lane', ins.lane,
        'surface_type', ins.surface_type,
        'width_m', ins.width_m,
        'km_start_m', ins.km_start_m,
        'km_end_m', ins.km_end_m,
        'geometry_revision', ins.geometry_revision,
        'source_batch_id', ins.source_batch_id,
        'is_active', ins.is_active
      )
    from inserted_segs ins;

  else
    -- kind = 'row_csv'
    with overlap_hits as (
      select
        r.id as import_row_id,
        min(seg.id) as conflict_seg_id
      from public.doh_highway_import_rows r
      join public.doh_highway_row_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.km_start_m < (r.normalized->>'km_end_m')::integer
       and (r.normalized->>'km_start_m')::integer < seg.km_end_m
       and not (
         seg.km_start_m = (r.normalized->>'km_start_m')::integer
         and seg.km_end_m = (r.normalized->>'km_end_m')::integer
       )
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      group by r.id
    )
    update public.doh_highway_import_rows r
    set errors = r.errors || jsonb_build_array('ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (' || oh.conflict_seg_id || ')')
    from overlap_hits oh
    where r.id = oh.import_row_id;

    with exact_matches as (
      select distinct on (seg.id)
        r.id as import_row_id,
        r.row_no,
        seg.id as seg_id,
        seg.section_id,
        (r.normalized->>'row_width_left_m')::numeric(8,2) as new_left_m,
        (r.normalized->>'row_width_right_m')::numeric(8,2) as new_right_m,
        nullif(btrim(coalesce(r.normalized->>'legal_reference', '')), '') as new_legal_ref,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as new_geom,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'side', seg.side,
          'row_width_left_m', seg.row_width_left_m,
          'row_width_right_m', seg.row_width_right_m,
          'legal_reference', seg.legal_reference,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as before_doc
      from public.doh_highway_import_rows r
      join public.doh_highway_row_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.km_start_m = (r.normalized->>'km_start_m')::integer
       and seg.km_end_m = (r.normalized->>'km_end_m')::integer
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by seg.id, r.row_no
    ),
    updated_segs as (
      update public.doh_highway_row_segments seg
      set
        row_width_left_m = em.new_left_m,
        row_width_right_m = em.new_right_m,
        legal_reference = em.new_legal_ref,
        geometry = em.new_geom,
        geometry_revision = case
          when em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1
          else seg.geometry_revision
        end,
        source_batch_id = v_batch_id,
        updated_at = now()
      from exact_matches em
      where seg.id = em.seg_id
      returning
        em.import_row_id,
        seg.id as seg_id,
        seg.section_id,
        em.before_doc,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'side', seg.side,
          'row_width_left_m', seg.row_width_left_m,
          'row_width_right_m', seg.row_width_right_m,
          'legal_reference', seg.legal_reference,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as after_doc
    ),
    mark_updated as (
      update public.doh_highway_import_rows r
      set target_id = us.seg_id
      from updated_segs us
      where r.id = us.import_row_id
      returning us.seg_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid, 'section', us.section_id, 'import_row_update', us.before_doc, us.after_doc
    from updated_segs us;

    with new_candidates as (
      select distinct on (
        r.normalized->>'section_id',
        coalesce(r.normalized->>'side', 'both'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer
      )
        r.id as import_row_id,
        'HWY-ROW-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,
        r.normalized->>'section_id' as section_id,
        (r.normalized->>'km_start_m')::integer as km_start_m,
        (r.normalized->>'km_end_m')::integer as km_end_m,
        coalesce(r.normalized->>'side', 'both') as side,
        (r.normalized->>'row_width_left_m')::numeric(8,2) as row_width_left_m,
        (r.normalized->>'row_width_right_m')::numeric(8,2) as row_width_right_m,
        nullif(btrim(coalesce(r.normalized->>'legal_reference', '')), '') as legal_reference,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as geometry
      from public.doh_highway_import_rows r
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and r.target_id is null
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by
        r.normalized->>'section_id',
        coalesce(r.normalized->>'side', 'both'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer,
        r.row_no
    ),
    inserted_segs as (
      insert into public.doh_highway_row_segments (
        id, workspace_id, section_id, km_start_m, km_end_m, side,
        row_width_left_m, row_width_right_m, legal_reference, geometry,
        source_batch_id, is_active, geometry_revision
      )
      select
        nc.new_id, v_uid, nc.section_id, nc.km_start_m, nc.km_end_m, nc.side,
        nc.row_width_left_m, nc.row_width_right_m, nc.legal_reference, nc.geometry,
        v_batch_id, true, 1
      from new_candidates nc
      returning
        id, section_id, km_start_m, km_end_m, side, row_width_left_m, row_width_right_m,
        legal_reference, geometry_revision, source_batch_id, is_active
    ),
    mark_inserted as (
      update public.doh_highway_import_rows r
      set target_id = nc.new_id
      from new_candidates nc
      where r.id = nc.import_row_id
      returning nc.new_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid,
      'section',
      ins.section_id,
      'import_row_create',
      null,
      jsonb_build_object(
        'id', ins.id,
        'section_id', ins.section_id,
        'km_start_m', ins.km_start_m,
        'km_end_m', ins.km_end_m,
        'side', ins.side,
        'row_width_left_m', ins.row_width_left_m,
        'row_width_right_m', ins.row_width_right_m,
        'legal_reference', ins.legal_reference,
        'geometry_revision', ins.geometry_revision,
        'source_batch_id', ins.source_batch_id,
        'is_active', ins.is_active
      )
    from inserted_segs ins;
  end if;

  select
    count(*) filter (where r.target_id is not null)::integer,
    count(*) filter (where r.target_id is null)::integer,
    count(*) filter (where jsonb_array_length(r.errors) > 0)::integer
  into v_committed, v_skipped, v_err_count
  from public.doh_highway_import_rows r
  where r.workspace_id = v_uid and r.batch_id = v_batch_id;

  update public.doh_highway_import_batches b
  set
    status = 'committed',
    committed_at = now(),
    committed_count = coalesce(v_committed, 0),
    skipped_count = coalesce(v_skipped, 0),
    error_count = coalesce(v_err_count, 0)
  where b.workspace_id = v_uid and b.id = v_batch_id;

  select jsonb_build_object(
    'id', b.id,
    'kind', b.kind,
    'file_name', b.file_name,
    'file_sha256', b.file_sha256,
    'source_dataset_version', b.source_dataset_version,
    'status', b.status,
    'row_count', b.row_count,
    'error_count', b.error_count,
    'warning_count', b.warning_count,
    'committed_count', b.committed_count,
    'skipped_count', b.skipped_count,
    'created_at', b.created_at,
    'committed_at', b.committed_at,
    'discarded_at', b.discarded_at
  ) into v_after_batch
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_batch_id, 'import_batch_commit', v_before_batch, v_after_batch
  );

  return jsonb_build_object(
    'batch', v_after_batch,
    'committed', coalesce(v_committed, 0),
    'skipped', coalesce(v_skipped, 0),
    'already_committed', false
  );
end;
$fn$;

revoke all on function public.pn2_highway_commit_import(text) from public;
grant execute on function public.pn2_highway_commit_import(text) to anon, authenticated;

-- 4) Discard staged import batch (only staged batches may be discarded)
create or replace function public.pn2_highway_discard_import(requested_batch_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_batch_id text := btrim(coalesce(requested_batch_id, ''));
  v_status text;
  v_before_batch jsonb;
  v_after_batch jsonb;
begin
  if v_batch_id = '' then
    raise exception 'กรุณาระบุรหัสชุดนำเข้า (batch_id)';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  select
    b.status,
    jsonb_build_object(
      'id', b.id,
      'kind', b.kind,
      'file_name', b.file_name,
      'file_sha256', b.file_sha256,
      'source_dataset_version', b.source_dataset_version,
      'status', b.status,
      'row_count', b.row_count,
      'error_count', b.error_count,
      'warning_count', b.warning_count,
      'committed_count', b.committed_count,
      'skipped_count', b.skipped_count,
      'created_at', b.created_at,
      'committed_at', b.committed_at,
      'discarded_at', b.discarded_at
    )
  into v_status, v_before_batch
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  if v_before_batch is null then
    raise exception 'ไม่พบชุดนำเข้า: %', v_batch_id;
  end if;

  if v_status <> 'staged' then
    raise exception 'ยกเลิกได้เฉพาะชุดนำเข้าที่อยู่ในสถานะ staged เท่านั้น (สถานะปัจจุบัน: %)', v_status;
  end if;

  update public.doh_highway_import_batches b
  set status = 'discarded', discarded_at = now()
  where b.workspace_id = v_uid and b.id = v_batch_id;

  select jsonb_build_object(
    'id', b.id,
    'kind', b.kind,
    'file_name', b.file_name,
    'file_sha256', b.file_sha256,
    'source_dataset_version', b.source_dataset_version,
    'status', b.status,
    'row_count', b.row_count,
    'error_count', b.error_count,
    'warning_count', b.warning_count,
    'committed_count', b.committed_count,
    'skipped_count', b.skipped_count,
    'created_at', b.created_at,
    'committed_at', b.committed_at,
    'discarded_at', b.discarded_at
  ) into v_after_batch
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_batch_id, 'import_batch_discard', v_before_batch, v_after_batch
  );

  return jsonb_build_object('batch', v_after_batch);
end;
$fn$;

revoke all on function public.pn2_highway_discard_import(text) from public;
grant execute on function public.pn2_highway_discard_import(text) to anon, authenticated;

-- 5) List active pavement or row segments (optionally filtered by section_id and survey_year)
create or replace function public.pn2_highway_list_segments(
  requested_section_id text default null,
  requested_kind text default 'pavement',
  requested_survey_year integer default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_section_id text := nullif(btrim(coalesce(requested_section_id, '')), '');
  v_kind text := lower(btrim(coalesce(requested_kind, 'pavement')));
  v_segments jsonb := '[]'::jsonb;
begin
  if v_section_id in ('all', 'ทั้งหมด') then
    v_section_id := null;
  end if;

  if v_kind not in ('pavement', 'row') then
    raise exception 'ชนิดข้อมูลต้องเป็น pavement หรือ row';
  end if;

  if v_kind = 'pavement' then
    select coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'workspace_id', p.workspace_id,
          'section_id', p.section_id,
          'route_code', r.route_code,
          'section_code', cs.section_code,
          'section_name', cs.section_name,
          'survey_year', p.survey_year,
          'side', p.side,
          'lane', p.lane,
          'surface_type', p.surface_type,
          'width_m', p.width_m,
          'km_start_m', p.km_start_m,
          'km_end_m', p.km_end_m,
          'length_m', p.km_end_m - p.km_start_m,
          'geometry', p.geometry,
          'source_batch_id', p.source_batch_id,
          'is_active', p.is_active,
          'geometry_revision', p.geometry_revision,
          'created_at', p.created_at,
          'updated_at', p.updated_at
        )
        order by r.route_code, cs.section_code, p.km_start_m, p.survey_year, p.side, p.lane, p.id
      )
      from public.doh_highway_pavement_segments p
      join public.doh_highway_control_sections cs
        on cs.workspace_id = p.workspace_id and cs.id = p.section_id
      join public.doh_highway_routes r
        on r.workspace_id = cs.workspace_id and r.id = cs.route_id
      where p.workspace_id = v_uid
        and p.is_active
        and (v_section_id is null or p.section_id = v_section_id)
        and (requested_survey_year is null or p.survey_year = requested_survey_year)
    ), '[]'::jsonb) into v_segments;
  else
    select coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', rw.id,
          'workspace_id', rw.workspace_id,
          'section_id', rw.section_id,
          'route_code', r.route_code,
          'section_code', cs.section_code,
          'section_name', cs.section_name,
          'km_start_m', rw.km_start_m,
          'km_end_m', rw.km_end_m,
          'length_m', rw.km_end_m - rw.km_start_m,
          'side', rw.side,
          'row_width_left_m', rw.row_width_left_m,
          'row_width_right_m', rw.row_width_right_m,
          'legal_reference', rw.legal_reference,
          'geometry', rw.geometry,
          'source_batch_id', rw.source_batch_id,
          'is_active', rw.is_active,
          'geometry_revision', rw.geometry_revision,
          'created_at', rw.created_at,
          'updated_at', rw.updated_at
        )
        order by r.route_code, cs.section_code, rw.km_start_m, rw.side, rw.id
      )
      from public.doh_highway_row_segments rw
      join public.doh_highway_control_sections cs
        on cs.workspace_id = rw.workspace_id and cs.id = rw.section_id
      join public.doh_highway_routes r
        on r.workspace_id = cs.workspace_id and r.id = cs.route_id
      where rw.workspace_id = v_uid
        and rw.is_active
        and (v_section_id is null or rw.section_id = v_section_id)
    ), '[]'::jsonb) into v_segments;
  end if;

  return jsonb_build_object(
    'kind', v_kind,
    'section_id', v_section_id,
    'segments', v_segments
  );
end;
$fn$;

revoke all on function public.pn2_highway_list_segments(text, text, integer) from public;
grant execute on function public.pn2_highway_list_segments(text, text, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- Source: 20261212101000_highway_segment_open_writes.sql
-- Open-access highway pavement & ROW segment upserts and soft-deactivation.
-- Preserves existing data and adds details jsonb + direct RPCs for Shared Open Access.
begin;

alter table public.doh_highway_pavement_segments
  add column if not exists details jsonb not null default '{}'::jsonb;

alter table public.doh_highway_row_segments
  add column if not exists details jsonb not null default '{}'::jsonb;

create or replace function public.pn2_highway_toggle_active(
  entity_kind text,
  target_id text,
  next_active boolean
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_kind text := lower(btrim(coalesce(entity_kind, '')));
  v_target_id text := btrim(coalesce(target_id, ''));
  v_before jsonb;
  v_after jsonb;
  v_action text;
  v_section_id text;
begin
  if v_kind not in ('route', 'section', 'pavement', 'row') then
    raise exception 'ประเภทข้อมูลไม่ถูกต้อง (ต้องเป็น route, section, pavement หรือ row)';
  end if;
  if v_target_id = '' then
    raise exception 'กรุณาระบุรหัสข้อมูล (target_id)';
  end if;
  if next_active is null then
    raise exception 'กรุณาระบุสถานะการใช้งาน (next_active)';
  end if;

  v_action := case when next_active then 'reactivate' else 'deactivate' end;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_kind = 'route' then
    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_before
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบสายทาง: %', v_target_id;
    end if;

    update public.doh_highway_routes r
    set is_active = next_active, updated_at = now()
    where r.workspace_id = v_uid and r.id = v_target_id;

    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_after
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'route', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'route',
      'route', v_after,
      'action', v_action
    );
  elsif v_kind = 'section' then
    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'bureau_code', s.bureau_code,
      'district_code', s.district_code,
      'subdistrict_code', s.subdistrict_code,
      'province_name', s.province_name,
      'amphoe_name', s.amphoe_name,
      'tambon_name', s.tambon_name,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_before
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบตอนควบคุม: %', v_target_id;
    end if;

    update public.doh_highway_control_sections s
    set is_active = next_active, updated_at = now()
    where s.workspace_id = v_uid and s.id = v_target_id;

    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'bureau_code', s.bureau_code,
      'district_code', s.district_code,
      'subdistrict_code', s.subdistrict_code,
      'province_name', s.province_name,
      'amphoe_name', s.amphoe_name,
      'tambon_name', s.tambon_name,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_after
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'section',
      'section', v_after,
      'action', v_action
    );
  elsif v_kind = 'pavement' then
    select
      p.section_id,
      jsonb_build_object(
        'id', p.id,
        'section_id', p.section_id,
        'survey_year', p.survey_year,
        'side', p.side,
        'lane', p.lane,
        'surface_type', p.surface_type,
        'width_m', p.width_m,
        'km_start_m', p.km_start_m,
        'km_end_m', p.km_end_m,
        'is_active', p.is_active,
        'updated_at', p.updated_at
      )
    into v_section_id, v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบช่วงผิวทาง: %', v_target_id;
    end if;

    update public.doh_highway_pavement_segments p
    set is_active = next_active, updated_at = now()
    where p.workspace_id = v_uid and p.id = v_target_id;

    select jsonb_build_object(
      'id', p.id,
      'section_id', p.section_id,
      'survey_year', p.survey_year,
      'side', p.side,
      'lane', p.lane,
      'surface_type', p.surface_type,
      'width_m', p.width_m,
      'km_start_m', p.km_start_m,
      'km_end_m', p.km_end_m,
      'is_active', p.is_active,
      'updated_at', p.updated_at
    ) into v_after
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_section_id, 'pavement_' || v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'pavement',
      'segment', v_after,
      'action', v_action
    );
  else
    select
      rw.section_id,
      jsonb_build_object(
        'id', rw.id,
        'section_id', rw.section_id,
        'km_start_m', rw.km_start_m,
        'km_end_m', rw.km_end_m,
        'side', rw.side,
        'row_width_left_m', rw.row_width_left_m,
        'row_width_right_m', rw.row_width_right_m,
        'legal_reference', rw.legal_reference,
        'is_active', rw.is_active,
        'updated_at', rw.updated_at
      )
    into v_section_id, v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบช่วงเขตทาง: %', v_target_id;
    end if;

    update public.doh_highway_row_segments rw
    set is_active = next_active, updated_at = now()
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    select jsonb_build_object(
      'id', rw.id,
      'section_id', rw.section_id,
      'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m,
      'side', rw.side,
      'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m,
      'legal_reference', rw.legal_reference,
      'is_active', rw.is_active,
      'updated_at', rw.updated_at
    ) into v_after
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_section_id, 'row_' || v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'row',
      'segment', v_after,
      'action', v_action
    );
  end if;
end;
$fn$;

revoke all on function public.pn2_highway_toggle_active(text, text, boolean) from public;
grant execute on function public.pn2_highway_toggle_active(text, text, boolean) to anon, authenticated;

create or replace function public.pn2_highway_upsert_pavement_segment(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text := nullif(btrim(coalesce(payload->>'id', payload->>'segment_id', payload->>'segmentId', '')), '');
  v_section_id text := nullif(btrim(coalesce(payload->>'section_id', payload->>'sectionId', '')), '');
  v_survey_year integer := nullif(btrim(coalesce(payload->>'survey_year', payload->>'surveyYear', '')), '')::integer;
  v_side text := lower(coalesce(nullif(btrim(coalesce(payload->>'side', '')), ''), 'both'));
  v_lane text := coalesce(nullif(btrim(coalesce(payload->>'lane', '')), ''), 'all');
  v_surface_type text := nullif(btrim(coalesce(payload->>'surface_type', payload->>'surfaceType', '')), '');
  v_width_m numeric(8,2) := nullif(btrim(coalesce(payload->>'width_m', payload->>'widthM', '')), '')::numeric(8,2);
  v_km_start_m integer := nullif(btrim(coalesce(payload->>'km_start_m', payload->>'kmStartM', '')), '')::integer;
  v_km_end_m integer := nullif(btrim(coalesce(payload->>'km_end_m', payload->>'kmEndM', '')), '')::integer;
  v_geom jsonb := case when payload ? 'geometry' and jsonb_typeof(payload->'geometry') = 'object' then payload->'geometry' else null end;
  v_details jsonb;
  v_conflict_id text;
  v_before jsonb;
  v_after jsonb;
  v_is_update boolean := false;
begin
  if v_section_id is null then
    raise exception 'กรุณาระบุตอนควบคุม (section_id)';
  end if;
  if not exists (
    select 1 from public.doh_highway_control_sections cs
    where cs.workspace_id = v_uid and cs.id = v_section_id and cs.is_active
  ) then
    raise exception 'ไม่พบตอนควบคุมที่ใช้งานอยู่: %', v_section_id;
  end if;
  if v_survey_year is null or v_survey_year < 1900 or v_survey_year > 2700 then
    raise exception 'กรุณาระบุปีสำรวจให้ถูกต้อง';
  end if;
  if v_side not in ('left', 'right', 'both') then
    raise exception 'ฝั่งทางไม่ถูกต้อง (ต้องเป็น left, right หรือ both)';
  end if;
  if v_surface_type is null then
    raise exception 'กรุณาระบุชนิดผิวทาง';
  end if;
  if v_width_m is not null and v_width_m <= 0 then
    raise exception 'ความกว้างผิวทางต้องมากกว่า 0';
  end if;
  if v_km_start_m is null or v_km_end_m is null or v_km_start_m < 0 or v_km_end_m <= v_km_start_m then
    raise exception 'ช่วง กม. ไม่ถูกต้อง (กม. สิ้นสุดต้องมากกว่า กม. เริ่มต้น)';
  end if;

  v_details := jsonb_strip_nulls(jsonb_build_object(
    'lanes_left', case when nullif(btrim(coalesce(payload->>'lanes_left', payload->>'lanesLeft', '')), '') is not null
                       then (payload->>'lanes_left')::integer else null end,
    'lanes_right', case when nullif(btrim(coalesce(payload->>'lanes_right', payload->>'lanesRight', '')), '') is not null
                        then (payload->>'lanes_right')::integer else null end,
    'lane_details', case when payload ? 'lane_details' and jsonb_typeof(payload->'lane_details') = 'array'
                         then payload->'lane_details' else null end,
    'median_type', nullif(btrim(coalesce(payload->>'median_type', payload->>'medianType', '')), ''),
    'median_width_m', case when nullif(btrim(coalesce(payload->>'median_width_m', payload->>'medianWidthM', '')), '') is not null
                           then coalesce(payload->>'median_width_m', payload->>'medianWidthM')::numeric(8,3) else null end,
    'eq', nullif(btrim(coalesce(payload->>'eq', '')), ''),
    'mission', nullif(btrim(coalesce(payload->>'mission', '')), ''),
    'road_type', nullif(btrim(coalesce(payload->>'road_type', payload->>'roadType', '')), ''),
    'road_form', nullif(btrim(coalesce(payload->>'road_form', payload->>'roadForm', '')), ''),
    'province_name', nullif(btrim(coalesce(payload->>'province_name', payload->>'provinceName', '')), ''),
    'amphoe_name', nullif(btrim(coalesce(payload->>'amphoe_name', payload->>'amphoeName', '')), ''),
    'tambon_name', nullif(btrim(coalesce(payload->>'tambon_name', payload->>'tambonName', '')), ''),
    'note', nullif(btrim(coalesce(payload->>'note', '')), '')
  ));

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  if v_id is not null then
    select jsonb_build_object(
      'id', p.id, 'section_id', p.section_id, 'survey_year', p.survey_year,
      'side', p.side, 'lane', p.lane, 'surface_type', p.surface_type,
      'width_m', p.width_m, 'km_start_m', p.km_start_m, 'km_end_m', p.km_end_m,
      'details', p.details, 'is_active', p.is_active
    ) into v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_id;

    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  if not v_is_update then
    select p.id, jsonb_build_object(
      'id', p.id, 'section_id', p.section_id, 'survey_year', p.survey_year,
      'side', p.side, 'lane', p.lane, 'surface_type', p.surface_type,
      'width_m', p.width_m, 'km_start_m', p.km_start_m, 'km_end_m', p.km_end_m,
      'details', p.details, 'is_active', p.is_active
    )
    into v_id, v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid
      and p.is_active
      and p.section_id = v_section_id
      and p.survey_year = v_survey_year
      and p.side = v_side
      and p.lane = v_lane
      and p.km_start_m = v_km_start_m
      and p.km_end_m = v_km_end_m
    limit 1;
    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  select min(p.id) into v_conflict_id
  from public.doh_highway_pavement_segments p
  where p.workspace_id = v_uid
    and p.is_active
    and p.id <> coalesce(v_id, '')
    and p.section_id = v_section_id
    and p.survey_year = v_survey_year
    and p.side = v_side
    and p.lane = v_lane
    and p.km_start_m < v_km_end_m
    and v_km_start_m < p.km_end_m;

  if v_conflict_id is not null then
    raise exception 'ช่วง กม. ทับซ้อนกับช่วงผิวทางที่ใช้งานอยู่ (%)', v_conflict_id;
  end if;

  if v_is_update then
    update public.doh_highway_pavement_segments p
    set
      section_id = v_section_id,
      survey_year = v_survey_year,
      side = v_side,
      lane = v_lane,
      surface_type = v_surface_type,
      width_m = v_width_m,
      km_start_m = v_km_start_m,
      km_end_m = v_km_end_m,
      geometry = coalesce(v_geom, p.geometry),
      geometry_revision = case
        when v_geom is not null and v_geom is distinct from p.geometry then p.geometry_revision + 1
        else p.geometry_revision
      end,
      details = v_details,
      is_active = true,
      updated_at = now()
    where p.workspace_id = v_uid and p.id = v_id;
  else
    v_id := coalesce(
      v_id,
      'HWY-PV-' || upper(substr(md5(v_uid::text || '|' || v_section_id || '|' || v_km_start_m::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12))
    );
    insert into public.doh_highway_pavement_segments (
      id, workspace_id, section_id, survey_year, side, lane, surface_type, width_m,
      km_start_m, km_end_m, geometry, details, is_active, geometry_revision
    ) values (
      v_id, v_uid, v_section_id, v_survey_year, v_side, v_lane, v_surface_type, v_width_m,
      v_km_start_m, v_km_end_m, v_geom, v_details, true, 1
    );
  end if;

  select jsonb_build_object(
    'id', p.id, 'section_id', p.section_id, 'survey_year', p.survey_year,
    'side', p.side, 'lane', p.lane, 'surface_type', p.surface_type,
    'width_m', p.width_m, 'km_start_m', p.km_start_m, 'km_end_m', p.km_end_m,
    'details', p.details, 'is_active', p.is_active, 'updated_at', p.updated_at
  ) into v_after
  from public.doh_highway_pavement_segments p
  where p.workspace_id = v_uid and p.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_section_id,
    case when v_is_update then 'pavement_update' else 'pavement_create' end,
    v_before, v_after
  );

  return jsonb_build_object('segment', v_after, 'updated', v_is_update);
end;
$fn$;

revoke all on function public.pn2_highway_upsert_pavement_segment(jsonb) from public;
grant execute on function public.pn2_highway_upsert_pavement_segment(jsonb) to anon, authenticated;

create or replace function public.pn2_highway_upsert_row_segment(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text := nullif(btrim(coalesce(payload->>'id', payload->>'segment_id', payload->>'segmentId', '')), '');
  v_section_id text := nullif(btrim(coalesce(payload->>'section_id', payload->>'sectionId', '')), '');
  v_side text := lower(coalesce(nullif(btrim(coalesce(payload->>'side', '')), ''), 'both'));
  v_km_start_m integer := nullif(btrim(coalesce(payload->>'km_start_m', payload->>'kmStartM', '')), '')::integer;
  v_km_end_m integer := nullif(btrim(coalesce(payload->>'km_end_m', payload->>'kmEndM', '')), '')::integer;
  v_left_m numeric(8,2) := nullif(btrim(coalesce(payload->>'row_width_left_m', payload->>'rowWidthLeftM', '')), '')::numeric(8,2);
  v_right_m numeric(8,2) := nullif(btrim(coalesce(payload->>'row_width_right_m', payload->>'rowWidthRightM', '')), '')::numeric(8,2);
  v_total_m numeric(8,2) := nullif(btrim(coalesce(payload->>'row_width_m', payload->>'rowWidthM', '')), '')::numeric(8,2);
  v_legal_ref text := nullif(btrim(coalesce(payload->>'legal_reference', payload->>'legalReference', '')), '');
  v_geom jsonb := case when payload ? 'geometry' and jsonb_typeof(payload->'geometry') = 'object' then payload->'geometry' else null end;
  v_details jsonb;
  v_conflict_id text;
  v_before jsonb;
  v_after jsonb;
  v_is_update boolean := false;
begin
  if v_section_id is null then
    raise exception 'กรุณาระบุตอนควบคุม (section_id)';
  end if;
  if not exists (
    select 1 from public.doh_highway_control_sections cs
    where cs.workspace_id = v_uid and cs.id = v_section_id and cs.is_active
  ) then
    raise exception 'ไม่พบตอนควบคุมที่ใช้งานอยู่: %', v_section_id;
  end if;
  if v_side not in ('left', 'right', 'both') then
    raise exception 'ฝั่งทางไม่ถูกต้อง (ต้องเป็น left, right หรือ both)';
  end if;
  if v_km_start_m is null or v_km_end_m is null or v_km_start_m < 0 or v_km_end_m <= v_km_start_m then
    raise exception 'ช่วง กม. ไม่ถูกต้อง (กม. สิ้นสุดต้องมากกว่า กม. เริ่มต้น)';
  end if;
  if v_left_m is null and v_right_m is null and v_total_m is not null then
    if v_side = 'left' then v_left_m := v_total_m;
    elsif v_side = 'right' then v_right_m := v_total_m;
    else
      v_left_m := round((v_total_m / 2.0), 2)::numeric(8,2);
      v_right_m := round((v_total_m / 2.0), 2)::numeric(8,2);
    end if;
  end if;
  if (v_left_m is not null and v_left_m < 0) or (v_right_m is not null and v_right_m < 0) then
    raise exception 'ความกว้างเขตทางต้องไม่ติดลบ';
  end if;

  v_details := jsonb_strip_nulls(jsonb_build_object('row_width_m', v_total_m));

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  if v_id is not null then
    select jsonb_build_object(
      'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m, 'side', rw.side, 'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m, 'legal_reference', rw.legal_reference,
      'is_active', rw.is_active
    ) into v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_id;

    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  if not v_is_update then
    select rw.id, jsonb_build_object(
      'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m, 'side', rw.side, 'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m, 'legal_reference', rw.legal_reference,
      'is_active', rw.is_active
    )
    into v_id, v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid
      and rw.is_active
      and rw.section_id = v_section_id
      and rw.side = v_side
      and rw.km_start_m = v_km_start_m
      and rw.km_end_m = v_km_end_m
    limit 1;
    if v_before is not null then
      v_is_update := true;
    end if;
  end if;

  select min(rw.id) into v_conflict_id
  from public.doh_highway_row_segments rw
  where rw.workspace_id = v_uid
    and rw.is_active
    and rw.id <> coalesce(v_id, '')
    and rw.section_id = v_section_id
    and rw.side = v_side
    and rw.km_start_m < v_km_end_m
    and v_km_start_m < rw.km_end_m;

  if v_conflict_id is not null then
    raise exception 'ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (%)', v_conflict_id;
  end if;

  if v_is_update then
    update public.doh_highway_row_segments rw
    set
      section_id = v_section_id,
      km_start_m = v_km_start_m,
      km_end_m = v_km_end_m,
      side = v_side,
      row_width_left_m = v_left_m,
      row_width_right_m = v_right_m,
      legal_reference = v_legal_ref,
      geometry = coalesce(v_geom, rw.geometry),
      geometry_revision = case
        when v_geom is not null and v_geom is distinct from rw.geometry then rw.geometry_revision + 1
        else rw.geometry_revision
      end,
      details = v_details,
      is_active = true,
      updated_at = now()
    where rw.workspace_id = v_uid and rw.id = v_id;
  else
    v_id := coalesce(
      v_id,
      'HWY-ROW-' || upper(substr(md5(v_uid::text || '|' || v_section_id || '|' || v_km_start_m::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12))
    );
    insert into public.doh_highway_row_segments (
      id, workspace_id, section_id, km_start_m, km_end_m, side,
      row_width_left_m, row_width_right_m, legal_reference, geometry, details, is_active, geometry_revision
    ) values (
      v_id, v_uid, v_section_id, v_km_start_m, v_km_end_m, v_side,
      v_left_m, v_right_m, v_legal_ref, v_geom, v_details, true, 1
    );
  end if;

  select jsonb_build_object(
    'id', rw.id, 'section_id', rw.section_id, 'km_start_m', rw.km_start_m,
    'km_end_m', rw.km_end_m, 'side', rw.side, 'row_width_left_m', rw.row_width_left_m,
    'row_width_right_m', rw.row_width_right_m, 'legal_reference', rw.legal_reference,
    'details', rw.details, 'is_active', rw.is_active, 'updated_at', rw.updated_at
  ) into v_after
  from public.doh_highway_row_segments rw
  where rw.workspace_id = v_uid and rw.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_section_id,
    case when v_is_update then 'row_update' else 'row_create' end,
    v_before, v_after
  );

  return jsonb_build_object('segment', v_after, 'updated', v_is_update);
end;
$fn$;

revoke all on function public.pn2_highway_upsert_row_segment(jsonb) from public;
grant execute on function public.pn2_highway_upsert_row_segment(jsonb) to anon, authenticated;

create or replace function public.pn2_highway_list_segments(
  requested_section_id text default null,
  requested_kind text default 'pavement',
  requested_survey_year integer default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '15s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_section_id text := nullif(btrim(coalesce(requested_section_id, '')), '');
  v_kind text := lower(btrim(coalesce(requested_kind, 'pavement')));
  v_segments jsonb := '[]'::jsonb;
begin
  if v_section_id in ('all', 'ทั้งหมด') then
    v_section_id := null;
  end if;

  if v_kind not in ('pavement', 'row') then
    raise exception 'ชนิดข้อมูลต้องเป็น pavement หรือ row';
  end if;

  if v_kind = 'pavement' then
    select coalesce((
      select jsonb_agg(
        coalesce(p.details, '{}'::jsonb) || jsonb_build_object(
          'id', p.id,
          'workspace_id', p.workspace_id,
          'section_id', p.section_id,
          'route_code', r.route_code,
          'section_code', cs.section_code,
          'section_name', cs.section_name,
          'survey_year', p.survey_year,
          'side', p.side,
          'lane', p.lane,
          'surface_type', p.surface_type,
          'width_m', p.width_m,
          'km_start_m', p.km_start_m,
          'km_end_m', p.km_end_m,
          'length_m', p.km_end_m - p.km_start_m,
          'geometry', p.geometry,
          'source_batch_id', p.source_batch_id,
          'is_active', p.is_active,
          'geometry_revision', p.geometry_revision,
          'created_at', p.created_at,
          'updated_at', p.updated_at
        )
        order by r.route_code, cs.section_code, p.km_start_m, p.survey_year, p.side, p.lane, p.id
      )
      from public.doh_highway_pavement_segments p
      join public.doh_highway_control_sections cs
        on cs.workspace_id = p.workspace_id and cs.id = p.section_id
      join public.doh_highway_routes r
        on r.workspace_id = cs.workspace_id and r.id = cs.route_id
      where p.workspace_id = v_uid
        and p.is_active
        and (v_section_id is null or p.section_id = v_section_id)
        and (requested_survey_year is null or p.survey_year = requested_survey_year)
    ), '[]'::jsonb) into v_segments;
  else
    select coalesce((
      select jsonb_agg(
        coalesce(rw.details, '{}'::jsonb) || jsonb_build_object(
          'id', rw.id,
          'workspace_id', rw.workspace_id,
          'section_id', rw.section_id,
          'route_code', r.route_code,
          'section_code', cs.section_code,
          'section_name', cs.section_name,
          'km_start_m', rw.km_start_m,
          'km_end_m', rw.km_end_m,
          'length_m', rw.km_end_m - rw.km_start_m,
          'side', rw.side,
          'row_width_left_m', rw.row_width_left_m,
          'row_width_right_m', rw.row_width_right_m,
          'legal_reference', rw.legal_reference,
          'geometry', rw.geometry,
          'source_batch_id', rw.source_batch_id,
          'is_active', rw.is_active,
          'geometry_revision', rw.geometry_revision,
          'created_at', rw.created_at,
          'updated_at', rw.updated_at
        )
        order by r.route_code, cs.section_code, rw.km_start_m, rw.side, rw.id
      )
      from public.doh_highway_row_segments rw
      join public.doh_highway_control_sections cs
        on cs.workspace_id = rw.workspace_id and cs.id = rw.section_id
      join public.doh_highway_routes r
        on r.workspace_id = cs.workspace_id and r.id = cs.route_id
      where rw.workspace_id = v_uid
        and rw.is_active
        and (v_section_id is null or rw.section_id = v_section_id)
    ), '[]'::jsonb) into v_segments;
  end if;

  return jsonb_build_object(
    'kind', v_kind,
    'section_id', v_section_id,
    'segments', v_segments
  );
end;
$fn$;

revoke all on function public.pn2_highway_list_segments(text, text, integer) from public;
grant execute on function public.pn2_highway_list_segments(text, text, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- Source: 20261213101320_paid_saved_v2_install_disabled.sql
-- PN Weekly: install paid-saved v2 disabled. No production data changes.
-- Only scoped deltas are embedded. Match a complete approved function/metadata profile.
-- Never enable this behavior or reconcile unrelated Supabase migration history here.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='45s';
SET LOCAL search_path=pg_catalog;
SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('00000000-0000-0000-0000-000000000001',0));
DO $paid_install$
DECLARE
 body text; oldpart text; newpart text; instr record;
 prof text; active_profile text; private_exists boolean; had_install boolean;
 p_before integer; p_after integer; n_after integer;
 profiles constant jsonb := $profiles$[
{"profile":"live","sig":"public.pn2_load_scope(text,integer,text)","pre_md5":"880e7b08d825b18c3d9d7937c09e7bbe","post_md5":"880e7b08d825b18c3d9d7937c09e7bbe","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":false,"settings":["search_path=\"\"","statement_timeout=15s"]},
{"profile":"canon","sig":"public.pn2_load_scope(text,integer,text)","pre_md5":"c57b420a0ed7b15f82a05b77408b75dd","post_md5":"c57b420a0ed7b15f82a05b77408b75dd","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=15s"]},
{"profile":"live","sig":"public.pn2_load_screen(text,integer,text)","pre_md5":"175cd5d7fa8d0e8b2a74e8d7fb6f2eec","post_md5":"e9cbf515e8e0c2c2f32b6fdcce637957","acl":"{=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=15s"]},
{"profile":"canon","sig":"public.pn2_load_screen(text,integer,text)","pre_md5":"175cd5d7fa8d0e8b2a74e8d7fb6f2eec","post_md5":"e9cbf515e8e0c2c2f32b6fdcce637957","acl":"{=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=15s"]},
{"profile":"live","sig":"public.pn2_patch_workspace(jsonb,bigint,text)","pre_md5":"ff1e9034b27e97eaec55096180a620ce","post_md5":"ff1e9034b27e97eaec55096180a620ce","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_patch_workspace(jsonb,bigint,text)","pre_md5":"c7f97e3a055af5ec7278e510a0397d29","post_md5":"c7f97e3a055af5ec7278e510a0397d29","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_save_workspace(jsonb,bigint)","pre_md5":"92ff6136ea1fa4c2ff352c126fbf7258","post_md5":"543050de5552d6c370ece7defb278795","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_save_workspace(jsonb,bigint)","pre_md5":"92ff6136ea1fa4c2ff352c126fbf7258","post_md5":"543050de5552d6c370ece7defb278795","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_amend_report(text,jsonb,bigint)","pre_md5":"60e4875c76c531a198b94021d279d46c","post_md5":"60e4875c76c531a198b94021d279d46c","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\""]},
{"profile":"canon","sig":"public.pn2_amend_report(text,jsonb,bigint)","pre_md5":"60e4875c76c531a198b94021d279d46c","post_md5":"60e4875c76c531a198b94021d279d46c","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\""]},
{"profile":"live","sig":"public.pn2_amend_report_delta(text,jsonb,bigint)","pre_md5":"57b7b5c156504d7f0493db93c9c90674","post_md5":"57b7b5c156504d7f0493db93c9c90674","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_amend_report_delta(text,jsonb,bigint)","pre_md5":"57b7b5c156504d7f0493db93c9c90674","post_md5":"57b7b5c156504d7f0493db93c9c90674","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_import_workspace(jsonb,bigint,jsonb)","pre_md5":"9c1002b0617696f99a81faae56642f83","post_md5":"9c1002b0617696f99a81faae56642f83","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_import_workspace(jsonb,bigint,jsonb)","pre_md5":"a7f9e6c848f8a93e7758071c02f37a8c","post_md5":"a7f9e6c848f8a93e7758071c02f37a8c","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_import_changes(jsonb,bigint,jsonb)","pre_md5":"7bae861094f54b64ff877b7fe4298b84","post_md5":"7bae861094f54b64ff877b7fe4298b84","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_import_changes(jsonb,bigint,jsonb)","pre_md5":"7bae861094f54b64ff877b7fe4298b84","post_md5":"7bae861094f54b64ff877b7fe4298b84","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"live","sig":"public.pn2_save_entry(text,text,jsonb,jsonb,bigint,text)","pre_md5":"389e28d4284b2834fc230f048165ff50","post_md5":"389e28d4284b2834fc230f048165ff50","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]},
{"profile":"canon","sig":"public.pn2_save_entry(text,text,jsonb,jsonb,bigint,text)","pre_md5":"389e28d4284b2834fc230f048165ff50","post_md5":"389e28d4284b2834fc230f048165ff50","acl":"{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres}","definer":true,"settings":["search_path=\"\"","statement_timeout=25s"]}
]$profiles$;
BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'paid-saved migration: expected schema owner'; END IF;
 private_exists:=pg_catalog.to_regnamespace('pn2_paid_carry_private') IS NOT NULL;
 FOR prof IN SELECT unnest(ARRAY['live','canon']) LOOP
  SELECT count(*) FILTER (WHERE
      p.oid IS NOT NULL AND pg_catalog.pg_get_userbyid(p.proowner)='postgres'
      AND p.proacl::text = expected.acl AND p.prosecdef=expected.definer AND p.proconfig=expected.settings
      AND pg_catalog.md5(pg_catalog.replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n'))=expected.pre_md5)
  FROM pg_catalog.jsonb_to_recordset(profiles)
    expected(profile text,sig text,pre_md5 text,post_md5 text,acl text,definer bool,settings text[])
  LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(expected.sig)
  WHERE expected.profile=prof INTO p_before;
  SELECT count(*) FILTER (WHERE
      p.oid IS NOT NULL AND pg_catalog.pg_get_userbyid(p.proowner)='postgres'
      AND p.proacl::text = expected.acl AND p.prosecdef=expected.definer AND p.proconfig=expected.settings
      AND pg_catalog.md5(pg_catalog.replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n'))=expected.post_md5)
  FROM pg_catalog.jsonb_to_recordset(profiles)
    expected(profile text,sig text,pre_md5 text,post_md5 text,acl text,definer bool,settings text[])
  LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(expected.sig)
  WHERE expected.profile=prof INTO p_after;
  IF (p_before=9 AND NOT private_exists) OR (p_after=9 AND private_exists) THEN
   IF active_profile IS NOT NULL THEN RAISE EXCEPTION 'paid-saved migration: ambiguous schema profile'; END IF;
   active_profile:=prof; had_install:=private_exists;
  END IF;
 END LOOP;
 IF active_profile IS NULL THEN RAISE EXCEPTION 'paid-saved migration: unrecognized or partial schema profile'; END IF;
 IF NOT had_install THEN
CREATE SCHEMA pn2_paid_carry_private;
REVOKE ALL ON SCHEMA pn2_paid_carry_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE pn2_paid_carry_private.control(enabled boolean NOT NULL, singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton));
INSERT INTO pn2_paid_carry_private.control(enabled) VALUES(false);
CREATE TABLE pn2_paid_carry_private.archive_provenance(
 workspace_id uuid NOT NULL,report_id text NOT NULL,contract_id text NOT NULL,
 verified_against_revision bigint NOT NULL, archive_revision bigint NOT NULL,
 fingerprint text NOT NULL,
 PRIMARY KEY(workspace_id,report_id,contract_id),
 CHECK(archive_revision>verified_against_revision)
);
REVOKE ALL ON ALL TABLES IN SCHEMA pn2_paid_carry_private FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION pn2_paid_carry_private.entry_fingerprint(report jsonb, cid text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $fp$
 SELECT encode(sha256(convert_to(jsonb_build_array(report->>'id',report->>'year',coalesce(report->>'funding','DOH'),
  report->>'start',report->>'end',report->>'reference',report->>'lockedAt',report->'locked',report->'imported',
  cid,report->'entries'->cid)::text,'UTF8')),'hex')
$fp$;
REVOKE ALL ON FUNCTION pn2_paid_carry_private.entry_fingerprint(jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION pn2_paid_carry_private.pn2_verified_paid_carry_ids(
 p_workspace uuid,p_report_id text,p_year integer,p_funding text,p_start date,
 p_revision bigint,p_submitted_entries jsonb DEFAULT NULL
) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=''
AS $carry$
 SELECT COALESCE(jsonb_agg(e.contract_id ORDER BY e.contract_id),'[]'::jsonb)
 FROM public.pn2_workspaces ws
 JOIN public.pn2_reports r ON r.workspace_id=ws.workspace_id
 JOIN public.pn2_entries e ON e.workspace_id=r.workspace_id AND e.report_id=r.id
 WHERE (SELECT enabled FROM pn2_paid_carry_private.control WHERE singleton)
   AND ws.workspace_id=p_workspace AND ws.revision=p_revision
   AND r.id=p_report_id AND NOT r.locked AND NOT r.imported
   AND r.fiscal_year=p_year AND r.funding_source=p_funding AND r.start_date=p_start
   AND (p_submitted_entries IS NULL OR NOT e.confirmed) AND e.actual_percent=100 AND e.payment_status='เบิกจ่ายแล้ว'
   AND e.delivery_date IS NOT NULL AND e.acceptance_date IS NOT NULL AND e.payment_date IS NOT NULL
   AND e.delivery_date<=e.acceptance_date AND e.acceptance_date<=e.payment_date AND e.payment_date<=r.end_date
   AND (p_submitted_entries IS NULL OR jsonb_build_object(
     'plan',e.plan_percent,'weekly',e.weekly_percent,'actual',e.actual_percent,
     'payment',e.payment_status,'note',e.note,
     'deliveryDate',to_char(e.delivery_date,'YYYY-MM-DD'),
     'acceptanceDate',to_char(e.acceptance_date,'YYYY-MM-DD'),
     'paymentDate',to_char(e.payment_date,'YYYY-MM-DD')
   ) <@ (p_submitted_entries->e.contract_id))
$carry$;
REVOKE ALL ON FUNCTION pn2_paid_carry_private.pn2_verified_paid_carry_ids(uuid,text,integer,text,date,bigint,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

  SELECT pg_catalog.pg_get_functiondef(pg_catalog.to_regprocedure('public.pn2_load_screen(text,integer,text)')) INTO body;
  FOR instr IN SELECT ordinal, old_text, new_text FROM (VALUES
       (1,$anchor$AS $function$
DECLARE d jsonb; BEGIN
 d:=public.pn2_load_scope(requested_funding,requested_year,requested_report);
 IF d IS NULL THEN RETURN NULL;END IF;
 d:=jsonb_set(d,'{settings}',(d->'settings')-'logo');
$anchor$,$change$AS $function$
DECLARE d jsonb;paid_report jsonb;proof jsonb; BEGIN
 d:=public.pn2_load_scope(requested_funding,requested_year,requested_report);
 IF d IS NULL THEN RETURN NULL;END IF;
 IF requested_report IS NOT NULL AND requested_funding IS NOT NULL AND requested_year IS NOT NULL
    AND nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info'='pn-weekly/paid-saved-v2' THEN
  IF d#>>'{loadedScope,reportId}' IS DISTINCT FROM requested_report
     OR d#>>'{loadedScope,funding}' IS DISTINCT FROM requested_funding
     OR d#>>'{loadedScope,year}' IS DISTINCT FROM requested_year::text THEN RETURN NULL; END IF;
  SELECT x INTO paid_report FROM jsonb_array_elements(d->'reports') x WHERE x->>'id'=requested_report;
  IF paid_report IS NULL OR coalesce(paid_report->>'locked','false')<>'false' OR coalesce(paid_report->>'imported','false')<>'false' OR paid_report->>'start' IS NULL THEN RETURN NULL; END IF;
  proof:=jsonb_build_object('reportId',requested_report,'year',requested_year,'funding',requested_funding,'revision',d->'revision','ids',
    pn2_paid_carry_private.pn2_verified_paid_carry_ids('00000000-0000-0000-0000-000000000001'::uuid,requested_report,requested_year,requested_funding,(paid_report->>'start')::date,(d->>'revision')::bigint));
  IF octet_length(proof::text)>16384 THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('paidCarryVerification',proof);
 END IF;
 d:=jsonb_set(d,'{settings}',(d->'settings')-'logo');
$change$),
       (2,$anchor$RETURN jsonb_set(d-'amendments','{contractRegistry}',coalesce((SELECT jsonb_agg(r-ARRAY['sourceSheet','sourceRow','sourceEnd']) FROM jsonb_array_elements(d->'contractRegistry') r),'[]'))||jsonb_build_object('referenceDeferred',true);$anchor$,$change$DECLARE payload jsonb; BEGIN payload:=jsonb_set(d-'amendments','{contractRegistry}',coalesce((SELECT jsonb_agg(r-ARRAY['sourceSheet','sourceRow','sourceEnd']) FROM jsonb_array_elements(d->'contractRegistry') r),'[]'))||jsonb_build_object('referenceDeferred',true);
-- REVIEW FRAGMENT ONLY: insert after calculating the EXACT existing pn2_load_screen ordinary representation as payload.
-- Do not install or replace any live RPC. Existing scope resolution and paid-saved-v2 early branch run unchanged.
DECLARE marker text; tag text; binding jsonb; ver bigint;
BEGIN
 marker:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info';
 IF requested_year IS NULL AND requested_report IS NULL
 AND (marker='pn-weekly/weekly-revalidate-v1' OR marker ~ '^pn-weekly/weekly-revalidate-v1;[0-9]{1,16};[0-9a-f]{64}$')
 AND jsonb_typeof(payload->'revision')='number'
 AND payload->>'revision' ~ '^[0-9]{1,16}$'
 AND payload#>>'{loadedScope,reportId}' IS NOT NULL
 AND payload#>>'{loadedScope,funding}' IS NOT NULL
 AND jsonb_typeof(payload#>'{loadedScope,year}')='number'
 AND (requested_funding IS NULL OR payload#>>'{loadedScope,funding}'=requested_funding)
 AND EXISTS (SELECT 1 FROM jsonb_array_elements(payload->'reports') x
      WHERE x->>'id'=payload#>>'{loadedScope,reportId}' AND x->'locked'='false'::jsonb)
 THEN
   ver:=(payload->>'revision')::bigint;
   tag:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(payload::text,'UTF8')),'hex');
   binding:=jsonb_build_array(payload#>>'{loadedScope,funding}',payload#>'{loadedScope,year}',payload#>>'{loadedScope,reportId}');
   IF marker='pn-weekly/weekly-revalidate-v1;'||ver::text||';'||tag THEN
     RETURN jsonb_build_object('version','weekly-revalidate-v1','status','notModified','tag',tag,'scope',binding,'revision',ver);
   END IF;
   RETURN jsonb_build_object('version','weekly-revalidate-v1','status','full','tag',tag,'data',payload);
 END IF;
 RETURN payload;
END;

END;$change$)
  ) AS edit(ordinal,old_text,new_text) ORDER BY ordinal LOOP
   oldpart:=pg_catalog.replace(instr.old_text,E'\r\n',E'\n');
   newpart:=pg_catalog.replace(instr.new_text,E'\r\n',E'\n');
   IF pg_catalog.strpos(body,oldpart)=0 THEN
    oldpart:=pg_catalog.replace(oldpart,E'\n',E'\r\n');
    newpart:=pg_catalog.replace(newpart,E'\n',E'\r\n');
   END IF;
   IF pg_catalog.strpos(body,oldpart)=0 OR pg_catalog.strpos(pg_catalog.substr(body,pg_catalog.strpos(body,oldpart)+pg_catalog.length(oldpart)),oldpart)>0 THEN
    RAISE EXCEPTION 'paid-saved migration: missing or duplicate pn2_load_screen substitution %', instr.ordinal;
   END IF;
   body:=pg_catalog.replace(body,oldpart,newpart);
  END LOOP;
  EXECUTE body;

  SELECT pg_catalog.pg_get_functiondef(pg_catalog.to_regprocedure('public.pn2_save_workspace(jsonb,bigint)')) INTO body;
  FOR instr IN SELECT ordinal, old_text, new_text FROM (VALUES
       (1,$anchor$AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;existing jsonb;ext jsonb;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;
begin
$anchor$,$change$AS $function$
declare uid uuid:='00000000-0000-0000-0000-000000000001'::uuid;old_doc jsonb;old_rev bigint;new_rev bigint;v jsonb;r jsonb;e record;p jsonb;prev jsonb;prior_actual numeric;existing jsonb;ext jsonb;old_reports jsonb;new_reports jsonb;report_list jsonb;project_list jsonb;previous_entries jsonb;history_list jsonb;delta_ids jsonb;verified_paid_carry jsonb;archive_paid_carry jsonb:='{}'::jsonb;amend_paid_carry jsonb; amended_proofs jsonb:='{}'::jsonb;
begin
$change$),
       (2,$anchor$ SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- Published history cannot be removed or edited by changing the browser request.
$anchor$,$change$ SELECT coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) INTO new_reports FROM jsonb_array_elements(report_list) x;
 -- A JSON/CSV import can update unrelated data but cannot replace or remove a proof-bound archive.
 IF current_setting('pn2.importing',true)='yes' AND EXISTS (
  SELECT 1 FROM pn2_paid_carry_private.archive_provenance proof WHERE proof.workspace_id=uid
   AND (delta_ids IS NULL OR delta_ids ? proof.report_id)
   AND ((old_reports->proof.report_id) IS NULL OR old_reports->proof.report_id IS DISTINCT FROM new_reports->proof.report_id)
 ) THEN RAISE EXCEPTION 'รายการเก็บถาวรที่มีประวัติการตรวจสอบต้องใช้การแก้ไขย้อนหลัง'; END IF;
 -- Published history cannot be removed or edited by changing the browser request.
$change$),
       (3,$anchor$  end if;
  for e in select key,value from jsonb_each(r->'entries') loop
$anchor$,$change$  end if;
  verified_paid_carry:='[]'::jsonb;
  if coalesce((r->>'locked')::boolean,false) and coalesce(old_reports->(r->>'id')->>'locked','false')<>'true' then
   verified_paid_carry:=pn2_paid_carry_private.pn2_verified_paid_carry_ids(uid,r->>'id',(r->>'year')::integer,coalesce(r->>'funding','DOH'),(r->>'start')::date,old_rev,r->'entries');
   if jsonb_array_length(verified_paid_carry)>0 then
    archive_paid_carry:=archive_paid_carry||jsonb_build_object(r->>'id',verified_paid_carry);
   end if;
  end if;
  amend_paid_carry:='{}'::jsonb;
  if coalesce((r->>'locked')::boolean,false) and coalesce(old_reports->(r->>'id')->>'locked','false')='true'
     and current_setting('pn2.amending',true)='yes' then
   SELECT coalesce(jsonb_object_agg(proof.contract_id,true),'{}') INTO amend_paid_carry
   FROM pn2_paid_carry_private.archive_provenance proof
   WHERE proof.workspace_id=uid AND proof.report_id=r->>'id'
     AND (old_reports->(r->>'id')->'entries') ? proof.contract_id
     AND (r->'entries') ? proof.contract_id
     AND proof.fingerprint=pn2_paid_carry_private.entry_fingerprint(old_reports->(r->>'id'),proof.contract_id);
   IF amend_paid_carry<>'{}'::jsonb THEN
    amended_proofs:=amended_proofs||jsonb_build_object(r->>'id',amend_paid_carry);
   END IF;
  end if;
  for e in select key,value from jsonb_each(r->'entries') loop
$change$),
       (4,$anchor$    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
$anchor$,$change$    if abs((v->>'actual')::numeric-prior_actual-(v->>'weekly')::numeric)>0.011 then raise exception 'ผลงานสะสมไม่ตรงกับรอบก่อนบวกผลงานรายสัปดาห์';end if;
    if amend_paid_carry ? e.key and v->>'payment'='เบิกจ่ายแล้ว'
       and (nullif(v->>'deliveryDate','') is null or nullif(v->>'acceptanceDate','') is null or nullif(v->>'paymentDate','') is null or (v->>'actual')::numeric IS DISTINCT FROM 100::numeric)
    then raise exception 'สัญญา %: กรุณาบันทึกวันที่ส่งมอบ ตรวจรับ และเบิกจ่ายให้ครบ และผลงานสะสม 100%%',e.key;end if;
    if (r->>'locked')::boolean and not (v->>'confirmed')::boolean
       and not (verified_paid_carry ? e.key) and not (amend_paid_carry ? e.key)
    then raise exception 'ต้องยืนยันทุกโครงการก่อนปิดรายงาน';end if;
    if (r->>'locked')::boolean and (r->'snapshots'->e.key) is null then raise exception 'รายงานที่ปิดแล้วต้องมีข้อมูลสัญญา ณ วันรายงาน';end if;
$change$),
       (5,$anchor$  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
 end loop;
$anchor$,$change$  insert into public.pn2_entries(workspace_id,report_id,contract_id,plan_percent,weekly_percent,actual_percent,note,payment_status,confirmed,contract_snapshot,payment_date,delivery_date,acceptance_date) select uid,r->>'id',entry_row.key,(entry_row.value->>'plan')::numeric,(entry_row.value->>'weekly')::numeric,(entry_row.value->>'actual')::numeric,coalesce(entry_row.value->>'note',''),entry_row.value->>'payment',(entry_row.value->>'confirmed')::boolean,NULL,nullif(entry_row.value->>'paymentDate','')::date,nullif(entry_row.value->>'deliveryDate','')::date,nullif(entry_row.value->>'acceptanceDate','')::date from jsonb_each(r->'entries') AS entry_row on conflict(workspace_id,report_id,contract_id) do update set plan_percent=excluded.plan_percent,weekly_percent=excluded.weekly_percent,actual_percent=excluded.actual_percent,note=excluded.note,payment_status=excluded.payment_status,confirmed=excluded.confirmed,contract_snapshot=excluded.contract_snapshot,payment_date=excluded.payment_date,delivery_date=excluded.delivery_date,acceptance_date=excluded.acceptance_date where pn2_entries is distinct from excluded;
  IF archive_paid_carry ? (r->>'id') THEN
   INSERT INTO pn2_paid_carry_private.archive_provenance(workspace_id,report_id,contract_id,verified_against_revision,archive_revision,fingerprint)
   SELECT uid,r->>'id',entry_cid,old_rev,new_rev,pn2_paid_carry_private.entry_fingerprint(r,entry_cid)
   FROM jsonb_array_elements_text(archive_paid_carry->(r->>'id')) x(entry_cid);
  END IF;
  IF amended_proofs ? (r->>'id') THEN
   UPDATE pn2_paid_carry_private.archive_provenance proof SET fingerprint=pn2_paid_carry_private.entry_fingerprint(r,proof.contract_id)
   WHERE proof.workspace_id=uid AND proof.report_id=r->>'id'
     AND (amended_proofs->(r->>'id')) ? proof.contract_id;
  END IF;
 end loop;
$change$)
  ) AS edit(ordinal,old_text,new_text) ORDER BY ordinal LOOP
   oldpart:=pg_catalog.replace(instr.old_text,E'\r\n',E'\n');
   newpart:=pg_catalog.replace(instr.new_text,E'\r\n',E'\n');
   IF pg_catalog.strpos(body,oldpart)=0 THEN
    oldpart:=pg_catalog.replace(oldpart,E'\n',E'\r\n');
    newpart:=pg_catalog.replace(newpart,E'\n',E'\r\n');
   END IF;
   IF pg_catalog.strpos(body,oldpart)=0 OR pg_catalog.strpos(pg_catalog.substr(body,pg_catalog.strpos(body,oldpart)+pg_catalog.length(oldpart)),oldpart)>0 THEN
    RAISE EXCEPTION 'paid-saved migration: missing or duplicate pn2_save_workspace substitution %', instr.ordinal;
   END IF;
   body:=pg_catalog.replace(body,oldpart,newpart);
  END LOOP;
  EXECUTE body;
 END IF;

 SELECT count(*) FILTER (WHERE
      p.oid IS NOT NULL AND pg_catalog.pg_get_userbyid(p.proowner)='postgres'
      AND p.proacl::text = expected.acl AND p.prosecdef=expected.definer AND p.proconfig=expected.settings
      AND pg_catalog.md5(pg_catalog.replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n'))=expected.post_md5)
  FROM pg_catalog.jsonb_to_recordset(profiles)
    expected(profile text,sig text,pre_md5 text,post_md5 text,acl text,definer bool,settings text[])
  LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(expected.sig)
  WHERE expected.profile=active_profile INTO n_after;
 IF n_after<>9 THEN RAISE EXCEPTION 'paid-saved migration: unexpected output definitions or metadata'; END IF;
 IF (SELECT count(*) FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
     WHERE n.nspname='pn2_paid_carry_private' AND pg_catalog.pg_get_userbyid(n.nspowner)='postgres'
       AND pg_catalog.pg_get_userbyid(p.proowner)='postgres' AND NOT p.prosecdef
       AND p.proconfig=ARRAY['search_path=""'] AND p.proacl::text='{postgres=X/postgres}'
       AND (p.proname,pg_catalog.md5(pg_catalog.replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n'))) IN
          (('entry_fingerprint','7c00e8e38e747764177eebf8dc2640b2'),('pn2_verified_paid_carry_ids','7f7e23df9361cfe3af8a1291cbfa0c35')))<>2
 OR (SELECT count(*) FROM pg_catalog.pg_class t
     WHERE t.oid IN ('pn2_paid_carry_private.control'::regclass,'pn2_paid_carry_private.archive_provenance'::regclass)
       AND pg_catalog.pg_get_userbyid(t.relowner)='postgres' AND NOT t.relrowsecurity)<>2
 OR (SELECT count(*) FROM pn2_paid_carry_private.control WHERE singleton)<>1
 OR (NOT had_install AND ((SELECT enabled FROM pn2_paid_carry_private.control WHERE singleton) IS DISTINCT FROM false
       OR EXISTS(SELECT 1 FROM pn2_paid_carry_private.archive_provenance)))
 OR EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) AS x(role)
    WHERE has_schema_privilege(x.role,'pn2_paid_carry_private','USAGE')
       OR has_table_privilege(x.role,'pn2_paid_carry_private.control','SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege(x.role,'pn2_paid_carry_private.archive_provenance','SELECT,INSERT,UPDATE,DELETE')
       OR has_function_privilege(x.role,'pn2_paid_carry_private.pn2_verified_paid_carry_ids(uuid,text,integer,text,date,bigint,jsonb)','EXECUTE')
       OR has_function_privilege(x.role,'pn2_paid_carry_private.entry_fingerprint(jsonb,text)','EXECUTE'))
 THEN RAISE EXCEPTION 'paid-saved migration: invalid private sidecar state'; END IF;
END $paid_install$;
notify pgrst, 'reload schema';
COMMIT;

-- Source: 20261213130720_archive_row_removal_v1_disabled.sql
-- Install scoped archive-row removal disabled. Does not remove production data.
-- Reuses the existing report amendment RPC without changing its public grants.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='45s';
CREATE SCHEMA IF NOT EXISTS pn2_archive_row_private;
REVOKE ALL ON SCHEMA pn2_archive_row_private FROM PUBLIC;
CREATE TABLE IF NOT EXISTS pn2_archive_row_private.control (
 singleton boolean PRIMARY KEY CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO pn2_archive_row_private.control(singleton) VALUES(true) ON CONFLICT (singleton) DO NOTHING;
CREATE TABLE IF NOT EXISTS pn2_archive_row_private.removed (
 workspace_id uuid NOT NULL,
 report_id text NOT NULL,
 entry_id text NOT NULL,
 removed_revision bigint NOT NULL,
 PRIMARY KEY (workspace_id,report_id,entry_id)
);
REVOKE ALL ON ALL TABLES IN SCHEMA pn2_archive_row_private FROM PUBLIC;

-- Refuse accidental re-linking of a removed row. No business payload is retained.
CREATE OR REPLACE FUNCTION pn2_archive_row_private.prevent_reappearance() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $guard$
BEGIN
 IF TG_OP='UPDATE' AND OLD.document->'reports' IS NOT DISTINCT FROM NEW.document->'reports' THEN
  RETURN NEW;
 END IF;
 IF EXISTS (
   SELECT 1 FROM pn2_archive_row_private.removed t
   JOIN LATERAL pg_catalog.jsonb_array_elements(NEW.document->'reports') r
     ON r->>'id'=t.report_id AND r->'entries' ? t.entry_id
   WHERE t.workspace_id=NEW.workspace_id
 ) THEN RAISE EXCEPTION 'รายการนี้ถูกลบออกจากรายงานย้อนหลังแล้ว'; END IF;
 RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION pn2_archive_row_private.prevent_reappearance() FROM PUBLIC;
CREATE OR REPLACE TRIGGER pn2_archive_row_no_reappearance BEFORE INSERT OR UPDATE OF document
 ON public.pn2_workspaces FOR EACH ROW EXECUTE FUNCTION pn2_archive_row_private.prevent_reappearance();

-- Called only by the existing SECURITY DEFINER amendment endpoint.
-- Returns the single versioned receipt, never a business row or a cross-report change.
CREATE OR REPLACE FUNCTION pn2_archive_row_private.remove_entry(p_report text,p_action jsonb,p_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $remove$
DECLARE
 uid constant uuid := '00000000-0000-0000-0000-000000000001';
 entry_key text; rev bigint; doc jsonb; selected jsonb;
 report_meta jsonb; snapshot_payload jsonb; next_entries jsonb; next_reports jsonb; next_doc jsonb; applied_doc jsonb;
 prior_count integer; n integer;
BEGIN
 IF (SELECT enabled FROM pn2_archive_row_private.control WHERE singleton) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'ฟังก์ชันลบรายการย้อนหลังยังไม่พร้อมใช้งาน'; END IF;
 IF pg_catalog.jsonb_typeof(p_action) IS DISTINCT FROM 'object' OR
     p_action IS DISTINCT FROM pg_catalog.jsonb_build_object('entryId',p_action->'entryId') OR
     pg_catalog.jsonb_typeof(p_action->'entryId') IS DISTINCT FROM 'string'
 THEN RAISE EXCEPTION 'เลือกได้ครั้งละหนึ่งรายการ'; END IF;
 entry_key:=p_action->>'entryId';
 IF entry_key IS NULL OR pg_catalog.length(entry_key) NOT BETWEEN 1 AND 180
  OR p_report IS NULL OR pg_catalog.length(p_report) NOT BETWEEN 1 AND 180
  OR p_revision IS NULL OR p_revision<0
 THEN RAISE EXCEPTION 'ข้อมูลรายการหรือรายงานไม่ครบ'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 SELECT w.document,w.revision INTO STRICT doc,rev FROM public.pn2_workspaces w WHERE w.workspace_id=uid FOR UPDATE;
 IF rev IS DISTINCT FROM p_revision OR (doc->>'revision')::bigint IS DISTINCT FROM rev
 THEN RAISE EXCEPTION 'รายงานเปลี่ยนแล้ว กรุณาเปิดข้อมูลล่าสุดก่อนลบ'; END IF;
 SELECT r INTO STRICT selected FROM pg_catalog.jsonb_array_elements(doc->'reports') r WHERE r->>'id'=p_report;
 IF selected->'locked' IS DISTINCT FROM 'true'::jsonb OR pg_catalog.jsonb_typeof(selected->'entries') IS DISTINCT FROM 'object'
    OR NOT (selected->'entries' ? entry_key)
 THEN RAISE EXCEPTION 'ไม่พบรายการนี้ในรายงานย้อนหลัง'; END IF;
 -- Reject a deletion that would silently remove a needed carry-forward baseline.
 -- Another week retaining this entry must keep its own current source of comparison.
 IF EXISTS (
  SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'reports') s
  WHERE s->>'id'<>p_report
    AND s->>'start'>selected->>'end'
    AND COALESCE(s->>'funding','DOH')=COALESCE(selected->>'funding','DOH')
    AND s->>'year' IS NOT DISTINCT FROM selected->>'year'
    AND (s->'entries' ? entry_key OR (s->'locked' IS DISTINCT FROM 'true'::jsonb AND EXISTS (
      SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'projects') live
      WHERE live->>'id'=entry_key AND NULLIF(live->>'deletedAt','') IS NULL
    )))
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'reports') newer
       WHERE newer->>'end'>selected->>'end' AND newer->>'end'<s->>'start'
         AND COALESCE(newer->>'funding','DOH')=COALESCE(s->>'funding','DOH')
         AND newer->>'year' IS NOT DISTINCT FROM s->>'year'
         AND newer->'entries' ? entry_key
    )
 ) THEN RAISE EXCEPTION 'รายการนี้เป็นข้อมูลอ้างอิงของสัปดาห์ถัดไป จึงยังลบไม่ได้'; END IF;
 SELECT p.payload INTO STRICT report_meta FROM public.pn2_reports p WHERE p.workspace_id=uid AND p.id=p_report AND p.locked FOR UPDATE;
 SELECT s.payload INTO STRICT snapshot_payload FROM public.pn2_report_snapshots s WHERE s.workspace_id=uid AND s.report_id=p_report FOR UPDATE;
 SELECT pg_catalog.count(*) INTO prior_count FROM pg_catalog.jsonb_object_keys(selected->'entries');
 IF (selected ? '_archiveRemovedEntryIds' AND pg_catalog.jsonb_typeof(selected->'_archiveRemovedEntryIds') IS DISTINCT FROM 'array')
  OR COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb) ? entry_key
 THEN RAISE EXCEPTION 'สถานะการลบรายการไม่ตรงกัน'; END IF;
 IF report_meta IS DISTINCT FROM (selected-'entries'-'_storedSnapshot')
    OR (selected ? '_entryCount' AND (selected->>'_entryCount')::integer IS DISTINCT FROM prior_count)
    OR pg_catalog.jsonb_typeof(snapshot_payload->'snapshots') IS DISTINCT FROM 'object'
    OR NOT (snapshot_payload->'snapshots' ? entry_key)
    OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_object_keys(snapshot_payload->'snapshots'))<>prior_count
    OR (SELECT pg_catalog.count(*) FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report)<>prior_count
    OR NOT EXISTS (SELECT 1 FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report AND e.contract_id=entry_key)
 THEN RAISE EXCEPTION 'ข้อมูลรายงานและประวัติไม่ตรงกัน ระบบยังไม่ได้ลบ'; END IF;
 next_entries:=(selected->'entries')-entry_key;
 SELECT pg_catalog.jsonb_agg(
   CASE WHEN r->>'id'=p_report THEN pg_catalog.jsonb_set(pg_catalog.jsonb_set(
       pg_catalog.jsonb_set(r,'{entries}',next_entries,false),'{_entryCount}',pg_catalog.to_jsonb(prior_count-1),true),
       '{_archiveRemovedEntryIds}',COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(entry_key),true)
   ELSE r END ORDER BY ord) INTO next_reports
 FROM pg_catalog.jsonb_array_elements(doc->'reports') WITH ORDINALITY AS q(r,ord);
 next_doc:=pg_catalog.jsonb_set(pg_catalog.jsonb_set(doc,'{reports}',next_reports,false),'{revision}',pg_catalog.to_jsonb(rev+1),false);
 DELETE FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report AND e.contract_id=entry_key;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'จำนวนแถวที่ลบไม่ตรงกัน'; END IF;
 UPDATE public.pn2_reports p SET payload=pg_catalog.jsonb_set(pg_catalog.jsonb_set(report_meta,'{_entryCount}',pg_catalog.to_jsonb(prior_count-1),true),
    '{_archiveRemovedEntryIds}',COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(entry_key),true)
 WHERE p.workspace_id=uid AND p.id=p_report AND p.locked;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'ไม่พบฉบับรายงาน'; END IF;
 UPDATE public.pn2_report_snapshots s SET payload=pg_catalog.jsonb_set(snapshot_payload,'{snapshots}',(snapshot_payload->'snapshots')-entry_key,false)
 WHERE s.workspace_id=uid AND s.report_id=p_report;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'ไม่พบสำเนารายงานย้อนหลัง'; END IF;
 INSERT INTO pn2_archive_row_private.removed(workspace_id,report_id,entry_id,removed_revision) VALUES(uid,p_report,entry_key,rev+1);
 UPDATE public.pn2_workspaces w SET document=next_doc,revision=rev+1,updated_at=pg_catalog.now()
 WHERE w.workspace_id=uid AND w.revision=rev RETURNING w.document INTO applied_doc;
 IF applied_doc IS DISTINCT FROM next_doc THEN RAISE EXCEPTION 'ข้อมูลจริงหลังลบไม่ตรงกัน จึงยกเลิกทั้งหมด'; END IF;
 INSERT INTO public.pn2_audit(workspace_id,revision,action)
 VALUES(uid,rev+1,'ลบหนึ่งรายการออกจากรายงานย้อนหลัง');
 RETURN pg_catalog.jsonb_build_object('archiveRowDeletion',
   pg_catalog.jsonb_build_object('version',1,'reportId',p_report,'entryId',entry_key,'revision',rev+1));
END $remove$;
REVOKE ALL ON FUNCTION pn2_archive_row_private.remove_entry(text,jsonb,bigint) FROM PUBLIC;
CREATE OR REPLACE FUNCTION pn2_archive_row_private.capability(p_report jsonb,p_revision bigint)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $cap$
 SELECT CASE WHEN p_report->'locked'='true'::jsonb AND p_revision IS NOT NULL AND
    (SELECT enabled FROM pn2_archive_row_private.control WHERE singleton) IS TRUE
  THEN pg_catalog.jsonb_build_object('archiveRowDeletion',
    pg_catalog.jsonb_build_object('version',1,'reportId',p_report->>'id','revision',p_revision))
  ELSE '{}'::jsonb END
$cap$;
REVOKE ALL ON FUNCTION pn2_archive_row_private.capability(jsonb,bigint) FROM PUBLIC;
DO $adapter$
DECLARE
 original text;
 patched text;
 digest text;
 old_anchor constant text := E'BEGIN\n PERFORM pg_advisory_xact_lock';
 insert_anchor constant text := $branch$BEGIN
 IF pg_catalog.jsonb_typeof(entries_patch)='object' AND entries_patch ? '$archive-row-delete-v1' THEN
  IF entries_patch IS DISTINCT FROM pg_catalog.jsonb_build_object('$archive-row-delete-v1',entries_patch->'$archive-row-delete-v1')
  THEN RAISE EXCEPTION 'เลือกได้ครั้งละหนึ่งรายการ'; END IF;
  RETURN pn2_archive_row_private.remove_entry(report_id,entries_patch->'$archive-row-delete-v1',expected_revision);
 END IF;
 PERFORM pg_advisory_xact_lock$branch$;
 detail_anchor constant text := 'prior)) FROM public.pn2_workspaces w';
 detail_next constant text := 'prior)) || pn2_archive_row_private.capability(r,w.revision) FROM public.pn2_workspaces w';
BEGIN
 original:=pg_catalog.replace(pg_catalog.pg_get_functiondef(
  'public.pn2_amend_report_delta(text,jsonb,bigint)'::regprocedure),pg_catalog.chr(13),'');
 digest:=pg_catalog.md5(original);
 IF digest='57b7b5c156504d7f0493db93c9c90674' THEN
  patched:=pg_catalog.replace(original,old_anchor,insert_anchor);
  IF pg_catalog.md5(patched) IS DISTINCT FROM '757d93bcbd53621c1c5bf16043558d59'
  THEN RAISE EXCEPTION 'Unexpected amendment patch'; END IF;
  EXECUTE patched;
 ELSIF digest<>'757d93bcbd53621c1c5bf16043558d59' THEN
  RAISE EXCEPTION 'Unexpected amendment contract';
 END IF;
 original:=pg_catalog.replace(pg_catalog.pg_get_functiondef(
  'public.pn2_load_report_detail(text)'::regprocedure),pg_catalog.chr(13),'');
 digest:=pg_catalog.md5(original);
 IF digest='5451f6343f1f8f724f3adcfaa8b9580d' THEN
  patched:=pg_catalog.replace(original,detail_anchor,detail_next);
  IF pg_catalog.md5(patched) IS DISTINCT FROM '5d93de2322076bbcedb086a811aac202'
  THEN RAISE EXCEPTION 'Unexpected report detail patch'; END IF;
  EXECUTE patched;
 ELSIF digest<>'5d93de2322076bbcedb086a811aac202' THEN
  RAISE EXCEPTION 'Unexpected report detail contract';
 END IF;
END $adapter$;

notify pgrst, 'reload schema';
COMMIT;

-- Source: 20261213153523_archive_row_stable_identity_v1_disabled.sql
BEGIN;
-- Disabled follow-up for the existing archive-row feature; never turns it on.
-- Only replace the already private v1 helper bodies, preserving their ownership and ACLs.
DO $verify$
DECLARE guard_hash text; remove_hash text;
BEGIN
 IF (SELECT enabled FROM pn2_archive_row_private.control WHERE singleton) IS DISTINCT FROM false
 THEN RAISE EXCEPTION 'archive_stable_identity_requires_disabled_v1'; END IF;
 SELECT pg_catalog.md5(pg_catalog.replace(prosrc, pg_catalog.chr(13),'')) INTO guard_hash
 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('pn2_archive_row_private.prevent_reappearance()');
 SELECT pg_catalog.md5(pg_catalog.replace(prosrc, pg_catalog.chr(13),'')) INTO remove_hash
 FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('pn2_archive_row_private.remove_entry(text,jsonb,bigint)');
 IF NOT coalesce(
  (guard_hash='9f4e6d7c23c923a05b37dbf21b18d842' AND remove_hash='0c97257bdcd14534ba8f555ef4889ad8')
   OR
  (guard_hash='8e36bbedc9826891b847523ac1ed12b3' AND remove_hash='d82367fa532b4ec70324947fc5b7efb1'),
  false)
 THEN RAISE EXCEPTION 'archive_stable_identity_contract_mismatch'; END IF;
 IF EXISTS (SELECT 1 FROM pn2_archive_row_private.removed)
 THEN RAISE EXCEPTION 'archive_stable_identity_existing_markers_need_review'; END IF;
END $verify$;
ALTER TABLE pn2_archive_row_private.removed ADD COLUMN IF NOT EXISTS registry_id text;
CREATE OR REPLACE FUNCTION pn2_archive_row_private.prevent_reappearance() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $guard$
BEGIN
 IF TG_OP='UPDATE' AND OLD.document->'reports' IS NOT DISTINCT FROM NEW.document->'reports' AND OLD.document->'contractRegistry' IS NOT DISTINCT FROM NEW.document->'contractRegistry' AND OLD.document->'projects' IS NOT DISTINCT FROM NEW.document->'projects' THEN
  RETURN NEW;
 END IF;
 IF EXISTS (
   SELECT 1 FROM pn2_archive_row_private.removed t
   JOIN LATERAL pg_catalog.jsonb_array_elements(NEW.document->'reports') r

     ON r->>'id'=t.report_id
   LEFT JOIN public.pn2_report_snapshots s ON s.workspace_id=t.workspace_id AND s.report_id=t.report_id
   WHERE EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(r->'entries') k(id)
    WHERE k.id=t.entry_id OR k.id=('PN-'||t.registry_id)
     OR r->'snapshots'->k.id->>'registryId'=t.registry_id OR r->'snapshots'->k.id->>'registry_id'=t.registry_id OR s.payload->'snapshots'->k.id->>'registryId'=t.registry_id OR s.payload->'snapshots'->k.id->>'registry_id'=t.registry_id
     OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(NEW.document->'contractRegistry') g
       WHERE g->>'id'=t.registry_id AND g->>'year'=r->>'year' AND coalesce(g->>'funding','DOH')=coalesce(r->>'funding','DOH')
        AND g->>'projectId'=k.id)
     OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(NEW.document->'projects') pj
       WHERE pj->>'id'=k.id AND pj->>'year'=r->>'year' AND coalesce(pj->>'funding','DOH')=coalesce(r->>'funding','DOH')
        AND (pj->>'registryId'=t.registry_id OR pj->>'registry_id'=t.registry_id)))
     AND
   t.workspace_id=NEW.workspace_id
 ) THEN RAISE EXCEPTION 'รายการนี้ถูกลบออกจากรายงานย้อนหลังแล้ว'; END IF;
 RETURN NEW;
END $guard$;
CREATE OR REPLACE FUNCTION pn2_archive_row_private.remove_entry(p_report text,p_action jsonb,p_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $remove$
DECLARE
 uid constant uuid := '00000000-0000-0000-0000-000000000001';
 entry_key text; registry_key text; rev bigint; doc jsonb; selected jsonb;
 report_meta jsonb; snapshot_payload jsonb; next_entries jsonb; next_reports jsonb; next_doc jsonb; applied_doc jsonb;
 prior_count integer; n integer;
BEGIN
 IF (SELECT enabled FROM pn2_archive_row_private.control WHERE singleton) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'ฟังก์ชันลบรายการย้อนหลังยังไม่พร้อมใช้งาน'; END IF;
 IF pg_catalog.jsonb_typeof(p_action) IS DISTINCT FROM 'object' OR
     p_action IS DISTINCT FROM pg_catalog.jsonb_build_object('entryId',p_action->'entryId') OR
     pg_catalog.jsonb_typeof(p_action->'entryId') IS DISTINCT FROM 'string'
 THEN RAISE EXCEPTION 'เลือกได้ครั้งละหนึ่งรายการ'; END IF;
 entry_key:=p_action->>'entryId';
 IF entry_key IS NULL OR pg_catalog.length(entry_key) NOT BETWEEN 1 AND 180
  OR p_report IS NULL OR pg_catalog.length(p_report) NOT BETWEEN 1 AND 180
  OR p_revision IS NULL OR p_revision<0
 THEN RAISE EXCEPTION 'ข้อมูลรายการหรือรายงานไม่ครบ'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 SELECT w.document,w.revision INTO STRICT doc,rev FROM public.pn2_workspaces w WHERE w.workspace_id=uid FOR UPDATE;
 IF rev IS DISTINCT FROM p_revision OR (doc->>'revision')::bigint IS DISTINCT FROM rev
 THEN RAISE EXCEPTION 'รายงานเปลี่ยนแล้ว กรุณาเปิดข้อมูลล่าสุดก่อนลบ'; END IF;
 SELECT r INTO STRICT selected FROM pg_catalog.jsonb_array_elements(doc->'reports') r WHERE r->>'id'=p_report;
 IF selected->'locked' IS DISTINCT FROM 'true'::jsonb OR pg_catalog.jsonb_typeof(selected->'entries') IS DISTINCT FROM 'object'
    OR NOT (selected->'entries' ? entry_key)
 THEN RAISE EXCEPTION 'ไม่พบรายการนี้ในรายงานย้อนหลัง'; END IF;
 -- Reject a deletion that would silently remove a needed carry-forward baseline.
 -- Another week retaining this entry must keep its own current source of comparison.
 IF EXISTS (
  SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'reports') s
  WHERE s->>'id'<>p_report
    AND s->>'start'>selected->>'end'
    AND COALESCE(s->>'funding','DOH')=COALESCE(selected->>'funding','DOH')
    AND s->>'year' IS NOT DISTINCT FROM selected->>'year'
    AND (s->'entries' ? entry_key OR (s->'locked' IS DISTINCT FROM 'true'::jsonb AND EXISTS (
      SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'projects') live
      WHERE live->>'id'=entry_key AND NULLIF(live->>'deletedAt','') IS NULL
    )))
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'reports') newer
       WHERE newer->>'end'>selected->>'end' AND newer->>'end'<s->>'start'
         AND COALESCE(newer->>'funding','DOH')=COALESCE(s->>'funding','DOH')
         AND newer->>'year' IS NOT DISTINCT FROM s->>'year'
         AND newer->'entries' ? entry_key
    )
 ) THEN RAISE EXCEPTION 'รายการนี้เป็นข้อมูลอ้างอิงของสัปดาห์ถัดไป จึงยังลบไม่ได้'; END IF;
 SELECT p.payload INTO STRICT report_meta FROM public.pn2_reports p WHERE p.workspace_id=uid AND p.id=p_report AND p.locked FOR UPDATE;
 SELECT s.payload INTO STRICT snapshot_payload FROM public.pn2_report_snapshots s WHERE s.workspace_id=uid AND s.report_id=p_report FOR UPDATE;
 SELECT pg_catalog.count(*) INTO prior_count FROM pg_catalog.jsonb_object_keys(selected->'entries');
 IF (selected ? '_archiveRemovedEntryIds' AND pg_catalog.jsonb_typeof(selected->'_archiveRemovedEntryIds') IS DISTINCT FROM 'array')
  OR COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb) ? entry_key
 THEN RAISE EXCEPTION 'สถานะการลบรายการไม่ตรงกัน'; END IF;
 IF report_meta IS DISTINCT FROM (selected-'entries'-'_storedSnapshot')
    OR (selected ? '_entryCount' AND (selected->>'_entryCount')::integer IS DISTINCT FROM prior_count)
    OR pg_catalog.jsonb_typeof(snapshot_payload->'snapshots') IS DISTINCT FROM 'object'
    OR NOT (snapshot_payload->'snapshots' ? entry_key)
    OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_object_keys(snapshot_payload->'snapshots'))<>prior_count
    OR (SELECT pg_catalog.count(*) FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report)<>prior_count
    OR NOT EXISTS (SELECT 1 FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report AND e.contract_id=entry_key)
 THEN RAISE EXCEPTION 'ข้อมูลรายงานและประวัติไม่ตรงกัน ระบบยังไม่ได้ลบ'; END IF;

 IF nullif(snapshot_payload->'snapshots'->entry_key->>'registryId','') IS NOT NULL AND nullif(snapshot_payload->'snapshots'->entry_key->>'registry_id','') IS NOT NULL
    AND snapshot_payload->'snapshots'->entry_key->>'registryId' <> snapshot_payload->'snapshots'->entry_key->>'registry_id'
 THEN RAISE EXCEPTION 'archive_registry_identity_unverified'; END IF;
 registry_key:=coalesce(nullif(snapshot_payload->'snapshots'->entry_key->>'registryId',''),
   nullif(snapshot_payload->'snapshots'->entry_key->>'registry_id',''));
 IF registry_key IS NULL THEN
  SELECT min(g->>'id') INTO registry_key FROM pg_catalog.jsonb_array_elements(doc->'contractRegistry') g
  WHERE g->>'year'=selected->>'year' AND coalesce(g->>'funding','DOH')=coalesce(selected->>'funding','DOH')
   AND (g->>'projectId'=entry_key OR ('PN-'||(g->>'id'))=entry_key) HAVING count(*)=1;
 END IF;
 IF registry_key IS NULL OR (SELECT count(*) FROM pg_catalog.jsonb_array_elements(doc->'contractRegistry') g
  WHERE g->>'id'=registry_key AND g->>'year'=selected->>'year'
  AND coalesce(g->>'funding','DOH')=coalesce(selected->>'funding','DOH'))<>1
  OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'contractRegistry') g
  WHERE g->>'year'=selected->>'year' AND coalesce(g->>'funding','DOH')=coalesce(selected->>'funding','DOH')
   AND ((g->>'id'<>registry_key AND (g->>'projectId'=entry_key OR ('PN-'||(g->>'id'))=entry_key))
    OR (g->>'id'=registry_key AND EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(selected->'entries') AS k(id)
      WHERE k.id<>entry_key AND (k.id=g->>'projectId' OR k.id=('PN-'||registry_key)
        OR snapshot_payload->'snapshots'->k.id->>'registryId'=registry_key OR snapshot_payload->'snapshots'->k.id->>'registry_id'=registry_key))))) THEN
  RAISE EXCEPTION 'archive_registry_identity_unverified';
 END IF;
 IF jsonb_typeof(coalesce(selected->'_archiveRemovedRegistryIds','[]'::jsonb))<>'array'
  OR coalesce(selected->'_archiveRemovedRegistryIds','[]'::jsonb) ? registry_key
 THEN RAISE EXCEPTION 'archive_registry_identity_already_removed'; END IF;
 next_entries:=(selected->'entries')-entry_key;
 SELECT pg_catalog.jsonb_agg(
   CASE WHEN r->>'id'=p_report THEN pg_catalog.jsonb_set(pg_catalog.jsonb_set(pg_catalog.jsonb_set(
       pg_catalog.jsonb_set(r,'{entries}',next_entries,false),'{_entryCount}',pg_catalog.to_jsonb(prior_count-1),true),
       '{_archiveRemovedEntryIds}',COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(entry_key),true),'{_archiveRemovedRegistryIds}',coalesce(selected->'_archiveRemovedRegistryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(registry_key),true)
   ELSE r END ORDER BY ord) INTO next_reports
 FROM pg_catalog.jsonb_array_elements(doc->'reports') WITH ORDINALITY AS q(r,ord);
 next_doc:=pg_catalog.jsonb_set(pg_catalog.jsonb_set(doc,'{reports}',next_reports,false),'{revision}',pg_catalog.to_jsonb(rev+1),false);
 DELETE FROM public.pn2_entries e WHERE e.workspace_id=uid AND e.report_id=p_report AND e.contract_id=entry_key;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'จำนวนแถวที่ลบไม่ตรงกัน'; END IF;
 UPDATE public.pn2_reports p SET payload=pg_catalog.jsonb_set(pg_catalog.jsonb_set(pg_catalog.jsonb_set(report_meta,'{_entryCount}',pg_catalog.to_jsonb(prior_count-1),true),
    '{_archiveRemovedEntryIds}',COALESCE(selected->'_archiveRemovedEntryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(entry_key),true),'{_archiveRemovedRegistryIds}',coalesce(selected->'_archiveRemovedRegistryIds','[]'::jsonb)||pg_catalog.jsonb_build_array(registry_key),true)
 WHERE p.workspace_id=uid AND p.id=p_report AND p.locked;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'ไม่พบฉบับรายงาน'; END IF;
 UPDATE public.pn2_report_snapshots s SET payload=pg_catalog.jsonb_set(snapshot_payload,'{snapshots}',(snapshot_payload->'snapshots')-entry_key,false)
 WHERE s.workspace_id=uid AND s.report_id=p_report;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'ไม่พบสำเนารายงานย้อนหลัง'; END IF;
 INSERT INTO pn2_archive_row_private.removed(workspace_id,report_id,entry_id,removed_revision,registry_id) VALUES(uid,p_report,entry_key,rev+1,registry_key);
 UPDATE public.pn2_workspaces w SET document=next_doc,revision=rev+1,updated_at=pg_catalog.now()
 WHERE w.workspace_id=uid AND w.revision=rev RETURNING w.document INTO applied_doc;
 IF applied_doc IS DISTINCT FROM next_doc THEN RAISE EXCEPTION 'ข้อมูลจริงหลังลบไม่ตรงกัน จึงยกเลิกทั้งหมด'; END IF;
 INSERT INTO public.pn2_audit(workspace_id,revision,action)
 VALUES(uid,rev+1,'ลบหนึ่งรายการออกจากรายงานย้อนหลัง');
 RETURN pg_catalog.jsonb_build_object('archiveRowDeletion',
   pg_catalog.jsonb_build_object('version',1,'reportId',p_report,'entryId',entry_key,'revision',rev+1));
END $remove$;
notify pgrst, 'reload schema';
COMMIT;

-- Source: 20261213192249_highway_row_stored_distance.sql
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

-- Source: 20261214112700_highway_row_csv_skip_unchanged.sql
-- Exact matched ROW fields only change when explicitly supplied and different.
begin;

-- Refuse to replace any unexpected definition. The two known baselines are the
-- checked-in schema and the observed production pavement compatibility version.
do $pn_row_preflight$
declare current_body text;
begin
 select md5(prosrc) into current_body from pg_proc
 where oid=to_regprocedure('public.pn2_highway_commit_import(text)');
 if current_body is null or current_body not in (
  'dd145e4d79387b3ff7a1529a023d5d02',
  'f425d9fcdb5413d93b0a7a63d3a2ebbd',
  '83eaae4215f2a9a579f2aa382c88d91a'
 ) then
  raise exception 'ระบบนำเข้าเปลี่ยนรุ่น กรุณาตรวจสอบก่อนปล่อยการแก้ไข';
 end if;
end $pn_row_preflight$;
create or replace function public.pn2_highway_commit_import(requested_batch_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '30s'
as $fn$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_batch_id text := btrim(coalesce(requested_batch_id, ''));
  v_kind text;
  v_status text;
  v_before_batch jsonb;
  v_after_batch jsonb;
  v_committed integer := 0;
  v_skipped integer := 0;
  v_err_count integer := 0;
begin
  if v_batch_id = '' then
    raise exception 'กรุณาระบุรหัสชุดนำเข้า (batch_id)';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway_p2', 0));

  select
    b.kind,
    b.status,
    jsonb_build_object(
      'id', b.id,
      'kind', b.kind,
      'file_name', b.file_name,
      'file_sha256', b.file_sha256,
      'source_dataset_version', b.source_dataset_version,
      'status', b.status,
      'row_count', b.row_count,
      'error_count', b.error_count,
      'warning_count', b.warning_count,
      'committed_count', b.committed_count,
      'skipped_count', b.skipped_count,
      'created_at', b.created_at,
      'committed_at', b.committed_at,
      'discarded_at', b.discarded_at
    ),
    b.committed_count,
    b.skipped_count
  into v_kind, v_status, v_before_batch, v_committed, v_skipped
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  if v_before_batch is null then
    raise exception 'ไม่พบชุดนำเข้า: %', v_batch_id;
  end if;

  if v_status = 'discarded' then
    raise exception 'ชุดนำเข้าถูกยกเลิกแล้ว ไม่สามารถยืนยันได้: %', v_batch_id;
  end if;

  if v_status = 'committed' then
    return jsonb_build_object(
      'batch', v_before_batch,
      'committed', v_committed,
      'skipped', v_skipped,
      'already_committed', true
    );
  end if;

  if v_kind = 'pavement_xml' then
    -- Flag non-exact overlap against existing active pavement segments
    with overlap_hits as (
      select
        r.id as import_row_id,
        min(seg.id) as conflict_seg_id
      from public.doh_highway_import_rows r
      join public.doh_highway_pavement_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.survey_year = (r.normalized->>'survey_year')::integer
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.lane = coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all')
       and seg.km_start_m < (r.normalized->>'km_end_m')::integer
       and (r.normalized->>'km_start_m')::integer < seg.km_end_m
       and not (
         seg.km_start_m = (r.normalized->>'km_start_m')::integer
         and seg.km_end_m = (r.normalized->>'km_end_m')::integer
       )
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      group by r.id
    )
    update public.doh_highway_import_rows r
    set errors = r.errors || jsonb_build_array('ช่วง กม. ทับซ้อนกับช่วงผิวทางที่ใช้งานอยู่ (' || oh.conflict_seg_id || ')')
    from overlap_hits oh
    where r.id = oh.import_row_id;

    -- Check the preview identity/revision before any change to current pavement records.
    if exists (
      select 1
      from public.doh_highway_import_rows r
      left join public.doh_highway_pavement_segments p
        on p.workspace_id = v_uid and p.is_active
       and p.section_id = r.normalized->>'section_id'
       and p.survey_year = (r.normalized->>'survey_year')::integer
       and p.side = coalesce(r.normalized->>'side','both')
       and p.lane = coalesce(nullif(btrim(r.normalized->>'lane'),''),'all')
       and p.km_start_m = (r.normalized->>'km_start_m')::integer
       and p.km_end_m = (r.normalized->>'km_end_m')::integer
      where r.workspace_id = v_uid and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and jsonb_typeof(r.normalized->'pavement_details_v2') = 'object'
        and (
          p.id is distinct from nullif(r.normalized->>'pavement_expected_id','')
          or p.updated_at is distinct from nullif(r.normalized->>'pavement_expected_updated_at','')::timestamptz
        )
    ) then
      raise exception 'ข้อมูลผิวทางเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจข้อมูลก่อนนำเข้าอีกครั้ง';
    end if;

    -- Exact KM match -> update existing active segment (bump geometry_revision if geometry changed)
    with exact_matches as (
      select distinct on (seg.id)
        r.id as import_row_id,
        r.row_no,
        seg.id as seg_id,
        seg.section_id,
        r.normalized->>'surface_type' as new_surface_type,
        (r.normalized->>'width_m')::numeric(8,2) as new_width_m,
        case when jsonb_typeof(r.normalized->'pavement_details_v2') = 'object' then (
          select coalesce(jsonb_object_agg(d.key,d.value),'{}'::jsonb)
          from jsonb_each(r.normalized->'pavement_details_v2') d
          where case
            when d.key in ('lanes_left','lanes_right') then jsonb_typeof(d.value) = 'number' and (d.value #>> '{}') ~ '^[0-4]$'
            when d.key = 'median_width_m' then jsonb_typeof(d.value) = 'number' and (d.value #>> '{}') ~ '^[0-9]{1,4}(\.[0-9]{1,3})?$'
            when d.key = 'lane_details' then case when jsonb_typeof(d.value) = 'array' then
              jsonb_array_length(d.value) <= 8 and not exists (
                select 1 from jsonb_array_elements(d.value) as detail_entry(value)
                where jsonb_typeof(detail_entry.value) <> 'object' or coalesce(detail_entry.value->>'lane','') !~ '^[LR][1-4]$'
                  or coalesce(length(detail_entry.value->>'surface_type'),0) > 60 or coalesce(length(detail_entry.value->>'shoulder_type'),0) > 60
              ) else false end
            when d.key in ('median_type','eq','mission','road_type','road_form','province_name','amphoe_name','tambon_name','note') then
              jsonb_typeof(d.value) = 'string' and length(d.value #>> '{}') between 1 and (case when d.key='note' then 300 else 80 end)
            else false
          end
        ) else null end as new_details,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as new_geom,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'survey_year', seg.survey_year,
          'side', seg.side,
          'lane', seg.lane,
          'surface_type', seg.surface_type,
          'width_m', seg.width_m,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as before_doc
      from public.doh_highway_import_rows r
      join public.doh_highway_pavement_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.survey_year = (r.normalized->>'survey_year')::integer
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.lane = coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all')
       and seg.km_start_m = (r.normalized->>'km_start_m')::integer
       and seg.km_end_m = (r.normalized->>'km_end_m')::integer
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by seg.id, r.row_no
    ),
    updated_segs as (
      update public.doh_highway_pavement_segments seg
      set
        surface_type = case when em.new_details is not null then seg.surface_type else em.new_surface_type end,
        width_m = case when em.new_details is not null then seg.width_m else em.new_width_m end,
        details = case when em.new_details is not null then coalesce(seg.details,'{}'::jsonb) || em.new_details else seg.details end,
        geometry = case when em.new_details is not null then seg.geometry else em.new_geom end,
        geometry_revision = case
          when em.new_details is null and em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1
          else seg.geometry_revision
        end,
        source_batch_id = v_batch_id,
        updated_at = now()
      from exact_matches em
      where seg.id = em.seg_id
      returning
        em.import_row_id,
        seg.id as seg_id,
        seg.section_id,
        em.before_doc,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'survey_year', seg.survey_year,
          'side', seg.side,
          'lane', seg.lane,
          'surface_type', seg.surface_type,
          'width_m', seg.width_m,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as after_doc
    ),
    mark_updated as (
      update public.doh_highway_import_rows r
      set target_id = us.seg_id
      from updated_segs us
      where r.id = us.import_row_id
      returning us.seg_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid, 'section', us.section_id, 'import_pavement_update', us.before_doc, us.after_doc
    from updated_segs us;

    -- Remaining error-free rows with target_id is null -> insert new pavement segments
    with new_candidates as (
      select distinct on (
        r.normalized->>'section_id',
        (r.normalized->>'survey_year')::integer,
        coalesce(r.normalized->>'side', 'both'),
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer
      )
        r.id as import_row_id,
        'HWY-PV-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,
        r.normalized->>'section_id' as section_id,
        (r.normalized->>'survey_year')::integer as survey_year,
        coalesce(r.normalized->>'side', 'both') as side,
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all') as lane,
        r.normalized->>'surface_type' as surface_type,
        (r.normalized->>'width_m')::numeric(8,2) as width_m,
        (r.normalized->>'km_start_m')::integer as km_start_m,
        (r.normalized->>'km_end_m')::integer as km_end_m,
        case when jsonb_typeof(r.normalized->'pavement_details_v2') = 'object' then (
          select coalesce(jsonb_object_agg(d.key,d.value),'{}'::jsonb)
          from jsonb_each(r.normalized->'pavement_details_v2') d
          where case
            when d.key in ('lanes_left','lanes_right') then jsonb_typeof(d.value) = 'number' and (d.value #>> '{}') ~ '^[0-4]$'
            when d.key = 'median_width_m' then jsonb_typeof(d.value) = 'number' and (d.value #>> '{}') ~ '^[0-9]{1,4}(\.[0-9]{1,3})?$'
            when d.key = 'lane_details' then case when jsonb_typeof(d.value) = 'array' then
              jsonb_array_length(d.value) <= 8 and not exists (
                select 1 from jsonb_array_elements(d.value) as detail_entry(value)
                where jsonb_typeof(detail_entry.value) <> 'object' or coalesce(detail_entry.value->>'lane','') !~ '^[LR][1-4]$'
                  or coalesce(length(detail_entry.value->>'surface_type'),0) > 60 or coalesce(length(detail_entry.value->>'shoulder_type'),0) > 60
              ) else false end
            when d.key in ('median_type','eq','mission','road_type','road_form','province_name','amphoe_name','tambon_name','note') then
              jsonb_typeof(d.value) = 'string' and length(d.value #>> '{}') between 1 and (case when d.key='note' then 300 else 80 end)
            else false
          end
        ) else null end as new_details,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as geometry
      from public.doh_highway_import_rows r
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and r.target_id is null
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by
        r.normalized->>'section_id',
        (r.normalized->>'survey_year')::integer,
        coalesce(r.normalized->>'side', 'both'),
        coalesce(nullif(btrim(coalesce(r.normalized->>'lane', '')), ''), 'all'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer,
        r.row_no
    ),
    inserted_segs as (
      insert into public.doh_highway_pavement_segments (
        id, workspace_id, section_id, survey_year, side, lane, surface_type, width_m,
        km_start_m, km_end_m, geometry, source_batch_id, is_active, geometry_revision, details
      )
      select
        nc.new_id, v_uid, nc.section_id, nc.survey_year, nc.side, nc.lane, nc.surface_type, nc.width_m,
        nc.km_start_m, nc.km_end_m, nc.geometry, v_batch_id, true, 1, coalesce(nc.new_details,'{}'::jsonb)
      from new_candidates nc
      returning
        id, section_id, survey_year, side, lane, surface_type, width_m,
        km_start_m, km_end_m, geometry_revision, source_batch_id, is_active
    ),
    mark_inserted as (
      update public.doh_highway_import_rows r
      set target_id = nc.new_id
      from new_candidates nc
      where r.id = nc.import_row_id
      returning nc.new_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid,
      'section',
      ins.section_id,
      'import_pavement_create',
      null,
      jsonb_build_object(
        'id', ins.id,
        'section_id', ins.section_id,
        'survey_year', ins.survey_year,
        'side', ins.side,
        'lane', ins.lane,
        'surface_type', ins.surface_type,
        'width_m', ins.width_m,
        'km_start_m', ins.km_start_m,
        'km_end_m', ins.km_end_m,
        'geometry_revision', ins.geometry_revision,
        'source_batch_id', ins.source_batch_id,
        'is_active', ins.is_active
      )
    from inserted_segs ins;

  else
    -- kind = 'row_csv'
    with overlap_hits as (
      select
        r.id as import_row_id,
        min(seg.id) as conflict_seg_id
      from public.doh_highway_import_rows r
      join public.doh_highway_row_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.km_start_m < (r.normalized->>'km_end_m')::integer
       and (r.normalized->>'km_start_m')::integer < seg.km_end_m
       and not (
         seg.km_start_m = (r.normalized->>'km_start_m')::integer
         and seg.km_end_m = (r.normalized->>'km_end_m')::integer
       )
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      group by r.id
    )
    update public.doh_highway_import_rows r
    set errors = r.errors || jsonb_build_array('ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (' || oh.conflict_seg_id || ')')
    from overlap_hits oh
    where r.id = oh.import_row_id;

    with exact_matches as (
      select distinct on (seg.id)
        r.id as import_row_id,
        r.row_no,
        seg.id as seg_id,
        seg.section_id,
        (r.normalized->>'row_width_left_m')::numeric(8,2) as new_left_m,
        (r.normalized->>'row_width_right_m')::numeric(8,2) as new_right_m,
        nullif(btrim(coalesce(r.normalized->>'legal_reference', '')), '') as new_legal_ref,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as new_geom,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'side', seg.side,
          'row_width_left_m', seg.row_width_left_m,
          'row_width_right_m', seg.row_width_right_m,
          'legal_reference', seg.legal_reference,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as before_doc
      from public.doh_highway_import_rows r
      join public.doh_highway_row_segments seg
        on seg.workspace_id = v_uid
       and seg.is_active
       and seg.section_id = r.normalized->>'section_id'
       and seg.side = coalesce(r.normalized->>'side', 'both')
       and seg.km_start_m = (r.normalized->>'km_start_m')::integer
       and seg.km_end_m = (r.normalized->>'km_end_m')::integer
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
      order by seg.id, r.row_no
    ),
    updated_segs as (
      update public.doh_highway_row_segments seg
      set
        row_width_left_m = coalesce(em.new_left_m, seg.row_width_left_m),
        row_width_right_m = coalesce(em.new_right_m, seg.row_width_right_m),
        legal_reference = coalesce(em.new_legal_ref, seg.legal_reference),
        geometry = coalesce(em.new_geom, seg.geometry),
        geometry_revision = case
          when em.new_geom is not null and em.new_geom is distinct from seg.geometry then seg.geometry_revision + 1
          else seg.geometry_revision
        end,
        source_batch_id = v_batch_id,
        updated_at = now()
      from exact_matches em
      where seg.id = em.seg_id
        and (
          (em.new_left_m is not null and em.new_left_m is distinct from seg.row_width_left_m)
          or (em.new_right_m is not null and em.new_right_m is distinct from seg.row_width_right_m)
          or (em.new_legal_ref is not null and em.new_legal_ref is distinct from seg.legal_reference)
          or (em.new_geom is not null and em.new_geom is distinct from seg.geometry)
        )
      returning
        em.import_row_id,
        seg.id as seg_id,
        seg.section_id,
        em.before_doc,
        jsonb_build_object(
          'id', seg.id,
          'section_id', seg.section_id,
          'km_start_m', seg.km_start_m,
          'km_end_m', seg.km_end_m,
          'side', seg.side,
          'row_width_left_m', seg.row_width_left_m,
          'row_width_right_m', seg.row_width_right_m,
          'legal_reference', seg.legal_reference,
          'geometry_revision', seg.geometry_revision,
          'source_batch_id', seg.source_batch_id,
          'is_active', seg.is_active
        ) as after_doc
    ),
    mark_updated as (
      update public.doh_highway_import_rows r
      set target_id = us.seg_id
      from updated_segs us
      where r.id = us.import_row_id
      returning us.seg_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid, 'section', us.section_id, 'import_row_update', us.before_doc, us.after_doc
    from updated_segs us;

    with new_candidates as (
      select distinct on (
        r.normalized->>'section_id',
        coalesce(r.normalized->>'side', 'both'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer
      )
        r.id as import_row_id,
        'HWY-ROW-' || upper(substr(md5(v_batch_id || '|' || r.row_no::text || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12)) as new_id,
        r.normalized->>'section_id' as section_id,
        (r.normalized->>'km_start_m')::integer as km_start_m,
        (r.normalized->>'km_end_m')::integer as km_end_m,
        coalesce(r.normalized->>'side', 'both') as side,
        (r.normalized->>'row_width_left_m')::numeric(8,2) as row_width_left_m,
        (r.normalized->>'row_width_right_m')::numeric(8,2) as row_width_right_m,
        nullif(btrim(coalesce(r.normalized->>'legal_reference', '')), '') as legal_reference,
        case when r.normalized ? 'geometry' and jsonb_typeof(r.normalized->'geometry') = 'object'
             then r.normalized->'geometry' else null end as geometry
      from public.doh_highway_import_rows r
      where r.workspace_id = v_uid
        and r.batch_id = v_batch_id
        and r.target_id is null
        and jsonb_array_length(r.errors) = 0
        and r.normalized is not null
        and not exists (
          select 1
          from public.doh_highway_row_segments seg
          where seg.workspace_id = v_uid and seg.is_active
            and seg.section_id = r.normalized->>'section_id'
            and seg.side = coalesce(r.normalized->>'side', 'both')
            and seg.km_start_m = (r.normalized->>'km_start_m')::integer
            and seg.km_end_m = (r.normalized->>'km_end_m')::integer
        )
      order by
        r.normalized->>'section_id',
        coalesce(r.normalized->>'side', 'both'),
        (r.normalized->>'km_start_m')::integer,
        (r.normalized->>'km_end_m')::integer,
        r.row_no
    ),
    inserted_segs as (
      insert into public.doh_highway_row_segments (
        id, workspace_id, section_id, km_start_m, km_end_m, side,
        row_width_left_m, row_width_right_m, legal_reference, geometry,
        source_batch_id, is_active, geometry_revision
      )
      select
        nc.new_id, v_uid, nc.section_id, nc.km_start_m, nc.km_end_m, nc.side,
        nc.row_width_left_m, nc.row_width_right_m, nc.legal_reference, nc.geometry,
        v_batch_id, true, 1
      from new_candidates nc
      returning
        id, section_id, km_start_m, km_end_m, side, row_width_left_m, row_width_right_m,
        legal_reference, geometry_revision, source_batch_id, is_active
    ),
    mark_inserted as (
      update public.doh_highway_import_rows r
      set target_id = nc.new_id
      from new_candidates nc
      where r.id = nc.import_row_id
      returning nc.new_id
    )
    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    )
    select
      v_uid,
      'section',
      ins.section_id,
      'import_row_create',
      null,
      jsonb_build_object(
        'id', ins.id,
        'section_id', ins.section_id,
        'km_start_m', ins.km_start_m,
        'km_end_m', ins.km_end_m,
        'side', ins.side,
        'row_width_left_m', ins.row_width_left_m,
        'row_width_right_m', ins.row_width_right_m,
        'legal_reference', ins.legal_reference,
        'geometry_revision', ins.geometry_revision,
        'source_batch_id', ins.source_batch_id,
        'is_active', ins.is_active
      )
    from inserted_segs ins;
  end if;

  select
    count(*) filter (where r.target_id is not null)::integer,
    count(*) filter (where r.target_id is null)::integer,
    count(*) filter (where jsonb_array_length(r.errors) > 0)::integer
  into v_committed, v_skipped, v_err_count
  from public.doh_highway_import_rows r
  where r.workspace_id = v_uid and r.batch_id = v_batch_id;

  update public.doh_highway_import_batches b
  set
    status = 'committed',
    committed_at = now(),
    committed_count = coalesce(v_committed, 0),
    skipped_count = coalesce(v_skipped, 0),
    error_count = coalesce(v_err_count, 0)
  where b.workspace_id = v_uid and b.id = v_batch_id;

  select jsonb_build_object(
    'id', b.id,
    'kind', b.kind,
    'file_name', b.file_name,
    'file_sha256', b.file_sha256,
    'source_dataset_version', b.source_dataset_version,
    'status', b.status,
    'row_count', b.row_count,
    'error_count', b.error_count,
    'warning_count', b.warning_count,
    'committed_count', b.committed_count,
    'skipped_count', b.skipped_count,
    'created_at', b.created_at,
    'committed_at', b.committed_at,
    'discarded_at', b.discarded_at
  ) into v_after_batch
  from public.doh_highway_import_batches b
  where b.workspace_id = v_uid and b.id = v_batch_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_batch_id, 'import_batch_commit', v_before_batch, v_after_batch
  );

  return jsonb_build_object(
    'batch', v_after_batch,
    'committed', coalesce(v_committed, 0),
    'skipped', coalesce(v_skipped, 0),
    'already_committed', false
  );
end;
$fn$;
notify pgrst, 'reload schema';
commit;

-- Source: 20261214124900_weekly_archive_skip_paid_repeat_review.sql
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

-- Source: 20261214141000_retire_control_section_metadata.sql
-- Scope only obsolete control-section metadata. Keep all row IDs and geometry.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '25s';
do $migration$
declare present_count integer;
begin
 select count(*) into present_count
 from pg_attribute
 where attrelid='public.doh_highway_control_sections'::regclass and not attisdropped
 and attname in ('bureau_code', 'district_code', 'subdistrict_code', 'province_name', 'amphoe_name', 'tambon_name');
 if present_count=0 then return; end if;
 if present_count<>6 then raise exception 'Unexpected partial control-section schema'; end if;
 if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='public.pn2_highway_toggle_active(text,text,boolean)'::regprocedure) is distinct from '36a66faedbf7130c3dcb9419682ba6b6' then
  raise exception 'Unexpected version of pn2_highway_toggle_active; no fields retired';
 end if;
 execute $definition$
CREATE OR REPLACE FUNCTION public.pn2_highway_toggle_active(entity_kind text, target_id text, next_active boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_kind text := lower(btrim(coalesce(entity_kind, '')));
  v_target_id text := btrim(coalesce(target_id, ''));
  v_before jsonb;
  v_after jsonb;
  v_action text;
  v_section_id text;
begin
  if v_kind not in ('route', 'section', 'pavement', 'row') then
    raise exception 'ประเภทข้อมูลไม่ถูกต้อง (ต้องเป็น route, section, pavement หรือ row)';
  end if;
  if v_target_id = '' then
    raise exception 'กรุณาระบุรหัสข้อมูล (target_id)';
  end if;
  if next_active is null then
    raise exception 'กรุณาระบุสถานะการใช้งาน (next_active)';
  end if;

  v_action := case when next_active then 'reactivate' else 'deactivate' end;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_kind = 'route' then
    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_before
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบสายทาง: %', v_target_id;
    end if;

    update public.doh_highway_routes r
    set is_active = next_active, updated_at = now()
    where r.workspace_id = v_uid and r.id = v_target_id;

    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'network_owner_code', r.network_owner_code,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'highway_class', r.highway_class,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'valid_from', r.valid_from,
      'valid_to', r.valid_to,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_after
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'route', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'route',
      'route', v_after,
      'action', v_action
    );
  elsif v_kind = 'section' then
    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_before
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบตอนควบคุม: %', v_target_id;
    end if;

    update public.doh_highway_control_sections s
    set is_active = next_active, updated_at = now()
    where s.workspace_id = v_uid and s.id = v_target_id;

    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_after
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'section',
      'section', v_after,
      'action', v_action
    );
  elsif v_kind = 'pavement' then
    select
      p.section_id,
      jsonb_build_object(
        'id', p.id,
        'section_id', p.section_id,
        'survey_year', p.survey_year,
        'side', p.side,
        'lane', p.lane,
        'surface_type', p.surface_type,
        'width_m', p.width_m,
        'km_start_m', p.km_start_m,
        'km_end_m', p.km_end_m,
        'is_active', p.is_active,
        'updated_at', p.updated_at
      )
    into v_section_id, v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบช่วงผิวทาง: %', v_target_id;
    end if;

    update public.doh_highway_pavement_segments p
    set is_active = next_active, updated_at = now()
    where p.workspace_id = v_uid and p.id = v_target_id;

    select jsonb_build_object(
      'id', p.id,
      'section_id', p.section_id,
      'survey_year', p.survey_year,
      'side', p.side,
      'lane', p.lane,
      'surface_type', p.surface_type,
      'width_m', p.width_m,
      'km_start_m', p.km_start_m,
      'km_end_m', p.km_end_m,
      'is_active', p.is_active,
      'updated_at', p.updated_at
    ) into v_after
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_section_id, 'pavement_' || v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'pavement',
      'segment', v_after,
      'action', v_action
    );
  else
    select
      rw.section_id,
      jsonb_build_object(
        'id', rw.id,
        'section_id', rw.section_id,
        'km_start_m', rw.km_start_m,
        'km_end_m', rw.km_end_m,
        'side', rw.side,
        'row_width_left_m', rw.row_width_left_m,
        'row_width_right_m', rw.row_width_right_m,
        'legal_reference', rw.legal_reference,
        'is_active', rw.is_active,
        'updated_at', rw.updated_at
      )
    into v_section_id, v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบช่วงเขตทาง: %', v_target_id;
    end if;

    update public.doh_highway_row_segments rw
    set is_active = next_active, updated_at = now()
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    select jsonb_build_object(
      'id', rw.id,
      'section_id', rw.section_id,
      'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m,
      'side', rw.side,
      'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m,
      'legal_reference', rw.legal_reference,
      'is_active', rw.is_active,
      'updated_at', rw.updated_at
    ) into v_after
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_section_id, 'row_' || v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'row',
      'segment', v_after,
      'action', v_action
    );
  end if;
end;
$function$
$definition$;
 if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='public.pn2_highway_upsert_control_section(jsonb)'::regprocedure) is distinct from '206abab25d83f639b658ddc4cce30438' then
  raise exception 'Unexpected version of pn2_highway_upsert_control_section; no fields retired';
 end if;
 execute $definition$
CREATE OR REPLACE FUNCTION public.pn2_highway_upsert_control_section(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text;
  v_route_id text;
  v_section_code text;
  v_section_name text;
  v_origin_name text;
  v_destination_name text;
  v_km_start_raw text;
  v_km_end_raw text;
  v_km_start_m integer;
  v_km_end_m integer;
  v_has_geom_key boolean;
  v_geom jsonb;
  v_geom_type text;
  v_line jsonb;
  v_pt jsonb;
  v_lon numeric;
  v_lat numeric;
  v_km_direction_status text;
  v_is_active boolean;
  v_valid_from date;
  v_valid_to date;
  v_source_system text;
  v_source_dataset_version text;
  v_source_record_id text;
  v_source_updated_at timestamptz;
  v_import_batch_id text;
  v_existing_id text := null;
  v_existing_geom jsonb := null;
  v_existing_geom_rev integer := 1;
  v_next_geom_rev integer := 1;
  v_before jsonb := null;
  v_after jsonb := null;
  v_action text := 'create';
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'รูปแบบข้อมูลตอนควบคุมไม่ถูกต้อง';
  end if;

  v_id := nullif(btrim(coalesce(payload->>'id', '')), '');
  v_route_id := btrim(coalesce(payload->>'route_id', payload->>'routeId', ''));
  v_section_code := btrim(coalesce(payload->>'section_code', payload->>'sectionCode', ''));
  v_section_name := btrim(coalesce(payload->>'section_name', payload->>'sectionName', ''));
  v_origin_name := nullif(btrim(coalesce(payload->>'origin_name', payload->>'originName', '')), '');
  v_destination_name := nullif(btrim(coalesce(payload->>'destination_name', payload->>'destinationName', '')), '');
  v_km_start_raw := coalesce(payload->>'km_start_m', payload->>'kmStartM');
  v_km_end_raw := coalesce(payload->>'km_end_m', payload->>'kmEndM');
  v_km_direction_status := coalesce(nullif(btrim(coalesce(payload->>'km_direction_status', payload->>'kmDirectionStatus', '')), ''), 'unconfirmed');
  v_is_active := coalesce((payload->>'is_active')::boolean, (payload->>'isActive')::boolean, true);
  v_valid_from := nullif(btrim(coalesce(payload->>'valid_from', payload->>'validFrom', '')), '')::date;
  v_valid_to := nullif(btrim(coalesce(payload->>'valid_to', payload->>'validTo', '')), '')::date;
  v_source_system := coalesce(nullif(btrim(coalesce(payload->>'source_system', payload->>'sourceSystem', '')), ''), 'manual');
  v_source_dataset_version := nullif(btrim(coalesce(payload->>'source_dataset_version', payload->>'sourceDatasetVersion', '')), '');
  v_source_record_id := nullif(btrim(coalesce(payload->>'source_record_id', payload->>'sourceRecordId', '')), '');
  v_source_updated_at := nullif(btrim(coalesce(payload->>'source_updated_at', payload->>'sourceUpdatedAt', '')), '')::timestamptz;
  v_import_batch_id := nullif(btrim(coalesce(payload->>'import_batch_id', payload->>'importBatchId', '')), '');

  if v_route_id = '' then
    raise exception 'กรุณาระบุสายทางอ้างอิง (route_id)';
  end if;
  if not exists (
    select 1 from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_route_id
  ) then
    raise exception 'ไม่พบสายทางอ้างอิง: %', v_route_id;
  end if;
  if v_section_code = '' then
    raise exception 'กรุณาระบุรหัสตอนควบคุม (section_code)';
  end if;
  if v_section_name = '' then
    raise exception 'กรุณาระบุชื่อตอนควบคุม (section_name)';
  end if;

  if v_km_start_raw is null or btrim(v_km_start_raw) !~ '^-?[0-9]+$' then
    raise exception 'กม.เริ่มต้น (km_start_m) ต้องเป็นจำนวนเต็มหน่วยเมตร';
  end if;
  if v_km_end_raw is null or btrim(v_km_end_raw) !~ '^-?[0-9]+$' then
    raise exception 'กม.สิ้นสุด (km_end_m) ต้องเป็นจำนวนเต็มหน่วยเมตร';
  end if;
  v_km_start_m := btrim(v_km_start_raw)::integer;
  v_km_end_m := btrim(v_km_end_raw)::integer;

  if v_km_start_m < 0 then
    raise exception 'กม.เริ่มต้นต้องไม่น้อยกว่า 0 เมตร';
  end if;
  if v_km_end_m <= v_km_start_m then
    raise exception 'กม.สิ้นสุดต้องมากกว่า กม.เริ่มต้น';
  end if;
  if v_km_direction_status not in ('ascending', 'reversed', 'unconfirmed') then
    raise exception 'สถานะทิศ กม. ไม่ถูกต้อง';
  end if;
  if v_valid_from is not null and v_valid_to is not null and v_valid_to < v_valid_from then
    raise exception 'วันที่สิ้นสุดผลบังคับต้องไม่น้อยกว่าวันที่เริ่มต้น';
  end if;

  v_has_geom_key := (payload ? 'reference_geom') or (payload ? 'referenceGeom');
  if v_has_geom_key then
    v_geom := coalesce(payload->'reference_geom', payload->'referenceGeom');
    if v_geom is not null and jsonb_typeof(v_geom) = 'null' then
      v_geom := null;
    end if;
    if v_geom is not null then
      if jsonb_typeof(v_geom) <> 'object' then
        raise exception 'reference_geom ต้องเป็น GeoJSON object';
      end if;
      if v_geom->>'type' = 'Feature' and jsonb_typeof(v_geom->'geometry') = 'object' then
        v_geom := v_geom->'geometry';
      end if;
      v_geom_type := v_geom->>'type';
      if v_geom_type not in ('LineString', 'MultiLineString') then
        raise exception 'reference_geom รองรับเฉพาะ LineString หรือ MultiLineString';
      end if;
      if jsonb_typeof(v_geom->'coordinates') <> 'array' then
        raise exception 'reference_geom ขาด coordinates';
      end if;
      if v_geom_type = 'LineString' then
        if jsonb_array_length(v_geom->'coordinates') < 2 then
          raise exception 'LineString ต้องมีอย่างน้อย 2 จุดพิกัด';
        end if;
        for v_pt in select value from jsonb_array_elements(v_geom->'coordinates') loop
          if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
             or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
            raise exception 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง';
          end if;
          v_lon := (v_pt->>0)::numeric;
          v_lat := (v_pt->>1)::numeric;
          if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
            raise exception 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)';
          end if;
        end loop;
      else
        if jsonb_array_length(v_geom->'coordinates') < 1 then
          raise exception 'MultiLineString ต้องมีอย่างน้อย 1 เส้น';
        end if;
        for v_line in select value from jsonb_array_elements(v_geom->'coordinates') loop
          if jsonb_typeof(v_line) <> 'array' or jsonb_array_length(v_line) < 2 then
            raise exception 'แต่ละเส้นใน MultiLineString ต้องมีอย่างน้อย 2 จุดพิกัด';
          end if;
          for v_pt in select value from jsonb_array_elements(v_line) loop
            if jsonb_typeof(v_pt) <> 'array' or jsonb_array_length(v_pt) < 2
               or jsonb_typeof(v_pt->0) <> 'number' or jsonb_typeof(v_pt->1) <> 'number' then
              raise exception 'รูปแบบจุดพิกัด GeoJSON ไม่ถูกต้อง';
            end if;
            v_lon := (v_pt->>0)::numeric;
            v_lat := (v_pt->>1)::numeric;
            if v_lon < 96 or v_lon > 107 or v_lat < 4 or v_lat > 22 then
              raise exception 'พิกัดไม่อยู่ในขอบเขตประเทศไทย [lon, lat] (lon 96..107, lat 4..22)';
            end if;
          end loop;
        end loop;
      end if;
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_id is not null then
    select s.id, s.reference_geom, s.geometry_revision
      into v_existing_id, v_existing_geom, v_existing_geom_rev
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_id;
  end if;

  if v_existing_id is not null then
    v_action := 'update';
    if not v_has_geom_key then
      v_geom := v_existing_geom;
    end if;
    if v_geom is distinct from v_existing_geom then
      v_next_geom_rev := coalesce(v_existing_geom_rev, 1) + 1;
    else
      v_next_geom_rev := coalesce(v_existing_geom_rev, 1);
    end if;

    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_before
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_existing_id;

    update public.doh_highway_control_sections s
    set
      route_id = v_route_id,
      section_code = v_section_code,
      section_name = v_section_name,
      origin_name = v_origin_name,
      destination_name = v_destination_name,
      km_start_m = v_km_start_m,
      km_end_m = v_km_end_m,
      reference_geom = v_geom,
      km_direction_status = v_km_direction_status,
      geometry_revision = v_next_geom_rev,
      is_active = v_is_active,
      valid_from = v_valid_from,
      valid_to = v_valid_to,
      source_system = v_source_system,
      source_dataset_version = v_source_dataset_version,
      source_record_id = v_source_record_id,
      source_updated_at = v_source_updated_at,
      import_batch_id = v_import_batch_id,
      updated_at = now()
    where s.workspace_id = v_uid and s.id = v_existing_id;
  else
    if v_id is null then
      v_id := 'HWY-S-' || upper(substr(md5(v_uid::text || '|' || v_route_id || '|' || v_section_code || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));
    end if;

    insert into public.doh_highway_control_sections (
      id, workspace_id, route_id, section_code, section_name, origin_name, destination_name,
      km_start_m, km_end_m,
      reference_geom, km_direction_status,
      geometry_revision, is_active, valid_from, valid_to, source_system,
      source_dataset_version, source_record_id, source_updated_at, import_batch_id
    ) values (
      v_id, v_uid, v_route_id, v_section_code, v_section_name, v_origin_name, v_destination_name,
      v_km_start_m, v_km_end_m,
      v_geom, v_km_direction_status,
      1, v_is_active, v_valid_from, v_valid_to, v_source_system,
      v_source_dataset_version, v_source_record_id, v_source_updated_at, v_import_batch_id
    );
  end if;

  select jsonb_build_object(
    'id', s.id,
    'workspace_id', s.workspace_id,
    'route_id', s.route_id,
    'section_code', s.section_code,
    'section_name', s.section_name,
    'origin_name', s.origin_name,
    'destination_name', s.destination_name,
    'km_start_m', s.km_start_m,
    'km_end_m', s.km_end_m,
    'reference_geom', s.reference_geom,
    'km_direction_status', s.km_direction_status,
    'geometry_revision', s.geometry_revision,
    'is_active', s.is_active,
    'valid_from', s.valid_from,
    'valid_to', s.valid_to,
    'source_system', s.source_system,
    'source_dataset_version', s.source_dataset_version,
    'source_record_id', s.source_record_id,
    'source_updated_at', s.source_updated_at,
    'import_batch_id', s.import_batch_id,
    'created_at', s.created_at,
    'updated_at', s.updated_at
  ) into v_after
  from public.doh_highway_control_sections s
  where s.workspace_id = v_uid and s.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'section', v_id, v_action, v_before, v_after
  );

  return jsonb_build_object(
    'section', v_after,
    'action', v_action
  );
end;
$function$
$definition$;
 alter table public.doh_highway_control_sections
  drop column bureau_code restrict,
  drop column district_code restrict,
  drop column subdistrict_code restrict,
  drop column province_name restrict,
  drop column amphoe_name restrict,
  drop column tambon_name restrict;
end $migration$;
notify pgrst,'reload schema';
commit;

-- Source: 20261214150000_add_weekly_scoped_reader_v2.sql
begin;
-- Additive, display-only weekly projection; never replaces the established readers or writers.
CREATE OR REPLACE FUNCTION public.pn2_load_weekly_scope_v2(requested_funding text, requested_year integer, requested_report text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
 SET statement_timeout TO '15s'
AS $function$
DECLARE d jsonb;screen_report jsonb;projected jsonb; BEGIN
 IF nullif(btrim(requested_funding),'') IS NULL OR requested_year IS NULL OR nullif(btrim(requested_report),'') IS NULL THEN RETURN jsonb_build_object('version','weekly-scope-v2','status','use-existing-loader'); END IF;
 d:=public.pn2_load_scope(requested_funding,requested_year,requested_report);
 IF d IS NULL THEN RETURN jsonb_build_object('version','weekly-scope-v2','status','use-existing-loader');END IF;

 -- The canonical loader remains responsible for its usual access and normalization.
 IF d#>>'{loadedScope,funding}'=requested_funding
 AND d#>>'{loadedScope,year}'=requested_year::text
 AND d#>>'{loadedScope,reportId}'=requested_report
 AND jsonb_typeof(d->'revision')='number' THEN
  SELECT x INTO screen_report FROM jsonb_array_elements(d->'reports') WITH ORDINALITY a(x,ord) WHERE x->>'id'=requested_report
  ORDER BY nullif(x->>'end','') DESC,ord LIMIT 1;
  -- Avoid approximating legacy types, snapshot precedence or closed history.
  IF screen_report->'locked'='false'::jsonb AND coalesce(screen_report->'snapshots','{}')='{}'::jsonb
   AND NOT EXISTS(SELECT FROM jsonb_array_elements(d->'reports') x WHERE x->>'id'<>requested_report
    AND coalesce(x->>'funding','DOH')=requested_funding AND x->>'year'=requested_year::text
    AND x->>'end'>=screen_report->>'end')
   AND screen_report->>'start' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND screen_report->>'end' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   AND jsonb_typeof(screen_report->'entries')='object'
   AND NOT EXISTS(SELECT FROM jsonb_each(screen_report->'entries') e WHERE
    jsonb_typeof(e.value->'actual') IS DISTINCT FROM 'number' OR jsonb_typeof(e.value->'plan') IS DISTINCT FROM 'number'
    OR jsonb_typeof(e.value->'weekly') IS DISTINCT FROM 'number' OR jsonb_typeof(e.value->'confirmed') IS DISTINCT FROM 'boolean'
    OR (e.value ? 'paymentDate' AND jsonb_typeof(e.value->'paymentDate') NOT IN ('string','null'))) THEN
WITH target AS (
 SELECT screen_report->>'id' id,requested_year fiscal_year,requested_funding funding_source,
 screen_report->>'start' start_date,screen_report->>'end' end_date,screen_report->>'reference' reference_date,screen_report->>'title' title,
 false locked,(d->>'revision')::bigint revision,d document,screen_report report
), entries AS MATERIALIZED (
 SELECT e.key contract_id,e.value entry,p.item project,
 (e.value->>'plan')::numeric plan_percent,(e.value->>'weekly')::numeric weekly_percent,
 (e.value->>'actual')::numeric actual_percent,(e.value->>'confirmed')::boolean confirmed,
 nullif(e.value->>'paymentDate','') payment_date,t.end_date AS report_end,
 CASE WHEN (e.value->>'actual')::numeric<>100 THEN 'ongoing'
      WHEN e.value->>'payment'='เบิกจ่ายแล้ว' THEN 'paid'
      WHEN e.value->>'payment'='รอเบิกจ่าย' THEN 'pay' ELSE 'deliver' END AS status
 FROM target t CROSS JOIN LATERAL jsonb_each(t.report->'entries') e
 CROSS JOIN LATERAL (SELECT v item FROM jsonb_array_elements(t.document->'projects') v WHERE v->>'id'=e.key LIMIT 1) p
 WHERE p.item->'year'=to_jsonb(requested_year) AND coalesce(nullif(p.item->>'funding',''),'DOH')=requested_funding
), date_quality AS MATERIALIZED (
 -- Mirror the canonical paid-carry date requirements before hiding a row.
 SELECT entries.*, weekly_percent BETWEEN 0 AND 100
  AND entry->>'deliveryDate' <= entry->>'acceptanceDate'
  AND entry->>'acceptanceDate' <= payment_date
  AND payment_date <= report_end
  AND NOT EXISTS (
   SELECT 1 FROM unnest(ARRAY[entry->>'deliveryDate',entry->>'acceptanceDate',payment_date,report_end]) AS d(value)
   WHERE CASE
    WHEN value ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' AND left(value,4)<>'0000'
    THEN substring(value,9,2)::integer > extract(day FROM
     make_date(left(value,4)::integer,substring(value,6,2)::integer,1)+interval '1 month - 1 day')
    ELSE true END
  ) AS paid_carry_dates_valid
 FROM entries
), total AS (
 SELECT jsonb_build_object('all',count(*),'confirmed',count(*) FILTER(WHERE confirmed),
 'reviewRequired',count(*) FILTER(WHERE entry->>'payment' IS DISTINCT FROM 'เบิกจ่ายแล้ว'),
 'reviewConfirmed',count(*) FILTER(WHERE confirmed AND entry->>'payment' IS DISTINCT FROM 'เบิกจ่ายแล้ว'),
 'ongoing',count(*) FILTER(WHERE status='ongoing'),'deliver',count(*) FILTER(WHERE status='deliver'),
 'pay',count(*) FILTER(WHERE status='pay'),'paid',count(*) FILTER(WHERE entry->>'payment'='เบิกจ่ายแล้ว'),
 'avgPlan',coalesce(avg(plan_percent),0),'avgWeekly',coalesce(avg(weekly_percent),0),
 'avgActual',coalesce(avg(actual_percent),0),
 'missingPaymentDate',count(*) FILTER(WHERE entry->>'payment'='เบิกจ่ายแล้ว' AND payment_date IS NULL)) AS value FROM date_quality
), shown AS MATERIALIZED (
 SELECT * FROM date_quality WHERE status<>'paid' OR paid_carry_dates_valid IS NOT TRUE
), projected AS (
 SELECT e.contract_id,jsonb_build_object('id',e.contract_id,'project',e.project,
 'entry',e.entry,
 'previous',coalesce(earlier.entry,t.document#>ARRAY['loadedScope','previousEntries',e.contract_id],t.document#>ARRAY['settings','reportBaselines',t.id,e.contract_id]),
 'nameContext',jsonb_build_object('reports',names.reports,'settings',names.settings||
  jsonb_build_object('reportNameHistory',jsonb_build_object(e.contract_id,t.document#>ARRAY['settings','reportNameHistory',e.contract_id])),
 'contractRegistry',case when registry.value is null then '[]'::jsonb else jsonb_build_array(registry.value) end,'supervisors',staff.value)) AS value
 FROM shown e CROSS JOIN target t
 LEFT JOIN LATERAL(
 SELECT j.value->'entries'->e.contract_id AS entry
 FROM jsonb_array_elements(coalesce(t.document->'reports','[]')) WITH ORDINALITY j(value,ord)
 WHERE j.value->>'id'<>t.id AND j.value->>'end'<t.start_date::text
 AND coalesce(j.value->>'funding','DOH')=t.funding_source
 AND (j.value->>'year' IS NULL OR j.value->>'year'=t.fiscal_year::text)
 AND jsonb_typeof(j.value->'entries'->e.contract_id)='object'
 ORDER BY j.value->>'end' DESC,j.ord LIMIT 1
 ) earlier ON true
 LEFT JOIN LATERAL(
 SELECT jsonb_build_object('projectId',e.contract_id,'personnelAssignments',r.value->'personnelAssignments',
  'supervisorIds',r.value->'supervisorIds','supervisorId',r.value->'supervisorId') value
 FROM jsonb_array_elements(coalesce(t.document->'contractRegistry','[]')) WITH ORDINALITY r(value,ord)
 WHERE r.value->>'projectId'=e.contract_id ORDER BY r.ord LIMIT 1
 ) registry ON true
 CROSS JOIN LATERAL (
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.value->>'id','name',s.value->>'name') ORDER BY s.ord),'[]') AS value
 FROM jsonb_array_elements(coalesce(t.document->'supervisors','[]')) WITH ORDINALITY s(value,ord)
 WHERE s.value->>'id'=registry.value->>'supervisorId'
 OR coalesce(registry.value->'supervisorIds','[]') ? (s.value->>'id')
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(case when jsonb_typeof(registry.value->'personnelAssignments')='array' then registry.value->'personnelAssignments' else '[]' end) a(value) WHERE a.value->>'personId'=s.value->>'id')
 ) staff
 CROSS JOIN LATERAL (
 WITH relevant AS (
 SELECT j.value->>'id' id,j.value->>'end' end_on,j.ord,
 t.document#>ARRAY['settings','reportDisplayNames',j.value->>'id',e.contract_id] title,
 t.document#>ARRAY['settings','reportSupervisorNames',j.value->>'id',e.contract_id] supervisor,
 t.document#>ARRAY['settings','reportContractorNames',j.value->>'id',e.contract_id] contractor
 FROM jsonb_array_elements(coalesce(t.document->'reports','[]')) WITH ORDINALITY j(value,ord)
 WHERE j.value->>'id'=t.id OR (nullif(j.value->>'end','') IS NOT NULL AND j.value->>'end'<=t.end_date::text)
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'end',end_on) ORDER BY ord)
 FILTER (WHERE title IS NOT NULL OR supervisor IS NOT NULL OR contractor IS NOT NULL),'[]') reports,
 jsonb_build_object(
 'reportDisplayNames',coalesce(jsonb_object_agg(id,jsonb_build_object(e.contract_id,title)) FILTER(WHERE title IS NOT NULL),'{}'),
 'reportSupervisorNames',coalesce(jsonb_object_agg(id,jsonb_build_object(e.contract_id,supervisor)) FILTER(WHERE supervisor IS NOT NULL),'{}'),
 'reportContractorNames',coalesce(jsonb_object_agg(id,jsonb_build_object(e.contract_id,contractor)) FILTER(WHERE contractor IS NOT NULL),'{}')) settings FROM relevant
 ) names
)
SELECT (SELECT CASE WHEN target.locked THEN jsonb_build_object('version','weekly-scope-v2','status','use-existing-locked-report','revision',target.revision)
 ELSE jsonb_build_object('version','weekly-scope-v2','status','ready','revision',target.revision,
 'report',to_jsonb(target)-'revision'-'document'-'report','totals',total.value,
 'rows',(SELECT coalesce(jsonb_agg(value ORDER BY contract_id),'[]') FROM projected)) END
 FROM target CROSS JOIN total) INTO projected;

    IF projected#>>'{totals,all}' IS DISTINCT FROM (SELECT count(*)::text FROM jsonb_object_keys(screen_report->'entries')) THEN RETURN jsonb_build_object('version','weekly-scope-v2','status','use-existing-loader'); END IF;
    RETURN projected;
  END IF;
 END IF;
 RETURN jsonb_build_object('version','weekly-scope-v2','status','use-existing-loader');
END $function$;
REVOKE ALL ON FUNCTION public.pn2_load_weekly_scope_v2(text,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_weekly_scope_v2(text,integer,text) TO anon, authenticated, service_role;
NOTIFY pgrst,'reload schema';
commit;

-- Source: 20261214160000_highway_row_active_interval_guard.sql
-- Shared database rule for form saves, CSV commits, and reactivation.
-- Does not change privileges, RPC signatures, records, or geometry.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '20s';
set local search_path = pg_catalog, public, extensions;

do $guard$
declare
 ext_namespace text;
 existing_type "char";
 existing_marker text;
begin
 if exists (
  select 1 from public.doh_highway_row_segments
  where is_active is true and (
   workspace_id is null or section_id is null or km_start_m is null or km_end_m is null
   or km_start_m >= km_end_m or side is null or side not in ('left','right','both')
  )
 ) then
  raise exception using errcode='23514', message='พบช่วงเขตทางที่ข้อมูลไม่ครบหรือไม่ถูกต้อง ยังไม่ได้เปลี่ยนฐานข้อมูล';
 end if;

 select c.contype, obj_description(c.oid,'pg_constraint')
 into existing_type, existing_marker
 from pg_constraint c
 where c.conrelid='public.doh_highway_row_segments'::regclass
 and c.conname='doh_highway_row_active_interval_excl';
 if found then
  if existing_type='x' and existing_marker='PN Weekly ROW active interval guard v1' then return; end if;
  raise exception using errcode='42710', message='พบกติกากันช่วงทับชื่อเดียวกัน แต่ไม่ใช่รุ่นที่คาดไว้';
 end if;

 if to_regnamespace('extensions') is null then
  raise exception using errcode='3F000', message='ไม่พบ schema extensions สำหรับ btree_gist';
 end if;
 create extension if not exists btree_gist with schema extensions;
 select n.nspname into strict ext_namespace
 from pg_extension e join pg_namespace n on n.oid=e.extnamespace
 where e.extname='btree_gist';
 perform set_config('search_path',format('pg_catalog, public, %I',ext_namespace),true);

 -- Hold a bounded table lock so the existing-data check cannot race another writer.
 lock table public.doh_highway_row_segments in access exclusive mode;
 if exists (
  select 1 from public.doh_highway_row_segments
  where is_active is true and (
   workspace_id is null or section_id is null or km_start_m is null or km_end_m is null
   or km_start_m >= km_end_m or side is null or side not in ('left','right','both')
  )
 ) then
  raise exception using errcode='23514', message='พบช่วงเขตทางที่ข้อมูลไม่ครบหรือไม่ถูกต้อง ยังไม่ได้เปลี่ยนฐานข้อมูล';
 end if;
 if exists (
  select 1 from public.doh_highway_row_segments a
  join public.doh_highway_row_segments b on a.workspace_id=b.workspace_id and a.section_id=b.section_id and a.id<b.id
  where a.is_active is true and b.is_active is true
  and a.km_start_m<b.km_end_m and b.km_start_m<a.km_end_m
  and (a.side=b.side or a.side='both' or b.side='both')
 ) then
  raise exception using errcode='23P01', message='พบช่วงเขตทางทับซ้อนเดิม ยังไม่ได้เปลี่ยนฐานข้อมูล';
 end if;

 alter table public.doh_highway_row_segments add constraint doh_highway_row_active_interval_excl
 exclude using gist (
  workspace_id with =, section_id with =, int4range(km_start_m,km_end_m,'[)') with &&,
  (case side when 'left' then int4range(0,1,'[)') when 'right' then int4range(1,2,'[)') else int4range(0,2,'[)') end) with &&
 ) where (is_active);
 comment on constraint doh_highway_row_active_interval_excl on public.doh_highway_row_segments
 is 'PN Weekly ROW active interval guard v1';
end
$guard$;
notify pgrst, 'reload schema';
commit;

-- Source: 20261214161000_contract_registry_hard_delete_v1.sql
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

-- Source: 20261214164000_repair_highway_registry_retired_metadata.sql
-- Keep the deployed audit-safe wrapper and its privileges unchanged.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '30s';
do $repair$
declare
 public_oid oid := to_regprocedure('public.pn2_highway_list_registry(text,text,boolean)');
 private_oid oid := to_regprocedure('pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)');
 target_oid oid;
 old_body text;
 old_definition text;
 new_body text := $registry_body$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_q text := btrim(coalesce(requested_query, ''));
  v_q_lower text := lower(v_q);
  v_q_digits text := case when v_q ~ '^[0-9]+$' then coalesce(nullif(ltrim(v_q, '0'), ''), '0') else null end;
  v_include_inactive boolean := coalesce(requested_include_inactive, false);
  v_routes jsonb;
  v_sections jsonb;
  v_audit jsonb;
begin
  with matched_sections as (
    select
      s.id,
      s.workspace_id,
      s.route_id,
      s.section_code,
      s.section_name,
      s.origin_name,
      s.destination_name,
      s.km_start_m,
      s.km_end_m,
      s.reference_geom,
      s.km_direction_status,
      s.geometry_revision,
      s.is_active,
      s.valid_from,
      s.valid_to,
      s.source_system,
      s.source_dataset_version,
      s.source_record_id,
      s.source_updated_at,
      s.import_batch_id,
      s.created_at,
      s.updated_at,
      r.network_owner_code,
      r.route_code,
      r.official_name,
      (
        v_q = ''
        or strpos(lower(concat_ws(' ',
          s.section_code, s.section_name, s.origin_name, s.destination_name
        )), v_q_lower) > 0
        or (v_q_digits is not null and coalesce(nullif(ltrim(s.section_code, '0'), ''), '0') = v_q_digits)
      ) as section_self_match,
      (
        v_q = ''
        or strpos(lower(concat_ws(' ',
          r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text
        )), v_q_lower) > 0
        or (v_q_digits is not null and coalesce(nullif(ltrim(r.route_code, '0'), ''), '0') = v_q_digits)
      ) as route_self_match
    from public.doh_highway_control_sections s
    join public.doh_highway_routes r
      on r.workspace_id = s.workspace_id
     and r.id = s.route_id
    where s.workspace_id = v_uid
      and (v_include_inactive or (s.is_active and r.is_active))
  ),
  visible_sections as (
    select
      ms.id,
      ms.workspace_id,
      ms.route_id,
      ms.section_code,
      ms.section_name,
      ms.origin_name,
      ms.destination_name,
      ms.km_start_m,
      ms.km_end_m,
      ms.reference_geom,
      ms.km_direction_status,
      ms.geometry_revision,
      ms.is_active,
      ms.valid_from,
      ms.valid_to,
      ms.source_system,
      ms.source_dataset_version,
      ms.source_record_id,
      ms.source_updated_at,
      ms.import_batch_id,
      ms.created_at,
      ms.updated_at,
      ms.route_code,
      ms.section_self_match,
      ms.route_self_match
    from matched_sections ms
    where v_q = '' or ms.section_self_match or ms.route_self_match
  ),
  visible_routes as (
    select
      r.id,
      r.workspace_id,
      r.network_owner_code,
      r.route_code,
      r.official_name,
      r.highway_class,
      r.aliases,
      r.is_active,
      r.valid_from,
      r.valid_to,
      r.source_system,
      r.source_dataset_version,
      r.source_record_id,
      r.source_updated_at,
      r.import_batch_id,
      r.created_at,
      r.updated_at
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and (v_include_inactive or r.is_active)
      and (
        v_q = ''
        or (
          v_q <> ''
          and (
            strpos(lower(concat_ws(' ',
              r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text
            )), v_q_lower) > 0
            or (v_q_digits is not null and coalesce(nullif(ltrim(r.route_code, '0'), ''), '0') = v_q_digits)
            or exists (
              select 1 from visible_sections vs
              where vs.route_id = r.id
            )
          )
        )
      )
  )
  select
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', vr.id,
          'workspace_id', vr.workspace_id,
          'network_owner_code', vr.network_owner_code,
          'route_code', vr.route_code,
          'official_name', vr.official_name,
          'highway_class', vr.highway_class,
          'aliases', vr.aliases,
          'is_active', vr.is_active,
          'valid_from', vr.valid_from,
          'valid_to', vr.valid_to,
          'source_system', vr.source_system,
          'source_dataset_version', vr.source_dataset_version,
          'source_record_id', vr.source_record_id,
          'source_updated_at', vr.source_updated_at,
          'import_batch_id', vr.import_batch_id,
          'created_at', vr.created_at,
          'updated_at', vr.updated_at
        )
        order by vr.network_owner_code, vr.route_code, vr.id
      )
      from visible_routes vr
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', vs.id,
          'workspace_id', vs.workspace_id,
          'route_id', vs.route_id,
          'section_code', vs.section_code,
          'section_name', vs.section_name,
          'origin_name', vs.origin_name,
          'destination_name', vs.destination_name,
          'km_start_m', vs.km_start_m,
          'km_end_m', vs.km_end_m,
          'reference_geom', vs.reference_geom,
          'km_direction_status', vs.km_direction_status,
          'geometry_revision', vs.geometry_revision,
          'is_active', vs.is_active,
          'valid_from', vs.valid_from,
          'valid_to', vs.valid_to,
          'source_system', vs.source_system,
          'source_dataset_version', vs.source_dataset_version,
          'source_record_id', vs.source_record_id,
          'source_updated_at', vs.source_updated_at,
          'import_batch_id', vs.import_batch_id,
          'created_at', vs.created_at,
          'updated_at', vs.updated_at
        )
        order by vs.route_code, vs.section_code, vs.km_start_m, vs.id
      )
      from visible_sections vs
    ), '[]'::jsonb)
  into v_routes, v_sections;

  select coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', al.id,
        'workspace_id', al.workspace_id,
        'entity_kind', al.entity_kind,
        'entity_id', al.entity_id,
        'action', al.action,
        'before_doc', al.before_doc,
        'after_doc', al.after_doc,
        'changed_at', al.changed_at
      )
      order by al.changed_at desc, al.id desc
    )
    from (
      select
        a.id,
        a.workspace_id,
        a.entity_kind,
        a.entity_id,
        a.action,
        a.before_doc,
        a.after_doc,
        a.changed_at
      from public.doh_highway_audit_log a
      where a.workspace_id = v_uid
      order by a.changed_at desc, a.id desc
      limit 200
    ) al
  ), '[]'::jsonb)
  into v_audit;

  return jsonb_build_object(
    'routes', v_routes,
    'sections', v_sections,
    'audit', v_audit
  );
end;
$registry_body$;
 fixed_digest text := '825610382087be3c7555a27532b2e00d';
begin
 if public_oid is null then raise exception 'ไม่พบฟังก์ชันอ่านทะเบียนทางหลวง'; end if;
 if private_oid is not null then
  -- Production: change the body behind the current public audit sanitizer only.
  if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid=public_oid) is distinct from 'e7df0e3bd7ca981e950ba67d7feb484d' then
   raise exception 'ฟังก์ชันอ่านทะเบียนทางหลวงสาธารณะไม่ตรงกับรุ่นที่ตรวจสอบ';
  end if;
  target_oid := private_oid;
 else
  -- A pristine ordered schema has no external wrapper; sanitize its public audit projection.
  target_oid := public_oid;
  new_body := replace(new_body, E'        ''workspace_id'', al.workspace_id,\n', '');
  new_body := replace(new_body, E'        ''before_doc'', al.before_doc,\n', '');
  new_body := replace(new_body, E'        ''after_doc'', al.after_doc,\n', '');
  fixed_digest := '8f1635e7f51a2584e4524e1be590d805';
 end if;
 select prosrc, pg_get_functiondef(oid) into strict old_body, old_definition from pg_proc where oid=target_oid;
 if md5(replace(old_body,chr(13),''))=fixed_digest then return; end if;
 if md5(replace(old_body,chr(13),'')) <> 'e032d82d76755f6d34774be0d45235a9'
    or strpos(old_definition,old_body)=0 or md5(new_body)<>fixed_digest then
  raise exception 'ฟังก์ชันอ่านทะเบียนทางหลวงไม่ตรงกับรุ่นที่ตรวจสอบ';
 end if;
 -- Keep existing name/defaults, owner, ACL, security, search path and timeout.
 -- requested_province remains a compatibility argument, not a section filter.
 execute replace(old_definition, old_body, new_body);
end
$repair$;
notify pgrst, 'reload schema';
commit;

-- Source: 20261215023526_row_csv_fields_snapshot.sql
-- Review and confirm attributes only. Registered and existing geometry is never imported.
begin;

-- Keep the previously exposed signatures. Only the guarded entrypoints can
-- create or commit versioned batches; unguarded historical imports still work.
do $install$
begin
 if to_regprocedure('public.pn2_highway_stage_import_internal_row_v1(jsonb)') is null
  and to_regprocedure('public.pn2_highway_commit_import_internal_row_v1(text)') is null then
  alter function public.pn2_highway_stage_import(jsonb) rename to pn2_highway_stage_import_internal_row_v1;
  alter function public.pn2_highway_commit_import(text) rename to pn2_highway_commit_import_internal_row_v1;
 elsif to_regprocedure('public.pn2_highway_stage_import_internal_row_v1(jsonb)') is null
  or to_regprocedure('public.pn2_highway_commit_import_internal_row_v1(text)') is null then
  raise exception 'ROW CSV v1: incomplete previous installation';
 end if;
end
$install$;
revoke all on function public.pn2_highway_stage_import_internal_row_v1(jsonb),public.pn2_highway_commit_import_internal_row_v1(text) from public,anon,authenticated,service_role;

create or replace function public.pn2_highway_stage_import(payload jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='30s' as $$
begin
 if btrim(coalesce(payload->>'source_dataset_version',payload->>'sourceDatasetVersion','')) like 'row-csv-v1:%' then
  raise exception using errcode='22023',message='กรุณาตรวจไฟล์เขตทางจากหน้ารุ่นล่าสุด';
 end if;
 return public.pn2_highway_stage_import_internal_row_v1(payload);
end
$$;

create or replace function public.pn2_highway_commit_import(requested_batch_id text)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='30s' as $$
declare uid constant uuid:='00000000-0000-0000-0000-000000000001';
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0));
 if exists(select 1 from public.doh_highway_import_batches b where b.workspace_id=uid
  and b.id=btrim(coalesce(requested_batch_id,'')) and b.source_dataset_version like 'row-csv-v1:%') then
  raise exception using errcode='22023',message='กรุณายืนยันชุดเขตทางจากหน้ารุ่นล่าสุด';
 end if;
 return public.pn2_highway_commit_import_internal_row_v1(requested_batch_id);
end
$$;
revoke all on function public.pn2_highway_stage_import(jsonb),public.pn2_highway_commit_import(text) from public;
grant execute on function public.pn2_highway_stage_import(jsonb),public.pn2_highway_commit_import(text) to anon,authenticated,service_role;


create or replace function public.pn2_row_csv_scope_snapshot_v1(sections text[])
returns text language sql stable set search_path='' as $$
 select encode(sha256(convert_to(jsonb_build_object(
   'sections',coalesce((select jsonb_agg(jsonb_build_array(to_jsonb(s),to_jsonb(r)) order by s.id)
     from public.doh_highway_control_sections s join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id
     where s.workspace_id='00000000-0000-0000-0000-000000000001' and s.id=any(sections)), '[]'),
   'rows',coalesce((select jsonb_agg(to_jsonb(l) order by l.id)
     from public.doh_highway_row_segments l
     where l.workspace_id='00000000-0000-0000-0000-000000000001' and l.is_active and l.section_id=any(sections)), '[]')
 )::text,'UTF8')),'hex');
$$;
revoke all on function public.pn2_row_csv_scope_snapshot_v1(text[]) from public,anon,authenticated;

create or replace function public.pn2_highway_stage_row_csv_v1(payload jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='20s' set lock_timeout='2s' as $$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001';
 section_ids text[]; scope_version text; safe_rows jsonb; digest text; staged jsonb;
begin
 if jsonb_typeof(payload->'rows') is distinct from 'array' then
  raise exception using errcode='22023',message='กรุณาเลือกไฟล์ CSV เขตทาง';
 end if;
 if jsonb_array_length(payload->'rows') not between 1 and 2000 then
  raise exception using errcode='22023',message='ไฟล์เขตทางต้องมี 1 ถึง 2,000 แถว';
 end if;
 select array_agg(distinct e->'normalized'->>'section_id' order by e->'normalized'->>'section_id'),
  jsonb_agg(jsonb_build_object('row_no',e->'row_no','normalized',jsonb_build_object(
   'section_id',e->'normalized'->'section_id','side',e->'normalized'->'side',
   'km_start_m',e->'normalized'->'km_start_m','km_end_m',e->'normalized'->'km_end_m',
   'row_width_left_m',e->'normalized'->'row_width_left_m','row_width_right_m',e->'normalized'->'row_width_right_m',
   'row_width_m',e->'normalized'->'row_width_m','legal_reference',e->'normalized'->'legal_reference'),
   'errors',coalesce(e->'errors','[]')) order by pos)
 into section_ids,safe_rows from jsonb_array_elements(payload->'rows') with ordinality as f(e,pos);
 if array_position(section_ids,null) is not null then
  raise exception using errcode='22023',message='ระบุตอนควบคุมให้ครบทุกแถวก่อนนำเข้า';
 end if;

 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway',0));
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0));
 scope_version:='row-csv-v1:'||public.pn2_row_csv_scope_snapshot_v1(section_ids);
 digest:=encode(sha256(convert_to(jsonb_build_array(scope_version,safe_rows)::text,'UTF8')),'hex');
 staged:=public.pn2_highway_stage_import_internal_row_v1(jsonb_build_object('kind','row_csv','file_name',left(coalesce(payload->>'file_name','เขตทาง.csv'),160),
  'file_sha256',digest,'source_dataset_version',scope_version,'rows',safe_rows));
 return staged;
end
$$;

create or replace function public.pn2_highway_commit_row_csv_v1(requested_batch_id text)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='30s' set lock_timeout='2s' as $$
declare
 uid constant uuid:='00000000-0000-0000-0000-000000000001';
 batch public.doh_highway_import_batches%rowtype; section_ids text[]; checked_rows integer; saved jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway',0));
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':highway_p2',0));
 select b.* into batch from public.doh_highway_import_batches b
 where b.workspace_id=uid and b.id=requested_batch_id and b.kind='row_csv';
 if not found or coalesce(batch.source_dataset_version,'')!~'^row-csv-v1:[a-f0-9]{64}$' then
  raise exception using errcode='22023',message='กรุณาตรวจไฟล์เขตทางใหม่ก่อนยืนยัน';
 end if;
 if batch.status='committed' then return public.pn2_highway_commit_import_internal_row_v1(requested_batch_id); end if;
 if batch.status<>'staged' then raise exception using errcode='22023',message='ชุดนำเข้าเขตทางไม่อยู่ในสถานะที่ยืนยันได้'; end if;

 select array_agg(distinct r.normalized->>'section_id'),count(*)::integer
 into section_ids,checked_rows from public.doh_highway_import_rows r
 where r.workspace_id=uid and r.batch_id=batch.id and jsonb_array_length(r.errors)=0 and r.normalized is not null
  and r.normalized->>'geometry' is null;
 if checked_rows<>batch.row_count or checked_rows=0 or array_position(section_ids,null) is not null then
  raise exception using errcode='22023',message='ไฟล์มีแถวไม่ถูกต้อง กรุณาแก้ไฟล์แล้วตรวจใหม่';
 end if;
 if batch.source_dataset_version is distinct from 'row-csv-v1:'||public.pn2_row_csv_scope_snapshot_v1(section_ids) then
  raise exception using errcode='40001',message='ข้อมูลเขตทางเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจใหม่ก่อนบันทึก';
 end if;
 if exists(select 1 from public.doh_highway_import_rows r
  join public.doh_highway_control_sections s on s.workspace_id=uid and s.id=r.normalized->>'section_id'
  join public.doh_highway_routes rt on rt.workspace_id=uid and rt.id=s.route_id
  where r.workspace_id=uid and r.batch_id=batch.id and (not s.is_active or not rt.is_active
   or (r.normalized->>'km_start_m')::integer<s.km_start_m or (r.normalized->>'km_end_m')::integer>s.km_end_m)) then
  raise exception using errcode='22023',message='ช่วง กม. อยู่นอกตอนควบคุมหรือทะเบียนหยุดใช้งาน';
 end if;
 saved:=public.pn2_highway_commit_import_internal_row_v1(requested_batch_id);
 if coalesce((saved->'batch'->>'error_count')::int,-1)<>0 then
  raise exception using errcode='23P01',message='ช่วง กม. เขตทางทับซ้อนหรือไม่ถูกต้อง ไม่มีแถวถูกบันทึก';
 end if;
 return saved;
end
$$;
revoke all on function public.pn2_highway_stage_row_csv_v1(jsonb),public.pn2_highway_commit_row_csv_v1(text) from public;
grant execute on function public.pn2_highway_stage_row_csv_v1(jsonb),public.pn2_highway_commit_row_csv_v1(text) to anon,authenticated,service_role;

notify pgrst, 'reload schema';
commit;

-- Source: 20261215041700_pavement_distance_projection.sql
-- Add a versioned read-only projection for distance calculations. No existing API or table changes.
begin;
create or replace function public.pn2_highway_pavement_distance_v1()
returns jsonb language sql stable security definer set search_path='' set statement_timeout='8s' as $projection$
 select jsonb_build_object('kind','pavement-distance-v1','segments',coalesce(jsonb_agg(
   jsonb_build_object('id',p.id,'section_id',p.section_id,'km_start_m',p.km_start_m,
     'km_end_m',p.km_end_m,'side',p.side,'lane',p.lane,'survey_year',p.survey_year,'is_active',p.is_active)
   || coalesce((select jsonb_object_agg(key,value)
     from jsonb_each(p.details) where key in ('road_type','roadType','road_form','roadForm',
      'lanes_left','lanesLeft','lanes_right','lanesRight','lanes_total','lanesTotal',
      'source_system','sourceSystem','isReadOnlySample')), '{}')
   order by r.route_code,cs.section_code,p.km_start_m,p.survey_year,p.side,p.lane,p.id),'[]'))
 from public.doh_highway_pavement_segments p
 join public.doh_highway_control_sections cs on cs.workspace_id=p.workspace_id and cs.id=p.section_id
 join public.doh_highway_routes r on r.workspace_id=cs.workspace_id and r.id=cs.route_id
 where p.workspace_id='00000000-0000-0000-0000-000000000001' and p.is_active;
$projection$;
revoke all on function public.pn2_highway_pavement_distance_v1() from public;
grant execute on function public.pn2_highway_pavement_distance_v1() to anon,authenticated;

notify pgrst, 'reload schema';
commit;

-- Source: 20261215100000_retire_highway_route_metadata.sql
-- Retire four route-only columns. Keep primary IDs, links, section dates and geometry.
-- The profile remains shared-open for existing RPCs; production-only signed-owner pilot gates remain unchanged.
begin;
set local lock_timeout = '5s';
lock table public.doh_highway_routes in access exclusive mode;

do $guard$
declare
  retired_columns constant text[] := array['network_owner_code','highway_class','valid_from','valid_to'];
  columns_left integer;
  pilot_present boolean := to_regprocedure('public.pn2_owner_csv_snapshot(text,text,text)') is not null or exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='pn_csv_review_draft');
  f record;
  id oid;
  actual_hash text;
  ddl text;
  source_body text;
  body_position integer;
  lines text[];
  patch jsonb;
  first_line integer;
  removed text[];
  added text[];
begin
  select count(*) into columns_left from pg_attribute
    where attrelid='public.doh_highway_routes'::regclass and attnum>0 and not attisdropped and attname=any(retired_columns);
  if columns_left not in (0,4) then raise exception 'Partial route field retirement; refusing to continue'; end if;
  if columns_left=0 and not exists(
     select 1 from pg_index i where i.indexrelid=to_regclass('public.doh_highway_routes_workspace_code_uidx')
       and i.indrelid='public.doh_highway_routes'::regclass and i.indisunique and i.indisvalid
       and i.indpred is null and i.indexprs is null and i.indnatts=2 and i.indnkeyatts=2
       and pg_get_indexdef(i.indexrelid,1,true)='workspace_id' and pg_get_indexdef(i.indexrelid,2,true)='route_code'
  ) then raise exception 'Missing exact replacement route uniqueness'; end if;
  if columns_left=4 then
    if exists(
      select 1 from public.doh_highway_routes
       where network_owner_code is distinct from 'DOH' or highway_class is distinct from 'ทางหลวงแผ่นดิน'
          or valid_from is not null or valid_to is not null
    ) or exists(
      select 1 from public.doh_highway_routes group by workspace_id,route_code having count(*)>1
    ) then raise exception 'Route metadata is not reversible or there is a workspace route-code collision'; end if;
  end if;

  for f in select * from (values
    ('public.pn2_highway_toggle_active(text,text,boolean)','e680b83b94b0d317da2de0387367115a','2750e080c6e3d41020871760f2524b6a',null::jsonb,false),
    ('public.pn2_highway_upsert_route(jsonb)','0d57c392594f58bb44d1ce9718dbc835','e691fa7a44643d64c6d7b12f888991a7',null::jsonb,false),
    ('public.pn2_owner_csv_snapshot(text,text,text)','8932a2cf58d6403147fe263beca87911','b0d93a79d638e0f702364f607b5b5325','[{"from":9,"remove":["  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH'';"],"insert":["  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active;"]}]'::jsonb,true),
    ((case when to_regprocedure('pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)') is null then 'public.pn2_highway_list_registry(text,text,boolean)' else 'pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)' end),(case when to_regprocedure('pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)') is null then '8f1635e7f51a2584e4524e1be590d805' else '825610382087be3c7555a27532b2e00d' end),(case when to_regprocedure('pn_roadnet_private.pn2_highway_list_registry(text,text,boolean)') is null then 'ca4d114a5195351275f0a42d202be940' else '958a922d196e47d5cafba8fe089e5c05' end),'[{"from":150,"remove":["        order by vr.network_owner_code, vr.route_code, vr.id"],"insert":["        order by vr.route_code, vr.id"]},{"from":140,"remove":["          ''valid_from'', vr.valid_from,","          ''valid_to'', vr.valid_to,"],"insert":[]},{"from":137,"remove":["          ''highway_class'', vr.highway_class,"],"insert":[]},{"from":134,"remove":["          ''network_owner_code'', vr.network_owner_code,"],"insert":[]},{"from":117,"remove":["              r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text"],"insert":["              r.route_code, r.official_name, r.aliases::text"]},{"from":99,"remove":["      r.valid_from,","      r.valid_to,"],"insert":[]},{"from":96,"remove":["      r.highway_class,"],"insert":[]},{"from":93,"remove":["      r.network_owner_code,"],"insert":[]},{"from":48,"remove":["          r.network_owner_code, r.route_code, r.official_name, r.highway_class, r.aliases::text"],"insert":["          r.route_code, r.official_name, r.aliases::text"]},{"from":35,"remove":["      r.network_owner_code,"],"insert":[]}]'::jsonb,false),
    ('pn_csv_review_draft.apply_registry(jsonb)','098cfeb2f2a11b4fad9a5e6dfc9d59b3','4339b764f94d8478c0678bd9b1c8df7a','[{"from":28,"remove":["    reply:=public.pn2_highway_upsert_route(jsonb_build_object(''network_owner_code'',''DOH'',''route_code'',route_code,"],"insert":["    reply:=public.pn2_highway_upsert_route(jsonb_build_object(''route_code'',route_code,"]},{"from":25,"remove":["   WHERE r.workspace_id=w AND r.network_owner_code=''DOH'' AND ltrim(r.route_code,''0'')=route_key;"],"insert":["   WHERE r.workspace_id=w AND ltrim(r.route_code,''0'')=route_key;"]}]'::jsonb,true),
    ('pn_csv_review_draft.apply_manual_phase2(text,text,jsonb)','836b65a5f36b5691c8a575ef57b6b841','2e9fc1639498c4b2cc03f9826f3097fb','[{"from":18,"remove":[" WHERE s.id=p_section AND s.workspace_id=w AND s.is_active AND r.is_active AND r.network_owner_code=''DOH''"],"insert":[" WHERE s.id=p_section AND s.workspace_id=w AND s.is_active AND r.is_active"]}]'::jsonb,true),
    ('pn_csv_review_draft.owner_plan_matches_scope(text,text,jsonb)','146f2fbbcc9ae992e041c116247513aa','76d25cebe80b2bc70407e7878c9e97a3','[{"from":10,"remove":["  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH'') THEN RETURN false; END IF;"],"insert":["  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active) THEN RETURN false; END IF;"]}]'::jsonb,true),
    ('pn_csv_review_draft.apply_pavement_form(text,jsonb)','236f4865f2dfa7ee6fec8dc08fe4f0ef','18d06f35c4955c37c23c8de8586fe104','[{"from":59,"remove":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH''"],"insert":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active"]}]'::jsonb,true),
    ('pn_csv_review_draft.archive_pavement_form(text,jsonb)','2a7157a7c0b79c298d55efff255b9067','91b3a07f6e34893bf5090216da978d86','[{"from":15,"remove":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH'' FOR SHARE OF s,r;"],"insert":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active FOR SHARE OF s,r;"]}]'::jsonb,true),
    ('pn_csv_review_draft.archive_row_form(text,jsonb)','8dfc12cf759764b2eb3a5ef5cfd5e854','32e1087e0d3278bd52397deea7ea9204','[{"from":17,"remove":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code=''DOH'' FOR SHARE OF s,r;"],"insert":[" WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active FOR SHARE OF s,r;"]}]'::jsonb,true)
  ) as v(signature,before_md5,after_md5,edits,pilot) loop
    id:=to_regprocedure(f.signature);
    if f.pilot and not pilot_present then continue; end if;
    if id is null then raise exception 'Expected highway routine is absent: %',f.signature; end if;
    select md5(replace(prosrc,chr(13),'')) into actual_hash from pg_proc where oid=id;
    if actual_hash is distinct from (case when columns_left=0 then f.after_md5 else f.before_md5 end) then
      raise exception 'Unexpected highway routine version: %',f.signature;
    end if;
    if columns_left=0 or f.edits is null then continue; end if;
    -- Only exact lines of known definitions are edited, without checking in private bodies.
    ddl:=replace(pg_get_functiondef(id),chr(13),'');
    select replace(prosrc,chr(13),'') into strict source_body from pg_proc where oid=id;
    body_position:=strpos(ddl,source_body);
    if body_position=0 then raise exception 'Highway routine source could not be located: %',f.signature; end if;
    lines:=string_to_array(source_body,E'\n');
    for patch in select value from jsonb_array_elements(f.edits) loop
      first_line:=(patch->>'from')::integer+1;
      removed:=array(select jsonb_array_elements_text(patch->'remove'));
      added:=array(select jsonb_array_elements_text(patch->'insert'));
      if lines[first_line:first_line+cardinality(removed)-1] is distinct from removed then
        raise exception 'Highway routine fragment mismatch: %',f.signature;
      end if;
      lines:=lines[1:first_line-1] || added || lines[first_line+cardinality(removed):cardinality(lines)];
    end loop;
    execute overlay(ddl placing array_to_string(lines,E'\n') from body_position for length(source_body));
    if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid=id) is distinct from f.after_md5 then
      raise exception 'Highway routine rewrite did not match verified candidate: %',f.signature;
    end if;
  end loop;
  if columns_left=0 then return; end if;

  execute $ddl$CREATE OR REPLACE FUNCTION public.pn2_highway_toggle_active(entity_kind text, target_id text, next_active boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_kind text := lower(btrim(coalesce(entity_kind, '')));
  v_target_id text := btrim(coalesce(target_id, ''));
  v_before jsonb;
  v_after jsonb;
  v_action text;
  v_section_id text;
begin
  if v_kind not in ('route', 'section', 'pavement', 'row') then
    raise exception 'ประเภทข้อมูลไม่ถูกต้อง (ต้องเป็น route, section, pavement หรือ row)';
  end if;
  if v_target_id = '' then
    raise exception 'กรุณาระบุรหัสข้อมูล (target_id)';
  end if;
  if next_active is null then
    raise exception 'กรุณาระบุสถานะการใช้งาน (next_active)';
  end if;

  v_action := case when next_active then 'reactivate' else 'deactivate' end;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_kind = 'route' then
    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_before
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบสายทาง: %', v_target_id;
    end if;

    update public.doh_highway_routes r
    set is_active = next_active, updated_at = now()
    where r.workspace_id = v_uid and r.id = v_target_id;

    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_after
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'route', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'route',
      'route', v_after,
      'action', v_action
    );
  elsif v_kind = 'section' then
    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_before
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบตอนควบคุม: %', v_target_id;
    end if;

    update public.doh_highway_control_sections s
    set is_active = next_active, updated_at = now()
    where s.workspace_id = v_uid and s.id = v_target_id;

    select jsonb_build_object(
      'id', s.id,
      'workspace_id', s.workspace_id,
      'route_id', s.route_id,
      'section_code', s.section_code,
      'section_name', s.section_name,
      'origin_name', s.origin_name,
      'destination_name', s.destination_name,
      'km_start_m', s.km_start_m,
      'km_end_m', s.km_end_m,
      'reference_geom', s.reference_geom,
      'km_direction_status', s.km_direction_status,
      'geometry_revision', s.geometry_revision,
      'is_active', s.is_active,
      'valid_from', s.valid_from,
      'valid_to', s.valid_to,
      'source_system', s.source_system,
      'source_dataset_version', s.source_dataset_version,
      'source_record_id', s.source_record_id,
      'source_updated_at', s.source_updated_at,
      'import_batch_id', s.import_batch_id,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) into v_after
    from public.doh_highway_control_sections s
    where s.workspace_id = v_uid and s.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_target_id, v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'section',
      'section', v_after,
      'action', v_action
    );
  elsif v_kind = 'pavement' then
    select
      p.section_id,
      jsonb_build_object(
        'id', p.id,
        'section_id', p.section_id,
        'survey_year', p.survey_year,
        'side', p.side,
        'lane', p.lane,
        'surface_type', p.surface_type,
        'width_m', p.width_m,
        'km_start_m', p.km_start_m,
        'km_end_m', p.km_end_m,
        'is_active', p.is_active,
        'updated_at', p.updated_at
      )
    into v_section_id, v_before
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบช่วงผิวทาง: %', v_target_id;
    end if;

    update public.doh_highway_pavement_segments p
    set is_active = next_active, updated_at = now()
    where p.workspace_id = v_uid and p.id = v_target_id;

    select jsonb_build_object(
      'id', p.id,
      'section_id', p.section_id,
      'survey_year', p.survey_year,
      'side', p.side,
      'lane', p.lane,
      'surface_type', p.surface_type,
      'width_m', p.width_m,
      'km_start_m', p.km_start_m,
      'km_end_m', p.km_end_m,
      'is_active', p.is_active,
      'updated_at', p.updated_at
    ) into v_after
    from public.doh_highway_pavement_segments p
    where p.workspace_id = v_uid and p.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_section_id, 'pavement_' || v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'pavement',
      'segment', v_after,
      'action', v_action
    );
  else
    select
      rw.section_id,
      jsonb_build_object(
        'id', rw.id,
        'section_id', rw.section_id,
        'km_start_m', rw.km_start_m,
        'km_end_m', rw.km_end_m,
        'side', rw.side,
        'row_width_left_m', rw.row_width_left_m,
        'row_width_right_m', rw.row_width_right_m,
        'legal_reference', rw.legal_reference,
        'is_active', rw.is_active,
        'updated_at', rw.updated_at
      )
    into v_section_id, v_before
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    if v_before is null then
      raise exception 'ไม่พบช่วงเขตทาง: %', v_target_id;
    end if;

    update public.doh_highway_row_segments rw
    set is_active = next_active, updated_at = now()
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    select jsonb_build_object(
      'id', rw.id,
      'section_id', rw.section_id,
      'km_start_m', rw.km_start_m,
      'km_end_m', rw.km_end_m,
      'side', rw.side,
      'row_width_left_m', rw.row_width_left_m,
      'row_width_right_m', rw.row_width_right_m,
      'legal_reference', rw.legal_reference,
      'is_active', rw.is_active,
      'updated_at', rw.updated_at
    ) into v_after
    from public.doh_highway_row_segments rw
    where rw.workspace_id = v_uid and rw.id = v_target_id;

    insert into public.doh_highway_audit_log (
      workspace_id, entity_kind, entity_id, action, before_doc, after_doc
    ) values (
      v_uid, 'section', v_section_id, 'row_' || v_action, v_before, v_after
    );

    return jsonb_build_object(
      'entity_kind', 'row',
      'segment', v_after,
      'action', v_action
    );
  end if;
end;
$function$$ddl$;
  execute $ddl$CREATE OR REPLACE FUNCTION public.pn2_highway_upsert_route(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '15s'
AS $function$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_id text;
  v_code text;
  v_name text;
  v_aliases jsonb;
  v_is_active boolean;
  v_source_system text;
  v_source_dataset_version text;
  v_source_record_id text;
  v_source_updated_at timestamptz;
  v_import_batch_id text;
  v_before jsonb := null;
  v_after jsonb := null;
  v_action text := 'create';
  v_existing_id text := null;
  v_conflict_id text := null;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'รูปแบบข้อมูลสายทางไม่ถูกต้อง';
  end if;

  v_id := nullif(btrim(coalesce(payload->>'id', '')), '');
  v_code := btrim(coalesce(payload->>'route_code', payload->>'routeCode', ''));
  v_name := btrim(coalesce(payload->>'official_name', payload->>'officialName', ''));
  v_aliases := coalesce(payload->'aliases', '[]'::jsonb);
  v_is_active := coalesce((payload->>'is_active')::boolean, (payload->>'isActive')::boolean, true);
  v_source_system := coalesce(nullif(btrim(coalesce(payload->>'source_system', payload->>'sourceSystem', '')), ''), 'manual');
  v_source_dataset_version := nullif(btrim(coalesce(payload->>'source_dataset_version', payload->>'sourceDatasetVersion', '')), '');
  v_source_record_id := nullif(btrim(coalesce(payload->>'source_record_id', payload->>'sourceRecordId', '')), '');
  v_source_updated_at := nullif(btrim(coalesce(payload->>'source_updated_at', payload->>'sourceUpdatedAt', '')), '')::timestamptz;
  v_import_batch_id := nullif(btrim(coalesce(payload->>'import_batch_id', payload->>'importBatchId', '')), '');

  if v_code = '' then
    raise exception 'กรุณาระบุหมายเลขทางหลวง (route_code)';
  end if;
  if v_name = '' then
    raise exception 'กรุณาระบุชื่อสายทางอย่างเป็นทางการ (official_name)';
  end if;
  if jsonb_typeof(v_aliases) <> 'array' then
    raise exception 'aliases ต้องเป็น JSON array';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':highway', 0));

  if v_id is not null then
    select r.id into v_existing_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_id;
  end if;

  if v_existing_id is null then
    select r.id into v_conflict_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and r.route_code = v_code;

    if v_id is not null and v_conflict_id is not null then
      raise exception 'พบหมายเลขทางหลวงซ้ำ: %', v_code;
    end if;
    if v_id is null and v_conflict_id is not null then
      v_existing_id := v_conflict_id;
      v_id := v_conflict_id;
    end if;
  else
    select r.id into v_conflict_id
    from public.doh_highway_routes r
    where r.workspace_id = v_uid
      and r.route_code = v_code
      and r.id <> v_existing_id;
    if v_conflict_id is not null then
      raise exception 'พบหมายเลขทางหลวงซ้ำ: %', v_code;
    end if;
  end if;

  if v_existing_id is not null then
    v_action := 'update';
    select jsonb_build_object(
      'id', r.id,
      'workspace_id', r.workspace_id,
      'route_code', r.route_code,
      'official_name', r.official_name,
      'aliases', r.aliases,
      'is_active', r.is_active,
      'source_system', r.source_system,
      'source_dataset_version', r.source_dataset_version,
      'source_record_id', r.source_record_id,
      'source_updated_at', r.source_updated_at,
      'import_batch_id', r.import_batch_id,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    ) into v_before
    from public.doh_highway_routes r
    where r.workspace_id = v_uid and r.id = v_existing_id;

    update public.doh_highway_routes r
    set
      route_code = v_code,
      official_name = v_name,
      aliases = v_aliases,
      is_active = v_is_active,
      source_system = v_source_system,
      source_dataset_version = v_source_dataset_version,
      source_record_id = v_source_record_id,
      source_updated_at = v_source_updated_at,
      import_batch_id = v_import_batch_id,
      updated_at = now()
    where r.workspace_id = v_uid and r.id = v_existing_id;
  else
    if v_id is null then
      v_id := 'HWY-R-' || upper(substr(md5(v_uid::text || '|' || v_code || '|' || clock_timestamp()::text || '|' || txid_current()::text), 1, 12));
    end if;

    insert into public.doh_highway_routes (
      id, workspace_id, route_code, official_name,
      aliases, is_active, source_system, source_dataset_version,
      source_record_id, source_updated_at, import_batch_id
    ) values (
      v_id, v_uid, v_code, v_name,
      v_aliases, v_is_active, v_source_system, v_source_dataset_version,
      v_source_record_id, v_source_updated_at, v_import_batch_id
    );
  end if;

  select jsonb_build_object(
    'id', r.id,
    'workspace_id', r.workspace_id,
    'route_code', r.route_code,
    'official_name', r.official_name,
    'aliases', r.aliases,
    'is_active', r.is_active,
    'source_system', r.source_system,
    'source_dataset_version', r.source_dataset_version,
    'source_record_id', r.source_record_id,
    'source_updated_at', r.source_updated_at,
    'import_batch_id', r.import_batch_id,
    'created_at', r.created_at,
    'updated_at', r.updated_at
  ) into v_after
  from public.doh_highway_routes r
  where r.workspace_id = v_uid and r.id = v_id;

  insert into public.doh_highway_audit_log (
    workspace_id, entity_kind, entity_id, action, before_doc, after_doc
  ) values (
    v_uid, 'route', v_id, v_action, v_before, v_after
  );

  return jsonb_build_object(
    'route', v_after,
    'action', v_action
  );
end;
$function$$ddl$;

  create unique index doh_highway_routes_workspace_code_uidx on public.doh_highway_routes(workspace_id,route_code);
  drop index public.doh_highway_routes_owner_code_uidx;
  alter table public.doh_highway_routes
    drop constraint doh_highway_routes_owner_nonempty_chk,
    drop constraint doh_highway_routes_valid_dates_chk,
    drop column network_owner_code restrict,
    drop column highway_class restrict,
    drop column valid_from restrict,
    drop column valid_to restrict;
end $guard$;
notify pgrst, 'reload schema';
commit;

-- Source: 20261215103000_registry_segments_highway_section_fk.sql
-- Add an internal section reference to the current contract-segment projection.
-- The contract payload and all historical snapshots remain authoritative and unchanged.
begin;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
SET LOCAL transaction_timeout = '45s';

alter table public.pn2_registry_segments add column if not exists highway_section_id text;
create unique index if not exists doh_highway_sections_workspace_id_uidx
 on public.doh_highway_control_sections(workspace_id,id);
create index if not exists pn2_registry_segments_highway_section_idx
 on public.pn2_registry_segments(workspace_id,highway_section_id) where highway_section_id is not null;

do $migration$
begin
 if not exists (
  select 1 from pg_constraint
  where conrelid='public.pn2_registry_segments'::regclass and conname='pn2_registry_segments_highway_section_fk'
 ) then
  alter table public.pn2_registry_segments
   add constraint pn2_registry_segments_highway_section_fk foreign key(workspace_id,highway_section_id)
   references public.doh_highway_control_sections(workspace_id,id) on delete no action not valid;
 end if;
end
$migration$;

create or replace function public.pn2_registry_resolve_highway_section(
 scope_id uuid, segment jsonb, road_no text, control_section text, strict_explicit boolean
) returns text language plpgsql stable set search_path='' as $function$
declare
 explicit_id text := nullif(btrim(segment->>'highwaySectionId'),'');
 explicit_route text := nullif(btrim(segment->>'highwayRouteId'),'');
 road_code text := nullif(btrim(road_no),'');
 control_code text := nullif(btrim(control_section),'');
 contract_name text;
 stations numeric[];
 matches integer;
 linked_id text;
begin
 if explicit_id is not null then
  select s.id into linked_id
  from public.doh_highway_control_sections s
  join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id
  where s.workspace_id=scope_id and s.id=explicit_id
    and (explicit_route is null or explicit_route=r.id)
    and (road_code is null or road_code=r.route_code
      or (road_code~'^[0-9]+$' and r.route_code~'^[0-9]+$' and ltrim(road_code,'0')=ltrim(r.route_code,'0')))
    and (control_code is null or control_code=s.section_code
      or (control_code~'^[0-9]+$' and s.section_code~'^[0-9]+$' and ltrim(control_code,'0')=ltrim(s.section_code,'0')));
  if linked_id is null and strict_explicit then
   raise exception using errcode='23514',message='ตอนควบคุมที่อ้างอิงไม่ตรงกับทะเบียนทางหลวง กรุณาเลือกใหม่';
  end if;
  return linked_id;
 end if;
 if coalesce(road_code,'')!~'^[0-9]+$' or coalesce(control_code,'')!~'^[0-9]+$' then return null; end if;
 contract_name:=lower(regexp_replace(regexp_replace(btrim(normalize(segment->>'sectionName',NFKC)),
  '[[:space:]]+',' ','g'),'[[:space:]]*[-‐‑–—−][[:space:]]*',' - ','g'));
 if nullif(contract_name,'') is null then return null; end if;
 select array_agg(case jsonb_typeof(raw)
  when 'number' then case when raw::text::numeric between 0 and 9007199254740991
   and trunc(raw::text::numeric)=raw::text::numeric then raw::text::numeric end
  when 'string' then case when v~'^[0-9]{1,13}[+][0-9]{1,3}$'
   then split_part(v,'+',1)::numeric*1000+split_part(v,'+',2)::numeric end
  end order by ord) into stations
 from (values (1,segment->'kmStart'),(2,segment->'kmEnd')) x(ord,raw)
 cross join lateral (values (btrim(normalize(raw#>>'{}',NFKC)))) t(v);
 if stations[1] is null or stations[2] is null or stations[1]>stations[2]
  or stations[2]>9007199254740991 then return null; end if;
 select count(*),min(s.id) into matches,linked_id
 from public.doh_highway_control_sections s
 join public.doh_highway_routes r on r.workspace_id=s.workspace_id and r.id=s.route_id
 cross join lateral (values (lower(regexp_replace(regexp_replace(btrim(normalize(s.section_name,NFKC)),
  '[[:space:]]+',' ','g'),'[[:space:]]*[-‐‑–—−][[:space:]]*',' - ','g')))) n(section_name)
 where s.workspace_id=scope_id and s.is_active and r.is_active
   and (explicit_route is null or explicit_route=r.id)
   and r.route_code~'^[0-9]+$' and ltrim(r.route_code,'0')=ltrim(road_code,'0')
   and s.section_code~'^[0-9]+$' and ltrim(s.section_code,'0')=ltrim(control_code,'0')
   and nullif(n.section_name,'') is not null
   and (contract_name=n.section_name or regexp_replace(contract_name,'[[:space:]]+ตอน[[:space:]]+[0-9]+$','')=n.section_name)
   and stations[1]>=s.km_start_m and stations[1]<s.km_end_m and stations[2]<=s.km_end_m;
 return case when matches=1 then linked_id end;
end
$function$;

-- Keep the current parent projection and resolve only when rebuilding segment rows.
CREATE OR REPLACE FUNCTION public.pn2_sync_registry_relations()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb;expected jsonb;group_key text;old_segments jsonb;section_ids text[];ambiguous_previous boolean;BEGIN
 IF TG_OP='UPDATE' THEN old_segments:=OLD.payload->'segments'; END IF;
 IF TG_OP='UPDATE' AND OLD.payload->'segments' IS NOT DISTINCT FROM NEW.payload->'segments' AND OLD.payload->'committeeIds' IS NOT DISTINCT FROM NEW.payload->'committeeIds' AND OLD.payload->'supervisorIds' IS NOT DISTINCT FROM NEW.payload->'supervisorIds' AND OLD.payload->'personnelAssignments' IS NOT DISTINCT FROM NEW.payload->'personnelAssignments' THEN RETURN NEW;END IF;
 IF jsonb_typeof(coalesce(NEW.payload->'segments','[]'))<>'array' OR jsonb_typeof(coalesce(NEW.payload->'committeeIds','[]'))<>'array' OR jsonb_typeof(coalesce(NEW.payload->'supervisorIds','[]'))<>'array' THEN RAISE EXCEPTION 'ช่วงทางและบุคลากรต้องเป็นรายการ';END IF;
 -- Personnel-only saves must not re-resolve unchanged, previously linked highway segments.
 IF TG_OP='INSERT' OR old_segments IS DISTINCT FROM NEW.payload->'segments' THEN
  -- Match exact rows first, then unique remaining identities. Ordinals are not stable across a reorder.
  WITH segment_rows AS (
   SELECT false AS incoming,x,ord,s.highway_section_id
   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(old_segments)='array' THEN old_segments ELSE '[]'::jsonb END)
    WITH ORDINALITY a(x,ord)
   LEFT JOIN public.pn2_registry_segments s ON s.workspace_id=NEW.workspace_id AND s.registry_id=NEW.id AND s.ordinal=ord
   UNION ALL
   SELECT true,x,ord,null::text
   FROM jsonb_array_elements(coalesce(NEW.payload->'segments','[]')) WITH ORDINALITY a(x,ord)
  ), marked AS (
   SELECT *,count(*) over (partition by incoming,x) AS copies,
    jsonb_build_array(nullif(btrim(x->>'highwaySectionId'),''),nullif(btrim(x->>'highwayRouteId'),''),
     CASE WHEN btrim(x->>'routeNumber')~'^[0-9]+$' THEN ltrim(btrim(x->>'routeNumber'),'0') ELSE nullif(btrim(x->>'routeNumber'),'') END,
     CASE WHEN btrim(x->>'controlSection')~'^[0-9]+$' THEN ltrim(btrim(x->>'controlSection'),'0') ELSE nullif(btrim(x->>'controlSection'),'') END) AS identity
   FROM segment_rows
  ), divergent_twins AS (
   SELECT o.x FROM marked o WHERE NOT o.incoming AND o.identity->>0 IS NULL
   GROUP BY o.x
   HAVING (count(DISTINCT o.highway_section_id)>1
     OR (count(o.highway_section_id)>0 AND count(o.highway_section_id)<count(*)))
    AND EXISTS (SELECT 1 FROM marked n WHERE n.incoming AND n.x=o.x)
    AND array_agg(o.ord ORDER BY o.ord) IS DISTINCT FROM
     (SELECT array_agg(n.ord ORDER BY n.ord) FROM marked n WHERE n.incoming AND n.x=o.x)
  ), exact_matches AS (
   SELECT n.ord AS new_ord,o.ord AS old_ord FROM marked n JOIN marked o ON n.incoming AND NOT o.incoming AND n.x=o.x
   WHERE n.ord=o.ord OR (n.copies=1 AND o.copies=1)
  ), remaining AS (
   SELECT a.*,count(*) over (partition by incoming,identity) AS siblings
   FROM marked a WHERE NOT EXISTS (
    SELECT 1 FROM exact_matches m WHERE a.ord=(CASE WHEN a.incoming THEN m.new_ord ELSE m.old_ord END)
   )
  ), matches AS (
   SELECT * FROM exact_matches
   UNION ALL
   SELECT n.ord,o.ord FROM remaining n JOIN remaining o ON n.incoming AND NOT o.incoming AND n.identity=o.identity
   WHERE n.siblings=1 AND o.siblings=1
  ), old_groups AS (
   SELECT identity,count(*) AS slots,count(highway_section_id) AS linked,min(highway_section_id) AS low,max(highway_section_id) AS high
   FROM remaining WHERE NOT incoming GROUP BY identity
  ), choices AS (
   SELECT n.*,m.old_ord,o.highway_section_id AS previous_id,g.low AS common_id,coalesce(g.linked,0) AS prior_links,
    coalesce(g.slots=u.siblings AND (g.linked=0 OR (g.linked=g.slots AND g.low=g.high)),false) AS common_outcome
   FROM marked n
   LEFT JOIN matches m ON m.new_ord=n.ord
   LEFT JOIN marked o ON NOT o.incoming AND o.ord=m.old_ord
   LEFT JOIN remaining u ON u.incoming AND u.ord=n.ord
   LEFT JOIN old_groups g ON g.identity=u.identity AND u.identity->>0 IS NULL
   WHERE n.incoming
  )
  SELECT array_agg(CASE
   WHEN old_ord IS NOT NULL THEN previous_id
   WHEN common_outcome THEN common_id
   WHEN prior_links=0 THEN public.pn2_registry_resolve_highway_section(NEW.workspace_id,x,x->>'routeNumber',x->>'controlSection',true)
   END ORDER BY ord),
   coalesce(bool_or(old_ord IS NULL AND NOT common_outcome AND prior_links>0),false)
    OR EXISTS (SELECT 1 FROM divergent_twins)
  INTO section_ids,ambiguous_previous FROM choices;
  IF ambiguous_previous THEN
   RAISE EXCEPTION USING errcode='23514',message='ไม่สามารถรักษาการจับคู่ช่วงทางเดิมได้ กรุณาระบุตอนควบคุมให้ชัดเจน';
  END IF;
  DELETE FROM public.pn2_registry_segments WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id;
  INSERT INTO public.pn2_registry_segments (
   workspace_id,registry_id,ordinal,road_no,control_section,section_name,km_start,km_end,direction,note,highway_section_id
  )
  SELECT NEW.workspace_id,NEW.id,ord::integer,x->>'routeNumber',x->>'controlSection',x->>'sectionName',
   x->>'kmStart',x->>'kmEnd',x->>'direction',x->>'routeNote',section_ids[ord::integer]
  FROM jsonb_array_elements(coalesce(NEW.payload->'segments','[]')) WITH ORDINALITY a(x,ord);
 END IF;
 DELETE FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id;
 IF NEW.payload ? 'personnelAssignments' THEN
  IF jsonb_typeof(NEW.payload->'personnelAssignments')<>'array' THEN RAISE EXCEPTION 'รูปแบบบุคลากรไม่ถูกต้อง';END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.payload->'personnelAssignments') LOOP
   IF item->>'group' NOT IN('inspection','supervision') OR nullif(item->>'personId','') IS NULL OR coalesce(item->>'ordinal','') !~ '^[1-9][0-9]*$' THEN RAISE EXCEPTION 'ประเภท คีย์ หรือลำดับบุคลากรไม่ถูกต้อง';END IF;
   IF (item->>'group'='inspection' AND item->>'duty' NOT IN('ประธาน','กรรมการ')) OR (item->>'group'='supervision' AND item->>'duty' NOT IN('ผู้ควบคุมงาน','ผู้ช่วยผู้ควบคุมงาน')) OR item->>'duty' IS NULL THEN RAISE EXCEPTION 'บทบาทบุคลากรไม่ถูกต้อง';END IF;
   INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,position_name,duty) VALUES(NEW.workspace_id,NEW.id,item->>'personId',item->>'group',(item->>'ordinal')::integer,coalesce(item->>'position',''),item->>'duty');
  END LOOP;
  FOREACH group_key IN ARRAY ARRAY['inspection','supervision'] LOOP
   SELECT coalesce(jsonb_agg(person_id ORDER BY ordinal),'[]') INTO expected FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id AND role=group_key;
   IF expected IS DISTINCT FROM coalesce(NEW.payload->(CASE WHEN group_key='inspection' THEN 'committeeIds' ELSE 'supervisorIds' END),'[]') THEN RAISE EXCEPTION 'รายการบุคลากรและคีย์อ้างอิงไม่ตรงกัน';END IF;
   IF jsonb_array_length(expected)>0 AND (SELECT count(*) FROM public.pn2_registry_personnel WHERE workspace_id=NEW.workspace_id AND registry_id=NEW.id AND role=group_key AND duty=CASE WHEN group_key='inspection' THEN 'ประธาน' ELSE 'ผู้ควบคุมงาน' END)<>1 THEN RAISE EXCEPTION 'ต้องมีประธานหรือผู้ควบคุมงานหลักเพียงหนึ่งคนต่อกลุ่ม';END IF;
  END LOOP;
 ELSE
  INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,duty) SELECT NEW.workspace_id,NEW.id,x#>>'{}','inspection',ord::integer,CASE WHEN ord=1 THEN 'ประธาน' ELSE 'กรรมการ' END FROM jsonb_array_elements(coalesce(NEW.payload->'committeeIds','[]')) WITH ORDINALITY a(x,ord);
  INSERT INTO public.pn2_registry_personnel(workspace_id,registry_id,person_id,role,ordinal,duty) SELECT NEW.workspace_id,NEW.id,x#>>'{}','supervision',ord::integer,CASE WHEN ord=1 THEN 'ผู้ควบคุมงาน' ELSE 'ผู้ช่วยผู้ควบคุมงาน' END FROM jsonb_array_elements(coalesce(NEW.payload->'supervisorIds','[]')) WITH ORDINALITY a(x,ord);
 END IF;
 RETURN NEW;
END $$;

revoke all on function public.pn2_registry_resolve_highway_section(uuid,jsonb,text,text,boolean) from public,anon,authenticated;

-- Preexisting ambiguous, malformed or contradictory rows retain no key; never guess their identity.
with candidates as materialized (
 select s.workspace_id,s.registry_id,s.ordinal,
  public.pn2_registry_resolve_highway_section(
   s.workspace_id,(r.payload->'segments')->(s.ordinal-1),s.road_no,s.control_section,false
  ) as section_id
 from public.pn2_registry_segments s
 join public.pn2_contract_registry r on r.workspace_id=s.workspace_id and r.id=s.registry_id
 where s.highway_section_id is null
)
update public.pn2_registry_segments s
set highway_section_id=c.section_id
from candidates c
where (s.workspace_id,s.registry_id,s.ordinal)=(c.workspace_id,c.registry_id,c.ordinal)
 and c.section_id is not null;

alter table public.pn2_registry_segments validate constraint pn2_registry_segments_highway_section_fk;
notify pgrst, 'reload schema';
commit;

-- Source: 20261219195805_guard_weekly_mobile_paid_successor.sql
-- Opt-in only: leave all existing archive amendment callers and cascade rules unchanged.
BEGIN;
CREATE OR REPLACE FUNCTION public.pn2_load_weekly_mobile_archive_progress_v1()
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
 SELECT jsonb_build_object('preservesPaidSuccessors',true,'protectsCurrentProgress',true);
$$;
-- Ongoing and expired share eligibility: verified incomplete work, never a complete
-- waiting-delivery/payment or paid status. Both sides of the deadline are allowed.
CREATE OR REPLACE FUNCTION public.pn2_weekly_mobile_progress_target_v1(document jsonb, report_id text, project_key text, archive_mode boolean)
RETURNS boolean LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE target jsonb; project jsonb; entry jsonb;
BEGIN
 SELECT r INTO target FROM jsonb_array_elements(document->'reports') r WHERE r->>'id'=report_id;
 IF target IS NULL OR coalesce((target->>'locked')::boolean,false) IS DISTINCT FROM archive_mode THEN RETURN false; END IF;
 entry:=target->'entries'->project_key;
 IF entry->>'payment' IS DISTINCT FROM 'รอส่งมอบงาน' OR NOT coalesce((entry->>'actual')::numeric >= 0 AND (entry->>'actual')::numeric < 100,false) THEN RETURN false; END IF;
 project:=target->'snapshots'->project_key;
 IF project IS NULL AND archive_mode THEN
  SELECT payload->'snapshots'->project_key INTO project FROM public.pn2_report_snapshots
   WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid AND pn2_report_snapshots.report_id=pn2_weekly_mobile_progress_target_v1.report_id;
 END IF;
 IF project IS NULL AND archive_mode THEN RETURN false; END IF;
 IF project IS NULL THEN SELECT p INTO project FROM jsonb_array_elements(document->'projects') p WHERE p->>'id'=project_key; END IF;
 RETURN coalesce(coalesce(nullif(project->>'originalEnd',''),project->>'end') ~ '^\d{4}-\d{2}-\d{2}$'
  AND coalesce(nullif(target->>'reference',''),target->>'end') ~ '^\d{4}-\d{2}-\d{2}$'
  AND nullif(coalesce(nullif(project->>'originalEnd',''),project->>'end'),'')::date IS NOT NULL
  AND nullif(coalesce(nullif(target->>'reference',''),target->>'end'),'')::date IS NOT NULL,false);
EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.pn2_weekly_mobile_progress_target_v1(jsonb,text,text,boolean) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.pn2_weekly_mobile_current_progress_v1(
 report_id text, contract_id text, entry jsonb, changes jsonb, expected_revision bigint, action text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET statement_timeout = '25s' AS $$
DECLARE document jsonb; current_revision bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('00000000-0000-0000-0000-000000000001',0));
 SELECT w.document,w.revision INTO document,current_revision FROM public.pn2_workspaces w
 WHERE workspace_id='00000000-0000-0000-0000-000000000001'::uuid FOR UPDATE;
 IF document IS NULL OR expected_revision IS DISTINCT FROM current_revision THEN
  RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';
 END IF;
 IF NOT public.pn2_weekly_mobile_progress_target_v1(document,report_id,contract_id,false) THEN
  RAISE EXCEPTION 'แก้ผลงานได้เฉพาะรายการกำลังดำเนินการหรือหมดอายุสัญญา กรุณาเปิดข้อมูลล่าสุด';
 END IF;
 RETURN public.pn2_save_entry(report_id,contract_id,entry,changes,expected_revision,action);
END $$;
REVOKE ALL ON FUNCTION public.pn2_weekly_mobile_current_progress_v1(text,text,jsonb,jsonb,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_weekly_mobile_current_progress_v1(text,text,jsonb,jsonb,bigint,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.pn2_weekly_mobile_archive_progress_v1(
 report_id text, entries_patch jsonb, expected_revision bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET statement_timeout = '25s' AS $$
DECLARE
 workspace constant uuid := '00000000-0000-0000-0000-000000000001';
 before_doc jsonb; after_doc jsonb; target jsonb; project_key text; patch jsonb; result jsonb; current_revision bigint;
BEGIN
 IF jsonb_typeof(entries_patch) IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'รูปแบบการแก้ผลงานไม่ถูกต้อง';
 END IF;
 IF (SELECT count(1) FROM jsonb_each(entries_patch)) <> 1 THEN
  RAISE EXCEPTION 'แก้ไขผลงานได้ครั้งละหนึ่งสัญญา';
 END IF;
 SELECT e.key,e.value INTO project_key,patch FROM jsonb_each(entries_patch) e;
 IF jsonb_typeof(patch) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'รูปแบบการแก้ผลงานไม่ถูกต้อง';END IF;
 IF patch = '{}' OR EXISTS(SELECT 1 FROM jsonb_each(patch) e
    WHERE e.key NOT IN ('plan','weekly') OR CASE WHEN jsonb_typeof(e.value) = 'number'
    THEN (e.value #>> '{}')::numeric NOT BETWEEN 0 AND 100 ELSE true END) THEN
  RAISE EXCEPTION 'แก้ได้เฉพาะแผนสะสมและผลงานรายสัปดาห์ระหว่าง 0 ถึง 100';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(workspace::text,0));
 SELECT w.document,w.revision INTO before_doc,current_revision FROM public.pn2_workspaces w WHERE w.workspace_id=workspace FOR UPDATE;
 IF before_doc IS NULL OR expected_revision IS DISTINCT FROM current_revision THEN
  RAISE EXCEPTION 'ข้อมูลถูกแก้ไขจากอีกหน้าจอ กรุณาโหลดล่าสุดก่อนบันทึก';
 END IF;
 SELECT r INTO target FROM jsonb_array_elements(before_doc->'reports') r WHERE r->>'id'=report_id;
 IF NOT public.pn2_weekly_mobile_progress_target_v1(before_doc,report_id,project_key,true) THEN
  RAISE EXCEPTION 'แก้ผลงานได้เฉพาะรายการกำลังดำเนินการหรือหมดอายุสัญญา กรุณาเปิดข้อมูลล่าสุด';
 END IF;

 -- Delegate the calculations to the existing transaction, then inspect authoritative
 -- workspace entries, not the client's capped recent history or a second read.
 result:=public.pn2_amend_report_delta(report_id,entries_patch,expected_revision);
 IF patch ? 'weekly' THEN
  SELECT w.document INTO after_doc FROM public.pn2_workspaces w WHERE w.workspace_id=workspace;
  IF EXISTS(
   SELECT 1 FROM jsonb_array_elements(before_doc->'reports') old_report
   LEFT JOIN jsonb_array_elements(after_doc->'reports') new_report ON new_report->>'id'=old_report->>'id'
   WHERE (old_report->>'end')::date>(target->>'end')::date
     AND old_report->'entries'->project_key->>'payment'='เบิกจ่ายแล้ว'
     AND (old_report->'entries'->project_key->>'weekly')::numeric
       IS DISTINCT FROM (new_report->'entries'->project_key->>'weekly')::numeric
  ) THEN
   -- Raising here rolls back the delegated save, projections, revision, and audit together.
   RAISE EXCEPTION 'บันทึกไม่ได้ เพราะจะเปลี่ยนเปอร์เซ็นต์ของสัปดาห์ที่เบิกจ่ายแล้ว กรุณาแก้เฉพาะแผนสะสม หรือคืนค่าผลงานรายสัปดาห์เดิม';
  END IF;
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pn2_load_weekly_mobile_archive_progress_v1() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pn2_weekly_mobile_archive_progress_v1(text,jsonb,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn2_load_weekly_mobile_archive_progress_v1() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pn2_weekly_mobile_archive_progress_v1(text,jsonb,bigint) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;

-- Source: 20261220083809_row_provisional_endpoint_draft_v1.sql
-- Additive 0042/0201 preview drafts. Does not change or publish official ROW data.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';

create table if not exists public.doh_highway_row_endpoint_drafts_v1 (
 segment_id text primary key check (length(segment_id) between 1 and 128),
 section_id text not null check (section_id='HWY-S-6E46A27FF8F8'),
 source_system text not null check (source_system='doh_roadnet'),
 source_geometry_revision integer not null check (source_geometry_revision=1),
 ledger_context jsonb not null,
 coordinates jsonb not null,
 revision bigint not null check (revision>0),
 updated_at timestamptz not null default now()
);
alter table public.doh_highway_row_endpoint_drafts_v1 enable row level security;
revoke all on table public.doh_highway_row_endpoint_drafts_v1 from public,anon,authenticated;

create or replace function public.pn2_highway_row_endpoint_draft_source_v1(target_segment_id text)
returns jsonb language sql stable set search_path='' as $body$
 select jsonb_build_object('sectionId',s.id,'sourceSystem',s.source_system,
  'sourceGeometryRevision',s.geometry_revision,'rowGeometryRevision',w.geometry_revision,
  'rowUpdatedAt',w.updated_at,'kmStartM',w.km_start_m,'kmEndM',w.km_end_m,
  'side',w.side,'leftWidthM',w.row_width_left_m,'rightWidthM',w.row_width_right_m)
 from public.doh_highway_row_segments w
 join public.doh_highway_control_sections s on s.id=w.section_id and s.workspace_id=w.workspace_id
 join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
 where w.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
   and w.id=target_segment_id and w.is_active and s.is_active and r.is_active
   and s.id='HWY-S-6E46A27FF8F8' and s.section_code='0201' and r.route_code='0042'
   and s.source_system='doh_roadnet' and s.geometry_revision=1 and s.km_direction_status='ascending'
   and s.km_start_m=69759 and s.km_end_m=90000 and w.km_start_m>=69759 and w.km_end_m<=90000
   and s.reference_geom->>'type'='LineString'
   and case when jsonb_typeof(s.reference_geom->'coordinates')='array'
    then jsonb_array_length(s.reference_geom->'coordinates')=1508 else false end
$body$;

create or replace function public.pn2_highway_read_row_endpoint_draft_v1(target_segment_id text)
returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $body$
declare basis jsonb; saved public.doh_highway_row_endpoint_drafts_v1%rowtype;
begin
 if target_segment_id is not null and length(target_segment_id) between 1 and 128 then
  basis:=public.pn2_highway_row_endpoint_draft_source_v1(target_segment_id);
 end if;
 if basis is null then return jsonb_build_object('supportsRowEndpointDraftV1',true,'status','unsupported'); end if;
 select * into saved from public.doh_highway_row_endpoint_drafts_v1 d
 where d.segment_id=target_segment_id;
 return jsonb_build_object('supportsRowEndpointDraftV1',true,'status','ready',
  'expected',jsonb_build_object('basis',basis,'draftRevision',coalesce(saved.revision,0)),
  'draft',case when saved.segment_id is not null then
   jsonb_build_object('coordinates',saved.coordinates,'revision',saved.revision,
    'status',case when saved.ledger_context=basis then 'provisional' else 'needs-review' end) else null end);
end;
$body$;

create or replace function public.pn2_highway_save_row_endpoint_draft_v1(
 target_segment_id text, expected jsonb, proposed_coordinates jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='6s' set lock_timeout='2s' as $body$
declare basis jsonb; current_draft jsonb; p jsonb; next_revision bigint;
begin
 if target_segment_id is null or length(target_segment_id) not between 1 and 128
    or expected is null or pg_column_size(expected)>4096
    or proposed_coordinates is null or pg_column_size(proposed_coordinates)>512
    or jsonb_typeof(proposed_coordinates) is distinct from 'array' then
  raise exception using errcode='22023',message='ข้อมูลร่างไม่ถูกต้อง';
 end if;
 if jsonb_array_length(proposed_coordinates)<>2 or proposed_coordinates->0=proposed_coordinates->1 then
  raise exception using errcode='22023',message='ต้องระบุจุดร่าง A และ B ที่ไม่ซ้อนกัน';
 end if;
 for p in select value from jsonb_array_elements(proposed_coordinates) loop
  if jsonb_typeof(p) is distinct from 'array' then
   raise exception using errcode='22023',message='พิกัดร่างไม่ถูกต้อง';
  end if;
  if jsonb_array_length(p)<>2 or jsonb_typeof(p->0) is distinct from 'number'
     or jsonb_typeof(p->1) is distinct from 'number' then
   raise exception using errcode='22023',message='พิกัดร่างต้องเป็นลองจิจูดและละติจูด';
  end if;
  -- Bound editing to the nominated corridor region, not a claim of alignment or survey precision.
  if (p->>0)::numeric not between 100.99 and 101.19 or (p->>1)::numeric not between 6.69 and 6.84 then
   raise exception using errcode='22023',message='พิกัดร่างอยู่นอกขอบเขตทดสอบตอนควบคุมนี้';
  end if;
 end loop;
 if not pg_try_advisory_xact_lock(hashtextextended('pn-weekly-row-endpoint-draft-v1:'||target_segment_id,0)) then
  raise exception using errcode='40001',message='ร่างกำลังเปลี่ยน กรุณาโหลดใหม่';
 end if;
 -- Only lock the selected ledger/source rows briefly; this never alters neighbors.
 perform 1 from public.doh_highway_row_segments w
 join public.doh_highway_control_sections s on s.id=w.section_id and s.workspace_id=w.workspace_id
 join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id
 where w.workspace_id='00000000-0000-0000-0000-000000000001'::uuid
   and w.id=target_segment_id and w.section_id='HWY-S-6E46A27FF8F8' for share of w,s,r;
 current_draft:=public.pn2_highway_read_row_endpoint_draft_v1(target_segment_id);
 if current_draft->>'status' is distinct from 'ready' or current_draft->'expected' is distinct from expected then
  raise exception using errcode='40001',message='ร่างหรือช่วงเขตทางเปลี่ยน กรุณาโหลดและตรวจร่างใหม่';
 end if;
 basis:=current_draft->'expected'->'basis';
 if current_draft->'draft'->>'status'='provisional'
    and current_draft->'draft'->'coordinates'=proposed_coordinates then return current_draft; end if;
 next_revision:=(current_draft->'expected'->>'draftRevision')::bigint+1;
 insert into public.doh_highway_row_endpoint_drafts_v1 as d
   (segment_id,section_id,source_system,source_geometry_revision,ledger_context,coordinates,revision)
 values(target_segment_id,'HWY-S-6E46A27FF8F8','doh_roadnet',1,basis,proposed_coordinates,next_revision)
 on conflict(segment_id) do update set coordinates=excluded.coordinates,ledger_context=excluded.ledger_context,
    revision=excluded.revision,updated_at=now()
 where d.revision=next_revision-1 and d.source_geometry_revision=1
   and d.section_id='HWY-S-6E46A27FF8F8' and d.source_system='doh_roadnet';
 if not found then raise exception using errcode='40001',message='ร่างเปลี่ยน กรุณาโหลดใหม่'; end if;
 return public.pn2_highway_read_row_endpoint_draft_v1(target_segment_id);
end;
$body$;

revoke all on function public.pn2_highway_row_endpoint_draft_source_v1(text) from public,anon,authenticated;
revoke all on function public.pn2_highway_read_row_endpoint_draft_v1(text) from public,anon,authenticated;
revoke all on function public.pn2_highway_save_row_endpoint_draft_v1(text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.pn2_highway_read_row_endpoint_draft_v1(text) to anon,authenticated;
grant execute on function public.pn2_highway_save_row_endpoint_draft_v1(text,jsonb,jsonb) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
