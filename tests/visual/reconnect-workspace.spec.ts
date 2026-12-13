import {test,expect} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const year=2569, report={id:'reconnect-week',title:'ทดสอบสัปดาห์',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',funding:'DOH',year,locked:true,entries:{},snapshots:{}};
function workspace(revision:number,systemName:string){
 const s=applyWorkCodeCatalog(normalizeState({version:1,revision,years:[year],projects:[],reports:[report],contractors:[],settings:{systemName,highwayConfig:{features:{longdoMap:false}}}}));
 return {...s,loadedScope:{funding:'DOH',year,reportId:report.id,previousEntries:{}}};
}
test.use({serviceWorkers:'block'});
test('reconnecting refreshes the same workspace without an automatic write',async({page,context})=>{
 let current=workspace(11,'รุ่นเดิมทดสอบ'),reads=0;
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const req=route.request(),u=new URL(req.url()),name=u.pathname.split('/').at(-1)||'';
  if(u.hostname==='127.0.0.1')return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  if(name==='pn2_load_screen'){reads++;return route.fulfill({json:current});}
  if(name==='pn2_load_branding')return route.fulfill({json:null});
  if(name==='pn2_load_report_detail')return route.fulfill({json:{report,revision:current.revision}});
  if(req.method()==='POST')writes.push(name);
  return route.abort();
 });
 await page.goto('/');
 await expect(page.locator('#system-name')).toHaveText('รุ่นเดิมทดสอบ');
 await context.setOffline(true);
 await expect.poll(()=>page.evaluate(()=>navigator.onLine)).toBe(false);
 current=workspace(12,'รุ่นใหม่ทดสอบ');
 const before=reads;
 await context.setOffline(false);
 await expect(page.locator('#system-name')).toHaveText('รุ่นใหม่ทดสอบ');
 expect(reads-before).toBe(1);
 expect(writes).toEqual([]);
});
