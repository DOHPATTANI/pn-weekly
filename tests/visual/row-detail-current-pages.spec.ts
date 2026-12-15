import {createHash} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,createReport,normalizeState} from '../../app.js';
import {buildPavementExchangeCsv} from '../../src/highway-import.js';

const site='https://dohpattani.github.io',root='/pn-weekly/';
const common={'app.js':'f6ef7fce1c79e5b82845287aeb3e08bdbcab61d6','styles.css':'3d43c636044c315623f59df6fba36adbcc17259b'};
const modules={p301:['p301-page.js','99aadeef0572ae21028d98cdc4f502b40e75fe51'], 'asset-history':['asset-history-page.js','ffe99e09cc1eb2186050900ab43bbebffe0431ed'],projects:['projects-page.js','5f7f618d514dcf948292349ba9a220f5c4d47beb'],catalog:['catalog-page.js','af2dcb8117dec376310d5bbc747dd6582dfc7836'],weekly:['weekly-page.js','a5784b06ef8f2e3a750883ba88aa73e24b61f662'],reports:['reports-page.js','7a75d684d3191296142070370e939fc4c73a9e84'],quality:['quality-page.js','a6716182da7e9739ec5605217fff6a589fbebe9d'],highways:['highway-page.js','363b57cb8c9ff166581563dfe0fe767907a1cb77'],audit:['audit-page.js','58970cd83ff8e44ce6e4cc8eb6c3c3786b9b6de2']} as const;
const hash=(data:Buffer)=>createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
const route={id:'qa-global-route',route_code:'0042',official_name:'Synthetic audit road',is_active:true};
const section={id:'qa-global-section',route_id:route.id,section_code:'0201',section_name:'Synthetic audit section',km_start_m:69759,km_end_m:90000,is_active:true};
const asset={id:'qa-global-asset',routeNumber:'42',controlSection:'0201',sectionName:section.section_name};
const segments=[{routeNumber:'42',controlSection:'0201',sectionName:section.section_name,kmStart:'69+759',kmEnd:'77+300',direction:'LT'}];
const project={id:'qa-global-project',year:2569,funding:'DOH',contract:'QA-GLOBAL/2569',title:'Synthetic detail audit project',start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',contractor:'Synthetic audit contractor',extensions:[],segments};
const contract={...project,id:'qa-global-contract',projectId:project.id,contractorId:'qa-global-company',contractValue:100000,segments};
const report={id:'qa-global-report',year:2569,funding:'DOH',title:'Synthetic audit report',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',locked:true,imported:true,entries:{},snapshots:{}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,years:[2569],projects:[project],contractRegistry:[contract],contractors:[{id:'qa-global-company',name:project.contractor}],reports:[report],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const pavement=[{id:'qa-global-pavement',section_id:section.id,is_active:true,survey_year:2569,km_start_m:69759,km_end_m:77300,side:'both',road_type:'ทางหลัก',lanes_left:1,lanes_right:1,lanes_total:2,width_m:7,province_name:'ปัตตานี',surface_type:'AC.'}];

const auditRun={id:'qa-global-audit-run',fileName:'Synthetic audit CSV',at:'2026-12-09T08:00:00Z',labels:{sample:'Synthetic audit contract'}};
const auditChange={path:'contractRegistry / sample / note',before:'Synthetic old value '+('ก'.repeat(5900)),after:'Synthetic new value '+('ข'.repeat(5900)),kind:'updated'};
async function open(page:Page,screen:keyof typeof modules,seed=workspace,detailReport=report){
 const [assetFile,assetPin]=modules[screen];
 const pins:Record<string,string>={...common,[assetFile]:assetPin};
 const checked=new Set<string>(),writes:string[]=[],other:string[]=[],errors:string[]=[],docs:string[]=[];
 page.on('pageerror',e=>errors.push(e.message.slice(0,150)));
 await page.route('**/*',async reqRoute=>{
  const req=reqRoute.request(),u=new URL(req.url()),file=u.pathname.split('/').at(-1)??'';
  if(u.origin===site&&u.pathname.startsWith(root)&&req.method()==='GET'){
   const doc=req.isNavigationRequest()&&[root,root+'index.html',root+screen,root+screen+'/'].includes(u.pathname);
   if(!doc&&!/\.(?:js|css|ttf|woff2?|png|ico|svg|webmanifest)$/i.test(u.pathname))return reqRoute.abort();
   const upstream=await reqRoute.fetch({maxRedirects:0});
   if(doc)docs.push(u.pathname+':'+upstream.status());
   if(upstream.status()>=300&&upstream.status()<400)return reqRoute.abort();
   if(pins[file]){const bytes=await upstream.body();if(!upstream.ok()||hash(bytes)!==pins[file]){errors.push(file+':deployed blob differs');return reqRoute.abort();}checked.add(file);}
   return reqRoute.fulfill({response:upstream,headers:{...upstream.headers(),'cache-control':'no-store'}});
  }
  if(!u.hostname.endsWith('.supabase.co'))return reqRoute.abort();
  if(req.method()==='OPTIONS')return reqRoute.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,x-client-info,prefer'}});
  if(req.method()!=='POST')return reqRoute.abort();
  const mock=(json:unknown)=>reqRoute.fulfill({json,headers:{'access-control-allow-origin':'*'}});
  if(['pn2_load_screen','pn2_load_scope','pn2_load_workspace','pn2_load_active_workspace'].includes(file))return mock(seed);
  if(file==='pn2_load_report_detail')return mock({...seed,report:detailReport,revision:seed.revision});
  if(file==='pn2_load_branding')return mock({});
  if(['pn2_search_history','pn2_load_history_page'].includes(file)){
   const preview=(value:string)=>({_historyPreview:true,label:'ข้อความ',text:value.slice(0,240)});
   return mock({rows:[{run:auditRun,change:{...auditChange,before:preview(auditChange.before),after:preview(auditChange.after)},changeIndex:0}],page:1,pages:1,total:1,audit:[]});
  }
  if(file==='pn2_load_history_change')return mock({change:auditChange});
  if(file==='pn2_load_asset_history')return mock({asset,assets:[{...asset,contractCount:1}],contractRegistry:[contract],years:[2569],fundingSources:[],unlinkedContracts:0});
  if(file==='pn2_highway_list_registry')return mock({routes:[route],sections:[section],audit:[]});
  if(file==='pn2_highway_list_import_batch')return mock({batches:[],batch:null,rows:[]});
  if(file==='pn2_highway_pavement_distance_v1')return mock({kind:'pavement-distance-v1',segments:pavement});
  if(file==='pn2_highway_list_segments'){const params=req.postDataJSON(),kind=params?.requested_kind,section_id=params?.requested_section_id??null;return mock({kind,section_id,pavement_details_csv_v2:true,segments:kind==='pavement'?pavement.filter(p=>!section_id||p.section_id===section_id):[]});}
  if(/patch|save|record|apply|upsert|delete|commit|stage|toggle/.test(file))writes.push(file);else other.push(file);
  return reqRoute.abort();
 });
 try{
  await page.goto(site+root+screen,{waitUntil:'domcontentloaded'});
  await expect.poll(()=>errors.length?'error':Object.keys(pins).every(x=>checked.has(x))?'ready':'wait',{timeout:18000}).toBe('ready');
  await expect(page).toHaveURL(site+root+screen);
 }catch(e){console.log(JSON.stringify({screen,docs,checked:[...checked],errors,writes,other}));throw e;}
 return ()=>{expect(writes).toEqual([]);expect(other).toEqual([]);expect(errors).toEqual([]);console.log(JSON.stringify({screen,viewport:page.viewportSize(),verified:pins,supabaseExternalRequests:0,writeAttempts:0}));};
}
const misplaced=(page:Page)=>page.locator('button[data-row-details]').evaluateAll(actions=>actions.filter(b=>{const cell=b.closest('td,th'),row=cell?.parentElement as HTMLTableRowElement;if(!cell||!row)return true;return row.cells[row.cells.length-1]!==cell&&!cell.classList.contains('management-column');}).length);
const modal=(page:Page)=>page.locator('#modal[open]');

test('P.3-01 has no contract-cell eye and shows the only row action in Manage',async({page})=>{
 const finish=await open(page,'p301');
 const row=page.locator('table.p301-table tbody tr').filter({hasText:project.title}).first();
 await expect(row.locator('td:not(.record-card-selection)').first()).toContainText(project.contract);
 await expect(row.locator('td:not(.record-card-selection)').first().locator('[data-row-details], [data-pn-icon-action=detail]')).toHaveCount(0);
 const detail=row.locator('td.management-column [data-row-details]');
 await expect(detail).toHaveCount(1);await expect(detail).toBeHidden();
 if((page.viewportSize()?.width??1440)<=640){
  const card=page.locator('.pn-asset-preview-cards article').filter({hasText:project.contract}).first();
  await expect(card.locator('.pn-archived-card-head button')).toHaveCount(0);
  const tail=card.locator(':scope > button.pn-row-detail-tail');
  await expect(tail).toHaveCount(1);await expect(tail).toHaveAccessibleName(/ดูรายละเอียด.*QA-GLOBAL/);
 }
 const manage=page.locator('.selection-toolbar[data-selection-for^="p301:"] [data-selection-mode]');
 await manage.click();await expect(detail).toBeVisible();
 await expect(detail).toHaveAccessibleName(/ดูรายละเอียด.*QA-GLOBAL/);
 await expect(row.locator('[data-p301-edit]')).toBeVisible();
 await detail.focus();await detail.press('Enter');await expect(modal(page).locator('.row-detail')).toContainText(project.contract);
 await modal(page).locator('[data-row-detail-close]').click();await expect(detail).toBeFocused();
 await manage.click();await expect(detail).toBeHidden();
 expect(await misplaced(page)).toBe(0);finish();
});
test('lower Asset History retains its contract link and uses the last cell for the generic eye',async({page})=>{
 const finish=await open(page,'asset-history');
 const row=page.locator('table.asset-history-table tbody tr').filter({hasText:project.contract}).first();
 const link=row.locator('td:not(.record-card-selection)').nth(2).locator('[data-history-contract]');
 await expect(link).toHaveText(project.contract);
 await expect(row.locator('td:not(:last-child) [data-row-details]')).toHaveCount(0);
 const tail=row.locator('td:last-child [data-row-details]');
 await expect(tail).toHaveCount(1);await expect(tail).toHaveAccessibleName(/^ดูรายละเอียด /);
 await tail.focus();await tail.press('Enter');await expect(modal(page).locator('.row-detail')).toBeVisible();
 await modal(page).locator('[data-row-detail-close]').click();await expect(tail).toBeFocused();
 await link.click();await expect(modal(page).locator('.contract-dossier')).toBeVisible();
 await modal(page).locator('[data-close]').first().click();
 const manage=page.locator('.selection-toolbar[data-selection-for^="assetHistory:"] [data-selection-mode]');
 await manage.click();await expect(tail).toHaveCount(1);
 await expect(row.locator('td:not(:last-child) [data-row-details]')).toHaveCount(0);
 await expect(link).toHaveText(project.contract);await manage.click();
 await page.locator('#toggle-ah-segments').click();
 await expect(page.locator('#ah-pavement-table tr').filter({hasText:/69\+759/})).toHaveCount(1);
 await expect(page.locator('#ah-pavement-table [data-row-details],#ah-pavement-table [data-pn-icon-action=detail]')).toHaveCount(0);
 expect(await misplaced(page)).toBe(0);finish();
});
test('contract registry and dossier tables do not move an explicit link to a data column eye',async({page})=>{
 const finish=await open(page,'projects');
 const row=page.locator('table.registry-table tbody tr').filter({hasText:project.contract}).first();
 await expect(row.locator('td:not(:last-child) [data-registry-view]')).toHaveCount(0);
 const manage=page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]');
 await manage.click();
 const detail=row.locator('[data-registry-view]');await expect(detail).toHaveCount(1);
 await detail.click();await expect(modal(page).locator('.contract-dossier')).toBeVisible();
 expect(await misplaced(page)).toBe(0);
 await modal(page).locator('[data-close]').first().click();finish();
});
test('catalog generic detail stays in the shared Manage cell',async({page})=>{
 const finish=await open(page,'catalog');
 await page.locator('[data-catalog-tab=contractors]').click();
 const row=page.locator('table[data-table-owner=catalog] tbody tr').filter({hasText:project.contractor}).first();
 const detail=row.locator('td.management-column [data-row-details]');
 await expect(detail).toHaveCount(1);await expect(detail).toBeHidden();
 await page.locator('.selection-toolbar[data-selection-for="catalog:contractors"] [data-selection-mode]').click();
 await expect(detail).toBeVisible();
 await detail.click();await expect(modal(page).locator('.row-detail')).toContainText(project.contractor);
 await modal(page).locator('[data-row-detail-close]').click();
 expect(await misplaced(page)).toBe(0);finish();
});

const archivedReport={...report,entries:{[project.id]:{plan:97,actual:93,weekly:0,confirmed:true,payment:'รอส่งมอบงาน',note:''}},snapshots:{[project.id]:project}};
function weeklySeed(locked:boolean){
 const seed=applyWorkCodeCatalog(normalizeState({...structuredClone(workspace),reports:[structuredClone(archivedReport)]}));
 const active=locked?archivedReport:createReport(seed,{start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07'},2569,'DOH');
 return {active,seed:{...seed,reports:locked?[archivedReport]:[archivedReport,active],loadedScope:{reportId:active.id,funding:'DOH',year:2569,previousEntries:archivedReport.entries}}};
}
for(const locked of [false,true])test('weekly '+(locked?'archive':'open')+' uses one Manage eye and no inline duplicate',async({page})=>{
 const {active,seed}=weeklySeed(locked),finish=await open(page,'weekly',seed,active);
 const row=page.locator('.weekly-table tr[data-id="'+project.id+'"]');
 const eye=row.locator('.management-column [data-row-details]'),manage=page.locator('.weekly-table-panel [data-selection-mode]');
 await expect(row).toHaveCount(1);
 await expect(row.locator('td:not(.management-column) [data-row-details]')).toHaveCount(0);
 await expect(eye).toHaveCount(1);await expect(eye).toBeHidden();
 await expect(page.locator('.pn-archived-cards .pn-archived-open')).toHaveCount(0);
 await manage.click();await expect(eye).toBeVisible();
 await expect(eye).toHaveAccessibleName(/ดูรายละเอียด/);
 const writeActions=row.locator('[data-weekly-manage-edit],[data-weekly-manage-delete]');
 await expect(writeActions).toHaveCount(locked?0:2);
 await eye.focus();await eye.press('Enter');
 await expect(modal(page).locator('.row-detail')).toBeVisible();
 await page.keyboard.press('Escape');await expect(modal(page)).toHaveCount(0);
 await expect(eye).toBeFocused();
 await manage.click();await expect(eye).toBeHidden();
 expect(await misplaced(page)).toBe(0);finish();
});

test('report archive distinguishes generic Manage detail from preview and reopen commands',async({page})=>{
 const {active,seed}=weeklySeed(true),finish=await open(page,'reports',seed,active);
 const row=page.locator('table[data-table-owner=archive] tr[data-select-id="'+active.id+'"]');
 const manage=page.locator('.archive-panel .table-density [data-selection-mode]'),cell=row.locator('.management-column');
 await expect(row.locator('td:not(.management-column) [data-row-details]')).toHaveCount(0);
 await expect(cell).toBeHidden();await manage.click();
 const eye=cell.locator('[data-row-details]');await expect(eye).toHaveCount(1);
 await expect(cell.locator('[data-preview-archive-report]')).toHaveAccessibleName('ดูตัวอย่างรายงาน');
 await expect(cell.locator('[data-open-report]')).toHaveAccessibleName('เปิดเพื่อแก้ไข');
 await eye.focus();await eye.press('Enter');await expect(modal(page).locator('.row-detail')).toBeVisible();
 await page.keyboard.press('Escape');await expect(modal(page)).toHaveCount(0);await expect(eye).toBeFocused();
 expect(await misplaced(page)).toBe(0);finish();
});

test('Quality uses shared Manage and retains separate report and review controls',async({page})=>{
 const reports=['QA-QUALITY-A','QA-QUALITY-B'].map(id=>({id,title:id,start:'2026-02-02',end:'2026-02-08',year:2569,funding:'DOH',entries:{},locked:false}));
 const seed=applyWorkCodeCatalog(normalizeState({version:1,revision:1,years:[2569],projects:[],contractors:[],reports,settings:{}}));
 const finish=await open(page,'quality',seed);
 const row=page.locator('table[data-table-owner=quality] tr').filter({hasText:'รอบวันที่ซ้ำตามต้นฉบับ'}).first();
 const cell=row.locator('.management-column'),eye=cell.locator('[data-row-details]');
 await expect(eye).toHaveCount(1);await expect(eye).toBeHidden();
 await page.getByRole('button',{name:'จัดการ',exact:true}).click();
 await expect(eye).toBeVisible();
 await expect(cell.locator('[data-open-report]')).toBeVisible();
 await expect(cell.locator('[data-quality-review]')).toBeVisible();
 await expect(row.locator('td:not(.management-column) [data-row-details]')).toHaveCount(0);
 await eye.click();await expect(modal(page).locator('.row-detail')).toBeVisible();
 await modal(page).locator('[data-row-detail-close]').click();
 expect(await misplaced(page)).toBe(0);finish();
});

test('Highway opt-outs retain only their specialized views and fresh CSV rows use a named tail',async({page})=>{
 const finish=await open(page,'highways');
 const tablePane=page.locator('[data-hw-mobile-pane=table]');
 if(await tablePane.isVisible())await tablePane.click();
 const search=page.locator('#hw-search-registry-table');
 await expect(search.locator('[data-hw-select-section="'+section.id+'"]')).toHaveCount(1);
 await expect(search.locator('[data-row-details]')).toHaveCount(0);
 await page.locator('[data-hw-manage-search]').click();
 await expect(search.locator('td.hw-search-manage-cell [data-hw-search-view]')).toBeVisible();
 await page.locator('[data-hw-tab=pavement]').click();
 if(await tablePane.isVisible())await tablePane.click();
 const ledger=page.locator('table[data-table-owner=highways-pavement]');
 await expect(ledger.locator('[data-hw-select-pavement="'+pavement[0].id+'"]')).toHaveCount(1);
 await expect(ledger.locator('[data-row-details]')).toHaveCount(0);
 await page.locator('[data-highway-table-manage]').click();
 await expect(ledger.locator('.management-column [data-hw-detail-pavement]')).toBeVisible();
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).click();
 await page.locator('[data-hw-import-csv]').click();
 const form=page.locator('#pn-csv-form');
 await form.locator('[name=routeId]').selectOption(route.id);await form.locator('[name=sectionId]').selectOption(section.id);
 const csv=buildPavementExchangeCsv([{route_code:'0042',section_code:'0201',side:'both',km_start_m:78000,km_end_m:78100,lanes_left:0,lanes_right:1}]);
 await form.locator('[name=file]').setInputFiles({name:'qa-global-preview-only.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await form.locator('[data-csv-prepare]').click();
 const preview=form.locator('.pn-csv-review-scroll tbody tr');
 await expect(preview.first()).toBeVisible();
 for(const row of await preview.all()){
  await expect(row.locator('td:not(:last-child) [data-row-details]')).toHaveCount(0);
  const detail=row.locator('td:last-child [data-row-details]');
  await expect(detail).toHaveCount(1);await expect(detail).toHaveAccessibleName(/^ดูรายละเอียด /);
 }
 // No confirm or commit action is clicked.
 expect(await misplaced(page)).toBe(0);finish();
});

test('audit table keeps its explicit changed-value control without a generic duplicate',async({page})=>{
 const finish=await open(page,'audit');
 await page.getByRole('searchbox',{name:'ค้นหาประวัติ'}).fill('Synthetic audit');
 const row=page.locator('table.import-history-table tbody tr').first();
 await expect(row.locator('[data-row-details]')).toHaveCount(0);
 const action=row.getByRole('button',{name:/ดูค่าที่เปลี่ยน/});
 await expect(action).toHaveCount(1);await action.focus();await action.press('Enter');
 const popup=page.getByRole('dialog',{name:'รายละเอียดการเปลี่ยนแปลง'});
 await expect(popup.locator('pre').nth(0)).toHaveText(auditChange.before);
 await expect(popup.locator('pre').nth(1)).toHaveText(auditChange.after);
 const close=popup.getByRole('button',{name:'ปิด',exact:true});await close.focus();await close.press('Enter');
 await expect(action).toBeFocused();finish();
});
