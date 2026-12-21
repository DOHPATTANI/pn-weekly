import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const projects=[{id:'qa-A',budgetAccount:'QA 100 งานผิวทาง'},{id:'qa-B',budgetAccount:'QA 200 งานสะพาน'}].map(p=>({...p,contract:p.id,title:p.id,year:2569,funding:'DOH',start:'2026-10-01',end:'2027-09-30',duration:365,category:'UNCATEGORIZED',extensions:[],contractor:'QA'}));
const entries=Object.fromEntries(projects.map(p=>[p.id,{plan:50,weekly:0,actual:10,payment:'รอส่งมอบงาน',note:'',confirmed:false}]));
const report={id:'qa-week',title:'รอบที่ 1',start:'2026-12-01',end:'2026-12-07',year:2569,funding:'DOH',locked:false,entries};
const ws={...applyWorkCodeCatalog(normalizeState({version:1,revision:11,years:[2569],projects,reports:[report]})),loadedScope:{funding:'DOH',year:2569,reportId:report.id}};
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('Dashboard budget uses shared searchable choices without touching the header or attempting writes',async({page,hasTouch})=>{
 const denied:string[]=[],errs:string[]=[];
 page.on('pageerror',e=>errs.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),rpc=url.pathname.split('/').at(-1)||'';
  if(url.hostname==='127.0.0.1')return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(rpc==='pn2_load_screen')return route.fulfill({json:ws});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  denied.push(rpc);return route.abort();
 });
 const press=(loc:ReturnType<typeof page.locator>)=>hasTouch?loc.tap():loc.click();
 await page.goto('/dashboard');
 const native=page.locator('#dashboard-budget'),trigger=page.locator('#registry-filter-budget-trigger');
 const search=page.locator('#registry-filter-budget-search'),list=page.locator('#registry-filter-budget-list'),rows=page.locator('#dashboard-project-table tbody tr[data-id]');
 await press(page.locator('#dashboard-tools-toggle'));
 // Every data select added to this shared drawer must retain its native value
 // through the same picker; the separate global scope is intentionally native.
 expect(await page.locator('#dashboard-tools-panel select').evaluateAll(fields=>fields.filter(el=>{
  const label=el.closest('label');
  return !label?.hidden||!label.nextElementSibling?.querySelector('.pn-smart-choice-trigger');
 }).map(el=>el.id||el.getAttribute('name')))).toEqual([]);
 await expect(rows).toHaveCount(2);
 await expect(page.locator('#category-filter:visible')).toHaveCount(0);
 await press(trigger);
 await search.fill('ไม่พบแน่นอน');
 await expect(list.getByRole('option')).toHaveCount(0);
 await press(page.locator('#registry-filter-budget-popup').getByRole('button',{name:'ล้างคำค้น'}));
 await expect(list.getByRole('option')).toHaveCount(3);
 await search.press('Escape');
 await expect(trigger).toBeFocused();
 await expect(native).toHaveValue('');
 await press(trigger);
 await search.fill('200');
 await expect(list.getByRole('option')).toHaveCount(1);
 await press(list.getByRole('option',{name:'QA 200 งานสะพาน'}));
 await expect(native).toHaveValue('QA 200 งานสะพาน');
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toHaveAttribute('data-id','qa-B');
 await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
 await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
 await press(page.locator('#dashboard-clear'));
 await expect(native).toHaveValue('');
 await expect(rows).toHaveCount(2);
 expect(denied).toEqual([]);expect(errs).toEqual([]);
});
