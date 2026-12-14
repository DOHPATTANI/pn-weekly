
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const ids=Array.from({length:47},(_,i)=>i<42?'QA-PAID-'+i:'QA-UNPAID-'+i);
const projects=ids.map(id=>({id,contract:id,title:'Synthetic '+id,year:2569,funding:'DOH',category:'QA',start:'2026-01-01',end:'2026-12-31',duration:365,extensions:[],contractor:'QA',supervisor:'QA'}));
const paid={plan:100,weekly:0,actual:100,note:'Synthetic settled',payment:'เบิกจ่ายแล้ว',paymentDate:'2026-10-08',deliveryDate:'2026-10-05',acceptanceDate:'2026-10-06',confirmed:false};
const previousUnpaid={plan:50,weekly:10,actual:25,note:'Synthetic pending',payment:'รอส่งมอบงาน',confirmed:false};
const previousEntries=Object.fromEntries(ids.map((id,i)=>[id,i<42?{...paid}:{...previousUnpaid}]));
const previous={id:'QA-PRIOR',title:'Synthetic prior weekly report',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12',year:2569,funding:'DOH',locked:true,entries:previousEntries,snapshots:Object.fromEntries(projects.map(p=>[p.id,p]))};
const current={id:'QA-CURRENT',title:'Synthetic current weekly report',start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19',year:2569,funding:'DOH',locked:false,entries:Object.fromEntries(ids.map((id,i)=>[id,i<42?{...paid}:{...previousUnpaid,weekly:5,actual:30}]))};
const seed=applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects,categories:[{id:'QA',name:'Synthetic'}],settings:{},reports:[current,previous],audit:[]}));
const workspace={...seed,loadedScope:{reportId:current.id,funding:'DOH',year:2569,previousEntries}};
test.use({serviceWorkers:'block'});

for(const scenario of ['default','exact','stale-full','stale','locked','dirty','unsupported'])test('weekly projection '+scenario+' and canonical edit handoff',async({page})=>{
 const trace:string[]=[],writes:string[]=[];
 const enabled=scenario!=='default', openEdit=['exact','stale-full'].includes(scenario);
 const projection={version:'weekly-scope-v2',status:scenario==='unsupported'?'use-existing-loader':'ready',revision:scenario==='stale'?8:7,report:{id:current.id,fiscal_year:2569,funding_source:'DOH',locked:scenario==='locked'},rows:[{id:ids[42],project:{...projects[42],title:'<img onerror="throw Error(1)" src=x>'},entry:current.entries[ids[42]]}]};
 if(scenario==='dirty')await page.addInitScript(()=>localStorage.setItem('pn-weekly-pending-edits',JSON.stringify([['qa',{reportId:'other',id:'x',key:'qa'}]])));
 const sizes={legacy:Buffer.byteLength(JSON.stringify(workspace)),projection:Buffer.byteLength(JSON.stringify(projection))};
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),rpc=url.pathname.split('/').at(-1)??'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(['pn2_load_screen','pn2_load_scope','pn2_revalidate_scope'].includes(rpc)){trace.push('legacy');return route.fulfill({json:workspace});}
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_load_weekly_scope_v2'){trace.push('projection');return route.fulfill({json:projection});}
  if(rpc==='pn2_load_workspace'){trace.push('full');return route.fulfill({json:scenario==='stale-full'?{...seed,revision:8}:seed});}
  if(/save|amend|patch|delete|commit/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/weekly'+(enabled?'?weekly-scope-preview=1&preview-report=QA-CURRENT&preview-funding=DOH&preview-year=2569&preview-revision=7':''));
 if(!openEdit){await expect(page.locator('#report-select')).toHaveValue(current.id);expect(trace).toContain('legacy');expect(trace).not.toContain('full');if(['default','dirty'].includes(scenario))expect(trace).not.toContain('projection');else expect(trace[0]).toBe('projection');return;}
 expect(sizes.projection).toBeLessThan(sizes.legacy);console.log('Synthetic uncompressed JSON bytes',sizes);
 const view=page.getByRole('region',{name:'รายสัปดาห์แบบอ่านอย่างเดียว'});
 await expect(view).toBeVisible();
 expect(trace).toEqual(['projection']);
 const edit=view.getByRole('button',{name:'แก้ไข '+ids[42]});
 await edit.scrollIntoViewIfNeeded();
 await expect.poll(()=>edit.evaluate(button=>{
  const r=button.getBoundingClientRect();
  return button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 })).toBe(true);
 await edit.click();
 if(scenario==='stale-full'){
  await expect(view.getByRole('status')).toContainText('ยังเปิดแก้ไขไม่ได้');
  await expect(page.locator('#amend-form')).toHaveCount(0);
 }else await expect(page.locator('#amend-form')).toBeVisible();
 expect(trace).toEqual(['projection','full']);expect(writes).toEqual([]);
});
