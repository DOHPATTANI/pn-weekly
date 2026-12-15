import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'fixture-route',route_code:'0042',official_name:'Synthetic road',is_active:true};
const section={id:'fixture-section',route_id:route.id,section_code:'0201',section_name:'Synthetic section',km_start_m:10000,km_end_m:30000,is_active:true};
test.use({serviceWorkers:'block'});
for(const stale of [false,true])test('ROW CSV '+(stale?'rejects a stale review without a legacy fallback':'keeps an overlap warning and requires fresh review'),async({page})=>{
 const stages:Record<string,unknown>[]=[],commits:Record<string,unknown>[]=[],unexpected:string[]=[];
 await page.route('**/*',req=>{
  const url=new URL(req.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return req.continue();
  if(!url.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments')return req.fulfill({json:{kind:req.request().postDataJSON().requested_kind,section_id:null,segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batches:[],rows:[]}});
  if(rpc==='pn2_highway_stage_row_csv_v1'){
   const payload=req.request().postDataJSON().payload;
   stages.push(payload);
   return req.fulfill({json:{batch:{id:'synthetic-batch',kind:'row_csv',status:'staged',row_count:1},rows:payload.rows}});
  }
  if(rpc==='pn2_highway_commit_row_csv_v1'){
   commits.push(req.request().postDataJSON());
   return req.fulfill({status:409,json:stale?{code:'40001',message:'ข้อมูลเขตทางเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจใหม่ก่อนบันทึก'}:{code:'23P01',message:'conflicting key value violates exclusion constraint "doh_highway_row_active_interval_excl"',details:'PRIVATE-ROW-ID'}});
  }
  unexpected.push(rpc??'');return req.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab=row]').click();
 const mobileTable=page.locator('[data-hw-mobile-pane=table]');
 if(await mobileTable.isVisible())await mobileTable.click();
 const menu=page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
 const add=page.locator('[data-hw-add-row-entry]');
 await menu.focus();await add.scrollIntoViewIfNeeded();
 const relativeAdd=()=>add.evaluate(el=>{const b=el.getBoundingClientRect(),t=el.parentElement!.getBoundingClientRect();return {x:b.x-t.x,y:b.y-t.y,width:b.width,height:b.height};});
 const before=await relativeAdd();
 await menu.press('Enter');
 const panel=menu.locator('xpath=following-sibling::div');
 await expect(panel.getByRole('button',{name:'นำเข้า CSV',exact:true})).toBeVisible();
 await expect(panel.getByRole('button',{name:'ส่งออก CSV',exact:true})).toBeVisible();
 await expect(panel.getByRole('button',{name:'ส่งออก GeoJSON',exact:true})).toBeVisible();
 expect(await relativeAdd()).toEqual(before);
 await add.click({trial:true});
 await expect(panel).toBeVisible();
 await menu.press('Escape');await expect(panel).toBeHidden();await expect(menu).toBeFocused();
 await menu.click();
 const open=()=>page.locator('[data-hw-go-import=row_csv]').click();
 await open();
 const dialog=page.locator('[data-hw-import-dialog]');
 const chooseFile=async()=>dialog.locator('#hw-import-file').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('route_code,section_code,km_start,km_end,side,row_width_left_m\n0042,0201,10+100,10+250,left,5\n')});
 const stage=dialog.locator('[data-hw-action=stage-import]'),confirm=dialog.locator('[data-hw-action=commit-import]');
 const compare=dialog.locator('[data-table-owner=highways-import-preview]'),range=/10\+100.*10\+250/;
 await chooseFile();
 await expect(compare).toContainText(range);
 await expect(stage).toBeEnabled();
 expect(stages).toEqual([]);expect(commits).toEqual([]);
 await stage.click();await expect(confirm).toBeEnabled();
 await confirm.click();
 await expect(dialog).toBeVisible();await expect(compare).toContainText(range);
 const warning=dialog.getByRole('alert').filter({hasText:stale?'ข้อมูลเขตทางเปลี่ยนหลังตรวจไฟล์':'ช่วง กม. เขตทางทับซ้อน'});
 await expect(warning).toBeVisible();
 await expect(warning).toContainText(stale?'กรุณาตรวจใหม่ก่อนบันทึก':'ตรวจช่วง กม. และฝั่งทาง');
 await expect(dialog).not.toContainText(/PRIVATE-ROW-ID|doh_highway_row_active_interval_excl|23P01/);
 await expect(confirm).toBeDisabled();
 expect(stages).toHaveLength(1);expect(stages[0]).toMatchObject({kind:'row_csv',rows:[{normalized:{section_id:section.id,side:'left',km_start_m:10100,km_end_m:10250}}]});
 expect(commits).toEqual([{requested_batch_id:'synthetic-batch'}]);
 await dialog.locator('[data-hw-close-import-dialog]').click();
 await expect(dialog).toBeHidden();
 await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/}).click();
 await open();
 await dialog.locator('[data-hw-action=clear-import]').click();
 await chooseFile();
 await expect(stage).toBeEnabled();await expect(warning).toBeHidden();
 expect(stages).toHaveLength(1);expect(commits).toHaveLength(1);expect(unexpected).toEqual([]);
});
