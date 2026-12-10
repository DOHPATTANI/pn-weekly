// Staging adapter for the Supabase SDK configured for the exact PN Weekly project.
// Do not mount or grant writers until the integration checklist is complete.
export function createPnOwnerSession({client, redirectTo}) {
 const target=new URL(redirectTo);
 if(target.href!=='https://dohpattani.github.io/pn-weekly/'||!client?.auth||typeof client.rpc!=='function')
  throw Error('Invalid PN owner-client configuration');
 let epoch=0;
 return Object.freeze({
  async requestSignIn(email){
   if(typeof email!=='string'||!email.trim()||email.length>254)throw Error('กรุณาระบุอีเมลบัญชีเจ้าของ');
   const res=await client.auth.signInWithOtp({email:email.trim(),options:{shouldCreateUser:false,emailRedirectTo:target.href}});
   if(res.error)throw Error('ส่งคำขอยืนยันบัญชีไม่สำเร็จ');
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
