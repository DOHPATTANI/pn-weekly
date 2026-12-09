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
