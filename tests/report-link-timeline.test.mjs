import assert from 'node:assert/strict';
import test from 'node:test';
import * as A from '../app.js';
const make=(id)=>({id,contract:id+'/2569',title:id,year:2569,funding:'DOH',start:'2026-01-01',end:'2026-12-31',originalEnd:'2026-12-31',duration:365,extensions:[],contractor:'Test firm',extras:{}});
for(const locked of [false,true])test('report links preserve existing history, locked='+locked,()=>{
 const control=make('QA-CONTROL'),candidate=make('QA-NEW');
 const s=A.normalizeState({version:1,years:[2569],projects:[control,candidate],settings:{},reports:[],audit:[],importHistory:[]});
 const report={id:'QA-SAMPLE',year:2569,funding:'DOH',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12',locked,
  amendedVersion:1,entries:{'QA-CONTROL':{plan:20,actual:10,weekly:10,confirmed:true}},snapshots:locked?{'QA-CONTROL':A.clone(control)}:{}};
 s.reports.push(report);
 const target=s.contractRegistry.find(r=>r.contract===candidate.contract);
 const initial=A.clone(report),initialEntry=A.clone(report.entries['QA-CONTROL']);
 assert.deepEqual(A.reportLinkAudit(s,report).missing.map(r=>r.id),[target.id]);
 if(locked){
  assert.throws(()=>A.fillMissingReportContracts(s,report.id),/./);
  assert.deepEqual(report,initial);
 }
 const manualControl=A.clone(s),manual=()=>A.fillMissingReportContracts(manualControl,report.id);
 if(!locked){assert.equal(manual(),1);assert.equal(manualControl.reports[0].amendedVersion,1);}
 assert.equal(A.fillMissingReportContracts(s,report.id,{automatic:true}),1);
 const currentProject=target.projectId;
 assert.equal(report.entries[currentProject].confirmed,false);
 assert.deepEqual(report.entries['QA-CONTROL'],initialEntry);
 assert.equal(report.amendedVersion,locked?2:1);
 assert.equal(Boolean(report.snapshots[currentProject]),locked);
 assert.equal(Boolean(report.modifiedAt),locked);
 assert.deepEqual(A.reportLinkAudit(s,report).missing,[]);
 assert.equal(A.fillMissingReportContracts(s,report.id,{automatic:true}),0);
 assert.equal(report.amendedVersion,locked?2:1);
 const saved=A.clone(report);
 assert.equal(A.deleteRegistryRecord(s,target.id),'retained-history');
 assert(s.contractRegistry.find(r=>r.id===target.id).deletedAt);
 assert.deepEqual(report,saved);
 assert.equal(A.fillMissingReportContracts(s,report.id,{automatic:true}),0);
});
