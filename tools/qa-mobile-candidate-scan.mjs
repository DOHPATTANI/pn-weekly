import {chromium,webkit} from 'playwright';
import {normalizeState, applyWorkCodeCatalog} from '../app.js';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const digest=b=>createHash('sha256').update(b).digest('hex');
const BASE='http://127.0.0.1:4173/';
const tags=['dashboard','weekly','projects','p301','assetHistory','highways','reports','catalog','audit','settings','quality'];
const fund={id:'DOH',name:'กรมทางหลวง'};
const route={id:'QA-route',route_code:'0042',official_name:'สายทางทดสอบ',is_active:true};
const section={id:'QA-section',route_id:route.id,section_code:'0201',section_name:'ช่วงทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};
const asset={id:'QA-ASSET',routeNumber:'0042',controlSection:'0201',sectionName:'ช่วงทดสอบ',contractCount:1};
const project={id:'QA-project-01',year:2569,funding:'DOH',contract:'QA-69/01',title:'ทดสอบข้อความชื่อโครงการยาวสำหรับการจัดรูปแบบบนหน้าจอมือถือ',start:'2026-10-01',end:'2027-03-01',originalEnd:'2027-03-01',duration:151,contractor:'ผู้รับจ้างทดสอบ',contractValue:12345678,workCode:'0077',budgetAccount:'งบทดสอบ',segments:[]};
const reg={...project,id:'QA-contract-01',projectId:project.id,contractorRaw:project.contractor};
const report={id:'QA-report',year:2569,funding:'DOH',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12',title:'สัปดาห์ที่ 1',locked:false,entries:{[project.id]:{plan:25,weekly:15,actual:15,confirmed:false}}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],fundingSources:[fund],projects:[project],contractRegistry:[reg],reports:[report],contractors:[{id:'QA-CTR',name:'ผู้รับจ้างทดสอบ'}],settings:{roadSections:[asset],highwayConfig:{features:{longdoMap:false}}}}));
const rpc=(name,args)=>{
 if(['pn2_load_screen','pn2_load_scope','pn2_load_active_workspace','pn2_load_full_workspace','pn2_load_report_detail'].includes(name))return workspace;
 if(name==='pn2_load_branding') return {};
 if(name==='pn2_highway_list_registry')return {routes:[route],sections:[section],audit:[]};
 if(name==='pn2_highway_list_segments')return {kind:args?.requested_kind,section_id:args?.requested_section_id??null,segments:[]};
 if(name==='pn2_highway_pavement_distance_v1')return {kind:'pavement-distance-v1',segments:[]};
 if(name==='pn2_highway_list_import_batch')return {batch:null,rows:[],batches:[]};
 if(name==='pn2_highway_list_audit')return {audit:[]};
 if(name==='pn2_load_asset_history')return {assets:[asset],asset,years:[2569],fundingSources:[fund],contractRegistry:[reg],unlinkedContracts:0};
 if(['pn2_search_history','pn2_load_history_page'].includes(name))return {rows:[],total:0};
};
const engine=process.argv[2]||'chromium';
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox','--disable-dev-shm-usage']}:{}); 
const widths=process.argv.slice(3).length?process.argv.slice(3).map(Number):[320,375,390,430,768,844];
const caught=[];
const index=await (await fetch(BASE)).text();
const src=index.match(/<script[^>]+src=["']([^"']*app\.js[^"']*)["']/)?.[1];
if(!src) throw new Error('Candidate HTML did not carry app.js');
const appUrl=new URL(src,BASE);
const sha=digest(Buffer.from(await (await fetch(appUrl)).arrayBuffer()));
const expected=digest(await readFile('dist/app.js'));
if(sha!==expected)throw new Error('Candidate app.js differs from built pinned baseline: '+sha+' expected '+expected);
console.error('candidate app digest '+sha);
async function run(width,theme){
 const viewport={width,height:width===844?390:width<=430?844:1024};
 const ctx=await browser.newContext({viewport,screen:viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:'th-TH',timezoneId:'Asia/Bangkok',colorScheme:theme,serviceWorkers:'block'});
 const log={engine,width,height:viewport.height,theme,errors:[],unknown:new Set(),blockedWrites:[],routes:[]};
 await ctx.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode,motion:false,fontSize:16})),theme);
 await ctx.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url()),m=req.method();
  if(u.origin===new URL(BASE).origin&&['GET','HEAD'].includes(m))return r.continue();
  if(u.hostname.endsWith('.supabase.co')){
   const name=u.pathname.split('/').at(-1);let args; try{args=req.postDataJSON()}catch{}
   const result=rpc(name,args);
   if(result!==undefined){if(['pn2_highway_list_registry','pn2_load_asset_history'].includes(name))await new Promise(resolve=>setTimeout(resolve,660));return r.fulfill({json:result});}
   if(!/^pn2_(load|list|search|highway_list)/.test(name))log.blockedWrites.push(name);
   else log.unknown.add(name);
  }
  return r.abort();
 });
 const page=await ctx.newPage();
 page.on('pageerror',err=>log.errors.push(err.message));
 page.setDefaultTimeout(6500);
 await page.goto(BASE,{waitUntil:'domcontentloaded',timeout:25000});
 await page.locator('#app[data-screen="dashboard"]').waitFor({timeout:16000});
 log.app=await page.locator('script[src*="app.js"]').first().getAttribute('src');
 if(new URL(log.app,BASE).href!==appUrl.href)throw new Error('App updated mid-audit');
 for(const tag of tags){
  const r={tag};
  try{
   const drawer=page.locator('#app-sidebar'),menu=page.locator('#mobile-menu');
   await page.waitForFunction(()=>typeof document.querySelector('#app-sidebar button[data-view="dashboard"]')?.onclick==='function');
   await menu.tap();
   await page.waitForFunction(()=>{const d=document.querySelector('#app-sidebar');return d?.classList.contains('open')&&!d.hasAttribute('inert');});
   await drawer.locator('button[data-view="'+tag+'"]').tap();
   await page.locator('#app[data-screen="'+tag+'"]').waitFor();
   await page.waitForFunction(()=>{const d=document.querySelector('#app-sidebar'),m=document.querySelector('#mobile-menu');return d?.hasAttribute('inert')&&d.getAttribute('aria-hidden')==='true'&&m?.getAttribute('aria-expanded')==='false';});
   r.entry='drawer';
   const current=page.locator('#app-sidebar [data-view="'+tag+'"][aria-current="page"]');
   r.current=(await current.count())>0;
   const content=await page.locator('#app').evaluate(async root=>{
    await new Promise(y=>requestAnimationFrame(()=>requestAnimationFrame(y)));
    const doc=document.documentElement,x=doc.clientWidth,y=window.innerHeight;
    const visible=(n)=>{const b=n.getBoundingClientRect(),s=getComputedStyle(n);return b.width>0&&b.height>0&&s.visibility==='visible'&&s.display!=='none'&&!n.closest('[inert], [hidden]');};
    const issues=[...root.querySelectorAll('button,a[href],input,select,textarea')].filter(visible).slice(0,300).map(n=>{
     const b=n.getBoundingClientRect(),s=getComputedStyle(n),anc=n.closest('.table-scroll,.mobile-scroll,.chips,.hw-tabs,[role="tablist"]');
     let scroll=anc&&['auto','scroll'].includes(getComputedStyle(anc).overflowX);
     return {key:n.id||n.getAttribute('data-action')||n.getAttribute('data-hw-action')||n.getAttribute('aria-label')||n.textContent?.trim()?.slice(0,36)||n.tagName,
       x:Math.round(b.x),w:Math.round(b.width),h:Math.round(b.height),
       out:(!scroll&&(b.left<-1||b.right>x+1)),small:b.height<43,
       zoom:/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName)&&parseFloat(s.fontSize)<16&&n.type!=='checkbox'&&n.type!=='radio'};
    });
    return {heading:[...root.querySelectorAll('h1,h2')].filter(visible).map(e=>e.textContent.trim()).slice(0,2),inner:x,
     overflow:Math.max(doc.scrollWidth,document.body.scrollWidth)-x,effective:doc.dataset.uiEffectiveMode,
     defocus:document.activeElement?.closest('[inert]')!==null,
     small:issues.filter(z=>z.small).length,out:issues.filter(z=>z.out).slice(0,4),zoom:issues.filter(z=>z.zoom).slice(0,5)};
   });
   Object.assign(r,content);
  }catch(e){r.failure=e.message.trim().split('\n').slice(0,7).join(' | ');}
  log.routes.push(r);
 }
 await ctx.close();
 log.unknown=[...log.unknown];
 console.log(JSON.stringify(log));return log;
}
for(const width of widths){
 const result=await Promise.allSettled(['light','dark'].map(theme=>run(width,theme)));
 for(const f of result){if(f.status==='rejected'){console.error(engine,width,f.reason.message);caught.push(width);continue;}const log=f.value;if(log.routes.length!==tags.length||log.routes.some(r=>r.failure||r.entry!=='drawer'||!r.current||r.defocus)||log.errors.length||log.blockedWrites.length||log.unknown.length)caught.push(width+':'+log.theme);}
}
await browser.close(); if(caught.length){console.error('Failed drawer contexts '+caught.join(', '));process.exitCode=1;}else console.log('Actual drawer taps passed: '+widths.length*2*tags.length);

