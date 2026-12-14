import {createHash} from 'node:crypto';
import {readFile,rm} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {tokenizeCsv} from '../../roadnet.js';
import {openLiveRowFixture} from '../fixtures/live-row-disposable-db.mjs';

const site='https://dohpattani.github.io/pn-weekly/';
const manifest=process.env.PN_ROW_LIVE_RELEASE_MANIFEST;
const required=['index.html','app.js','styles.css','highway-controller.js','highway-page.js'];
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
test.use({serviceWorkers:'block',acceptDownloads:true});
test('deployed ROW UI confirms against an isolated PostgreSQL fixture',async({page},info)=>{
 test.skip(!manifest,'Requires an independently pinned release-asset digest manifest');
 const hashes=JSON.parse(await readFile(manifest!,'utf8')) as Record<string,string>;
 for(const name of required)expect(hashes[name],name).toMatch(/^[a-f0-9]{64}$/);
 const fixture=await openLiveRowFixture(), verified=new Set<string>(), unexpected:string[]=[];
 const stageNames:string[]=[],commitIds:string[]=[],preCommit:Record<string,number>[]=[];
 try{
  await page.route('**/*',async handler=>{
   const request=handler.request(),u=new URL(request.url());
   if(u.href.startsWith(site)){
    const name=u.pathname.slice(new URL(site).pathname.length)||'index.html';
    if(request.method()!=='GET'||!Object.hasOwn(hashes,name)||name.includes('..'))return handler.abort();
    try{
     const fetched=await handler.fetch({maxRedirects:0,timeout:12000});
     const bytes=await fetched.body(),digest=createHash('sha256').update(bytes).digest('hex');
     if(!fetched.ok()||digest!==hashes[name]){unexpected.push('Published digest mismatch: '+name);return handler.abort();}
     verified.add(name);
     return handler.fulfill({status:fetched.status(),contentType:fetched.headers()['content-type'],body:bytes});
    }catch{unexpected.push('Published GET failed: '+name);return handler.abort();}
   }
   if(u.origin!=='https://iiuearxdsbilcpsfzhyp.supabase.co'||request.method()!=='POST'||!u.pathname.startsWith('/rest/v1/rpc/'))return handler.abort();
   const rpc=u.pathname.split('/').at(-1)!,args=request.postDataJSON();
   if(rpc==='pn2_load_screen')return handler.fulfill({json:workspace});
   try{
    if(rpc==='pn2_highway_stage_import')stageNames.push(args.payload.file_name);
    if(rpc==='pn2_highway_commit_import'){
     commitIds.push(args.requested_batch_id);preCommit.push(await fixture.counts());
    }
    return handler.fulfill({json:await fixture.rpc(rpc,args)});
   }catch(e){
    const failure=e as {code?:string;message:string;constraint?:string};
    if(failure.code==='23P01'&&failure.constraint==='doh_highway_row_active_interval_excl')
     return handler.fulfill({status:409,json:{code:failure.code,message:failure.message}});
    unexpected.push(rpc);return handler.abort();
   }
  });
  await page.goto(site);
  await page.locator('button[data-view=highways]').filter({visible:true}).first().click();
  await page.locator('[data-hw-tab=row]').click();
  const mobile=page.locator('[data-hw-mobile-pane=table]');if(await mobile.isVisible())await mobile.click();
  const trigger=page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
  const before=await fixture.counts(),originals=await fixture.originals();
  expect(before.rows).toBe(10);
  await trigger.click();
  const promise=page.waitForEvent('download');
  await page.locator('[data-hw-export=row-csv]').click();
  const download=await promise, temp=await download.path();
  const csv=await readFile(temp!,'utf8'); await rm(temp!,{force:true});
  const parsed=tokenizeCsv(csv,',');
  expect(parsed.unterminatedQuote).toBe(false);
  const [cols,...lines]=parsed.rows;
  expect(lines).toHaveLength(10);
  const cells=[...lines[3]];
  expect(cells.length,JSON.stringify(cols)).toBe(cols.length);
  for(const [key,value] of Object.entries({km_start:'12+050',km_end:'12+200',length_m:'150',legal_reference:'synthetic-added-only'})){
   const i=cols.indexOf(key);expect(i,key).toBeGreaterThanOrEqual(0);cells[i]=value;
  }
  lines.splice(4,0,cells);
  const encode=(row:string[])=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',');
  const stagedCsv=[cols,...lines].map(encode).join('\r\n')+'\r\n';
  const importButton=page.locator('[data-hw-go-import=row_csv]');
  if(!await importButton.isVisible())await trigger.click();
  await importButton.click();
  const dialog=page.locator('[data-hw-import-dialog]'),compare=dialog.locator('[data-table-owner=highways-import-preview]');
  await dialog.locator('#hw-import-file').setInputFiles({name:'synthetic-roundtrip.csv',mimeType:'text/csv',buffer:Buffer.from(stagedCsv)});
  await expect(compare).toContainText('12+050');
  await dialog.locator('[data-hw-action=stage-import]').click();
  const confirm=dialog.locator('[data-hw-action=commit-import]');
  await expect(confirm).toBeEnabled();await confirm.click();
  await expect.poll(async()=>Number((await fixture.counts()).rows)).toBe(11);
  const ledger=await fixture.rpc('pn2_highway_list_segments',{requested_kind:'row'});
  expect(ledger.segments).toContainEqual(expect.objectContaining({section_id:fixture.section,km_start_m:12050,km_end_m:12200,side:'both'}));
  expect(await fixture.originals()).toEqual(originals);
  expect(stageNames).toEqual(['synthetic-roundtrip.csv']);expect(commitIds).toHaveLength(1);
  await dialog.locator('[data-hw-close-import-dialog]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('table[data-table-owner="highways-row"]')).toContainText('12+050');
  await page.screenshot({path:info.outputPath('live-row-after-import.png')});
  const remaining=await fixture.removeAdded();
  expect(remaining.rows).toBe(10);expect(await fixture.originals()).toEqual(originals);
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await page.locator('button[data-view=highways]').filter({visible:true}).first().click();
  await page.locator('[data-hw-tab=row]').click();
  const view=page.locator('table[data-table-owner=highways-row]');
  await expect(view.locator('tbody tr')).toHaveCount(10);
  await expect(view).not.toContainText('12+050');
  await page.screenshot({path:info.outputPath('live-row-after-removal.png')});
  await info.attach('verified-roundtrip',{contentType:'application/json',body:JSON.stringify({exported:10,insertedCsvRow:5,range:'12+050 to 12+200',originalsUnchanged:true,remainingAfterRemoval:remaining.rows})});
  expect(unexpected).toEqual([]);
  expect([...verified]).toEqual(expect.arrayContaining(required));
 }finally{
  try{await page.context().close();}
  finally{await info.attach('isolated-fixture-cleanup',{contentType:'application/json',body:JSON.stringify(await fixture.cleanup())});}
 }
});
