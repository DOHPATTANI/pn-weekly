import {test,expect,type Page} from '@playwright/test';
import {normalizeState,applyWorkCodeCatalog} from '../../app.js';
type Scope={funding:string;year:number};
const dto=(funding='DOH',year=2569,revision=11,years=[2568,2569])=>{
 const id='fixture-project-'+funding+year, report='fixture-report-'+funding+year, end=year===2568?'2025-07-14':'2026-07-13';
 const project={id,title:'QA '+funding,contract:id,year,funding,contractor:'QA',start:'2025-07-01',end,duration:14,category:'UNCATEGORIZED',extensions:[]};
 const ws=applyWorkCodeCatalog(normalizeState({version:1,revision,years,activeFunding:funding,projects:[project],contractRegistry:[],reports:[{id:report,title:'สัปดาห์ที่ 1',year,funding,end,start:end,locked:true,entries:{[id]:{actual:funding==='DOH'?40:80,plan:60,weekly:0,confirmed:false}},snapshots:{[id]:project}}]}));
 return {...ws,revision,loadedScope:{funding,year,reportId:report}};
};
test.use({serviceWorkers:'block'});

test('Dashboard uses only the institutional year and funding controls',async({page})=>{
 const reads:Scope[]=[],writes:string[]=[],errors:string[]=[];
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({year:2569,funding:'DOH'})));
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(u.hostname))return route.continue();
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc)){
   const body=route.request().postDataJSON()||{};
   const funding=body.requested_funding||'DOH',year=body.requested_year||2569;
   reads.push({funding,year});return route.fulfill({json:dto(funding,year)});
  }
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(/patch|save|delete|commit/.test(rpc))writes.push(rpc);return route.abort();
 });
 await page.goto('/dashboard');
 await expect(page.locator('.dash-executive-metrics')).toBeVisible();
 await expect(page.locator('#dashboard-browse')).toHaveCount(0);
 await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
 await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
 await page.locator('#institutional-scope #year').selectOption('2568');
 await expect.poll(()=>reads.some(r=>r.year===2568&&r.funding==='DOH')).toBe(true);
 await expect(page.locator('.dash-executive-metrics')).toBeVisible();
 await expect(page.locator('#dashboard-browse')).toHaveCount(0);
 await expect(page.locator('#institutional-scope #year')).toHaveValue('2568');
 await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
 expect(writes).toEqual([]);expect(errors).toEqual([]);
});
