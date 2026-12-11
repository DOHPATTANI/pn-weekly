import test from 'node:test';
import assert from 'node:assert/strict';
import {createPnPkceStorage} from './pkce-storage.mjs';
const map=()=>{const keys=new Map();return {getItem:k=>keys.get(k)??null,setItem:(k,v)=>keys.set(k,v),removeItem:k=>keys.delete(k)};};
const root='pn-weekly-site-owner',key=root+'-code-verifier';
test('only the fixed PN PKCE key crosses independent tabs and expires or is removed',()=>{
 const shared=map(),t1=map(),t2=map();let time=10000;const now=()=>time;
 const a=createPnPkceStorage(t1,shared,{now}),b=createPnPkceStorage(t2,shared,{now});
 a.setItem(key,'pending');assert.equal(b.getItem(key),'pending');assert.equal(t1.getItem(key),null);
 for(const key of [root,root+'-user',root+'-code-verifier-extra','other-code-verifier',root+'-flow-'+'a'.repeat(32)+'-code-verifier',root+'-flows-code-verifier']){
  a.setItem(key,'tab-only');assert.equal(b.getItem(key),null);assert.equal(shared.getItem(key),null);
 }
 b.removeItem(key);assert.equal(a.getItem(key),null);
 a.setItem(key,'another-pending');
 time+=15*60*1000;assert.equal(b.getItem(key),null);assert.equal(shared.getItem(key),null);
});
test('blocked local storage preserves prior same-tab flow',()=>{
 const local={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},removeItem(){throw Error('blocked');}};
 const a=createPnPkceStorage(map(),local);
 a.setItem(key,'local-proof');assert.equal(a.getItem(key),'local-proof');a.removeItem(key);assert.equal(a.getItem(key),null);
});
