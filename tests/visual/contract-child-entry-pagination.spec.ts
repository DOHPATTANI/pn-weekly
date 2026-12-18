import {expect,test,type Page} from '@playwright/test';
import {addDays,applyWorkCodeCatalog,normalizeState} from '../../app.js';

const id='QA-detail-contract',baseEnd='2026-12-31';
function fixture(withCommittee=false){
 const segments=[{routeNumber:'0042',controlSection:'0201',sectionName:'First synthetic span',kmStart:'70+100',kmEnd:'70+200',direction:'LT'},
  {routeNumber:'0042',controlSection:'0202',sectionName:'Second synthetic span',kmStart:'90+100',kmEnd:'90+200',direction:'RT'}];
 let end=baseEnd;
 const extensions=Array.from({length:12},(_,i)=>{const days=i+1,previousEnd=end;end=addDays(end,days);return {id:'QA-adjust-'+i,sequence:i+1,days,previousEnd,end,type:'extend',approved:true};});
 return applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[{id:'C-QA',name:'QA contractor'}],
 supervisors:withCommittee?[{id:'QA-position-person',name:'Synthetic positioning person',position:'Synthetic role',personRoles:['inspection']},{id:'QA-supervisor',name:'Synthetic supervisor',position:'Long-synthetic-position-without-breaks-for-overflow-regression',personRoles:['supervision']}]:[],
 contractRegistry:[{...(withCommittee?{personnelAssignments:[{group:'inspection',personId:'QA-position-person',name:'Synthetic positioning person',position:'Synthetic role',duty:'ประธาน',ordinal:1},{group:'supervision',personId:'QA-supervisor',name:'Synthetic supervisor',position:'Long-synthetic-position-without-breaks-for-overflow-regression',duty:'ผู้ควบคุมงาน',ordinal:1}]}:{}),id,contract:'QA-DETAIL/2569',year:2569,funding:'DOH',contractorId:'C-QA',title:'Synthetic child entry',start:'2026-01-01',originalEnd:baseEnd,end,duration:365,segments,extensions}],settings:{}}));
}
test.use({serviceWorkers:'block'});
async function setup(page:Page,withCommittee=false){
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),rpc=url.pathname.split('/').at(-1)??'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(rpc==='pn2_load_screen')return route.fulfill({json:fixture(withCommittee)});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(/^pn2_/.test(rpc)&&!/^pn2_(?:load_|highway_list_)/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/projects',{waitUntil:'domcontentloaded'});
 const manage=page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]');
 await manage.click();
 return writes;
}

test('details open the exact requested draft span or independently disclosed personnel group',async({page})=>{
 const writes=await setup(page),modal=page.locator('#modal'),popup=page.locator('[data-contract-child-popup]'),confirm=page.locator('[data-confirm-action-popup]');
 const detail=()=>page.locator('[data-registry-view="'+id+'"]').click();
 const dismissDraft=()=>modal.locator('[data-cancel-contract]').click();
 const tools=()=>modal.locator('[data-toggle-detail-tools]').click();
 await detail();
 const routeTools=modal.locator('[data-toggle-detail-tools]'),add=modal.locator('#detail-add-route');
 await expect(routeTools).toHaveAttribute('data-modal-action','edit');
 await expect(routeTools).toHaveAttribute('aria-expanded','false');
 await expect(add).toBeHidden();
 await tools();
 await expect(routeTools).toHaveAttribute('aria-expanded','true');
 await expect(add).toBeVisible();
 const edit=modal.locator('[data-open-route-editor="1"]');
 await expect(edit).toHaveAttribute('data-modal-action','edit');
 await edit.click();
 const save=popup.locator('[data-contract-child-save]'),remove=popup.locator('[data-contract-child-remove]');
 await expect(save).toHaveAttribute('type','submit');
 await expect(save.locator('svg')).toHaveAttribute('aria-hidden','true');
 await expect(remove).toHaveAttribute('data-modal-action','delete');
 await expect(popup.getByRole('button',{name:'ยกเลิก',exact:true})).toHaveAttribute('data-modal-action','cancel');
 await expect(popup.locator('[name=seg_1_kmStart]')).toHaveValue('90+100');
 await popup.locator('[data-contract-child-remove]').click();
 await expect(confirm).toBeVisible();
 await confirm.locator('[data-action-confirm-cancel]').click();
 await expect(popup.locator('[name=seg_1_kmStart]')).toHaveValue('90+100');
 expect(writes).toEqual([]);
 await popup.locator('[name=seg_1_kmStart]').fill('90+110');
 await popup.locator('[data-contract-child-save]').click();
 await confirm.locator('[data-action-confirm-submit]').click();
 await expect(modal.locator('[data-contract-child-table=segments] tbody')).toContainText('90+110');
 await dismissDraft();

 await detail();await tools();await modal.locator('[data-request-route-delete="1"]').click();
 await expect(confirm).toBeVisible();
 await confirm.locator('[data-action-confirm-submit]').click();
 const spans=modal.locator('[data-contract-child-table=segments] tbody');
 await expect(spans.locator('tr')).toHaveCount(1);
 await expect(spans).toContainText('70+100');
 await expect(spans).not.toContainText('90+100');
 await dismissDraft();

 await detail();await tools();await modal.locator('#detail-add-route').click();
 await expect(popup.locator('#contract-native-route-trigger')).toBeVisible();
 const canonicalRoute=popup.locator('select[data-reg-route]');
 await expect(canonicalRoute).toHaveCount(1);
 await expect(canonicalRoute).toBeHidden();
 await expect(canonicalRoute).toHaveValue('');
 await expect(popup.locator('[name=seg_2_kmStart]')).toHaveValue('');
 await popup.getByRole('button',{name:'ยกเลิก',exact:true}).click();
 await expect(spans.locator('tr')).toHaveCount(2);
 await dismissDraft();

 for(const key of ['inspection','supervision']){
  await detail();const manage=modal.locator('[data-manage-people="'+key+'"]');
  await expect(manage).toHaveAttribute('data-modal-action','edit');
  await manage.click();
  const active=modal.locator('[data-contract-child-table="'+key+'"] [data-selection-mode]');
  await expect(active).toHaveAttribute('aria-expanded','true');await expect(active).toBeFocused();
  await expect(modal.locator('[data-contract-child-table="'+(key==='inspection'?'supervision':'inspection')+'"] [data-selection-mode]')).toHaveAttribute('aria-expanded','false');
  await dismissDraft();
 }
 expect(writes).toEqual([]);
});

test('extension pagination and active sorting survive a confirmed child change',async({page})=>{
 const writes=await setup(page);
 await page.locator('[data-registry-edit="'+id+'"]').click();
 const ext=page.locator('[data-contract-child-table=extensions]'),popup=page.locator('[data-contract-child-popup]');
 const descending=ext.getByRole('button',{name:'เรียงตามจำนวนวัน',exact:true});
 const sortHeading=ext.locator('thead button[aria-label="เรียงตามจำนวนวัน"]').locator('..');
 const visibleRows=ext.locator('tbody tr:visible');
 const visibleDays=async()=>(await visibleRows.locator('td:nth-child(4)').allTextContents()).map(x=>Number(x.trim()));
 await expect(visibleRows).toHaveCount(10);
 const compact=ext.locator('.contract-sort-mobile');
 await expect(compact).toHaveAttribute('data-modal-action','sort');
 await expect(compact.locator('svg')).toHaveAttribute('aria-hidden','true');
 await descending.click();await descending.click();
 await expect(sortHeading).toHaveAttribute('aria-sort','descending');
 expect(await visibleDays()).toEqual([12,11,10,9,8,7,6,5,4,3]);
 const next=ext.locator('[data-read-next]'),prev=ext.locator('[data-read-prev]');
 await next.click();await expect(visibleRows).toHaveCount(2);
 expect(await visibleDays()).toEqual([2,1]);
 await ext.locator('[data-selection-mode]').click();
 await visibleRows.first().locator('[data-contract-child-edit]').click();
 await popup.locator('[name=days]').fill('15');
 await popup.locator('[data-contract-child-save]').click();
 await page.locator('[data-action-confirm-submit]').click();
 await expect(popup).toHaveCount(0);
 await expect(sortHeading).toHaveAttribute('aria-sort','descending');
 await expect(visibleRows).toHaveCount(2);
 expect(await visibleDays()).toEqual([3,1]);
 await expect(next).toBeDisabled();
 await prev.click();await expect(visibleRows).toHaveCount(10);
 expect(await visibleDays()).toEqual([15,12,11,10,9,8,7,6,5,4]);
 await next.click();await expect(visibleRows).toHaveCount(2);
 expect(writes).toEqual([]);
});

test('committee and span Add controls remain single, visible with an icon, and responsive',async({page})=>{
 const writes=await setup(page,true);
 await page.locator('[data-registry-edit="'+id+'"]').click();
 for(const key of ['inspection','segments']){
  const section=page.locator('[data-contract-child-table="'+key+'"]'),add=section.locator('[data-contract-child-add]');
  await expect(add).toHaveCount(1);
  await expect(add.locator('svg')).toBeVisible();
  await expect(add).toHaveCSS('background-color','rgb(22, 101, 52)');
  await expect(add.locator('svg')).toHaveCSS('color','rgb(255, 255, 255)');
  await expect(add.locator('span')).toHaveCSS('color','rgb(255, 255, 255)');
  const layout=await section.evaluate(el=>{
   const b=e=>e.getBoundingClientRect();
   const add=b(el.querySelector('[data-contract-child-add]'));
   const title=b(el.querySelector('h4'));
   const scroll=b(el.querySelector('.table-scroll'));
   const manage=b(el.querySelector('[data-selection-mode]'));
   return {addY:add.top,addRight:add.right,titleY:title.top,titleBottom:title.bottom,tableBottom:scroll.bottom,manageY:manage.top, width:innerWidth};
  });
  if(layout.width<=640){
   await expect(section.locator('tbody tr:visible').last().locator('[data-contract-child-add]')).toHaveCount(1);
   await expect(add.locator('..')).toHaveAttribute('data-contract-add-footer','');
   await section.locator('[data-selection-mode]').click();
   const cell=section.locator('tbody tr:visible td.management-column').first();
   await expect(cell).toBeVisible();
   const inset=await cell.evaluate(el=>{
    const actions=el.querySelectorAll('.row-actions button');
    const right=el.getBoundingClientRect().right-parseFloat(getComputedStyle(el).paddingRight);
    return {gap:Math.abs(right-actions[actions.length-1].getBoundingClientRect().right), width:el.getBoundingClientRect().width/el.closest('tr')!.getBoundingClientRect().width};
   });
   expect(inset.gap).toBeLessThanOrEqual(2);
   expect(inset.width).toBeGreaterThan(.7);

  }
  else {expect(layout.addY).toBeLessThan(layout.manageY);expect(layout.addY).toBeLessThan(layout.titleBottom);}
  await add.click();
  await expect(page.locator('[data-contract-child-popup]')).toBeVisible();
  await page.locator('[data-contract-child-popup]').getByRole('button',{name:'ยกเลิก',exact:true}).click();
 }
 expect(writes).toEqual([]);
});

test('contract child actions fit the right edge and supervision shares committee controls',async({page})=>{
 const writes=await setup(page,true);
 await page.locator('[data-registry-edit="'+id+'"]').click();
 const modal=page.locator('#modal');
 for(const key of ['inspection','supervision','segments','extensions']){
  const section=modal.locator('[data-contract-child-table="'+key+'"]');
  const manage=section.locator('[data-selection-mode]');
  await expect(manage).toHaveAttribute('aria-expanded','false');
  await manage.click();
  const cell=section.locator('tbody tr:visible td.management-column').first();
  await expect(cell.locator('button')).toHaveCount(3);
  await expect(cell.locator('button').last()).toBeVisible();
  const edge=await cell.evaluate(el=>{
   const wrap=el.closest('.table-scroll')!;
   wrap.scrollLeft=wrap.scrollWidth;
   const box=el.getBoundingClientRect(), outer=wrap.getBoundingClientRect(),row=el.closest('tr')!.getBoundingClientRect();
   const bs=[...el.querySelectorAll('button')].map(x=>x.getBoundingClientRect());
   return {left:Math.min(box.left,box.right),right:Math.min(outer.right,box.right,row.right),min:Math.min(...bs.map(x=>x.left)),max:Math.max(...bs.map(x=>x.right)),widths:bs.map(x=>x.width),overlap:bs.some((x,i)=>i>0&&bs[i-1].right>x.left+1)};
  });
  expect(edge.min,`${key} action left edge ${JSON.stringify(edge)}`).toBeGreaterThanOrEqual(edge.left-1);
  expect(edge.max,`${key} action right edge ${JSON.stringify(edge)}`).toBeLessThanOrEqual(edge.right+1);
  expect(edge.overlap).toBe(false);
  expect(edge.widths.every(w=>w>=32)).toBe(true);
  await manage.click();
  await expect(manage).toHaveAttribute('aria-expanded','false');
  await expect(section.locator('tbody tr:visible td.management-column:visible')).toHaveCount(0);
 }
 for(const key of ['inspection','supervision']){
  const section=modal.locator('[data-contract-child-table="'+key+'"]'),toolbar=section.locator(':scope > .table-density');
  const manage=toolbar.locator('[data-selection-mode]'),add=section.locator('[data-contract-child-add]');
  await expect(toolbar.locator('[data-read-prev]')).toBeDisabled();
  await expect(toolbar.locator('[data-read-next]')).toBeDisabled();
  const a=await toolbar.evaluate(x=>{const rect=x.getBoundingClientRect(),m=x.querySelector('[data-selection-mode]')!.getBoundingClientRect(),p=x.querySelector('[data-read-prev]')!.getBoundingClientRect();const css=getComputedStyle(x);return {w:innerWidth,gap:Math.abs(rect.right-m.right-parseFloat(css.paddingRight)-parseFloat(css.borderRightWidth)),prev:p.x,manage:m.x};});
  expect(a.gap).toBeLessThanOrEqual(1);
  expect(a.prev).toBeLessThan(a.manage);
  if(a.w>640){await expect(section.locator(':scope > [data-contract-child-add]')).toHaveCount(1);await expect(toolbar.getByRole('combobox',{name:'จำนวนแถวต่อหน้า'})).toBeVisible();}
  else{await expect(section.locator('tbody tr:visible').last().locator('[data-contract-child-add]')).toHaveCount(1);}
 }
 expect(writes).toEqual([]);
});

test('ordinal sort labels stay on one line and inside their own contract child header',async({page})=>{
 const writes=await setup(page,true);
 await page.locator('[data-registry-edit="'+id+'"]').click();
 const widths=await page.evaluate(()=>innerWidth>=1024?[innerWidth,641]:[innerWidth]);
 for(const width of widths){
  if(width!==await page.evaluate(()=>innerWidth))await page.setViewportSize({width,height:900});
  for(const key of ['inspection','supervision','segments','extensions']){
   const section=page.locator('[data-contract-child-table="'+key+'"]'),head=section.locator('thead th').first(),sort=head.getByRole('button');
   if(width<=640){
    await expect(head).not.toBeVisible();
    const panel=await section.evaluate(x=>({width:x.clientWidth,scroll:x.scrollWidth}));
    expect(panel.scroll).toBeLessThanOrEqual(panel.width+1);
    continue;
   }
   await expect(sort).toBeVisible();
   if((await section.locator('[data-selection-mode]').getAttribute('aria-expanded'))==='false')await section.locator('[data-selection-mode]').click();
   const b=await sort.evaluate(button=>{
    const label=[...button.childNodes].find(x=>x.nodeType===Node.TEXT_NODE&&x.textContent?.trim())!;
    const range=document.createRange();range.selectNode(label);
    const head=button.closest('th')!.getBoundingClientRect(),icon=button.querySelector('svg')!.getBoundingClientRect();
    return {lines:[...range.getClientRects()].filter(r=>r.width>0).length,right:head.right,iconRight:icon.right};
   });
   expect(b.lines,`${key} at ${width}: ${JSON.stringify(b)}`).toBe(1);
   expect(b.iconRight,`${key} at ${width}: ${JSON.stringify(b)}`).toBeLessThanOrEqual(b.right+1);
   await sort.click();
   await expect(head).toHaveAttribute('aria-sort',/ascending|descending/);
  }
 }
 expect(writes).toEqual([]);
});
