import {test,expect} from '@playwright/test';
import {normalizeState,applyWorkCodeCatalog} from '../../app.js';
type Scope={funding:string;year:number};
const dto=({funding,year}:Scope,revision=11,years=[2568,2569],count=1)=>{
 const contractRegistry=Array.from({length:count},(_,i)=>({id:'QA-'+funding+'-'+year+'-'+i,contract:'QA-'+funding+'-'+year+'-'+i,title:'งานทดสอบ '+i,year,funding,start:'2025-07-01',end:'2025-07-14',duration:14,...(i===29?{deletedAt:'2026-01-01'}:{})}));
 return {...applyWorkCodeCatalog(normalizeState({version:1,revision,years,funding,projects:[],reports:[],contractRegistry})),revision,loadedScope:{year,funding,reportId:null}};
};
test.use({serviceWorkers:'block'});
test('Contract registry follows only the global year and funding controls',async({page})=>{
 const reads:Scope[]=[],unexpected:string[]=[],errors:string[]=[];
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({year:2569,funding:'DOH'})));
 page.on('pageerror',e=>errors.push(e.message));
 await page.context().route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_scope'||rpc==='pn2_load_screen'){
   const b=route.request().postDataJSON()||{};
   const scope={funding:b.requested_funding||'DOH',year:Number(b.requested_year||2569)};
   reads.push(scope);return route.fulfill({json:dto(scope)});
  }
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  unexpected.push(rpc||'no RPC');return route.abort();
 });
 const select=async(axis:string,value:string)=>page.locator('#institutional-scope '+axis).selectOption(value);
 await page.goto('/projects');
 const table=page.locator('.registry-panel-shell table');
 await expect(table).toContainText('QA-DOH-2569-0');
 await expect(page.locator('#registry-browse')).toHaveCount(0);
 await expect(page.locator('#registry-scope-year-trigger,#registry-scope-funding-trigger')).toHaveCount(0);
 await expect(page.getByText('ดูทะเบียนต่างปีหรือกลุ่มงบเฉพาะหน้านี้',{exact:true})).toHaveCount(0);
 await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
 await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
 await expect(page.locator('[data-action=new-project]')).toBeVisible();
 await select('#year','2568');await expect(table).toContainText('QA-DOH-2568-0');
 await expect(table).not.toContainText('QA-DOH-2569-0');
 await select('#funding-select','PROVINCE');await expect(table).toContainText('QA-PROVINCE-2568-0');
 await expect(table).not.toContainText('QA-DOH-2568-0');
 await expect(page.locator('#institutional-scope #year')).toHaveValue('2568');
 await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('PROVINCE');
 await expect(page.locator('#registry-browse')).toHaveCount(0);
 expect(reads.some(s=>s.year===2568&&s.funding==='PROVINCE')).toBe(true);
 expect(unexpected).toEqual([]);expect(errors).toEqual([]);
});
