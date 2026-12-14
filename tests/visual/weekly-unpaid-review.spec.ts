
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const ids=Array.from({length:47},(_,i)=>i<42?'QA-PAID-'+i:'QA-UNPAID-'+i);
const projects=ids.map(id=>({id,contract:id,title:'Synthetic '+id,year:2569,funding:'DOH',category:'QA',start:'2026-01-01',end:'2026-12-31',duration:365,extensions:[],contractor:'QA',supervisor:'QA'}));
const paid={plan:100,weekly:0,actual:100,note:'Synthetic settled',payment:'เบิกจ่ายแล้ว',paymentDate:'2026-10-08',deliveryDate:'2026-10-05',acceptanceDate:'2026-10-06',confirmed:false};
const previousUnpaid={plan:50,weekly:10,actual:25,note:'Synthetic pending',payment:'รอส่งมอบงาน',confirmed:false};
const previousEntries=Object.fromEntries(ids.map((id,i)=>[id,i<42?{...paid}:{...previousUnpaid}]));
const previous={id:'QA-PRIOR',title:'Synthetic prior weekly report',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12',year:2569,funding:'DOH',locked:true,entries:previousEntries,snapshots:Object.fromEntries(projects.map(p=>[p.id,p]))};
const current={id:'QA-CURRENT',title:'Synthetic current weekly report',start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19',year:2569,funding:'DOH',locked:false,entries:Object.fromEntries(ids.map((id,i)=>[id,i<42?{...paid}:{...previousUnpaid,weekly:5,actual:30}]))};
const seed=applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects,categories:[{id:'QA',name:'Synthetic'}],settings:{},reports:[current,previous],audit:[]}));
const workspace={...seed,loadedScope:{reportId:current.id,funding:'DOH',year:2569,previousEntries}};
test.use({serviceWorkers:'block'});
test('42 already-paid rows stay in the report but only five need review even without proof', async({page})=>{
 const writes:string[]=[];
 page.on('pageerror',e=>console.error(e.stack));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),rpc=url.pathname.split('/').at(-1)??'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(['pn2_load_screen','pn2_load_scope','pn2_revalidate_scope'].includes(rpc))return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(/save|amend|patch|delete|commit/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/weekly');
 await expect(page.locator('#report-select')).toHaveValue(current.id);
 const status=page.locator('.weekly-archive-status');
 await expect(status).toContainText('0 / 5 รายการ');
 await expect(page.locator('.weekly-table tr[data-id^=QA-PAID]').first()).toBeVisible();
 await status.locator('[data-action=lock]').click();
 const dialog=page.locator('#modal[open]');
 await expect(dialog.locator('.archive-issues .notice')).toHaveCount(5);
 await expect(dialog.locator('.archive-issues')).not.toContainText('QA-PAID-');
 await expect(dialog.locator('.archive-issues')).toContainText('QA-UNPAID-46');
 await expect(dialog.locator('[data-archive-confirm]')).toBeVisible();
 await dialog.locator('[data-archive-back]').click();
 expect(writes).toEqual([]);
});
