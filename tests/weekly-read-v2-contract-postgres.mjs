import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('new versioned viewer is additive and fails closed for an invalid draft scope',async()=>{
 const db=new PGlite();
 const active={actual:50,weekly:10,plan:100,confirmed:false,payment:'รอส่งมอบงาน'};
 const paid={...active,actual:100,payment:'เบิกจ่ายแล้ว',deliveryDate:'2026-12-02',acceptanceDate:'2026-12-04',paymentDate:'2026-12-05'};
 const report={id:'draft',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',locked:false,year:2569,funding:'DOH',entries:{active,paid}};
 const doc={revision:7,loadedScope:{funding:'DOH',year:2569,reportId:'draft',previousEntries:{active:{actual:37}}},projects:[{id:'active',year:2569,funding:'DOH'},{id:'paid',year:2569,funding:'DOH'}],reports:[report],contractRegistry:[],supervisors:[],settings:{}};
 try{
  await db.exec("create role anon; create role authenticated; create role service_role; create role unrelated; create function public.pn2_load_scope(text,integer,text) returns jsonb language sql stable as $$select current_setting('pn.scope_fixture',true)::jsonb$$; grant execute on function public.pn2_load_scope(text,integer,text) to anon,authenticated;");
  const set=async()=>db.query("select set_config('pn.scope_fixture',$1,false)",[JSON.stringify(doc)]);
  const call=async(funding='DOH',year=2569,id='draft')=>(await db.query('select public.pn2_load_weekly_scope_v2($1,$2,$3) value',[funding,year,id])).rows[0].value;
  await set();const legacy=async()=>(await db.query("select public.pn2_load_scope('DOH',2569,'draft') value")).rows[0].value;
  const before=await legacy();
  const migration=await readFile(new URL('../supabase/migrations/20261214150000_add_weekly_scoped_reader_v2.sql',import.meta.url),'utf8');
  await db.exec(migration);await db.exec(migration);assert.deepEqual(await legacy(),before);
  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   const response=await call();
   assert.equal(response.status,'ready');assert.equal(response.revision,7);
   assert.equal(response.totals.all,2);assert.equal(response.totals.reviewRequired,1);assert.equal(response.totals.reviewConfirmed,0);
   assert.deepEqual(response.rows.map(r=>[r.id,r.previous.actual]),[['active',37]]);
   assert.equal((await call('OTHER')).status,'use-existing-loader');
   assert.equal((await call('DOH',2569,'unknown')).status,'use-existing-loader');
   assert.equal((await call(null)).status,'use-existing-loader');
   await db.exec('reset role');
  }
  for(const changes of [
   {deliveryDate:'2026-12-06'}, {acceptanceDate:'2026-12-06'}, {paymentDate:'2026-12-08'},
   {deliveryDate:'2026-11-31'}, {acceptanceDate:'2026-02-29'}, {deliveryDate:null}, {weekly:101}
  ]){
   report.entries.paid={...paid,...changes};await set();
   const response=await call();
   assert.equal(response.status,'ready');
   assert.deepEqual(response.rows.map(r=>r.id),['active','paid'],JSON.stringify(changes));
   assert.equal(response.totals.reviewRequired,1);
  }
  report.entries.paid=paid;await set();
  const acl=(await db.query("select has_function_privilege('unrelated','public.pn2_load_weekly_scope_v2(text,integer,text)','execute') allowed")).rows[0];
  assert.equal(acl.allowed,false);
  doc.projects.pop();await set();assert.equal((await call()).status,'use-existing-loader');
  doc.projects.push({id:'paid',year:2569,funding:'DOH'});report.locked=true;await set();assert.equal((await call()).status,'use-existing-loader');
 }finally{await db.close();}
});
