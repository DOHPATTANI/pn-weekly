import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
test.use({serviceWorkers:'block'});
const ongoing={id:'qa-ongoing',title:'งานสมมุติ 1',contract:'สัญญาสมมุติ 01',year:2569,funding:'DOH',start:'2026-01-01',end:'2026-12-31',amount:1000,duration:365,category:'UNCATEGORIZED',extensions:[]};
const expired={...ongoing,id:'qa-expired',title:'งานสมมุติ 2',contract:'สัญญาสมมุติ 02',end:'2026-05-01',duration:121};
const entry={actual:50,plan:70,weekly:5,payment:'รอส่งมอบงาน',note:'',confirmed:true};
const archive={id:'qa-archive',title:'สัปดาห์ทดสอบเก่า',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12',year:2569,funding:'DOH',locked:true,entries:{[ongoing.id]:entry,[expired.id]:entry},snapshots:{[ongoing.id]:ongoing,[expired.id]:expired}};
const draft={...archive,id:'qa-draft',title:'สัปดาห์ทดสอบปัจจุบัน',start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19',locked:false};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[ongoing,expired],reports:[archive,draft],years:[2569],settings:{}}));

for(const mode of ['light','dark'])test(`Weekly desktop rows and mobile cards show one exact status badge (${mode})`,async({page},info)=>{
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode})),mode);
 test.skip(!['mobile-390','desktop-reference'].includes(info.project.name));
 const mobile=info.project.name==='mobile-390';
 if(mobile)await page.setViewportSize({width:390,height:844});
 const unexpected:string[]=[];
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  const method=url.pathname.split('/').at(-1)!;
  if(/^pn2_load_(scope|screen)$/.test(method))return r.fulfill({json:workspace});
  if(method==='pn2_load_report_detail')return r.fulfill({json:{revision:1,report:archive,previousEntries:{}}});
  if(method==='pn2_load_branding'||method==='pn2_load_weekly_mobile_archive_progress_v1')return r.fulfill({json:{}});
  unexpected.push(method);return r.abort();
 });
 await page.goto('/weekly');
 const period=page.locator('#report-select');
 await period.selectOption(draft.id);
 const row=(id:string)=>page.locator('.weekly-table tr[data-id="'+id+'"]');
 const visible=(id:string)=>row(id).locator('.pn-weekly-contract-id .pill:visible');
 await expect(visible(ongoing.id)).toHaveText(['ระหว่างดำเนินการ']);
 await expect(visible(expired.id)).toHaveText(['หมดอายุสัญญา']);
 await expect(row(expired.id).locator('.pn-weekly-lifecycle')).toHaveCount(0);
 if(mobile){
  await expect(row(ongoing.id)).toHaveCSS('--weekly-record-fill',await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--status-warning-bg').trim()));
  const surface=(id:string)=>row(id).evaluate(el=>getComputedStyle(el).backgroundColor);
  expect(await surface(ongoing.id)).not.toBe(await surface(expired.id));
 }
 await period.selectOption(archive.id);
 if(mobile){
  const card=(contract:string)=>page.locator('.pn-archived-card').filter({has:page.getByText(contract,{exact:true})});
  await expect(card(ongoing.contract).locator('.pn-archived-identity .pill:visible')).toHaveText(['ระหว่างดำเนินการ']);
  await expect(card(expired.contract).locator('.pn-archived-identity .pill:visible')).toHaveText(['หมดอายุสัญญา']);
  expect(await card(ongoing.contract).evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(await card(expired.contract).evaluate(el=>getComputedStyle(el).backgroundColor));
 }else{
  await expect(page.locator('.pn-archived-cards')).toHaveCount(0);
  await expect(visible(expired.id)).toHaveText(['หมดอายุสัญญา']);
 }
 expect(unexpected).toEqual([]);
});
