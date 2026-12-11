import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdir,readFile,realpath} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractRegistry:[],contractors:[],settings:{}}));

const root=await realpath(process.argv[2]);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(!path.startsWith('/pn-weekly/'))throw Error('Outside deployed path');
  const asset=path.slice('/pn-weekly'.length);
  const candidate=await realpath(resolve(root,'.'+(['/', '/highways'].includes(asset)?'/index.html':asset)));
  if(!candidate.startsWith(root+sep))throw Error('Outside preview');
  const data=await readFile(candidate);
  res.writeHead(200,{'Content-Type':mime[extname(candidate)]??'application/octet-stream','Cache-Control':'no-store'});
  res.end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise((ok,fail)=>server.listen(0,'127.0.0.1',ok).once('error',fail));
const url='http://127.0.0.1:'+server.address().port;
const fixtureOrigin='https://iiuearxdsbilcpsfzhyp.supabase.co';
const lineFixture=process.env.PN_TEST_VERIFIED_LINE==='1';
const evidenceDir=process.env.PN_OWNER_SIGNIN_EVIDENCE_DIR;
if(evidenceDir)await mkdir(evidenceDir,{recursive:true});
const fixtureEmail='owner@example.invalid';
const fakePNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGN0rN3zn4GBgYGJAQoAJU0CffmLZCsAAAAASUVORK5CYII=','base64');
const user={id:'10000000-0000-4000-8000-000000000001',email:fixtureEmail,email_confirmed_at:'2026-12-11T00:00:00Z',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const part=object=>Buffer.from(JSON.stringify(object)).toString('base64url');
const tokenFor=person=>part({alg:'HS256',typ:'JWT'})+'.'+part({sub:person.id,exp:Math.floor(Date.now()/1000)+3600,role:person.role})+'.fixture';
const token=tokenFor(user),nonOwner={...user,id:'10000000-0000-4000-8000-000000000002',email:'non-owner@example.invalid'};
const nonOwnerToken=tokenFor(nonOwner);
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PN_CHROMIUM_PATH||undefined,headless:true});
 for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:320,height:720}]){
  const context=await browser.newContext({viewport,hasTouch:viewport.width<500,serviceWorkers:'block'});
  try{
   let challenge, writes=[], issued=false, legacyWrite=0, socialEnabled=false, profileSaved=null, socialIdentity=null;
   const requests=[];
   const base={id:'fixture-baseline',route_code:'9998',official_name:'Baseline fixture',network_owner_code:'DOH',is_active:true};
   const routes=[base];
   const section={id:'fixture-section',route_id:base.id,section_code:'0100',section_name:'Baseline section fixture',province_name:'ปัตตานี',km_start_m:0,km_end_m:100,is_active:true,km_direction_status:'ascending'};
   await context.route('**/*',async route=>{
    const req=route.request(), at=new URL(req.url());
    if(at.origin===url)return route.continue();
    if(['lh3.googleusercontent.com','fixture.fbcdn.net','profile.line-scdn.net'].includes(at.hostname))return route.fulfill({status:200,contentType:'image/png',body:fakePNG});
    if(at.origin!==fixtureOrigin)return route.abort();
    // Intercept every request to the configured project. Never forward a request.
    const cors={'access-control-allow-origin':url,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    const respond=(value,status=200)=>route.fulfill({status,headers:cors,contentType:'application/json',body:JSON.stringify(value)});
    const auth=req.headers().authorization==='Bearer '+token,member=req.headers().authorization==='Bearer '+nonOwnerToken;
    const body=req.method()==='POST'?req.postDataJSON():null;
    requests.push(at.pathname);
    switch(at.pathname){
     case '/auth/v1/settings':
      assert.equal(req.method(),'GET');assert.equal(req.headers().authorization,undefined);
      return respond({external:{google:socialEnabled,facebook:socialEnabled},disable_signup:socialEnabled});
     case '/auth/v1/authorize':
      assert.equal(socialEnabled,true);const provider=at.searchParams.get('provider');assert((lineFixture?['google','facebook','custom:line']:['google','facebook']).includes(provider));
      assert.equal(at.searchParams.get('redirect_to'),'https://dohpattani.github.io/pn-weekly/');
      assert.equal(at.searchParams.get('code_challenge_method'),'s256');
      challenge=at.searchParams.get('code_challenge');assert(challenge);
      return route.fulfill({status:302,headers:{location:url+'/pn-weekly/?code='+encodeURIComponent(provider+'-non-owner-fixture')}});
     case '/auth/v1/otp':
      assert.equal(at.searchParams.get('redirect_to'),'https://dohpattani.github.io/pn-weekly/');
      assert.equal(body.email,fixtureEmail);
      assert.equal(body.create_user,false);
      assert.equal(body.code_challenge_method,'s256');
      challenge=body.code_challenge;return respond({});
     case '/auth/v1/token':
      assert.equal(at.searchParams.get('grant_type'),'pkce');
      assert(['release-fixture','google-non-owner-fixture','facebook-non-owner-fixture','custom:line-non-owner-fixture'].includes(body.auth_code));
      assert.equal(createHash('sha256').update(body.code_verifier).digest('base64url'),challenge);
      issued=true;
      const viaSocial=body.auth_code!=='release-fixture';
      if(viaSocial){
       const provider=body.auth_code.split('-non-owner-')[0], line=provider==='custom:line', google=provider==='google';
       const label=line?'LINE fixture':google?'Google fixture':'Facebook fixture';
       const photo='https://'+(line?'profile.line-scdn.net':google?'lh3.googleusercontent.com':'fixture.fbcdn.net')+'/fixture';
       socialIdentity={provider,label,photo,user:{...nonOwner,email:line?undefined:nonOwner.email,email_confirmed_at:line?undefined:nonOwner.email_confirmed_at,identities:[{provider,last_sign_in_at:'2026-12-11T00:00:00Z',identity_data:line?{displayName:label,pictureUrl:photo}:{full_name:label,avatar_url:photo}}]}};
       profileSaved=null;
      }
      return respond({access_token:viaSocial?nonOwnerToken:token,refresh_token:'local-release-fixture',expires_in:3600,token_type:'bearer',user:viaSocial?socialIdentity.user:user});
     case '/auth/v1/user': return issued&&member&&socialIdentity?respond(socialIdentity.user):issued&&auth?respond(user):respond({message:'guest'},401);
     case '/rest/v1/rpc/pn2_my_display_profile':
      return issued&&member&&socialIdentity?respond(profileSaved||{displayName:socialIdentity.label,email:socialIdentity.user.email??null,provider:socialIdentity.provider,providerAvatarUrl:socialIdentity.photo,avatarBase64:null}):issued&&auth?respond({displayName:null,email:user.email,avatarBase64:null}):respond({message:'profile_session_required'},401);
     case '/rest/v1/rpc/pn2_save_my_display_profile':
      assert.equal(member&&issued,true);assert.equal(body.p_expected_user,nonOwner.id);assert.equal(body.p_display_name,'Profile edited fixture');
      assert.equal(body.p_avatar_update,true);assert.match(body.p_avatar_base64,/^iVBORw0KGgo/);
      profileSaved={displayName:body.p_display_name,email:socialIdentity.user.email??null,provider:socialIdentity.provider,providerAvatarUrl:socialIdentity.photo,avatarBase64:body.p_avatar_base64};return respond(profileSaved);
     case '/auth/v1/logout':
      assert.equal(auth||member,true);issued=false;return route.fulfill({status:204,headers:cors});
     case '/rest/v1/rpc/pn2_site_owner_access':return respond(issued&&auth);
     case '/rest/v1/rpc/pn2_load_scope':
     case '/rest/v1/rpc/pn2_load_screen':return respond(workspace);
     case '/rest/v1/rpc/pn2_highway_list_registry':return respond({routes,sections:[section],audit:[]});
     case '/rest/v1/rpc/pn2_highway_list_segments':return respond({segments:[]});
     case '/rest/v1/rpc/pn2_highway_upsert_route':
     case '/functions/v1/pn-owner-device/roadnet/device/registry':
      legacyWrite++;return respond({message:'legacy fixture writer not expected'},409);
     case '/rest/v1/rpc/pn2_site_owner_write':{
      if(!issued||!auth)return respond({code:'42501',message:'owner_required'},403);
      writes.push(body);
      if(body.p_action==='pn2_highway_toggle_active'){
       assert.deepEqual(body.p_arguments,{entity_kind:'route',target_id:'fixture-created',next_active:false});
       routes[1].is_active=false;
       return respond({action:'deactivate',route:routes[1]});
      }
      assert.equal(body.p_action,'pn2_highway_upsert_route');
      const {id,routeCode,officialName}=body.p_arguments.payload;
      assert.equal(routeCode,'9999');
      if(id){
       assert.equal(id,'fixture-created');
       assert.equal(officialName,'Release browser edited');
       routes[1].official_name=officialName;
       return respond({action:'update',route:routes[1]});
      }
      assert.equal(officialName,'Release browser fixture');
      const saved={...base,id:'fixture-created',route_code:routeCode,official_name:officialName};
      routes.push(saved);return respond({action:'create',route:saved});
     }
     default:return route.abort();
    }
   });
   const page=await context.newPage();
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(url+'/pn-weekly/highways');
   const owner=page.locator('#pn-site-owner-release');
   const trigger=page.locator('#pn-site-owner-login'),loginDialog=page.locator('#pn-site-owner-box');
   const showSidebar=async()=>{
    if(viewport.width<500&&!await page.locator('#app-sidebar').evaluate(e=>e.classList.contains('open'))){
     await page.locator('#mobile-menu').click();
     await page.locator('#app-sidebar.open').waitFor();
    }
   };
   const openOwner=async()=>{
    if(await loginDialog.isVisible())return;
    await showSidebar();
    await trigger.click();
    await loginDialog.waitFor({state:'visible'});
   };
   const closeOwner=()=>loginDialog.getByRole('button',{name:'ปิดหน้าลงชื่อเข้าใช้'}).click();
   await openOwner();
   const centered=await loginDialog.evaluate(d=>{const r=d.getBoundingClientRect();return Math.abs(r.left+r.width/2-innerWidth/2)<3&&Math.abs(r.top+r.height/2-innerHeight/2)<3;});
   assert.equal(centered,true);
   await closeOwner();
   assert.equal(await trigger.evaluate(b=>b===document.activeElement),true);
   await openOwner();
   const signIn=owner.getByRole('button',{name:'ส่งลิงก์ยืนยัน'});
   const signOut=page.locator('[data-pn-self-logout]'), profileButton=page.locator('[data-pn-self-open]'), profileDialog=page.locator('#pn-self-profile');
   const oldConnection=page.locator('#sidebar-profile-btn');
   assert.equal(await oldConnection.isVisible(),false);
   try{await signIn.waitFor({timeout:10000});}
   catch(error){throw Error('Release owner panel did not start: '+(await owner.textContent().catch(()=>''))+'; '+errors.join(' | '),{cause:error});}
   const google=owner.getByRole('button',{name:'ลงชื่อเข้าใช้ด้วย Google',exact:true});
   const facebook=owner.getByRole('button',{name:'ลงชื่อเข้าใช้ด้วย Facebook',exact:true});
   const line=owner.getByRole('button',{name:'ลงชื่อเข้าใช้ด้วย LINE',exact:true});
   await owner.getByText('Google ยังไม่พร้อม ใช้ลิงก์ยืนยันทางอีเมลได้',{exact:true}).waitFor();
   assert.equal(await google.isEnabled(),false);assert.equal(await facebook.isEnabled(),false);
   assert.equal(await line.isEnabled(),false);assert.equal(await signIn.isEnabled(),true);
   socialEnabled=true;await page.reload();await openOwner();
   const providers=[['google',google],['facebook',facebook]];
   if(lineFixture)providers.push(['custom:line',line]);
   else assert.equal(await line.isEnabled(),false);
   for(const [provider,button] of providers){
    const tokenExchange=page.waitForResponse(resp=>resp.url().includes('/auth/v1/token')&&resp.request().postDataJSON()?.auth_code===provider+'-non-owner-fixture');
    const denied=page.waitForResponse(resp=>resp.url().endsWith('/pn2_site_owner_access')&&resp.request().headers().authorization==='Bearer '+nonOwnerToken);
    await button.click();assert.equal((await tokenExchange).ok(),true);assert.equal(await (await denied).json(),false);
    await showSidebar();await profileButton.waitFor();assert.equal(await trigger.isVisible(),false);assert.equal(await signOut.isVisible(),true);
    assert.equal((await profileButton.locator('strong').textContent()).trim(),socialIdentity.label);
    assert.equal(await profileButton.locator('small').isVisible(),provider!=='custom:line');
    assert.equal(await oldConnection.isVisible(),false);
    const [profileRect,signOutRect]=await Promise.all([profileButton.boundingBox(),signOut.boundingBox()]);
    assert(signOutRect.x>=profileRect.x+profileRect.width-1);assert(signOutRect.width>=44);
    await profileButton.click();await profileDialog.waitFor();
    assert.equal(await profileDialog.locator('[data-pn-self-email]').isVisible(),provider!=='custom:line');
    assert.equal(await profileDialog.locator('[name=displayName]').inputValue(),socialIdentity.label);
    for(const theme of ['dark','light']){
     await page.locator('html').evaluate((root,mode)=>{root.dataset.uiEffectiveMode=mode;},theme);
     assert.equal(await profileDialog.evaluate(d=>getComputedStyle(d).backgroundColor),theme==='light'?'rgb(248, 252, 251)':'rgb(16, 45, 43)');
     assert(await profileDialog.evaluate(d=>d.getBoundingClientRect().width<=innerWidth-20));
    }
    if(provider==='google'){
     await profileDialog.locator('[name=displayName]').fill('Profile edited fixture');
     await profileDialog.locator('[name=photo]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:fakePNG});
     await profileDialog.getByText('รูปตัวอย่าง ยังไม่ได้บันทึก',{exact:true}).waitFor();
     assert.equal(profileSaved,null);
     await profileDialog.locator('[type=submit]').click();
     await profileDialog.getByText('บันทึกโปรไฟล์แล้ว',{exact:true}).waitFor();
     assert.equal(await profileButton.locator('strong').textContent(),'Profile edited fixture');
    }
    await profileDialog.locator('[data-pn-self-close]').click();
    assert.equal(await page.locator('html').getAttribute('data-pn-site-owner-active'),null);
    assert.equal(writes.length,0);assert.equal(legacyWrite,0);
    assert.equal(new URL(page.url()).searchParams.has('code'),false);
    await signOut.click();await trigger.waitFor();assert.equal(await profileButton.isVisible(),false);
    await openOwner();await signIn.waitFor();
   }
   await owner.getByRole('textbox').fill(fixtureEmail);
   await signIn.click();
   await owner.getByText('ตรวจอีเมล แล้วเปิดลิงก์ยืนยันในเบราว์เซอร์นี้',{exact:true}).waitFor();
   await page.goto(url+'/pn-weekly/?code=release-fixture');
   await showSidebar();await signOut.waitFor();
   assert.equal(new URL(page.url()).searchParams.has('code'),false);
   await page.goto(url+'/pn-weekly/highways');
   await showSidebar();await signOut.waitFor();
   const sidebar=page.locator('#app-sidebar');if(await sidebar.evaluate(e=>e.classList.contains('open')))await page.keyboard.press('Escape');
   await page.locator('[data-hw-tab="routes"]').click();
   const list=page.locator('[data-table-owner="highways-routes"]');
   try{await list.getByText('Baseline fixture',{exact:true}).first().waitFor({timeout:10000});}
   catch(error){
    const table=await list.textContent({timeout:500}).catch(()=>'table not rendered');
    const connection=await page.locator('#sidebar-connection-state').textContent({timeout:500}).catch(()=>'');
    throw Error('Fixture registry did not open: '+JSON.stringify({requests,table:table?.slice(0,250),connection,errors}),{cause:error});
   }
   await page.locator('[data-hw-action="add-route"]:visible').first().click();
   const form=page.locator('#hw-route-form');
   await form.locator('[name=routeCode]').fill('9999');
   await form.locator('[name=officialName]').fill('Release browser fixture');
   await form.getByRole('button',{name:'เพิ่มสายทาง',exact:true}).click();
   await page.locator('[data-table-owner="highways-routes"]').getByText('Release browser fixture',{exact:true}).first().waitFor();
   assert.equal(writes.length,1);
   const fixtureRow=()=>list.locator('tbody tr').filter({hasText:'9999'});
   const modal=page.locator('#modal');
   const details=()=>fixtureRow().locator('[data-row-details]');
   const mobile=viewport.width<500;
   if(mobile){
    await fixtureRow().locator('[data-hw-edit-route="fixture-created"]').waitFor();
    await fixtureRow().locator('[data-hw-toggle-active="route:fixture-created:false"]').waitFor();
    await details().click();
    await modal.locator('[data-row-detail-edit]').click();
   }else await fixtureRow().locator('[data-hw-edit-route="fixture-created"]').click();
   await form.locator('[name=officialName]').fill('Release browser edited');
   await form.getByRole('button',{name:'บันทึกการแก้ไขสายทาง',exact:true}).click();
   const edited=list.getByText('Release browser edited',{exact:true}).first();
   await edited.waitFor();
   assert.equal(writes.length,2);
   const openArchive=async()=>{
    if(mobile){
     await details().click();
     await modal.locator('[data-row-detail-delete]').click();
    }else await fixtureRow().locator('[data-hw-toggle-active="route:fixture-created:false"]').click();
   };
   await openArchive();
   await modal.getByRole('button',{name:'ยกเลิก',exact:true}).click();
   await edited.waitFor();
   assert.equal(writes.length,2);
   await openArchive();
   await modal.getByRole('button',{name:'ยืนยัน',exact:true}).click();
   await edited.waitFor({state:'detached'});
   assert.equal(writes.length,3);
   assert.equal(routes[1].is_active,false);
   assert.equal(legacyWrite,0);
   assert.equal(routes[0],base);
   await showSidebar();await signOut.click();
   await trigger.waitFor();
   assert.deepEqual(errors,[]);
   console.log('PN release artifact: real form and signed write/readback passed at '+viewport.width+' pixels (isolated API)');
  }finally{await context.close();}
 }
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
