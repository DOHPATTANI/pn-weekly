
import test from 'node:test';
import assert from 'node:assert/strict';
import {openDirectionalLineSession} from '../src/highway-direction-session.js';

const route={routeId:'route-42',sectionId:'section-0201'};
const a={...route,ownerType:'pavement',ownerId:'pav-main',side:'both'};
const b={...a,ownerId:'pav-parallel'};
const g=(n)=>({type:'LineString',coordinates:[[101.02,6.73+n],[101.03,6.74+n]]});
const accept=(scope,overrides={})=>({
 supportsDirectionalLinesV2:true,supportsPavementDirectionSegmentsV1:true,
 supportsPavementBidirectionalSegmentsV1:true,status:'ready',canWrite:true,revision:1,
 hasStoredGeometry:false,geometry:g(0),
 scope:{...scope,sourceId:'row:'+scope.ownerId,activationRevision:1},...overrides
});
test('two-way pavement refuses a legacy RPC with no explicit bidirectional capability, and disallows two-way geometry on control sections',async()=>{
 const save=()=>assert.fail('write not allowed');
 await assert.rejects(openDirectionalLineSession(a,{read:req=>accept(req,{supportsPavementBidirectionalSegmentsV1:false}),save}));
 await assert.rejects(openDirectionalLineSession({...a,ownerType:'control',ownerId:a.sectionId},{read:()=>assert.fail('control read not allowed'),save}));
});
test('preview and confirmed readback are scoped to the exact pavement row and the both slot, not left or a parallel row',async()=>{
 const db=new Map([[a.ownerId,accept(a)],[b.ownerId,accept(b,{geometry:g(.001)})]]);
 const beforeOther=structuredClone(db.get(b.ownerId));
 const seen=[];
 const read=req=>db.get(req.ownerId);
 const save=payload=>{
  assert.equal(payload.scope.ownerId,a.ownerId);
  assert.equal(payload.scope.side,'both');
  assert.equal(payload.expectedRevision,1);
  assert.equal(payload.confirmed,true);
  const value=accept(a,{revision:2,geometry:payload.geometry,hasStoredGeometry:true});
  db.set(a.ownerId,value);seen.push(payload);return value;
 };
 const session=await openDirectionalLineSession(a,{read,save});
 assert.equal(session.preview(),null);
 assert.equal(session.edit(g(.0001)),true);
 const draft=session.preview();
 assert.equal(seen.length,0);
 const receipt=await session.confirm(draft.token);
 assert.deepEqual(receipt.geometry,g(.0001));
 assert.equal(seen.length,1);
 assert.deepEqual(db.get(b.ownerId),beforeOther);
});\n