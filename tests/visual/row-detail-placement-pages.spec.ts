import {createHash} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {buildPavementExchangeCsv} from '../../src/highway-import.js';

const site='https://dohpattani.github.io',root='/pn-weekly/';
const expected={'app.js':process.env.PN299_APP_BLOB,'styles.css':process.env.PN299_STYLES_BLOB,
 ...(process.env.PN299_HIGHWAYS_PAGE_BLOB?{'highway-page.js':process.env.PN299_HIGHWAYS_PAGE_BLOB}:{})};
const gitBlob=(data:Buffer)=>createHash('sha1').update('blob '+data.byteLength+'\0').update(data).digest('hex');
const road={id:'qa-299-route',route_code:'0042',official_name:'Synthetic #299 road',is_active:true};
const section={id:'qa-299-section',route_id:road.id,section_code:'0201',section_name:'Synthetic #299 section',km_start_m:10000,km_end_m:30000,is_active:true};
const report={id:'qa-299-report',year:2569,funding:'DOH',title:'Synthetic #299 report',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',locked:true,imported:true,entries:{},snapshots:{}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[report],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const prior={id:'qa-299-existing',section_id:section.id,km_start_m:10000,km_end_m:11000,survey_year:2560,width_m:7,surface_type:'AC.',side:'both',is_active:true,province_name:'เดิม',updated_at:'2026-11-01T00:00:00Z'};
const base={route_code:'0042',section_code:'0201',side:'both',km_start_m:10000,km_end_m:11000,lanes_left:2};
const csv=buildPavementExchangeCsv([base,{...base,km_start_m:11100,km_end_m:11200,lanes_left:0,lanes_right:1},{...base,route_code:'0043'}]);
test.use({serviceWorkers:'block'});

test('published #299 uses Manage or the preview row end without submitting a pavement import',async({page},info)=>{
 // Caller releases this only after independent deployment verification. No browser navigation without two exact hashes.
 for(const [asset,hash] of Object.entries(expected))expect(hash,asset).toMatch(/^[0-9a-f]{40}$/);
 const checked=new Set<string>(),assetErrors:string[]=[],unknownRpc:string[]=[],blockedWrites:string[]=[],appErrors:string[]=[],documents:string[]=[];
 page.on('pageerror',err=>appErrors.push(err.name)); // Never print fixture rows, request payloads, cookies or headers.
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),name=url.pathname.split('/').at(-1)??'';
  if(url.origin===site&&url.pathname.startsWith(root)&&req.method()==='GET'){
   const staticAsset=/\.(?:js|css|ttf|woff2?|png|ico|svg|webmanifest)$/i.test(url.pathname);
   const shellDoc=req.isNavigationRequest()&&[root,root+'index.html',root+'highways',root+'highways/'].includes(url.pathname);
   if(!staticAsset&&!shellDoc)return route.abort();
   const fromPages=await route.fetch({maxRedirects:0});
   if(shellDoc)documents.push(url.pathname+' status '+fromPages.status());
   if(fromPages.status()>=300&&fromPages.status()<400){assetErrors.push(name+':redirect');return route.abort();}
   const pin=expected[name as keyof typeof expected];
   if(pin){const bytes=await fromPages.body();if(!fromPages.ok()||gitBlob(bytes)!==pin){assetErrors.push(name+':hash mismatch');return route.abort();}checked.add(name);}
   return route.fulfill({response:fromPages,headers:{...fromPages.headers(),'cache-control':'no-store'}});
  }
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,x-client-info,prefer'}});
  if(req.method()!=='POST')return route.abort();
  const reply=(json:unknown)=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
  // All recognized RPCs are served locally, including startup reads. Never route a mutation externally.
  if(['pn2_load_screen','pn2_load_scope','pn2_load_workspace','pn2_load_active_workspace'].includes(name))return reply(workspace);
  if(name==='pn2_load_report_detail')return reply({...workspace,report,revision:1});
  if(name==='pn2_load_branding')return reply({});
  if(name==='pn2_highway_list_registry')return reply({routes:[road],sections:[section],audit:[]});
  if(name==='pn2_highway_list_import_batch')return reply({batch:null,batches:[],rows:[]});
  if(name==='pn2_highway_list_segments')return reply({pavement_details_csv_v2:true,segments:req.postDataJSON()?.requested_kind==='pavement'?[prior]:[]});
  if(/stage|commit|apply|patch|save|upsert|delete|record_activity|toggle/i.test(name))blockedWrites.push(name);else unknownRpc.push(name);
  return route.abort();
 });
 try{
  await page.goto(site+root+'highways',{waitUntil:'domcontentloaded'});
  // GitHub Pages serves 404.html for direct paths, then restores the path via the root app shell.
  await expect.poll(()=>assetErrors.length?'asset error':checked.has('app.js')&&checked.has('styles.css')?'ready':'waiting',{timeout:15000}).toBe('ready');
  await expect(page).toHaveURL(site+root+'highways');
  const tablePane=page.locator('[data-hw-mobile-pane=table]');
  await page.locator('[data-hw-tab="routes"]').click();
  if(await tablePane.isVisible())await tablePane.click();
  const routes=page.locator('table[data-table-owner="highways-routes"]'),routeRow=routes.locator('tbody tr').filter({hasText:road.official_name});
  const details=routeRow.getByRole('button',{name:/^ดูรายละเอียด /});
  const manage=page.locator('.hw-table-management-toolbar [data-highway-table-manage]');
  await expect(details).toBeHidden();await manage.click();
  await expect(routeRow.locator('td').first().locator('[data-row-details]')).toHaveCount(0);
  await expect(routeRow.locator('td.management-column [data-row-details]')).toHaveCount(1);
  await expect(details).toBeVisible();await details.click();
  const detailPopup=page.locator('#modal[open]');await expect(detailPopup.getByRole('heading',{name:/รายละเอียด/})).toBeVisible();
  await detailPopup.locator('[data-row-detail-close]').click();
  await manage.click();await expect(details).toBeHidden();

  await page.locator('[data-hw-tab="pavement"]').click();
  if(await tablePane.isVisible())await tablePane.click();
  await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).click();
  await page.locator('[data-hw-import-csv]').click();
  const form=page.locator('#pn-csv-form');
  await form.locator('[name=routeId]').selectOption(road.id);await form.locator('[name=sectionId]').selectOption(section.id);
  await form.locator('[name=file]').setInputFiles({name:'qa-299-preview-only.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await form.locator('[data-csv-prepare]').click();
  const compare=form.locator('.pn-csv-review-scroll tbody tr');
  await expect(compare.first()).toBeVisible();
  for(const row of await compare.all()){
   await expect(row.locator('td:not(:last-child) [data-row-details]')).toHaveCount(0);
   const tail=row.locator('td:last-child [data-row-details]');
   await expect(tail).toHaveCount(1);await expect(tail).toHaveAccessibleName(/^ดูรายละเอียด /);
  }
  await expect(form.locator('.pn-csv-conflicts summary')).toContainText('1 แถว');
  await expect(form.locator('[data-hw-action="confirm-csv-review"]')).toBeDisabled();
  // Deliberately do not check "skip conflicts", click Confirm, or open a stage/commit operation.
  expect(blockedWrites).toEqual([]);expect(unknownRpc).toEqual([]);expect(assetErrors).toEqual([]);expect(appErrors).toEqual([]);
  expect([...checked].sort()).toEqual(Object.keys(expected).sort());
  console.log(JSON.stringify({browser:info.project.use.browserName,viewport:page.viewportSize(),pinned:Object.fromEntries(Object.entries(expected)),managementRows:1,previewRows:await compare.count(),supabaseExternalRequests:0,stageOrConfirmAttempts:0}));
 }catch(err){
  console.log(JSON.stringify({browser:info.project.use.browserName,path:new URL(page.url()).pathname,documents,checked:[...checked],assetErrors,unknownRpc,blockedWrites,appErrors}));
  throw err;
 }
});
