import {expect,test} from '@playwright/test';
import {normalizeState,applyWorkCodeCatalog} from '../../app.js';

const fixture=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'] as const)test('dashboard visual hierarchy and fit '+mode,async({page},info)=>{
 const width=info.project.name==='mobile-390'?390:info.project.name==='tablet-768'?768:1440;
 await page.setViewportSize({width,height:900});
 const unexpected:string[]=[];
 await page.addInitScript(value=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:value,fontSize:16,motion:false})),mode);
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1)??'';
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return route.fulfill({json:fixture});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  unexpected.push(rpc);return route.abort();
 });
 await page.goto('/dashboard');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const cards=page.locator('#app[data-screen="dashboard"] .dash-executive-metrics > .dash-exec-kpi');
 await expect(cards).toHaveCount(4);
 await expect(cards.locator(':scope > .pn-metric-copy > .pn-metric-masthead')).toHaveCount(4);
 await expect(cards.locator(':scope > .pn-metric-copy > .pn-metric-masthead .pn-metric-value > .v')).toHaveCount(4);
 await expect(cards.locator('.pn-metric-actions, .premium-link')).toHaveCount(0);
 await expect(cards.locator('xpath=self::button[@title]')).toHaveCount(4);
 await expect(cards.locator('.dash-exec-icon svg')).toHaveCount(4);
 await expect(cards.locator('.kpi-label')).toHaveText(['โครงการทั้งหมด','เบิกจ่ายงบประมาณ','ความคืบหน้าสะสม','โครงการที่ต้องติดตาม']);
 const geometry=await cards.evaluateAll(nodes=>nodes.map(node=>{
  const card=node.getBoundingClientRect(),label=node.querySelector<HTMLElement>('.kpi-label')!,icon=node.querySelector<HTMLElement>('.dash-exec-icon')!;
  const value=node.querySelector<HTMLElement>('.v b')!,box=icon.getBoundingClientRect();
  const text=document.createRange();text.selectNodeContents(label);
  return {height:card.height,icon:box.width>=24&&box.right<=card.right&&box.left>=card.left&&box.top>=card.top,
   titleFits:[...text.getClientRects()].every((r,_,all)=>r.left>=label.getBoundingClientRect().left-1&&r.right<=label.getBoundingClientRect().right+1&&Math.abs(r.top-all[0].top)<2),
   dataAlign:getComputedStyle(value.parentElement!).textAlign,
   hierarchy:parseFloat(getComputedStyle(value).fontSize)>parseFloat(getComputedStyle(label).fontSize),
   gap:getComputedStyle(node.querySelector('.v282-kpi-copy')!).rowGap,
   paint:getComputedStyle(node).backgroundImage,fit:node.scrollWidth<=node.clientWidth+1};
 }));
 expect(geometry.every(x=>x.height>=44&&x.icon&&x.titleFits&&['end','right'].includes(x.dataAlign)&&x.hierarchy&&x.gap==='5px'&&x.paint.startsWith('linear-gradient(')&&x.fit)).toBe(true);
 const panels=page.locator('.pn-overview-pair .pn-overview-panel');
 await expect(panels).toHaveCount(2);
 expect(await panels.evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).backgroundImage.startsWith('linear-gradient(')))).toBe(true);
 await expect(panels.locator('.pn-overview-head').first()).toHaveCSS('border-bottom-width','1px');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 expect(unexpected).toEqual([]);
});
