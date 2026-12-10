import assert from 'node:assert/strict';
import test from 'node:test';
import {createPnOwnerSession} from './session-client.mjs';

const redirectTo='https://dohpattani.github.io/pn-weekly/';
test('verified site owner status does not trust presence of a local session; OTP never registers',async ()=>{
 const calls=[];
 let allow=false,token='fixture-token';
 const client={
  auth:{
   async signInWithOtp(v){calls.push(v);return {};},
   async getSession(){return {data:{session:token?{access_token:token}:null}};},
   async signOut(){token='';return {};}
  },
  async rpc(name){calls.push(name);return {data:allow};}
 };
 const owner=createPnOwnerSession({client,redirectTo});
 await owner.requestSignIn('owner@example.test');
 assert.deepEqual(calls[0],{email:'owner@example.test',options:{shouldCreateUser:false,emailRedirectTo:redirectTo}});
 assert.equal(await owner.status(),false);
 assert.equal(calls[1],'pn2_site_owner_access');
 allow=true;
 assert.equal(await owner.status(),true);
 await owner.signOut();
 assert.equal(await owner.status(),false);
 assert.throws(()=>createPnOwnerSession({client,redirectTo:'https://example.test'}),/Invalid PN/);
});

test('a stale owner response cannot restore access after sign-out',async ()=>{
 let resolve,called;
 const started=new Promise(r=>{called=r;});
 const pending=new Promise(r=>{resolve=r;});
 const client={auth:{async getSession(){return {data:{session:{access_token:'fixture'}}};},async signOut(){return {};}},rpc(){called();return pending;}};
 const owner=createPnOwnerSession({client,redirectTo});
 const reading=owner.status();await started;
 await owner.signOut();resolve({data:true});
 assert.equal(await reading,false);
});

test('Google and Facebook use the existing client, exact redirect and a fresh no-signup capability',async ()=>{
 const calls=[];let available=false,reject=false;
 const owner=createPnOwnerSession({redirectTo,checkOAuthProviders:async()=>({google:available,facebook:available,line:true}),client:{auth:{
  async signInWithOAuth(value){calls.push(value);return reject?{data:null,error:{message:'provider unavailable'}}:{data:{url:'https://example.invalid/oauth'}};},
  async signInWithOtp(value){calls.push(value);return {};},
  async getSession(){return {data:{session:{access_token:'fixture-non-owner'}}};},
 },async rpc(name){assert.equal(name,'pn2_site_owner_access');return {data:false};}}});
 assert.deepEqual(await owner.availableProviders(),{google:false,facebook:false,line:false});
 await assert.rejects(()=>owner.requestOAuthSignIn('google'),/ยังไม่เปิด/);
 await assert.rejects(()=>owner.requestOAuthSignIn('custom:line'),/ยังไม่เปิด/);
 await assert.rejects(()=>owner.requestOAuthSignIn('line'),/ยังไม่เปิด/);
 assert.equal(calls.length,0);
 available=true;assert.deepEqual(await owner.availableProviders(),{google:true,facebook:true,line:false});
 await owner.requestOAuthSignIn('google');
 await owner.requestOAuthSignIn('facebook');
 assert.deepEqual(calls[1],{provider:'facebook',options:{redirectTo}});
 assert.deepEqual(calls[0],{provider:'google',options:{redirectTo,queryParams:{prompt:'select_account'}}});
 assert.equal(await owner.status(),false,'a Google session is not owner access');
 reject=true;await assert.rejects(()=>owner.requestOAuthSignIn('google'),/เปิดหน้าลงชื่อเข้าใช้/);
 available=false;await assert.rejects(()=>owner.requestOAuthSignIn('facebook'),/ยังไม่เปิด/);
 assert.equal(calls.length,3,'the disabled provider must not start OAuth');
 await owner.requestSignIn('owner@example.invalid');
 assert.deepEqual(calls.at(-1),{email:'owner@example.invalid',options:{shouldCreateUser:false,emailRedirectTo:redirectTo}});
});

test('LINE uses only the explicitly qualified fixed custom provider and same PKCE client',async ()=>{
 const calls=[];let available=true;
 const client={auth:{async signInWithOAuth(value){calls.push(value);return {data:{url:'https://example.invalid/auth'}};}},rpc(){}};
 const adapter=verifiedLineProvider=>createPnOwnerSession({client,redirectTo,verifiedLineProvider,checkOAuthProviders:async()=>({line:available})});
 await assert.rejects(()=>adapter(null).requestOAuthSignIn('line'),/ยังไม่เปิด/);
 await assert.rejects(()=>adapter('custom:not-line').requestOAuthSignIn('line'),/ยังไม่เปิด/);
 await assert.rejects(()=>adapter('custom:line').requestOAuthSignIn('custom:line'),/ยังไม่เปิด/);
 await adapter('custom:line').requestOAuthSignIn('line');
 assert.deepEqual(calls,[{provider:'custom:line',options:{redirectTo}}]);
 available=false;await assert.rejects(()=>adapter('custom:line').requestOAuthSignIn('line'),/ยังไม่เปิด/);
 assert.equal(calls.length,1);
});
