import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';
import {buildPavementExchangeCsv} from '../../src/highway-import.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-route',route_code:'0042',official_name:'Synthetic road',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'Synthetic section',km_start_m:10000,km_end_m:30000,is_active:true};
const initial={id:'qa-keep',section_id:section.id,km_start_m:10000,km_end_m:11000,survey_year:2560,width_m:7,surface_type:'AC.',side:'both',is_active:true,province_name:'เดิม',lanes_left:2,lanes_right:2,updated_at:'2026-11-01T00:00:00Z'};

const origin='https://dohpattani.github.io';
const exact={ 'app.js':'1149e99e8c7ce280c9e9147c34005bdd51154047', 'roadnet.js':'2c86735faa15be91f5b94207ce4a5cb590aa2acf' };
test.use({serviceWorkers:'block'});
test('published pavement preview accepts 0/1 without writing or clearing blanks',async({page})=>{
 const blockedWrites:string[]=[];
 const assetJobs:Promise<void>[]=[];
 const seen=new Set<string>();
 page.on('response',r=>{
  const u=new URL(r.url()),name=u.pathname.split('/').at(-1)!;
  if(u.origin!==origin||!(name in exact))return;
  assetJobs.push((async()=>{
   expect(r.ok()).toBe(true);
   const data=await r.body();
   const hash=createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
   expect(hash).toBe(exact[name as keyof typeof exact]);seen.add(name);
  })());
 });
 await page.route('**/*',req=>{
  const request=req.request(),u=new URL(request.url());
  if(u.origin===origin && u.pathname.startsWith('/pn-weekly/') && request.method()==='GET')return req.continue();
  if(!u.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=u.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_list_segments')return req.fulfill({json:{pavement_details_csv_v2:true,segments:request.postDataJSON().requested_kind==='pavement'?[initial]:[]}});
  blockedWrites.push(rpc);return req.abort();
 });
 await page.goto(origin+'/pn-weekly/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 const mobileTable=page.locator('[data-hw-mobile-pane=table]');
 if(await mobileTable.isVisible())await mobileTable.click();
 await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).click();
 await page.locator('[data-hw-import-csv]').click();
 const form=page.locator('#pn-csv-form');
 await form.locator('[name=routeId]').selectOption(road.id);
 await form.locator('[name=sectionId]').selectOption(section.id);
 await form.locator('[name=file]').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(buildPavementExchangeCsv([{route_code:"0042",section_code:"0201",side:"both",km_start_m:10000,km_end_m:11000,lanes_left:0,lanes_right:1,province_name:null}]))});

 await form.locator('[data-csv-prepare]').click();
 await expect(form.locator('.hw-import-card p[role=status]').first()).toContainText('เพิ่มใหม่ 0 · เปลี่ยน 1 · เหมือนเดิม (ข้าม) 0 · ขัดกัน 0');
 const table=form.locator('.pn-csv-review-scroll tbody');
 const left=table.getByRole('row').filter({has:page.getByRole('cell',{name:'lanes_left',exact:true})});
 const right=table.getByRole('row').filter({has:page.getByRole('cell',{name:'lanes_right',exact:true})});
 await expect(left.getByRole('cell').last()).toHaveText('0');
 await expect(right.getByRole('cell').last()).toHaveText('1');
 await expect(table.getByRole('cell',{name:'province_name',exact:true})).toHaveCount(0);
 await expect(form.locator('[data-hw-action="confirm-csv-review"]')).toBeVisible();
 // roadnet.js can remain lazy on the CSV tab; fetch the exact public asset read-only.
 const roadnet=await page.request.get(origin+'/pn-weekly/roadnet.js',{maxRedirects:0});
 expect(roadnet.ok()).toBe(true);
 const bytes=await roadnet.body();
 expect(createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')).toBe(exact['roadnet.js']);
 await Promise.all(assetJobs);
 expect(seen.has('app.js')).toBe(true);
 expect(blockedWrites).toEqual([]);
});
