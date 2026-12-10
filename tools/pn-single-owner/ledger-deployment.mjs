import {createPnOwnerLedgerServer} from './ledger-server.mjs';

// This endpoint is distinct from the deployed intake. No environment value is
// emitted, and no database request is made until the flag and binding qualify.
function decodeBridgeKey(value){
 if(typeof value!=='string'||! /^[0-9a-f]{64}$/i.test(value))throw Error('Invalid PN ledger deployment key');
 return Uint8Array.from(value.match(/../g),b=>parseInt(b,16));
}

export function createPnLedgerDeployment(getEnv,transport=fetch){
 if(typeof getEnv!=='function')throw TypeError('Expected runtime configuration reader');
 if(getEnv('PN_SITE_OWNER_LEDGER_ENABLED')!=='1')
  return ()=>new Response(null,{status:404,headers:{'cache-control':'no-store'}});
 try{
  return createPnOwnerLedgerServer({
   enabled:true,
   projectUrl:getEnv('SUPABASE_URL'),
   publishableKey:getEnv('SUPABASE_ANON_KEY'),
   serviceKey:getEnv('SUPABASE_SERVICE_ROLE_KEY'),
   bridgeKey:decodeBridgeKey(getEnv('PN_SITE_OWNER_LEDGER_SECRET')),
   transport,
  });
 }catch{
  return ()=>new Response(null,{status:503,headers:{'cache-control':'no-store'}});
 }
}
