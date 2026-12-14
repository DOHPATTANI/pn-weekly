import { chromium, webkit } from 'playwright';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { applyWorkCodeCatalog, normalizeState } from '../app.js';
const site='https://dohpattani.github.io/pn-weekly/';
const files=[["app.js","fa3dc9df0c5e72431440c61a8d02420e31985510"],["roadnet.js","3826b6d578d037bc27ce9b4f0340ba4512a3d59a"],["highway-page.js","d82844680718f0790f2804b149536667cf8a4700"]];
const git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
let same=false;
for(let i=0;i<100&&!same;i++){
 const check=await Promise.all(files.map(async ([p,h])=>{
  try{const r=await fetch(site+p+'?release=422e7a7&try='+i,{cache:'no-store',signal:AbortSignal.timeout(8000)});return r.ok&&git(Buffer.from(await r.arrayBuffer()))===h}catch{return false}
 }));
 same=check.every(Boolean);
 if(!same)await delay(5000);
}
assert.ok(same,'Waited for exact public Pages assets');
const data=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'qa-route',route_code:'0042',official_name:'Synthetic route',is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'Synthetic section',province_name:'QA',km_start_m:69590,km_end_m:80000,is_active:true};
const row=(id,s,e,y)=>({id,section_id:section.id,km_start_m:s,km_end_m:e,survey_year:y,side:'both',surface_type:'AC.',is_active:true});
const left=row('qa-first',69590,77300,2568), mid=row('qa-restored',77300,77811,2569), right=row('qa-last',77811,78000,2568);
const engine=process.env.ENGINE==='webkit'?webkit:chromium;
const browser=await engine.launch();
try{
 for(const [width,mode] of [[1440,'light'],[390,'dark']]) for(const restored of [false,true]){
  const ctx=await browser.newContext({viewport:{width,height:920},hasTouch:width<500,serviceWorkers:'block'});
  try{
   await ctx.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode})),mode);
   const invalid=[];
   await ctx.route('**/*',async req=>{
    const url=new URL(req.request().url());
    if(url.origin===new URL(site).origin&&url.pathname.startsWith('/pn-weekly/'))return req.continue();
    if(!url.hostname.endsWith('.supabase.co'))return req.abort();
    const rpc=url.pathname.split('/').at(-1);
    if(rpc==='pn2_load_screen')return req.fulfill({json:data});
    if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[route],sections:[section],audit:[]}});
    if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
    if(rpc==='pn2_highway_list_segments'){
     const pavement=req.request().postDataJSON()?.requested_kind==='pavement';
     return req.fulfill({json:{segments:pavement?(restored?[right,left,mid]:[right,left]):[]}});
    }
    invalid.push(rpc);
    return req.abort();
   });
   const page=await ctx.newPage();
   await page.goto(site+'highways');
   await page.locator('[data-hw-tab="pavement"]').click({timeout:20000});
   const table=page.locator('[data-hw-mobile-pane="table"]');
   if(await table.isVisible())await table.click();
   const visible=page.locator('tr[data-hw-select-pavement]');
   const ids=restored?['qa-first','qa-restored','qa-last']:['qa-first','qa-last'];
   await page.waitForFunction(expected=>Array.from(document.querySelectorAll('tr[data-hw-select-pavement]')).map(e=>e.getAttribute('data-hw-select-pavement')).join(',')===expected.join(','),ids);
   assert.equal(await visible.count(),ids.length);
   if(restored)assert.match(await visible.nth(1).innerText(),/77\+300\s*[–-]\s*77\+811/);
   assert.deepEqual(invalid,[]);
   console.log(process.env.ENGINE,width,mode,restored?'restored position verified':'prior position verified','zero writes');
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
