import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import test from 'node:test';

test('checked-in scope supplies the skinny contract without changing the default read or dropping cold prior', async () => {
 const db=new PGlite();
 const load=path=>readFile(new URL(path,import.meta.url),'utf8');
 try {
  const migration=await load('../supabase/migrations/20261018130524_focused_history_and_latest_registry_year.sql');
  const scope=migration.match(/CREATE OR REPLACE FUNCTION public\.pn2_load_scope\([\s\S]+?END \$function\$\s*;/)?.[0];
  assert.ok(scope);
  await db.exec(`create table public.pn2_workspaces(workspace_id uuid,document jsonb,revision bigint);
    create table public.pn2_contracts(workspace_id uuid,fiscal_year int,funding_source text,payload jsonb);
    create table public.pn2_contract_registry(workspace_id uuid,fiscal_year int,funding_source text,payload jsonb);
    create table public.pn2_report_snapshots(workspace_id uuid,report_id text,payload jsonb);
    create role anon; create role authenticated;`);
  await db.exec(scope);
  const project=(id,year=2569,funding='DOH')=>({id,title:id,year,funding});
  const row=(actual,extra={})=>({plan:100,weekly:5,actual,confirmed:false,payment:'รอเบิกจ่าย',paymentDate:'',...extra});
  const report=(id,start,end,entries={},extra={})=>({id,start,end,reference:end,year:2569,funding:'DOH',locked:false,entries,...extra});
  const current=report('cur','2026-12-01','2026-12-07',{
   active:row(80), cold:row(100), baseline:row(50),
   settled:row(100,{payment:'เบิกจ่ายแล้ว',paymentDate:'2026-12-06',confirmed:true}),
   badDate:row(100,{payment:'เบิกจ่ายแล้ว',paymentDate:'2026-02-29'})
  });
  const reports=[current,...Array.from({length:6},(_,i)=>report('recent'+i,'2026-11-01','2026-11-'+String(29-i))),
      report('old-cold','2026-10-01','2026-10-07',{cold:row(42)},{locked:true}),
      report('other','2026-11-01','2026-11-30',{cold:row(99)},{funding:'ALT'})];
  const projects=Object.keys(current.entries).map(id=>project(id));
  const doc={years:[2569],fundingSources:[{id:'DOH'},{id:'ALT'}],reports,projects,
    settings:{reportDisplayNames:{cur:{active:'ชื่อไทย'}},reportBaselines:{cur:{cold:row(3),baseline:row(19)}}}};
  const uid='00000000-0000-0000-0000-000000000001';
  await db.query("insert into public.pn2_workspaces values ($1,$2,12)",[uid,doc]);
  for(const p of projects)await db.query("insert into public.pn2_contracts values ($1,2569,'DOH',$2)",[uid,p]);
  const data=async(fn,args=['DOH',2569,'cur'])=>(await db.query('select public.'+fn+'($1,$2,$3) body',args)).rows[0].body;
  const old=await data('pn2_load_scope');
  assert.equal(old.loadedScope.previousEntries.cold.actual,42);
  assert.deepEqual(old.reports.find(r=>r.id==='old-cold').entries,{});
  await db.exec(await load('./fixtures/weekly-skinny-read.review.sql'));
  const slim=async(args)=>data('pn2_weekly_skinny_read_review',args);
  await db.exec('revoke all on function public.pn2_weekly_skinny_read_review(text,int,text) from public; grant execute on function public.pn2_weekly_skinny_read_review(text,int,text) to anon, authenticated');
  for (const role of ['anon','authenticated']) {
   await db.exec('set role '+role);
   try{
    assert.deepEqual(await data('pn2_load_scope'),old);
    const dto=await slim();
    assert.equal(dto.revision,12);
    assert.equal(dto.report.fiscal_year,2569);
    assert.equal(dto.report.funding_source,'DOH');
    assert.deepEqual(dto.rows.map(r=>r.id),['active','badDate','baseline','cold']);
    assert.equal(dto.rows.find(r=>r.id==='cold').previous.actual,42);
    assert.equal(dto.rows.find(r=>r.id==='baseline').previous.actual,19);
    assert.equal(dto.rows.find(r=>r.id==='active').nameContext.settings.reportDisplayNames.cur.active,'ชื่อไทย');
    assert.equal(dto.totals.all,5);
    assert.equal(dto.totals.paid,2);
    assert.equal(dto.totals.confirmed,1);
    assert.equal(old.reports[0].entries.settled.payment,'เบิกจ่ายแล้ว');
    for(const args of [['ALT',2569,'cur'],['DOH',2568,'cur'],['DOH',2569,'old-cold'],['DOH',2569,'unknown'],[null,2569,'cur']])
     assert.equal(await slim(args),null);
   } finally {await db.exec('reset role');}
  }
  await db.exec("delete from public.pn2_contracts where payload->>'id'='active'");
  assert.equal(await slim(),null,'inner join must not silently truncate totals');
 } finally {await db.close();}
});
