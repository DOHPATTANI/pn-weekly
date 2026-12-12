import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {chromiumLaunchOptions} from '../tools/test-runtime.mjs';
const base=execFileSync('git',['show','HEAD:app.js'],{encoding:'utf8',maxBuffer:3_000_000});
const now=await fs.readFile('app.js','utf8');
function snippets(s){const marker=s.indexOf('function modal(title,html,submit)');const end=s.indexOf('let thaiCalendar;',marker);assert(marker>0&&end>marker);const helper=s.lastIndexOf('function singleModalCloseTarget(dialog)',marker);return s.slice(helper>=0?helper:marker,end);}
function cancel(s){const a=s.indexOf('function handleOperationalModalCancel(event)');const b=s.indexOf('function outboxDialog()',a);assert(a>=0&&b>a);return s.slice(a,b);}
const browser=await chromium.launch({headless:true,...chromiumLaunchOptions(chromium)});
try{for(const width of [375,1440])for(const [version,source] of [['baseline',base],['candidate',now]]){
 const p=await browser.newPage({viewport:{width,height:900},isMobile:width===375,hasTouch:width===375});
 await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><button id="trigger">เปิดรายละเอียด</button><dialog id="modal" aria-labelledby="dialog-title"><div id="modal-content"></div></dialog>');
 await p.addScriptTag({content:["const $=s=>document.querySelector(s);const esc=s=>String(s);const bindThaiDates=()=>{},mountMobileInputs=()=>{},mountContractFooter=()=>{},bindClearSearches=()=>{},mountReadTables=()=>{},mountResponsiveRows=()=>{};",snippets(source),cancel(source),"document.querySelector('#modal').addEventListener('cancel',handleOperationalModalCancel);window.openInfo=()=>modal('รายละเอียด','<p>ข้อมูลจำลอง</p>');window.openForm=()=>modal('แบบฟอร์ม','<form><label>ชื่อ <input id=record-name></label><button type=submit id=save>บันทึก</button></form>');document.querySelector('#trigger').onclick=openInfo;"].join('\n')});
 const close=p.locator('#modal [data-close]');const trigger=p.locator('#trigger');
 await trigger.focus();await trigger.press('Enter');assert(await close.evaluate(el=>document.activeElement===el));
 await p.keyboard.press('Tab');const position=await p.evaluate(()=>({tag:document.activeElement.tagName,close:document.activeElement.hasAttribute('data-close')}));
 if(version==='baseline')assert.deepEqual(position,{tag:'BODY',close:false});else assert.deepEqual(position,{tag:'BUTTON',close:true});
 await p.keyboard.press('Shift+Tab');assert(await close.evaluate(el=>document.activeElement===el));
 await p.keyboard.press('Escape');if(version==='baseline'){assert(await p.locator('#modal[open]').count());await close.click();}await p.locator('#modal').waitFor({state:'hidden'});assert(await trigger.evaluate(el=>document.activeElement===el));
 if(version==='candidate'){
  await trigger.press('Enter');await p.evaluate(()=>{const a=document.createElement('button');a.id='dynamic';a.textContent='รายการที่เพิ่งแสดง';document.querySelector('#modal .dialog-body').append(a);});
  await p.keyboard.press('Tab');assert(await p.locator('#dynamic').evaluate(el=>document.activeElement===el));
  await p.keyboard.press('Escape');assert(await p.locator('#modal[open]').count());await close.click();await p.locator('#modal').waitFor({state:'hidden'});
  await trigger.evaluate(el=>el.onclick=openForm);await trigger.press('Enter');assert(await close.evaluate(el=>document.activeElement===el));
  await p.keyboard.press('Tab');assert(await p.locator('#record-name').evaluate(el=>document.activeElement===el));
  await p.keyboard.press('Tab');assert(await p.locator('#save').evaluate(el=>document.activeElement===el));
  await p.keyboard.press('Shift+Tab');assert(await p.locator('#record-name').evaluate(el=>document.activeElement===el));await p.keyboard.press('Escape');assert(await p.locator('#modal[open]').count(),'edit forms still guard Escape');await close.click();
  await trigger.evaluate(el=>el.onclick=()=>modal('ยืนยันลบ','<form><button type=submit>ยืนยันลบ</button></form>'));await trigger.press('Enter');await p.keyboard.press('Escape');assert(await p.locator('#modal[open]').count(),'delete confirmation still guards Escape');await close.click();
  await trigger.evaluate(el=>el.onclick=()=>modal('นำเข้าข้อมูล','<form><input type=file><button type=submit>นำเข้า</button></form>'));await trigger.press('Enter');await p.keyboard.press('Escape');assert(await p.locator('#modal[open]').count(),'import form still guards Escape');await close.click();
  await trigger.evaluate(el=>el.onclick=()=>{openInfo();document.querySelector('[data-close]').setAttribute('aria-busy','true');});await trigger.press('Enter');await p.keyboard.press('Escape');assert(await p.locator('#modal[open]').count(),'busy modal still guards Escape');
 }
 console.log(JSON.stringify({width,version,nativeFocus:position.tag,retained:position.close,escapeRestores:version==='candidate',multiControlUnchanged:version==='candidate'}));await p.close();
}}finally{await browser.close();}