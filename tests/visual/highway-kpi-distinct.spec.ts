import {expect,test,type Locator,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const geometry={type:'LineString',coordinates:[[101,6.7],[101.001,6.7]]};
const routes=[{id:'qa-route-42',route_code:'0042',official_name:'สายทางทดสอบ 42',is_active:true},{id:'qa-route-43',route_code:'0043',official_name:'สายทางทดสอบ 43',is_active:true}];
const sections=[{id:'qa-sec-1',route_id:'qa-route-42',section_code:'0201',section_name:'ตอนทดสอบ 1',km_start_m:0,km_end_m:1000,is_active:true},{id:'qa-sec-2',route_id:'qa-route-42',section_code:'0202',section_name:'ตอนทดสอบ 2',km_start_m:1000,km_end_m:2000,is_active:true},{id:'qa-sec-3',route_id:'qa-route-43',section_code:'0301',section_name:'ตอนทดสอบ 3',km_start_m:0,km_end_m:1000,is_active:true}];
const pavement=sections.map((s,i)=>({id:'qa-pav-'+i,section_id:s.id,km_start_m:s.km_start_m,km_end_m:s.km_end_m,side:'both',survey_year:2569,lane:'all',surface_type:'AC',lanes_left:1,lanes_right:1,is_active:true,geometry}));
const row=[{id:'qa-row-1',section_id:sections[0].id,km_start_m:0,km_end_m:500,row_width_left_m:12,row_width_right_m:18,side:'both',geometry,is_active:true},{id:'qa-row-2',section_id:sections[0].id,km_start_m:500,km_end_m:1000,row_width_left_m:14,row_width_right_m:16,side:'both',geometry,is_active:true}];
test.use({serviceWorkers:'block'});
async function fixture(page:Page){
 const unexpected:string[]=[];
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()),rpc=u.pathname.split('/').at(-1)||'';
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.continue();
  if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  if(/^pn2_load_(screen|scope)$/.test(rpc))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes,sections,audit:[]}});
  if(rpc==='pn2_highway_list_segments'){const kind=r.request().postDataJSON().requested_kind;return r.fulfill({json:{kind,section_id:null,segments:kind==='pavement'?pavement:row,row_decimal_station_v1:true,row_ledger_columns_v2:true}});}
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:pavement}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  unexpected.push(rpc);return r.abort();
 });
 return unexpected;
}
function luminance(rgb:number[]){return rgb.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);}
async function contrast(card:Locator,page:Page){
 const details=await card.evaluate(el=>{
  const base=el.getBoundingClientRect();
  return [...el.querySelectorAll<HTMLElement>('.kpi-label,.v b,.s')].filter(e=>e.textContent?.trim()).map(e=>{
   const range=document.createRange();range.selectNodeContents(e);const r=range.getBoundingClientRect(),cs=getComputedStyle(e);
   return {text:e.textContent,color:cs.color,fontSize:parseFloat(cs.fontSize),weight:parseInt(cs.fontWeight),rect:[r.left-base.left,r.top-base.top,r.right-base.left,r.bottom-base.top]};
  });
 });
 await card.evaluate(el=>el.setAttribute('data-qa-contrast',''));
 const style=await page.addStyleTag({content:'[data-qa-contrast] :is(.kpi-label,.v,.v b,.s){color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;}'});
 const png=await card.screenshot({animations:'disabled'});
 await style.evaluate(el=>el.remove());await card.evaluate(el=>el.removeAttribute('data-qa-contrast'));
 const background=await page.evaluate(async({encoded,details})=>{
  const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext('2d')!;ctx.drawImage(img,0,0);
  return details.map(d=>{const [x1,y1,x2,y2]=d.rect;const samples:number[][]=[];for(const fracX of [.05,.25,.5,.75,.95])for(const fracY of [.15,.5,.85]){const x=Math.max(0,Math.min(canvas.width-1,Math.round(x1+(x2-x1)*fracX))),y=Math.max(0,Math.min(canvas.height-1,Math.round(y1+(y2-y1)*fracY)));samples.push([...ctx.getImageData(x,y,1,1).data]);}return samples;});
 },{encoded:png.toString('base64'),details});
 return details.map((d,i)=>{const fg=d.color.match(/[\d.]+/g)!.map(Number);const lf=luminance(fg);const ratios=background[i].map(bg=>{const lb=luminance(bg);return (Math.max(lf,lb)+.05)/(Math.min(lf,lb)+.05);});return {text:d.text,minimum:Math.min(...ratios),required:d.fontSize>=24||(d.fontSize>=18.66&&d.weight>=700)?3:4.5};});
}
for(const mode of ['light','dark'])test('highway summaries use distinct existing semantics and readable right-aligned KPI '+mode,async({page})=>{
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode,theme:'emerald',motion:false,fontSize:16})),mode);
 const unexpected=await fixture(page);await page.goto('/highways');
 for(const tab of ['search','routes','sections','pavement','row']){
  await page.locator('[data-hw-tab='+tab+']').click();
  const cards=page.locator('.hw-kpi-grid > .card');await expect(cards).toHaveCount(tab==='pavement'?2:4);
  const actual=await cards.evaluateAll(cs=>cs.map(c=>({label:c.querySelector('.kpi-label')?.textContent,value:c.querySelector('.v')?.textContent,fill:getComputedStyle(c).backgroundImage,align:getComputedStyle(c.querySelector('.v')!).textAlign})));
  expect(new Set(actual.map(x=>x.fill)).size,tab).toBe(actual.length);
  expect(actual.every(x=>['right','end'].includes(x.align)),tab).toBe(true);
  if(['search','routes','sections'].includes(tab)){expect(actual[0].value).toContain('2');expect(actual[1].value).toContain('3');expect(actual[2].value).toContain('3.000');}
  if(tab==='pavement'){expect(actual[0].value).toContain('3.000');expect(actual[1].value).toContain('3.000');}
  if(tab==='row'){expect(actual[0].value).toContain('2');expect(actual[1].value).toContain('1.000');expect(actual[2].value).toBe('12–18 ม.');}
  const measured=[];for(const card of await cards.all())measured.push(...await contrast(card,page));
  console.log('KPI '+JSON.stringify({mode,tab,width:page.viewportSize()!.width,colors:new Set(actual.map(x=>x.fill)).size,measured}));
  for(const m of measured)expect(m.minimum,tab+' '+m.text).toBeGreaterThanOrEqual(m.required);
 }
 expect(unexpected).toEqual([]);
});