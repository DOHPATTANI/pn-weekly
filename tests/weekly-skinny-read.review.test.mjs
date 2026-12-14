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

test('normalized scan matches a safe inner projection but cannot reproduce raw dates, names or cold prior alone', async () => {
 const db=new PGlite();
 const load=p=>readFile(new URL(p,import.meta.url),'utf8');
 try {
  await db.exec(`create table public.pn2_reports(workspace_id uuid,id text,fiscal_year int,funding_source text,start_date date,end_date date,locked bool,imported bool,primary key(workspace_id,id));
    create table public.pn2_entries(workspace_id uuid,report_id text,contract_id text,actual_percent numeric,payment_status text,payment_date date,acceptance_date date,confirmed bool,primary key(workspace_id,report_id,contract_id));
    create table public.pn2_contracts(workspace_id uuid,id text,fiscal_year int,funding_source text,payload jsonb,primary key(workspace_id,id));
    create table public.pn2_report_snapshots(workspace_id uuid,report_id text,payload jsonb,primary key(workspace_id,report_id));
    create table public.pn2_contract_registry(workspace_id uuid,fiscal_year int,funding_source text,payload jsonb);
    create table public.pn2_workspaces(workspace_id uuid,document jsonb,revision bigint);`);
  const migration=await load('../supabase/migrations/20261018130524_focused_history_and_latest_registry_year.sql');
  await db.exec(migration.match(/CREATE OR REPLACE FUNCTION public\.pn2_load_scope\([\s\S]+?END \$function\$\s*;/)[0]);
  await db.exec(await load('./fixtures/weekly-skinny-read.review.sql'));
  const uid='00000000-0000-0000-0000-000000000001', args=[uid,'DOH',2569,'cur','ordinary_online'];
  const ids=['active','paid','legacy'];
  const entry=(payment,paymentDate,actual=100)=>({payment,paymentDate,actual,weekly:1,plan:10,confirmed:false});
  const entries={active:entry('รอเบิกจ่าย','',90),paid:entry('เบิกจ่ายแล้ว','2026-12-07'),legacy:entry('เบิกจ่ายแล้ว','')};
  const report=(id,entries,extra={})=>({id,entries,year:2569,funding:'DOH',start:'2026-12-01',end:'2026-12-07',locked:false,...extra});
  const projects=ids.map(id=>({id,title:id,year:2569,funding:'DOH'}));
  const doc={years:[2569],fundingSources:[{id:'DOH'}],projects,
   reports:[report('cur',entries),report('older',{active:entry('รอเบิกจ่าย','',33)},{end:'2026-11-01',locked:true})],
   settings:{reportDisplayNames:{cur:{active:'ชื่อเฉพาะรอบ'}}}};
  await db.query('insert into public.pn2_workspaces values ($1,$2,42)',[uid,doc]);
  await db.query("insert into public.pn2_reports values ($1,'cur',2569,'DOH','2026-12-01','2026-12-07',false,false)",[uid]);
  for(const p of projects){
   await db.query("insert into public.pn2_contracts values($1,$2,2569,'DOH',$3)",[uid,p.id,p]);
   const e=entries[p.id];
   await db.query("insert into public.pn2_entries values($1,'cur',$2,$3,$4,nullif($5,'')::date,null,false)",[uid,p.id,e.actual,e.payment,e.paymentDate]);
  }
  const query=await load('./fixtures/weekly-skinny-inner-query.review.sql');
  const direct=async(values=args)=>(await db.query(query,values)).rows[0]?.body;
  const reference=async()=> (await db.query("select public.pn2_weekly_skinny_read_review('DOH',2569,'cur') body")).rows[0].body;
  const dto=await reference();
  const candidateSql=await load('./fixtures/weekly-targeted-read.review.sql');
  assert.doesNotMatch(candidateSql,/pn2_load_scope|pn2_load_screen/);
  await db.exec(candidateSql);
  const candidate=async(intent='ordinary_online')=>(await db.query("select public.pn2_weekly_targeted_read_review('DOH',2569,'cur',$1) body",[intent])).rows[0].body;
  assert.deepEqual(await candidate(),dto);
  for(const intent of ['preview','manual','offline','edit'])assert.equal(await candidate(intent),null);
  assert.deepEqual(await direct(),{...Object.fromEntries(['all','confirmed','paid'].map(k=>[k,dto.totals[k]])), ids:dto.rows.map(r=>r.id)});
  const active=dto.rows.find(r=>r.id==='active');
  assert.equal(active.previous.actual,33);
  assert.equal(active.nameContext.settings.reportDisplayNames.cur.active,'ชื่อเฉพาะรอบ');
  assert.equal(projects[0].title,'active');
  for(const mode of ['preview','manual','offline']) assert.equal(await direct([...args.slice(0,4),mode]),undefined);
  assert.equal(await direct([uid,'ALT',2569,'cur','ordinary_online']),undefined);
  const explain=(await db.query('explain (costs off) '+query,args)).rows.map(r=>r['QUERY PLAN']).join('\n');
  assert.match(explain,/pn2_reports/);
  assert.match(explain,/pn2_entries/);
  assert.doesNotMatch(explain,/pn2_workspaces|pn2_load_scope/);
  console.log(explain);
  // A migrated date is typed; it cannot encode the invalid raw date that remains actionable in JSON.
  doc.reports[0].entries.paid.paymentDate='2026-02-29';
  await db.query('update public.pn2_workspaces set document=$1',[doc]);
  assert.deepEqual((await direct()).ids,['active','legacy']);
  assert.deepEqual((await reference()).rows.map(r=>r.id),['active','legacy','paid']);
  assert.equal(await candidate(),null,'raw and normalized payment evidence diverge');
  doc.reports[0].entries.paid.paymentDate='2026-12-07';
  await db.query('update public.pn2_workspaces set document=$1,revision=43',[doc]);
  assert.deepEqual(await candidate(),await reference());
  assert.equal((await candidate()).revision,43);
  await db.query("insert into public.pn2_report_snapshots values($1,'cur','{}')",[uid]);
  assert.equal(await direct(),undefined);
  assert.equal(await candidate(),null);

  if(process.env.WEEKLY_SKINNY_BENCH==='1'||process.env.WEEKLY_SKINNY_TRANSPORT==='1'){
   await db.exec("delete from public.pn2_report_snapshots where report_id='cur'");
   const payment=entry('เบิกจ่ายแล้ว','2026-12-07');
   const pending=entry('รอเบิกจ่าย','',65);
   const extra=Array.from({length:182},(_,i)=>{
    const id='synthetic-'+String(i).padStart(3,'0');
    return {id, title:'สัญญาทดสอบ '+id,year:2569,funding:'DOH',entry:i<3?pending:payment};
   });
   Object.assign(doc.reports[0].entries,Object.fromEntries(extra.map(x=>[x.id,x.entry])));
   await db.query('update public.pn2_workspaces set document=$1,revision=44',[doc]);
   await db.query(`insert into public.pn2_contracts
    select $1,x->>'id',2569,'DOH',x-'entry' from jsonb_array_elements($2::jsonb) x`,[uid,extra]);
   await db.query(`insert into public.pn2_entries
    select $1,'cur',x->>'id',(x#>>'{entry,actual}')::numeric,x#>>'{entry,payment}',
    nullif(x#>>'{entry,paymentDate}','')::date,null,false from jsonb_array_elements($2::jsonb) x`,[uid,extra]);
   const broad=async()=> (await db.query("select public.pn2_load_scope('DOH',2569,'cur') body")).rows[0].body;
   const variants={broad:await broad(), reference:await reference(), targeted:await candidate()};
   assert.equal(Object.keys(variants.broad.reports[0].entries).length,185);
   assert.equal(variants.reference.totals.all,185);
   assert.equal(variants.reference.totals.paid,181);
   assert.equal(variants.reference.rows.length,5);
   assert.deepEqual(variants.targeted,variants.reference);
   assert.equal(await candidate('offline'),null);
   assert.equal(await candidate('manual'),null);
   assert.equal(await candidate('edit'),null);
   if(process.env.WEEKLY_SKINNY_TRANSPORT==='1'){
    const {syntheticWeeklyTransport}=await import('./fixtures/weekly-skinny-transport-bench.mjs');
    await syntheticWeeklyTransport(variants,{broad,targeted:candidate});
   }
   const calls=[['broad',broad],['reference',reference],['targeted',candidate]];
   const latencies=Object.fromEntries(calls.map(([name])=>[name,[]]));
   for(let round=0;round<14;round++){
    const rotation=round%calls.length;
    for(const [name,call] of [...calls.slice(rotation),...calls.slice(0,rotation)]){
     const start=performance.now();
     await call();
     if(round>=3)latencies[name].push(performance.now()-start);
    }
   }
   const median=ns=>[...ns].sort((a,b)=>a-b)[Math.floor(ns.length/2)];
   const pg=(await db.query('select version() version')).rows[0].version;
   const sizes=Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,Buffer.byteLength(JSON.stringify(v))]));
   console.log('WEEKLY BENCH '+JSON.stringify({runtime:'PGlite WASM (not native PostgreSQL)',node:process.version,pg,
    syntheticRows:185,shown:5,paidByStatus:181,warmup:3,n:11,bytes:sizes,
    medianMs:Object.fromEntries(Object.entries(latencies).map(([k,v])=>[k,Number(median(v).toFixed(3))]))}));
  }
 } finally {await db.close();}
});
