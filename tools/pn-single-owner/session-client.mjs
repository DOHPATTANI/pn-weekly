// Staging adapter for the Supabase SDK configured for the exact PN Weekly project.
// Do not mount or grant writers until the integration checklist is complete.
export function createPnOwnerSession({client, redirectTo, checkOAuthProviders=()=>({}), checkLinkProviders=()=>({}), verifiedLineProvider=null}) {
 const target=new URL(redirectTo);
 if(target.href!=='https://dohpattani.github.io/pn-weekly/'||!client?.auth||typeof client.rpc!=='function')
  throw Error('Invalid PN owner-client configuration');
 let epoch=0;
 const lineProvider=verifiedLineProvider==='custom:line'?'custom:line':null;
 const knownProvider=provider=>provider==='google'||provider==='facebook'||(provider==='line'&&lineProvider!==null);
 const availableProviders=async()=>{
  let configured;
  if(typeof client.auth.signInWithOAuth==='function'){
   try{configured=await checkOAuthProviders();}catch{}
  }
  return {google:configured?.google===true,facebook:configured?.facebook===true,line:lineProvider!==null&&configured?.line===true};
 };
 const availableLinkProviders=async()=>{
  if(typeof client.auth.linkIdentity!=='function')return {};
  try{const providers=await checkLinkProviders();return {google:providers?.google===true,facebook:providers?.facebook===true};}catch{return {};}
 };
 return Object.freeze({
  availableProviders,availableLinkProviders,
  async requestOAuthLink(provider){
   if(!['google','facebook'].includes(provider)||typeof client.auth.getUser!=='function'||!(await availableLinkProviders())[provider])
    throw Error('ยังไม่เปิดการเชื่อมบัญชีช่องทางนี้');
   const start=++epoch;
   const existing=await client.auth.getUser();
   const ownerId=existing.data?.user?.id;
   if(start!==epoch||existing.error||typeof ownerId!=='string')throw Error('ให้เข้าอีเมลเจ้าของก่อนเชื่อมบัญชี');
   const access=await client.rpc('pn2_site_owner_access');
   if(start!==epoch||access.error||access.data!==true)throw Error('ให้เข้าอีเมลเจ้าของก่อนเชื่อมบัญชี');
   const current=await client.auth.getUser();
   if(start!==epoch||current.error||current.data?.user?.id!==ownerId)throw Error('บัญชีเจ้าของเปลี่ยน กรุณาเริ่มใหม่');
   const options={redirectTo:target.href};
   if(provider==='google')options.queryParams={prompt:'select_account'};
   const res=await client.auth.linkIdentity({provider:provider==='line'?lineProvider:provider,options});
   if(res?.error||typeof res?.data?.url!=='string'||!res.data.url)throw Error('เปิดการเชื่อมบัญชีไม่สำเร็จ');
  },
  async requestOAuthSignIn(provider){
   if(!knownProvider(provider)||!(await availableProviders())[provider])throw Error('ยังไม่เปิดการยืนยันผ่านช่องทางนี้');
   const options={redirectTo:target.href};
   if(provider==='google')options.queryParams={prompt:'select_account'};
   const res=await client.auth.signInWithOAuth({provider:provider==='line'?lineProvider:provider,options});
   if(res?.error||typeof res?.data?.url!=='string'||!res.data.url)throw Error('เปิดหน้าลงชื่อเข้าใช้ไม่สำเร็จ');
  },
  async requestSignIn(email){
   if(typeof email!=='string'||!email.trim()||email.length>254)throw Error('กรุณาระบุอีเมลบัญชีเจ้าของ');
   const res=await client.auth.signInWithOtp({email:email.trim(),options:{shouldCreateUser:false,emailRedirectTo:target.href}});
   if(res.error)throw Error('ส่งคำขอยืนยันบัญชีไม่สำเร็จ');
  },
  async isSignedIn(){
   if(typeof client.auth.getUser!=='function')return false;
   const current=await client.auth.getUser();
   return !current.error&&typeof current.data?.user?.id==='string';
  },
  async status(){
   const request=++epoch;
   const current=await client.auth.getSession();
   if(request!==epoch||current.error||!current.data?.session?.access_token)return false;
   const access=await client.rpc('pn2_site_owner_access');
   return request===epoch&&!access.error&&access.data===true;
  },
  async signOut(){
   epoch++;
   const result=await client.auth.signOut();
   if(result.error)throw Error('ออกจากระบบไม่สำเร็จ ต้องลองอีกครั้ง');
  },
 });
}
