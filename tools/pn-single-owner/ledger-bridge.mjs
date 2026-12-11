// Unmounted bridge contract. verifyOwner must verify the Auth token against the
// exact PN project and return the immutable enrolled user and verified session.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const enc=new TextEncoder();
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const toUrl=bytes=>btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');

export function createPnOwnerLedgerBridge({origin,verifyOwner,serverKey,ensureScopedInvite,legacyIntake}) {
 if(origin!=='https://dohpattani.github.io'||typeof verifyOwner!=='function'||typeof ensureScopedInvite!=='function'||typeof legacyIntake!=='function'||!(serverKey instanceof Uint8Array)||serverKey.length<32)
  throw Error('Invalid owner ledger configuration');
 const key=crypto.subtle.importKey('raw',serverKey,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return async function handle(req) {
  const cors={'cache-control':'no-store','access-control-allow-origin':origin,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization,content-type','vary':'Origin'};
  const reply=(status,code)=>Response.json({code},{status,headers:cors});
  const path=new URL(req.url).pathname;
  if(!/^\/(?:functions\/v1\/)?pn-owner-site-ledger\/roadnet\/csv\/(review|confirm)$/.test(path))return reply(404,'not_found');
  if(req.headers.get('origin')!==origin)return reply(403,'owner_required');
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST')return reply(405,'method_not_allowed');
  const token=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
  if(!token||token.length>12000||!JWT.test(token))return reply(401,'auth_required');
  try{
   const owner=await verifyOwner(token);
   if(!owner||!UUID.test(owner.uid)||!UUID.test(owner.sessionId))return reply(403,'owner_required');
   const scope=enc.encode('pn-weekly:ledger-bridge:v1:'+owner.uid.toLowerCase()+':'+owner.sessionId.toLowerCase());
   const internal=toUrl(new Uint8Array(await crypto.subtle.sign('HMAC',await key,scope)));
   const digest=await sha(internal);
   // Server-only provisioning must reject unverified/revoked accounts and
   // collisions. The browser never receives this internal bearer or its digest.
   if(!await ensureScopedInvite({uid:owner.uid,sessionId:owner.sessionId,digest}))return reply(403,'owner_required');
   const headers=new Headers({origin,'content-type':req.headers.get('content-type')??'','authorization':'Bearer '+internal});
   const suffix=path.endsWith('/confirm')?'confirm':'review';
   const existingUrl=new URL(req.url);
   existingUrl.pathname='/pn-owner-csv-intake/roadnet/csv/'+suffix;
   existingUrl.search='';
   return await legacyIntake(new Request(existingUrl,new Request(req,{headers})));
  }catch{return reply(503,'ledger_unavailable');}
 };
}
