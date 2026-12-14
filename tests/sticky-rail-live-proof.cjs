
const { chromium, request } = require('playwright');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
// Run from the PN Weekly checkout with Playwright available. PN_FIXTURE_APP may
// override app.js, but it must be a local PN Weekly module exporting the fixture normalizers.
const expectHash = { 'app.js':'6f7d7fd78b0fd5395ac7304ef44f88d6648a7ba3', 'styles.css':'c5e187ac5e3d36b76d80ede53f8ea1c541935130' };
const gitBlob=buf=>createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex');
const base=new URL('https://dohpattani.github.io/pn-weekly/');
const proposed=['projects','highways'];
const road={id:'qa-route',route_code:'0042',official_name:'Synthetic route',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'Synthetic control section',province_name:'ปัตตานี',km_start_m:69759,km_end_m:90000,is_active:true};
(async()=>{
 const p={id:'QA-REG',year:2569,funding:'DOH',contract:'QA 01/2569',title:'Synthetic contract fixture',start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',extensions:[]};
 const {applyWorkCodeCatalog,normalizeState}=await import(pathToFileURL(resolve(process.env.PN_FIXTURE_APP || 'app.js')).href);
 const ws=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractors:[],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
 const api=await request.newContext({extraHTTPHeaders:{'Cache-Control':'no-cache'}});
 const hashes={};for(const [asset,expected] of Object.entries(expectHash)){
  const r=await api.get(new URL(asset,base).href);if(!r.ok())throw Error('asset '+asset+' -> '+r.status());
  const actual=gitBlob(await r.body());hashes[asset]=actual;if(actual!==expected)throw Error('release mismatch '+asset+' '+actual);
 }
 await api.dispose();
 console.log(JSON.stringify({hashes}));
 const rpcFixtures = {
  pn2_load_screen:ws,pn2_load_scope:ws,pn2_load_report_detail:ws,pn2_load_branding:{},
  pn2_highway_list_registry:{routes:[road],sections:[section],audit:[]},
  pn2_highway_list_segments:{segments:[]},pn2_highway_list_import_batch:{batch:null,rows:[]}
 };
 const b=await chromium.launch({executablePath:process.env.PN_CHROMIUM||chromium.executablePath(),args:['--no-sandbox']});
 let errors=0;
 try{for(const mode of ['light','dark'])for(const kind of proposed){
  const width=kind==='projects'?523:538,blocked=[],jsonp=[],served={};
  const ctx=await b.newContext({viewport:{width,height:810},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce',locale:'th-TH'});
  await ctx.addInitScript(m=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode:m,theme:'emerald',fontSize:16,motion:false})),mode);
  await ctx.route('**/*',rt=>{const req=rt.request(),u=new URL(req.url()),rpc=u.pathname.split('/').at(-1);
   if(['GET','HEAD'].includes(req.method()) && u.origin===base.origin && u.pathname.startsWith(base.pathname))return rt.continue();
   if(req.method()==='POST' && /[.]supabase[.](co|in)$/.test(u.hostname) && /\/rest\/v1\/rpc\//.test(u.pathname) && Object.hasOwn(rpcFixtures,rpc)){jsonp.push(rpc);return rt.fulfill({json:rpcFixtures[rpc]});}
   if(!['GET','HEAD','OPTIONS'].includes(req.method()))blocked.push([req.method(),rpc]);
   return rt.abort();
  });
  const page=await ctx.newPage();
  page.on('response',async res=>{try{const u=new URL(res.url()),f=u.pathname.split('/').at(-1);if(u.origin===base.origin && Object.hasOwn(expectHash,f))served[f]=gitBlob(await res.body());}catch{}});
  try{
   const pageURL=new URL(kind,base);
   await page.goto(pageURL.href,{waitUntil:'domcontentloaded',timeout:20000});
   await page.waitForFunction(m=>document.documentElement.dataset.uiEffectiveMode===m,mode,{timeout:15000});
   const dialog=page.locator('#modal[open]');
   let target,rail,close;
   if(kind==='projects'){
    await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click({timeout:8000});
    await page.locator('[data-registry-edit]').first().click({timeout:8000});
    target=dialog.getByRole('heading',{name:'ความก้าวหน้าและการส่งมอบ'});
    rail=dialog.getByRole('navigation',{name:'ข้ามไปยังหมวดข้อมูล'});
    close=dialog.locator('[data-cancel-contract]');
   }else{
    await page.locator('[data-hw-tab="pavement"]').click({timeout:8000});
    await page.locator('[data-hw-add-pavement-entry]').click({timeout:8000});
    await dialog.locator('[name=sectionId]').selectOption(section.id,{timeout:8000});
    target=dialog.locator('[name=km_start_m]');
    rail=dialog.getByRole('navigation',{name:'ไปยังหัวข้อบัญชีผิวทาง'});
    close=dialog.locator('[data-pav-close]');
    if(await target.inputValue({timeout:8000})!=='69+759'||await dialog.locator('[name=km_end_m]').inputValue({timeout:8000})!=='90+000')throw Error('synthetic bounds unavailable');
   }
   await rail.waitFor({state:'visible',timeout:8000});
   const proof=await target.evaluate(n=>{
    const d=n.closest('dialog'),body=d.querySelector('.dialog-body'),header=d.querySelector('.dialog-head'),rail=d.querySelector('.form-section-rail');
    body.scrollTop+=n.getBoundingClientRect().top-body.getBoundingClientRect().top;
    const rect=rail.getBoundingClientRect(),head=header.getBoundingClientRect().bottom;
    const covered=[1,3,6,9,12].every(dy=>rail.contains(document.elementFromPoint(rect.left+20,head+dy)));
    return {gap:rect.top-head,covered,scroll:body.scrollTop,columns:new Set([...rail.children].map(c=>Math.round(c.getBoundingClientRect().top))).size,color:getComputedStyle(rail).backgroundColor};
   });
   if(Math.abs(proof.gap)>1||!proof.covered||proof.scroll<=20||proof.columns!==1||proof.color==='rgba(0, 0, 0, 0)')throw Error('seam geometry failed '+JSON.stringify(proof));
   await rail.getByRole('button').last().click({timeout:8000});
   await close.click({timeout:8000});
   await dialog.waitFor({state:'hidden',timeout:8000});
   if(blocked.length)throw Error('unexpected requests blocked '+JSON.stringify(blocked));
   if(Object.keys(expectHash).some(k=>served[k]!==expectHash[k]))throw Error('actual browser loaded unequal asset');
   console.log(JSON.stringify({width,mode,kind,proof,fixtureCalls:[...new Set(jsonp)],blocked}));
  }catch(e){errors++;console.log(JSON.stringify({width,mode,kind,failure:String(e.message).split('\n')[0],blocked}));}finally{await ctx.close();}
 }}finally{await b.close();}
 if(errors)process.exitCode=1;
})().catch(e=>{console.error(String(e.message).split('\n')[0]);process.exitCode=1;});

