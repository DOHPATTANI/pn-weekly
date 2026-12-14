import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:32179';
const document=`<!doctype html><meta charset="utf-8"><title>Weekly scope cache fixture</title>
<button id="open">เปิดงานที่ต้องตรวจ</button><button id="paid">แสดงงานเดิม</button>
<output id="status" aria-live="polite"></output><ul id="rows"></ul>
<script type="module">
import {createWeeklyViewCache} from '/reader.js';
const open=document.querySelector('#open'), paid=document.querySelector('#paid');
const list=document.querySelector('#rows'),status=document.querySelector('#status');
const readSlice=async q=>{
 const response=await fetch('/scope?includePaid='+Number(q.includePaid));
 if(!response.ok)throw Error('Synthetic reader failed');
 return response.json();
};
const cache=createWeeklyViewCache({
 enabled:true,hasCapability:()=>true,getCurrentRevision:()=>7,isOnline:()=>navigator.onLine,
 projectAt:(context,report,id)=>context.projects.find(p=>p.id===id),parsePaymentDate:()=>'',
 readSlice
});
async function render(includePaid){
 const result=await cache.open({year:2569,funding:'DOH',reportId:'current',currentDraft:true,includePaid});
 list.replaceChildren(...(result.view?.rows??[]).map(({p})=>{
  const li=document.createElement('li');li.textContent=p.id;return li;
 }));
 status.textContent=result.status;
}
open.onclick=()=>render(false);
paid.onclick=()=>render(true);
document.body.dataset.fixtureReady='true';
</script>`;

/** Run the test-only reader in a real browser; every request is fulfilled locally or aborted. */
export async function checkWeeklyBrowser({read,legacy}){
 const reader=await readFile(new URL('../../src/weekly-scoped-read.js',import.meta.url),'utf8');
 const launchOptions=process.env.PN_WEEKLY_CHROMIUM_EXECUTABLE
  ? {executablePath:process.env.PN_WEEKLY_CHROMIUM_EXECUTABLE}:{};
 const browser=await chromium.launch(launchOptions);
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const calls=[],blocked=[];
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin&&route.request().method()==='GET'){
    if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:document});
    if(url.pathname==='/reader.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:reader});
    if(url.pathname==='/favicon.ico')return route.fulfill({status:204});
    if(url.pathname==='/scope'){
     const includePaid=url.searchParams.get('includePaid')==='1';
     calls.push(includePaid);
     return route.fulfill({json:await read('current',includePaid)});
    }
   }
   blocked.push(route.request().url());
   await route.abort();
  });
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin);
  await page.locator('body[data-fixture-ready="true"]').waitFor();
  const shown=async(button,count,status)=>{
   await page.locator(button).click();
   await page.waitForFunction(({count,status})=>document.querySelectorAll('#rows li').length===count
    &&document.querySelector('#status').textContent===status,{count,status});
   return page.locator('#rows li').allTextContents();
  };
  const expected=(await read()).rows.map(r=>r.id);
  assert.deepEqual(await shown('#open',expected.length,'ready'),expected);
  assert.deepEqual(await shown('#paid',legacy.projects.length,'ready'),(await read('current',true)).rows.map(r=>r.id));
  await context.setOffline(true);
  assert.deepEqual(await shown('#open',expected.length,'cached'),expected);
  assert.deepEqual(calls,[false,true],'offline cache must not call fixture RPC');
  assert.deepEqual(blocked,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS optional Playwright Chromium weekly browser cache (synthetic SQL only, no external requests)');
 }finally{await browser.close();}
}
