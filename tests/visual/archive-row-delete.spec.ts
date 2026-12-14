import { expect, test, type Page } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const projects=['FROZEN-12','KEEP-13'].map((contract,i)=>({
 id:'archive-delete-fixture-'+i,contract,title:'Synthetic fixture '+i,year:2569,funding:'DOH',
 start:'2026-01-01',end:'2026-12-31',duration:365,amount:100,category:'UNCATEGORIZED',extensions:[]
}));
const entries=Object.fromEntries(projects.map(p=>[p.id,{plan:97,actual:93,weekly:0,confirmed:true,payment:'รอส่งมอบงาน',note:''}]));
const snapshots=Object.fromEntries(projects.map(p=>[p.id,p]));
const closed={id:'archive-delete-closed',title:'สัปดาห์ทดสอบ',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',
 year:2569,funding:'DOH',locked:true,lockedAt:'2026-11-30T01:00:00Z',entries,snapshots};
const earlier={...closed,id:'archive-delete-earlier',start:'2026-11-17',end:'2026-11-23',reference:'2026-11-23'};
const target=projects[0].id;
const next=projects[1].id;

async function selectRow(page:Page,id:string,mobile:boolean){
 if(mobile){
  const table=page.locator('.weekly-table');
  if(!await table.evaluate(el=>el.classList.contains('selection-active')))await page.locator('.weekly-table-panel [data-selection-mode]').click();
  await table.locator('tr[data-id="'+id+'"] .management-column [data-row-details]').click();
 }else{
  const row=page.locator('.weekly-table tr[data-id="'+id+'"]');
  await row.focus();await page.keyboard.press('Enter');
 }
 await expect(page.locator('#modal[open]')).toBeVisible();
}

test.use({serviceWorkers:'block'});
for(const scenario of ['supported','unsupported','ambiguous','revision-conflict']){
 test('locked archive single row removal: '+scenario,async({page},info)=>{
  const mobile=info.project.name.startsWith('mobile-390');
  await page.setViewportSize({width:mobile?390:1440,height:920});
  let detailReads=0,screenReads=0;
  const commands:Record<string,unknown>[]=[];
  const unexpected:string[]=[];
  const fixture=applyWorkCodeCatalog(normalizeState({
   version:1,revision:11,years:[2569],reports:[structuredClone(closed),structuredClone(earlier)],projects:structuredClone(projects),contractors:[],settings:{}
  }));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();
   if(!u.hostname.endsWith('.supabase.co'))return route.abort();
   const rpc=u.pathname.split('/').at(-1)!;
   if(rpc==='pn2_load_screen'){screenReads++;return route.fulfill({json:fixture});}
   if(rpc==='pn2_load_report_detail'){
    detailReads++;
    const {requested_report:reportId}=route.request().postDataJSON();
    const report=fixture.reports.find(r=>r.id===reportId);
    return route.fulfill({json:{revision:fixture.revision,report,
     ...(scenario==='unsupported'?{}:{archiveRowDeletion:{version:1,reportId,revision:fixture.revision}})}});
   }
   if(rpc==='pn2_amend_report_delta'){
    const request=route.request().postDataJSON();commands.push(request);
    if(scenario==='revision-conflict')return route.fulfill({status:409,json:{message:'ข้อมูลเปลี่ยนแล้ว'}});
    if(scenario==='ambiguous')return route.fulfill({json:{revision:12}});
    const report=fixture.reports.find(r=>r.id===closed.id);
    delete report.entries[target];delete report.snapshots[target];
    report._archiveRemovedEntryIds=[target];
    fixture.revision=12;
    return route.fulfill({json:{archiveRowDeletion:{version:1,reportId:closed.id,entryId:target,revision:12}}});
   }
   unexpected.push(rpc);return route.abort();
  });
  await page.goto('/weekly');
  await expect(page.locator('#report-select')).toHaveValue(closed.id);
  await selectRow(page,target,mobile);
  const modal=page.locator('#modal'),launch=modal.locator('[data-archive-row-delete]');
  await expect.poll(()=>detailReads).toBe(1);
  if(scenario==='unsupported'){
   await expect(launch).toHaveCount(0);
   expect(commands).toEqual([]);expect(unexpected).toEqual([]);
   return;
  }
  await launch.click();
  const confirmation=modal.locator('[data-archive-delete-confirm]');
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText(projects[0].contract);
  await expect(confirmation).toHaveJSProperty('tagName','DIALOG');
  await expect(confirmation).toContainText('ยืนยันลบ');
  await expect(confirmation.locator('[data-archive-delete-cancel]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(confirmation).toHaveCount(0);
  await expect(launch).toBeFocused();
  expect(commands).toEqual([]);
  await modal.locator('[data-close]').click();
  await selectRow(page,next,mobile);
  await expect(launch).toBeVisible();
  expect(detailReads).toBe(1);
  await modal.locator('[data-close]').click();
  await selectRow(page,target,mobile);
  await launch.click();
  const initialReads=screenReads;
  await confirmation.locator('[data-archive-delete-submit]').click();
  await expect(modal).not.toBeVisible();
  await expect.poll(()=>screenReads).toBeGreaterThan(initialReads);
  expect(commands).toEqual([{report_id:closed.id,entries_patch:{'$archive-row-delete-v1':{entryId:target}},expected_revision:11}]);
  await expect(page.locator('.weekly-table tr[data-id="'+next+'"]')).toHaveCount(1);
  await expect(page.locator('.weekly-table tr[data-id="'+target+'"]')).toHaveCount(scenario==='supported'?0:1);
  await expect(page.getByText('ลบรายการออกจากรายงานนี้แล้ว',{exact:true})).toHaveCount(scenario==='supported'?1:0);
  expect(fixture.reports.find(r=>r.id===earlier.id).entries[target]).toBeTruthy();
  expect(fixture.projects).toHaveLength(2);
  expect(unexpected).toEqual([]);
 });
}
