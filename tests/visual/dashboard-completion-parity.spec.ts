import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const items=[
 {id:'qa-paid',name:'QA-scope paid',plan:100,actual:100,payment:'เบิกจ่ายแล้ว'},
 {id:'qa-accepted',name:'QA-scope completed',plan:100,actual:100,payment:'รอเบิกจ่าย'},
 {id:'qa-zero',name:'QA-scope zero',plan:50,actual:0,payment:'รอส่งมอบงาน'},
 {id:'qa-missing',name:'QA-scope missing',plan:0,actual:10,payment:'รอส่งมอบงาน'},
 {id:'qa-outside',name:'outside scope',plan:20,actual:10,payment:'รอส่งมอบงาน'}
];
const projects=items.map(({id,name})=>({id,contract:id,title:name,year:2569,funding:'DOH',start:'2026-10-01',end:'2027-09-30',amount:1000,duration:365,category:'UNCATEGORIZED',extensions:[],contractor:'QA'}));
const entries=Object.fromEntries(items.map(({id,plan,actual,payment})=>[id,{plan,weekly:0,actual,payment,note:'',confirmed:false}]));
const report={id:'qa-dashboard-report',title:'Synthetic QA week',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',year:2569,funding:'DOH',locked:false,entries};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,years:[2569],projects,contractors:[],reports:[report],settings:{}}));
workspace.reports[0].entries['qa-missing'].plan=null;

test.use({serviceWorkers:'block',reducedMotion:'reduce'});
for(const mode of ['light','dark'])test('overview ring uses correctly scoped project detail and missing values are not zero '+mode,async({page},info)=>{
 const mobile=info.project.name==='mobile-390';
 test.skip(!mobile&&info.project.name!=='desktop-reference');
 await page.setViewportSize({width:mobile?390:1440,height:880});
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 const denied:string[]=[];
 await page.route('**/*',route=>{
  const q=route.request(),url=new URL(q.url()),rpc=url.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  denied.push(rpc);return route.abort();
 });
 await page.goto('/dashboard');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const search=page.getByRole('searchbox',{name:'ค้นหาโครงการ',exact:true});
 await search.fill('QA-scope');
 const ring=page.locator('.pn-overview-ring-center');
 const table=page.locator('#dashboard-project-table'),paid=page.locator('.pn-overview-key [data-dashboard-completion="complete"]'),incomplete=page.locator('.pn-overview-key [data-dashboard-completion="incomplete"]');
 const ids=()=>table.locator('tbody tr[data-id]').evaluateAll(rows=>rows.map(r=>(r as HTMLElement).dataset.id).sort());
 await expect.poll(ids).toEqual(['qa-accepted','qa-missing','qa-paid','qa-zero']);
 await expect(ring).toContainText('2 / 4');
 if(mobile)await paid.tap();else await paid.press('Enter');
 await expect(table).toBeFocused();
 await expect(paid).toHaveAttribute('aria-pressed','true');
 await expect.poll(ids).toEqual(['qa-accepted','qa-paid']);
 await expect(ring).toContainText('2 / 4');
 await expect(search).toHaveValue('QA-scope');
 if(mobile)await incomplete.tap();else await incomplete.press('Space');
 await expect(table).toBeFocused();
 await expect.poll(ids).toEqual(['qa-missing','qa-zero']);
 await table.getByRole('button',{name:'ล้างตัวกรองสถานะนี้'}).click();
 await expect.poll(ids).toEqual(['qa-accepted','qa-missing','qa-paid','qa-zero']);
 await expect(incomplete).toHaveAttribute('aria-pressed','false');
 const comparison=page.getByRole('region',{name:'ผลงานจริงเทียบแผนสะสม'});
 await search.fill('QA-scope missing');
 await expect(comparison.locator('.pn-compare-value.is-actual b')).toHaveText('10.00%');
 await expect(comparison.locator('.pn-compare-value.is-plan b')).toHaveText('—');
 await expect(comparison).toContainText('ข้อมูลแผนหรือผลงานไม่ครบ');
 await expect(comparison.locator('.pn-compare-bar.is-plan i')).toHaveCount(0);
 await search.fill('QA-scope zero');
 await expect(comparison.locator('.pn-compare-value.is-actual b')).toHaveText('0.00%');
 await expect(comparison).toContainText('-50.00 จุดเปอร์เซ็นต์');
 await search.fill('not a project');
 await expect(comparison).toContainText('ไม่มีข้อมูลในตัวกรองที่เลือก');
 await expect(comparison.locator('.pn-compare-bar i')).toHaveCount(0);
 expect(denied).toEqual([]);
});
