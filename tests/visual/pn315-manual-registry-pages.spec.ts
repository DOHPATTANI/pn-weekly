import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

test.use({serviceWorkers:'block'});
test('contract Save preserves stable masters after rename and only relinks explicit current edits',async({page})=>{
 const mount='https://dohpattani.github.io/pn-weekly/';
 const r={id:'REG-QA',projectId:'PN-QA',contract:'QA-001/2569',year:2569,funding:'DOH',signedAt:'2026-01-02',
  title:'ชื่อสัญญาที่ลงนาม',start:'2026-01-01',end:'2026-07-01',duration:181,payment:'รอส่งมอบงาน',contractValue:10000,
  workNameId:'JOB-QA',workCodeId:'W1',workCode:'0042',contractorId:'CTR-QA',contractorRaw:'ผู้รับจ้างทดสอบ',budgetAccountId:'B1',budgetAccount:'งบตามสัญญา'};
 const base=applyWorkCodeCatalog(normalizeState({version:1,revision:1,years:[2569],settings:{},reports:[],
  projects:[{id:r.projectId,registryId:r.id,title:r.title,workNameId:r.workNameId,category:'QA',contract:r.contract,year:r.year,funding:r.funding,
   contractor:r.contractorRaw,contractorId:r.contractorId,start:r.start,end:r.end,duration:r.duration}],
  categories:[{id:'QA',name:'หมวดทดสอบ'}],contractRegistry:[r],contractors:[{id:'CTR-QA',name:r.contractorRaw}],
  workNames:[{id:'JOB-QA',name:'ชื่อกลางปัจจุบัน',codeIds:['W2']},{id:'JOB-other',name:r.title,codeIds:[]}],
  workCodes:[{id:'W1',name:'0088'},{id:'W2',name:'0077'},{id:'W-other',name:'0042'},{id:'W-retired',name:'0999',archived:true}],
  budgetAccounts:[{id:'B1',name:'งบกลางปัจจุบัน'},{id:'B2',name:'งบที่เลือกใหม่'},{id:'B-retired',name:'งบเก็บเข้าคลัง',archived:true}]}));
 const writes:any[]=[];const unexpected:string[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.href.startsWith(mount))return ['GET','HEAD'].includes(route.request().method())?route.continue():route.abort();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=u.pathname.split('/').at(-1)??'';
  if(['pn2_load_screen','pn2_load_workspace','pn2_load_active_workspace'].includes(rpc))return route.fulfill({json:base});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_record_activity')return route.fulfill({json:null});
  if(rpc==='pn2_patch_workspace'){writes.push(route.request().postDataJSON());return route.fulfill({json:{revision:1+writes.length}});}
  if(/^pn2_/.test(rpc)&&!/^pn2_(load|highway_list)_/.test(rpc))unexpected.push(rpc);
  return route.abort();
 });
 await page.goto(mount+'projects');
 const edit=page.locator('[data-registry-edit="REG-QA"]'),form=page.locator('#contract-form');
 const open=async()=>{
  if(!await edit.isVisible())await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();
  await edit.click();await expect(form).toBeVisible();
 };
 const submit=async(expected:number)=>{
  await page.locator('#modal').getByRole('button',{name:'บันทึกสัญญา',exact:true}).click();
  const confirm=page.locator('[data-confirm-action-popup] [data-action-confirm-submit]');
  await expect(confirm).toBeVisible();
  expect(writes).toHaveLength(expected-1);
  await confirm.click();await expect.poll(()=>writes.length).toBe(expected);
  await expect(form).toBeHidden();
 };
 await open();
 await expect(form.locator('[name=title]')).toHaveValue(r.title);
 await expect(form.locator('[name=workCode]')).toHaveValue('0042');
 await form.locator('[name=note]').fill('เปลี่ยนเฉพาะหมายเหตุ');
 await submit(1);
 const first=writes[0].changes.collections;
 expect(first.contractRegistry.upsert[0]).toMatchObject({id:r.id,title:r.title,signedAt:r.signedAt,workNameId:'JOB-QA',workCodeId:'W1',workCode:'0042',budgetAccountId:'B1',note:'เปลี่ยนเฉพาะหมายเหตุ'});
 for(const family of ['workNames','workCodes','budgetAccounts'])expect(first[family]).toBeUndefined();
 await open();
 await form.locator('[name=budgetAccount]').fill('งบที่เลือกใหม่');
 await submit(2);
 const second=writes[1].changes.collections;
 expect(second.contractRegistry.upsert[0]).toMatchObject({id:r.id,title:r.title,signedAt:r.signedAt,workNameId:'JOB-QA',workCodeId:'W1',budgetAccountId:'B2',budgetAccount:'งบที่เลือกใหม่'});
 for(const family of ['workNames','workCodes','budgetAccounts'])expect(second[family]).toBeUndefined();
 expect(unexpected).toEqual([]);
});
