import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,parseCSVTable,parseRegistryCSV,registryCSV,registrySystemColumns,registryXLSX} from '../../app.js';

const year=2569,funding='DOH';
const contractor={id:'CTR-private',name:'บริษัท ทดสอบ จำกัด',aliases:['บจก. ทดสอบ']};
const first={routeNumber:'0042',controlSection:'0201',sectionName:'QA first',kmStart:'000+100',kmEnd:'000+200',direction:'LT',routeNote:'QA left',workExtent:'coverage',highwaySectionId:'SECTION-private',highwayRouteId:'ROUTE-private',highwayLinkedAt:'2026-01-01T00:00:00Z'};
const second={routeNumber:'0042',controlSection:'0202',sectionName:'QA second',kmStart:'000+200',kmEnd:'000+300',direction:'RT',routeNote:'QA right'};
const base={year,funding,id:'REG-private',projectId:'P-RIGHT',category:'UNCATEGORIZED',contract:'099/2569',sourceId:'000012',title:'Synthetic system file',duration:90,start:'2026-01-01',end:'2026-04-01',deliveryDate:'2026-02-01',acceptanceDate:'2026-02-04',paymentMonth:'2026-03',note:'Keep note',workCode:'00123',contractorId:contractor.id,contractorRaw:'บจก. ทดสอบ'};
const original={...base,routeNumber:first.routeNumber,controlSection:first.controlSection,sectionName:first.sectionName,kmStart:first.kmStart,kmEnd:first.kmEnd,segments:[first,second]};
const exact={...base,id:'REG-private-2',projectId:'',contract:'100/2569',sourceId:'000013',finalPaymentDate:'2026-03-01',segments:[first]};
const scope=()=>applyWorkCodeCatalog(normalizeState({version:1,revision:8,years:[year],projects:[{...base,id:'P-WRONG'},{...base,id:'P-RIGHT',registryId:base.id}],reports:[],settings:{},contractors:[contractor],contractRegistry:[original,exact]}));
test.use({serviceWorkers:'block',acceptDownloads:true});
for(const kind of ['csv','xlsx'])test('visible System '+kind+' keeps its contract data on reimport',async({page})=>{
 const state=scope(),writes:string[]=[];
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()),rpc=u.pathname.split('/').at(-1)??'';
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.continue();
  if(['pn2_load_screen','pn2_load_scope','pn2_load_active_workspace','pn2_load_workspace'].includes(rpc))return r.fulfill({json:state});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_record_activity'||rpc==='pn2_log_activity')return r.fulfill({json:{}});
  if(/^pn2_/.test(rpc)&&!/load|list|revalidate/.test(rpc))writes.push(rpc);
  return r.abort();
 });
 await page.goto('/projects');
 const visibleSystem=async()=>{
  const file=page.locator('.file-menu>summary:visible').first(),group=page.locator('.file-submenu>summary:visible').filter({hasText:'รูปแบบระบบ'}).first();
  if(!await group.isVisible())await file.click();
  if(!await page.locator('[data-action="import-registry-csv"]:visible').count())await group.click();
 };
 await visibleSystem();
 const event=page.waitForEvent('download');
 await page.locator('[data-action="export-registry-'+kind+'"]:visible').click();
 const download=await event;
 const payload=await readFile(await download.path());
 expect(download.suggestedFilename()).toMatch(new RegExp('\\.'+kind+'$'));
 const decoded=kind==='csv'?parseRegistryCSV(payload.toString('utf8'),true):await page.evaluate(async(bytes)=>{
  const {readG3Workbook}=await import('/app.js');return (await readG3Workbook(Uint8Array.from(bytes).buffer,'system')).records;
 },[...payload]);
 const head=kind==='csv'?parseCSVTable(payload.toString('utf8'))[0].map((x:string)=>x.replace(/^\ufeff/,'')):null;
 if(head)expect(head).toEqual(registrySystemColumns.map(([,label])=>label));
 else expect(payload.toString('utf8')).toContain('เดือน/ปีเบิกจ่ายจากต้นฉบับ');
 const raw=decoded.find((r:any)=>r.sourceId==='000012'),realDate=decoded.find((r:any)=>r.sourceId==='000013');
 expect(raw).toMatchObject({sourceProfile:'pn-system',contractorRaw:contractor.name,paymentMonth:'2026-03',finalPaymentDate:'',routeNumber:''});
 expect(raw.segments.map((s:any)=>[s.routeNumber,s.controlSection,s.direction,s.routeNote])).toEqual([['0042','0201','LT','QA left'],['0042','0202','RT','QA right']]);
 expect(JSON.stringify(raw.segments)).not.toMatch(/private|highwaySectionId|workExtent/);
 expect(realDate).toMatchObject({finalPaymentDate:'2026-03-01',routeNumber:'0042',controlSection:'0201',direction:'LT',routeNote:'QA left'});
 await visibleSystem();await page.locator('[data-action="import-registry-csv"]:visible').click();
 await page.locator('#registry-file').setInputFiles({name:'fixture.'+kind,mimeType:kind==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv',buffer:payload});
 await page.locator('#load-registry-file').click();
 const preview=page.locator('#registry-import-preview');
 await expect(preview).toContainText('อ่านได้ 2 รายการ');
 await expect(preview).toContainText('มีปัญหา 0');
 await expect(preview.locator('[data-import-split]')).toHaveCount(0);
 expect(writes).toEqual([]);
 await preview.locator('#commit-registry-import').click();
 await expect(page.locator('#registry-import')).not.toBeVisible();
 expect(writes).toEqual([]);
 const omitted={...raw,segments:raw.segments.map(({direction,routeNote,...span}:any)=>span)};
 const renumbered={...realDate,contract:'101/2569'};
 const replay=kind==='csv'?Buffer.from(registryCSV([omitted,renumbered],registrySystemColumns)):Buffer.from(await registryXLSX([omitted,renumbered],{columns:registrySystemColumns}).arrayBuffer());
 await visibleSystem();await page.locator('[data-action="import-registry-csv"]:visible').click();
 await page.locator('#registry-file').setInputFiles({name:'legacy.'+kind,mimeType:kind==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv',buffer:replay});
 await page.locator('#load-registry-file').click();
 await expect(preview).toContainText('เลขสัญญาไม่ตรงกับทะเบียน');
 await expect(preview).toContainText('มีปัญหา 1');
 await expect(preview.locator('[data-import-choice="1"]')).toHaveValue('skip');
 expect(writes).toEqual([]);
 await preview.locator('#commit-registry-import').click();
 await expect(page.locator('#registry-import')).not.toBeVisible();
 expect(writes).toEqual([]);
});
test('new system heading aliases resolve Excel serial dates and external workbooks retain their own format',async({page})=>{
 const state=scope();
 await page.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.goto('/projects');
 const payload=Buffer.from(await registryXLSX([exact],{columns:registrySystemColumns.map(([k,label])=>[k,k==='finalPaymentDate'?'finalPaymentDate':label])}).arrayBuffer());
 const result=await page.evaluate(async({bytes,state})=>{
  const A=await import('/app.js');
  const old=await A.registryWorkbook(state,state.contractRegistry,'plannet',2569),personnel=await A.registryWorkbook(state,state.contractRegistry,'personnel',2569);
  const a=await old.arrayBuffer(),b=await personnel.arrayBuffer();
  const html=new TextDecoder().decode(a);
  return {
   system:(await A.readG3Workbook(Uint8Array.from(bytes).buffer,'system')).records[0],
   plannet:(await A.readG3Workbook(a,'plannet')).records.map((r:any)=>r.sourceId),
   emergency:(await A.readG3Workbook(a,'emergency')).records.map((r:any)=>r.sourceId),
   personnel:(await A.readG3Workbook(b,'personnel')).records.map((r:any)=>r.sourceId),
   official:html.includes('แบบ ก-3')&&!html.includes('เดือน/ปีเบิกจ่ายจากต้นฉบับ')
  };
 },{bytes:[...payload],state});
 expect(result.system).toMatchObject({sourceId:'000013',finalPaymentDate:'2026-03-01'});
 expect(result.plannet).toEqual(['000012','000013']);expect(result.emergency).toEqual(result.plannet);expect(result.personnel).toEqual(result.plannet);
 expect(result.official).toBe(true);
});

test('large System Excel keeps the same headers and values with or without worker support',async({page})=>{
 const state=scope(),source=state.contractRegistry[0];
 await page.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.goto('/projects');
 const result=await page.evaluate(async({state,source})=>{
  const A=await import('/app.js');
  const rows=Array.from({length:205},(_,i)=>({...source,id:'HIDDEN-id-'+i,sourceId:String(i+1).padStart(6,'0'),contract:(i+1)+'/2569'}));
  const write=async()=>{
   const data=await (await A.registryWorkbook(state,rows,'system',2569)).arrayBuffer();
   const xml=new TextDecoder().decode(data),records=(await A.readG3Workbook(data,'system')).records;
   return {
    count:records.length,
    codes:[records[0].sourceId,records.at(-1)?.sourceId],
    paymentMonth:records[0].paymentMonth,
    spans:records[0].segments?.length,
    correctHeader:xml.includes('รหัสตอนควบคุม'),
    privateIdExported:xml.includes('HIDDEN-id-')||xml.includes('SECTION-private')
   };
  };
  const regular=await write(),Worker=window.Worker;
  window.Worker=class {constructor(){throw new Error('Synthetic unavailable Worker');}} as any;
  try{return {regular,withoutWorker:await write()};}finally{window.Worker=Worker;}
 },{state,source});
 const expected={count:205,codes:['000001','000205'],paymentMonth:'2026-03',spans:2,correctHeader:true,privateIdExported:false};
 expect(result.regular).toEqual(expected);
 expect(result.withoutWorker).toEqual(expected);
});
