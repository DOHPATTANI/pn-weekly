import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

test.use({serviceWorkers:'block'});
const makeRow=(id:string,funding:string)=>({id,year:2569,funding,contract:id==='qa-province'?'QA/PROVINCE':id,workCode:'31510',workCodeId:'qa-code',title:'Synthetic P.3-01',actualCost:125000,contractValue:150000,acceptanceDate:'2026-11-01',start:'2026-10-01',end:'2026-11-02'});
async function mockApp(page:Page,funding:string){
 page.setDefaultTimeout(12000);
 let data=applyWorkCodeCatalog(normalizeState({version:1,revision:4,years:[2569],projects:[],reports:[],contractors:[],settings:{},workCodes:[{id:'qa-code',name:'31510'}],
 contractRegistry:[makeRow('qa-province','PROVINCE'),makeRow('qa-doh','DOH'),{...makeRow('qa-ready','PROVINCE'),p301:{workCodeOverride:'31510'}}]}));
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
