import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({ serviceWorkers: 'block' });
test('reads bounded history and opens exact values with the keyboard', async ({page}, info) => {
 const width=Number(process.env.AUDIT_TEST_WIDTH)||({'desktop-reference':1440,'tablet-768':768,'mobile-390':375}[info.project.name] ?? 375);
 await page.setViewportSize({width,height:900});
 const change={path:'contractRegistry / sample / note',before:'OLD_'+'ก'.repeat(5990),after:'NEW_'+'ข'.repeat(5990),kind:'updated'};
 const preview=(text:string)=>({_historyPreview:true,label:'ข้อความ',text:text.slice(0,240)});
 const run={id:'qa-history',fileName:'ข้อมูลตัวอย่าง.csv',at:'2026-12-09T08:00:00Z',labels:{sample:'สัญญาทดสอบ'}};
 const state=applyWorkCodeCatalog(normalizeState({revision:0,projects:[],years:[2569],contractors:[],reports:[],settings:{}}));
 const details:unknown[]=[], writes:string[]=[];
 await page.route('**/*', route=>{
  const request=route.request(),url=new URL(request.url()),rpc=url.pathname.split('/').at(-1)??'';
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(rpc==='pn2_load_screen')return route.fulfill({json:state});
  if(rpc==='pn2_search_history')return route.fulfill({json:{rows:[{run,change:{...change,before:preview(change.before),after:preview(change.after)},changeIndex:4},{run,change:{...change,before:false,after:0},changeIndex:7}],page:1,pages:1,total:2,audit:[]}});
  if(rpc==='pn2_load_history_change'){details.push(request.postDataJSON());return route.fulfill({json:{change}});}
  if(rpc.startsWith('pn2_load_'))return route.fulfill({json:[]});
  writes.push(rpc);return route.fulfill({status:403,json:{message:'Read-only test fixture'}});
 });
 await page.goto('/audit');
 await page.getByRole("searchbox",{name:"ค้นหาประวัติ"}).fill("ข้อมูลตัวอย่าง");
 const table=page.locator('.import-history-table');
 await expect(table.locator('tbody tr')).toHaveCount(2);
 await page.evaluate(()=>document.fonts.ready);
 await info.attach(`audit-summary-${width}`,{body:await page.screenshot(),contentType:'image/png'});
 const measured=await table.evaluate(el=>({table:el.getBoundingClientRect().width,region:el.parentElement!.clientWidth,page:document.documentElement.scrollWidth}));
 if(process.env.AUDIT_BASELINE){console.log('before',width,measured);return;}
 console.log('after',width,measured);
 expect(measured.table).toBeLessThanOrEqual(Math.max(640,measured.region)+1);
 expect(measured.page).toBeLessThanOrEqual(width+1);
 const region=page.getByRole('region',{name:'ตารางประวัติการเปลี่ยนแปลง'});
 await expect(region).toHaveAttribute('tabindex','0');
 await region.focus();
 await expect(region).toBeFocused();
 if(measured.table>measured.region+2){
  await region.press('ArrowRight');
  await expect.poll(()=>region.evaluate(el=>Math.abs(el.scrollLeft))).toBeGreaterThan(0);
 }
 const row=table.locator('tbody tr').first();
 await expect(row.getByRole("button")).toHaveCount(1);
 await expect(row.locator('td').first()).toContainText('อัปเดตจากไฟล์');
 const action=row.getByRole('button',{name:/ดูค่าที่เปลี่ยน/});
 await action.focus();
 await action.press('Enter');
 const dialog=page.getByRole('dialog',{name:'รายละเอียดการเปลี่ยนแปลง'});
 await expect(dialog.locator('pre').nth(0)).toHaveText(change.before);
 await expect(dialog.locator('pre').nth(1)).toHaveText(change.after);
 await info.attach(`audit-detail-${width}`,{body:await page.screenshot(),contentType:'image/png'});
 const close=dialog.getByRole('button',{name:'ปิด',exact:true});
 await close.focus();
 await close.press('Enter');
 await expect(action).toBeFocused();
 await table.locator('tbody tr').nth(1).getByRole('button',{name:/ดูค่าที่เปลี่ยน/}).click();
 await expect(dialog.locator('pre').nth(0)).toHaveText('false');
 await expect(dialog.locator('pre').nth(1)).toHaveText('0');
 expect(details).toEqual([{requested_run:'qa-history',requested_index:4}]);
 expect(writes).toEqual([]);
});
