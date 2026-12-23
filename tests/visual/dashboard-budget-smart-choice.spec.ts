import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const projects=[{id:'qa-A',budgetAccount:'QA 100 งานผิวทาง',workCode:'11100'},{id:'qa-B',budgetAccount:'QA 200 งานสะพาน',workCode:'20510'}].map(p=>({...p,contract:p.id,title:p.id,year:2569,funding:'DOH',start:'2026-10-01',end:'2027-09-30',duration:365,category:'UNCATEGORIZED',extensions:[],contractor:'QA'}));
const entries=Object.fromEntries(projects.map(p=>[p.id,{plan:50,weekly:0,actual:10,payment:'รอส่งมอบงาน',note:'',confirmed:false}]));
const report={id:'qa-week',title:'รอบที่ 1',start:'2026-12-01',end:'2026-12-07',year:2569,funding:'DOH',locked:false,entries};
const ws={...applyWorkCodeCatalog(normalizeState({version:1,revision:11,years:[2569],projects,reports:[report]})),loadedScope:{funding:'DOH',year:2569,reportId:report.id}};
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('Dashboard visible drawer uses shared searchable choices without touching the header or attempting writes',async({page,hasTouch})=>{
 const denied:string[]=[],errs:string[]=[];
 page.on('pageerror',e=>errs.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),rpc=url.pathname.split('/').at(-1)||'';
  if(url.hostname==='127.0.0.1')return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(rpc==='pn2_load_screen')return route.fulfill({json:ws});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  denied.push(rpc);return route.abort();
 });
 const press=(loc:ReturnType<typeof page.locator>)=>hasTouch?loc.tap():loc.click();
 await page.goto('/dashboard');
 const native=page.locator('#dashboard-budget'),trigger=page.locator('#registry-filter-budget-trigger');
 const search=page.locator('#registry-filter-budget-search'),list=page.locator('#registry-filter-budget-list'),rows=page.locator('#dashboard-project-table tbody tr[data-id]');
 await press(page.locator('#dashboard-tools-toggle'));
 const drawer=page.locator('#dashboard-tools-panel');
 await expect(drawer).toBeVisible();
 const geometry=await drawer.evaluate(el=>[...el.querySelectorAll('.pn-smart-choice')].map(w=>{const l=w.querySelector('label')!,b=w.querySelector('button')!,a=l.getBoundingClientRect(),r=b.getBoundingClientRect(),c=getComputedStyle(b);return {labelHeight:a.height,gap:r.top-a.bottom,fieldHeight:w.getBoundingClientRect().height,border:c.borderTopColor,shadow:c.boxShadow};}));
 expect(geometry).toHaveLength(6);
 for(const selector of ['.pn-filter-host > .pn-filter-search','#dashboard-tools-toggle']){
  const el=page.locator(selector).first();await expect(el).toBeVisible();
  const style=await el.evaluate(e=>({border:getComputedStyle(e).borderTopWidth,shadow:getComputedStyle(e).boxShadow}));
  expect(style.border).toBe('1px');expect(style.shadow).not.toBe('none');
 }

 for(const field of geometry){expect(field.labelHeight).toBeLessThanOrEqual(30);expect(field.gap).toBeLessThanOrEqual(10);expect(field.fieldHeight).toBeLessThanOrEqual(90);expect(field.shadow).not.toBe('none');expect(field.border).not.toBe('rgba(0, 0, 0, 0)');}


 const expectBacked=async(key:string)=>{
  const select=drawer.locator('#dashboard-'+key);
  await expect(select).toBeAttached();await expect(select).toBeHidden();
  await expect(drawer.locator('#registry-filter-'+key+'-trigger')).toBeVisible();
 };
 for(const key of ['budget','plan','stage','route'])await expectBacked(key);
 await expect(drawer.locator('#registry-filter-work-code-trigger')).toHaveCount(0);
 await expect(drawer.locator('#dashboard-people-toggle')).toHaveCount(0);
 for(const key of ['contractor','supervisor'])await expectBacked(key);
 await expect(page.locator('#category-filter:visible')).toHaveCount(0);
 const header=page.locator('#institutional-scope');
 await expect(header.locator('select#year')).toBeVisible();
 await expect(header.locator('select#funding-select')).toBeVisible();
 await page.evaluate(()=>document.addEventListener('change',event=>{
  if((event.target as Element).id==='dashboard-budget'){
   const node=document.documentElement;
   node.dataset.qaDashboardNativeChanges=String(Number(node.dataset.qaDashboardNativeChanges||0)+1);
  }
 },true));
 await expect(rows).toHaveCount(2);
 await press(trigger);
 await expect.poll(()=>search.evaluate(el=>{
 const input=el.getBoundingClientRect(),icon=el.parentElement!.querySelector('.pn-smart-choice-search-icon')!.getBoundingClientRect(),clear=el.parentElement!.querySelector('button')!.getBoundingClientRect(),style=getComputedStyle(el);
 return input.left+parseFloat(style.paddingLeft)-icon.right>=5&&clear.left-(input.right-parseFloat(style.paddingRight))>=-1&&icon.left>=input.left&&icon.right<input.right&&clear.left>icon.right&&clear.right<=input.right+1;
 })).toBeTruthy();
 await search.fill('ไม่พบแน่นอน');
 await expect(list.getByRole('option')).toHaveCount(0);
 await press(page.locator('#registry-filter-budget-popup').getByRole('button',{name:'ล้างคำค้น'}));
 await expect(list.getByRole('option')).toHaveCount(3);
 await search.press('Escape');
 await expect(trigger).toBeFocused();
 await expect(native).toHaveValue('');
 await expect(page.locator('html')).not.toHaveAttribute('data-qa-dashboard-native-changes');
 await press(trigger);
 await search.fill('200');
 await expect(list.getByRole('option')).toHaveCount(1);
 await press(list.getByRole('option',{name:'QA 200 งานสะพาน'}));
 await expect(native).toHaveValue('QA 200 งานสะพาน');
 await expect(page.locator('html')).toHaveAttribute('data-qa-dashboard-native-changes','1');
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toHaveAttribute('data-id','qa-B');
 await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
 await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
 await press(page.locator('#dashboard-clear'));
 await expect(native).toHaveValue('');
 await expect(rows).toHaveCount(2);
 await expect(page.locator('html')).toHaveAttribute('data-qa-dashboard-native-changes','1');
 const planTrigger=drawer.locator('#registry-filter-plan-trigger');
 await press(planTrigger);
 const planOptions=drawer.locator('#registry-filter-plan-list').getByRole('option');
 await expect(planOptions.nth(1)).toBeVisible();
 await press(planOptions.nth(1));
 await expectBacked('work-code');
 const codeTrigger=drawer.locator('#registry-filter-work-code-trigger');
 await press(codeTrigger);
 const codeOptions=drawer.locator('#registry-filter-work-code-list').getByRole('option');
 await expect(codeOptions).toHaveCount(2);
 await press(codeOptions.nth(1));
 const picked=await drawer.locator('#dashboard-work-code').inputValue();
 expect(['11100','20510']).toContain(picked);
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toHaveAttribute('data-id',picked==='11100'?'qa-A':'qa-B');
 await press(drawer.locator('#dashboard-clear'));
 await expect(drawer.locator('#registry-filter-work-code-trigger')).toHaveCount(0);
 await expect(rows).toHaveCount(2);
 await expect(header.locator('#year')).toHaveValue('2569');
 await expect(header.locator('#funding-select')).toHaveValue('DOH');
 expect(denied).toEqual([]);expect(errs).toEqual([]);
});
