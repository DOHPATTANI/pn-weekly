import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,createReport,normalizeState} from '../../app.js';

const projectIds=['QA-PAID-BEFORE','QA-PAID-NOW','QA-UNPAID','QA-NEEDS-DATE'];
const projects=projectIds.map(id=>({id,contract:id,title:'Synthetic '+id,year:2569,funding:'DOH',category:'CAT',start:'2026-01-01',end:'2026-12-31',duration:365,extensions:[],contractor:'QA',supervisor:'QA'}));
const before={start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12'};
const activeRange={start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19'};
const paid={plan:100,weekly:100,actual:100,note:'Synthetic previous',payment:'เบิกจ่ายแล้ว',paymentDate:'2026-10-12',deliveryDate:'2026-10-09',acceptanceDate:'2026-10-10',confirmed:true};
const pending={plan:100,weekly:75,actual:75,note:'Synthetic open',payment:'รอส่งมอบงาน',paymentDate:'',deliveryDate:'',acceptanceDate:'',confirmed:true};
const seed=applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects,categories:[{id:'CAT',name:'Synthetic'}],settings:{},reports:[],audit:[]}));
const previous={id:'QA-ARCHIVE',...before,year:2569,funding:'DOH',title:'สัปดาห์ที่ 1',locked:true,entries:{
 'QA-PAID-BEFORE':paid,'QA-PAID-NOW':pending,'QA-UNPAID':pending,'QA-NEEDS-DATE':{...paid,paymentDate:''}
},snapshots:Object.fromEntries(projects.map(p=>[p.id,p])),settingsSnapshot:seed.settings};
seed.reports=[previous];
const current=createReport(seed,activeRange,2569,'DOH');
current.entries['QA-PAID-BEFORE'].confirmed=true;
current.entries['QA-PAID-NOW']={...paid,weekly:25,paymentDate:'2026-10-18',confirmed:false};
current.entries['QA-NEEDS-DATE']={...paid,weekly:0,paymentDate:'',confirmed:false};
const proofs=['QA-PAID-BEFORE','QA-PAID-NOW'];
const workspace={...seed,reports:[previous,current],loadedScope:{reportId:current.id,funding:'DOH',year:2569,previousEntries:previous.entries}};
test.use({serviceWorkers:'block'});
test('paid proof removes only verified work from active queue and keeps show-all, history totals, and repair',async({page}, info)=>{
 test.skip(info.project.name!=='mobile-390'&&info.project.name!=='desktop-reference');
 let gate=false,receipt:'stale'|'fresh'|'missing'='stale';let finishRefresh:()=>void=()=>{};let holdRefresh=false;
 const requests:string[]=[],disallowed:string[]=[];
 await page.route('**/*',async route=>{
  const q=route.request(),url=new URL(q.url());
  if(['127.0.0.1','localhost'].includes(url.hostname)){
   if(q.resourceType()==='document'){
    const res=await route.fetch();let html=(await res.text()).replace(/<meta name="pn-weekly-(?:paid-carry|revalidate)" content="[^"]*">/g,'');
    if(gate)html=html.replace('</head>','<meta name="pn-weekly-paid-carry" content="enabled"></head>');
    return route.fulfill({response:res,body:html});
   }
   return route.continue();
  }
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1)!;
  const query=q.postDataJSON()||{};
  if(rpc==='pn2_load_screen'){
   if(q.headers()['x-client-info']==='pn-weekly/paid-saved-v2'){
    requests.push('saved-proof');
    if(holdRefresh){holdRefresh=false;await new Promise<void>(resolve=>{finishRefresh=resolve;});}
    if(receipt==='missing')return route.fulfill({json:{}});
    return route.fulfill({json:{paidCarryVerification:{reportId:current.id,funding:'DOH',year:2569,revision:receipt==='fresh'?7:6,ids:proofs}}});
   }
   if(query.requested_report===previous.id)return route.fulfill({json:{...workspace,loadedScope:{...workspace.loadedScope,reportId:previous.id}}});
   return route.fulfill({json:workspace});
  }
  if(rpc==='pn2_load_report_detail')return route.fulfill({json:{revision:7,report:previous,previousEntries:{}}});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  disallowed.push(rpc);
  return route.abort();
 });
 const table=page.locator('.weekly-table'), row=(id:string)=>table.locator('tr[data-id="'+id+'"]');
 const toggle=page.locator('[data-paid-saved-show-all]');
 const currentLabel=page.locator('.weekly-archive-status strong');
 await page.goto('/weekly');
 await expect(row('QA-PAID-NOW')).toHaveCount(1);await expect(toggle).toBeHidden();
 expect(requests).toEqual([]);
 gate=true;await page.reload();await expect(row('QA-PAID-NOW')).toHaveCount(1);await expect.poll(()=>requests.length).toBeGreaterThan(0);await expect(toggle).toBeHidden();
 receipt='fresh';await page.reload();
 await expect(toggle).toBeVisible();
 await expect(row('QA-PAID-NOW')).toHaveCount(0);await expect(row('QA-PAID-BEFORE')).toHaveCount(0);
 await expect(row('QA-UNPAID')).toHaveCount(1);await expect(row('QA-NEEDS-DATE')).toHaveCount(1);
 await expect(currentLabel).toContainText('1 / 4');
 expect(JSON.parse((await table.getAttribute('data-selection-ids'))||'[]').sort()).toEqual(['QA-NEEDS-DATE','QA-UNPAID']);
 await toggle.click();
 await expect(row('QA-PAID-NOW')).toHaveCount(1);await expect(row('QA-PAID-BEFORE')).toHaveCount(1);
 await expect(row('QA-PAID-NOW').locator('[data-entry],[data-inline-name]')).toHaveCount(0);
 await expect(row('QA-PAID-NOW').locator('[data-row-details]')).toHaveCount(1);
 await expect(row('QA-UNPAID').locator('[data-entry]')).not.toHaveCount(0);
 const search=page.locator('#search');
 await search.fill('QA-PAID-NOW');
 await expect(row('QA-PAID-BEFORE')).toHaveCount(0);
 await expect(row('QA-PAID-NOW').locator('[data-paid-carry-row]')).toBeVisible();
 await expect(row('QA-PAID-NOW').locator('[data-entry],[data-inline-name]')).toHaveCount(0);
 await expect(row('QA-PAID-NOW').locator('[data-row-details]')).toHaveCount(1);
 await search.fill('');
 await expect(row('QA-UNPAID').locator('[data-inline-name]')).not.toHaveCount(0);
 await toggle.click();
 await page.locator('.weekly-archive-status [data-action="lock"]').click();
 const dialog=page.locator('#modal[open]');
 await expect(dialog).toContainText('QA-UNPAID');
 await expect(dialog).toContainText('QA-NEEDS-DATE');
 await expect(dialog).not.toContainText('QA-PAID-NOW');
 await expect(dialog).not.toContainText('QA-PAID-BEFORE');
 await expect(dialog.locator('[data-archive-fix="QA-NEEDS-DATE"]')).toBeVisible();
 await dialog.locator('[data-archive-back]').click();
 // The same open screen must restore previously hidden rows when proof vanishes.
 receipt='missing';
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect(row('QA-PAID-NOW')).toHaveCount(1);
 await expect(row('QA-PAID-BEFORE')).toHaveCount(1);
 await expect(toggle).toBeHidden();
 expect(JSON.parse((await table.getAttribute('data-selection-ids'))||'[]').sort()).toEqual([...projectIds].sort());
 // Existing locked history is not filtered by the active queue.
 await page.locator('#report-select').selectOption(previous.id);
 await expect(table.locator('tr[data-id="QA-PAID-BEFORE"]')).toHaveCount(1);
 await expect(table.locator('tr[data-id="QA-PAID-NOW"]')).toHaveCount(1);
 await expect(table.locator('tr[data-id="QA-UNPAID"]')).toHaveCount(1);
 await expect(toggle).toBeHidden();

 // A proof refresh already in flight must not discard an unsaved edit made while waiting.
 receipt='fresh';
 await page.locator('#report-select').selectOption(current.id);
 await expect(currentLabel).toBeVisible();
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect(toggle).toBeVisible();
 await expect(row('QA-PAID-NOW')).toHaveCount(0);
 const requestCount=requests.length;
 holdRefresh=true;receipt='missing';
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect.poll(()=>requests.length).toBeGreaterThan(requestCount);
 const note=row('QA-UNPAID').locator('[data-entry="note"]');
 await note.evaluate((input:HTMLInputElement)=>{input.focus();input.value='Synthetic pending draft';input.dispatchEvent(new Event('input',{bubbles:true}));});
 finishRefresh();
 await expect(row('QA-PAID-NOW')).toHaveCount(1);
 await expect(row('QA-PAID-BEFORE')).toHaveCount(1);
 await expect(note).toHaveValue('Synthetic pending draft');
 await expect(note).toBeFocused();
 await expect(toggle).toBeHidden();
 expect(disallowed).toEqual([]);
});
