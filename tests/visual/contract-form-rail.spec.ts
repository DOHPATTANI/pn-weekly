import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-REG',year:2569,funding:'DOH',contract:'QA 01/2569',title:'Synthetic contract management fixture',
 start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',extensions:[]};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])for(const narrow of [false,true])test('contract section rail stays pinned while navigating in '+mode+(narrow?' at 320px':''),async({page,browserName},info)=>{
 test.skip(narrow && (browserName!=='chromium'||info.project.name!=='mobile-390'),'320px native touch and keyboard regression');
 if(narrow)await page.setViewportSize({width:320,height:840});
 else if(info.project.name==='desktop-reference')await page.setViewportSize({width:1907,height:960});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 const mutations:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const n=url.pathname.split('/').at(-1)??'';
  if(n==='pn2_load_screen')return route.fulfill({json:workspace});
  if(n==='pn2_load_branding')return route.fulfill({json:{}});
  if(/save|update|delete|archive|apply/i.test(n))mutations.push(n);
  return route.abort();
 });
 await page.goto('/projects');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);

 const add=page.locator('[data-action="new-project"]').filter({visible:true}).first();
 const dialog=page.locator('#modal[open]');
 for(const action of ['add','edit']){
  if(action==='add')await add.click();
  else{
   const selection=page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]');
   await selection.click();
   await page.locator('[data-registry-edit]').first().click();
  }
  const form=dialog.locator('#contract-form');
  const rail=form.getByRole('navigation',{name:'ข้ามไปยังหมวดข้อมูล'});
  await expect(rail).toBeVisible();
  if(!narrow && action==='edit'){
   const layout=await form.evaluate(node=>{
    const dialog=node.closest('dialog')!,rail=node.querySelector('.form-section-rail')!,segment=node.querySelector('[data-contract-child-table="segments"] .table-scroll')!;
    const box=dialog.getBoundingClientRect();
    return {width:box.width,left:box.left,right:box.right,viewport:innerWidth,
     railOverflow:rail.scrollWidth-rail.clientWidth,tableOverflow:segment.scrollWidth-segment.clientWidth};
   });
   expect(layout.left).toBeGreaterThanOrEqual(0);
   expect(layout.right).toBeLessThanOrEqual(layout.viewport+1);
   if(info.project.name==='desktop-reference'){
    expect(layout.width).toBeGreaterThanOrEqual(layout.viewport*.62);
    expect(layout.railOverflow).toBeLessThanOrEqual(1);
    expect(layout.tableOverflow).toBeLessThanOrEqual(1);
   }
  }
  expect(await form.locator('.form-section-card').evaluateAll(cards=>cards.every(card=>getComputedStyle(card).borderTopStyle==='solid'&&getComputedStyle(card).borderTopWidth==='1px'))).toBe(true);
  const geometry=await form.locator('.form-section-head').first().evaluate(head=>{
   const badge=head.querySelector('.form-step-badge')!.getBoundingClientRect(), title=head.querySelector('h3')!.getBoundingClientRect();
   return {rowDelta:Math.abs(badge.top-title.top),gap:title.left-badge.right,badge:getComputedStyle(head.querySelector('.form-step-badge')!).backgroundColor};
  });
  expect(geometry.rowDelta).toBeLessThanOrEqual(1);
  expect(geometry.gap).toBeGreaterThanOrEqual(6);
  expect(geometry.badge).not.toBe('rgba(0, 0, 0, 0)');
  await expect(rail.locator('[aria-current=location]')).toHaveCount(1);
  const dims=await rail.evaluate(n=>({direct:n.parentElement?.id, rows:new Set(Array.from(n.children,c=>Math.round(c.getBoundingClientRect().top))).size,
    scroll:n.scrollWidth,width:n.clientWidth,height:n.getBoundingClientRect().height,position:getComputedStyle(n).position}));
  expect(dims.direct).toBe('contract-form');
  expect(dims.rows).toBe(1);
  expect(dims.height).toBeLessThanOrEqual(70);
  expect(dims.position).toBe('sticky');
  if(info.project.name==='mobile-390')expect(dims.scroll).toBeGreaterThan(dims.width);
  if(narrow){
   const cdp=await page.context().newCDPSession(page);
   try{
    await rail.scrollIntoViewIfNeeded();
    const bounds=(await rail.boundingBox())!;
    const x=Math.floor(bounds.x+bounds.width-18),y=Math.floor(bounds.y+bounds.height/2);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
    for(let step=1;step<=9;step++){
     await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-Math.floor((bounds.width-42)*step/9),y}]});
     await page.waitForTimeout(15);
    }
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await expect.poll(()=>rail.evaluate(n=>n.scrollLeft)).toBeGreaterThan(0);
   }finally{await cdp.detach();}
  }
  const last=rail.getByRole('button').last();
  await last.click();
  await expect(last).toHaveAttribute('aria-current','location');
  if(info.project.name==='mobile-390')expect(await rail.evaluate(n=>n.scrollLeft)).toBeGreaterThan(0);
  const target=form.locator('#'+(await last.getAttribute('aria-controls')));
  await expect(target).toBeFocused();
  const layout=await target.evaluate(n=>{
   const r=n.closest('form')!.querySelector('.form-section-rail')!.getBoundingClientRect();
   const b=n.closest('.dialog-body')!;
   const rail=n.closest('form')!.querySelector('.form-section-rail')!;
   return {top:r.top,bodyTop:b.getBoundingClientRect().top,bottom:r.bottom,target:n.getBoundingClientRect().top,
    leftGap:r.left-b.getBoundingClientRect().left,rightGap:b.getBoundingClientRect().left+b.clientWidth-r.right,
    railColor:getComputedStyle(rail).backgroundColor,
    hit:rail.contains(document.elementFromPoint(r.left+2,r.top+2)),
    scroll:b.scrollTop};
  });
  expect(layout.scroll).toBeGreaterThan(0);
  expect(Math.abs(layout.leftGap)).toBeLessThanOrEqual(1);
  expect(Math.abs(layout.rightGap)).toBeLessThanOrEqual(1);
  expect(layout.railColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(layout.hit).toBe(true);
 expect(Math.abs(layout.top-layout.bodyTop)).toBeLessThanOrEqual(1);
  expect(layout.target).toBeGreaterThanOrEqual(layout.bottom-1);
  if(narrow){
   await page.keyboard.press('Tab');
   await expect.poll(()=>target.evaluate(n=>{
    const active=document.activeElement;
    if(active===n||!active||!n.contains(active))return false;
    const field=active.getBoundingClientRect(),rail=n.closest('form')!.querySelector('.form-section-rail')!.getBoundingClientRect();
    return field.top>=rail.bottom-2&&field.bottom<=n.closest('.dialog-body')!.getBoundingClientRect().bottom+2;
   })).toBe(true);
  }
  await dialog.locator('[data-cancel-contract]').click();
  await expect(dialog).toHaveCount(0);
 }
 expect(mutations).toEqual([]);
});

for(const theme of ['emerald','ocean','slate'])for(const mode of ['light','dark'])test('shared registry palette and focus '+theme+' '+mode,async({page},info)=>{
 test.skip(info.project.name!=='mobile-390'&&info.project.name!=='webkit-390','Palette matrix is exercised at the target mobile width');
 await page.addInitScript(config=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify(config)),{theme,mode,fontSize:16,motion:false});
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),name=u.pathname.split('/').at(-1)||'';
  if(u.hostname==='127.0.0.1')return route.continue();
  if(name==='pn2_load_screen')return route.fulfill({json:workspace});
  if(name==='pn2_load_branding'||name==='pn2_record_activity')return route.fulfill({json:null});
  if(name==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(name==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  if(name==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
  if(name==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  if(name==='pn2_highway_list_import_batch')return route.fulfill({json:{batches:[]}});
  if(route.request().method()==='POST')writes.push(name);
  return route.abort();
 });
 await page.goto('/projects');
 await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();
 const view=page.locator('[data-registry-view]').first();
 await view.click();
 const main=page.locator('#modal[open]');
 await main.locator('#detail-edit').click();
 const form=main.locator('#contract-form');
 await expect(form).toHaveAttribute('data-confirm-save','');
 const hint=form.locator('.form-guide-banner .hint').first();
 const colors=await hint.evaluate(e=>{const sample=document.createElement('span');sample.style.color='var(--pn-ui-hint)';e.append(sample);const expected=getComputedStyle(sample).color;sample.remove();return {actual:getComputedStyle(e).color,expected};});
 expect(colors.actual).toBe(colors.expected);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await expect.poll(()=>main.evaluate(d=>d.contains(document.activeElement))).toBe(true);
 await main.locator('[data-cancel-contract]').click();
 await view.click();
 await main.locator('#detail-delete').click();
 const confirm=page.locator('dialog[data-confirm-action-popup="delete"][open]');
 await expect(confirm.getByRole('button',{name:'ยกเลิก'})).toBeFocused();
 await expect(confirm.getByRole('button',{name:'ยืนยันลบ'})).toBeVisible();
 const painted=await confirm.evaluate(d=>{const s=document.createElement('span');s.style.backgroundColor='var(--pn-ui-surface)';d.append(s);const out={actual:getComputedStyle(d).backgroundColor,expected:getComputedStyle(s).backgroundColor};s.remove();return out;});
 expect(painted.actual).toBe(painted.expected);
 await expect(main.locator('#detail-delete')).toBeVisible();
 await confirm.getByRole('button',{name:'ยกเลิก'}).click();
 await expect(confirm).toHaveCount(0);
 await expect(main.locator('#detail-delete')).toBeFocused();
 expect(writes).toEqual([]);
});

for(const mode of ['light','dark'])test('contract edit has no exposed seam above its sticky section rail at 523px ('+mode+')',async({page},info)=>{
 test.skip(!['mobile-390','webkit-390'].includes(info.project.name));
 await page.setViewportSize({width:523,height:810});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const request=route.request(), url=new URL(request.url()), name=url.pathname.split('/').at(-1)??'';
  if(['127.0.0.1','localhost'].includes(url.hostname)&&request.method()==='GET')return route.continue();
  if(['pn2_load_screen','pn2_load_scope','pn2_load_report_detail'].includes(name))return route.fulfill({json:workspace});
  if(name==='pn2_load_branding')return route.fulfill({json:{}});
  if(name==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(name==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  if(name==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
  if(!['GET','HEAD','OPTIONS'].includes(request.method()))writes.push(name);
  return route.abort();
 });
 await page.goto('/projects');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();
 await page.locator('[data-registry-edit]').first().click();
 const dialog=page.locator('#modal[open]');
 const rail=dialog.getByRole('navigation',{name:'ข้ามไปยังหมวดข้อมูล'});
 const before=await rail.evaluate(n=>({overflow:n.scrollWidth-n.clientWidth,rows:new Set([...n.children].map(c=>Math.round(c.getBoundingClientRect().top))).size}));
 expect(before.rows).toBe(1);
 expect(before.overflow).toBeGreaterThan(0);
 const progress=dialog.getByRole('heading',{name:'ความก้าวหน้าและการส่งมอบ'});
 await expect(progress).toBeAttached();
 const seam=await progress.evaluate(h=>{
  const d=h.closest('dialog')!, body=d.querySelector('.dialog-body')!, header=d.querySelector('.dialog-head')!, rail=d.querySelector('.form-section-rail')!;
  const bodyTop=body.getBoundingClientRect().top;
  body.scrollTop+=h.getBoundingClientRect().top-bodyTop;
  const top=rail.getBoundingClientRect().top,hEnd=header.getBoundingClientRect().bottom;
  const covered=[1,3,6,9,12].every(dy=>rail.contains(document.elementFromPoint(rail.getBoundingClientRect().left+20,hEnd+dy)));
  return {gap:top-hEnd,rail:getComputedStyle(rail).backgroundColor,scroll:body.scrollTop,covered};
 });
 expect(seam.scroll).toBeGreaterThan(20);
 expect(Math.abs(seam.gap)).toBeLessThanOrEqual(1);
 expect(seam.covered).toBe(true);
 expect(seam.rail).not.toBe('rgba(0, 0, 0, 0)');
 await rail.getByRole('button').last().click();
 await expect(rail.getByRole('button').last()).toHaveAttribute('aria-current','location');
 expect(await rail.evaluate(n=>n.scrollLeft)).toBeGreaterThan(0);
 await dialog.locator('[data-cancel-contract]').click();
 await expect(dialog).toHaveCount(0);
 expect(writes).toEqual([]);
});
