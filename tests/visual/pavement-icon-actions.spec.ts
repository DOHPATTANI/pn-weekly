import { expect, test, type Locator } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-route',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'ตอนทดสอบ',province_name:'ปัตตานี',km_start_m:10000,km_end_m:12000,is_active:true};
const existing={id:'qa-pavement',section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',is_active:true,road_type:'ทางหลัก',geometry:{type:'LineString',coordinates:[[101.25,6.8691],[101.251,6.8691]]}};

async function inspectAction(button:Locator,min:number){
 const result=await button.evaluate(el=>{
  const svg=el.querySelector('svg')!, b=el.getBoundingClientRect(), s=svg.getBoundingClientRect(), style=getComputedStyle(el);
  return {width:b.width,height:b.height, x:Math.abs(b.x+b.width/2-s.x-s.width/2), y:Math.abs(b.y+b.height/2-s.y-s.height/2),
   bg:style.backgroundColor, fg:getComputedStyle(svg).color, label:el.getAttribute('aria-label')};
 });
 expect(result.width).toBeGreaterThanOrEqual(min);
 expect(result.height).toBeGreaterThanOrEqual(min);
 expect(result.x).toBeLessThanOrEqual(.75);
 expect(result.y).toBeLessThanOrEqual(.75);
 expect(result.label).toBeTruthy();
 const light=(color:string)=>{
  const comps=color.match(/\d+/g)!.slice(0,3).map(c=>Number(c)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return comps[0]*.2126+comps[1]*.7152+comps[2]*.0722+.05;
 };
 const l=[light(result.bg),light(result.fg)].sort((a,b)=>a-b);
 expect(l[1]/l[0]).toBeGreaterThanOrEqual(4.5);
 return result;
}

for(const mode of ['light','dark'])test('pavement action icons stay centered and distinguishable in '+mode,async({page},info)=>{
 const unexpected:string[]=[];
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode})),mode);
 await page.route('**/*',req=>{
  const u=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
  if(!u.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=u.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=req.request().postDataJSON();
   return req.fulfill({json:{kind,section_id:section_id??null,segments:kind==='pavement'&&(!section_id||section_id===existing.section_id)?[existing]:[]}});
  }
  unexpected.push(rpc);return req.abort();
 });
 if(info.project.name==='mobile-390')await page.setViewportSize({width:320,height:844});
 await page.goto('/highways');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await page.locator('[data-hw-tab="pavement"]').click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();
 await page.locator('[data-highway-table-manage]').click();
 const actions=page.locator('[data-hw-select-pavement="qa-pavement"] .hw-pav-actions');
 await expect(actions.locator('[data-pn-icon-action]')).toHaveCount(4);
 const min=await page.evaluate(()=>matchMedia('(max-width:640px),(pointer:coarse)').matches?44:36);
 const stats=await Promise.all(['map','detail','edit','delete'].map(action=>inspectAction(actions.locator('[data-pn-icon-action="'+action+'"]'),min)));
 expect(new Set(stats.map(x=>x.bg)).size).toBe(4);
 expect(stats[3]).toMatchObject({bg:'rgb(215, 25, 32)',fg:'rgb(255, 255, 255)'});
 await actions.getByRole('button',{name:'ดูรายละเอียด',exact:true}).click();
 const detail=page.locator('#pn-pavement-detail');
 await expect(detail).toBeVisible();
 const edit=detail.getByRole('button',{name:'แก้ไข',exact:true});
 const remove=detail.getByRole('button',{name:'ลบ',exact:true});
 await expect(edit).toHaveAttribute('data-modal-action','edit');
 await expect(remove).toHaveAttribute('data-modal-action','delete');
 await expect(remove).toHaveClass(/danger/);
 expect((await inspectAction(edit,44)).bg).toBe(stats[2].bg);
 expect((await inspectAction(remove,44)).bg).toBe(stats[3].bg);
 await remove.click();
 const confirm=detail.getByRole('button',{name:'ยืนยันลบออกจากบัญชี'});
 const cancel=detail.getByRole('button',{name:'ยกเลิกการลบ'});
 await expect(confirm).toHaveAttribute('data-modal-action','delete');
 await expect(confirm).toBeEnabled();
 await expect(cancel).toBeFocused();
 await cancel.click();
 await expect(confirm).toHaveCount(0);
 await expect(remove).toBeFocused();
 await edit.click();
 const form=page.locator('#pn-roadnet-pavement-form');
 await expect(form).toBeVisible();
 await expect(form.locator('button[type=submit]')).toHaveAccessibleName('บันทึก');
 await expect(form.locator('button[type=submit] svg')).toHaveAttribute('aria-hidden','true');
 await form.getByRole('button',{name:'ปิด',exact:true}).click();
 await expect(form).toBeHidden();
 expect(unexpected).toEqual([]);
});
