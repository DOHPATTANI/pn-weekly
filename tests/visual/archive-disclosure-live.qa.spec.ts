import {createHash} from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const project={id:'escape-fixture-project',contract:'QA-ESCAPE-NO-WRITES',title:'Escape fixture',year:2569,funding:'DOH',
 start:'2026-01-01',end:'2026-12-31',amount:1000000,duration:365,category:'UNCATEGORIZED',extensions:[]};
const report={id:'escape-fixture-archive',title:'Archived fixture',year:2569,funding:'DOH',locked:true,
 start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',
 entries:{[project.id]:{plan:97,actual:93,weekly:0,confirmed:true,payment:'รอส่งมอบงาน',note:''}},
 snapshots:{[project.id]:project}};
const fixture=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],reports:[report],projects:[project],contractors:[],settings:{}
}));
async function captureCancel(page:Page){
 await page.locator('#modal[open]').evaluate(el=>{
  el.removeAttribute('data-qa-cancel');
  el.addEventListener('cancel',e=>queueMicrotask(()=>el.setAttribute('data-qa-cancel',String(e.defaultPrevented))),{once:true});
 });
}
test.use({serviceWorkers:'block'});
test('archive read dialogs dismiss by Escape without bypassing busy or form guards',async({page},info)=>{
 await page.setViewportSize({width:info.project.name==='mobile-390'?375:1440,height:880});
 const unexpected:string[]=[];
 const hashes={"app.js":"37e57c086976e1bc76265ce1bb38700e193850f7","reports-page.js":"7a75d684d3191296142070370e939fc4c73a9e84","styles.css":"272d1337d6f1ee9a6b221ad1b720e8bd6542d632"},seen=new Set<string>();
 await page.addInitScript(()=>{if(location.pathname==='/pn-weekly/')sessionStorage.setItem('pn-spa-redirect','/pn-weekly/reports');});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin==='https://dohpattani.github.io'){
   if(route.request().method()!=='GET'||!u.pathname.startsWith('/pn-weekly/')||u.pathname.endsWith('/seed.json'))return route.abort();
   const name=u.pathname.split('/').at(-1)!;
   if(!Object.hasOwn(hashes,name))return route.continue();
   const response=await route.fetch(), bytes=await response.body();
   expect(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')).toBe(hashes[name as keyof typeof hashes]);
   seen.add(name);return route.fulfill({response,body:bytes});
  }
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=u.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:fixture});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batches:[]}});
  unexpected.push(rpc);return route.abort();
 });
 await page.goto('https://dohpattani.github.io/pn-weekly/');
 const row=page.locator('[data-table-owner=archive] tr[data-select-id="'+report.id+'"]');
 const table=row.locator('xpath=ancestor::table');
 const toolbar=page.locator('.archive-panel .table-density');
 const manage=toolbar.locator('[data-selection-mode]');
 const size=toolbar.locator('[data-table-size=archive]');
 const managed=row.locator('.management-column');
 await expect(row.locator('.archive-week [data-row-details]')).toHaveCount(0);
 await expect(managed).toBeHidden();
 const before=await Promise.all([size.boundingBox(),manage.boundingBox()]);
 expect(before[0]!.x+before[0]!.width).toBeLessThanOrEqual(before[1]!.x);
 await manage.click();
 await expect(table).toHaveClass(/selection-active/);
 await expect(managed.locator('.archive-actions [data-pn-icon-action]')).toHaveCount(3);
 await expect(managed.locator('[data-preview-archive-report]')).toHaveAccessibleName('ดูตัวอย่างรายงาน');
 await expect(managed.locator('[data-open-report]')).toHaveAccessibleName('เปิดเพื่อแก้ไข');
 const mobile=info.project.name==='mobile-390';
 const actionGeometry=await managed.evaluate(cell=>{
  const controls=[...cell.querySelectorAll('[data-pn-icon-action]')].map(x=>x.getBoundingClientRect());
  const frame=cell.getBoundingClientRect(),style=getComputedStyle(cell);
  const left=frame.left+parseFloat(style.paddingLeft),right=frame.right-parseFloat(style.paddingRight);
  const g=cell.querySelector('.archive-actions')!,gr=g.getBoundingClientRect(),gs=getComputedStyle(g);
  return {box:[frame.left,frame.right,left,right],group:[gr.left,gr.right,gs.display,gs.justifyContent,gs.width],classes:[cell.className,cell.closest('table')!.className],controls:controls.map(x=>[x.left,x.right,x.width]),rightGap:right-Math.max(...controls.map(x=>x.right)),centerGap:(left+right-Math.min(...controls.map(x=>x.left))-Math.max(...controls.map(x=>x.right)))/2};
 });
 expect(Math.abs(mobile?actionGeometry.rightGap:actionGeometry.centerGap), JSON.stringify(actionGeometry)).toBeLessThanOrEqual(2);
 const opener=mobile?row.locator('[data-row-details]'):row.locator('[data-preview-archive-report]');
 const modal=page.locator('#modal');
 await expect(opener).toBeVisible();
 await opener.focus();
 await page.keyboard.press('Enter');
 await expect(modal).toBeVisible();
 await expect(modal.locator(mobile?'.row-detail':'.report-preview--document')).toBeVisible();
 const close=modal.locator('[data-close]');
 await close.evaluate(el=>el.setAttribute('aria-busy','true'));
 await captureCancel(page);
 await page.keyboard.press('Escape');
 await expect(modal).toHaveAttribute('data-qa-cancel','true');
 await expect(modal).toBeVisible();
 await close.evaluate(el=>el.removeAttribute('aria-busy'));
 await page.keyboard.press('Escape');
 await expect(modal).not.toBeVisible();
 await expect(opener).toBeFocused();
 await manage.click();
 await expect(managed).toBeHidden();

 expect(unexpected).toEqual([]);
 expect([...seen].sort()).toEqual(Object.keys(hashes).sort());
});
