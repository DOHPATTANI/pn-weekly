import {expect,test,type Locator} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const year=2569;
const projects=Array.from({length:5},(_,i)=>({id:'QA-PIN-'+i,contract:'QA '+(i+1)+'/2569',year,funding:'DOH',title:'Synthetic title for an intentionally wide weekly row '+i,start:'2026-06-01',end:'2026-12-31',duration:213,category:'UNCATEGORIZED',contractor:'QA contractor long name',supervisor:'ชื่อผู้ควบคุมทดสอบแนวนอน '+i,extensions:[]}));
const entry={weekly:10,actual:100,plan:100,deliveryDate:'2026-10-05',acceptanceDate:'2026-10-06',paymentDate:'',payment:'รอเบิกจ่าย',note:'หมายเหตุทดสอบแนวนอน',confirmed:true};
const report={id:'QA-PIN-WK',title:'Synthetic Week',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12',year,funding:'DOH',locked:false,entries:Object.fromEntries(projects.map(p=>[p.id,entry])),snapshots:Object.fromEntries(projects.map(p=>[p.id,p]))};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:8,years:[year],projects,reports:[report],settings:{},loadedScope:{reportId:report.id,funding:'DOH',year,previousEntries:{}}}));

const pinStyles=(pins:Locator)=>pins.evaluateAll(elements=>elements.map(el=>{
 const style=getComputedStyle(el),canvas=document.createElement('canvas'),sample=canvas.getContext('2d')!;
 sample.fillStyle=style.backgroundColor;sample.fillRect(0,0,1,1);
 return {alpha:sample.getImageData(0,0,1,1).data[3],color:style.backgroundColor,left:parseFloat(style.left),position:style.position};
}));
test.use({serviceWorkers:'block',viewport:{width:819,height:900},reducedMotion:'reduce'});
for(const [path,owner,count] of [['weekly','weekly',1],['projects','registry',2]] as const)for(const mode of ['light','dark'] as const)
test(owner+' frozen body cells mask horizontally scrolled content ('+mode+')',async({page})=>{
 const writes:string[]=[];
 await page.addInitScript(m=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:m,fontSize:16,motion:false})),mode);
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()),name=u.pathname.split('/').at(-1)??'';
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.continue();
  if(['pn2_load_screen','pn2_load_scope','pn2_load_workspace','pn2_load_active_workspace','pn2_revalidate_scope'].includes(name))return r.fulfill({json:workspace});
  if(name==='pn2_load_report_detail')return r.fulfill({json:{report,revision:8}});
  if(name==='pn2_load_branding')return r.fulfill({json:{}});
  if(name==='pn2_highway_list_registry')return r.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(/^pn2_/.test(name)&&!/^pn2_(load|highway_list|revalidate)_/.test(name))writes.push(name);
  return r.abort();
 });
 await page.goto('/'+path);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const table=page.locator('table[data-table-owner="'+owner+'"]'),rows=table.locator('tbody tr').filter({hasText:'QA'}),row=rows.first();
 await expect(row.locator('td.identity-column')).toHaveCount(count);
 for(const picking of [false,true]){
  if(picking){
   await page.locator('.selection-toolbar[data-selection-for^="'+owner+':"] [data-selection-mode]').first().click();
   await row.locator('[data-row-selector]').check();
  }
  await row.scrollIntoViewIfNeeded();
  await page.mouse.move(0,0);
  const cells=row.locator('td.identity-column'),pinned=await pinStyles(cells),even=await pinStyles(rows.nth(1).locator('td.identity-column'));
  expect(pinned.every(c=>c.alpha===255&&c.position==='sticky')).toBe(true);
  expect(even.every(c=>c.alpha===255&&c.position==='sticky')).toBe(true);
  expect(pinned[0].left).toBe(picking?44:0);
  if(count===2)expect(pinned[1].left).toBe(pinned[0].left+Math.round(await cells.first().evaluate(el=>el.getBoundingClientRect().width)));
  if(picking){
   const [check]=await pinStyles(row.locator('td').filter({has:page.locator('[data-row-selector]')}));
   expect(check).toMatchObject({alpha:255,position:'sticky',left:0});
   expect(check.color).toBe(pinned[0].color);
  }
  const clip=await row.evaluate(el=>{
   const tr=el as HTMLTableRowElement,wrap=tr.closest('.table-scroll')!,pin=tr.querySelector('td.identity-column')!;
   wrap.scrollLeft=0;const rect=pin.getBoundingClientRect(),max=wrap.scrollWidth-wrap.clientWidth;
   for(const cell of tr.cells){
    if(cell.matches('.identity-column,.management-column')||cell.querySelector('[data-row-selector]'))continue;
    const nodes=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
    while(nodes.nextNode()){
     const text=nodes.currentNode;
     if(!text.textContent?.trim()||text.parentElement?.closest('svg,button,input,select,textarea'))continue;
     const range=document.createRange();range.selectNodeContents(text);const before=range.getBoundingClientRect();
     const shift=Math.round(before.left-rect.left-25);
     if(before.width<=16||!before.height||shift<=8||shift>max)continue;
     const marker=document.createElement('span');marker.dataset.pinProbeText='1';marker.style.color='#ff00ff';text.before(marker);marker.append(text);
     wrap.scrollLeft=shift;
     const p=pin.getBoundingClientRect(),m=marker.getBoundingClientRect(),w=wrap.getBoundingClientRect();
     const x=Math.ceil(Math.max(p.left+3,m.left+1,w.left+2)),y=Math.ceil(Math.max(p.top+2,m.top+1));
     const width=Math.floor(Math.min(p.right-4,m.right-1,w.right-2))-x,height=Math.floor(Math.min(p.bottom-2,m.bottom-1))-y;
     if(width>0&&height>0&&document.elementFromPoint(x+width/2,y+height/2)?.closest('td')===pin&&wrap.scrollLeft>0)return {x,y,width,height};
     marker.replaceWith(...marker.childNodes);wrap.scrollLeft=0;
    }
   }
   return null;
  });
  expect(clip,'a real non-pinned cell must slide under the frozen identity cell').not.toBeNull();
  if(!clip)throw Error('Missing frozen-column overlap evidence');
  await page.mouse.move(clip.x+2,clip.y+2);
  expect((await pinStyles(cells))[0].alpha).toBe(255);
  // Let hover/scroll rasterization settle before comparing identical opaque pixels.
  const settlePaint=()=>page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await settlePaint();
  const withText=await page.screenshot({clip,animations:'disabled'});
  const marker=row.locator('[data-pin-probe-text]');
  await marker.evaluate(el=>el.style.visibility='hidden');
  await settlePaint();
  const withoutText=await page.screenshot({clip,animations:'disabled'});
  expect(withText.equals(withoutText),'underlying row text must not change the pixels of the pinned cell').toBe(true);
  await marker.evaluate(el=>el.replaceWith(...el.childNodes));
 }
 await page.setViewportSize({width:390,height:900});
 await expect(table.locator('td.identity-column')).toHaveCount(0);
 expect(writes).toEqual([]);
});
