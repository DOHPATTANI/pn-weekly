import {createHash} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,createReport,normalizeState} from '../../app.js';

const projectIds=['QA-PAID-BEFORE','QA-PAID-NOW','QA-UNPAID','QA-NEEDS-DATE'];
const projects=projectIds.map(id=>({id,contract:id,title:'Synthetic '+id,year:2569,funding:'DOH',category:'CAT',start:'2026-01-01',end:'2026-12-31',duration:365,extensions:[],contractor:'QA',supervisor:'QA'}));
const before={start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12'};
const activeRange={start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19'};
const paid={plan:100,weekly:100,actual:100,note:'Synthetic previous',payment:'เบิกจ่ายแล้ว',paymentDate:'2026-10-12',deliveryDate:'2026-10-09',acceptanceDate:'2026-10-10',confirmed:true};
const pending={plan:100,weekly:75,actual:75,note:'Synthetic open',payment:'รอส่งมอบงาน',paymentDate:'',deliveryDate:'',acceptanceDate:'',confirmed:true};
const seed=applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects,categories:[{id:'CAT',name:'Synthetic'}],settings:{},reports:[],audit:[]}));
const previous={id:'QA-ARCHIVE',...before,year:2569,funding:'DOH',title:'สัปดาห์ที่ 1',locked:true,entries:{
 'QA-PAID-BEFORE':paid,'QA-PAID-NOW':pending,'QA-UNPAID':pending,'QA-NEEDS-DATE':{...paid,paymentDate:''}
},snapshots:Object.fromEntries(projects.map(p=>[p.id,p])),settingsSnapshot:seed.settings};
seed.reports=[previous];
const current=createReport(seed,activeRange,2569,'DOH');
current.entries['QA-PAID-BEFORE'].confirmed=true;
current.entries['QA-PAID-NOW']={...paid,weekly:25,paymentDate:'2026-10-18',confirmed:false};
current.entries['QA-NEEDS-DATE']={...paid,weekly:0,paymentDate:'',confirmed:false};
const proofs=['QA-PAID-BEFORE','QA-PAID-NOW'];
const workspace={...seed,reports:[previous,current],loadedScope:{reportId:current.id,funding:'DOH',year:2569,previousEntries:previous.entries}};
test.use({serviceWorkers:'block'});
test('archived weekly reports render only one Manage eye and no inline details at every breakpoint',async({page})=>{
 const assets={"app.js":"3886012be810c2015cc55c6f770d880ea983bf29","styles.css":"90cc9869a226ccdd845ee1061a90153e13acaea6","weekly-page.js":"6325146b114baa7336a283e1184a6b87ce593950"},seen=new Set<string>();
 await page.addInitScript(()=>{if(location.pathname==='/pn-weekly/')sessionStorage.setItem('pn-spa-redirect','/pn-weekly/weekly');});
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),name=url.pathname.split('/').at(-1)??'';
  if(url.origin==='https://dohpattani.github.io'){
   if(req.method()!=='GET'||!url.pathname.startsWith('/pn-weekly/')||url.pathname.endsWith('/seed.json'))return route.abort();
   if(!Object.hasOwn(assets,name))return route.continue();
   const response=await route.fetch(), bytes=await response.body();
   const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
   expect(hash).toBe(assets[name as keyof typeof assets]);
   seen.add(name);return route.fulfill({response,body:bytes});
  }
  if(url.pathname.endsWith('/pn2_load_screen')||url.pathname.endsWith('/pn2_load_scope'))return route.fulfill({json:{...workspace,reports:[previous],loadedScope:{reportId:previous.id,funding:'DOH',year:2569}}});
  if(url.pathname.endsWith('/pn2_load_branding'))return route.fulfill({json:{}});
  return route.abort();
 });
 await page.goto('https://dohpattani.github.io/pn-weekly/');
 await expect(page.locator('#report-select')).toHaveValue(previous.id);
 await expect(page.locator('select[data-entry=payment]').first()).toBeDisabled();
 const table=page.locator('.weekly-table'),row=table.locator('tr[data-id="QA-UNPAID"]');
 const manage=page.locator('.weekly-table-panel [data-selection-mode]');
 const eye=row.locator('[data-row-details]');
 for(const width of [320,390,640,641,768,818,850,851,1440,1659]){
  await page.setViewportSize({width,height:900});
  await expect(row.locator('td:not(.management-column) [data-row-details]')).toHaveCount(0);
  await expect(page.locator('.pn-archived-card .pn-archived-open')).toHaveCount(0);
  await expect(eye).toBeHidden();
  await manage.click();
  await expect(row.locator('.management-column [data-pn-icon-action=detail]')).toHaveCount(1);
  await expect(eye).toBeVisible();
  await expect(eye).toHaveAccessibleName(/ดูรายละเอียด/);
  await expect(eye.locator('svg')).toBeVisible();
  await expect(row.locator('[data-weekly-manage-delete],[data-weekly-manage-edit]')).toHaveCount(0);
  if(width===390||width===818){
   await eye.click();
   await expect(page.locator('#modal[open] .row-detail')).toBeVisible();
   await page.keyboard.press('Escape');
   await expect(page.locator('#modal')).not.toBeVisible();
   await expect(eye).toBeFocused();
  }
  await manage.click();
  await expect(eye).toBeHidden();
 }
 expect([...seen].sort()).toEqual(Object.keys(assets).sort());
});
