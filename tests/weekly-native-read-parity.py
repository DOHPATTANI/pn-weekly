"""Native disposable PostgreSQL 17 QA for weekly skinny reads; never production."""
from pathlib import Path
import re
from runpy import run_path

HERE = Path(__file__).resolve().parent
invoke = run_path(str(HERE / "weekly-write-contention.py"))["invoke"]

SCHEMA = """
create table public.pn2_workspaces(workspace_id uuid,document jsonb,revision bigint);
create table public.pn2_contracts(workspace_id uuid,id text,fiscal_year int,funding_source text,payload jsonb,primary key(workspace_id,id));
create table public.pn2_contract_registry(workspace_id uuid,fiscal_year int,funding_source text,payload jsonb);
create table public.pn2_report_snapshots(workspace_id uuid,report_id text,payload jsonb,primary key(workspace_id,report_id));
create table public.pn2_reports(workspace_id uuid,id text,fiscal_year int,funding_source text,start_date date,end_date date,locked bool,imported bool,primary key(workspace_id,id));
create table public.pn2_entries(workspace_id uuid,report_id text,contract_id text,actual_percent numeric,payment_status text,payment_date date,acceptance_date date,confirmed bool,primary key(workspace_id,report_id,contract_id));

create temp table sample as
 select 's-'||lpad(i::text,3,'0') as id,
   jsonb_build_object('actual',case when i<=5 then 70 else 100 end,'plan',100,'weekly',5,
    'payment',case when i<=5 then 'รอเบิกจ่าย' else 'เบิกจ่ายแล้ว' end,
    'paymentDate',case when i<=5 then '' else '2026-12-07' end,'confirmed',i>5) as entry
 from generate_series(1,185) g(i);

insert into public.pn2_reports values
 ('00000000-0000-0000-0000-000000000001','current',2569,'DOH','2026-12-01','2026-12-07',false,false);
insert into public.pn2_contracts
 select '00000000-0000-0000-0000-000000000001',id,2569,'DOH',
  jsonb_build_object('id',id,'title',id,'year',2569,'funding','DOH') from sample;
insert into public.pn2_entries
 select '00000000-0000-0000-0000-000000000001','current',id,(entry->>'actual')::numeric,
  entry->>'payment',nullif(entry->>'paymentDate','')::date,null,(entry->>'confirmed')::bool from sample;
insert into public.pn2_workspaces
 select '00000000-0000-0000-0000-000000000001',jsonb_build_object(
 'years',jsonb_build_array(2569),'fundingSources',jsonb_build_array(jsonb_build_object('id','DOH')),
 'settings','{"reportDisplayNames":{"current":{"s-001":"ชื่อทดสอบ"}},"reportBaselines":{"current":{"s-002":{"actual":19}}}}'::jsonb,
 'reports',jsonb_build_array(
  jsonb_build_object('id','current','year',2569,'funding','DOH','locked',false,'start','2026-12-01',
   'end','2026-12-07','reference','2026-12-07','entries',(select jsonb_object_agg(id,entry) from sample)),
  '{"id":"past","year":2569,"funding":"DOH","locked":true,"start":"2026-11-24","end":"2026-11-30","entries":{"s-001":{"actual":42}}}'::jsonb)
 ),700;
"""

ASSERTIONS = """
do $qa$
declare legacy jsonb; candidate jsonb; reference jsonb; revised jsonb;
begin
 legacy:=public.pn2_load_scope('DOH',2569,'current');
 if legacy#>'{reports,0,entries,s-185}' is null or legacy->'revision' is distinct from '700'::jsonb
  then raise exception 'legacy full scope fixture did not resolve';end if;
 reference:=public.pn2_weekly_skinny_read_review('DOH',2569,'current');
 candidate:=public.pn2_weekly_targeted_read_review('DOH',2569,'current','ordinary_online');
 if candidate is null or candidate is distinct from reference or candidate#>'{totals,all}' is distinct from '185'::jsonb
  or candidate#>'{totals,paid}' is distinct from '180'::jsonb or jsonb_array_length(candidate->'rows')<>5
  or candidate#>'{rows,0,previous,actual}' is distinct from '42'::jsonb
  or candidate#>>'{rows,0,nameContext,settings,reportDisplayNames,current,s-001}' is distinct from 'ชื่อทดสอบ'
  or candidate#>'{rows,1,previous,actual}' is distinct from '19'::jsonb
  then raise exception 'native reader DTO parity mismatch';end if;
 if exists(select from unnest(array['manual','edit','offline','preview']) as x(intent)
    where public.pn2_weekly_targeted_read_review('DOH',2569,'current',x.intent) is not null)
  or public.pn2_weekly_targeted_read_review('DOH',2568,'current','ordinary_online') is not null
  then raise exception 'native ineligible scope did not fall back';end if;
 update public.pn2_workspaces
  set document=jsonb_set(document,'{reports,0,entries,s-185,paymentDate}','"2026-02-29"'),revision=701;
 revised:=public.pn2_weekly_skinny_read_review('DOH',2569,'current');
 if not exists(select from jsonb_array_elements(revised->'rows') x where x->>'id'='s-185')
  or public.pn2_weekly_targeted_read_review('DOH',2569,'current','ordinary_online') is not null
  then raise exception 'native paid-date divergence guard failed';end if;
 update public.pn2_reports set locked=true where id='current';
 if public.pn2_weekly_targeted_read_review('DOH',2569,'current','ordinary_online') is not null
  then raise exception 'native locked report must fall back';end if;
end $qa$;
"""

def main():
    version = int(invoke("show server_version_num"))
    if not 170000 <= version < 180000:
        raise AssertionError(f"Expected native PostgreSQL 17, got {version}")
    source = (HERE.parent / "supabase/migrations/20261018130524_focused_history_and_latest_registry_year.sql").read_text(encoding="utf-8")
    match = re.search(r"CREATE OR REPLACE FUNCTION public\.pn2_load_scope\([\s\S]+?END \$function\$\s*;", source)
    if not match:
        raise AssertionError("Checked-in legacy loader not found")
    fixture_dir = HERE / "fixtures"
    candidates = [(fixture_dir / name).read_text(encoding="utf-8") for name in (
        "weekly-skinny-read.review.sql", "weekly-targeted-read.review.sql")]
    invoke("\n".join(("begin;", SCHEMA, match[0], *candidates, ASSERTIONS, "rollback;")))
    after = invoke("""select to_regclass('public.pn2_workspaces') is null
      and to_regprocedure('public.pn2_weekly_targeted_read_review(text,integer,text,text)') is null""")
    if after != "t":
        raise AssertionError("Synthetic fixture was not rolled back")
    print(f"Native PostgreSQL {version}: 185-row full DTO parity, paid-date divergence fallback, scoped fallback and cleanup passed")

if __name__ == "__main__":
    main()
