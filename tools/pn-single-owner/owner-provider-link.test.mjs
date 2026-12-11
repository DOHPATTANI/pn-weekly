import test from 'node:test';
import assert from 'node:assert/strict';
import {createPnOwnerSession} from './session-client.mjs';
const callback='https://dohpattani.github.io/pn-weekly/';
function fixture({owner=true,changed=false,line=true,ready=true}={}){
 const calls=[];
 let lookups=0;
 const client={auth:{
  getUser:async()=>({data:{user:{id:changed&&lookups++?'new-user':'existing-owner'}}}),
  signInWithOAuth:async args=>{calls.push(['signIn',args]);return {data:{url:'https://provider.invalid/sign-in'}}},
  linkIdentity:async args=>{calls.push(['link',args]);return {data:{url:'https://provider.invalid/link'}}},
 },rpc:async(name)=>{assert.equal(name,'pn2_site_owner_access');return {data:owner}}};
 const s=createPnOwnerSession({client,redirectTo:callback,verifiedLineProvider:line?'custom:line':null,checkOAuthProviders:()=>({google:ready,facebook:ready,line:ready})});
 return {calls,s};
}
test('each provider button uses the exact Supabase SDK provider and production callback',async()=>{
 const {calls,s}=fixture();
 await s.requestOAuthSignIn('google');await s.requestOAuthSignIn('facebook');await s.requestOAuthSignIn('line');
 assert.deepEqual(calls.map(([action,x])=>[action,x.provider,x.options.redirectTo]),[
  ['signIn','google',callback],['signIn','facebook',callback],['signIn','custom:line',callback]]);
});
test('linking calls the native identity API for the existing, server-authorized owner',async()=>{
 const {calls,s}=fixture();
 for(const provider of ['line','facebook','google'])await s.requestOAuthLink(provider);
 assert.deepEqual(calls.map(([action,x])=>[action,x.provider,x.options.redirectTo]),[
  ['link','custom:line',callback],['link','facebook',callback],['link','google',callback]]);
});
test('rejects unchecked providers, non-owner and identity change without calling OAuth',async()=>{
 for(const [config,provider] of [[{owner:false},'google'],[{ready:false},'facebook'],[{line:false},'line'],[{changed:true},'google'],[{},'https://example.invalid']]){
  const {calls,s}=fixture(config);
  await assert.rejects(s.requestOAuthLink(provider));assert.deepEqual(calls,[]);
 }
});
