import {createHash} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const SITE='https://dohpattani.github.io';
const ROOT='/pn-weekly/';
const BASE=SITE+ROOT;
const expected={
 'index.html':'f515c7e67926f2c3687a65e97e3926aed18e171c',
 'app.js':'2df22fb14bc93a0facb15db063ce613b91fbc0dd',
 'styles.css':'42cea3d0936177def0f25a1c67fa0b1e57a47d2b',
};
const gitBlob=(data:Buffer)=>createHash('sha1').update('blob '+data.byteLength+'\0').update(data).digest('hex');
const fund={id:'DOH',name:'กรมทางหลวง'};
const route={id:'QA-route',route_code:'0042',official_name:'สายทางทดสอบ',is_active:true};
const section={id:'QA-section',route_id:route.id,section_code:'0201',section_name:'ช่วงทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};
const asset={id:'QA-ASSET',routeNumber:'0042',controlSection:'0201',sectionName:'ช่วงทดสอบ',contractCount:1};
const project={id:'QA-project-01',year:2569,funding:'DOH',contract:'QA-69/01',title:'ทดสอบข้อความชื่อโครงการยาวสำหรับการจัดรูปแบบบนหน้าจอมือถือ',start:'2026-10-01',end:'2027-03-01',originalEnd:'2027-03-01',duration:151,contractor:'ผู้รับจ้างทดสอบ',contractValue:12345678,workCode:'0077',budgetAccount:'งบทดสอบ',segments:[]};
const reg={...project,id:'QA-contract-01',projectId:project.id,contractorRaw:project.contractor};
const report={id:'QA-report',year:2569,funding:'DOH',start:'2026-10-06',end:'2026-10-12',locked:false,entries:{}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],fundingSources:[fund],projects:[project],contractRegistry:[reg],reports:[report],contractors:[{id:'QA-CTR',name:'ผู้รับจ้างทดสอบ'}],settings:{roadSections:[asset],highwayConfig:{features:{longdoMap:false}}}}));
const rpc=(name:string,args:{requested_kind?:string;requested_section_id?:string}|null)=>{
 if(['pn2_load_screen','pn2_load_scope','pn2_load_active_workspace','pn2_load_full_workspace','pn2_load_report_detail'].includes(name))return workspace;
 if(name==='pn2_load_branding') return {};
 if(name==='pn2_highway_list_registry')return {routes:[route],sections:[section],audit:[]};
 if(name==='pn2_highway_list_segments')return {kind:args?.requested_kind,section_id:args?.requested_section_id??null,segments:[]};
 if(name==='pn2_highway_pavement_distance_v1')return {kind:'pavement-distance-v1',segments:[]};
 if(name==='pn2_highway_list_import_batch')return {batch:null,rows:[],batches:[]};
 if(name==='pn2_highway_list_audit')return {audit:[]};
 if(name==='pn2_load_asset_history')return {assets:[asset],asset,years:[2569],fundingSources:[fund],contractRegistry:[reg],unlinkedContracts:0};
 if(['pn2_search_history','pn2_load_history_page'].includes(name))return {rows:[],total:0};
};
test.use({serviceWorkers:'block'});
const doFeedback=(page:Page,phase:'loading'|'error'|'success')=>page.evaluate(async phase=>{
 const source=document.querySelector<HTMLScriptElement>('script[type="module"][src*="app.js"]')!.src;
 const {operationFeedback}=await import(source);
 operationFeedback(phase,{title:'สถานะทดสอบ',detail:'ข้อมูลทดสอบ ไม่บันทึก',progress:42,
  ...(phase==='error'?{retry:()=>{document.body.dataset.qaFeedbackRetry='true';}}:{})});
},phase);
async function mockReads(page:Page,heldRead?:{name:string;release:Promise<void>}){
 const unexpected:string[]=[], assetErrors:string[]=[], appErrors:string[]=[];
 const checked=new Set<string>();
 page.on('pageerror',error=>appErrors.push(error.name));
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),name=url.pathname.split('/').at(-1)||'';
  if(url.origin===SITE&&url.pathname.startsWith(ROOT)&&req.method()==='GET'){
   const isRoot=url.pathname===ROOT||url.pathname===ROOT+'index.html';
   if(!isRoot&&!/\.(?:js|css|ttf|woff2?|png|ico|svg|webmanifest)$/i.test(url.pathname))return route.abort();
   const ref=isRoot?'index.html':name,pin=expected[ref as keyof typeof expected];
   const response=await route.fetch({maxRedirects:0});
   if(!response.ok()||(pin&&gitBlob(await response.body())!==pin)){assetErrors.push(ref);return route.abort();}
   if(pin)checked.add(ref);
   return route.fulfill({response,headers:{...response.headers(),'Cache-Control':'no-store'}});
  }
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'apikey,authorization,content-type,x-client-info,prefer'}});
  if(req.method()!=='POST'){unexpected.push(req.method()+':'+name);return route.abort();}
  const value=rpc(name,req.postDataJSON());
  if(value!==undefined){if(heldRead?.name===name)await heldRead.release;return route.fulfill({json:value,headers:{'Access-Control-Allow-Origin':'*'}});}
  unexpected.push(name);return route.abort();
 });
 return ()=>{
  expect([...checked].sort()).toEqual(Object.keys(expected).sort());
  expect(assetErrors).toEqual([]);expect(appErrors).toEqual([]);expect(unexpected).toEqual([]);
  console.log(JSON.stringify({pins:expected,freshContext:true,navigation:'real-tap',externalSupabaseRequests:0,writeAttempts:0}));
 };
}

for(const theme of ['light','dark']){
 test(`mobile drawer and feedback preserve controls, navigation and focus (${theme})`,async({page},info)=>{
  const desktop=info.project.name==='desktop-reference';
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode,motion:false})),theme);
  const assertPinned=await mockReads(page);
  const drawer=page.locator('#app-sidebar'),toggle=page.locator('#mobile-menu'),dismiss=page.getByRole('button',{name:'ปิดการแจ้งเตือน'});
  const feedback=page.locator('#operation-feedback'),backdrop=page.locator('#sidebar-backdrop');
  const nav=(key:string)=>drawer.locator(`button[data-view="${key}"]`);
  const assertScreen=async(screen:string)=>{await expect(page.locator('#app')).toHaveAttribute('data-screen',screen);await expect(nav(screen)).toHaveAttribute('aria-current','page');};
  const openDrawer=async()=>{await toggle.tap();await expect(drawer).toHaveClass(/\bopen\b/);await expect(drawer).not.toHaveAttribute('inert');await expect(drawer).toHaveAttribute('aria-hidden','false');await expect(toggle).toHaveAttribute('aria-expanded','true');await expect(backdrop).toBeVisible();};
  const assertClosed=async()=>{await expect(drawer).not.toHaveClass(/\bopen\b/);await expect(drawer).toHaveAttribute('inert','');await expect(drawer).toHaveAttribute('aria-hidden','true');await expect(toggle).toHaveAttribute('aria-expanded','false');await expect(backdrop).toBeHidden();await expect(toggle).toBeFocused();};
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  await assertScreen('dashboard');
  await doFeedback(page,'error');
  await expect(feedback).toHaveAttribute('aria-live','assertive');
  await expect(feedback.getByRole('heading',{name:'สถานะทดสอบ'})).toBeVisible();
  if(desktop){
   await expect(drawer).not.toHaveAttribute('inert');
   await expect(feedback).toHaveAttribute('popover','manual');
   await dismiss.click();
   await nav('highways').click();await assertScreen('highways');
  }else{
   await openDrawer();
   await expect(drawer.getByRole('alert')).toHaveCount(1);
   const contrasts=await feedback.evaluate(box=>{
    const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!;
    const rgba=(color:string)=>{c.clearRect(0,0,1,1);c.fillStyle=color;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data];};
    const light=(rgb:number[])=>rgb.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
    const bg=rgba(getComputedStyle(box).backgroundColor);
    const contrast=(node:Element)=>{const fg=rgba(getComputedStyle(node).color);const a=fg[3]/255,l1=light(bg)+.05,l2=light(fg.slice(0,3).map((x,i)=>x*a+bg[i]*(1-a)))+.05;return Math.max(l1,l2)/Math.min(l1,l2);};
    return {alpha:bg[3],title:contrast(box.querySelector('h2')!),detail:contrast(box.querySelector('p')!),dismiss:contrast(box.querySelector('.feedback-dismiss')!)};
   });
   expect(contrasts.alpha).toBe(255);
   expect(contrasts.title).toBeGreaterThanOrEqual(4.5);
   expect(contrasts.detail).toBeGreaterThanOrEqual(4.5);
   expect(contrasts.dismiss).toBeGreaterThanOrEqual(3);
   await expect(feedback).not.toHaveAttribute('popover');
   await nav('assetHistory').tap();
   await assertScreen('assetHistory');
   await assertClosed();
   await expect(feedback).toHaveAttribute('popover','manual');
   await feedback.getByRole('button',{name:'ลองอีกครั้ง'}).tap();
   await expect(page.locator('body')).toHaveAttribute('data-qa-feedback-retry','true');
   await expect(feedback).toBeHidden();

   await openDrawer();
   await doFeedback(page,'error');
   await expect(drawer.getByRole('alert')).toContainText('ข้อมูลทดสอบ ไม่บันทึก');
   await dismiss.tap();await expect(feedback).toBeHidden();
   await doFeedback(page,'loading');
   await expect(drawer.getByRole('status').getByRole('progressbar')).toHaveAttribute('aria-valuenow','42');
   await nav('highways').tap();
   await assertScreen('highways');await assertClosed();
   // Loading has returned to its non-modal surface; it must not cover the opener.
   await openDrawer();await expect(drawer.getByRole('status').getByRole('progressbar')).toHaveCount(1);
   await page.keyboard.press('Escape');await assertClosed();
   await expect(feedback).toHaveAttribute('popover','manual');await dismiss.tap();
   await openDrawer();await backdrop.tap({position:{x:(page.viewportSize()!.width-8),y:200}});await assertClosed();
   const dockMore=page.locator('#mobile-dock-more');
   if(await dockMore.isVisible()){
    await expect(dockMore).toHaveAttribute('aria-controls','app-sidebar');await expect(dockMore).toHaveAttribute('aria-expanded','false');
    await dockMore.tap();await expect(drawer).not.toHaveAttribute('inert');await expect(dockMore).toHaveAttribute('aria-expanded','true');await expect(toggle).toHaveAttribute('aria-expanded','true');
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveAttribute('inert','');await expect(toggle).toHaveAttribute('aria-expanded','false');await expect(dockMore).toHaveAttribute('aria-expanded','false');await expect(dockMore).toBeFocused();
   }
   await openDrawer();await page.goBack();await assertScreen('assetHistory');await assertClosed();
   await openDrawer();await drawer.locator('[data-brand-home],.brand').first().tap();await assertScreen('dashboard');await assertClosed();
   await openDrawer();await nav('highways').tap();await assertScreen('highways');await assertClosed();
  }

  await page.locator('[data-hw-tab="routes"]').click();
  const pane=page.locator('[data-hw-mobile-pane="table"]').filter({visible:true});
  if(await pane.count())await pane.click();
  await page.locator('[data-hw-action="add-route"]').filter({visible:true}).first().click();
  const modal=page.locator('#modal[open]');
  await expect(modal.locator('#hw-route-form')).toBeVisible();
  await doFeedback(page,'error');await expect(modal.getByRole('alert').filter({hasText:'สถานะทดสอบ'})).toHaveCount(1);
  await expect(feedback).toHaveAttribute('popover','manual');await dismiss.click();
  await modal.locator('[data-close]').first().click();
  await expect(modal).toHaveCount(0);await expect(feedback).toBeHidden();
  assertPinned();
 });
}

test('actual slow highway data read does not obstruct a second drawer touch',async({page},info)=>{
 test.skip(info.project.name==='desktop-reference','mobile drawer only');
 let release!:()=>void;
 const pending=new Promise<void>(resolve=>{release=resolve;});
 const assertPinned=await mockReads(page,{name:'pn2_highway_list_registry',release:pending});
 try{
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  const drawer=page.locator('#app-sidebar'),toggle=page.locator('#mobile-menu');
  const nav=(key:string)=>drawer.locator(`button[data-view="${key}"]`);
  await expect(page.locator('#app')).toHaveAttribute('data-screen','dashboard');
  await toggle.tap();await nav('highways').tap();
  const feedback=page.locator('#operation-feedback[data-phase="loading"]');
  await expect(feedback.getByRole('progressbar')).toBeVisible();
  await toggle.tap();
  await expect(drawer.locator('#operation-feedback').getByRole('progressbar')).toBeVisible();
  await nav('catalog').tap();await expect(page.locator('#app')).toHaveAttribute('data-screen','catalog');
  await expect(drawer).toHaveAttribute('inert','');await expect(toggle).toBeFocused();
 }finally{release();}
 assertPinned();
});
