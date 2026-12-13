import assert from 'node:assert/strict';
import test from 'node:test';
import { verifiedArchiveRowDeletion, archiveRowDeletionAcknowledged } from '../app.js';

const report={id:'closed-week',locked:true,start:'2026-11-24',end:'2026-11-30',
 entries:{target:{},kept:{}},snapshots:{target:{contract:'FROZEN-12'},kept:{contract:'OTHER-13'}}};
const grant={version:1,reportId:report.id,revision:11};
const detail={revision:11,report,archiveRowDeletion:grant};
const target={reportId:report.id,entryId:'target',revision:11,contract:'FROZEN-12',title:report.id,start:report.start,end:report.end};
test('archive deletion requires a positively matched locked detail revision and frozen contract',()=>{
 assert.deepEqual(verifiedArchiveRowDeletion(detail,report.id,'target',11),target);
 for(const d of [{...detail,archiveRowDeletion:undefined},{...detail,revision:12},
  {...detail,archiveRowDeletion:{...grant,version:0}},{...detail,archiveRowDeletion:{...grant,reportId:'other'}},
  {...detail,archiveRowDeletion:{...grant,revision:12}},{...detail,report:{...report,locked:false}},
  {...detail,report:{...report,snapshots:{}}},{...detail,report:{...report,entries:{}}}]){
  assert.equal(verifiedArchiveRowDeletion(d,report.id,'target',11),null);
 }
 assert.equal(verifiedArchiveRowDeletion(detail,'wrong-week','target',11),null);
 assert.equal(verifiedArchiveRowDeletion(detail,report.id,'unknown',11),null);
});
test('a success envelope must acknowledge only this report, this entry, and an advanced revision',()=>{
 const good={...grant,entryId:'target',revision:12};
 assert.equal(archiveRowDeletionAcknowledged({archiveRowDeletion:good},target),true);
 for(const bad of [{...good,entryId:'kept'},{...good,reportId:'wrong-week'},{...good,revision:11},{...good,revision:'12'},{...good,version:2},null]){
  assert.equal(archiveRowDeletionAcknowledged({archiveRowDeletion:bad},target),false);
 }
});
