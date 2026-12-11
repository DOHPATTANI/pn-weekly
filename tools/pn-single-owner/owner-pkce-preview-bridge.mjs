import {startPnOwnerRuntime} from './owner-runtime.mjs';
import {isPnCanonicalOwnerWrite,registryOwnerCommand} from './owner-transport.mjs';

const projectUrl='https://iiuearxdsbilcpsfzhyp.supabase.co';
const registryActions=Object.fromEntries(['route','section','active'].map(kind=>[kind,registryOwnerCommand(kind,{})[0]]));
const approved=new Set(['pn2_save_entry',...Object.values(registryActions)]);

/** Use the real pinned browser SDK with a loopback-only, synthetic API. */
export function createOwnerPreviewBridge({hostname,root,storage,onOwnerState}){
 if(!['127.0.0.1','localhost'].includes(hostname)||!root)
  throw Error('Owner preview only runs on loopback');
 const doc=root.ownerDocument;
 const status=doc.createElement('output');status.setAttribute('aria-live','polite');status.textContent='ยังไม่ยืนยันบัญชี';
 const confirm=doc.createElement('button');confirm.type='button';confirm.textContent='จำลองเปิดลิงก์อีเมล';confirm.disabled=true;
 const actionBar=doc.createElement('div');
 root.append(confirm,actionBar,status);
 const encode=value=>btoa(JSON.stringify(value)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
 const user={id:'10000000-0000-4000-8000-000000000001',email:'owner@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
 const signedToken=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:user.role})+'.fixture';
 const fixtureCode='pn-fixture-callback';
 let lastOwner=false;
 const actions=[];
 const fixtureFetch=async(input,init)=>{
  const request=new Request(input,init);
  const at=new URL(request.url);
  if(at.origin!==projectUrl)throw Error('Unexpected SDK project');
  const body=request.method==='POST'&&request.body?await request.json():null;
  const bearer=request.headers.get('authorization');
  if(at.pathname==='/auth/v1/otp'){
   if(body?.email!==user.email||body?.create_user!==false||body?.code_challenge_method!=='s256'||
      !body.code_challenge||at.searchParams.get('redirect_to')!=='https://dohpattani.github.io/pn-weekly/')
    return Response.json({message:'Invalid fixture email request'},{status:400});
   storage.setItem('pn-fixture-challenge',body.code_challenge);confirm.disabled=false;
   return Response.json({});
  }
  if(at.pathname==='/auth/v1/token'&&at.searchParams.get('grant_type')==='pkce'){
   const actual=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body?.code_verifier??''));
   const challenge=btoa(String.fromCharCode(...new Uint8Array(actual))).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
   if(body?.auth_code!==fixtureCode||storage.getItem('pn-fixture-challenge')!==challenge)
    return Response.json({message:'Wrong PKCE callback'},{status:400});
   storage.removeItem('pn-fixture-challenge');
   storage.setItem('pn-fixture-token',signedToken);
   return Response.json({access_token:signedToken,refresh_token:'fixture-refresh',expires_in:3600,token_type:'bearer',user});
  }
  const signed=Boolean(storage.getItem('pn-fixture-token'))&&bearer==='Bearer '+storage.getItem('pn-fixture-token');
  if(at.pathname==='/rest/v1/rpc/pn2_site_owner_access')return Response.json(signed);
  if(!signed)return Response.json({message:'Fixture owner required'},{status:403});
  if(at.pathname==='/auth/v1/logout'){
   storage.removeItem('pn-fixture-token');return new Response(null,{status:204});
  }
  if(at.pathname!=='/rest/v1/rpc/pn2_site_owner_write'||!approved.has(body?.p_action))throw Error('Unexpected preview write');
  const args=body.p_arguments;
  if(body.p_action===registryActions.route&&args?.payload?.routeCode!=='0042' ||
     body.p_action===registryActions.section&&args?.payload?.sectionCode!=='0201' ||
     body.p_action===registryActions.active&&(args?.entity_kind!=='route'||args?.target_id!=='preview-route'||args?.next_active!==false)) throw Error('Unexpected registry sample payload');
  return Response.json({saved:body.p_action});
 };
 const sdk=doc.defaultView?.supabase;
 if(!sdk?.createClient)throw Error('Pinned Supabase browser SDK not mounted');
 const runtime=startPnOwnerRuntime({
  enabled:true,projectUrl,projectKey:'sb_publishable_fixture',root,storage,
  createClient(url,key,options){return sdk.createClient(url,key,{...options,global:{fetch:fixtureFetch},auth:{...options.auth,autoRefreshToken:false}});},
  legacyRequest(){throw Error('Preview must not fall back to a legacy writer');},
  async network(url,params){
   if(!storage.getItem('pn-fixture-token')||!url.endsWith('/roadnet/csv/review')||params.headers.authorization!=='Bearer '+storage.getItem('pn-fixture-token'))
    return new Response(null,{status:403});
   return Response.json({saved:'บัญชีผิวทาง: ตรวจตัวอย่างแล้ว'});
  },
  onOwnerState(ok){status.textContent=ok?'ยืนยันบัญชีสมมุติแล้ว':'ยังไม่ยืนยันบัญชี';for(const button of actions)button.disabled=!ok;if(ok!==lastOwner){lastOwner=ok;onOwnerState?.(ok);}}
 });
 confirm.addEventListener('click',()=>{
  if(!storage.getItem('pn-fixture-challenge'))return;
  confirm.disabled=true;doc.defaultView.location.assign('/pn-weekly/?code='+fixtureCode);
 });
 return {
  canManage(){return runtime.active;},
  route(name,body){return isPnCanonicalOwnerWrite(name)?runtime.request(name,body):undefined;},
  ledger(action,body){return runtime.ledgerRequest(action,body);},
  registry(kind,value){return runtime.registryRequest(kind,value);},
  setSampleActions(entries){
   if(actions.length)throw Error('Preview samples already bound');
   for(const [label,execute] of entries){
    const button=doc.createElement('button');button.type='button';button.textContent=label;button.disabled=!runtime.active;
    button.addEventListener('click',async()=>{
     try{status.textContent=(await execute()).saved;}catch(error){status.textContent=error.message;}
    });
    actions.push(button);actionBar.append(button);
   }
  }
 };
}
