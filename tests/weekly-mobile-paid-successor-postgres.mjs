import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {applyWorkCodeCatalog,normalizeState} from '../app.js';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';

const pid='QA-SAME',other='QA-OTHER';
const person=id=>({id,contract:id,title:'Synthetic '+id,year:2569,funding:'DOH',category:'QA',start:'2026-01-01',end:'2026-12-31',duration:365,amount:100,extensions:[],contractor:'QA',supervisor:'QA'});
const entry=(actual,weekly,paid=false)=>({plan:actual,weekly,actual,confirmed:true,note:'',payment:paid?'เบิกจ่ายแล้ว':'รอส่งมอบงาน',
 deliveryDate:paid?'2026-10-05':'',acceptanceDate:paid?'2026-10-06':'',paymentDate:paid?'2026-10-07':''});
const date=(week,offset=0)=>new Date(Date.UTC(2026,9,5+7*week+offset)).toISOString().slice(0,10);
const week=(id,day,entries,funding='DOH')=>({id,title:'Synthetic '+id,year:2569,funding,start:date(day,-6),end:date(day),reference:date(day),locked:true,imported:false,lockedAt:date(day)+'T05:00:00Z',entries,
 snapshots:Object.fromEntries(Object.keys(entries).map(id=>[id,person(id)]))});
const fixtures=(markPaid=true)=>{
 const oldest=week('target',0,{[pid]:entry(40,40)});
 const protectedRow=week('later',1,{[pid]:entry(markPaid?100:60,markPaid?60:20)});
 const unrelated=week('different-contract',2,{[other]:entry(100,100,true)});
 const fillers=Array.from({length:7},(_,i)=>week('recent-'+i,3+i,{[other]:entry(100,0,true)}));
 if(markPaid)protectedRow.entries[pid]=entry(100,60,true);
 const data=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[person(pid),person(other)],reports:[oldest,protectedRow,unrelated,...fillers],categories:[{id:'QA',name:'Synthetic'}],settings:{},audit:[]}));
 for(const report of data.reports)report.snapshots=Object.fromEntries(Object.keys(report.entries).map(key=>[key,structuredClone(data.projects.find(p=>p.id===key))]));
 return data;
};

async function scenario(data,callback){
 const db=await createPGliteSupabaseFixture();
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  const anon=async (sql,params=[])=>db.transaction(async tx=>{
   await tx.exec('SET LOCAL ROLE anon');
   return (await tx.query(sql,params)).rows[0].value;
  });
  // Use the exact repository save operation to seed reports and their normal projections.
  const rev=(await anon('select public.pn2_save_workspace($1::jsonb,0) as value',[JSON.stringify(data)])).revision;
  const save=(patch,revision=rev,id='target')=>anon('select public.pn2_weekly_mobile_archive_progress_v1($1,$2::jsonb,$3) as value',[id,JSON.stringify({[pid]:patch}),revision]);
  const snapshot=async()=> (await db.query(`select
   (select jsonb_build_object('revision',revision,'document',document) from public.pn2_workspaces) workspace,
   (select jsonb_agg(to_jsonb(e) order by e.report_id,e.contract_id) from public.pn2_entries e) entries,
   (select jsonb_agg(to_jsonb(a) order by a.report_id,a.id) from public.pn2_report_amendments a) amendments`)).rows[0];
  await callback({db,rev,anon,save,snapshot});
 }finally{await db.close();}
}

test('authoritative hidden paid successor blocks the entire transaction; plan-only and legacy retain their contracts',async()=>{
 await scenario(fixtures(),async({anon,save,snapshot,rev})=>{
  const capability=await anon('select public.pn2_load_weekly_mobile_archive_progress_v1() as value');
  assert.equal(capability.preservesPaidSuccessors,true);
  const scope=await anon("select public.pn2_load_screen('DOH',2569,'target') as value");
  assert.equal(scope.reports.find(r=>r.id==='later').entries[pid],undefined);
  const before=await snapshot();
  await assert.rejects(save({plan:51,weekly:41}),/เปลี่ยนเปอร์เซ็นต์ของสัปดาห์ที่เบิกจ่ายแล้ว/);
  assert.deepEqual(await snapshot(),before);
  await assert.rejects(save({plan:51},rev+10),/เปิด|โหลดล่าสุด/);
  assert.deepEqual(await snapshot(),before);
  await assert.rejects(save({weekly:40}),/ไม่มีข้อมูลเปลี่ยนแปลง/);
  assert.deepEqual(await snapshot(),before);
  const success=await save({plan:51});
  assert.equal(success.revision,rev+1);
  const next=await snapshot();
  assert.equal(next.workspace.document.reports.find(r=>r.id==='later').entries[pid].weekly,60);
  assert.equal(next.workspace.document.reports.find(r=>r.id==='target').entries[pid].plan,51);
  const legacy=await anon("select public.pn2_amend_report_delta('target',$1::jsonb,$2) as value",[JSON.stringify({[pid]:{weekly:41}}),rev+1]);
  assert.equal(legacy.revision,rev+2);
  const after=await snapshot();
  assert.equal(after.workspace.document.reports.find(r=>r.id==='later').entries[pid].weekly,59);
 });
});
test('scope and paid status are authoritative; unrelated paid projects never block an unpaid successor',async()=>{
 await scenario(fixtures(false),async({save,snapshot,rev})=>{
  const success=await save({weekly:41});
  assert.equal(success.revision,rev+1);
  const after=await snapshot();
  assert.equal(after.workspace.document.reports.find(r=>r.id==='later').entries[pid].weekly,19);
  assert.equal(after.workspace.document.reports.find(r=>r.id==='different-contract').entries[other].weekly,100);
 });
});
test('cross-funding paid occurrence and legacy paid status without date are protected',async()=>{
 await scenario(fixtures(),async({db,save,snapshot})=>{
  // Legacy imported occurrence in another funding scope and without a payment date.
  // Seed only this unsupported historical combination directly in the disposable fixture.
  await db.exec(`update public.pn2_workspaces set document=jsonb_set(document,'{reports}',
   (select jsonb_agg(case when r->>'id'='later' then jsonb_set(r,'{entries,QA-SAME,paymentDate}','""')||
    jsonb_build_object('funding','PROVINCE','imported',true) else r end order by ord)
    from jsonb_array_elements(document->'reports') with ordinality t(r,ord)))`);
  const before=await snapshot();
  await assert.rejects(save({weekly:41}),/เปลี่ยนเปอร์เซ็นต์ของสัปดาห์ที่เบิกจ่ายแล้ว/);
  assert.deepEqual(await snapshot(),before);
 });
});

test('current QuickEdit allows ongoing/expired work and rejects complete, paid and stale writes',async()=>{
 const data=fixtures(false);
 const report=week('open',11,{[pid]:entry(60,0),[other]:entry(100,0,true)});
 report.locked=false;report.snapshots={};report.lockedAt=null;
 data.projects.find(p=>p.id===pid).end='2026-11-30';
 for(const r of data.reports)if(r.snapshots[pid])r.snapshots[pid].end='2026-11-30';
 data.reports.push(report);
 await scenario(data,async({anon,rev,snapshot})=>{
  const scope=await anon("select public.pn2_load_screen('DOH',2569,'open') as value");
  const base=scope.reports.find(r=>r.id==='open'),before=await snapshot();
  const single=(id,row,revision)=>anon("select public.pn2_weekly_mobile_current_progress_v1('open',$1,$2::jsonb,'{}',$3,'Synthetic single') as value",[id,JSON.stringify(row),revision]);
  await assert.rejects(single(other,{...base.entries[other],plan:99},rev),/แก้ผลงานได้เฉพาะ/);
  await assert.rejects(single(pid,{...base.entries[pid],plan:62},rev-1),/ข้อมูลถูกแก้ไข/);
  assert.deepEqual(await snapshot(),before);
  assert.equal((await single(pid,{...base.entries[pid],plan:62},rev)).revision,rev+1);
 });
});
