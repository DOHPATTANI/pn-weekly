import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createWeeklyScreenStartup,WEEKLY_SCREEN_MARKER} from '../src/weekly-screen-compat.js';
const defs=process.env.PN_REVIEW_DEFINITIONS;
assert.ok(defs,'Set PN_REVIEW_DEFINITIONS to an authorized read-only definition fixture directory');
const db=new PGlite(),sql=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
const scope={funding:'DOH',year:2569,reportId:'current'};
const r={id:'current',year:2569,funding:'DOH',locked:false,start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',entries:{}};
const doc={years:[2569],fundingSources:[{id:'DOH'}],settings:{logo:'unchanged',reportDisplayNames:{current:{p1:'alias'}},reportBaselines:{current:{p2:{actual:10}}}},projects:[],
 reports:[r,{...r,id:'locked',locked:true,end:'2026-11-30',entries:{p1:{actual:20}}}],contractRegistry:[],amendments:[{id:1}],importHistory:[{id:9}]};
const cold={...r,id:'cold-history',locked:true,start:'2026-10-01',end:'2026-10-07',entries:{p3:{actual:37}}};
doc.reports.push(cold,...Array.from({length:6},(_,i)=>({...r,id:'recent-empty-'+i,locked:true,start:'2026-11-01',end:'2026-11-0'+(i+2),entries:{}})));
doc.settings.reportBaselines.current.p3={actual:5};
for(let i=1;i<=12;i++){
 const id='p'+i;doc.projects.push({id,year:2569,funding:'DOH',title:id});
 r.entries[id]={plan:100,weekly:10,actual:i<3?50:100,payment:i<3?'รอส่งมอบงาน':'เบิกจ่ายแล้ว',paymentDate:i<=3?'':'2026-12-05',confirmed:i>3};
}
try {
 await db.exec("create table public.pn2_workspaces(workspace_id uuid,document jsonb,revision bigint)");
 await db.query("insert into public.pn2_workspaces values ('00000000-0000-0000-0000-000000000001',$1,7)",[doc]);
 const path=await import('node:path');
 await db.exec(await readFile(path.join(defs,'pn2_load_scope.sql'),'utf8'));
 await db.exec(await readFile(path.join(defs,'pn2_load_screen.sql'),'utf8'));
 const definition=async()=> (await db.query("select pg_get_functiondef('public.pn2_load_scope(text,integer,text)'::regprocedure) def")).rows[0].def;
 const scopeBefore=await definition();
 await db.exec("create role anon; create role authenticated; create role fixture_public; revoke all on function public.pn2_load_scope(text,integer,text) from public; grant execute on function public.pn2_load_scope(text,integer,text) to anon,authenticated; grant select on public.pn2_workspaces to anon,authenticated");
 const ACL=async()=> (await db.query("select proname,proowner::regrole::text owner,proacl::text acl,prosecdef definer,proconfig,p.oid from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('pn2_load_scope','pn2_load_screen') order by 1")).rows;
 const aclBefore=await ACL();
 async function call(header='',s=scope){
  await db.query("select set_config('request.headers',$1,false)",[JSON.stringify(header?{'x-client-info':header}:{})]);
  return (await db.query("select public.pn2_load_screen($1,$2,$3)::text body",[s.funding,s.year,s.reportId])).rows[0].body;
 }
 const testScopes=[scope,{funding:null,year:null,reportId:null},{...scope,reportId:'locked'},{...scope,reportId:'unknown'},{...scope,year:1},{...scope,funding:'OTHER'}];
 const ordinary=[];for(const s of testScopes)ordinary.push(await call('',s));
 assert.equal(await call(WEEKLY_SCREEN_MARKER),ordinary[0],'older server ignores marker');
 const roles=['anon','authenticated','fixture_public'];
 async function as(role,callback){await db.exec('set role '+role);try{return await callback();}finally{await db.exec('reset role');}}
 for(const role of roles)assert.equal(await as(role,()=>call()),ordinary[0]);
 await db.exec(await sql('tests/fixtures/weekly-screen-compat.review.sql'));
 assert.equal(await definition(),scopeBefore);
 assert.deepEqual(await ACL(),aclBefore);
 for(const role of roles){
  assert.equal(await as(role,()=>call()),ordinary[0]);
  const dto=JSON.parse(await as(role,()=>call(WEEKLY_SCREEN_MARKER)));
  assert.equal(dto.rows.length,3);assert.equal(dto.revision,7);
 }
 await as('fixture_public',()=>assert.rejects(db.query("select public.pn2_load_scope('DOH',2569,'current')"),/permission denied/));
 for(let i=0;i<testScopes.length;i++){
  assert.equal(await call('',testScopes[i]),ordinary[i]);
  assert.equal(await call('pn-weekly/paid-carry-v1',testScopes[i]),ordinary[i]);
  if(i>0)assert.equal(await call(WEEKLY_SCREEN_MARKER,testScopes[i]),ordinary[i]);
 }
 const projected=JSON.parse(await call(WEEKLY_SCREEN_MARKER));
 assert.equal(projected.revision,7);assert.equal(projected.report.id,'current');
 assert.deepEqual(projected.rows.map(x=>x.id),['p1','p2','p3']);
 assert.equal(projected.totals.all,12);assert.equal(projected.totals.paid,10);assert.equal(projected.totals.missingPaymentDate,1);
 assert.equal(projected.rows[0].previous.actual,20);assert.equal(projected.rows[1].previous.actual,10);
 const ordinaryCurrent=JSON.parse(ordinary[0]);
 assert.equal(ordinaryCurrent.reports.find(x=>x.id==='cold-history')?.entries?.p3,undefined,'cold history was unloaded');
 assert.equal(ordinaryCurrent.loadedScope.previousEntries.p3.actual,37);
 assert.equal(projected.rows.find(x=>x.id==='p3').previous.actual,37,'cold prior data wins over conflicting baseline');
 assert.equal(projected.rows[0].nameContext.settings.reportDisplayNames.current.p1,'alias');
 const variant=structuredClone(doc);
 variant.reports[0].entries.p6.actual=80;
 variant.reports[0].entries.p7.paymentDate='2026-02-29';
 variant.reports[0].entries.p8.acceptanceDate='2026-12-07';
 await db.query('update public.pn2_workspaces set document=$1',[variant]);
 const inconsistent=JSON.parse(await call(WEEKLY_SCREEN_MARKER));
 assert.ok(inconsistent.rows.some(row=>row.id==='p6'),'partial progress remains visible despite legacy paid status');
 assert.ok(inconsistent.rows.some(row=>row.id==='p7'),'invalid leap date remains visible');
 assert.ok(inconsistent.rows.some(row=>row.id==='p8'),'paid before acceptance remains visible');
 assert.equal(inconsistent.totals.paid,projected.totals.paid);
 assert.ok(!('projects' in projected));assert.ok(!('contractRegistry' in projected));
 let calls=[],mode='legacy';
 const start=createWeeklyScreenStartup({isWorkspace:d=>Array.isArray(d.projects)&&Array.isArray(d.reports),
  request:async(method,body,header)=>{calls.push([method,body,header]);if(mode==='error'&&header)throw Error('simulated');return mode==='new'?projected:JSON.parse(ordinary[0]);}});
 assert.equal((await start(scope)).kind,'existing');assert.equal(calls.length,1);assert.equal(calls[0][2],undefined);
 calls=[];assert.equal((await start(scope,{enabled:true})).kind,'existing');assert.equal(calls.length,1);
 assert.equal(calls[0][2]['x-client-info'],WEEKLY_SCREEN_MARKER);
 mode='error';calls=[];assert.equal((await start(scope,{enabled:true})).kind,'existing');assert.equal(calls.length,2);assert.equal(calls[1][2],undefined);
 mode='new';calls=[];assert.equal((await start(scope,{enabled:true})).kind,'projected');assert.equal(calls.length,1);
 await db.query('update public.pn2_workspaces set document=$1',[doc]);
 await db.exec(await readFile(path.join(defs,'pn2_load_screen.sql'),'utf8'));
 assert.deepEqual(await ACL(),aclBefore);assert.equal(await definition(),scopeBefore);
 for(const role of roles)assert.equal(await as(role,()=>call(WEEKLY_SCREEN_MARKER)),ordinary[0]);
 console.log('PASS masked roles matched canonical footprint and ACL through install/rollback.');
 console.log('PASS exact default representation byte parity across 6 scopes; independent paid marker; untouched scope def; explicit weekly projection + old-server response reuse');
} finally{await db.close();}
