import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-REG',year:2569,funding:'DOH',contract:'QA 01/2569',title:'Synthetic contract management fixture',
 start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',extensions:[]};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])for(const narrow of [false,true])test('contract section rail stays pinned while navigating in '+mode+(narrow?' at 320px':''),async({page,browserName},info)=>{
 test.skip(narrow && (browserName!=='chromium'||info.project.name!=='mobile-390'),'320px native touch and keyboard regression');
 if(narrow)await page.setViewportSize({width:320,height:840});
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
   return {top:r.top,bodyTop:b.getBoundingClientRect().top,bottom:r.bottom,target:n.getBoundingClientRect().top,
    scroll:b.scrollTop,padding:parseFloat(getComputedStyle(b).paddingTop)};
  });
  expect(layout.scroll).toBeGreaterThan(0);
  expect(layout.top-layout.bodyTop).toBeGreaterThanOrEqual(-1);
  expect(layout.top-layout.bodyTop).toBeLessThanOrEqual(layout.padding+1);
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
