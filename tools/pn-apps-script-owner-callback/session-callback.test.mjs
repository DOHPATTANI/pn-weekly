import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHmac} from 'node:crypto';
import vm from 'node:vm';
import {verifyOwnerCallback} from './session-callback.mjs';
import {finishOwnerSocialLogin} from './session-finish.mjs';
const now=1796990400000;
const secret='test-key-only-'.repeat(4);
const flowId='ba1294f9-0238-4099-b7b8-75b0c28c2238';
const expectedReceipt='ace50495-d6d8-416e-9c30-a2af28930ebf';
const ownerId='2b063a60-0feb-471d-b169-af599347ebbd';
const proof='p'.repeat(43);
const code=await readFile(new URL('./session-callback.gs',import.meta.url),'utf8');
function gas({status=204}={}){
 let posted=[];
 const receiver='https://iiuearxdsbilcpsfzhyp.supabase.co/functions/v1/pn-owner-social-login/callback';
 const context=vm.createContext({Date:{now:()=>now},PropertiesService:{getScriptProperties:()=>({
  getProperty:key=>key==='PN_OWNER_SESSION_HMAC'?secret:receiver,
 })},Utilities:{getUuid:()=>expectedReceipt,Charset:{UTF_8:'UTF-8'},
  computeHmacSha256Signature:(text,key)=>[...createHmac('sha256',key).update(text).digest()].map(v=>v>127?v-256:v),
 },UrlFetchApp:{fetch:(url,o)=>{assert.equal(url,receiver);assert.equal(o.followRedirects,false);posted.push(o);return {getResponseCode:()=>status};}}});
 const send=vm.runInContext(code+'\npnSendOwnerSessionCallback_;',context);
 return {send,posted};
}
test('each callback signs only scoped provider and flow, and returns an opaque reference',async()=>{
 for(const provider of ['google','facebook','line']){
  const {send,posted}=gas();
  assert.match(send({provider,subject:'linked-subject'},{id:flowId,provider,expiresAt:now+1000}),/#owner-login=[a-f0-9-]+$/);
  const [{payload:text,headers}]=posted;
  assert.deepEqual(await verifyOwnerCallback({text,signature:headers['X-PN-Owner-Callback'],secret,now}),{
   flowId,receiptId:expectedReceipt,provider,subject:'linked-subject',issuedAt:now});
  assert.doesNotMatch(text,/token|email|picture|ownerId/);
 }
});
test('wrong provider, expired state and non-successful server response do not return to PN',()=>{
 const x=gas();
 assert.throws(()=>x.send({provider:'line',subject:'id'},{id:flowId,provider:'google',expiresAt:now+1000}));
 assert.throws(()=>x.send({provider:'line',subject:'id'},{id:flowId,provider:'line',expiresAt:now}));
 assert.equal(x.posted.length,0);
 const {send}=gas({status:500});
 assert.throws(()=>send({provider:'line',subject:'id'},{id:flowId,provider:'line',expiresAt:now+1000}));
});
test('server rejects field tampering and stale or future callbacks',async()=>{
 const {send,posted}=gas();
 send({provider:'google',subject:'linked-subject'},{id:flowId,provider:'google',expiresAt:now+1000});
 const [{payload:text,headers}]=posted;
 const args={text,signature:headers['X-PN-Owner-Callback'],secret,now};
 await assert.rejects(()=>verifyOwnerCallback({...args,text:text.replace('linked-subject','other')}));
 await assert.rejects(()=>verifyOwnerCallback({...args,now:now+120001}));
 await assert.rejects(()=>verifyOwnerCallback({...args,now:now-5001}));
});
test('finish only issues proof for immutable active binding and cannot replay',async()=>{
 let fresh=true,issued=0;
 const deps={consumeVerifiedReceipt:async()=>{if(!fresh)return null;fresh=false;return {provider:'google',subject:'linked-subject',email:'ignored@example.test'};},
  findActiveBinding:async(p,s)=>p==='google'&&s==='linked-subject'?{active:true,ownerId}:null,
  issueForExistingOwner:async(id)=>{assert.equal(id,ownerId);issued++;return {ownerId:id,exchangeProof:'x'.repeat(43)};}};
 assert.deepEqual(await finishOwnerSocialLogin({flowId,proof},deps),{exchangeProof:'x'.repeat(43)});
 await assert.rejects(()=>finishOwnerSocialLogin({flowId,proof},deps),{name:'SocialLoginUnavailable'});
 assert.equal(issued,1);
});
