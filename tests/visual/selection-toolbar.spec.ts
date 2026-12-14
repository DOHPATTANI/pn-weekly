import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,fillMissingReportContracts,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[{id:"QA-REG",year:2569,funding:"DOH",contract:"QA 1/2569",title:"Synthetic toolbar record",start:"2026-01-01",end:"2026-12-31",amount:100000,duration:365,category:"UNCATEGORIZED",extensions:[]}],reports:[
 {id:'QA-report',year:2569,funding:'DOH',title:'QA',start:'2026-10-06',end:'2026-10-12',locked:false,entries:{}}
]}));
fillMissingReportContracts(workspace,'QA-report',{automatic:true});
test.use({serviceWorkers:'block'});
for(const theme of ['light','dark'])for(const width of [320,360,390,425,1440])test('the shared management toolbar keeps actions ordered and compact ('+theme+', '+width+'px)',async({page},info)=>{
 test.skip(info.project.name!==(width<768?'mobile-390':'desktop-reference'));
 await page.setViewportSize({width,height:width===425?822:900});
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),theme);
 const writes:string[]=[];
 await page.context().route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  if(url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  if(url.pathname.endsWith('/pn2_load_branding'))return route.fulfill({json:{}});
  if(/\/pn2_(?!(?:load_|highway_list_))/.test(url.pathname))writes.push(url.pathname);
  return route.abort();
 });
 for(const [path,key,wanted] of [
  ['/weekly','weekly:',['data-select-all','data-selection-export','data-selection-edit','data-selection-confirm','data-selection-mode']],
  ['/p301','p301:',['data-select-all','data-selection-export','data-selection-mode']],
  ['/projects','registry:',['data-select-all','data-selection-export','data-selection-review','data-selection-delete','data-selection-mode']],
  ['/reports','reports:',['data-select-all','data-selection-export','data-selection-delete','data-selection-mode']],
  ['/quality','quality',['data-select-all','data-selection-export','data-selection-review','data-selection-mode']],
  ['/catalog','catalog:',['data-select-all','data-selection-export','data-selection-review','data-selection-delete','data-selection-mode']],
 ] as const){
  await page.goto(path);
  const toolbar=page.locator('.selection-toolbar[data-selection-for^="'+key+'"]').first();
  const mode=toolbar.locator('[data-selection-mode]');
  await expect(mode).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',theme);
  await expect(toolbar.locator('[data-selection-export]')).toBeHidden();
  await expect(mode.locator('svg')).toHaveAttribute('aria-hidden','true');
  await expect(toolbar.locator('[data-selection-export]')).toHaveClass(/pn-management-action/);
  const actions=await toolbar.locator('button, input').evaluateAll(elements=>elements.map(e=>[...e.attributes].find(a=>a.name.startsWith('data-selection-')||a.name==='data-select-all')?.name));
  expect(actions).toEqual(wanted);
  await mode.click();
  await expect(mode).toHaveText('ยกเลิกการเลือก');
  await expect(toolbar.locator('button:visible').last()).toHaveAttribute('data-selection-mode','');
  await expect(toolbar.locator('[data-selection-export]')).toBeVisible();
  const cancelLast=await toolbar.evaluate(root=>{
   const cancel=root.querySelector('[data-selection-mode]')!.getBoundingClientRect();
   const controls=[...root.querySelectorAll('button:not([data-selection-mode]),.select-all-label')];
   return controls.every(control=>{
    const rect=control.getBoundingClientRect();
    if(!rect.width||!rect.height)return true;
    // Buttons of different heights may share a row. Use their overlapping vertical spans.
    const sameRow=Math.min(rect.bottom,cancel.bottom)>Math.max(rect.top,cancel.top);
    return sameRow?rect.right<=cancel.left:rect.bottom<=cancel.top;
   });
  });
  expect(cancelLast).toBe(true);
  if(width<768){
   const offsets=await toolbar.evaluate(root=>[...root.querySelectorAll(':scope > button:not([hidden]),:scope > .select-all-label:not([hidden])')].map(el=>{
    const r=el.getBoundingClientRect(), icon=el.querySelector('svg,input');
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const text=[];
    while(walker.nextNode()){
     const node=walker.currentNode;if(!node.textContent?.trim())continue;
     const range=document.createRange();range.selectNodeContents(node);text.push(...range.getClientRects());
    }
    const label=el.querySelector('[data-management-label]');
    const boxes=[...(icon?[icon.getBoundingClientRect()]:[]),...(label?[label.getBoundingClientRect()]:text)].filter(box=>box.width>0&&box.height>0);
    return {label:el.textContent?.trim(),dx:Math.abs((Math.min(...boxes.map(b=>b.left))+Math.max(...boxes.map(b=>b.right))-r.left-r.right)/2)};
   }));
   for(const control of offsets)expect(control.dx,path+' '+control.label).toBeLessThanOrEqual(2.5);
  }
  const layout=await toolbar.evaluate(root=>{
   const bounds=root.getBoundingClientRect(),status=root.querySelector('[role="status"]')!.getBoundingClientRect();
   const controls=Array.from(root.querySelectorAll(':scope > button,:scope > .select-all-label'),e=>e.getBoundingClientRect());
   return {
    display:getComputedStyle(root).display,
    statusFull:Math.abs(status.width-bounds.width)<=2+parseFloat(getComputedStyle(root).paddingInlineStart)+parseFloat(getComputedStyle(root).paddingInlineEnd),
    heights:controls.map(r=>r.height),
    rowTops:controls.map(r=>r.top),
    cancelRight:Math.abs(controls.at(-1)!.right-Math.max(...controls.map(r=>r.right))),
    overflow:root.scrollWidth-root.clientWidth,
    viewportOverflow:document.documentElement.scrollWidth-innerWidth,
   };
  });
  for(const height of layout.heights)expect(Math.round(height*10)/10).toBeGreaterThanOrEqual(44);
  expect(layout.overflow).toBeLessThanOrEqual(1);
  if(width<768){
   expect(layout.display).toBe('grid');expect(layout.statusFull).toBe(true);
   const rows=layout.rowTops.filter((top,i,tops)=>i===0||Math.abs(top-tops[i-1])>1); expect(rows,wanted.join(" ")).toHaveLength(Math.ceil(wanted.length/2));
   expect(layout.cancelRight).toBeLessThanOrEqual(1);
   expect(Math.max(...layout.heights)-Math.min(...layout.heights)).toBeLessThanOrEqual(1);
   expect(layout.viewportOverflow).toBeLessThanOrEqual(1);
  }
  await expect(mode.locator('svg')).toHaveCount(1);
  await expect(toolbar.locator('[data-select-all]')).toHaveAccessibleName('เลือกทั้งหมดทุกหน้าตามตัวกรอง');
  await expect(toolbar.locator('[data-selection-export]')).toBeDisabled();
  if(key==='registry:'){
   const exportButton=toolbar.locator('[data-selection-export]');
   const danger=toolbar.locator('[data-selection-delete]');
   const dangerUsesTheme=await danger.evaluate(node=>{
    const probe=document.createElement('i');probe.style.cssText='background:var(--status-danger-bg);color:var(--status-danger-fg)';
    node.append(probe);const expected=getComputedStyle(probe),actual=getComputedStyle(node);
    const ok=expected.backgroundColor===actual.backgroundColor&&expected.color===actual.color;
    probe.remove();return ok;
   });
   expect(dangerUsesTheme).toBe(true);
   await exportButton.evaluate(el=>el.hidden=true);
   await expect(exportButton).toBeHidden();
   await exportButton.evaluate(el=>el.hidden=false);
   await expect(exportButton).toBeVisible();
   if(width===320||width===425){
    const card=page.locator('[data-registry-row]').first();
    const check=card.locator('[data-row-selector]');
    const heading=card.locator('.record-card-identity strong');
    const tap=card.locator('.row-select-target');
    const target=await tap.boundingBox();
    expect(target?.width).toBeGreaterThanOrEqual(44);
    expect(target?.height).toBeGreaterThanOrEqual(44);
    await expect(check).toHaveCount(1);
    await expect(check).toHaveAccessibleName(/QA/);
    const layout=await card.evaluate(el=>{
     const checkbox=el.querySelector('[data-row-selector]')!.getBoundingClientRect();
     const heading=el.querySelector('.record-card-identity strong')!.getBoundingClientRect();
     const oldCell=el.querySelector('.record-card-selection')!;
     const actionCell=el.querySelector('.record-card-actions')!.getBoundingClientRect();
     const lastButton=el.querySelector('.record-card-actions button:last-child')!.getBoundingClientRect();
     const code=el.querySelector('.registry-job .work-code')!;
     const title=document.createRange();title.selectNodeContents(code.nextSibling!);
     const codeRect=code.getBoundingClientRect(),titleRect=title.getBoundingClientRect();
     return {ahead:checkbox.right<=heading.left,sameRow:checkbox.top<heading.bottom&&checkbox.bottom>heading.top,noOldLabel:getComputedStyle(oldCell,'::before').display==='none',rightOffset:Math.abs(actionCell.right-lastButton.right),vertical:codeRect.bottom<=titleRect.top+1};
    });
    expect(layout).toMatchObject({ahead:true,sameRow:true,noOldLabel:true,vertical:true});
    expect(layout.rightOffset).toBeLessThanOrEqual(2);
    await tap.click({position:{x:3,y:3}});await expect(check).toBeChecked();await expect(heading).toBeVisible();
    await expect(toolbar.getByRole('status')).toContainText('1 / 1');
    await check.uncheck();
    await expect(toolbar.getByRole('status')).toContainText('0 / 1');
   }
   const selectAll=toolbar.getByRole('checkbox',{name:'เลือกทั้งหมดทุกหน้าตามตัวกรอง'});
   await selectAll.check();
   await expect(toolbar.getByRole('status')).toContainText('เลือก 1 / 1 รายการ');
   await expect(toolbar.locator('[data-selection-export]')).toBeEnabled();
   await selectAll.uncheck();
   await expect(toolbar.locator('[data-selection-export]')).toBeDisabled();
  }
  await mode.focus();await page.keyboard.press('Enter');
  await expect(mode).toHaveText('จัดการ');
  await expect(toolbar.locator('[data-selection-export]')).toBeHidden();
 }
 expect(writes).toEqual([]);
});