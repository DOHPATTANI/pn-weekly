import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[
 {id:'QA-report',year:2569,funding:'DOH',title:'QA',start:'2026-10-06',end:'2026-10-12',locked:false,entries:{}}
]}));
test.use({serviceWorkers:'block'});
test('the shared management toolbar preserves ordered and accessible controls on weekly and assets',async({page},info)=>{
 test.skip(!['mobile-390','desktop-reference'].includes(info.project.name));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  if(url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  if(url.pathname.endsWith('/pn2_load_branding'))return route.fulfill({json:{}});
  return route.abort();
 });
 for(const [path,key,wanted] of [
  ['/weekly','weekly:',['data-select-all','data-selection-export','data-selection-edit','data-selection-confirm','data-selection-mode']],
  ['/p301','p301:',['data-selection-mode','data-select-all','data-selection-export']],
 ] as const){
  await page.goto(path);
  const toolbar=page.locator('.selection-toolbar[data-selection-for^="'+key+'"]').first();
  const mode=toolbar.locator('[data-selection-mode]');
  await expect(mode).toBeVisible();
  await expect(mode.locator('svg')).toHaveAttribute('aria-hidden','true');
  await expect(toolbar.locator('[data-selection-export]')).toHaveClass(/pn-management-action/);
  const actions=await toolbar.locator('button, input').evaluateAll(elements=>elements.map(e=>[...e.attributes].find(a=>a.name.startsWith('data-selection-')||a.name==='data-select-all')?.name));
  expect(actions).toEqual(wanted);
  await mode.click();
  await expect(mode).toHaveText('ยกเลิกการเลือก');
  await expect(mode.locator('svg')).toHaveCount(1);
  await expect(toolbar.locator('[data-select-all]')).toHaveAccessibleName('เลือกทั้งหมดทุกหน้าตามตัวกรอง');
  await expect(toolbar.locator('[data-selection-export]')).toBeDisabled();
  await mode.click();
  await expect(mode).toHaveText('จัดการ');
 }
});