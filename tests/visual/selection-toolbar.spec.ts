import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[
 {id:'QA-report',year:2569,funding:'DOH',title:'QA',start:'2026-10-06',end:'2026-10-12',locked:false,entries:{}}
]}));
test.use({serviceWorkers:'block'});
for(const theme of ['light','dark'])test('the shared management toolbar puts Cancel last ('+theme+')',async({page},info)=>{
 test.skip(!['mobile-390','desktop-reference'].includes(info.project.name));
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),theme);
 const writes:string[]=[];
 await page.route('**/*',route=>{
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
  await expect(mode.locator('svg')).toHaveCount(1);
  await expect(toolbar.locator('[data-select-all]')).toHaveAccessibleName('เลือกทั้งหมดทุกหน้าตามตัวกรอง');
  await expect(toolbar.locator('[data-selection-export]')).toBeDisabled();
  await mode.click();
  await expect(mode).toHaveText('จัดการ');
  await expect(toolbar.locator('[data-selection-export]')).toBeHidden();
 }
 expect(writes).toEqual([]);
});