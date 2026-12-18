import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],contractors:[],reports:[],settings:{}}));
const fixtureRows=Array.from({length:7},(_,i)=>'QA-CSV-'+i+',บัญชีจำลอง '+i+',2026-10-06,2026-12-31,87');
const fixture={name:'registry-preview-fixture.csv',mimeType:'text/csv',buffer:Buffer.from('\ufeffcontract,title,start,end,duration\r\n'+fixtureRows.join('\r\n'))};
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('registry CSV preview scrolls without covering confirmation ('+mode+')',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const rpc=url.pathname.split('/').at(-1)??'';
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc.startsWith('pn2_')&&!rpc.startsWith('pn2_load_'))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/projects');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await page.locator('#app .file-menu>summary').filter({visible:true}).first().click();
 await page.locator('#app .file-submenu>summary').filter({hasText:'รูปแบบระบบ',visible:true}).first().click();
 await page.locator('[data-action="import-registry-csv"]').filter({visible:true}).first().click();
 const modal=page.locator('#modal[open]');
 await modal.locator('#registry-file').setInputFiles(fixture);
 const read=modal.locator('#load-registry-file');
 await expect(read).toHaveAccessibleName('อ่านไฟล์และตรวจข้อมูล');
 await expect(read.locator('svg')).toHaveAttribute('aria-hidden','true');
 await read.click();
 const preview=modal.locator('#registry-import-preview');
 await expect(preview.locator('tbody tr')).toHaveCount(fixtureRows.length);
 const first=preview.locator('tbody [data-row-selector]').first();
 if(!(await first.isVisible()))await preview.locator('[data-selection-mode]').first().click();
 if(!(await first.isChecked()))await first.check();
 const scrollport=preview.locator('.table-scroll.import-scroll');
 const geometry=await scrollport.evaluate(node=>{
  node.scrollTop=node.scrollHeight;
  return {room:node.scrollHeight-node.clientHeight,scrollTop:node.scrollTop,overflowY:getComputedStyle(node).overflowY};
 });
 expect(geometry.room).toBeGreaterThan(0);
 expect(geometry.scrollTop).toBeGreaterThan(0);
 expect(geometry.overflowY).toBe('auto');
 const confirm=preview.locator('#commit-registry-import');
 await expect(confirm).toBeEnabled();
 await expect(confirm).toHaveAttribute('data-modal-action','import');
 await expect(confirm.locator('svg')).toHaveAttribute('aria-hidden','true');
 await expect(preview.locator('#download-registry-csv')).toHaveAccessibleName('ดาวน์โหลด Excel');
 await confirm.click({trial:true});
 expect(await confirm.evaluate(button=>{
  const rect=button.getBoundingClientRect();
  return button.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
 })).toBe(true);
 await modal.locator('[data-close]').click();
 await expect(modal).toHaveCount(0);
 expect(writes).toEqual([]);
});