import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
test.use({serviceWorkers:'block'});
const data=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],settings:{},contractors:[{id:'qa-a',name:'QA company A',aliases:['QA alternate'],phone:'0991111111',needsNameReview:true},{id:'qa-b',name:'QA company B'}],supervisors:[{id:'qa-super-a',name:'QA person A',position:'QA engineer'},{id:'qa-super-b',name:'QA person B',position:'QA director'}],workTypes:[{id:'qa-type',name:'QA type'},{id:'qa-other',name:'QA other type'}],workNames:[{id:'qa-work-a',name:'QA work A',typeId:'qa-type',codeIds:['qa-code']},{id:'qa-work-b',name:'QA work B',typeId:'qa-other',codeIds:[]}],workCodes:[{id:'qa-code',name:'99991'}],budgetAccounts:[{id:'qa-budget-a',name:'QA budget A'},{id:'qa-budget-b',name:'QA budget B'}]}));
test('catalog tabs use common search, searchable facets and modal choices',async({page})=>{
 const writes:string[]=[],errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url()),rpc=u.pathname.split('/').at(-1)||'';if(['localhost','127.0.0.1'].includes(u.hostname))return r.continue();if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return r.fulfill({json:data});if(rpc==='pn2_load_branding')return r.fulfill({json:{}});if(/patch|save|delete|commit/.test(rpc))writes.push(rpc);return r.abort();});
 await page.goto('/catalog');
 const row=(id:string)=>page.locator('.catalog-table tr[data-select-id="'+id+'"]');
 for(const [tab,key,option,show,hide] of [['contractors','review','รอตรวจชื่อ','qa-a','qa-b'],['supervisors','position','QA engineer','qa-super-a','qa-super-b'],['workNames','type','QA type','qa-work-a','qa-work-b'],['workTypes','linked','จับคู่แล้ว','qa-type','qa-other']] as const){
  await page.locator('[data-catalog-tab="'+tab+'"]').click();
  await expect(page.locator('.pn-filter-host .pn-filter-search #catalog-search')).toBeVisible();
  const toggle=page.locator('#dashboard-tools-toggle');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await page.locator('#catalog-filter-'+key+'-trigger').click();
  await page.locator('#catalog-filter-'+key+'-list').getByRole('option',{name:option,exact:true}).click();
  await expect(row(show)).toBeVisible();
  if(tab!=='workTypes')await expect(row(hide)).toHaveCount(0);
  await page.locator('#dashboard-clear').click();await expect(row(show)).toBeVisible();await expect(row(hide)).toBeVisible();
 }
 await page.locator('[data-catalog-tab="budgetAccounts"]').click();if(await page.locator('#dashboard-tools-toggle').getAttribute('aria-expanded')!=='true')await page.locator('#dashboard-tools-toggle').click();
 await expect(page.locator('#catalog-filter-linked-trigger')).toBeVisible();
 await page.locator('[data-catalog-tab="contractors"]').click();await page.locator('#catalog-search').fill('QA alternate');await expect(row('qa-a')).toBeVisible();await expect(row('qa-b')).toHaveCount(0);await page.locator('.pn-filter-search .search-clear').click();await expect(row('qa-b')).toBeVisible();
 await page.locator('[data-catalog-tab="supervisors"]').click();await page.locator('#catalog-search').fill('QA director');await expect(row('qa-super-b')).toBeVisible();await expect(row('qa-super-a')).toHaveCount(0);await page.locator('.pn-filter-search .search-clear').click();
 await page.locator('[data-catalog-tab="workNames"]').click();await page.locator('[data-catalog-add]').click();
 const modal=page.locator('#modal[open]');await expect(modal.locator('#catalog-work-code-trigger')).toBeVisible();await expect(modal.locator('#catalog-work-type-trigger')).toBeVisible();await expect(modal.locator('.dialog-head [data-close]')).toHaveCSS('border-top-width','0px');
 await modal.locator('#catalog-work-code-trigger').click();await modal.locator('#catalog-work-code-search').fill('QA99999');await modal.locator('#catalog-work-code-list').getByRole('option',{name:'ใช้ข้อความ “QA99999”'}).click();await expect(modal.locator('[name=workCode]')).toHaveValue('QA99999');
 await modal.getByRole('button',{name:'ยกเลิก',exact:true}).click();await expect(modal).toHaveCount(0);expect(writes).toEqual([]);expect(errors).toEqual([]);
});
