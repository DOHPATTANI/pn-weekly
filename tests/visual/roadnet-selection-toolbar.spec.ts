import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const route={id:'sel-route',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'sel-section',route_id:route.id,section_code:'0201',section_name:'ตอนทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};
const rows=Array.from({length:12},(_,i)=>({id:'sel-'+(i+1),section_id:section.id,km_start_m:10000+i*100,
 km_end_m:10025+i*100,side:'both',is_active:true,note:'INTERNAL-QA'}));
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],reports:[],years:[2569],
 settings:{highwayConfig:{features:{longdoMap:false}}}}));
test.use({serviceWorkers:'block'});
test('Roadnet Manage selects filtered rows, exports only selected CSV, edits exactly one and clears on cancel',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference','One worker drives the 819 and 390 reflow cases');
 test.setTimeout(120000);
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(({workspace,route,section,rows})=>{
  const saved=window.fetch.bind(window);
  (window as Window & {selectionDenied?:string[]}).selectionDenied=[];
  window.fetch=(input,init)=>{
   const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
   if(!url.hostname.endsWith('.supabase.co'))return saved(input,init);
   const rpc=url.pathname.split('/').at(-1);
   const reply=(data:unknown)=>Promise.resolve(new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}));
   if(rpc==='pn2_load_screen')return reply(workspace);
   if(rpc==='pn2_load_branding')return reply({});
   if(rpc==='pn2_highway_list_registry')return reply({routes:[route],sections:[section],audit:[]});
   if(rpc==='pn2_highway_list_segments'){
    const kind=JSON.parse(String(init?.body??'{}')).requested_kind;
    return reply({kind,section_id:null,segments:rows.map(row=>kind==='pavement'
     ?{...row,survey_year:2569,surface_type:'AC',width_m:7,lanes_left:1,lanes_right:1}
     :{...row,row_width_left_m:17.5,row_width_right_m:22.5})});
   }
   if(rpc==='pn2_highway_list_import_batch')return reply({batches:[]});
   (window as Window & {selectionDenied?:string[]}).selectionDenied?.push(rpc??'unknown');
   return Promise.reject(Error('Fixture reads only'));
  };
 },{workspace,route,section,rows});
 await page.route(/^https?:\/\/(?!127\.0\.0\.1[:/]|localhost[:/])/,request=>request.abort());
 await page.setViewportSize({width:819,height:900});
 await page.goto('/highways',{waitUntil:'domcontentloaded'});
 await expect(page.locator('[data-hw-tab="pavement"]')).toBeVisible({timeout:35000});
 for(const [kind,width] of [['pavement',819],['row',390]] as const){
  await page.setViewportSize({width,height:900});
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  const table=page.locator('[data-table-owner="highways-'+kind+'"]');
  const toolbar=page.locator('.selection-toolbar[data-selection-for="highway-ledger:'+kind+'"]');
  const mode=toolbar.locator('[data-selection-mode]');
  const edit=toolbar.locator('[data-selection-edit]');
  await expect(mode).toHaveText('จัดการ');
  await expect(table.locator('[data-row-selector]:visible')).toHaveCount(0);
  await mode.click();
  await expect(toolbar.locator('[data-selection-confirm],[data-selection-review],[data-selection-delete]')).toHaveCount(0);
  await expect(toolbar.locator('[role=status]')).toContainText('เลือก 0 / 12');
  await expect(edit).toBeDisabled();
  await toolbar.locator('[data-select-all]').check();
  await expect(toolbar.locator('[role=status]')).toContainText('เลือก 12 / 12');
  await expect(edit).toBeDisabled();
  await toolbar.locator('[data-select-all]').uncheck();
  const first=table.locator('tbody [data-row-selector]').first();
  await first.check();
  await expect(toolbar.locator('[role=status]')).toContainText('เลือก 1 / 12');
  await expect(edit).toBeEnabled();
  const downloading=page.waitForEvent('download');
  await toolbar.locator('[data-selection-export]').click();
  const downloaded=await downloading;
  const csv=await readFile(await downloaded.path(),'utf8');
  expect(csv).toContain('10+000,10+025');
  expect(csv).not.toMatch(/10\+100|INTERNAL-QA|sel-section/);
  expect(csv.trim().split(/\r?\n/)).toHaveLength(2);
  await edit.click();
  const modal=page.locator('#modal[open]');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText(kind==='pavement'?'บัญชีผิวทาง':'บัญชีเขตทาง');
  await modal.getByRole('button',{name:'ปิด',exact:true}).last().click();
  await expect(modal).toHaveCount(0);
  await mode.click();
  await expect(mode).toHaveText('จัดการ');
  await mode.click();
  await expect(toolbar.locator('[role=status]')).toContainText('เลือก 0 / 12');
  await mode.click();
 }
 expect(await page.evaluate(()=>(window as Window & {selectionDenied?:string[]}).selectionDenied)).toEqual([]);
 expect(errors).toEqual([]);
});
