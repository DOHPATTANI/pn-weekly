
import {createHash} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const people=[
 {id:'QA-COMMITTEE',name:'Synthetic Committee',position:'Inspector',personRoles:['inspection']},
 {id:'QA-SUPERVISION',name:'Synthetic Supervisor',position:'Supervisor',personRoles:['supervision']},
];
const id='QA-DOSSIER',fixture=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],supervisors:people,
 contractRegistry:[{id,contract:'QA-DOSSIER/2569',title:'Synthetic contract dossier',funding:'DOH',year:2569,start:'2026-01-01',end:'2026-12-31',duration:365,personnelAssignments:people.map(p=>({group:p.personRoles[0],personId:p.id,name:p.name,position:p.position,ordinal:1,duty:'ประธาน'}))}],settings:{}}));
test.use({serviceWorkers:'block'});
test('dossier personnel details appear once in each shared Manage column',async({page},info)=>{
 const writes:string[]=[];
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:'dark',fontSize:16,motion:false})));
 const hashes={"app.js":"cb6c0ad9b8012ba47f8a2d759bcb4d6df62e0677","projects-page.js":"3b3fec7ce8f5dc940b12c81c2ac2b1d315cc9c29","styles.css":"68e682a406f65cd1eeb780c9ffc3af21c86c5461"}, seen=new Set<string>();
 await page.addInitScript(()=>{if(location.pathname==='/pn-weekly/')sessionStorage.setItem('pn-spa-redirect','/pn-weekly/projects');});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1)??'';
  if(u.origin==='https://dohpattani.github.io'){
   if(route.request().method()!=='GET'||!u.pathname.startsWith('/pn-weekly/')||u.pathname.endsWith('/seed.json'))return route.abort();
   if(!Object.hasOwn(hashes,rpc))return route.continue();
   const response=await route.fetch(),bytes=await response.body();
   const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
   expect(hash).toBe(hashes[rpc as keyof typeof hashes]);
   seen.add(rpc);return route.fulfill({response,body:bytes});
  }
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return route.fulfill({json:fixture});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(/patch|save|delete|commit/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 await page.goto('https://dohpattani.github.io/pn-weekly/');
 await page.locator('.registry-density [data-selection-mode]').click();
 const detail=page.locator('[data-registry-view="'+id+'"]'),modal=page.locator('#modal[open]');
 await detail.click();
 for(const width of info.project.name==='mobile-390'?[390]:[818,1440]){
  await page.setViewportSize({width,height:900});
  for(const p of people){
   const key=p.personRoles[0];
   const table=modal.locator('table[data-pn-personnel-group="'+key+'"]'),bar=table.locator('xpath=ancestor::div[contains(concat(" ",normalize-space(@class)," ")," table-scroll ")][1]/preceding-sibling::*[1]');
   const manage=bar.locator('[data-selection-mode]'),eye=table.locator('.management-column [data-row-details]');
   await expect(manage).toHaveCount(1);
   await expect(table.locator('td:not(.management-column) [data-row-details]')).toHaveCount(0);
   await expect(eye).toBeHidden();
   await manage.click();
   await expect(eye).toBeVisible();
   await expect(eye.locator('svg')).toBeVisible();
   await expect(table.locator('.management-column button')).toHaveCount(1);
   const gap=await eye.evaluate(el=>{const c=el.closest('td')!,b=c.getBoundingClientRect(),r=el.getBoundingClientRect(),s=getComputedStyle(c);return innerWidth<=640?Math.abs(b.right-parseFloat(s.paddingRight)-r.right):Math.abs((b.left+b.right-r.left-r.right)/2);});
   expect(gap).toBeLessThanOrEqual(2);
   if(width!==1440){
    await eye.click();
    await expect(modal.locator('.row-detail')).toContainText(p.name);
    await modal.locator('[data-row-detail-close]').click();
    await expect(eye).toBeFocused();
   }
   await manage.click();
   await expect(eye).toBeHidden();
  }
 }
 expect(writes).toEqual([]);
 expect([...seen].sort()).toEqual(Object.keys(hashes).sort());
});
