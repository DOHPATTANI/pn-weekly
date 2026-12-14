
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
import {applyWorkCodeCatalog,archivedWeeklyReport,createReport,normalizeState} from '../app.js';

test('anon archive matches unpaid-review rules without a paid receipt',async()=>{
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  const save=(payload,revision)=>db.transaction(async tx=>{
   await tx.exec('set local role anon');
   return (await tx.query('select public.pn2_save_workspace($1::jsonb,$2::bigint) as record',[JSON.stringify(payload),revision])).rows[0].record;
  });
  const projects=['QA-PAID','QA-UNPAID'].map(id=>({id,contract:id,title:'Synthetic review '+id,year:2569,funding:'DOH',category:'QA',start:'2026-01-01',end:'2026-12-31',duration:365,amount:100,extensions:[],contractor:'QA',supervisor:'QA'}));
  const state=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects,reports:[],categories:[{id:'QA',name:'Synthetic'}],settings:{},audit:[]}));
  const report=createReport(state,{start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19'},2569,'DOH');
  Object.assign(report.entries['QA-PAID'],{actual:100,plan:100,weekly:100,confirmed:false,payment:'เบิกจ่ายแล้ว',deliveryDate:'2026-10-13',acceptanceDate:'2026-10-15',paymentDate:'2026-10-16'});
  Object.assign(report.entries['QA-UNPAID'],{actual:15,plan:50,weekly:15,confirmed:false,payment:'รอส่งมอบงาน'});
  state.reports=[report];
  const loaded=await save(state,0);
  const revision=loaded.revision;
  const proposed={...state,reports:[{...structuredClone(report),locked:true,snapshots:Object.fromEntries(state.projects.map(p=>[p.id,p]))}]};
  await assert.rejects(save(proposed,revision),/ต้องยืนยันทุกโครงการที่ยังไม่เบิกจ่าย/);
  report.entries['QA-UNPAID'].confirmed=true;
  const next=archivedWeeklyReport(state,report.id);
  assert.equal(next.entries['QA-PAID'].confirmed,false);
  const bad=structuredClone(next);bad.entries['QA-PAID'].paymentDate='';
  await assert.rejects(save({...state,reports:[bad]},revision),/เบิกจ่าย|วันที่/);
  const saved=await save({...state,reports:[next]},revision);
  assert.equal(saved.revision,revision+1);
  const {rows}=await db.query('select contract_id,confirmed,payment_status from public.pn2_entries where report_id=$1 order by contract_id',[report.id]);
  assert.deepEqual(rows.map(r=>[r.contract_id,r.confirmed,r.payment_status]),[['QA-PAID',false,'เบิกจ่ายแล้ว'],['QA-UNPAID',true,'รอส่งมอบงาน']]);
  const amend=(patch,rev)=>db.transaction(async tx=>{
   await tx.exec('set local role anon');
   return (await tx.query('select public.pn2_amend_report($1::text,$2::jsonb,$3::bigint) as record',[report.id,JSON.stringify(patch),rev])).rows[0].record;
  });
  await assert.rejects(amend({'QA-PAID':{confirmed:true}},saved.revision),/ช่องแก้ไขไม่ถูกต้อง/);
  const reversed=await amend({'QA-PAID':{payment:'รอเบิกจ่าย',paymentDate:''}},saved.revision);
  assert.equal(reversed.revision,saved.revision+1);
  const amended=(await db.query('select contract_id,confirmed,payment_status from public.pn2_entries where report_id=$1 order by contract_id',[report.id])).rows;
  assert.deepEqual(amended.map(r=>[r.contract_id,r.confirmed,r.payment_status]),[['QA-PAID',true,'รอเบิกจ่าย'],['QA-UNPAID',true,'รอส่งมอบงาน']]);
  const second=await amend({'QA-PAID':{note:'Synthetic later correction'}},reversed.revision);
  assert.equal(second.revision,reversed.revision+1);
 }finally{await db.close();}
});

test('scoped guard keeps line endings, settings, grants and idempotence',async()=>{
 const db=await createPGliteSupabaseFixture(),migration='20261214124900_weekly_archive_skip_paid_repeat_review.sql';
 try{
  await installPGliteSupabaseFixture(db);
  const schema=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
  const [baseline,upgrade]=schema.split('-- Source: '+migration);
  assert( baseline && upgrade, 'migration must be ordered in the generated schema');
  await db.exec(baseline);
  const signatures=['public.pn2_save_workspace(jsonb,bigint)','public.pn2_amend_report(text,jsonb,bigint)'];
  const snapshot=async signature=>(await db.query('select pg_get_functiondef(oid) as def, prosrc, proowner, proacl::text as acl, proconfig::text as config from pg_proc where oid=$1::regprocedure',[signature])).rows[0];
  const before=[];
  for(const signature of signatures){
   const row=await snapshot(signature);
   await db.exec(row.def.replace(/\r?\n/g,'\r\n'));
   before.push(await snapshot(signature));
  }
  const sql=await readFile(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8');
  await db.exec(sql);const applied=await Promise.all(signatures.map(snapshot));
  await db.exec(sql);const repeated=await Promise.all(signatures.map(snapshot));
  assert.deepEqual(repeated,applied);
  for(let i=0;i<signatures.length;i++){
   for(const key of ['proowner','acl','config'])assert.deepEqual(applied[i][key],before[i][key]);
   assert.match(applied[i].prosrc,/\r\n/);
  }
 }finally{await db.close();}
});
