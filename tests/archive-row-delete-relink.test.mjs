import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeState, reportLinkAudit, fillMissingReportContracts } from '../app.js';
const registry=[
 {id:'registry-a',projectId:'entry-a',contract:'SAME-NUMBER'},
 {id:'registry-b',projectId:'entry-b',contract:'SAME-NUMBER'},
 {id:'registry-new',contract:'NEW-REAL'}
].map(row=>({...row,title:'Synthetic',year:2569,funding:'DOH',start:'2026-01-01',end:'2026-12-31',duration:365}));
const archived={id:'arch-a',locked:true,year:2569,funding:'DOH',start:'2026-12-01',end:'2026-12-07',
 entries:{},snapshots:{},_archiveRemovedEntryIds:['entry-a','PN-registry-new']};
function fixture(){
 return normalizeState({
  version:1,revision:1,projects:[],reports:[structuredClone(archived)],years:[2569],contractors:[],
  contractRegistry:structuredClone(registry),settings:{}
 });
}
test('relink skips only exact removed entry ids of this archived report, not matching contract numbers',()=>{
 const s=fixture(),[r]=s.reports;
 assert.deepEqual(reportLinkAudit(s,r).missing.map(row=>row.id),['registry-b']);
 assert.equal(fillMissingReportContracts(s,r.id,{automatic:true}),1);
 assert.deepEqual(Object.keys(r.entries),['entry-b']);
 assert.deepEqual(Object.keys(r.snapshots),['entry-b']);
 assert.deepEqual(r._archiveRemovedEntryIds,['entry-a','PN-registry-new']);
 assert.equal(s.contractRegistry.length,3);
});
test('ordinary closed report, draft, and malformed marker keep baseline automatic link eligibility',()=>{
 for(const sample of [
  {...archived,id:'other-archive',_archiveRemovedEntryIds:undefined},
  {...archived,id:'draft',locked:false},
  {...archived,id:'bad-marker',_archiveRemovedEntryIds:'entry-a'}
 ]){
  assert.deepEqual(reportLinkAudit(fixture(),sample).missing.map(row=>row.id),
   ['registry-a','registry-b','registry-new']);
 }
});

test('a proven registry ID blocks a removed row from returning under a new project alias only in that archive',()=>{
 const s=fixture(),[r]=s.reports;
 r._archiveRemovedRegistryIds=['registry-a'];
 s.contractRegistry.find(x=>x.id==='registry-a').projectId='changed-project-alias';
 assert.deepEqual(reportLinkAudit(s,r).missing.map(row=>row.id),['registry-b']);
 assert.deepEqual(reportLinkAudit(s,{...r,id:'other-week',_archiveRemovedEntryIds:[],_archiveRemovedRegistryIds:[]}).missing.map(row=>row.id),['registry-a','registry-b','registry-new']);
 assert.deepEqual(reportLinkAudit(s,{...r,locked:false}).missing.map(row=>row.id),['registry-a','registry-b','registry-new']);
 assert.equal(fillMissingReportContracts(s,r.id,{automatic:true}),1);
 assert.deepEqual(Object.keys(r.entries),['entry-b']);
});