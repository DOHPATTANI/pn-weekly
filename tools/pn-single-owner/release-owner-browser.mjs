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
const fixtureEmail='owner@example.invalid';
const lineFixture=process.env.PN_TEST_VERIFIED_LINE==='1';
const evidenceDir=process.env.PN_OWNER_SIGNIN_EVIDENCE_DIR;
if(evidenceDir)await mkdir(evidenceDir,{recursive:true});
const user={id:'10000000-0000-4000-8000-000000000001',email:fixtureEmail,email_confirmed_at:'2026-12-01T00:00:00Z',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const part=object=>Buffer.from(JSON.stringify(object)).toString('base64url');
const tokenFor=person=>part({alg:'HS256',typ:'JWT'})+'.'+part({sub:person.id,exp:Math.floor(Date.now()/1000)+3600,role:person.role})+'.fixture';
const token=tokenFor(user),nonOwner={...user,id:'10000000-0000-4000-8000-000000000002',email:'non-owner@example.invalid'};
const nonOwnerToken=tokenFor(nonOwner);
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PN_CHROMIUM_PATH||undefined,headless:true});
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const context=await browser.newContext({viewport,hasTouch:viewport.width<500,serviceWorkers:'block'});
  try{
   let challenge, writes=[], issued=false, legacyWrite=0, socialEnabled=false,profileRecord=null,profileReads=0;
   const profileWrites=[];
   const requests=[];
   const base={id:'fixture-baseline',route_code:'9998',official_name:'Baseline fixture',network_owner_code:'DOH',is_active:true};
   const routes=[base];
   const section={id:'fixture-section',route_id:base.id,section_code:'0100',section_name:'Baseline section fixture',province_name:'ปัตตานี',km_start_m:0,km_end_m:100,is_active:true,km_direction_status:'ascending'};
   await context.route('**/*',async route=>{
    const req=route.request(), at=new URL(req.url());
    if(at.origin===url)return route.continue();
    if(at.origin!==fixtureOrigin)return route.abort();
    // Intercept every request to the configured project. Never forward a request.
    const cors={'access-control-allow-origin':url,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    const respond=(value,status=200)=>route.fulfill({status,headers:cors,contentType:'application/json',body:JSON.stringify(value)});
    const auth=req.headers().authorization==='Bearer '+token;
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
      return respond({access_token:viaSocial?nonOwnerToken:token,refresh_token:'local-release-fixture',expires_in:3600,token_type:'bearer',user:viaSocial?nonOwner:user});
     case '/auth/v1/user':return auth?respond(user):respond({message:'fixture non-owner'},401);
     case '/auth/v1/logout':
      assert.equal(auth,true);issued=false;return route.fulfill({status:204,headers:cors});
     case '/rest/v1/rpc/pn2_site_owner_access':return respond(issued&&auth);
     case '/rest/v1/rpc/pn2_owner_display_profile':
      profileReads++;return auth?respond(profileRecord):respond({code:'42501',message:'owner_required'},403);
     case '/rest/v1/rpc/pn2_save_owner_display_profile':
      if(!auth)return respond({code:'42501',message:'owner_required'},403);
      profileWrites.push(body);profileRecord={displayName:body.p_display_name,about:body.p_about,avatarBase64:body.p_avatar_update?body.p_avatar_base64:profileRecord?.avatarBase64??null,updatedAt:'2026-12-10T12:00:00Z'};
      return respond(profileRecord);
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
   const loginDialog=page.getByRole('dialog',{name:/เข้าสู่ระบบ|บัญชีเจ้าของ/});
   const sidebarLogin=page.locator('#sidebar-profile-btn');
   const openLogin=async()=>{
    if(await loginDialog.isVisible())return;
    await page.waitForFunction(()=>document.querySelector('#sidebar-profile-btn')?.disabled===false);
    if(viewport.width<500&&!await page.locator('#app-sidebar').evaluate(el=>el.classList.contains('open')))await page.locator('#mobile-menu').click();
    if(viewport.width<500)await sidebarLogin.click();else await sidebarLogin.press('Enter');
    await loginDialog.waitFor();
   };
   const signIn=owner.getByRole('button',{name:'ส่งลิงก์ยืนยัน'});
   const signOut=owner.getByRole('button',{name:'ออกจากโหมดเจ้าของ'});
   await openLogin();assert.equal(await sidebarLogin.count(),1);
   const google=owner.getByRole('button',{name:'ลงชื่อเข้าใช้ด้วย Google',exact:true});
   const facebook=owner.getByRole('button',{name:'ลงชื่อเข้าใช้ด้วย Facebook',exact:true});
   const line=owner.getByRole('button',{name:'ลงชื่อเข้าใช้ด้วย LINE',exact:true});
   await owner.getByText('Google ยังไม่พร้อม ใช้ลิงก์ยืนยันทางอีเมลได้',{exact:true}).waitFor();
   assert.equal(await google.isEnabled(),false);assert.equal(await facebook.isEnabled(),false);
   assert.equal(await line.isEnabled(),false);assert.equal(await signIn.isEnabled(),true);
   await owner.getByText('LINE ยังไม่พร้อมสำหรับบัญชีเจ้าของ',{exact:true}).waitFor();
   assert.equal(await page.locator('html').getAttribute('data-pn-site-owner-active'),null);
   await page.keyboard.press('Tab');
   assert.equal(await loginDialog.evaluate(el=>el.contains(document.activeElement)),true);
   await page.keyboard.press('Escape');await loginDialog.waitFor({state:'hidden'});
   await page.waitForFunction(()=>document.activeElement?.id==='sidebar-profile-btn');
   socialEnabled=true;await page.reload();await openLogin();
   assert.equal(await sidebarLogin.count(),1);
   const providers=[['google',google],['facebook',facebook]];
   if(lineFixture)providers.push(['custom:line',line]);
   else assert.equal(await line.isEnabled(),false);
   await page.waitForFunction(expectLine=>{const box=document.getElementById('pn-site-owner-box');const choices=[...box.querySelectorAll('[role=group] button')];return choices.length===3&&!choices[0].disabled&&!choices[1].disabled&&(choices[2].disabled!==expectLine);},lineFixture);
   await page.waitForFunction(()=>{const images=[...document.querySelectorAll('#pn-site-owner-title img,#pn-site-owner-box .pn-owner-provider-mark img')];return images.length===4&&images.every(img=>img.complete&&img.naturalWidth>0);});
   const contrast=await loginDialog.evaluate(el=>{
    const light=rgb=>String(rgb).match(/[0-9.]+/g)?.slice(0,3).map((n,i)=>{const h=Number(n)/255;return (h<=0.04045?h/12.92:((h+0.055)/1.055)**2.4)*[0.2126,0.7152,0.0722][i];}).reduce((a,b)=>a+b,0);
    return [...el.querySelectorAll('.btn:not(:disabled),input')].map(node=>{const css=getComputedStyle(node),colors=[light(css.color),light(css.backgroundColor)].sort((a,b)=>a-b);return [node.textContent.trim()||node.name,(colors[1]+.05)/(colors[0]+.05)];});
   });
   assert(contrast.every(([,ratio])=>ratio>=4.5),'owner dialog button / field contrast: '+JSON.stringify(contrast));
   if(evidenceDir)await page.screenshot({path:resolve(evidenceDir,'login-'+(lineFixture?'verified-channel-fixture':'unverified-line-fixture')+'-'+viewport.width+'.png')});
   for(const [provider,button] of providers){
    const tokenExchange=page.waitForResponse(resp=>resp.url().includes('/auth/v1/token')&&resp.request().postDataJSON()?.auth_code===provider+'-non-owner-fixture');
    const observedNonOwner=page.waitForResponse(resp=>resp.url().endsWith('/rest/v1/rpc/pn2_site_owner_access')&&resp.request().headers().authorization==='Bearer '+nonOwnerToken);
    await button.click();assert.equal((await tokenExchange).ok(),true);assert.equal(await (await observedNonOwner).json(),false);
    await openLogin();await signIn.waitFor();assert.equal(await signOut.isVisible(),false);
    assert.equal(await page.locator('html').getAttribute('data-pn-site-owner-active'),null);
    assert.equal(writes.length,0);assert.equal(legacyWrite,0);
    assert.equal(profileReads,0);assert.equal(profileWrites.length,0);assert.equal(await page.locator('#pn-site-owner-profile').isVisible(),false);
    assert.equal(new URL(page.url()).searchParams.has('code'),false);
   }
   await owner.getByRole('textbox').fill(fixtureEmail);
   await signIn.click();
   await owner.getByText('ตรวจอีเมล แล้วเปิดลิงก์ยืนยันในเบราว์เซอร์นี้',{exact:true}).waitFor();
   await page.goto(url+'/pn-weekly/?code=release-fixture');await openLogin();
   await signOut.waitFor();
   assert.equal(new URL(page.url()).searchParams.has('code'),false);
   const profilePane=page.locator('#pn-site-owner-profile');
   const editProfile=profilePane.getByRole('button',{name:'แก้ไขโปรไฟล์',exact:true});await editProfile.waitFor();
   assert.equal(await profilePane.locator('[data-pn-profile-identity]').innerText(),'อีเมลยืนยัน: '+fixtureEmail);
   assert.equal(await profilePane.locator('input[type=email],input[name=email]').count(),0);
   await editProfile.click();
   const displayedName=profilePane.getByRole('textbox',{name:'ชื่อที่แสดง',exact:true});
   assert.equal(await displayedName.evaluate(el=>document.activeElement===el),true);
   await displayedName.fill('เปลี่ยนแล้วไม่บันทึก');await profilePane.getByRole('button',{name:'ยกเลิกการแก้ไข',exact:true}).click();
   assert.equal(profileWrites.length,0);assert.equal(await editProfile.evaluate(el=>document.activeElement===el),true);
   await editProfile.click();await displayedName.fill('เจ้าของตัวอย่าง');
   await profilePane.getByRole('textbox',{name:'แนะนำตัว',exact:true}).fill('ข้อมูลทดสอบแยกจากบัญชีเข้าสู่ระบบ');
   await profilePane.locator('input[type=file]').setInputFiles({name:'synthetic-avatar.png',mimeType:'image/png',buffer:await readFile(resolve(root,'icons/icon-192.png'))});
   await profilePane.getByText('พร้อมบันทึกรูปใหม่',{exact:true}).waitFor();
   await profilePane.getByRole('button',{name:'บันทึกโปรไฟล์',exact:true}).click();
   await profilePane.getByText('บันทึกโปรไฟล์แล้ว',{exact:true}).waitFor();
   assert.equal(profileWrites.length,1);assert.equal(profileRecord.displayName,'เจ้าของตัวอย่าง');assert(profileRecord.avatarBase64);
   assert.match(await profilePane.getByRole('img',{name:'รูปโปรไฟล์'}).getAttribute('src'),/^blob:/);
   assert.match(await sidebarLogin.getAttribute('aria-label'),/เจ้าของตัวอย่าง/);
   if(evidenceDir)await page.screenshot({path:resolve(evidenceDir,'profile-saved-'+(lineFixture?'qualified-line':'core')+'-'+viewport.width+'.png')});
   await editProfile.click();await profilePane.getByRole('button',{name:'นำรูปออก',exact:true}).click();
   await profilePane.getByRole('button',{name:'ยกเลิกการแก้ไข',exact:true}).click();
   assert.equal(profileWrites.length,1);assert.match(await profilePane.getByRole('img',{name:'รูปโปรไฟล์'}).getAttribute('src'),/^blob:/);
   await page.goto(url+'/pn-weekly/highways');await openLogin();
   await signOut.waitFor();
   await loginDialog.getByRole('button',{name:'ปิด',exact:true}).click();await loginDialog.waitFor({state:'hidden'});
   if(viewport.width<500&&await page.locator('#app-sidebar').evaluate(el=>el.classList.contains('open')))await page.locator('#sidebar-toggle').click();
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
   await openLogin();await signOut.click();
   await signIn.waitFor();assert.equal(await page.locator('html').getAttribute('data-pn-site-owner-active'),null);
   assert.equal(await profilePane.isVisible(),false);assert.equal(await profilePane.locator('img[src]').count(),0);
   assert.deepEqual(errors,[]);
   console.log('PN release artifact: real form and signed write/readback passed at '+viewport.width+' pixels (isolated API)');
  }finally{await context.close();}
 }
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
