import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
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
 const unexpected:string[]=[];
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),name=url.pathname.split('/').at(-1)||'';
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(req.method()!=='POST'){unexpected.push(req.method()+':'+name);return route.abort();}
  const value=rpc(name,req.postDataJSON());
  if(value!==undefined){if(heldRead?.name===name)await heldRead.release;return route.fulfill({json:value});}
  unexpected.push(name);return route.abort();
 });
 return unexpected;
}
for(const theme of ['light','dark']){
 test(`mobile drawer and feedback preserve controls, navigation and focus (${theme})`,async({page},info)=>{
  const desktop=info.project.name==='desktop-reference';
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode,motion:false})),theme);
  const unexpected=await mockReads(page);
  const drawer=page.locator('#app-sidebar'),toggle=page.locator('#mobile-menu'),dismiss=page.getByRole('button',{name:'ปิดการแจ้งเตือน'});
  const feedback=page.locator('#operation-feedback'),backdrop=page.locator('#sidebar-backdrop');
  const nav=(key:string)=>drawer.locator(`button[data-view="${key}"]`);
  const assertScreen=async(screen:string)=>{await expect(page.locator('#app')).toHaveAttribute('data-screen',screen);await expect(nav(screen)).toHaveAttribute('aria-current','page');};
  const openDrawer=async()=>{await toggle.tap();await expect(drawer).toHaveClass(/\bopen\b/);await expect(drawer).not.toHaveAttribute('inert');await expect(drawer).toHaveAttribute('aria-hidden','false');await expect(toggle).toHaveAttribute('aria-expanded','true');await expect(backdrop).toBeVisible();};
  const assertClosed=async()=>{await expect(drawer).not.toHaveClass(/\bopen\b/);await expect(drawer).toHaveAttribute('inert','');await expect(drawer).toHaveAttribute('aria-hidden','true');await expect(toggle).toHaveAttribute('aria-expanded','false');await expect(backdrop).toBeHidden();await expect(toggle).toBeFocused();};
  await page.goto('/');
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
  expect(unexpected).toEqual([]);
 });
}

test('actual slow highway data read does not obstruct a second drawer touch',async({page},info)=>{
 test.skip(info.project.name==='desktop-reference','mobile drawer only');
 let release!:()=>void;
 const pending=new Promise<void>(resolve=>{release=resolve;});
 const unexpected=await mockReads(page,{name:'pn2_highway_list_registry',release:pending});
 try{
  await page.goto('/');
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
 expect(unexpected).toEqual([]);
});

for (const dismiss of ['Escape', 'Enter']) {
 test(`notification dismissal with ${dismiss} returns focus to its bell`, async ({page}) => {
  const unexpected=await mockReads(page);
  await page.goto('/');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','dashboard');
  const bell=page.getByRole('button',{name:'ศูนย์แจ้งเตือน'});
  const panel=page.getByRole('dialog',{name:'ศูนย์แจ้งเตือน'});
  await bell.press('Enter');
  await expect(panel).toBeVisible();
  await panel.getByRole('button',{name:'ปิด',exact:true}).press(dismiss);
  await expect(panel).toBeHidden();
  await expect(bell).toHaveAttribute('aria-expanded','false');
  await expect(bell).toBeFocused();
  expect(unexpected).toEqual([]);
 });
}

test('notification action moves focus to the destination dialog', async ({page}) => {
 const unexpected=await mockReads(page);
 await page.goto('/');
 await expect(page.locator('#app')).toHaveAttribute('data-screen','dashboard');
 const bell=page.getByRole('button',{name:'ศูนย์แจ้งเตือน'});
 const panel=page.getByRole('dialog',{name:'ศูนย์แจ้งเตือน'});
 await bell.press('Enter');
 await panel.getByRole('button',{name:'ดูศูนย์ตรวจสอบทั้งหมด'}).press('Enter');
 await expect(panel).toBeHidden();
 const destination=page.getByRole('dialog',{name:'รายการที่ควรตรวจสอบ'});
 await expect(destination).toBeVisible();
 await expect(destination.locator(':focus')).toHaveCount(1);
 expect(unexpected).toEqual([]);
});

for (const openerId of ['mobile-menu','mobile-dock-more']) {
 test(`drawer contains Tab in both directions and restores ${openerId}`,async({page},info)=>{
  test.skip(info.project.name!=='mobile-390','mobile drawer contract');
  const unexpected=await mockReads(page);
  await page.goto('/');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','dashboard');
  const drawer=page.locator('#app-sidebar');
  const opener=page.locator('#'+openerId);
  await opener.press('Enter');
  await expect(opener).toHaveAttribute('aria-expanded','true');
  await expect(drawer.locator(':focus')).toHaveCount(1);
  // Cycle beyond the total inner controls in both directions so boundary
  // escapes cannot be missed even when an optional control is rendered.
  const steps=1+await drawer.locator('a[href],button,input,select,textarea,[tabindex]').count();
  for (const key of ['Shift+Tab','Tab']) {
   for (let step=0;step<steps;step++) {
    await page.keyboard.press(key);
    expect(await drawer.locator(':focus').count(),`${key} escaped the drawer at step ${step+1}`).toBe(1);
   }
  }
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveAttribute('inert','');
  await expect(opener).toBeFocused();
  await opener.press('Enter');
  await drawer.getByRole('button',{name:'ทะเบียนทางหลวง',exact:true}).press('Enter');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','highways');
  await expect(drawer).toHaveAttribute('inert','');
  expect(unexpected).toEqual([]);
 });
}

for (const width of [320,390]) for (const theme of ['light','dark']) {
 test(`drawer touch targets are at least 44×44 at ${width}px (${theme})`,async({page},info)=>{
  test.skip(info.project.name!=='mobile-390','mobile drawer contract');
  await page.setViewportSize({width,height:844});
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode,motion:false})),theme);
  const unexpected=await mockReads(page);
  await page.goto('/');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','dashboard');
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',theme);
  const opener=page.locator('#mobile-menu');
  const drawer=page.locator('#app-sidebar');
  await opener.tap();
  await expect(drawer).toHaveClass(/\bopen\b/);
  const controls=[opener,drawer.getByRole('button',{name:'ปิดเมนู',exact:true}),...await drawer.locator('button[data-view]').all()];
  expect(controls).toHaveLength(13);
  for (const control of controls) {
   const bounds=await control.boundingBox();
   const label=await control.getAttribute('aria-label');
   expect.soft(bounds?.width,label??'menu button width').toBeGreaterThanOrEqual(44);
   expect.soft(bounds?.height,label??'menu button height').toBeGreaterThanOrEqual(44);
  }
  const last=drawer.getByRole('button',{name:'ตั้งค่าระบบ',exact:true});
  await last.tap();
  await expect(page.locator('#app')).toHaveAttribute('data-screen','settings');
  await expect(drawer).toHaveAttribute('inert','');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  expect(unexpected).toEqual([]);
 });
}
