import {expect,test,type Locator} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
async function readFormContrast(form:Locator, selector:string){
 return form.evaluate((root,selector)=>{
  const context=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!;
  const channels=(value:string)=>{
   context.clearRect(0,0,1,1);
   context.fillStyle=value;
   context.fillRect(0,0,1,1);
   return Array.from(context.getImageData(0,0,1,1).data);
  };
  const over=(foreground:number[],background:number[])=>{
   const a=foreground[3]/255;
   return background.slice(0,3).map((n,i)=>foreground[i]*a+n*(1-a));
  };
  const light=(rgb:number[])=>rgb.reduce((total,value,i)=>{
   const v=value/255;
   return total+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },0);
  return Array.from(root.querySelectorAll<HTMLElement>(selector))
   .filter(node=>node.getClientRects().length&&!node.matches(':disabled,[aria-disabled="true"]'))
   .map(node=>{
    const stack=[];
    for(let el:HTMLElement|null=node;el;el=el.parentElement)stack.unshift(channels(getComputedStyle(el).backgroundColor));
    const surface=stack.reduce((base,layer)=>over(layer,base),[255,255,255]);
    const ink=over(channels(getComputedStyle(node).color),surface);
    const [dark,bright]=[light(ink),light(surface)].sort((a,b)=>a-b);
    return {element:node.id||node.getAttribute('name')||node.tagName,ratio:(bright+.05)/(dark+.05),surfaceLight:light(surface)};
   });
 },selector);
}

const project={id:'QA-C',year:2569,funding:'DOH',contract:'QA-001/2569',title:'Example contract',
 start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,extensions:[]};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[project],contractors:[],
 years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-route',route_code:'0042',official_name:'QA Road',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'QA Section',province_name:'ปัตตานี',
 km_start_m:10000,km_end_m:12000,is_active:true};
const segment={id:'qa-pavement',section_id:section.id,km_start_m:10000,km_end_m:11000,
 survey_year:2569,surface_type:'AC.',width_m:7,side:'both',is_active:true};

test.use({serviceWorkers:'block',reducedMotion:'reduce'});
for(const mode of ['light','dark']){
 test('shared modal forms keep paired colors in '+mode,async({page},info)=>{
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
  const mutations:string[]=[];
  await page.route('**/*',req=>{
   const u=new URL(req.request().url());
   if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
   if(!u.hostname.endsWith('.supabase.co'))return req.abort();
   const rpc=u.pathname.split('/').at(-1)??'';
   if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
   if(rpc==='pn2_load_branding')return req.fulfill({json:{}});
   if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[section],audit:[]}});
   if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
   if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=req.request().postDataJSON();
   return req.fulfill({json:{kind,section_id:section_id??null,segments:kind==='pavement'&&(!section_id||section_id===segment.section_id)?[segment]:[]}});
  }
   if(/upsert|save|patch|archive|delete|apply|authorize|update/.test(rpc))mutations.push(rpc);
   return req.abort();
  });
  await page.goto('/projects');
  await page.locator('[data-action="new-project"]').filter({visible:true}).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  const contract=page.locator('#modal[open] #contract-form');
  await expect(contract).toBeVisible();
  const contractSelector='h3,.field>span,input[type=text],input[type=number],select,textarea';
  const pavementSelector='.pn-pav-form-section h3,.pn-pav-form-section .hint,.pn-pav-form-section summary,.pn-pav-totals .sub,.pn-pav-totals output,.pn-pav-form-section label,.pn-pav-form-section input:not([type=hidden]),.pn-pav-form-section select,.pn-pav-form-section textarea';
  const check=async (form:Locator,selector:string)=>{
   const samples=await readFormContrast(form,selector);
   expect(samples.length).toBeGreaterThanOrEqual(9);
   for(const {element,ratio,surfaceLight} of samples){
    expect(ratio,element+' foreground contrast').toBeGreaterThanOrEqual(4.5);
    if(mode==='dark')expect(surfaceLight,element+' surface brightness').toBeLessThan(.5);
   }
  };
  const classification=contract.locator('.registry-classification');
  const paired=await classification.evaluate(node=>{
   const probe=document.createElement('span');
   probe.style.backgroundColor='var(--bg-elevated)';
   probe.style.color='var(--text-primary)';
   node.append(probe);
   const panel=getComputedStyle(node),theme=getComputedStyle(probe);
   const result=[panel.backgroundColor===theme.backgroundColor,panel.color===theme.color];
   probe.remove();
   return result;
  });
  expect(paired).toEqual([true,true]);
  await check(contract,contractSelector);
  await page.locator('#modal[open] [data-cancel-contract]').click();
  await expect(contract).toBeHidden();
  await page.goto('/highways');
  await page.locator('[data-hw-tab="pavement"]').click();
  const tablet=page.locator('[data-hw-mobile-pane=table]');
  if(await tablet.isVisible())await tablet.click();
  const pavementActions=page.locator('[data-hw-detail-pavement]').first();
  const manage=page.locator('[data-highway-table-manage]');
  if(await manage.count()){
   await expect(pavementActions).toBeHidden();
   await manage.click();
  }
  await pavementActions.click();
  await page.locator('#pn-pavement-detail [data-pav-detail-edit]').click();
  const pavement=page.locator('#pn-roadnet-pavement-form');
  await expect(pavement).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  await check(pavement,pavementSelector);
  if(mode==='dark'&&info.project.name==='mobile-390'){
   const injected=await page.addStyleTag({content:'body #pn-roadnet-pavement-form .pn-pav-form-section {background:#fff!important}'});
   const broken=await readFormContrast(pavement,pavementSelector);
   expect(broken.some(({ratio,surfaceLight})=>ratio<4.5&&surfaceLight>.5)).toBe(true);
   await injected.evaluate(node=>node.remove());
   await check(pavement,pavementSelector);
  }
  expect(mutations).toEqual([]);
 });
}
