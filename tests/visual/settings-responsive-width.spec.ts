import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const state=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'] as const)test('settings cards fill the content frame in '+mode,async({page},info)=>{
 const widths:Record<string,number>={'desktop-reference':1920,'tablet-768':768,'mobile-390':390};
 await page.setViewportSize({width:widths[info.project.name]??390,height:1040});
 await page.addInitScript(m=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode:m,theme:'ocean'})),mode);
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();
  const rpc=u.pathname.split('/').at(-1)||'';
  if(rpc==='pn2_load_screen')return route.fulfill({json:state});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(/patch|save|restore|delete|upsert/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/settings');
 const panels=page.locator('.settings-stack > .card');
 await expect(panels).toHaveCount(3);
 await expect(page.getByRole('heading',{name:/สำรองและกู้คืนข้อมูลขั้นสูง/})).toBeVisible();
 const shape=await panels.evaluateAll(panels=>{
  const app=document.querySelector('#app')!, appBox=app.getBoundingClientRect(), style=getComputedStyle(app),end=appBox.right-parseFloat(style.paddingRight);
  return panels.map(p=>({rightGap:Math.abs(p.getBoundingClientRect().right-end),leaks:p.scrollWidth>p.clientWidth+2}));
 });
 expect(shape.every(x=>x.rightGap<=2&&!x.leaks)).toBe(true);
 await expect(page.locator('#settings-form')).toBeVisible();
 await expect(page).toHaveTitle(/ตั้งค่าระบบ/);
 expect(writes).toEqual([]);
});
