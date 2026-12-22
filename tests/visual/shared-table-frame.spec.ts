import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const route={id:'test-route',route_code:'0042',official_name:'สายทดสอบ',province_name:'ปัตตานี',is_active:true};
const section={id:'test-section',route_id:route.id,section_code:'0201',section_name:'ตอนทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};
const row={id:'test-segment',section_id:section.id,km_start_m:10000,km_end_m:12000,side:'both',is_active:true};
const archived={id:'table-frame-archive-qa',title:'สัปดาห์ทดสอบ',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',year:2569,funding:'DOH',locked:true,entries:{},snapshots:{}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],reports:[archived],years:[2569],contractors:[{id:'fixture-contractor',name:'Synthetic surface',code:'X1'}],
 settings:{highwayConfig:{features:{longdoMap:false}}}}));
test.use({serviceWorkers:'block'});

test('Roadnet shared table frame aligns at both edges and retains usable horizontal scroll',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference','Use one Chromium desktop process for the four explicit viewport sizes');
 test.setTimeout(120000);
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));

 await page.addInitScript(({workspace,route,section,row})=>{
  const saved=window.fetch.bind(window);
  (window as Window & {frameDenied?:string[]}).frameDenied=[];
  window.fetch=(input,init)=>{
   const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
   if(!url.hostname.endsWith('.supabase.co'))return saved(input,init);
   const rpc=url.pathname.split('/').at(-1);
   const reply=(data:unknown)=>Promise.resolve(new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}));
   if(['pn2_load_screen','pn2_load_scope','pn2_load_workspace','pn2_load_active_workspace'].includes(rpc??''))return reply(workspace);
   if(rpc==='pn2_load_branding')return reply({});
   if(rpc==='pn2_highway_list_registry')return reply({routes:[route],sections:[section],audit:[]});
   if(rpc==='pn2_highway_pavement_distance_v1')return reply({kind:'pavement-distance-v1',segments:[]});
   if(rpc==='pn2_highway_list_segments'){
    const kind=JSON.parse(String(init?.body??'{}')).requested_kind;
    return reply({kind,section_id:null,segments:[kind==='pavement'
     ?{...row,survey_year:2569,surface_type:'AC',width_m:7,lanes_left:1,lanes_right:1}
     :{...row,row_width_left_m:17.5,row_width_right_m:22.5}]});
   }
   if(rpc==='pn2_highway_list_import_batch')return reply({batches:[]});
   (window as Window & {frameDenied?:string[]}).frameDenied?.push(rpc??'unknown');
   return Promise.reject(Error('Only read fixtures are available'));
  };
 },{workspace,route,section,row});
 await page.route(/^https?:\/\/(?!127\.0\.0\.1[:/]|localhost[:/])/,request=>request.abort());
 await page.setViewportSize({width:1659,height:900});
 await page.goto('/highways',{waitUntil:'domcontentloaded'});
 await expect(page.locator('[data-hw-tab="pavement"]')).toBeVisible({timeout:35000});
 // Reproduce a Windows classic scrollbar rather than depending on overlay mode.
 await page.addStyleTag({content:'#app .table-scroll::-webkit-scrollbar{width:10px;height:10px}'});
 for(const width of [1659,819,390,320]){
  await page.setViewportSize({width,height:900});
  for(const kind of ['pavement','row','sections']){
   await page.locator('[data-hw-tab="'+kind+'"]').click();
   const table=page.locator('table[data-table-owner="highways-'+kind+'"]');
   await expect(table).toBeVisible();
   const toolbar=page.locator('.table-density').filter({has:page.locator('[data-table-size="highways-'+kind+'"]')});
   const manage=toolbar.locator('[data-highway-table-manage]');
   await expect(manage).toBeVisible();
   const metrics=await toolbar.evaluate(bar=>{
    const box=(node:Element)=>node.getBoundingClientRect();
    const scroll=bar.nextElementSibling as HTMLElement;
    const table=scroll.querySelector('table')!;
    const frame=box(bar),sc=box(scroll),tb=box(table),label=box(bar.querySelector('label')!);
    const button=box(bar.querySelector('[data-highway-table-manage]')!);
    const css=getComputedStyle(bar);
    return {left:Number((sc.left-frame.left).toFixed(2)),gap:Number((frame.right-Math.min(tb.right,sc.left+scroll.clientLeft+scroll.clientWidth)).toFixed(2)),
     right:Number((frame.right-sc.right).toFixed(2)),gutter:getComputedStyle(scroll).scrollbarGutter,
     reserved:scroll.offsetWidth-scroll.clientWidth-parseFloat(getComputedStyle(scroll).borderLeftWidth)-parseFloat(getComputedStyle(scroll).borderRightWidth),
     label:Math.abs(label.left-frame.left-parseFloat(css.paddingLeft)-parseFloat(css.borderLeftWidth)),
     button:Math.abs(frame.right-button.right-parseFloat(css.paddingRight)-parseFloat(css.borderRightWidth)),
     labelInset:label.left-frame.left,manageInset:frame.right-button.right,
     contentGap:button.left-label.right,
     sameLine:Math.abs((label.top+label.bottom-button.top-button.bottom)/2)<=2,
     page:document.documentElement.scrollWidth};
   });
   const context=JSON.stringify({kind,width,...metrics});
   console.log(context);
   expect(Math.abs(metrics.left),context).toBeLessThanOrEqual(2);
   expect(Math.abs(metrics.right),context).toBeLessThanOrEqual(2);
   if(width>850)expect(Math.abs(metrics.gap),context).toBeLessThanOrEqual(2);
   expect(metrics.reserved,context).toBeLessThanOrEqual(2);
   expect(metrics.label,context).toBeLessThanOrEqual(2);
   expect(metrics.button,context).toBeLessThanOrEqual(2);
   expect(metrics.labelInset,context).toBeGreaterThanOrEqual(8);
   expect(metrics.manageInset,context).toBeGreaterThanOrEqual(8);
   expect(metrics.contentGap,context).toBeGreaterThanOrEqual(8);
   expect(metrics.sameLine,context).toBe(true);
   expect(metrics.page,context).toBeLessThanOrEqual(width+1);
   await manage.click();
   await expect(table).toHaveClass(/is-highway-managing/);
   await manage.click();
   await expect(table).not.toHaveClass(/is-highway-managing/);
  }
 }
 await page.setViewportSize({width:1659,height:900});
 await page.locator('[data-hw-tab="row"]').click();
 const wide=await page.locator('table[data-table-owner="highways-row"]').evaluate(table=>{
  const scroll=table.parentElement!;
  (table as HTMLElement).style.setProperty('min-inline-size','1900px','important');
  scroll.scrollLeft=100;
  return {left:scroll.scrollLeft,range:scroll.scrollWidth-scroll.clientWidth,root:document.documentElement.scrollWidth};
 });
 expect(wide.left).toBeGreaterThan(0);
 expect(wide.range).toBeGreaterThan(100);
 expect(wide.root).toBeLessThanOrEqual(1660);
 // Common search toolbar and read-only dialog, using the actual catalog markup.
 await page.locator('.sidebar [data-view="catalog"]').click();
 await page.locator('[data-catalog-tab="contractors"]').click();
 const catalog=page.locator('.table-density').filter({has:page.locator('[data-table-size="catalog"]')});
 for(const viewport of [1659,390]){
 await page.setViewportSize({width:viewport,height:900});
 const sharedSearch=page.locator('.pn-filter-host .pn-filter-search #catalog-search');
 await expect(sharedSearch).toBeVisible();
 const catalogue=await catalog.evaluate(bar=>{
  const rect=bar.getBoundingClientRect();
  const count=bar.querySelector('label:has(select[data-table-size])')!.getBoundingClientRect();
  const manage=bar.querySelector('[data-selection-mode]')!.getBoundingClientRect();
  const scroll=bar.nextElementSibling as HTMLElement;
  const css=getComputedStyle(bar);
  return {count:count.left-rect.left-parseFloat(css.paddingLeft),manage:rect.right-manage.right-parseFloat(css.paddingRight),
   countInset:count.left-rect.left, manageInset:rect.right-manage.right,
   overlap:Math.min(count.bottom,manage.bottom)-Math.max(count.top,manage.top),
   gutter:getComputedStyle(scroll).scrollbarGutter,toolbarTop:rect.top};
 });
 console.log(JSON.stringify({kind:'contractors',...catalogue}));
 const searchRect=await sharedSearch.boundingBox();
 expect(searchRect).not.toBeNull();
 expect(searchRect!.y+searchRect!.height).toBeLessThanOrEqual(catalogue.toolbarTop+1);
 expect(Math.abs(catalogue.count)).toBeLessThanOrEqual(2);
 expect(Math.abs(catalogue.manage)).toBeLessThanOrEqual(2);
 expect(catalogue.countInset).toBeGreaterThanOrEqual(8);
 expect(catalogue.manageInset).toBeGreaterThanOrEqual(8);
 if(viewport===390)expect(catalogue.overlap).toBeGreaterThan(0);
 expect(catalogue.gutter).toBe('auto');
 }
 await page.setViewportSize({width:1659,height:900});
 await page.locator('#depreciation-reference').click();
 const modal=page.locator('#modal[open]');
 await expect(modal).toBeVisible();
 const modalFrame=modal.locator('.tw-table-toolbar + .table-scroll').first();
 await expect(modalFrame).toBeVisible();
 await expect(modalFrame).toHaveCSS('scrollbar-gutter','auto');
 await page.keyboard.press('Escape');
 await expect(modal).toHaveCount(0);
 // Compact filtering may move search above the toolbar; count and Manage still share a row.
 for(const [view,searchId] of [['reports','archive-search'],['p301','p301-search']]){
  await page.setViewportSize({width:1659,height:900});
  await page.locator('.sidebar [data-view="'+view+'"]').click();
  await expect(page.locator('#app')).toHaveAttribute('data-screen',view);
  await page.setViewportSize({width:390,height:844});
  const search=page.locator('#'+searchId);
  await expect(search).toBeVisible();
  const bar=page.locator('.table-density').filter({has:page.locator('.selection-toolbar[data-selection-for^="'+view+':"]')});
  await expect(bar).toHaveCount(1);
  const actual=await bar.evaluate(el=>{
   const count=el.querySelector('label:has(>select[data-table-size])')!.getBoundingClientRect();
   const manage=el.querySelector('.selection-toolbar [data-selection-mode]')!.getBoundingClientRect();
   return {countTop:count.top,manageTop:manage.top,overlap:Math.min(count.bottom,manage.bottom)-Math.max(count.top,manage.top)};
  });
  const searchBox=await search.boundingBox();
  expect(searchBox).not.toBeNull();
  expect(searchBox!.y+searchBox!.height,JSON.stringify({view,...actual,searchBox})).toBeLessThanOrEqual(Math.min(actual.countTop,actual.manageTop)+1);
  expect(actual.overlap,JSON.stringify({view,...actual})).toBeGreaterThan(0);
 }


 expect(errors).toEqual([]);

 expect(await page.evaluate(()=>(window as Window & {frameDenied?:string[]}).frameDenied)).toEqual([]);
});
