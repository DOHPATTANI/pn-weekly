import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const year=2569;
const kept={id:'sync-kept',contract:'SYNC-KEEP',title:'Kept fixture',year,funding:'DOH',
 start:'2026-01-01',end:'2026-12-31',duration:365,amount:10,category:'UNCATEGORIZED',extensions:[]};
const report={id:'sync-week',title:'Sync fixture',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',
 year,funding:'DOH',locked:true,entries:{[kept.id]:{plan:90,actual:90,weekly:0,note:'original note'}},snapshots:{[kept.id]:kept}};
test.use({serviceWorkers:'block'});
test('weekly sync command uses current report detail and leaves a complete registry unwritten',async({page})=>{
 const s=applyWorkCodeCatalog(normalizeState({version:1,revision:11,years:[year],projects:[kept],reports:[report],contractors:[],settings:{}}));
 const writes:string[]=[];let reads=0;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1)||'';
  if(u.hostname==='127.0.0.1')return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  if(['pn2_load_screen','pn2_load_scope','pn2_load_workspace','pn2_load_active_workspace'].includes(rpc)){reads++;return route.fulfill({json:s});}
  if(rpc==='pn2_load_report_detail')return route.fulfill({json:{report,revision:11}});
  if(rpc==='pn2_load_branding'||rpc==='pn2_record_activity')return route.fulfill({json:null});
  if(rpc.startsWith('pn2_highway_list_'))return route.fulfill({json:{routes:[],sections:[],segments:[],batches:[]}});
  writes.push(rpc);return route.abort();
 });
 await page.goto('/weekly');
 await expect(page.locator('#report-select')).toHaveValue(report.id);
 const sync=page.locator('#weekly-registry-sync');
 await expect(sync).toHaveText('ซิงก์จากทะเบียนสัญญา');
 if(!await sync.isVisible()){
  const menu=sync.locator('xpath=ancestor::details[1]');
  await menu.locator('summary').click();
 }
 const before=reads;
 await sync.click();
 await expect(page.locator('#modal[open]')).toContainText('สัญญาจากทะเบียนครบแล้ว');
 expect(reads).toBeGreaterThan(before);
 expect(writes).toEqual([]);
});
