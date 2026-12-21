import { expect, test, type Locator, type Page } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace = applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],
 settings:{highwayConfig:{pageSize:10,features:{longdoMap:false}}}
}));
const names=['มะลิ','ขนุน','ส้ม','กล้วย','มังคุด','ขมิ้น','ขิง','แก้ว','ฝรั่ง','ลูกแพร์','ลำไย','อ้อย','มะม่วง'];
const numbers=[2,3,8,10,17,42,43,60,91,409,1000,1375,9000];
const routes=numbers.map((no,i)=>({
 id:'qa-route-'+no, route_code:i===1?String(no):String(no).padStart(4,'0'),
 official_name:names[i]+' ชุดทดสอบ',is_active:i!==12
})).concat([{id:'qa-excluded',route_code:'9999',official_name:'ไม่ตรงตัวกรอง',is_active:true}]);
const sections=routes.flatMap((route,i)=>Array.from({length:i===0?12:i===1?2:1},(_,k)=>({
 id:route.id+'-cs-'+k,route_id:route.id,section_code:String(k+1).padStart(4,'0'),
 section_name:'ช่วงทดสอบ '+(k+1),km_start_m:k*1000,km_end_m:(k+1)*1000,is_active:true
})));

test.use({serviceWorkers:'block'});

async function fixture(page:Page){
 const unexpected:string[]=[];
 await page.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url()),rpc=url.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  if(/^pn2_load_(screen|scope)$/.test(rpc))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes,sections,audit:[]}});
  if(rpc==='pn2_highway_list_segments')return r.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  unexpected.push(rpc);
  return r.abort();
 });
 return unexpected;
}
const routeTable=(page:Page)=>page.locator('table[data-table-owner="highways-routes"]');
const header=(table:Locator,key:string)=>table.locator('th[data-pn-sort-column="'+key+'"]');
const sorter=(table:Locator,key:string)=>table.locator('[data-pn-column-sort="'+key+'"]');
const resize=(table:Locator,key:string)=>table.locator('[data-pn-column-resize="'+key+'"]');
const codes=(table:Locator)=>table.locator('tbody tr td:first-child strong');
async function openRoutes(page:Page){
 await page.locator('[data-hw-tab="routes"]').click();
 const pane=page.locator('[data-hw-mobile-pane="table"]');
 if(await pane.isVisible())await pane.click();
 await expect(codes(routeTable(page)).first()).toBeVisible();
}
async function width(column:Locator){return column.evaluate(el=>el.getBoundingClientRect().width);}

test('Route Registry sorts all filtered rows before pagination, with keyboard and announced direction',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference');
 const unexpected=await fixture(page);
 await page.goto('/highways');await openRoutes(page);
 const table=routeTable(page);
 const filter=page.locator('#hw-routes-search');
 await filter.fill('ชุดทดสอบ');await filter.press('Enter');
 await expect(codes(table)).toHaveCount(10);
 const routeCode=sorter(table,'routeCode');
 await routeCode.press('Enter');
 await expect(header(table,'routeCode')).toHaveAttribute('aria-sort','ascending');
 await expect(codes(table)).toHaveText(routes.slice(0,10).map(r=>r.route_code));
 await page.locator('[data-hw-page="routes:2"]').click();
 await expect(codes(table)).toHaveText(['1000','1375']);
 await routeCode.click();
 await expect(header(table,'routeCode')).toHaveAttribute('aria-sort','descending');
 await expect(codes(table)).toHaveText(routes.slice(0,12).reverse().slice(0,10).map(r=>r.route_code));
 await expect(filter).toHaveValue('ชุดทดสอบ');
 await expect(codes(table).filter({hasText:'9999'})).toHaveCount(0);

 await sorter(table,'sectionCount').click();
 await expect(header(table,'sectionCount')).toHaveAttribute('aria-sort','ascending');
 await expect(table.locator('tbody td:nth-child(3)')).toHaveText(Array(10).fill('1'));
 await sorter(table,'sectionCount').click();
 await expect(header(table,'sectionCount')).toHaveAttribute('aria-sort','descending');
 await expect(table.locator('tbody td:nth-child(3)').nth(0)).toHaveText('12');
 await expect(table.locator('tbody td:nth-child(3)').nth(1)).toHaveText('2');

 await sorter(table,'officialName').click();
 const thaiOrder=routes.slice(0,12).map(r=>r.official_name.normalize('NFKC')).sort(new Intl.Collator('th',{numeric:true}).compare);
 await expect(table.locator('tbody td:nth-child(2)')).toHaveText(thaiOrder.slice(0,10));
 await expect(header(table,'officialName')).toHaveAttribute('aria-sort','ascending');
 await expect(table.locator('thead th[aria-sort="ascending"],thead th[aria-sort="descending"]')).toHaveCount(1);

 await page.locator('#hw-routes-status').selectOption('all',{force:true});
 await sorter(table,'status').click();
 await expect(header(table,'status')).toHaveAttribute('aria-sort','ascending');
 const firstAscending=await table.locator('tbody tr').first().getByRole('switch').getAttribute('aria-checked');
 await sorter(table,'status').click();
 await expect(header(table,'status')).toHaveAttribute('aria-sort','descending');
 expect(await table.locator('tbody tr').first().getByRole('switch').getAttribute('aria-checked')).not.toBe(firstAscending);
 await expect(table.locator('thead th').last().locator('[data-pn-column-sort]')).toHaveCount(0);
 expect(unexpected).toEqual([]);
});

test('Route Registry saves the dragged width, leaves sort alone, resets locally, and does not apply widths on mobile',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference');
 const unexpected=await fixture(page);
 await page.goto('/highways');await openRoutes(page);
 const table=routeTable(page), column=header(table,'routeCode'), handle=resize(table,'routeCode');
 await sorter(table,'routeCode').click();
 await expect(column).toHaveAttribute('aria-sort','ascending');
 await expect(handle).toHaveAttribute('role','separator');
 const ordered=await codes(table).allTextContents();
 const initial=await width(column);
 const cell=await handle.boundingBox();
 expect(cell).not.toBeNull();
 const {x,y,width:w,height:h}=cell!;
 await page.mouse.move(x+w/2,y+h/2);
 await page.mouse.down();
 await page.mouse.move(x+w/2+64,y+h/2,{steps:8});
 await page.mouse.up();
 await expect.poll(()=>width(column)).toBeGreaterThan(initial+24);
 const chosen=await width(column);
 await expect(codes(table)).toHaveText(ordered);
 await expect(column).toHaveAttribute('aria-sort','ascending');

 await page.reload();await openRoutes(page);
 await expect.poll(()=>width(column)).toBeCloseTo(chosen,0);
 await page.setViewportSize({width:390,height:844});
 await expect(handle).toBeHidden();
 await expect(page.locator('[data-pn-column-menu]')).toBeHidden();
 const mobileColumn=table.locator('thead th').first();
 const mobile=await width(mobileColumn);
 expect(mobile).not.toBeCloseTo(chosen,0);

 await page.setViewportSize({width:2048,height:1143});
 await expect(handle).toBeVisible();
 await expect.poll(()=>width(column)).toBeCloseTo(chosen,0);
 const menu=page.locator('[data-pn-column-menu]');
 const manage=page.getByRole('button',{name:'จัดการ',exact:true}).filter({visible:true}).first();
 expect(await menu.evaluate((node,button)=>Boolean(node.compareDocumentPosition(button)&Node.DOCUMENT_POSITION_FOLLOWING),await manage.elementHandle())).toBe(true);
 await menu.getByText('คอลัมน์',{exact:true}).click();
 await menu.locator('[data-pn-column-reset]').click();
 await expect.poll(()=>width(column)).toBeCloseTo(initial,0);
 await page.reload();await openRoutes(page);
 await expect.poll(()=>width(column)).toBeCloseTo(initial,0);
 expect(unexpected).toEqual([]);
});
