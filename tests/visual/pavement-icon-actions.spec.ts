import { expect, test, type Locator } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-route',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'ตอนทดสอบ',province_name:'ปัตตานี',km_start_m:10000,km_end_m:12000,is_active:true};
const existing={id:'qa-pavement',section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',is_active:true,road_type:'ทางหลัก',geometry:{type:'LineString',coordinates:[[101.25,6.8691],[101.251,6.8691]]}};

test.use({serviceWorkers:'block'});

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
 const unexpected:string[]=[],rpcReads:string[]=[],pageErrors:string[]=[],pavementScopes:(string|null)[]=[];
 page.on('pageerror',e=>pageErrors.push(e.message));
 const appSource=await readFile(new URL('../../app.js',import.meta.url),'utf8');
 const config=appSource.match(/const DEFAULT_CONFIG=\{[^\n]+?\};/)?.[0];
 if(!config)throw new Error('Expected explicit application cloud config for fixture');
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode})),mode);
 await page.context().route('**/*',req=>{
  const u=new URL(req.request().url());
  if(!['127.0.0.1','localhost'].includes(u.hostname))return req.abort('blockedbyclient');
  if(u.pathname.endsWith('/app.js')){
   const app=appSource.replace(config,()=> 'const DEFAULT_CONFIG='+JSON.stringify({url:u.origin,key:'pn-fixture-only'})+';');
   return req.fulfill({contentType:'text/javascript; charset=utf-8',body:app});
  }
  if(!u.pathname.startsWith('/rest/v1/rpc/'))return req.continue();
  const rpc=u.pathname.split('/').at(-1)!;
  rpcReads.push(rpc);
  if(req.request().method()!=='POST'||req.request().headers().apikey!=='pn-fixture-only'){unexpected.push('invalid fixture request: '+rpc);return req.abort();}
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return req.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return req.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=req.request().postDataJSON();
   if(kind==='pavement')pavementScopes.push(section_id??null);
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
 const row=page.locator('[data-pavement-table] [data-hw-select-pavement="qa-pavement"]');
 try{
  await expect(row).toBeVisible();
  expect(pavementScopes).toContain(null);
  await page.locator('[data-highway-table-manage]').click();
  const icons=row.locator('.hw-pav-actions [data-pn-icon-action]');
  await expect(icons).toHaveCount(5);
  expect(await icons.evaluateAll(buttons=>buttons.map(button=>button.getAttribute('data-pn-icon-action')))).toEqual(['map','history','detail','edit','delete']);
 }catch(error){
  const html=await page.locator('[data-pavement-table] tbody').textContent({timeout:1500}).catch(()=>null);
  await test.info().attach('pavement synthetic data readiness',{body:JSON.stringify({rpcReads,pavementScopes,pageErrors,unexpected,rows:await row.count(),firstTableText:html?.trim().slice(0,350)}),contentType:'application/json'});
  throw error;
 }
 const actions=row.locator('.hw-pav-actions');
 const min=await page.evaluate(()=>matchMedia('(max-width:640px),(pointer:coarse)').matches?44:36);
 const stats=await Promise.all(['map','detail','edit','delete'].map(action=>inspectAction(actions.locator('[data-pn-icon-action="'+action+'"]'),min)));
 expect(new Set(stats.map(x=>x.bg)).size).toBe(4);
 const expectedDelete=await actions.locator('[data-pn-icon-action=delete]').evaluate(el=>{const probe=document.createElement('span');probe.style.backgroundColor='var(--pn-icon-delete-bg)';el.append(probe);const result=getComputedStyle(probe).backgroundColor;probe.remove();return result;});expect(stats[3]).toMatchObject({bg:expectedDelete,fg:'rgb(255, 255, 255)'});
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
