import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-REG',year:2569,funding:'DOH',contract:'QA 01/2569',title:'Synthetic contract management fixture',
 start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',extensions:[],segments:[{routeNumber:'0042',controlSection:'0201',sectionName:'Fixture',kmStart:'69+759',kmEnd:'69+811'}]};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});
test('contract work-span actions only appear in management mode',async({page})=>{
 const mutations:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const n=url.pathname.split('/').at(-1)??'';
  if(n==='pn2_load_screen')return route.fulfill({json:workspace});
  if(n==='pn2_load_branding')return route.fulfill({json:{}});
  if(/^pn2_/.test(n)&&!/^pn2_(?:load_|highway_list_)/.test(n))mutations.push(n);
  return route.abort();
 });
 await page.goto('/projects');
 await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();
 await page.locator('[data-registry-edit]').first().click();
 const table=page.locator('#modal .segment-edit-table');
 const button=page.locator('#modal .route-editor .pn-standalone-table-controls button');
 const remove=table.locator('[data-remove-segment]').first();
 await expect(remove).toBeAttached();
 await expect(button).toHaveAttribute('aria-expanded','false');
 await expect(remove).toBeHidden();
 await button.click();
 await expect(button).toHaveAccessibleName('ยกเลิกการเลือก');
 await expect(remove).toBeVisible();
 await button.click();
 await expect(button).toHaveAccessibleName('จัดการ');
 await expect(remove).toBeHidden();
 expect(mutations).toEqual([]);
});
