import test from 'node:test';
import assert from 'node:assert/strict';
import {makeOwnerLedgerSaveSession} from '../src/ledger-review.js';
for(const dataset of ['pavement','row']) test(dataset+' uses the same old handler and does not save unreviewed changes',async()=>{
 const calls=[];
 const session=makeOwnerLedgerSaveSession(async(action,payload)=>{
  calls.push([action,payload]);
  return action==='review'?{reviewToken:'fixture-approved',rows:[{status:'changed'}]}:{status:'saved'};
 });
 const input={kind:'manual',dataset,sectionId:'test-0201',segmentId:'fixture-record',action:'review',patch:{note:'fixture value'}};
 await assert.rejects(()=>session.confirm(1),/ตรวจไฟล์/);
 assert.equal(calls.length,0);
 const preview=await session.preview(input);
 assert.deepEqual(calls,[['review',input]]);
 assert.equal(preview.canConfirm,true);
 const saved=await session.confirm(preview.id);
 assert.equal(saved.status,'saved');
 assert.deepEqual(calls[1],['confirm',{reviewToken:'fixture-approved'}]);
 await assert.rejects(()=>session.confirm(preview.id),/ตรวจไฟล์/);
});
test('duplicates are never submitted to the old writer',async()=>{
 const calls=[];
 const session=makeOwnerLedgerSaveSession(async action=>{calls.push(action);return {rows:[{status:'unchanged'}]};});
 const draft=await session.preview({kind:'row_csv'});
 assert.equal(draft.canConfirm,false);
 await assert.rejects(()=>session.confirm(draft.id));
 assert.deepEqual(calls,['review']);
});
