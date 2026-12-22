import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const asset={id:'QA-ASSET',routeNumber:'42',controlSection:'0201',sectionName:'ช่วงทดสอบ'};
const route={id:'qa-road',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'ช่วงทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};
const state=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{roadSections:[asset]}}));
test.use({serviceWorkers:'block'});
for (const mode of ['light','dark']) for (const width of [320,360,390]) {
 test('top strip uses compact legible faces at '+width+' '+mode,async({page},info)=>{
  test.skip(info.project.name!=='mobile-390','narrow-screen reference measurements');
  const rejected:string[]=[];
  await page.context().route('**/*',routeRequest=>{
   const req=routeRequest.request(),url=new URL(req.url());
   if(['127.0.0.1','localhost'].includes(url.hostname))return routeRequest.continue();
   const rpc=url.pathname.split('/').at(-1);
   if(!url.hostname.endsWith('.supabase.co'))return routeRequest.abort();
   if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope'||rpc==='pn2_load_active_workspace')return routeRequest.fulfill({json:state});
   if(rpc==='pn2_load_branding'||rpc==='pn2_load_report_detail')return routeRequest.fulfill({json:{}});
   if(rpc==='pn2_load_asset_history')return routeRequest.fulfill({json:{assets:[{...asset,contractCount:1}],asset,years:[2569],fundingSources:[{id:'DOH',name:'กรมทางหลวง'}],contractRegistry:[],unlinkedContracts:0}});
   if(rpc==='pn2_highway_list_registry')return routeRequest.fulfill({json:{routes:[route],sections:[section],audit:[]}});
   if(rpc==='pn2_highway_list_segments')return routeRequest.fulfill({json:{segments:[]}});
   if(rpc==='pn2_highway_list_import_batch')return routeRequest.fulfill({json:{batch:null,rows:[],batches:[]}});
   rejected.push(req.method()+':'+rpc);return routeRequest.abort();
  });
  await page.addInitScript(m=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode:m})),mode);
  await page.setViewportSize({width,height:844});
  const dock=page.locator('.operational-dock.ref-top-action-strip');
  const appearance=async (control:any,pseudo:string|null='::before')=>control.evaluate((e:HTMLElement,p:string|null)=>{
   const data=e.getBoundingClientRect(),face=getComputedStyle(e,p??undefined),fg=getComputedStyle(e).color;
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=1;
   const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
   const lightness=(color:string)=>{
    ctx.clearRect(0,0,1,1);ctx.fillStyle='transparent';ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
    const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;
    if(a!==255)throw Error('Expected an opaque computed button color, got '+color+' on '+e.outerHTML.slice(0,250));
    return [r,g,b].map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((val,num,i)=>val+num*[.2126,.7152,.0722][i],0);
   };
   const shades=[lightness(fg),lightness(face.backgroundColor)].sort((a,b)=>b-a);
   return {height:data.height,paint:parseFloat(face.blockSize),background:face.backgroundColor,contrast:(shades[0]+.05)/(shades[1]+.05),top:data.top};
  },pseudo);
  const paired=async(a:any,b:any)=>{
   await expect(a).toBeVisible();await expect(b).toBeVisible();
   const sizes=await Promise.all([appearance(a),appearance(b)]);
   for(const s of sizes){expect(s.height).toBeGreaterThanOrEqual(44);expect(s.paint).toBe(32);expect(s.contrast).toBeGreaterThanOrEqual(4.5);}
   expect(Math.abs(sizes[0].top-sizes[1].top)).toBeLessThanOrEqual(1);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  };
  await page.goto('/projects');
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  const add=dock.locator('[data-action=new-project]'), importExport=dock.locator(':scope>.file-menu>summary');
  await paired(add,importExport);
  const color=await add.evaluate((e:HTMLElement)=>{const swatch=document.createElement('i');swatch.style.color='var(--primary)';e.append(swatch);const expected=getComputedStyle(swatch).color;swatch.remove();return expected;});
  expect((await appearance(add)).background).toBe(color);
  await importExport.click();await expect(dock.locator('.file-menu')).toHaveAttribute('open','');
  await importExport.click();await expect(dock.locator('.file-menu')).not.toHaveAttribute('open','');
  await add.click();await expect(page.locator('#modal[open] #contract-form')).toBeVisible();
  await page.locator('#modal [data-cancel-contract]').click();await expect(page.locator('#modal[open]')).toHaveCount(0);

  await page.goto('/asset-history');
  const print=dock.locator('#history-preview'), more=dock.locator('.operational-more>summary');
  await expect(print).toBeEnabled();
  await paired(print,more);
  await more.click();await expect(dock.locator('.operational-more')).toHaveAttribute('open','');
  await page.keyboard.press('Escape');await expect(dock.locator('.operational-more')).not.toHaveAttribute('open','');
  await page.goto('/highways');
  await expect(page.getByRole('tab',{name:/ทะเบียนสายทาง/})).toContainText('1');
  await page.getByRole('tab',{name:/ทะเบียนสายทาง/}).click();
  const routeButton=page.locator('.hw-ledger-csv-toolbar [data-hw-action=add-route]');
  await expect(routeButton).toBeVisible();
  const routeMetrics=await appearance(routeButton,null);
  expect(routeMetrics.height).toBeGreaterThanOrEqual(44);
  expect(routeMetrics.contrast).toBeGreaterThanOrEqual(4.5);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  await routeButton.click();await expect(page.locator('#modal[open] #hw-route-form')).toBeVisible();
  await page.locator('#modal .dialog-head [data-close]').click();await expect(page.locator('#modal[open]')).toHaveCount(0);
  await page.getByRole('tab',{name:/ตอนควบคุม/}).click();
  const sectionButton=page.locator('.hw-ledger-csv-toolbar [data-hw-action=add-section]');
  await expect(sectionButton).toBeVisible();
  const sectionMetrics=await appearance(sectionButton,null);
  expect(sectionMetrics.height).toBeGreaterThanOrEqual(44);
  expect(sectionMetrics.contrast).toBeGreaterThanOrEqual(4.5);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  await sectionButton.click();await expect(page.locator('#modal[open] #hw-section-form')).toBeVisible();
  await page.locator('#modal .dialog-head [data-close]').click();await expect(page.locator('#modal[open]')).toHaveCount(0);
  expect(rejected.filter(v=>/:(?:pn2_.*(save|delete|commit|upsert|patch|import_rows))/i.test(v))).toEqual([]);
 });
}
