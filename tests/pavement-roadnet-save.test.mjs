import test from 'node:test';
import assert from 'node:assert/strict';
import {pnSavePavementOnce} from '../src/pavement-roadnet-dialog.js';
import {makeLedgerSaveSession} from '../src/ledger-review.js';

const payload={kind:'manual',dataset:'pavement',action:'form-review',sectionId:'fixture'};
const ready={reviewToken:'fixture',rows:[{status:'changed'}]};
test('one manual submit saves the validated result exactly once',async()=>{
 const calls=[];
 const session=makeLedgerSaveSession(async (action,value)=>{
  calls.push([action,value]);
  return action==='review'?ready:{status:'saved'};
 });
 assert.deepEqual(await pnSavePavementOnce(session,payload),{status:'saved'});
 assert.deepEqual(calls,[['review',payload],['confirm',{reviewToken:'fixture'}]]);
});
test('manual save does not write if validation conflicts',async()=>{
 const calls=[];
 const session=makeLedgerSaveSession(async action=>{
  calls.push(action);
  return {rows:[{status:'conflict',reason:'ช่วง กม. ไม่ถูกต้อง'}]};
 });
 await assert.rejects(pnSavePavementOnce(session,payload),/ช่วง กม. ไม่ถูกต้อง/);
 assert.deepEqual(calls,['review']);
});
test('manual save does not automatically resubmit a stale write',async()=>{
 const calls=[];
 const session=makeLedgerSaveSession(async action=>{
  calls.push(action);
  return action==='review'?ready:{status:'stale'};
 });
 await assert.rejects(pnSavePavementOnce(session,payload),/รายการมีการเปลี่ยนแปลง/);
 assert.deepEqual(calls,['review','confirm','review']);
});
