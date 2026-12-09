import {createEdgeCsvHandler} from './pn-owner-csv-edge.mjs';
const projectRef='iiuearxdsbilcpsfzhyp';
const origin='https://dohpattani.github.io';
const endpoint='https://'+projectRef+'.supabase.co';
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const configured=Deno.env.get('SUPABASE_URL')===endpoint&&!!key;
const allowed=new Set(['pn2_owner_csv_authorize','pn2_owner_csv_snapshot','pn2_owner_csv_issue_review','pn2_owner_csv_apply_review',
 'pn2_owner_device_begin',
 'pn2_owner_device_can_use',
 'pn2_owner_device_challenge_key',
 'pn2_owner_device_exchange',
 'pn2_owner_device_registry',
]);
const state=configured?createEdgeCsvHandler({projectRef,origin,requirePaired:true,rpc:async(name,args)=>{
 if(!allowed.has(name))throw Error('not_an_intake_command');
 const response=await fetch(endpoint+'/rest/v1/rpc/'+name,{method:'POST',
  headers:{apikey:key!,authorization:'Bearer '+key!,'content-type':'application/json'},body:JSON.stringify(args),
  signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!response.ok)throw Error('intake_database_unavailable');
 const result=await response.text();
 return result.length?JSON.parse(result):null;
}}):null;
Deno.serve(req=>state?state(req):new Response('Unavailable',{status:503,headers:{'cache-control':'no-store'}}));
