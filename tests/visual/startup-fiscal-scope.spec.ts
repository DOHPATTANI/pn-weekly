import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const report={id:'scope-week',title:'Scope fixture',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',year:2569,funding:'DOH',locked:true,entries:{},snapshots:{}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2570,2569],reports:[report],loadedScope:{funding:'DOH',year:2569,reportId:report.id},settings:{}}));
test.use({serviceWorkers:'block'});
const scenarios=[
 {route:'weekly',savedYear:2569,expectedYear:2569},
 {route:'projects',savedYear:2569,expectedYear:2569},
 {route:'p301',savedYear:'2569',expectedYear:2569},
 {route:'weekly',savedYear:undefined,expectedYear:null},
 {route:'weekly',savedYear:'not a year',expectedYear:null},
];
for(const {route,savedYear,expectedYear} of scenarios)test(route+' startup forwards selected fiscal year '+expectedYear+' from saved value '+savedYear,async({page})=>{
 await page.addInitScript(year=>localStorage.setItem('pn-weekly-filters',JSON.stringify({funding:'DOH',year})),savedYear);
 const startup:unknown[]=[];const writes:string[]=[];
 await page.route('**/*',req=>{
  const u=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
  if(!u.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=u.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen'){startup.push(req.request().postDataJSON());return req.fulfill({json:workspace});}
  if(rpc==='pn2_load_branding'||rpc==='pn2_record_activity')return req.fulfill({json:null});
  if(!/^pn2_(load|list|search)/.test(rpc))writes.push(rpc);
  return req.abort();
 });
 await page.goto('/'+route);
 await expect(page.locator('#app')).toHaveAttribute('data-screen',route);
 expect(startup).toEqual([{requested_funding:'DOH',requested_year:expectedYear,requested_report:null}]);
 expect(writes).toEqual([]);
});
