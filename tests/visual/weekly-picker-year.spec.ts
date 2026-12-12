import { expect,test } from '@playwright/test';
import { applyWorkCodeCatalog,normalizeState } from '../../app.js';

const report={id:'QA-52',year:2569,funding:'DOH',title:'สัปดาห์ที่ 52',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',locked:false,entries:{}};
const data=applyWorkCodeCatalog(normalizeState({version:1,years:[2569],projects:[],reports:[report],settings:{}}));
test.use({serviceWorkers:'block'});

for(const width of [320,375])for(const mode of ['light','dark']){
 test('native week picker fits the full Thai date at '+width+' ('+mode+')',async({page},info)=>{
  test.skip(info.project.name!=='mobile-390');
  await page.setViewportSize({width,height:900});
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='127.0.0.1'||u.hostname==='localhost')return route.continue();
   if(u.hostname.endsWith('.supabase.co')&&u.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:data});
   return route.abort();
  });
  await page.goto('/weekly');
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  const select=page.getByRole('combobox',{name:'สัปดาห์รายงาน',exact:true});
  await select.selectOption(report.id);
  await page.evaluate(()=>document.fonts.ready);
  const size=await select.evaluate(node=>{
   const el=node as HTMLSelectElement,style=getComputedStyle(el),rect=el.getBoundingClientRect();
   const canvas=document.createElement('canvas').getContext('2d')!;
   canvas.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
   const text=el.selectedOptions[0].textContent!.trim(), textWidth=canvas.measureText(text).width;
   // Keep the native select's disclosure arrow allowance separate from text.
   const textRoom=el.clientWidth-parseFloat(style.paddingInlineStart)-parseFloat(style.paddingInlineEnd)-20;
   return {text,textWidth,textRoom,height:rect.height,right:rect.right};
  });
  expect(size.text).toBe('สัปดาห์ที่ 52 · 1–7 ธ.ค. 2569');
  expect(size.textRoom).toBeGreaterThanOrEqual(size.textWidth);
  expect(size.height).toBeGreaterThanOrEqual(44);
  expect(size.right).toBeLessThanOrEqual(width);
  await info.attach('week-picker-'+width+'-'+mode,{body:await select.screenshot({animations:'disabled'}),contentType:'image/png'});
 });
}
