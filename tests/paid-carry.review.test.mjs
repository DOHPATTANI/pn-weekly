import test from 'node:test';
import assert from 'node:assert/strict';
import * as Payment from '../app.js';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {pnMetricRendererFixture} from './fixtures/pn-metric-renderer.mjs';
import {isValidISODate, needsArchivePaymentDateRepair, openWeeklyLifecycle, paymentNote, validateDates, validateEntry} from '../src/data-rules.js';
import {weeklyPaidCarryCandidate,weeklyVerifiedPaidCarryIds,weeklyArchiveIssues,archivedWeeklyReport,weeklyUpdateQueueRows} from '../app.js';
const scope={reportId:'R',funding:'DOH',year:2569,revision:9};
const valid={actual:100,plan:100,weekly:0,deliveryDate:'2026-10-01',acceptanceDate:'2026-10-02',paymentDate:'2026-10-03',payment:'เบิกจ่ายแล้ว',confirmed:false};
const report={id:'R',end:'2026-10-12',entries:{p:valid},locked:false};
const proof={paidCarryVerification:{...scope,ids:['p']}};
test('valid proof matches strict revision, report, year, funding and local candidate',()=>{assert(weeklyPaidCarryCandidate(valid));assert.deepEqual([...weeklyVerifiedPaidCarryIds(proof,scope,report)],['p']);for(const patch of [{}, {paidCarryVerification:{...proof.paidCarryVerification,revision:8}}, {paidCarryVerification:{...proof.paidCarryVerification,funding:'PROVINCE'}}, {paidCarryVerification:{...proof.paidCarryVerification,ids:['p','p']}}, {paidCarryVerification:{...proof.paidCarryVerification,ids:['x']}}])assert.equal(weeklyVerifiedPaidCarryIds(patch,scope,report).size,0);assert.equal(weeklyVerifiedPaidCarryIds(proof,scope,{...report,locked:true}).size,0);});
test('paid rows never need repeat confirmation; incomplete paid rows still fail data checks',()=>{const s={projects:[{id:'p',contract:'QA'}],reports:[report],settings:{}};const prev={p:{actual:100}};assert.deepEqual(weeklyArchiveIssues(s,report,prev),[]);assert.deepEqual(weeklyArchiveIssues(s,report,prev,new Set(['p'])),[]);const saved=archivedWeeklyReport(s,'R',prev,new Set(['p']));assert.equal(saved.entries.p.confirmed,false);const incomplete={...report,entries:{p:{...valid,paymentDate:''}}};const issues=weeklyArchiveIssues(s,incomplete,prev,new Set(['p']));assert(issues.some(i=>i.kind==='dates'));assert(issues.every(i=>i.kind!=='confirmation'));});
test('receipt remains strict for queue visibility; repeat confirmation is independent',()=>{
 const groups={
  carry:valid,
  newPaid:{...valid,weekly:25},
  alreadyConfirmed:{...valid,confirmed:true},
  future:{...valid,paymentDate:'2026-10-13'},
  badOrder:{...valid,deliveryDate:'2026-10-05'},
  impossible:{...valid,paymentDate:'2026-02-30'},
  missing:{...valid,paymentDate:''},
  editedWithoutProof:{...valid,note:'ปรับหมายเหตุรอบนี้'},
 };
 const previous={carry:{actual:100},newPaid:{actual:75},alreadyConfirmed:{actual:100},future:{actual:100},badOrder:{actual:100},impossible:{actual:100},missing:{actual:100},editedWithoutProof:{actual:100}};
 const active={...report,entries:groups};
 const s={projects:Object.keys(groups).map(id=>({id,contract:id})),reports:[active],settings:{}};
 const ids=weeklyVerifiedPaidCarryIds({paidCarryVerification:{...scope,ids:['carry']}},scope,active);
 assert.deepEqual([...ids],['carry']);
 assert.equal(weeklyPaidCarryCandidate(groups.newPaid,active.end),true);
 for(const id of ['future','badOrder','impossible','missing']){
  assert.equal(weeklyPaidCarryCandidate(groups[id],active.end),false,id);
  assert.equal(weeklyVerifiedPaidCarryIds({paidCarryVerification:{...scope,ids:[id]}},scope,active).size,0,id);
 }
 const issues=weeklyArchiveIssues(s,active,previous,ids);
 assert.deepEqual(issues.filter(i=>i.kind==='confirmation').map(i=>i.projectId),[]);
 assert.deepEqual(issues.filter(i=>i.kind==='dates').map(i=>i.projectId),['badOrder','impossible','missing']);
 assert.throws(()=>archivedWeeklyReport(s,'R',previous,ids),/missing/);
 assert.equal(active.entries.carry.confirmed,false);
 const verified=weeklyVerifiedPaidCarryIds({paidCarryVerification:{...scope,ids:['carry','newPaid','alreadyConfirmed']}},scope,active);
 const rows=Object.keys(groups).map(id=>({p:{id},e:groups[id]}));
 assert.deepEqual(weeklyUpdateQueueRows(rows,verified).map(x=>x.p.id),['future','badOrder','impossible','missing','editedWithoutProof']);
 assert.strictEqual(weeklyUpdateQueueRows(rows,verified,true),rows);
 assert.strictEqual(weeklyUpdateQueueRows(rows,new Set()),rows);
 assert.equal(Object.keys(active.entries).length,8);
});
test('release shells opt in to the exact versioned paid proof and warm validation contracts',async()=>{
 for(const name of ['index.html','404.html']){
  const html=await readFile(new URL('../'+name,import.meta.url),'utf8');
  for(const [key,value] of [['pn-weekly-paid-carry','enabled'],['pn-weekly-revalidate','weekly-revalidate-v1']]){
   const tag='<meta name="'+key+'" content="'+value+'">';
   assert.equal(html.split(tag).length,2,name+' must contain one matching feature marker');
   assert.equal(html.split('name="'+key+'"').length,2,name+' must not contain a conflicting feature marker');
  }
 }
});

test('a settled correction synchronizes only fields the user changed',async()=>{
 const source=await readFile(new URL('../src/operations.js',import.meta.url),'utf8');
 const read=name=>{
  const start=source.indexOf('function '+name+'('),end=source.indexOf('\n}',start)+2;
  assert(start>=0&&end>start);
  return source.slice(start,end);
 };
 const calls=[],synced=(s,id,e,keys)=>calls.push({id,note:e.note,keys:[...keys]});
 const context={isValidISODate,needsArchivePaymentDateRepair,openWeeklyLifecycle,paymentNote,validateDates,validateEntry,syncContractDates:synced};
 const persist=runInNewContext("const PAID_OPEN_EDIT_KEYS=['plan','note','paymentDate','deliveryDate','acceptanceDate'];"+read('weeklyInlinePaidLocked')+"\n"+read('persistOpenPaidCorrection')+"\npersistOpenPaidCorrection;",context);
 const oldNote='Imported paid note preserved as-is';
 const active={...report,entries:{p:{...valid,note:oldNote}}},workspace={reports:[active]};
 persist(workspace,active,'p',{plan:99});
 assert.deepEqual(active.entries.p,{...valid,plan:99,note:oldNote});
 assert.deepEqual(calls,[]);
 persist(workspace,active,'p',{deliveryDate:'2026-09-30'});
 assert.equal(active.entries.p.note,oldNote);
 assert.deepEqual(calls.at(-1).keys,['deliveryDate']);
 persist(workspace,active,'p',{note:'My new note'});
 assert.equal(active.entries.p.note,paymentNote({...active.entries.p,note:'My new note'}));
 assert.deepEqual(calls.at(-1).keys,['note']);
 persist(workspace,active,'p',{paymentDate:'2026-10-08'});
 assert.match(active.entries.p.note,/My new note/);
 assert.deepEqual(calls.at(-1).keys,['note','paymentDate']);
});

test('month-only last installment keeps a temporary suggestion separate from an exact date',()=>{
 assert.equal(Payment.paymentDateReviewHint('12/2566'),'วันที่เสนอ 01/12/2566 · รอตรวจสอบวันที่');
 assert.equal(Payment.paymentDateReviewHint('ธ.ค. 2566'),'วันที่เสนอ 01/12/2566 · รอตรวจสอบวันที่');
 assert.equal(Payment.paymentDateReviewHint('2023-12','2023-12-01'),'');
 assert.equal(Payment.paymentDateReviewHint('2023-13'),'');
 assert.throws(()=>Payment.parseG3Date('12/2566'));
 assert.equal(Payment.parseG3Date('01/12/2566'),'2023-12-01');
});
test('month-only import cannot mark paid or overwrite the established date, while CSV can preserve an explicitly dated first day',()=>{
 const base={id:'pay-month',contract:'QA/2569',title:'Synthetic contract',year:2569,funding:'DOH',start:'2026-09-01',end:'2026-10-12',duration:42};
 const state=prior=>Payment.normalizeState({version:1,years:[2569],projects:[],reports:[],settings:{},contractRegistry:prior?[prior]:[]});
 const imported={...base,paymentMonth:'10/2569',payment:'เบิกจ่ายแล้ว',finalPaymentDate:''};
 const send=(s,r)=>{
  const rows=Payment.parseRegistryCSV(Payment.registryCSV([r]));
  const preview=Payment.previewRegistryImport(s,rows,2569,'DOH');
  assert.deepEqual(preview[0].errors,[]);
  return Payment.applyRegistryImport(s,preview,{0:'overwrite'}).state.contractRegistry[0];
 };
 const r=send(state(),imported);
 assert.equal(r.paymentMonth,'2026-10');
 assert.ok(!r.finalPaymentDate);
 assert.notEqual(r.payment,'เบิกจ่ายแล้ว');
 assert.doesNotMatch(Payment.registryCSV([r]),/2026-10-01/);
 const monthly=Payment.plannetExportRows(state(r),[r])[0];
 assert.equal(monthly.paymentMonth,'10/2569');
 assert.ok(!monthly.finalPaymentDate);
 const exact={...base,finalPaymentDate:'2026-10-01',deliveryDate:'2026-09-28',acceptanceDate:'2026-09-30'};
 const previously=send(state({...exact,payment:'เบิกจ่ายแล้ว'}),imported);
 assert.equal(previously.finalPaymentDate,'2026-10-01');
 assert.equal(previously.payment,'เบิกจ่ายแล้ว');
 const confirmed=send(state(),{...imported,...exact});
 assert.equal(confirmed.finalPaymentDate,'2026-10-01');
 assert.notEqual(confirmed.payment,'เบิกจ่ายแล้ว','CSV does not carry the paid flag');
 const raw=Payment.previewRegistryImport(state(),[imported],2569,'DOH');
 assert.equal(raw[0].record.payment,undefined,'month-only rows cannot carry an imported paid flag');
 raw[0].record.payment='เบิกจ่ายแล้ว';
 assert.notEqual(Payment.applyRegistryImport(state(),raw,{0:'overwrite'}).state.contractRegistry[0].payment,'เบิกจ่ายแล้ว','write path also rejects synthetic paid flag');
 const paidState=state({...exact,payment:'เบิกจ่ายแล้ว'});
 const attemptedDowngrade=Payment.previewRegistryImport(paidState,[{...imported,payment:'รอเบิกจ่าย'}],2569,'DOH');
 assert.equal(Payment.applyRegistryImport(paidState,attemptedDowngrade,{0:'overwrite'}).state.contractRegistry[0].payment,'เบิกจ่ายแล้ว','month-only data cannot downgrade a paid record');
});

test('explicit paid status includes all 43 verified rows without changing the default queue', async()=>{
 const {createWeeklyRenderers}=await import('../src/pages/weekly-table.js');
 const {createContractFilterIndex}=await import('../src/contract-filters.js');
 const rows=Array.from({length:44},(_,i)=>({p:{id:String(i),contract:'QA-'+String(i).padStart(2,'0'),title:'งานทดสอบ'},e:i<43?{...valid,confirmed:i<10}:{actual:1,payment:'รอส่งมอบงาน'}}));
 const ids=new Set(rows.slice(0,43).map(x=>x.p.id));
 const idx=createContractFilterIndex({stage:row=>Payment.deriveContractStage(row,'2026-10-12')});
 let dashboardStage='all',query='',page=1,shownReport;
 const label=()=>'',byOrder=(a,b)=>Number(a.p.id)-Number(b.p.id);
 const render=createWeeklyRenderers(()=>({
  ...Payment,...pnMetricRendererFixture(Payment.miniIcon),activePaidCarryIds:()=>ids,noPaidCarry:new Set(),dashboardStage,weeklyPaidShowAllReport:shownReport,selected:'R',
  sortTableRecords:x=>x,sortRows:byOrder,weeklySort:{},tableSize:()=>10,getPage:()=>page,setPage:v=>{page=v;},esc:String,query,
  state:{contractRegistry:[],workTypes:[]},report:()=>report,reportRowsMatching:(items,{omitStatus=false}={})=>items.filter(row=>idx.matches(row,{status:omitStatus?'all':dashboardStage,query})),
  weeklyExpired:()=>false,sortHead:label,weeklyInlinePaidLocked:()=>false,miniIcon:label,renderIconAction:label,renderWeeklyPersonPrefix:label,renderPnStatusIcon:label
 }));
 assert.match(render.summary(rows),/เบิกจ่ายแล้ว 43 สัญญา/);
 assert.match(render.table(rows,true),/data-id="43"/);
 assert.doesNotMatch(render.table(rows,true),/data-id="0"/);
 dashboardStage='paid';
 assert.match(render.table(rows,true),/แสดง 1–10 จาก 43 รายการ/);
 assert.doesNotMatch(render.table(rows,true),/data-id="43"/);
 page=5;assert.match(render.table(rows,true),/แสดง 41–43 จาก 43 รายการ/);
 query='QA-42';page=1;assert.match(render.table(rows,true),/data-id="42"/);
 dashboardStage='all';query='';assert.doesNotMatch(render.table(rows,true),/data-id="42"/);
 shownReport='R';assert.match(render.table(rows,true),/แสดง 1–10 จาก 44 รายการ/);
});
