import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractRegistry:[],contractors:[],settings:{}}));

const root=await realpath(process.argv[2]);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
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
const user={id:'10000000-0000-4000-8000-000000000001',email:fixtureEmail,aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
const part=object=>Buffer.from(JSON.stringify(object)).toString('base64url');
const token=part({alg:'HS256',typ:'JWT'})+'.'+part({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:user.role})+'.fixture';
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PN_CHROMIUM_PATH||undefined,headless:true});
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const context=await browser.newContext({viewport,hasTouch:viewport.width<500,serviceWorkers:'block'});
  try{
   let challenge, writes=[], issued=false, legacyWrite=0;
   const requests=[];
   let registryCapability=false, confirmMode='ok', reviews=0, confirmations=0;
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
     case '/auth/v1/otp':
      assert.equal(at.searchParams.get('redirect_to'),'https://dohpattani.github.io/pn-weekly/');
      assert.equal(body.email,fixtureEmail);
      assert.equal(body.create_user,false);
      assert.equal(body.code_challenge_method,'s256');
      challenge=body.code_challenge;return respond({});
     case '/auth/v1/token':
      assert.equal(at.searchParams.get('grant_type'),'pkce');
      assert.equal(body.auth_code,'release-fixture');
      assert.equal(createHash('sha256').update(body.code_verifier).digest('base64url'),challenge);
      issued=true;
      return respond({access_token:token,refresh_token:'local-release-fixture',expires_in:3600,token_type:'bearer',user});
     case '/auth/v1/logout':
      assert.equal(auth,true);issued=false;return route.fulfill({status:204,headers:cors});
     case '/rest/v1/rpc/pn2_site_owner_access':return respond(issued&&auth);
     case '/rest/v1/rpc/pn2_load_scope':
     case '/rest/v1/rpc/pn2_load_screen':return respond(workspace);
     case '/rest/v1/rpc/pn2_highway_list_registry':return respond({routes,sections:[section],audit:[]});
     case '/rest/v1/rpc/pn2_highway_list_segments':return respond({segments:[]});
     case '/rest/v1/rpc/pn2_highway_registry_csv_status':
     case '/rest/v1/rpc/pn2_highway_review_registry_csv':
     case '/rest/v1/rpc/pn2_highway_confirm_registry_csv':
     case '/rest/v1/rpc/pn2_highway_upsert_route':
     case '/functions/v1/pn-owner-device/roadnet/device/registry':
      legacyWrite++;return respond({message:'legacy fixture writer not expected'},409);
     case '/rest/v1/rpc/pn2_site_owner_write':{
      if(!issued||!auth)return respond({code:'42501',message:'owner_required'},403);
      if(body.p_action==='pn2_highway_registry_csv_status'){
       assert.deepEqual(body.p_arguments,{});
       return registryCapability?respond({contract:'pn_registry_csv_v1',ready:true}):respond({code:'22023',message:'unsupported_owner_action'},400);
      }
      if(body.p_action==='pn2_highway_review_registry_csv'){
       assert.equal(registryCapability,true);
       const [row]=body.p_arguments.rows;
       assert.deepEqual(row,{route_code:'9998',section_code:'0100',section_name:'CSV fixture revised',km_start_m:0,km_end_m:100,district_code:null,valid_from:null});
       reviews++;
       return respond({review_id:'registry-review-'+reviews,duplicates:0,rows:[{...row,status:'changed',before:{section_name:section.section_name},after:{section_name:row.section_name}}]});
      }
      if(body.p_action==='pn2_highway_confirm_registry_csv'){
       assert.deepEqual(body.p_arguments,{review_id:'registry-review-'+reviews});
       confirmations++;
       if(confirmMode==='denied')return respond({code:'42501',message:'owner_required'},403);
       if(confirmMode==='stale')return respond({code:'P0001',message:'registry_csv_review_stale'},400);
       section.section_name='CSV fixture revised';
       return respond({added:0,changed:1,unchanged:0,duplicates:0});
      }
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
   const signIn=owner.getByRole('button',{name:'ส่งลิงก์ยืนยัน'});
   const signOut=owner.getByRole('button',{name:'ออกจากโหมดเจ้าของ'});
   try{await signIn.waitFor({timeout:10000});}
   catch(error){throw Error('Release owner panel did not start: '+(await owner.textContent().catch(()=>''))+'; '+errors.join(' | '),{cause:error});}
   await owner.getByRole('textbox').fill(fixtureEmail);
   await signIn.click();
   await owner.getByText('ตรวจอีเมล แล้วเปิดลิงก์ยืนยันในเบราว์เซอร์นี้',{exact:true}).waitFor();
   await page.goto(url+'/pn-weekly/?code=release-fixture');
   await signOut.waitFor();
   assert.equal(new URL(page.url()).searchParams.has('code'),false);
   await page.goto(url+'/pn-weekly/highways');
   await signOut.waitFor();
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
   const csv=page.locator('[data-pn-registry-csv]');
   assert.equal(await csv.count(),0,'owner alone must not expose an unqualified CSV writer');
   registryCapability=true;
   await page.locator('[data-hw-tab="sections"]').click();
   await page.locator('[data-hw-tab="routes"]').click();
   await csv.waitFor({timeout:10000});
   const file={name:'registry-fixture.csv',mimeType:'text/csv',buffer:Buffer.from('road_no,section_code,section_name,km_start,km_end\n9998,0100,CSV fixture revised,0+000,0+100')};
   const reviewCsv=async()=>{
    await csv.click();
    const form=modal.locator('#pn-registry-csv');
    await form.locator('input[type=file]').setInputFiles(file);
    const commit=form.getByRole('button',{name:'ยืนยันและบันทึก'});
    assert.equal(await commit.isEnabled(),false);
    await form.getByRole('button',{name:'ตรวจข้อมูล'}).click();
    await form.getByText('ชื่อตอน: Baseline section fixture → CSV fixture revised',{exact:true}).waitFor();
    assert.equal(await commit.isEnabled(),true);
    return {form,commit};
   };
   let registry=await reviewCsv();
   await registry.form.getByRole('button',{name:'ยกเลิก'}).click();
   await modal.waitFor({state:'hidden'});
   assert.equal(confirmations,0);
   assert.equal(section.section_name,'Baseline section fixture');
   confirmMode='denied';registry=await reviewCsv();await registry.commit.click();
   await registry.form.getByRole('alert').filter({hasText:'ยืนยันสิทธิ์เจ้าของก่อนบันทึก'}).waitFor();
   assert.equal(section.section_name,'Baseline section fixture');
   await registry.form.getByRole('button',{name:'ยกเลิก'}).click();
   confirmMode='stale';registry=await reviewCsv();await registry.commit.click();
   await registry.form.getByRole('alert').filter({hasText:'ข้อมูลทะเบียนเปลี่ยนหรือหมดเวลายืนยัน'}.waitFor();
   assert.equal(section.section_name,'Baseline section fixture');
   await registry.form.getByRole('button',{name:'ยกเลิก'}).click();
   confirmMode='ok';registry=await reviewCsv();await registry.commit.click();
   await modal.waitFor({state:'hidden'});
   assert.equal(reviews,4);assert.equal(confirmations,3);
   await page.locator('[data-hw-tab="sections"]').click();
   await page.locator('[data-table-owner="highways-sections"]').getByText('CSV fixture revised',{exact:true}).first().waitFor();
   assert.equal(legacyWrite,0);
   await signOut.click();
   await signIn.waitFor();
   await page.locator('[data-hw-tab="routes"]').click();
   assert.equal(await csv.count(),0);
   assert.deepEqual(errors,[]);
   console.log('PN release artifact: real form and signed write/readback passed at '+viewport.width+' pixels (isolated API)');
  }finally{await context.close();}
 }
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
