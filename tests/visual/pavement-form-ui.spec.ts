import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-route',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'ตอนทดสอบ',province_name:'ปัตตานี',km_start_m:10000,km_end_m:12000,is_active:true};
const existing={id:'qa-pavement',section_id:section.id,km_start_m:10000,km_end_m:11000,survey_year:2569,surface_type:'AC.',width_m:7,side:'both',is_active:true};
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'] as const){
test('pavement edit keeps theme contrast and sticky section rail in '+mode,async({page},info)=>{
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode})),mode);
 await page.context().route('**/*',req=>{
  const u=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
  if(!u.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=u.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_list_segments')return req.fulfill({json:{segments:req.request().postDataJSON().requested_kind==='pavement'?[existing]:[]}});
  return req.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();

 const detail=page.locator('[data-hw-detail-pavement]').first();
 await detail.click();
 await page.locator('#pn-pavement-detail [data-pav-detail-edit]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 const rail=form.getByRole('navigation',{name:'ไปยังหัวข้อบัญชีผิวทาง'});
 await expect(rail).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const surfaces=await form.evaluate(el=>{
  const rgb=(value:string)=>value.match(/[\d.]+/g)!.slice(0,3).map(Number);
  const lightness=(c:number[])=>c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((l,v,i)=>l+v*[.2126,.7152,.0722][i],0);
  return Array.from(el.querySelectorAll<HTMLElement>('.pn-pav-form-section h3,.pn-pav-form-section .hint,.pn-pav-form-section summary,.pn-pav-totals .sub,.pn-pav-totals output,.pn-pav-form-section label,.pn-pav-form-section input:not([hidden]):not([type=hidden]),.pn-pav-form-section select,.pn-pav-form-section textarea')).map(n=>{
   const card=n.closest('.card')!;
   const style=getComputedStyle(n.matches("input,select,textarea")?n:card), color=getComputedStyle(n).color;
   const values=[lightness(rgb(color)),lightness(rgb(style.backgroundColor))].sort((a,b)=>b-a);
   return {element:n.tagName,contrast:(values[0]+.05)/(values[1]+.05),bg:style.backgroundColor};
  });
 });
 expect(surfaces.length).toBeGreaterThanOrEqual(9);
 for(const surface of surfaces){
  expect(surface.contrast,surface.element).toBeGreaterThanOrEqual(4.5);
  if(mode==='dark')expect(surface.bg).not.toBe('rgb(255, 255, 255)');
 }
 const dims=await rail.evaluate(n=>({ width:n.clientWidth, scroll:n.scrollWidth, height:n.getBoundingClientRect().height,
  rows:new Set(Array.from(n.children,c=>Math.round(c.getBoundingClientRect().top))).size}));
 expect(dims.rows).toBe(1);
 expect(dims.height).toBeLessThanOrEqual(70);
 if(info.project.name==='mobile-390')expect(dims.scroll).toBeGreaterThan(dims.width);
 const last=rail.getByRole('button',{name:'หมายเหตุ'});
 await last.click();
 const note=form.locator('#pn-pav-step-4');
 await expect(note).toBeFocused();
 const layout=await note.evaluate(e=>{
  const r=e.closest('form')!.querySelector('.form-section-rail')!.getBoundingClientRect();
  const body=e.closest('.dialog-body')!;
  return {top:r.top,bodyTop:body.getBoundingClientRect().top,bottom:r.bottom,target:e.getBoundingClientRect().top,scroll:body.scrollTop,padding:parseFloat(getComputedStyle(body).paddingTop),position:getComputedStyle(e.closest("form")!.querySelector(".form-section-rail")!).position};
 });
 expect(layout.scroll).toBeGreaterThan(0);
 expect(layout.position).toBe("sticky");
 expect(layout.top-layout.bodyTop).toBeGreaterThanOrEqual(-1);
 expect(layout.top-layout.bodyTop).toBeLessThanOrEqual(layout.padding+1);
 expect(layout.target).toBeGreaterThanOrEqual(layout.bottom-1);
 await form.locator('[data-pav-close]').click();
 await expect(form).toBeHidden();
});
}
