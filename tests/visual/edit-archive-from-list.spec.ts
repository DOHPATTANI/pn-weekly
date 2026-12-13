import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const year=2569, archivedId='archive-edit-qa',currentId='current-week-qa',rowId='archive-edit-row-qa';
const p={id:rowId,contract:'QA-ARCHIVE-EDIT',title:'งานจำลองสำหรับแก้รายงานเดิม',year,funding:'DOH',start:'2026-01-01',end:'2026-12-31',duration:365,amount:10,category:'UNCATEGORIZED',extensions:[]};
const report=(id:string,title:string,start:string,end:string,locked:boolean,note:string)=>({id,title,start,end,reference:end,year,funding:'DOH',locked,entries:{[rowId]:{plan:80,actual:70,weekly:0,payment:'รอส่งมอบงาน',note}},snapshots:{[rowId]:p}});
const archived=report(archivedId,'สัปดาห์ที่ 7','2026-11-24','2026-11-30',true,'หมายเหตุเดิมทดสอบ');
const current=report(currentId,'สัปดาห์ที่ 8','2026-12-01','2026-12-07',false,'หมายเหตุสัปดาห์ปัจจุบัน');
test.use({serviceWorkers:'block'});
test('opens an archived week for correction and writes only its selected entry',async({page})=>{
 let revision=21, entry={...archived.entries[rowId]};
 const writes:any[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),name=u.pathname.split('/').at(-1)||'';
  if(u.hostname==='127.0.0.1')return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  const old={...archived,entries:{[rowId]:entry}};
  if(['pn2_load_screen','pn2_load_scope','pn2_load_workspace','pn2_load_active_workspace'].includes(name)){
   const selected=route.request().postDataJSON()?.requested_report===archivedId?archivedId:currentId;
   const s=applyWorkCodeCatalog(normalizeState({version:1,revision,years:[year],projects:[p],reports:[current,old],contractors:[],settings:{}}));
   return route.fulfill({json:{...s,loadedScope:{funding:'DOH',year,reportId:selected,previousEntries:{}}}});
  }
  if(name==='pn2_load_report_detail')return route.fulfill({json:{report:old,revision}});
  if(['pn2_load_branding','pn2_record_activity'].includes(name))return route.fulfill({json:null});
  const args=route.request().postDataJSON();writes.push({name,args});
  if(name!=='pn2_amend_report_delta')return route.abort();
  entry={...entry,...args.entries_patch[rowId]};revision++;
  return route.fulfill({json:{revision,reports:[{id:archivedId,metadata:{locked:true},entries:{[rowId]:entry}}],registry:[],amendment:{id:'amend-qa'},auditEntry:{id:'audit-qa'}}});
 });
 await page.goto('/reports');
 const action=page.locator('[data-open-report="'+archivedId+'"]');
 await expect(action).toHaveText('เปิดเพื่อแก้ไข');
 await action.click();
 const form=page.locator('#amend-form'),note=form.locator('[name=note]');
 await expect(note).toHaveValue('หมายเหตุเดิมทดสอบ');
 expect(writes).toEqual([]);
 await note.fill('แก้ข้อมูลเฉพาะฉบับในคลัง');
 await form.getByRole('button',{name:'บันทึกการแก้ไข'}).click();
 await expect(form).toBeHidden();
 expect(writes).toEqual([{name:'pn2_amend_report_delta',args:{report_id:archivedId,entries_patch:{[rowId]:{note:'แก้ข้อมูลเฉพาะฉบับในคลัง'}},expected_revision:21}}]);
 await page.locator('[data-action="amend-report"]').filter({visible:true}).first().click();
 await expect(note).toHaveValue('แก้ข้อมูลเฉพาะฉบับในคลัง');
 expect(current.entries[rowId].note).toBe('หมายเหตุสัปดาห์ปัจจุบัน');
});
