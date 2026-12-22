import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,workCodePath} from '../../app.js';
const official=workCodePath('31400').node!.name;
const fixture=(funding:string)=>applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[{id:'QA-CODE',year:2569,funding,contract:'QA 40/2569',title:'Fixture contract',workCode:funding==='DOH'?'31400':'',start:'2026-01-01',end:'2026-12-31',duration:365}],
 workCodes:[{id:'QA-LEADING-ZERO',name:'00107'}],workNames:[{id:'QA-LINKED-NAME',name:'ทดสอบเลขศูนย์นำหน้า',codeIds:['QA-LEADING-ZERO']}],
 contractors:[],reports:[],settings:{}
}));
test.use({serviceWorkers:'block'});
for(const funding of ['DOH','PROVINCE'])for(const mode of ['light','dark'])test('contract work-code picker '+funding+' '+mode,async({page,hasTouch})=>{
 if(process.env.PN_CHOICES_VIEWPORT)await page.setViewportSize({width:Number(process.env.PN_CHOICES_VIEWPORT),height:960});
 const phone=page.viewportSize()!.width<=600;
 const writes:string[]=[];
 const workspace=fixture(funding);
 await page.addInitScript(({funding,mode})=>{
  localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,motion:false}));
  localStorage.setItem('pn-weekly-filters',JSON.stringify({funding,year:2569}));
 },{funding,mode});
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const name=url.pathname.split('/').at(-1)??'';
  if(name==='pn2_load_screen')return route.fulfill({json:workspace});
  if(name==='pn2_load_branding')return route.fulfill({json:{}});
  if(/save|new|update|delete|archive|apply/i.test(name))writes.push(name);
  return route.abort();
 });
 await page.goto('/projects');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await page.locator('#institutional-scope #funding-select').selectOption(funding);
 await expect(page.locator('#funding-select')).toHaveValue(funding);
 const dialog=page.locator('#modal[open]');
 const field=dialog.locator('#registry-work-code-search'),trigger=dialog.locator('#registry-work-code-trigger'),selectionLabel=dialog.locator('#registry-work-code-selection'),saved=dialog.locator('input[type=hidden][name=workCode]');
 await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();
 await page.locator('[data-registry-edit]').first().click();
 await expect(saved).toHaveValue(funding==='DOH'?'31400':'');
 await expect(selectionLabel).toHaveText(funding==='DOH'?'31400 · '+official:'เลือกรายการ');
 const alignment=async()=>page.evaluate(()=>{const a=document.querySelector('#registry-work-code-trigger')!,p=a.closest('.pn-smart-choice')!,next=p.nextElementSibling!.getBoundingClientRect(),box=a.getBoundingClientRect(),label=p.querySelector('label')!.getBoundingClientRect();const year=(document.querySelector('#contract-form #contract-native-year-trigger')!).getBoundingClientRect();return {next:next.top-box.top,gap:box.top-label.bottom,year:Math.abs(year.top-box.top)};});
 await trigger.scrollIntoViewIfNeeded();
 await trigger.focus();
 await expect(field).toBeHidden();
 if(!hasTouch&&funding==='DOH'){
  await trigger.press('3');
  await expect(field).toHaveValue('3');
  await field.press('Control+a');
  const manual=await field.evaluate((el:HTMLInputElement)=>({start:el.selectionStart,end:el.selectionEnd}));
  expect(manual).toEqual({start:0,end:1});
  await field.press('Escape');
  await expect(saved).toHaveValue('31400');
 }
 const closed=await alignment();
 await expect(dialog.locator('.pn-smart-choice .search-clear')).toHaveCount(0);
 if(hasTouch)await trigger.tap();else await trigger.click();
 const unfiltered=dialog.locator('#registry-work-code-popup');
 if(phone){
  await expect(unfiltered).toHaveAttribute('data-sheet','');
  await expect(unfiltered).toBeFocused();
  await expect(field).not.toBeFocused();
 }else{
  await expect(unfiltered).not.toHaveAttribute('data-sheet','');
  await expect(field).toBeFocused();
 }
 await expect(field).toHaveValue('');
 await expect.poll(()=>field.evaluate(el=>{
 const input=el.getBoundingClientRect(),icon=el.parentElement!.querySelector('.pn-smart-choice-search-icon')!.getBoundingClientRect(),clear=el.parentElement!.querySelector('button')!.getBoundingClientRect(),style=getComputedStyle(el);
 return input.left+parseFloat(style.paddingLeft)-icon.right>=5&&clear.left-(input.right-parseFloat(style.paddingRight))>=-1&&icon.left>=input.left&&icon.right<input.right&&clear.left>icon.right&&clear.right<=input.right+1;
 })).toBeTruthy();
 const clearQuery=unfiltered.getByRole('button',{name:'ล้างคำค้น'});
 await expect(clearQuery).toBeVisible();
 await expect(clearQuery).toBeDisabled();
 const firstGeometry=await clearQuery.boundingBox();
 expect(firstGeometry).not.toBeNull();
 const caret=await field.evaluate((el:HTMLInputElement)=>({start:el.selectionStart,end:el.selectionEnd}));
 expect(caret.start).toBe(caret.end);
 await expect(selectionLabel).toHaveText(funding==='DOH'?'31400 · '+official:'เลือกรายการ');
 const fullList=await unfiltered.evaluate(el=>{const box=el.getBoundingClientRect();return {height:box.height,width:box.width,scroll:el.querySelector('[role=listbox]')!.scrollHeight,top:box.top,bottom:box.bottom,viewport:innerHeight};});
 if(phone){
  expect(fullList.width).toBeGreaterThanOrEqual(page.viewportSize()!.width-2);
  expect(fullList.bottom).toBeGreaterThanOrEqual(page.viewportSize()!.height-2);
  if(funding==='DOH'){
   const current=unfiltered.locator('[role=option][aria-selected=true]');
   await expect(current).toHaveText('31400 · '+official);
   await expect(current).toBeInViewport();
   await expect(unfiltered.locator('.pn-smart-choice-sheet-selection')).toHaveText('31400 · '+official);
  }
 }else expect(fullList.height).toBeLessThanOrEqual(276);
 expect(fullList.scroll).toBeGreaterThan(fullList.height);
 expect(fullList.top).toBeGreaterThanOrEqual(0);
 expect(fullList.bottom).toBeLessThanOrEqual(fullList.viewport);
 await page.screenshot({path:test.info().outputPath('first-open-'+mode+'.png')});
 if(phone){
  const original=page.viewportSize()!;
  await field.tap();
  await expect(field).toBeFocused();
  await page.setViewportSize({...original,height:410});
  await expect.poll(async()=>unfiltered.evaluate(el=>{const b=el.getBoundingClientRect(),s=el.querySelector('input')!.getBoundingClientRect();return b.bottom<=innerHeight+1&&s.top>=b.top&&s.bottom<=b.bottom;})).toBeTruthy();
  await page.setViewportSize(original);
 }
 await field.fill('3140');
 const searchParts=await field.evaluate(el=>{
  const r=el.getBoundingClientRect(),glyph=el.parentElement!.querySelector('svg')!,x=el.parentElement!.querySelector('button')!,g=glyph.getBoundingClientRect(),c=x.getBoundingClientRect();
  return g.left>=r.left&&g.right+2<r.left+parseFloat(getComputedStyle(el).paddingLeft)&&c.right<=r.right+1&&c.left>g.right&&parseFloat(getComputedStyle(x).borderInlineStartWidth)===0&&glyph.getAttribute('aria-hidden')==='true';
 });
 expect(searchParts).toBeTruthy();
 await expect(clearQuery).toBeEnabled();
 const filteredGeometry=await clearQuery.boundingBox();
 expect(filteredGeometry?.x).toBeCloseTo(firstGeometry!.x,0);
 expect(filteredGeometry?.width).toBeCloseTo(firstGeometry!.width,0);
 const officialOption=dialog.locator('#registry-work-code-list').getByRole('option',{name:'31400 · '+official,exact:true});
 await expect(officialOption).toBeVisible();
 expect(await alignment()).toEqual(closed);
 expect(closed.gap).toBeGreaterThanOrEqual(4);
 expect(closed.gap).toBeLessThanOrEqual(10);
 expect(closed.year).toBeLessThanOrEqual(4);
 await page.screenshot({path:test.info().outputPath('edit-code-'+mode+'.png')});
 await expect(saved).toHaveValue(funding==='DOH'?'31400':'');
 await field.press('Escape');
 await expect(dialog).toBeVisible();
 await expect(field).toHaveAttribute('aria-expanded','false');
 await trigger.click();
 await field.fill('ทดสอบเลขศูนย์');
 const linked=dialog.locator('#registry-work-code-list').getByRole('option',{name:'00107 · ทดสอบเลขศูนย์นำหน้า',exact:true});
 await expect(linked).toBeVisible();
 if(hasTouch)await linked.tap();
 else{await field.press('ArrowDown');await expect(field).toHaveAttribute('aria-activedescendant',await linked.getAttribute('id')??'');await field.press('Enter');}
 await expect(saved).toHaveValue('00107');
 await expect(selectionLabel).toHaveText('00107 · ทดสอบเลขศูนย์นำหน้า');
 await expect(field).toHaveAttribute('aria-expanded','false');
 await trigger.click();
 await field.fill('NO-MATCH-FIXTURE');
 await expect(dialog.locator('#registry-work-code-status')).toHaveText('ไม่พบรายการ');
 await field.press('Tab');
 await expect(clearQuery).toBeFocused();
 await clearQuery.press('Shift+Tab');
 await expect(field).toBeFocused();
 await field.press('Tab');
 await expect(clearQuery).toBeFocused();
 await clearQuery.press('Enter');
 await expect(field).toBeFocused();
 await expect(field).toHaveValue('');
 await expect(saved).toHaveValue('00107');
 await field.press('Escape');
 await expect(selectionLabel).toHaveText('00107 · ทดสอบเลขศูนย์นำหน้า');
 await trigger.click();
 await field.fill('NO-MATCH-FIXTURE');
 if(hasTouch)await clearQuery.tap();else await clearQuery.click();
 await expect(field).toHaveValue('');
 await expect(field).toBeFocused();
 await expect(clearQuery).toBeDisabled();
 await expect(saved).toHaveValue('00107');
 await field.press('Escape');
 await expect(selectionLabel).toHaveText('00107 · ทดสอบเลขศูนย์นำหน้า');
 const category=dialog.locator('#classification-code-search');
 await dialog.locator('#classification-code-trigger').click();
 await category.fill('3140');
 await dialog.locator('#classification-code-list').getByRole('option',{name:'31400 · '+official,exact:true}).click();
 await expect(saved).toHaveValue('31400');
 await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
 await expect(dialog).toBeHidden();
 await page.locator('[data-action="new-project"]').filter({visible:true}).first().click();
 await expect(saved).toHaveValue('');
 await trigger.click();
 await field.fill(official);
 await expect(officialOption).toBeVisible();
 const geometry=await trigger.evaluate(el=>{
  const rect=(node:Element|null)=>{const q=node!.getBoundingClientRect();return [q.left,q.right,q.width];};
  return {field:rect(el),list:rect(document.getElementById('registry-work-code-list')),picker:rect(el.parentElement),grid:rect(el.parentElement!.parentElement),form:rect(el.closest('form')),body:rect(el.closest('.dialog-body')),dialog:rect(el.closest('dialog')),viewport:innerWidth};
 });
 expect(geometry.field[0],JSON.stringify(geometry)).toBeGreaterThanOrEqual(geometry.body[0]-1);
 expect(geometry.field[1],JSON.stringify(geometry)).toBeLessThanOrEqual(geometry.body[1]+1);
 expect(geometry.list[0],JSON.stringify(geometry)).toBeGreaterThanOrEqual(phone?0:geometry.dialog[0]+6);
 expect(geometry.list[1],JSON.stringify(geometry)).toBeLessThanOrEqual(phone?geometry.viewport:Math.min(geometry.viewport,geometry.dialog[1])-6);
 await officialOption.click();
 await expect(saved).toHaveValue('31400');
 await expect(dialog.locator('input[name=funding],select[name=funding]')).toHaveValue(funding);
 await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
 expect(writes).toEqual([]);
});

test('phone sheet grows with choices on open and retains its position while filtering',async({page})=>{
 test.skip(page.viewportSize()!.width>600,'phone sheet only');
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await page.goto('/projects');
 await page.evaluate(async()=>{
  const file='/contract-controls-page.js', {smartChoiceField,bindSmartChoice}=await import(file);
  const dialog=document.createElement('dialog');dialog.id='sheet-size-fixture';
  dialog.innerHTML=smartChoiceField('ทดสอบการเลือก','sheet-size','value','001');
  document.body.append(dialog);
  const picker=bindSmartChoice(dialog,'sheet-size',dialog.querySelector('input[name=value]'));
  const options=Array.from({length:200},(_,i)=>({value:String(i+1).padStart(3,'0'),label:'รายการทดสอบ '+(i+1)}));
  picker.setOptions(options.slice(0,2));
  dialog.addEventListener('test-long',()=>picker.setOptions(options));
  dialog.showModal();
 });
 const dialog=page.locator('#sheet-size-fixture'),trigger=dialog.locator('#sheet-size-trigger'),popup=dialog.locator('#sheet-size-popup'),input=dialog.locator('#sheet-size-search');
 await trigger.tap();
 await expect(popup).toBeFocused();
 const short=(await popup.boundingBox())!;
 await popup.press('Escape');
 await expect(trigger).toBeFocused();
 await dialog.dispatchEvent('test-long');
 await trigger.tap();
 const long=(await popup.boundingBox())!;
 expect(long.height).toBeGreaterThan(short.height*2);
 expect(short.height).toBeLessThan(250);
 await input.tap();
 await input.fill('รายการทดสอบ 200');
 const filtered=(await popup.boundingBox())!;
 expect(Math.abs(filtered.y-long.y)).toBeLessThan(1);
 expect(Math.abs(filtered.height-long.height)).toBeLessThan(1);
 await expect(popup.getByRole('option')).toHaveCount(1);
 await input.press('Escape');
 await expect(dialog).toBeVisible();
 await expect(trigger).toBeFocused();
});

test('dropdown releases open listeners on replacement and survives a nested modal round trip',async({page})=>{
 // Observe only the picker, not unrelated listeners installed during app startup.
 await page.route('**/smart-choice-lifecycle-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><dialog id="modal"><div id="modal-content"></div></dialog>'}));
 await page.goto('/smart-choice-lifecycle-fixture');
 const result=await page.evaluate(async()=>{
  const file='/contract-controls-page.js',{mountNativeSmartChoice}=await import(file);
  const dialog=document.querySelector<HTMLDialogElement>('#modal')!,content=dialog.querySelector('#modal-content')!;
  content.innerHTML='<form><input name="draft" value="unsaved"><label>ทดสอบ<select name="scope"><option value="001">หนึ่ง</option><option value="002">สอง</option></select></label></form>';
  const form=content.firstElementChild as HTMLFormElement,select=form.elements.namedItem('scope') as HTMLSelectElement;
  let changes=0;select.addEventListener('change',()=>changes++);
  const active=new Map<string,Set<EventListenerOrEventListenerObject>>();
  const observe=(target:EventTarget,label:string,names:string[])=>{
   const add=target.addEventListener,remove=target.removeEventListener;
   for(const name of names)active.set(label+name,new Set());
   target.addEventListener=function(name,fn,opts){if(fn)active.get(label+name)?.add(fn);add.call(this,name,fn,opts);};
   target.removeEventListener=function(name,fn,opts){if(fn)active.get(label+name)?.delete(fn);remove.call(this,name,fn,opts);};
   return ()=>{target.addEventListener=add;target.removeEventListener=remove;};
  };
  const originals=[observe(window,'window',['scroll','resize']),observe(document,'document',['pointerdown'])];
  if(window.visualViewport)originals.push(observe(window.visualViewport,'viewport',['scroll','resize']));
  const counts=()=>[...active.values()].map(set=>set.size);
  const settled=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
  try{
   mountNativeSmartChoice(select,'lifecycle-choice','ทดสอบ');
   const trigger=form.querySelector<HTMLButtonElement>('#lifecycle-choice-trigger')!;
   const popup=form.querySelector<HTMLElement>('#lifecycle-choice-popup')!;
   dialog.showModal();trigger.click();
   const listeners=counts(),retained=[...content.childNodes];
   // Same retained-node handoff used by rowDetailDialog, not innerHTML serialization.
   retained.forEach(node=>node.remove());content.textContent='รายละเอียดลูก';await settled();
   const detached={counts:counts(),expanded:trigger.getAttribute('aria-expanded'),hidden:popup.hidden};
   content.replaceChildren(...retained);trigger.click();
   const reopened={visible:!popup.hidden,value:select.value,draft:new FormData(form).get('draft')};
   popup.querySelector<HTMLElement>('[data-choice-index="1"]')!.click();
   const chosen={value:select.value,changes};
   trigger.click();content.replaceChildren();await settled();
   const replaced={counts:counts(),expanded:trigger.getAttribute('aria-expanded'),hidden:popup.hidden};
   return {listeners,detached,reopened,chosen,replaced};
  }finally{dialog.close();originals.forEach(restore=>restore());}
 });
 expect(result.listeners).toHaveLength(5);
 expect(result.listeners).toEqual([1,1,1,1,1]);
 expect(result.detached).toEqual({counts:[0,0,0,0,0],expanded:'false',hidden:true});
 expect(result.reopened).toEqual({visible:true,value:'001',draft:'unsaved'});
 expect(result.chosen).toEqual({value:'002',changes:1});
 expect(result.replaced).toEqual({counts:[0,0,0,0,0],expanded:'false',hidden:true});
});
