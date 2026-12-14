import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:7,projects:[],contractors:[],years:[2569],reports:[{id:'qa-weekly'}],
 settings:{highwayConfig:{features:{longdoMap:false}}}
}));
const route={id:'qa-route',route_code:'0042',official_name:'QA fixture',is_active:true};
const section={id:'qa-section',route_id:route.id,section_code:'0201',section_name:'QA fixture',
 km_start_m:10000,km_end_m:20000,is_active:true};
const canonical={section_id:section.id,side:'both',km_start_m:10000,km_end_m:12000,is_active:true,
 row_width_left_m:8,row_width_right_m:9};
const hostAnchor=' get zoomToHighwaySection(){return zoomToHighwaySection;}\n});';

for (const deferRow of [false,true]) test('actual app shell Roadnet '+(deferRow?'isolated deferred ROW':'default eager'),async({page,baseURL})=>{
 const origin=new URL(baseURL!).origin;
 const reads:string[]=[];
 const writes:string[]=[];
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url());
  if(url.origin===origin){
   if(deferRow&&url.pathname.endsWith('/app.js')){
    const response=await r.fetch();
    const app=await response.text();
    expect(app.split(hostAnchor).length).toBe(2);
    return r.fulfill({response,body:app.replace(hostAnchor,hostAnchor.replace('});','},{fixtureRowReads:true});'))});
   }
   return r.continue();
  }
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return r.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batches:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const kind=req.postDataJSON().requested_kind;
   reads.push(kind);
   return r.fulfill({json:{kind,section_id:null,segments:[{...canonical,id:'qa-'+kind}]}});
  }
  if(rpc?.startsWith('pn2_load_'))return r.fulfill({json:null});
  writes.push(String(rpc));return r.abort();
 });
 await page.goto(new URL('highways',baseURL!.replace(/\/?$/,'/')).href);
 const show=async(kind:string)=>{
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  const table=page.locator('[data-hw-mobile-pane=table]');
  if(await table.isVisible())await table.click();
  await expect(page.locator('[data-hw-select-'+kind+'="qa-'+kind+'"]')).toBeVisible();
 };
 await show('pavement');
 expect(reads.filter(r=>r==='pavement')).toHaveLength(1);
 expect(reads.filter(r=>r==='row')).toHaveLength(deferRow?0:1);
 await show('row');
 expect(reads).toEqual(['pavement','row']);
 await show('pavement');
 await show('row');
 expect(reads).toEqual(['pavement','row']);
 expect(writes).toEqual([]);
 expect(errors).toEqual([]);
});

test('public page eager baseline captures RPC counts, not business data',async({page})=>{
 test.skip(process.env.PN_ROW_PUBLIC_BASELINE!=='1','Opt in to a guarded read-only visit to production');
 const origin='https://dohpattani.github.io',entry=origin+'/pn-weekly/highways';
 const rpcPath=/^\/rest\/v1\/rpc\/(pn2_(?:load_[a-z0-9_]+|highway_list_(?:registry|segments|import_batch)))$/;
 const segmentOf=(req: import('@playwright/test').Request)=>{
  const url=new URL(req.url());
  if(req.method()!=='POST'||!url.hostname.endsWith('.supabase.co')||rpcPath.exec(url.pathname)?.[1]!=='pn2_highway_list_segments')return null;
  const kind=req.postDataJSON()?.requested_kind;
  return kind==='row'||kind==='pavement'?kind:null;
 };
 const requests:string[]=[], responses:{kind:string,status:number}[]=[], denied:string[]=[];
 const failures:string[]=[];
 page.on('response',res=>{const kind=segmentOf(res.request());if(kind)responses.push({kind,status:res.status()});});
 page.on('requestfailed',req=>{const kind=segmentOf(req);if(kind)failures.push(kind);});
 await page.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url()),method=req.method();
  if(method==='GET'&&u.origin===origin&&u.pathname.startsWith('/pn-weekly/'))return r.continue();
  const rpc=rpcPath.exec(u.pathname)?.[1];
  if(u.hostname.endsWith('.supabase.co')&&rpc&&(method==='OPTIONS'||method==='POST')){
   const kind=segmentOf(req);if(kind)requests.push(kind);
   return r.continue();
  }
  if(u.pathname.includes('/rest/v1/rpc/'))denied.push(method+':'+u.pathname.split('/').at(-1));
  return r.abort();
 });
 try{
  await page.goto(entry,{waitUntil:'domcontentloaded'});
  await expect(page.locator('#app[data-screen="highways"] [data-hw-tab="search"]')).toBeVisible({timeout:20000});
  await expect.poll(()=>responses.filter(x=>x.status>=200&&x.status<300).map(x=>x.kind).sort(),{timeout:18000}).toEqual(['pavement','row']);
  expect(requests.sort()).toEqual(['pavement','row']);
 }finally{
  const app=await page.locator('script[type="module"][src*="app.js"]').first().getAttribute('src',{timeout:3000}).catch(()=>null);
  console.log(JSON.stringify({baseline:'public only',page:new URL(page.url()).pathname,app,requests,responses,failures,denied}));
 }
});
