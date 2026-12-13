import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {weeklyPaidCarryCandidate,weeklyVerifiedPaidCarryIds,weeklyArchiveIssues,archivedWeeklyReport} from '../app.js';
const scope={reportId:'R',funding:'DOH',year:2569,revision:9};
const valid={actual:100,plan:100,weekly:0,deliveryDate:'2026-10-01',acceptanceDate:'2026-10-02',paymentDate:'2026-10-03',payment:'เบิกจ่ายแล้ว',confirmed:false};
const report={id:'R',entries:{p:valid},locked:false};
const proof={paidCarryVerification:{...scope,ids:['p']}};
test('valid proof matches strict revision, report, year, funding and local candidate',()=>{assert(weeklyPaidCarryCandidate(valid));assert.deepEqual([...weeklyVerifiedPaidCarryIds(proof,scope,report)],['p']);for(const patch of [{}, {paidCarryVerification:{...proof.paidCarryVerification,revision:8}}, {paidCarryVerification:{...proof.paidCarryVerification,funding:'PROVINCE'}}, {paidCarryVerification:{...proof.paidCarryVerification,ids:['p','p']}}, {paidCarryVerification:{...proof.paidCarryVerification,ids:['x']}}])assert.equal(weeklyVerifiedPaidCarryIds(patch,scope,report).size,0);assert.equal(weeklyVerifiedPaidCarryIds(proof,scope,{...report,locked:true}).size,0);});
test('archive proof changes confirmation validation only; incomplete paid rows still block',()=>{const s={projects:[{id:'p',contract:'QA'}],reports:[report],settings:{}};const prev={p:{actual:100}};assert.equal(weeklyArchiveIssues(s,report,prev).some(i=>i.kind==='confirmation'),true);assert.deepEqual(weeklyArchiveIssues(s,report,prev,new Set(['p'])),[]);const saved=archivedWeeklyReport(s,'R',prev,new Set(['p']));assert.equal(saved.entries.p.confirmed,false);const incomplete={...report,entries:{p:{...valid,paymentDate:''}}};const issues=weeklyArchiveIssues(s,incomplete,prev,new Set(['p']));assert(issues.some(i=>i.kind==='dates'));assert(issues.some(i=>i.kind==='confirmation'));});
test('completed rows from this week, wrong dates, and unverified carry never bypass confirmation',()=>{
 const groups={
  carry:valid,
  newPaid:{...valid,weekly:25},
  badOrder:{...valid,deliveryDate:'2026-10-05'},
  impossible:{...valid,paymentDate:'2026-02-30'},
  missing:{...valid,paymentDate:''},
  editedWithoutProof:{...valid,note:'ปรับหมายเหตุรอบนี้'},
 };
 const previous={carry:{actual:100},newPaid:{actual:75},badOrder:{actual:100},impossible:{actual:100},missing:{actual:100},editedWithoutProof:{actual:100}};
 const active={...report,entries:groups};
 const s={projects:Object.keys(groups).map(id=>({id,contract:id})),reports:[active],settings:{}};
 const ids=weeklyVerifiedPaidCarryIds({paidCarryVerification:{...scope,ids:['carry']}},scope,active);
 assert.deepEqual([...ids],['carry']);
 for(const id of ['newPaid','badOrder','impossible','missing']){
  assert.equal(weeklyPaidCarryCandidate(groups[id]),false,id);
  assert.equal(weeklyVerifiedPaidCarryIds({paidCarryVerification:{...scope,ids:[id]}},scope,active).size,0,id);
 }
 const issues=weeklyArchiveIssues(s,active,previous,ids);
 assert.deepEqual(issues.filter(i=>i.kind==='confirmation').map(i=>i.projectId),['newPaid','badOrder','impossible','missing','editedWithoutProof']);
 assert.deepEqual(issues.filter(i=>i.kind==='dates').map(i=>i.projectId),['badOrder','impossible','missing']);
 assert.throws(()=>archivedWeeklyReport(s,'R',previous,ids),/newPaid/);
 assert.equal(active.entries.carry.confirmed,false);
});
test('production HTML does not opt in to paid-carry review',async()=>{
 for(const name of ['index.html','404.html']){
  const html=await readFile(new URL('../'+name,import.meta.url),'utf8');
  assert.doesNotMatch(html,/<meta\b[^>]*\bname\s*=\s*["']pn-weekly-paid-carry["'][^>]*>/i,name);
 }
});
