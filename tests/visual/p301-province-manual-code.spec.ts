import {expect,test,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

test.use({serviceWorkers:'block'});
const makeRow=(id:string,funding:string)=>({id,year:2569,funding,contract:id==='qa-province'?'QA/PROVINCE':id,workCode:'31510',workCodeId:'qa-code',title:'Synthetic P.3-01',actualCost:125000,contractValue:150000,acceptanceDate:'2026-11-01',start:'2026-10-01',end:'2026-11-02'});
async function mockApp(page:Page,funding:string,seedCode?:string){
 page.setDefaultTimeout(12000);
 let data=applyWorkCodeCatalog(normalizeState({version:1,revision:4,years:[2569],projects:[],reports:[],contractors:[],settings:{},workCodes:[{id:'qa-code',name:'31510'}],
 contractRegistry:[{...makeRow('qa-province','PROVINCE'),...(seedCode?{p301:{workCodeOverride:seedCode}}:{})},makeRow('qa-doh','DOH'),{...makeRow('qa-ready','PROVINCE'),p301:{workCodeOverride:'31510'}},...(seedCode?[{...makeRow('qa-unrelated','PROVINCE'),workCode:'31411',workCodeId:'',p301:{workCodeOverride:'31411'}}]:[])]}));
 const writes:any[]=[],unexpected:string[]=[];let denyNext=false;
 await page.addInitScript(f=>localStorage.setItem('pn-weekly-filters',JSON.stringify({funding:f,year:2569})),funding);
 await page.route('**/*',r=>{
  const request=r.request(),url=new URL(request.url());
  if(['localhost','127.0.0.1'].includes(url.hostname))return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=url.pathname.split('/').at(-1)??'';
  if(['pn2_load_scope','pn2_load_screen'].includes(rpc))return r.fulfill({json:data});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_load_p301_export')return r.fulfill({json:{...data,contractRegistry:data.contractRegistry.filter((x:any)=>x.funding===funding)}});
  if(rpc==='pn2_patch_workspace'){
   const body=request.postDataJSON();writes.push(body);
   if(denyNext){
    denyNext=false;data={...data,revision:data.revision+1,contractRegistry:data.contractRegistry.map((row:any)=>row.id==='qa-province'?{...row,p301:{...row.p301,note:'QA concurrent note'}}:row)};
   }
   if(body.expected_revision!==data.revision)return r.fulfill({status:409,json:{code:'409',message:'ข้อมูลเปลี่ยนแล้ว กรุณาโหลดข้อมูลล่าสุด'}});
   const rows=body.changes.collections.contractRegistry.upsert;
   data={...data,revision:data.revision+1,contractRegistry:data.contractRegistry.map((row:any)=>rows.find((x:any)=>x.id===row.id)||row)};
   return r.fulfill({json:{revision:data.revision}});
  }
  if(rpc.startsWith('pn2_')&&/activity|audit/.test(rpc))return r.fulfill({json:{}});
  unexpected.push(rpc);return r.abort();
 });
 return {writes,unexpected,deny:()=>{denyNext=true;}};
}
const edit=async(page:Page,id:string)=>{
 const button=page.locator('[data-p301-edit="'+id+'"]');
 if(!await button.isVisible())await page.locator('[data-selection-for^="p301:"] [data-selection-mode]').click();
 await button.click();
 await expect(page.locator('#p301-form')).toBeVisible();
};

test('Province explicitly selects, reopens and clears a P.3-01 code without replacing the contract code',async({page,hasTouch})=>{
 const {writes,unexpected,deny}=await mockApp(page,'PROVINCE');
 await page.goto('/p301');
 const row=page.locator('tr').filter({has:page.locator('[data-p301-edit="qa-province"]')});
 await expect(row.locator('[data-p301-effective-code]')).toHaveText('ยังไม่ได้เลือกรหัส พ.3-01');
 await expect(row).toContainText('ยังไม่คำนวณ');
 await page.locator('#p301-year-export').click();
 const annual=page.locator('#modal');
 await expect(annual.getByRole('heading',{name:/PDF ทะเบียนคุมทรัพย์สิน/})).toBeVisible();
 await annual.getByText(/ยังส่งออกไม่ได้ 1 สัญญา/).click();
 await expect(annual.getByText(/QA\/PROVINCE.*กรุณาเลือกรหัสงานสำหรับ พ\.3-01/)).toBeVisible();
 await expect(annual.locator('iframe')).toHaveAttribute('srcdoc',/31510/);
 await annual.locator('.dialog-head [data-close]').click();
 const form=page.locator('#p301-form'),trigger=form.locator('#p301-work-code-trigger'),query=form.locator('#p301-work-code-search'),stored=form.locator('[name=workCodeOverride]');
 const chooser=async()=>await trigger.count()?trigger:query;
 await edit(page,'qa-province');
 await expect(stored).toHaveValue('');
 await expect(form).toContainText('รหัสทะเบียน 31510');
 await (await chooser()).click();await query.fill('31411');
 await expect(stored).toHaveValue('');
 await query.press('Escape');await expect(await chooser()).toBeFocused();
 expect(writes).toEqual([]);
 await (await chooser()).click();await query.fill('31411');
 const approved=form.getByRole('option',{name:/31411.*งานติดตั้งไฟฟ้าแสงสว่าง/});
 if(hasTouch)await approved.tap();else await approved.click();
 await expect(stored).toHaveValue('31411');
 await expect(form.locator('[name=usefulLifeYears]')).not.toHaveValue('0');
 expect(writes).toEqual([]);
 await form.getByRole('button',{name:'บันทึก พ.3-01',exact:true}).click();
 await expect(form).toBeHidden();
 await expect(row.locator('[data-p301-effective-code]')).toHaveText('31411');
 expect(writes).toHaveLength(1);
 expect(writes[0].expected_revision).toBe(4);
 const saved=writes[0].changes.collections.contractRegistry.upsert[0];
 expect([saved.funding,saved.workCode,saved.workCodeId,saved.p301.workCodeOverride]).toEqual(['PROVINCE','31510','qa-code','31411']);
 await page.locator('#p301-year-export').click();
 await expect(annual.getByRole('heading',{name:/PDF ทะเบียนคุมทรัพย์สิน/})).toBeVisible();
 await expect(annual.locator('iframe')).toHaveAttribute('srcdoc',/31411/);
 await expect(annual.locator('iframe')).toHaveAttribute('srcdoc',/31510/);
 await expect(annual.getByText(/ยังส่งออกไม่ได้/)).toHaveCount(0);
 await annual.locator('.dialog-head [data-close]').click();
 await edit(page,'qa-province');await expect(stored).toHaveValue('31411');
 await (await chooser()).click();await query.fill('ยังไม่ได้เลือก');
 const clear=form.getByRole('option',{name:'ยังไม่ได้เลือกรหัส',exact:true});
 if(hasTouch)await clear.tap();else await clear.click();
 await expect(stored).toHaveValue('');
 deny();
 await form.getByRole('button',{name:'บันทึก พ.3-01',exact:true}).click();
 await expect(form).toBeVisible();await expect(page.locator('#modal')).toContainText('ข้อมูลเปลี่ยนแล้ว');
 await expect(row.locator('[data-p301-effective-code]')).toHaveText('31411');
 expect(writes).toHaveLength(2);expect(writes[1].expected_revision).toBe(5);
 await page.reload();
 await expect(row.locator('[data-p301-effective-code]')).toHaveText('31411');
 await edit(page,'qa-province');await expect(form.locator('[name=note]')).toHaveValue('QA concurrent note');
 await (await chooser()).click();await query.fill('ยังไม่ได้เลือก');
 if(hasTouch)await clear.tap();else await clear.click();
 await form.getByRole('button',{name:'บันทึก พ.3-01',exact:true}).click();
 await expect(form).toBeHidden();
 await expect(row.locator('[data-p301-effective-code]')).toHaveText('ยังไม่ได้เลือกรหัส พ.3-01');
 expect(writes).toHaveLength(3);expect(writes[2].expected_revision).toBe(6);
 const cleared=writes[2].changes.collections.contractRegistry.upsert[0];
 expect(Object.hasOwn(cleared.p301,'workCodeOverride')).toBe(false);
 expect(cleared.p301.note).toBe('QA concurrent note');
 expect([cleared.funding,cleared.workCode,cleared.workCodeId]).toEqual(['PROVINCE','31510','qa-code']);
 expect(unexpected).toEqual([]);
});

test('DOH settings retain their original derived code and have no override picker',async({page})=>{
 const {writes}=await mockApp(page,'DOH');
 await page.goto('/p301');
 await edit(page,'qa-doh');
 const form=page.locator('#p301-form');
 await expect(form.locator('[name=workCodeOverride]')).toHaveCount(0);
 await expect(form).toContainText('รหัสทะเบียน 31510');
 await expect(form.locator('[name=usefulLifeYears]')).toHaveValue('10');
 expect(writes).toEqual([]);
});

test('Province depreciation defaults follow the chosen code but a manual category survives',async({page,hasTouch})=>{
 const {writes,unexpected}=await mockApp(page,'PROVINCE');
 await page.goto('/p301');
 const form=page.locator('#p301-form'),trigger=form.locator('#p301-work-code-trigger'),query=form.locator('#p301-work-code-search');
 const category=form.locator('[name=assetCategory]'),life=form.locator('[name=usefulLifeYears]');
 const choose=async(code:string)=>{
  await trigger.click();await query.fill(code);
  const option=form.getByRole('option',{name:new RegExp('^'+code+' ·')});
  if(hasTouch)await option.tap();else await option.click();
 };
 const save=async()=>{
  await form.getByRole('button',{name:'บันทึก พ.3-01',exact:true}).click();
  await expect(form).toBeHidden();
  return writes.at(-1).changes.collections.contractRegistry.upsert[0].p301;
 };
 await edit(page,'qa-province');
 await choose('31510');
 await expect(category).toHaveValue('สินทรัพย์โครงสร้างพื้นฐานอื่น');
 await expect(life).toHaveValue('10');
 const first=await save();
 expect(first.workCodeOverride).toBe('31510');
 expect(Object.hasOwn(first,'assetCategory')).toBe(false);
 await edit(page,'qa-province');await choose('20510');
 await expect(category).toHaveValue('สิ่งก่อสร้าง');
 await expect(life).toHaveValue('40');
 const second=await save();
 expect(second.workCodeOverride).toBe('20510');
 expect(Object.hasOwn(second,'assetCategory')).toBe(false);
 await edit(page,'qa-province');
 await category.selectOption('ถนน');
 const manual=await save();expect(manual.assetCategory).toBe('ถนน');
 await edit(page,'qa-province');await choose('31510');
 await expect(category).toHaveValue('ถนน');
 await expect(life).toHaveValue('10');
 const fourth=await save();expect(fourth.assetCategory).toBe('ถนน');
 expect(writes).toHaveLength(4);expect(unexpected).toEqual([]);
});

test('P.3-01 filtered preview and export select the same registry or manual code rows as the table',async({page})=>{
 const {writes,unexpected}=await mockApp(page,'PROVINCE','20510');
 await page.goto('/p301');
 const search=page.locator('#p301-search'),modal=page.locator('#modal');
 await search.fill('31510');
 const rows=page.locator('table.p301-table tbody tr[data-select-id]');
 await expect(rows).toHaveCount(2);
 await expect(rows.filter({hasText:'QA/PROVINCE'})).toContainText('20510');
 await page.locator('#p301-preview-all').click();
 await expect(modal.getByText(/2 สัญญา/)).toBeVisible();
 await expect(modal.locator('iframe')).toHaveAttribute('srcdoc',/20510/);
 await expect(modal.locator('iframe')).toHaveAttribute('srcdoc',/31510/);
 await expect(modal.locator('iframe')).not.toHaveAttribute('srcdoc',/qa-unrelated/);
 const [xlsx]=await Promise.all([page.waitForEvent('download'),modal.locator('#p301-preview-xlsx').click()]);
 const workbook=await readFile(await xlsx.path(),'utf8');
 expect(workbook).toContain('name="QA-PROVINCE"');
 expect(workbook).toContain('name="qa-ready"');
 expect(workbook).not.toContain('name="qa-unrelated"');
 await modal.locator('.dialog-head [data-close]').click();
 await search.fill('20510');await expect(rows).toHaveCount(1);
 await page.locator('#p301-preview-all').click();
 await expect(modal.getByText(/1 สัญญา/)).toBeVisible();
 await expect(modal.locator('iframe')).toHaveAttribute('srcdoc',/20510/);
 await modal.locator('.dialog-head [data-close]').click();
 await page.locator('#p301-year-export').click();
 await expect(modal.getByText(/3 สัญญา/)).toBeVisible();
 await expect(modal.locator('iframe')).toHaveAttribute('srcdoc',/qa-unrelated/);
 expect(writes).toEqual([]);expect(unexpected).toEqual([]);
});

test('P.3-01 fund and procurement overrides use searchable controls without writing before save',async({page,hasTouch})=>{
 const {writes,unexpected}=await mockApp(page,'PROVINCE','31510');
 await page.goto('/p301');
 const form=page.locator('#p301-form');
 const click=async(target:ReturnType<Page['locator']>)=>hasTouch?target.tap():target.click();
 const fields=[['fundType','p301-edit-fund','เงินบริจาค','เงินบริจาค/เงินช่วยเหลือ'],['procurementMethod','p301-edit-method','สอบราคา','สอบราคา']];
 const choose=async()=>{
  for(const [name,id,search,label] of fields){
   const backing=form.locator('select[name="'+name+'"]'),original=await backing.inputValue();
   await expect(backing).toBeHidden();
   await backing.evaluate(select=>select.addEventListener('change',()=>{
    select.setAttribute('data-choice-change-count',String(Number(select.getAttribute('data-choice-change-count')||0)+1));
   }));
   const trigger=form.locator('#'+id+'-trigger'),input=form.locator('#'+id+'-search');
   const list=form.locator('#'+id+'-list'),options=list.getByRole('option');
   await click(trigger);
   const initialCount=await options.count();
   expect(initialCount).toBeGreaterThan(1);
   await input.fill('qa-no-match');
   await expect(options).toHaveCount(0);
   await click(form.locator('#'+id+'-popup').getByRole('button',{name:'ล้างคำค้น'}));
   await expect(input).toHaveValue('');
   await expect(options).toHaveCount(initialCount);
   await input.press('Escape');
   await expect(trigger).toBeFocused();
   await expect(backing).toHaveValue(original);
   await expect(backing).not.toHaveAttribute('data-choice-change-count');
   await click(trigger);
   await input.fill(search);
   await expect(backing).toHaveValue(original);
   await click(list.getByRole('option',{name:label,exact:true}));
   await expect(backing).toHaveValue(label);
   await expect(backing).toHaveAttribute('data-choice-change-count','1');
  }
 };
 await edit(page,'qa-province');
 const starting=await Promise.all(fields.map(([name])=>form.locator('select[name="'+name+'"]').inputValue()));
 await choose();
 expect(writes).toEqual([]);
 await page.locator('#modal [data-close]').click();
 await expect(form).toBeHidden();
 await edit(page,'qa-province');
 for(const [i,[name]] of fields.entries())await expect(form.locator('select[name="'+name+'"]')).toHaveValue(starting[i]);
 await choose();
 await form.getByRole('button',{name:'บันทึก พ.3-01',exact:true}).click();
 await expect(form).toBeHidden();
 expect(writes).toHaveLength(1);
 const saved=writes[0].changes.collections.contractRegistry.upsert[0];
 expect([saved.funding,saved.workCode,saved.p301.workCodeOverride]).toEqual(['PROVINCE','31510','31510']);
 expect(saved.p301).toMatchObject({fundType:fields[0][3],procurementMethod:fields[1][3]});
 expect(unexpected).toEqual([]);
});
