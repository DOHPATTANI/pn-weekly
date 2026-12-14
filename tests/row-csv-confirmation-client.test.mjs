import test from 'node:test';
import assert from 'node:assert/strict';
import {createRowCsvConfirmation} from '../src/row-csv-confirmation.js';
const protocol='pn-weekly/row-geometry-confirm-v1';
const scope={routeId:'A',sectionId:'B'};
const stage={protocol,scope,previewId:'deadbeef-0000-4000-8000-000000000001',snapshotHash:'a'.repeat(64),rows:[
 {rowNumber:2,status:'insert'},{rowNumber:3,status:'replace',previousRange:{}},{rowNumber:4,status:'unchanged'}
]};
function setup(transport={}){
 const requests=[];
 const session=createRowCsvConfirmation({capability:{protocol,enabled:true},stage:async()=>structuredClone(stage),
  commit:async cmd=>{requests.push(cmd);return {...cmd,scope,protocol,status:'committed'};},...transport});
 return {session,requests};
}
test('no stage or commit without positively negotiated capability',async()=>{
 const {session,requests}=setup({capability:null,stage:()=>assert.fail('unexpected network')});
 assert.equal(session.enabled(),false);
 await assert.rejects(session.preview('CSV',scope),/ยังไม่รองรับ/);
 await assert.rejects(session.confirm(stage.previewId,[2],[]),/ยังไม่รองรับ/);
 assert.equal(requests.length,0);
});
test('confirm sends only frozen token, hash and validated row-number sets exactly once',async()=>{
 const {session,requests}=setup();const dto=await session.preview('CSV',scope);
 dto.rows[2].status='insert';dto.snapshotHash='b'.repeat(64);
 await assert.rejects(session.confirm(dto.previewId,[4],[]),/กรุณาตรวจ/);
 await assert.rejects(session.confirm(dto.previewId,[3],[]),/กรุณาตรวจ/);
 const [result,duplicate]=await Promise.allSettled([session.confirm(dto.previewId,[2,3],[3]),session.confirm(dto.previewId,[2,3],[3])]);
 assert.equal(result.value.status,'committed');assert.equal(duplicate.status,'rejected');
 assert.deepEqual(requests,[{previewId:stage.previewId,snapshotHash:stage.snapshotHash,selectedRows:[2,3],remapRows:[3]}]);
});
test('late preview cannot overwrite newer intent, and clearing invalidates approval',async()=>{
 let release,calls=0;
 const {session}=setup({stage:async()=>++calls===1?new Promise(ok=>{release=ok;}):stage});
 const pending=session.preview('old',scope);await session.preview('new',scope);release(stage);
 await assert.rejects(pending,/แทนที่/);session.clear();
 await assert.rejects(session.confirm(stage.previewId,[2],[]),/หมดอายุ/);
});
test('mismatched stage scope, empty reviews, malformed row ids fail safely',async()=>{
 for(const dto of [{...stage,scope:{...scope,sectionId:'other'}},{...stage,rows:[{rowNumber:0}]}]){
  const {session}=setup({stage:async()=>dto});
  await assert.rejects(session.preview('CSV',scope),/ตรวจสอบ/);
 }
});
test('stale or ambiguous result consumes client proof and cannot cause fallback or retry',async()=>{
 for(const receipt of [{status:'stale'},{status:'committed',previewId:stage.previewId}]){
  let calls=0;const {session}=setup({commit:async()=>{calls++;return receipt;}});
  await session.preview('CSV',scope);
  const attempt=session.confirm(stage.previewId,[2],[]);
  if(receipt.status==='stale')assert.deepEqual(await attempt,{status:'stale'});
  else await assert.rejects(attempt,/ยังยืนยันผล/);
  await assert.rejects(session.confirm(stage.previewId,[2],[]),/หมดอายุ/);
  assert.equal(calls,1);
 }
});
