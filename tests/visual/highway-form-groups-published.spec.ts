import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],
 settings:{highwayConfig:{features:{longdoMap:false}}}
}));
const route={id:'qa-route',route_code:'0042',official_name:'สายทางทดสอบ',network_owner_code:'QA-LEGACY-OWNER',highway_class:'ประเภทเดิมทดสอบ',valid_from:'2020-02-01',valid_to:'2021-02-01',aliases:['ชื่อเดิมทดสอบ'],is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'ตอนควบคุมทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};

const site='https://dohpattani.github.io', root='/pn-weekly/';
const expected={
 'app.js':'5f0f042440f5988dc7c231e878ca80655894c7ab',
 'styles.css':'593179d246f8fb681706b4d65d542ce2ebe900e3',
 'highway-controller.js':'85e2b14a5a52343158b656f2dd95c3f1b4027b1a',
 'highway-page.js':'2d976e465a222feff67da4dee75c7e93b326353f',
};
const gitBlob=(body:Buffer)=>createHash('sha1').update('blob '+body.byteLength+'\0').update(body).digest('hex');
test.use({serviceWorkers:'block'});
for (const theme of ['light','dark']) {
 test(`route and section form groups preserve fields in ${theme} theme`, async ({page},info)=>{
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode})),theme);
  const unexpectedRpc:string[]=[];
  const checked=new Set<string>(),badAssets:string[]=[],errors:string[]=[];
  page.on('pageerror',err=>errors.push(err.name));
  await page.route('**/*',async request=>{
   const url=new URL(request.request().url()),rpc=url.pathname.split('/').at(-1)||'';
   const method=request.request().method();
   if(url.origin===site&&method==='GET'&&(url.pathname===root.slice(0,-1)||url.pathname.startsWith(root))){
    const knownDocument=['','index.html','highways','highways/'].some(path=>url.pathname===root+path);
    if(!knownDocument&&!/\.(?:js|css|ttf|woff2?|png|ico|svg|webmanifest)$/i.test(url.pathname))return request.abort();
    const response=await request.fetch({maxRedirects:0});
    if(response.status()>=300&&response.status()<400)return request.abort();
    const pin=expected[rpc as keyof typeof expected];
    if(pin){
     if(!response.ok()||gitBlob(await response.body())!==pin){badAssets.push(rpc);return request.abort();}
     checked.add(rpc);
    }
    return request.fulfill({response,headers:{...response.headers(),'cache-control':'no-store'}});
   }
   if(!url.hostname.endsWith('.supabase.co'))return request.abort();
   if(method==='OPTIONS')return request.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,x-client-info,prefer'}});
   if(method!=='POST'){unexpectedRpc.push(method+':'+rpc);return request.abort();}
   const reply=(json:unknown)=>request.fulfill({json,headers:{'access-control-allow-origin':'*'}});
   if(['pn2_load_screen','pn2_load_scope','pn2_load_report_detail'].includes(rpc))return reply(workspace);
   if(rpc==='pn2_load_branding')return reply({});
   if(rpc==='pn2_highway_list_registry')return reply({routes:[route],sections:[section],audit:[]});
   if(rpc==='pn2_highway_list_segments'){
    const {requested_kind:kind,requested_section_id:section_id}=request.request().postDataJSON();
    return reply({kind,section_id:section_id??null,segments:[]});
   }
   if(rpc==='pn2_highway_pavement_distance_v1')return reply({kind:'pavement-distance-v1',segments:[]});
   if(rpc==='pn2_highway_list_audit')return reply({audit:[]});
   if(rpc==='pn2_highway_list_import_batch')return reply({batch:null,rows:[]});
   unexpectedRpc.push(rpc);
   return request.abort();
  });
  await page.goto(site+root,{waitUntil:'domcontentloaded'});
  // Navigate through the real app shell instead of racing the Pages 404 restore.
  const nav=page.locator('button[data-view="highways"]');
  await expect(nav).toBeAttached();
  await expect.poll(()=>nav.evaluate(button=>typeof button.onclick)).toBe('function');
  if(await nav.evaluate(button=>Boolean(button.closest('[inert]')))){
   await page.locator('#mobile-menu').click();
   await expect(page.locator('#app-sidebar')).not.toHaveAttribute('inert');
  }
  await nav.click();
  await expect(page).toHaveURL(site+root+'highways');
  await expect(page.locator('html')).toHaveAttribute('data-ui-mode',theme);
  for (const entity of [
   {tab:'routes',kind:'route',legends:['เลขและชื่อสายทาง','ชื่อเรียกอื่น'],fields:[['routeCode','officialName'],['aliases']],required:['routeCode','officialName'],editName:'routeCode',editValue:'0042'},
   {tab:'sections',kind:'section',legends:['ข้อมูลอ้างอิง','ช่วง กม. และทิศทาง','แนวเส้น'],fields:[['routeId','sectionCode','sectionName','originName','destinationName'],['kmStartText','kmEndText','kmDirectionStatus'],['referenceGeomText']],required:['sectionCode','sectionName','kmStartText','kmEndText'],editName:'sectionCode',editValue:'0201'}
  ]) {
   await page.locator(`[data-hw-tab="${entity.tab}"]`).click();
   const pane=page.locator('[data-hw-mobile-pane="table"]').filter({visible:true});
   if(await pane.count())await pane.click();
   const table=page.locator(`[data-table-owner="highways-${entity.tab}"]`);
   const form=page.locator(`#hw-${entity.kind}-form`);
   for(const edit of [false,true]){
    if(edit){
     await table.locator('tbody tr').first().press('Enter');
     await page.locator('#modal [data-row-detail-edit]').click();
    }else{
     await page.locator(`[data-hw-action="add-${entity.kind}"]`).filter({visible:true}).first().click();
    }
    await expect(form).toBeVisible();
    await expect(form.locator('fieldset > legend')).toHaveText(entity.legends);
    for(const [i,legend] of entity.legends.entries()){
     const group=form.getByRole('group',{name:legend,exact:true});
     await expect(group).toBeVisible();
     await expect(group).toHaveCSS('border-top-style','solid');
     expect(await group.locator('[name]').evaluateAll(fields=>fields.map(it=>it.getAttribute('name')))).toEqual(entity.fields[i]);
    }
    expect(await form.locator('[required]').evaluateAll(fields=>fields.map(it=>it.getAttribute('name')))).toEqual(entity.required);
    if(edit)await expect(form.locator(`[name="${entity.editName}"]`)).toHaveValue(entity.editValue);
    const first=form.locator(`[name="${entity.fields[0][0]}"]`);
    await first.focus();
    await page.keyboard.press('Tab');
    await expect(form.locator(`[name="${entity.fields[0][1]}"]`)).toBeFocused();
    expect(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await page.locator('#modal [data-close]').filter({visible:true}).first().click();
    await expect(form).toBeHidden();
   }
  }
  expect(badAssets).toEqual([]);
  expect(errors).toEqual([]);
  expect([...checked].sort()).toEqual(Object.keys(expected).sort());
  expect(unexpectedRpc).toEqual([]);
  console.log(JSON.stringify({browser:info.project.use.browserName,viewport:page.viewportSize(),theme,groupsVerifiedOnFourForms:true,assetPins:expected,externalSupabaseRequests:0,unexpectedRpc:0}));
 });
}
