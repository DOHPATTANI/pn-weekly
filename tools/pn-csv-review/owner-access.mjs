// A PN Weekly invite is an explicit, expiring credential, not a public API key.
const tokenSyntax=/^[A-Za-z0-9_-]{43}$/;
const sha=async secret=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))),v=>v.toString(16).padStart(2,'0')).join('');
export function createPnOwnerAuthorizer({projectRef,lookupActiveInvite}){
 if(typeof lookupActiveInvite!=='function'||!projectRef)throw Error('missing_invite_store');
 return async request=>{
  const raw=request.headers.get('authorization')??'';
  const m=/^Bearer ([A-Za-z0-9_-]+)$/.exec(raw);
  if(!m||!tokenSyntax.test(m[1]))return null;
  const invite=await lookupActiveInvite(await sha(m[1]),projectRef);
  if(invite?.projectRef!==projectRef||typeof invite.id!=='string'||invite.id.length<8||
    invite.permission!=='roadnet:import'||!Number.isFinite(invite.expiresMs)||invite.expiresMs<=Date.now()||invite.revoked)return null;
  return {id:invite.id,projectRef,permission:invite.permission};
 };
}
export function takePnOwnerInvite(location,history){
 const m=/^#pn-import=([A-Za-z0-9_-]{43})$/.exec(location.hash??'');
 if(!m)return null;
 history.replaceState(history.state,'',location.pathname+location.search);
 return m[1];
}
export function withPnIntakeCors({origin,intake}){
 return async request=>{
  const authorizedOrigin=request.headers.get('origin')===origin;
  const u=new URL(request.url);
  const intakePath=['/roadnet/csv/review','/roadnet/csv/confirm'].includes(u.pathname);
  if(request.method==='OPTIONS'){
   if(!intakePath||!authorizedOrigin||request.headers.get('access-control-request-method')!=='POST')return new Response(null,{status:403});
   return new Response(null,{status:204,headers:{'access-control-allow-origin':origin,
    'access-control-allow-methods':'POST','access-control-allow-headers':'authorization, content-type',
    'access-control-max-age':'300','vary':'Origin'}});
  }
  const reply=await intake(request);
  if(authorizedOrigin&&intakePath){
   reply.headers.set('access-control-allow-origin',origin);reply.headers.append('vary','Origin');
  }
  return reply;
 };
}
