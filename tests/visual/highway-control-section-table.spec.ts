import {expect,test,type Locator,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
test.use({serviceWorkers:'block'});
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'qa-route',route_code:'0042',official_name:'ทางหลวงสมมุติ',is_active:true};
const depot={id:'qa-depot',code:'001',name:'หมวดสมมุติ 1'};
const section={depot_id:depot.id,id:'qa-section',route_id:route.id,section_code:'0201',section_name:'ตอนสมมุติ มีแนว',origin_name:'ไม่แสดงต้นทาง',destination_name:'ไม่แสดงปลายทาง',
 km_start_m:69760,km_end_m:90000,km_direction_status:'ascending',reference_geom:{type:'LineString',coordinates:[[101,6.8],[101.16,6.9]]},is_active:true};
const missing={...section,depot_id:null,id:'qa-section-missing',section_code:'0202',section_name:'ตอนสมมุติ ไม่มีแนว',km_start_m:90000,km_end_m:92000,reference_geom:null};
const thin=[{id:'qa-distance',section_id:section.id,side:'both',km_start_m:69760,km_end_m:90000,survey_year:2569,is_active:true,road_type:'ทางหลัก',lanes_left:1,lanes_right:3}];

async function openSections(page:Page){
 const unexpected:string[]=[];
 await page.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  const method=url.pathname.split('/').at(-1)!;
  if(/^pn2_load_(screen|scope)$/.test(method))return r.fulfill({json:workspace});
  if(method==='pn2_load_branding')return r.fulfill({json:{}});
  if(method==='pn2_highway_record_history_v1'){
   const body=req.postDataJSON();
   expect(body.record_kind).toBe('section');
   expect(body.record_id).toBe(section.id);
   return r.fulfill({json:{supportsHighwayRecordHistoryV1:true,kind:'section',id:section.id,entries:[],snapshotAt:new Date().toISOString(),nextOffset:null}});
  }
  if(method==='pn2_highway_read_control_section_delete_v1')return r.fulfill({status:404,json:{code:'PGRST202'}});
  if(method==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[section,missing],audit:[],depot_assignment_v1:true,depots:[depot]}});
  if(method==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:thin}});
  if(method==='pn2_highway_list_segments')return r.fulfill({json:{kind:req.postDataJSON().requested_kind,section_id:null,segments:[]}});
  if(method==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  unexpected.push(method);return r.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab=sections]').click();
 return unexpected;
}

async function expectDistanceLayout(cell:Locator){
 const classes=(await cell.getAttribute('class')??'').split(/\s+/);
 const alignments=classes.filter(c=>['text-left','text-right','text-center'].includes(c));
 expect(alignments.length).toBeLessThanOrEqual(1);
 expect(await cell.evaluate(td=>getComputedStyle(td).textAlign)).toBe(alignments[0]?.slice(5)??'left');
 expect(await cell.evaluate(td=>getComputedStyle(td).whiteSpace)).toBe(classes.includes('whitespace-nowrap')?'nowrap':'normal');
}

test('section distance cell values',async({page})=>{
 const unexpected=await openSections(page);
 const table=page.locator('[data-table-owner=highways-sections]');
 const row=table.locator('tr').filter({has:page.locator('[data-hw-section-view=qa-section]')});
 const second=table.locator('tr').filter({has:page.locator('[data-hw-section-view=qa-section-missing]')});
 await expect(row.locator('td[data-label="ระยะทางรวม (กม.)"]')).toHaveText('20.240');
 await expect(row.locator('[data-section-two-lane-distance] strong')).toHaveText('40.480');
 await expect(second.locator('td[data-label="ระยะทางรวม (กม.)"]')).toHaveText('2.000');
 await expect(second.locator('[data-section-two-lane-distance]')).toHaveText('ไม่ระบุ');
 expect(unexpected).toEqual([]);
});

test('section distance table fits the current pane',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name),'Focused desktop and narrow viewport cases');
 const expectedViewport=info.project.name==='mobile-390'?390:1440;
 await page.setViewportSize({width:expectedViewport,height:1080});
 const unexpected=await openSections(page);
 const table=page.locator('[data-table-owner=highways-sections]');
 const row=table.locator('tr').filter({has:page.locator('[data-hw-section-view=qa-section]')});
 await expect(table.locator('thead th:has(input[type="checkbox"])')).toHaveCount(1);
 for(const [selector,value] of [['td[data-label="ระยะทางรวม (กม.)"]','20.240'],['td:has([data-section-two-lane-distance])','40.480']] as const){
  const distance=row.locator(selector);
  await expect(distance).toHaveText(value);
  await distance.scrollIntoViewIfNeeded();
  await expectDistanceLayout(distance);
  const layout=await distance.evaluate(td=>{
   const scroll=td.closest('.table-scroll')!;
   const cell=td.getBoundingClientRect(),pane=scroll.getBoundingClientRect();
   const numeric=td.querySelector('strong')??td;
   const range=document.createRange();range.selectNodeContents(numeric);
   const glyphs=range.getBoundingClientRect();
   // Font fallback can split one line into fragments with different ascenders.
   const fragments=[...range.getClientRects()].filter(r=>r.width>0);
   const sameLine=fragments.length>0&&Math.max(...fragments.map(r=>r.top))<Math.min(...fragments.map(r=>r.bottom))
    &&fragments.every((r,i)=>i===0||r.left>=fragments[i-1].left);
   return { viewport:innerWidth, overflow:document.documentElement.scrollWidth-innerWidth,
     visible:glyphs.left>=Math.max(cell.left,pane.left)-2&&glyphs.right<=Math.min(cell.right,pane.right)+2,
     sameLine };
  });
  expect(layout.viewport).toBe(expectedViewport);
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.visible).toBe(true);
  expect(layout.sameLine).toBe(true);
 }
 expect(unexpected).toEqual([]);
});

for(const {theme,mode} of [{theme:'emerald',mode:'light'},{theme:'ocean',mode:'dark'}])test('control sections table format and shared actions '+theme+' '+mode,async({page},info)=>{
 const desktop=info.project.name==='desktop-reference';
 await page.addInitScript(({theme,mode})=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme,mode})),{theme,mode});
 await page.setViewportSize({width:desktop?1440:390,height:1080});
 const unexpected=await openSections(page);
 const kpi=page.locator('.hw-kpi-grid article').filter({has:page.getByText('ระยะทางต่อ 2 ช่องจราจร (กม.)',{exact:true})});
 await expect(page.locator('html')).toHaveAttribute('data-ui-theme',theme);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await expect(kpi.locator('.v')).toHaveText('40.480');
 const summary=page.locator('[data-hw-section-summary]');
 await expect(summary.locator('article')).toHaveCount(4);
 const readSummary=()=>summary.evaluate(el=>{
  const group=el.getBoundingClientRect(),parent=el.parentElement!.getBoundingClientRect();
  const cards=Array.from(el.querySelectorAll('article'),card=>{
   const style=getComputedStyle(card);
   const text=Array.from(card.querySelectorAll('.kpi-label,.v,.s'),node=>{
    const s=getComputedStyle(node),ink=getComputedStyle(node.querySelector('b,strong')??node),range=document.createRange();range.selectNodeContents(node);
    const boxes=[...range.getClientRects()].filter(r=>r.width>2&&r.height>2).map(r=>({x:r.left-group.left,y:r.top-group.top,w:r.width,h:r.height}));
    return {align:s.textAlign,direction:s.direction,color:ink.color,large:parseFloat(ink.fontSize)>=24||(parseFloat(ink.fontSize)>=18.67&&Number(ink.fontWeight)>=700),boxes};
   });
   return {width:card.getBoundingClientRect().width,gradient:style.backgroundImage,text};
  });
  return {width:group.width,left:group.left-parent.left,right:parent.right-group.right,columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,gap:parseFloat(getComputedStyle(el).columnGap),cards,
   documentOverflow:document.documentElement.scrollWidth-innerWidth};
 });
 const assertWide=(g:Awaited<ReturnType<typeof readSummary>>)=>{
  expect(g.columns).toBe(Math.min(4,Math.max(1,Math.floor((g.width+g.gap)/(270+g.gap)))));expect(g.left).toBeLessThan(30);expect(g.right).toBeLessThan(30);
  expect(Math.abs(g.left-g.right)).toBeLessThanOrEqual(2);
  expect(Math.max(...g.cards.map(c=>c.width))-Math.min(...g.cards.map(c=>c.width))).toBeLessThan(1);
  expect(g.documentOverflow).toBeLessThanOrEqual(1);
 };
 const wide=await readSummary();assertWide(wide);
 await expect(summary.locator('.v282-top-accent')).toHaveCount(0);
 expect(new Set(wide.cards.map(c=>c.gradient)).size).toBe(4);
 expect(wide.cards.every(c=>c.gradient.includes('linear-gradient'))).toBe(true);
 // Measure the rendered gradient behind the actual glyph boxes, not the transparent CSS backgroundColor.
 await summary.scrollIntoViewIfNeeded();const sampled=await readSummary();
 await summary.evaluate(el=>el.querySelectorAll<HTMLElement>('.kpi-label,.v,.s').forEach(n=>n.style.visibility='hidden'));
 let shot:Buffer;try{shot=await summary.screenshot();}finally{await summary.evaluate(el=>el.querySelectorAll<HTMLElement>('.kpi-label,.v,.s').forEach(n=>n.style.removeProperty('visibility')));}
 const contrast=await page.evaluate(async({base,cards})=>{const image=new Image();image.src='data:image/png;base64,'+base;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d')!;ctx.drawImage(image,0,0);
  const lum=(c:number[])=>c.reduce((a,x,i)=>{const s=x/255;return a+[.2126,.7152,.0722][i]*(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)},0);
  return cards.flatMap(c=>c.text.map(m=>{const fg=m.color.match(/\d+/g)!.slice(0,3).map(Number),vals=m.boxes.flatMap(b=>[.15,.5,.85].flatMap(x=>[.15,.5,.85].map(y=>{const bg=[...ctx.getImageData(Math.floor(b.x+b.w*x),Math.floor(b.y+b.h*y),1,1).data].slice(0,3);const a=lum(fg),z=lum(bg);return (Math.max(a,z)+.05)/(Math.min(a,z)+.05);})));return {align:m.align,direction:m.direction,color:fg,min:Math.min(...vals),large:m.large,samples:vals.length};}));
 },{base:shot!.toString('base64'),cards:sampled.cards});
 for(const text of contrast){expect(text.align).toBe('right');expect(text.direction).toBe('ltr');expect(text.samples).toBeGreaterThan(0);expect(text.color.every(v=>v>=220)).toBe(true);expect(text.min).toBeGreaterThanOrEqual(text.large?3:4.5);}
 console.log('summary gradients and actual glyph contrast:',JSON.stringify(contrast));
 await expect(kpi.locator('.s')).toHaveText('ข้อมูลไม่ครบ 1 ตอน');
 await expect(page.locator('.hw-kpi-grid').getByText('แนวเส้นแผนที่ (GeoJSON)',{exact:true})).toHaveCount(0);
 const table=page.locator('[data-table-owner=highways-sections]');
 const row=table.locator('tr').filter({has:page.locator('[data-hw-section-view=qa-section]')});
 const second=table.locator('tr').filter({has:page.locator('[data-hw-section-view=qa-section-missing]')});
 await expect(table.locator('thead th:has(input[type=checkbox])')).toHaveCount(1);
 await expect(table.locator('thead th:not(:has(input))')).toHaveText(['ทางหลวงหมายเลข','ตอนควบคุม','ชื่อตอน','ช่วง กม.','ระยะทางรวม (กม.)','ระยะทางต่อ 2 ช่องจราจร (กม.)','หมวดทางหลวงที่รับผิดชอบ','จัดการ']);
 const cells=row.locator(':scope > td:not(:has(input[data-row-selector]))');
 await expect(cells).toHaveCount(8);
 await expect(cells.nth(0)).toHaveText('0042');
 await expect(cells.nth(0).locator('.hw-route-swatch + strong')).toHaveText('0042');
 await expect(cells.nth(0).locator('.hw-route-swatch')).toHaveAttribute('style',/--hw-route-color:./);
 await expect(cells.nth(1)).toHaveText('0201');
 await expect(cells.nth(2)).toHaveText(section.section_name);
 await expect(cells.nth(3)).toHaveText('กม. 69+760 - กม. 90+000');
 await expect(cells.nth(4)).toHaveText('20.240');
 await expect(cells.nth(5).locator('strong')).toHaveText('40.480');
 await expect(cells.nth(5)).toHaveText('40.480');
 await expectDistanceLayout(cells.nth(4));
 await expectDistanceLayout(cells.nth(5));
 await expect(cells.nth(6)).toHaveText(depot.name);
 await expect(second.locator('td:not(:has(input[data-row-selector]))').nth(4)).toHaveText('2.000');
 await expect(second.locator('td:not(:has(input[data-row-selector]))').nth(6)).toHaveText('ยังไม่ระบุ');
 await expect(second.locator('.hw-route-swatch')).toHaveCount(0);
 await expect(second.locator('[data-section-two-lane-distance]')).toHaveText('ไม่ระบุ');
 await expect(table.locator('[data-row-details]')).toHaveCount(0);
 await page.locator('#app [data-highway-table-manage]').filter({visible:true}).first().click();
 const actions=cells.nth(7);
 const buttons=cells.nth(7).locator('button');
 await expect(buttons).toHaveCount(desktop?6:5);
 await expect(cells.nth(7).locator('[data-hw-toggle-active]')).toHaveCount(0);
 await expect(cells.nth(7).locator('button[data-pn-icon-action] svg.pn-action-glyph')).toHaveCount(5);
 await expect(cells.nth(7).locator('button[data-pn-icon-action]')).toHaveCount(5);
 expect(await buttons.evaluateAll(els=>els.map(x=>x.getAttribute('aria-label')||x.textContent))).toEqual([...(desktop?['แนวเส้น']:[]),'ดูแผนที่','ดูประวัติ','ดู','แก้ไข','ลบ']);
 const geometry=await row.evaluate(tr=>{
  const cells=[...tr.querySelectorAll(':scope > td:not(:has(input[data-row-selector]))')].map(cell=>cell.getBoundingClientRect().width);
  const buttons=[...tr.querySelectorAll('td:last-child button')].map(button=>button.getBoundingClientRect());
  const scroll=tr.closest('.table-scroll')!;
  return {cells,buttons:buttons.map(rect=>({top:rect.top,left:rect.left,right:rect.right})), overflow:scroll.scrollWidth-scroll.clientWidth};
 });
 console.log('section table desktop layout:',JSON.stringify(geometry));
 if(desktop){
  expect(geometry.cells[0]).toBeLessThan(120);
  expect(geometry.cells[1]).toBeLessThan(115);
  expect(geometry.cells[4]).toBeLessThan(150);
  expect(geometry.cells[5]).toBeLessThan(170);
  expect(Math.max(...geometry.buttons.map(b=>b.top))-Math.min(...geometry.buttons.map(b=>b.top))).toBeLessThan(8);
  const toggleMap=page.locator('[data-hw-map-collapse]');
  await toggleMap.click();
  await expect(toggleMap).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('#hw-browse-map-pane')).toBeHidden();
  expect(await table.evaluate(el=>{const scroller=el.closest('.table-scroll')!;return scroller.scrollWidth-scroller.clientWidth;})).toBeLessThanOrEqual(2);
 }else{
  for(const command of await buttons.all()){const hit=await command.boundingBox();expect(hit!.width).toBeGreaterThanOrEqual(44);expect(hit!.height).toBeGreaterThanOrEqual(44);}
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 }
 if(process.env.PN_SECTION_UI_PROOF)await page.screenshot({path:process.env.PN_SECTION_UI_PROOF+'-'+theme+'-'+mode+'.png',fullPage:true,animations:'disabled'});
 await actions.locator('[data-hw-section-view]').click();
 const modal=page.locator('#modal');
 await expect(modal).toBeVisible();
 await modal.getByRole('button',{name:'ดูประวัติ'}).click();
 await expect(page.locator('#hw-audit-drawer-title')).toContainText('0201');
 await page.getByRole('button',{name:'ปิดประวัติ'}).click();
 const remove=actions.locator('[data-hw-section-delete-preview]');
 if(!await remove.isVisible())await page.locator('#app [data-highway-table-manage]').filter({visible:true}).first().click();
 await remove.click();
 await expect(modal.getByRole('heading',{name:'ลบตอนควบคุม'})).toBeVisible();
 await expect(modal).toContainText('ทางหลวงหมายเลข 0042 ตอนควบคุม 0201');
 await expect(modal).toContainText('ยังตรวจข้อมูลที่เชื่อมอยู่ไม่ได้ จึงยังไม่สามารถลบได้');
 await expect(modal.locator('button[type=submit]')).toHaveCount(0);
 await modal.locator('[data-modal-cancel]').click();
 await expect(modal).toBeHidden();
 await expect(row).toBeVisible();
 const search=page.locator('#hw-sections-search');
 await search.fill('0202');await search.press('Enter');
 await expect(second).toBeVisible();
 await expect(kpi.locator('.v')).toHaveText('ไม่ระบุ');
 await expect(kpi.locator('.s')).toHaveCount(0);
 await search.fill('NO-ROW-TEST-89');await search.press('Enter');
 await expect(table.locator('td.empty')).toHaveAttribute('colspan','8');
 await expect(kpi.locator('.v')).toHaveText('ไม่ระบุ');
 if(desktop){await page.setViewportSize({width:1280,height:1080});assertWide(await readSummary());await page.setViewportSize({width:1040,height:1080});assertWide(await readSummary());}
 else{const narrow=await readSummary();expect(narrow.columns).toBe(1);expect(narrow.documentOverflow).toBeLessThanOrEqual(1);}
 expect(unexpected).toEqual([]);
});
