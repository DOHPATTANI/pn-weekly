import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const change=(kind:string)=>({kind,at:'2026-01-01T00:00:00Z',source:'Synthetic import',changes:[{path:'name',before:null,after:'Synthetic contractor',kind:'added'}]});
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[{id:'QA-review-new',name:'Synthetic review new',dataChange:change('new')},{id:'QA-review-updated',name:'Synthetic review updated',dataChange:change('updated')}]}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('imported review capsules keep compact paint and allocated touch targets ('+mode+')',async({page},info)=>{
 const mobile=info.project.name==='mobile-390';test.skip(!mobile&&info.project.name!=='desktop-reference');
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 const writes:string[]=[];
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();const name=url.pathname.split('/').at(-1)??'';if(name==='pn2_load_screen')return route.fulfill({json:workspace});if(name==='pn2_load_branding')return route.fulfill({json:{}});if(/save|update|delete|archive|apply/i.test(name))writes.push(name);return route.abort();});
 for(const width of mobile?[640,375]:[1440]){
  await page.setViewportSize({width,height:1000});await page.goto('/catalog');await page.locator('[data-catalog-tab="contractors"]').click();
  const badges=page.locator('button[data-review-record]:visible');await expect(badges).toHaveCount(2);
  for(const badge of await badges.all()){
   await badge.scrollIntoViewIfNeeded();const geometry=await badge.evaluate(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el),p=getComputedStyle(el,'::before');return {w:r.width,h:r.height,paint:p.height,bg:s.backgroundImage,pseudoBg:p.backgroundImage,color:s.color,top:el.contains(document.elementFromPoint(r.x+r.width/2,r.top+2)),bottom:el.contains(document.elementFromPoint(r.x+r.width/2,r.bottom-2))};});
   if(mobile){expect(geometry.w).toBeGreaterThanOrEqual(44);expect(geometry.h).toBeGreaterThanOrEqual(44);expect(geometry.paint).toBe('25px');expect(geometry.bg).toBe('none');expect(geometry.pseudoBg).toContain('linear-gradient');expect(geometry.top).toBe(true);expect(geometry.bottom).toBe(true);}
   else{expect(geometry.h).toBeCloseTo(25,0);expect(geometry.bg).toContain('linear-gradient');}
   expect(geometry.color).toBe('rgb(255, 255, 255)');await badge.click();await expect(page.locator('#modal[open]')).toBeVisible();await page.locator('#modal[open]').getByRole('button',{name:'ยกเลิก',exact:true}).click();await expect(page.locator('#modal[open]')).toHaveCount(0);
  }
 }
 expect(writes).toEqual([]);
});
test('feedback entrance never shrinks a coarse pointer dismiss target',async({page},info)=>{
 const mobile=info.project.name==='mobile-390';test.skip(!mobile&&info.project.name!=='desktop-reference');
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();const name=url.pathname.split('/').at(-1)??'';if(name==='pn2_load_screen')return route.fulfill({json:workspace});if(name==='pn2_load_branding')return route.fulfill({json:{}});return route.abort();});
 for(const width of mobile?[640,375]:[1440])for(const motion of ['no-preference','reduce'] as const){
  await page.setViewportSize({width,height:1000});await page.emulateMedia({reducedMotion:motion});await page.goto('/catalog');await page.locator('[data-catalog-tab="contractors"]').click();
  const result=await page.evaluate(async()=>{const url=[...document.querySelectorAll<HTMLScriptElement>('script[src]')].map(s=>s.src).find(s=>s.includes('/app.js'));if(!url)throw new Error('runtime module missing');const runtime=await import(url);runtime.operationFeedback('error',{title:'Synthetic notification'});const host=document.querySelector<HTMLElement>('#operation-feedback')!,button=host.querySelector<HTMLElement>('.feedback-dismiss')!;const animation=host.getAnimations()[0];if(animation){animation.pause();animation.currentTime=0;}const start=button.getBoundingClientRect(),name=getComputedStyle(host).animationName;if(animation)animation.finish();const end=button.getBoundingClientRect();return {name,start:start.height,end:end.height,label:button.getAttribute('aria-label')};});
  expect(result.label).toBe('ปิดการแจ้งเตือน');if(motion==='reduce')expect(result.name).toBe('none');else if(mobile)expect(result.name).toBe('feedback-enter-touch');else expect(result.name).toBe('feedback-enter');if(mobile){expect(result.start).toBeGreaterThanOrEqual(44);expect(result.end).toBeGreaterThanOrEqual(44);}await page.locator('.feedback-dismiss').click();await expect(page.locator('#operation-feedback')).toBeHidden();
 }
});