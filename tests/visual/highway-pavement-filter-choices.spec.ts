import {readFile} from 'node:fs/promises';
import {expect,test,type Locator,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'qa-road',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-sec-1',route_id:route.id,section_code:'0201',section_name:'ตอนทดสอบหนึ่ง',km_start_m:10000,km_end_m:13000,is_active:true};
const second={...section,id:'qa-sec-2',section_code:'0202',section_name:'ตอนทดสอบสอง'};
const row={section_id:section.id,km_start_m:10000,km_end_m:11000,is_active:true,road_type:'ทางหลัก',geometry:{type:'LineString',coordinates:[[101.25,6.8691],[101.251,6.8691]]}};
const data=[
 {...row,id:'qa-main',survey_year:2569,surface_type:'AC.'},
 {...row,id:'qa-parallel',survey_year:2568,surface_type:'Conc.',road_type:'ทางขนาน',side:'right'},
 {...row,id:'qa-missing',section_id:second.id,survey_year:2568,surface_type:null,side:'left'},
];
const keys=['section','surface'] as const;
type Key=typeof keys[number];
test.use({serviceWorkers:'block'});

async function paved(page:Page,rows:typeof data,mode:'light'|'dark'){
 const unexpected:string[]=[];
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode})),mode);
 await page.route('**/*',rq=>{
  const req=rq.request(),url=new URL(req.url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return rq.continue();
  if(!url.hostname.endsWith('.supabase.co'))return rq.abort();
  const rpc=url.pathname.split('/').at(-1)!;
  if(/^pn2_load_(screen|scope)$/.test(rpc))return rq.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return rq.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return rq.fulfill({json:{routes:[route],sections:[section,second],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return rq.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return rq.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:id}=req.postDataJSON();
   return rq.fulfill({json:{kind,section_id:id??null,segments:kind==='pavement'?rows.filter(r=>!id||r.section_id===id):[]}});
  }
  unexpected.push(rpc);return rq.abort();
 });
 const open=async()=>{
  await page.locator('[data-hw-tab=pavement]').click();
  const table=page.locator('[data-hw-mobile-pane=table]');
  if(await table.isVisible()&&(await table.getAttribute('aria-pressed'))!=='true')await table.click();
 };
 const filter=page.getByRole('region',{name:'ตัวกรองบัญชีผิวทาง'});
 const trigger=(key:Key)=>filter.locator('#hw-pav-'+key+'-choice-trigger');
 const popup=(key:Key)=>filter.locator('#hw-pav-'+key+'-choice-popup');
 const native=(key:Key)=>filter.locator('#hw-pav-'+key);
 const show=async()=>{
  const button=filter.getByRole('button',{name:'ตัวกรอง',exact:true});
  await expect(button).toBeVisible();
  if((await button.getAttribute('aria-expanded'))!=='true')await button.click();
  await expect(button).toHaveAttribute('aria-expanded','true');
  await expect(trigger('section')).toBeVisible();
 };
 const visibleRows=()=>page.locator('[data-pavement-table] [data-hw-select-pavement]');
 await page.goto('/highways');await open();await show();
 return {unexpected,open,show,trigger,popup,native,visibleRows,filter};
}

test('pavement Browse choices retain independent filters, current native values and focus',async({page,hasTouch})=>{
 const {unexpected,open,show,trigger,popup,native,visibleRows,filter}=await paved(page,data,'light');
 const press=(e:Locator)=>hasTouch?e.tap():e.click();
 const expectRows=async(...ids:string[])=>{
  await expect(visibleRows()).toHaveCount(ids.length);
  for(const id of ids)await expect(page.locator('[data-hw-select-pavement="'+id+'"]')).toBeVisible();
 };
 await expectRows('qa-main','qa-parallel','qa-missing');
 for(const key of keys){await expect(native(key)).toBeHidden();await expect(native(key)).toHaveValue('');}
 await page.evaluate(()=>document.addEventListener('change',e=>{
  if((e.target as Element).matches('#hw-pav-section,#hw-pav-surface')){
   const html=document.documentElement;html.dataset.pavChanges=String(Number(html.dataset.pavChanges||0)+1);
  }
 },true));
 await press(trigger('section'));
 const search=popup('section').getByRole('combobox');
 await expect.poll(()=>search.evaluate(el=>{
 const input=el.getBoundingClientRect(),icon=el.parentElement!.querySelector('.pn-smart-choice-search-icon')!.getBoundingClientRect(),clear=el.parentElement!.querySelector('button')!.getBoundingClientRect(),style=getComputedStyle(el);
 return input.left+parseFloat(style.paddingLeft)-icon.right>=5&&clear.left-(input.right-parseFloat(style.paddingRight))>=-1&&icon.left>=input.left&&icon.right<input.right&&clear.left>icon.right&&clear.right<=input.right+1;
 })).toBeTruthy();
 if(page.viewportSize()!.width<=600){await expect(popup('section')).toBeFocused();await expect(search).not.toBeFocused();await press(search);}
 await search.fill('0202');
 await expect(popup('section').getByRole('option')).toHaveCount(1);
 await expect(native('section')).toHaveValue('');
 await expectRows('qa-main','qa-parallel','qa-missing');
 await press(popup('section').getByRole('button',{name:'ล้างคำค้น'}));
 await expect(search).toHaveValue('');
 await search.press('Escape');
 await expect(trigger('section')).toBeFocused();
 await expect(page.locator('html')).not.toHaveAttribute('data-pav-changes');

 const pick=async(key:Key,option:RegExp,value:string)=>{
  await press(trigger(key));await press(popup(key).getByRole('option',{name:option}));
  await expect(native(key)).toHaveValue(value);
  await expect(trigger(key)).toBeFocused();
  await expect(filter.locator('#hw-pav-query')).not.toBeFocused();
 };
 await pick('section',/0042.*0202/,second.id);await expectRows('qa-missing');
 await pick('section',/ทั้งหมด|ทุกตอน/,'');await expectRows('qa-main','qa-parallel','qa-missing');
 await pick('surface',/^ไม่ระบุ$/,'ไม่ระบุ');await expectRows('qa-missing');
 await expect(filter.locator('#hw-pav-side,#hw-pav-side-choice-trigger,#hw-pav-year,#hw-pav-year-choice-trigger')).toHaveCount(0);
 await expect(page.locator('html')).toHaveAttribute('data-pav-changes','3');

 await page.locator('[data-hw-tab=row]').click();
 await expect(trigger('section')).toHaveCount(0);
 await expect(page.locator('#hw-row-section-choice-trigger')).toHaveCount(1);
 await expect(page.locator('#hw-row-side')).toHaveCount(0);
 await open();await show();
 await expect(native('section')).toHaveValue('');await expect(native('surface')).toHaveValue('ไม่ระบุ');
 await expectRows('qa-missing');

 await press(filter.locator('[data-hw-action=reset-pavement]'));
 for(const key of keys)await expect(native(key)).toHaveValue('');
 await expectRows('qa-main','qa-parallel','qa-missing');
 await page.reload();await open();await show();
 for(const key of keys)await expect(native(key)).toHaveValue('');
 await expectRows('qa-main','qa-parallel','qa-missing');
 expect(unexpected).toEqual([]);
});

test('pavement Browse empty catalog shows meaningful unfiltered choices in dark mode',async({page,hasTouch})=>{
 const {unexpected,trigger,popup,native,visibleRows}=await paved(page,[],'dark');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode','dark');
 await expect(visibleRows()).toHaveCount(0);
 for(const key of ['surface'] as const){
  const button=trigger(key);
  if(hasTouch)await button.tap();else await button.click();
  await expect(popup(key).getByRole('option')).toHaveCount(1);
  await expect(popup(key).getByRole('option')).toHaveText(/ทั้งหมด|ทุก/);
  await popup(key).press('Escape');
  await expect(native(key)).toHaveValue('');
  await expect(button).toBeFocused();
 }
 expect(unexpected).toEqual([]);
});

test('pavement shared total preserves true zero and unknown; geography displays subdistrict first on desktop and preserves mobile area',async({page},info)=>{
 const scope={...row,id:'qa-one-source',survey_year:2569,surface_type:'AC.',side:'both',lanes_left:1};
 const geography={province_name:'ปัตตานี',amphoe_name:'หนองจิก',tambon_name:'ตุยง'};
 const {unexpected}=await paved(page,[{...scope,...geography,lanes_left:0,lanes_right:0},{...scope,id:'qa-unknown',lanes_right:null,lanes_total:8}] as typeof data,'light');
 const table=page.locator('[data-pavement-table]');
 if(info.project.name==='mobile-390'){
  await expect(table.locator('[data-hw-select-pavement=qa-one-source] .hw-pav-total')).toHaveAttribute('data-label','ช่องจราจร');
 }else{
  await expect(table.getByRole('columnheader',{name:'ช่องจราจร',exact:true})).toHaveCount(1);
 }
 await expect(table.locator('[data-hw-select-pavement=qa-one-source] .hw-pav-total .hw-pav-lane-count')).toHaveText('0 ช่องจราจร');
 await expect(table.locator('[data-hw-select-pavement=qa-unknown] .hw-pav-total .hw-pav-lane-count')).toHaveText('ไม่ระบุจำนวนช่องจราจร');
 await expect(table.locator('[data-hw-select-pavement=qa-one-source] .hw-pav-location '+(info.project.name==='mobile-390'?'.hw-pav-area-mobile':'.hw-pav-area-desktop'))).toHaveText(info.project.name==='mobile-390'?'จ.ปัตตานี · อ.หนองจิก · ต.ตุยง':'ต.ตุยง · อ.หนองจิก · จ.ปัตตานี');
 await page.getByText('นำเข้า/ส่งออก',{exact:true}).click();
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-hw-export=pavement-csv]').click()]);
 const [header,...lines]=(await readFile(await download.path(),'utf8')).trim().split(/\r?\n/);
 const names=header.split(',');
 expect(names.slice(6,9)).toEqual(['lanes_total','lanes_left','lanes_right']);
 expect(names.slice(15,19)).toEqual(['tambon_name','amphoe_name','province_name','note']);
 const rows=lines.map(line=>line.split(','));
 expect(rows.some(cols=>cols[6]==='0'&&cols.slice(15,18).join('/')==='ตุยง/หนองจิก/ปัตตานี')).toBe(true);
 expect(rows.some(cols=>cols[6]===''&&cols[7]==='1'&&cols[8]==='')).toBe(true);
 await page.locator('[data-highway-table-manage]').click();
 await table.locator('[data-hw-select-pavement=qa-one-source] [data-hw-detail-pavement]').click();
 const detail=page.locator('#pn-pavement-detail');
 await detail.locator('[data-pav-detail-edit]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 const nav=form.getByRole('navigation',{name:'ไปยังหัวข้อบัญชีผิวทาง'});
 await expect(nav.getByRole('button')).toHaveCount(6);
 await nav.getByRole('button',{name:'ตำแหน่ง',exact:true}).click();
 const area=form.locator('#pn-pav-step-3');
 await expect(area).toBeFocused();
 expect(await area.locator('input[name]').evaluateAll(elements=>elements.map(el=>el.getAttribute('name')))).toEqual(['province_name','amphoe_name','tambon_name']);
 await form.locator('[data-pav-close]').click();
 expect(unexpected).toEqual([]);
});
