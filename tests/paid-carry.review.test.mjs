import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {isValidISODate, needsArchivePaymentDateRepair, openWeeklyLifecycle, paymentNote, validateDates, validateEntry} from '../src/data-rules.js';
import {weeklyPaidCarryCandidate,weeklyVerifiedPaidCarryIds,weeklyArchiveIssues,archivedWeeklyReport,weeklyUpdateQueueRows} from '../app.js';
const scope={reportId:'R',funding:'DOH',year:2569,revision:9};
const valid={actual:100,plan:100,weekly:0,deliveryDate:'2026-10-01',acceptanceDate:'2026-10-02',paymentDate:'2026-10-03',payment:'เบิกจ่ายแล้ว',confirmed:false};
const report={id:'R',end:'2026-10-12',entries:{p:valid},locked:false};
const proof={paidCarryVerification:{...scope,ids:['p']}};
test('valid proof matches strict revision, report, year, funding and local candidate',()=>{assert(weeklyPaidCarryCandidate(valid));assert.deepEqual([...weeklyVerifiedPaidCarryIds(proof,scope,report)],['p']);for(const patch of [{}, {paidCarryVerification:{...proof.paidCarryVerification,revision:8}}, {paidCarryVerification:{...proof.paidCarryVerification,funding:'PROVINCE'}}, {paidCarryVerification:{...proof.paidCarryVerification,ids:['p','p']}}, {paidCarryVerification:{...proof.paidCarryVerification,ids:['x']}}])assert.equal(weeklyVerifiedPaidCarryIds(patch,scope,report).size,0);assert.equal(weeklyVerifiedPaidCarryIds(proof,scope,{...report,locked:true}).size,0);});
test('archive proof changes confirmation validation only; incomplete paid rows still block',()=>{const s={projects:[{id:'p',contract:'QA'}],reports:[report],settings:{}};const prev={p:{actual:100}};assert.equal(weeklyArchiveIssues(s,report,prev).some(i=>i.kind==='confirmation'),true);assert.deepEqual(weeklyArchiveIssues(s,report,prev,new Set(['p'])),[]);const saved=archivedWeeklyReport(s,'R',prev,new Set(['p']));assert.equal(saved.entries.p.confirmed,false);const incomplete={...report,entries:{p:{...valid,paymentDate:''}}};const issues=weeklyArchiveIssues(s,incomplete,prev,new Set(['p']));assert(issues.some(i=>i.kind==='dates'));assert(issues.some(i=>i.kind==='confirmation'));});
test('wrong dates, out-of-period paid, and no receipt remain pending; saved current-week completion may qualify',()=>{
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
 assert.deepEqual(issues.filter(i=>i.kind==='confirmation').map(i=>i.projectId),['newPaid','future','badOrder','impossible','missing','editedWithoutProof']);
 assert.deepEqual(issues.filter(i=>i.kind==='dates').map(i=>i.projectId),['badOrder','impossible','missing']);
 assert.throws(()=>archivedWeeklyReport(s,'R',previous,ids),/newPaid/);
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
