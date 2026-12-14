import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {openLiveRowFixture} from '../fixtures/live-row-disposable-db.mjs';

const site='https://dohpattani.github.io/pn-weekly/';
const manifest=process.env.PN_ROW_LIVE_RELEASE_MANIFEST;
const required=['index.html','app.js','styles.css','highway-controller.js','highway-page.js'];
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
test.use({serviceWorkers:'block',acceptDownloads:false});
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
  await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/}).click();
  await page.locator('[data-hw-go-import=row_csv]').click();
  const dialog=page.locator('[data-hw-import-dialog]'),compare=dialog.locator('[data-table-owner=highways-import-preview]');
  const stage=dialog.locator('[data-hw-action=stage-import]'),confirm=dialog.locator('[data-hw-action=commit-import]');
  const useCsv=async(label:string,first:string,last:string)=>{
   await dialog.locator('#hw-import-file').setInputFiles({name:'synthetic-'+label+'.csv',mimeType:'text/csv',
    buffer:Buffer.from('route_code,section_code,km_start,km_end,side,row_width_left_m\n0042,0201,'+first+','+last+',both,5\n')});
   await expect(compare).toContainText(first);await expect(compare).toContainText(last);
   await stage.click();await expect(confirm).toBeEnabled();await confirm.click();
  };
  const before=await fixture.counts();
  await useCsv('adjacent','11+000','11+250');
  await expect.poll(async()=>Number((await fixture.counts()).rows)).toBe(Number(before.rows)+1);
  const ledger=await fixture.rpc('pn2_highway_list_segments',{requested_kind:'row'});
  expect(ledger.segments).toContainEqual(expect.objectContaining({section_id:fixture.section,km_start_m:11000,km_end_m:11250,side:'both'}));
  expect(stageNames).toEqual(['synthetic-adjacent.csv']);
  expect(commitIds).toHaveLength(1);
  const counts=await fixture.counts();
  expect(counts.batches).toBe(before.batches+1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  const table=page.locator('table[data-table-owner="highways-row"]');
  await expect(table).toContainText('11+000');
  await expect(table).toContainText('11+250');
  await page.screenshot({path:info.outputPath('live-row-one-csv.png')});
  await info.attach('verified-one-row',{contentType:'application/json',body:JSON.stringify({range:'11+000 to 11+250',name:stageNames[0],before,counts})});
  expect(unexpected).toEqual([]);
  expect([...verified]).toEqual(expect.arrayContaining(required));
 }finally{
  try{await page.context().close();}
  finally{await info.attach('isolated-fixture-cleanup',{contentType:'application/json',body:JSON.stringify(await fixture.cleanup())});}
 }
});
