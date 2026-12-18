import {expect,test,type Locator,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'qa-road',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-sec-1',route_id:route.id,section_code:'0201',section_name:'ตอนทดสอบหนึ่ง',km_start_m:10000,km_end_m:13000,is_active:true};
const second={...section,id:'qa-sec-2',section_code:'0202',section_name:'ตอนทดสอบสอง'};
const row={section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',is_active:true,road_type:'ทางหลัก',geometry:{type:'LineString',coordinates:[[101.25,6.8691],[101.251,6.8691]]}};
const data=[
 {...row,id:'qa-main',survey_year:2569,surface_type:'AC.'},
 {...row,id:'qa-parallel',survey_year:2568,surface_type:'Conc.',road_type:'ทางขนาน',side:'right'},
 {...row,id:'qa-missing',section_id:second.id,survey_year:2568,surface_type:null,side:'left'},
];
const keys=['section','year','surface','side'] as const;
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
  if(await button.count()&&(await button.getAttribute('aria-expanded'))!=='true')await button.click();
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
  if((e.target as Element).matches('#hw-pav-section,#hw-pav-year,#hw-pav-surface,#hw-pav-side')){
   const html=document.documentElement;html.dataset.pavChanges=String(Number(html.dataset.pavChanges||0)+1);
  }
 },true));
 await press(trigger('section'));
 const search=popup('section').getByRole('combobox');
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
 await pick('year',/2568/,'2568');await expectRows('qa-parallel','qa-missing');
 await pick('surface',/^ไม่ระบุ$/,'ไม่ระบุ');await expectRows('qa-missing');
 await pick('side',/ซ้าย/,'left');await expectRows('qa-missing');
 await pick('side',/ซ้าย/,'left');await expect(page.locator('html')).toHaveAttribute('data-pav-changes','5');

 await page.locator('[data-hw-tab=row]').click();
 await expect(trigger('section')).toHaveCount(0);
 await expect(page.locator('#hw-row-section-choice-trigger')).toHaveCount(1);
 await open();await show();
 await expect(native('year')).toHaveValue('2568');await expect(native('surface')).toHaveValue('ไม่ระบุ');await expect(native('side')).toHaveValue('left');
 await expectRows('qa-missing');

 await press(filter.locator('[data-hw-action=reset-pavement]'));
 for(const key of keys)await expect(native(key)).toHaveValue('');
 await expectRows('qa-main','qa-parallel','qa-missing');
 await pick('side',/ทั้งสองฝั่ง/,'both');await expectRows('qa-main');
 await page.reload();await open();await show();
 for(const key of keys)await expect(native(key)).toHaveValue('');
 await expectRows('qa-main','qa-parallel','qa-missing');
 expect(unexpected).toEqual([]);
});

test('pavement Browse empty catalog shows meaningful unfiltered choices in dark mode',async({page,hasTouch})=>{
 const {unexpected,trigger,popup,native,visibleRows}=await paved(page,[],'dark');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode','dark');
 await expect(visibleRows()).toHaveCount(0);
 for(const key of ['year','surface'] as const){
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
