import {toggleFixtureTheme} from './theme-fixture';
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
test('paid proof removes only verified work from active queue and keeps show-all, history totals, and repair',async({page,hasTouch}, info)=>{
 test.skip(info.project.name!=='mobile-390'&&info.project.name!=='desktop-reference');
 let gate=false,receipt:'stale'|'fresh'|'missing'='stale';let finishRefresh:()=>void=()=>{};let holdRefresh=false;
 let revision=7;const saves:Array<{id:string;revision:number;entry:{note:string;plan:number}}>=[];
 const requests:number[]=[],disallowed:string[]=[];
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
    requests.push(revision);
    if(holdRefresh){holdRefresh=false;await new Promise<void>(resolve=>{finishRefresh=resolve;});}
    if(receipt==='missing')return route.fulfill({json:{}});
    return route.fulfill({json:{paidCarryVerification:{reportId:current.id,funding:'DOH',year:2569,revision:receipt==='fresh'?revision:revision-1,ids:proofs}}});
   }
   if(query.requested_report===previous.id)return route.fulfill({json:{...workspace,loadedScope:{...workspace.loadedScope,reportId:previous.id}}});
   return route.fulfill({json:workspace});
  }
  if(rpc==='pn2_load_report_detail')return route.fulfill({json:{revision:7,report:previous,previousEntries:{}}});
  if(rpc==='pn2_load_branding'||rpc==='pn2_record_activity')return route.fulfill({json:{}});
  if(rpc==='pn2_load_weekly_mobile_archive_progress_v1')return route.fulfill({json:{preservesPaidSuccessors:true,protectsCurrentProgress:true,atomicProgressBatch:true}});
  if(['pn2_save_entry','pn2_weekly_mobile_current_progress_v1'].includes(rpc)&&query.contract_id==='QA-UNPAID'&&query.expected_revision===revision){
   saves.push({id:query.contract_id,revision,entry:query.entry});
   return route.fulfill({json:{revision:++revision}});
  }
  disallowed.push(rpc);
  return route.abort();
 });
 const table=page.locator('.weekly-table'), row=(id:string)=>table.locator('tr[data-id="'+id+'"]');
 const toggle=page.locator('[data-paid-saved-show-all]');
 const currentLabel=page.locator('.weekly-archive-status strong');
 await page.goto('/weekly');
 await expect(row('QA-PAID-NOW')).toHaveCount(1);await expect(toggle).toBeHidden();
 for(const mode of ['light','dark']){
  if(await page.locator('html').getAttribute('data-ui-effective-mode')!==mode)await toggleFixtureTheme(page);
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  const colors=await table.evaluate(table=>{
   const paid=table.querySelector('tr[data-id="QA-PAID-NOW"]')!,normal=table.querySelector('tr[data-id="QA-UNPAID"]')!;
   const resolve=(node:Element,token:string)=>{const probe=document.createElement('i');probe.style.color='var('+token+')';node.append(probe);const color=getComputedStyle(probe).color;probe.remove();return color;};
   const selectors=['.contract-link','.weekly-name-line .name','[data-name-kind="contractor"]','[data-name-kind="supervisor"]'];
   const color=(el:Element)=>getComputedStyle(el).color;
   const ordinary=selectors.map(x=>[color(paid.querySelector(x)!),color(normal.querySelector(x)!)]);
   const status=paid.querySelector('.pn-weekly-lifecycle-paid')!;
   const icon=table.querySelector('thead [data-sort-key] svg');
   const mobile=paid.querySelector('.pn-weekly-person-prefix svg');
   return {ordinary,semantic:[color(status),resolve(status,'--pn-status-badge-ink')],statusClass:status.classList.contains('pn-status-success'),statusGradient:getComputedStyle(status).backgroundImage,statusIcon:!!status.querySelector('svg'),
    icon:icon?[getComputedStyle(icon).stroke,color(icon)]:null,mobile:mobile?.getBoundingClientRect().width?[getComputedStyle(mobile).stroke,resolve(mobile,'--text-secondary')]:null};
  });
  for(const [paidColor,ordinaryColor] of colors.ordinary)expect(paidColor).toBe(ordinaryColor);
  expect(colors.semantic[0]).toBe(colors.semantic[1]);
  expect(colors.semantic[0]).toBe('rgb(255, 255, 255)');
  expect(colors.statusClass).toBe(true);
  expect(colors.statusGradient).toContain('linear-gradient');
  expect(colors.statusIcon).toBe(true);
  if(colors.icon)expect(colors.icon[0]).toBe(colors.icon[1]);
  if(colors.mobile)expect(colors.mobile[0]).toBe(colors.mobile[1]);
 }
 expect(requests).toEqual([]);
 gate=true;await page.reload();await expect(row('QA-PAID-NOW')).toHaveCount(1);await expect.poll(()=>requests.length).toBeGreaterThan(0);await expect(toggle).toBeHidden();
 receipt='fresh';await page.reload();
 await expect(toggle).toBeVisible();
 await expect(row('QA-PAID-NOW')).toHaveCount(0);await expect(row('QA-PAID-BEFORE')).toHaveCount(0);
 await expect(row('QA-UNPAID')).toHaveCount(1);await expect(row('QA-NEEDS-DATE')).toHaveCount(1);
 await expect(currentLabel).toContainText('0 / 1');
 expect(JSON.parse((await table.getAttribute('data-selection-ids'))||'[]').sort()).toEqual(['QA-NEEDS-DATE','QA-UNPAID']);
 const paidCard=page.locator('.weekly-summary [data-filter="paid"]'),allCard=page.locator('.weekly-summary [data-filter="all"]');
 const tools=page.locator('#dashboard-tools-toggle'),reviewOnly=page.locator('[data-filter-unconfirmed]');
 if(!await reviewOnly.isVisible())await tools.click();
 await reviewOnly.click();
 await expect(reviewOnly).toHaveAttribute('aria-pressed','true');
 await paidCard.click();
 await expect(paidCard).toHaveAttribute('aria-pressed','true');
 await expect(reviewOnly).toHaveAttribute('aria-pressed','false');
 await expect(toggle).toBeHidden();
 await expect(row('QA-PAID-BEFORE')).toHaveCount(1);await expect(row('QA-PAID-NOW')).toHaveCount(1);
 await expect(row('QA-UNPAID')).toHaveCount(0);
 await expect(row('QA-PAID-NOW').locator('[data-entry],[data-inline-name]')).toHaveCount(0);
 await allCard.click();await expect(row('QA-PAID-NOW')).toHaveCount(0);await expect(toggle).toBeVisible();
 const scope=page.locator('#app');
 const reportBefore=await scope.getAttribute('data-rendered-report');
 const header=page.locator('#institutional-scope');
 const yearBefore=await header.locator('select#year').inputValue(),fundingBefore=await header.locator('select#funding-select').inputValue();
 await page.evaluate(()=>document.addEventListener('change',event=>{
  if((event.target as Element).id!=='dashboard-stage')return;
  const node=document.documentElement;
  node.dataset.weeklyStatusChanges=String(Number(node.dataset.weeklyStatusChanges||0)+1);
 },true));
 const status=page.locator('#registry-filter-stage-trigger');
 if(!await status.isVisible())await tools.click();
 const paidSearch=page.locator('#search');
 await expect(row('QA-UNPAID')).toHaveCount(1);
 await paidSearch.fill('QA-PAID-NOW');
 // Wait for the debounced search render before opening a picker in the rebuilt drawer.
 await expect(row('QA-UNPAID')).toHaveCount(0);
 if(hasTouch)await status.tap();else await status.click();
 await page.locator('#registry-filter-stage-search').fill('เบิกจ่ายแล้ว');
 const paidOption=page.locator('#registry-filter-stage-list').getByRole('option',{name:'เบิกจ่ายแล้ว',exact:true});
 if(hasTouch)await paidOption.tap();else await paidOption.click();
 await expect(page.locator('#dashboard-stage')).toHaveValue('paid');
 await expect(page.locator('#weekly-status:visible, #category-filter:visible')).toHaveCount(0);
 await expect(page.locator('#registry-filter-budget-trigger')).toHaveCount(1);
 await expect(page.locator('#registry-filter-category-trigger')).toHaveCount(1);
 await expect(page.locator('html')).toHaveAttribute('data-weekly-status-changes','1');
 await expect(scope).toHaveAttribute('data-rendered-report',reportBefore!);
 await expect(header.locator('select#year')).toHaveValue(yearBefore);
 await expect(header.locator('select#funding-select')).toHaveValue(fundingBefore);
 await expect(paidSearch).toHaveValue('QA-PAID-NOW');
 await expect(row('QA-PAID-NOW')).toHaveCount(1);await expect(row('QA-PAID-BEFORE')).toHaveCount(0);
 await allCard.click();await expect(row('QA-PAID-NOW')).toHaveCount(0);
 await paidSearch.fill('');await expect(row('QA-UNPAID')).toHaveCount(1);
 expect(saves).toEqual([]);expect(disallowed).toEqual([]);
 await toggle.click();
 await expect(row('QA-PAID-NOW')).toHaveCount(1);await expect(row('QA-PAID-BEFORE')).toHaveCount(1);
 await expect(row('QA-PAID-NOW').locator('[data-entry],[data-inline-name]')).toHaveCount(0);
 await expect(row('QA-PAID-NOW').locator('[data-row-details]')).toHaveCount(1);
 await expect(row('QA-UNPAID').locator('[data-entry]')).not.toHaveCount(0);
 const search=page.locator('#search');
 await search.fill('QA-PAID-NOW');
 await expect(row('QA-PAID-BEFORE')).toHaveCount(0);
 const paidProof=row('QA-PAID-NOW').locator('[data-paid-carry-row]');
 await expect.poll(()=>paidProof.evaluate(el=>el.hasAttribute('hidden'))).toBe(false);
 await expect(paidProof).toBeVisible();
 await expect(paidProof).toHaveText('ไม่ต้องยืนยันซ้ำ');
 await expect(paidProof).not.toHaveClass(/\bpill\b/);
 await expect(row('QA-PAID-NOW').locator('.pn-weekly-contract-id .pill:visible')).toHaveText(['เบิกจ่ายแล้ว']);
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

 // A normal note keystroke restores fallback rows, preserves the edit and requests no proof until save.
 receipt='fresh';
 await page.locator('#report-select').selectOption(current.id);
 await expect(currentLabel).toBeVisible();
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect(toggle).toBeVisible();
 const editNote=row('QA-UNPAID').locator('[data-entry="note"]');
 const baseNote=await editNote.inputValue(),localReads=requests.length;
 await editNote.press('F2');
 await editNote.evaluate((input:HTMLInputElement)=>input.setSelectionRange(2,2));
 await page.keyboard.insertText('X');
 await expect(row('QA-PAID-NOW')).toHaveCount(1);
 await expect(editNote).toBeFocused();
 expect(await editNote.evaluate((input:HTMLInputElement)=>input.selectionStart)).toBe(3);
 await expect(editNote).toHaveValue(baseNote.slice(0,2)+'X'+baseNote.slice(2));
 await expect(toggle).toBeHidden();
 expect(requests.length).toBe(localReads);
 expect(saves).toEqual([]);
 // One character, followed immediately by blur, still saves once even though its old input was replaced.
 await editNote.press('Tab');
 await expect.poll(()=>saves.length).toBe(1);
 expect(saves[0].entry.note).toBe(baseNote.slice(0,2)+'X'+baseNote.slice(2));
 await expect(toggle).toBeVisible();
 await expect(row('QA-PAID-NOW')).toHaveCount(0);
 expect(requests.filter(r=>r===8)).toHaveLength(1);

 // Both supported editors keep typed numbers local until the user commits.
 await toggle.click();
 await expect(row('QA-PAID-NOW')).toHaveCount(1);
 const inlinePlan=row('QA-UNPAID').locator('[data-entry="plan"]');
 const mobile=await page.evaluate(()=>matchMedia('(max-width: 640px)').matches);
 await expect(inlinePlan).not.toBeEditable();
 if(mobile)await inlinePlan.tap();else await inlinePlan.press('F2');
 await expect(inlinePlan).toBeEditable();
 const planReads=requests.length,planNode=await inlinePlan.elementHandle();
 await inlinePlan.fill('88');await expect(inlinePlan).toHaveValue('88');
 expect(await planNode?.evaluate(node=>node===document.activeElement&&node.isConnected)).toBe(true);
 expect(requests.length).toBe(planReads);
 expect(saves).toHaveLength(1);
 await inlinePlan.press('Enter');
 await expect.poll(()=>saves.length).toBe(2);
 expect(saves[1].entry.plan).toBe(88);
 await expect(toggle).toBeVisible();
 await expect(toggle).toHaveAttribute('aria-pressed','true');
 await expect(row('QA-PAID-NOW')).toHaveCount(1);
 await expect.poll(()=>requests.filter(r=>r===9)).toHaveLength(1);
 await toggle.click();
 await expect(row('QA-PAID-NOW')).toHaveCount(0);

 // Cancelling keeps the prior proof at the same revision and sends no mutation.
 const cancelReads=requests.length;
 await editNote.press('F2');
 await editNote.evaluate((input:HTMLInputElement)=>input.setSelectionRange(0,0));
 await page.keyboard.insertText('Q');
 await expect(row('QA-PAID-NOW')).toHaveCount(1);
 await expect(editNote).toBeFocused();
 expect(await editNote.evaluate((input:HTMLInputElement)=>input.selectionStart)).toBe(1);
 await editNote.press('Escape');
 await expect(toggle).toBeVisible();
 await expect(row('QA-PAID-NOW')).toHaveCount(0);
 await expect(editNote).toHaveValue(saves[0].entry.note);
 expect(saves).toHaveLength(2);
 expect(requests.length).toBe(cancelReads);

 // A proof refresh already in flight must not discard an unsaved edit made while waiting.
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
 expect(saves).toHaveLength(2);
 expect(disallowed).toEqual([]);
});
