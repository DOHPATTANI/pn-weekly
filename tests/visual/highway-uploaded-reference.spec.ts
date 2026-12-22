import {expect,test} from '@playwright/test';

test.use({serviceWorkers:'block'});
test('Noona uploaded comparison stays off, then overlays a saved pavement line without writes',async({page})=>{
 const asset=(key:string)=>'/highway-reference-v1/0042-'+key+'-main.json';
 const outbound=[[101.15,6.70],[101.16,6.71]],inbound=[[101.16,6.72],[101.15,6.71]];
 const requests:string[]=[];
 let releaseFirst!:()=>void;
 const first=new Promise<void>(resolve=>{releaseFirst=resolve;});
 await page.route('**/*',async r=>{
  const url=new URL(r.request().url());
  if(!['127.0.0.1','localhost'].includes(url.hostname))return r.abort();
  if(url.pathname.startsWith('/not-a-tile/'))return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+IQ9sAAAAASUVORK5CYII=','base64')});
  if(url.pathname==='/overlay-test-shell')return r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="th"><head><link rel="stylesheet" href="/styles.css"></head><body></body></html>'});
  if(url.pathname.startsWith('/highway-reference-v1/')){
   requests.push(url.pathname);
   if(url.pathname===asset('0201'))await first;
   return r.fulfill({json:{version:1,routeCode:'0042',sectionCode:url.pathname===asset('0201')?'0201':'0202',kind:'main',outbound,inbound}});
  }
  return r.continue();
 });
 await page.goto('/overlay-test-shell');
 await page.evaluate(async()=>{
  const {showDirectionalLineDialog}=await import('/highway-direction-dialog.js');
  let writes=0;
  Object.assign(window,{qaOverlayWrites:()=>writes,qaOpenOverlay:(sectionCode:string)=>{
   const section={routeCode:'0042',sectionCode,sectionId:'fixture-'+sectionCode,routeId:'fixture-route',label:'Fixture',kmStartM:0,kmEndM:1000};
   const row={id:'row-'+sectionCode,sectionId:section.sectionId,roadKind:'main',lane:'all',kmStartM:100,kmEndM:300,lanesLeft:1,lanesRight:1};
   showDirectionalLineDialog({
    owner:{ownerType:'pavement',ownerId:row.id},pavementSegment:row,sections:[section],
    read:async(scope:unknown)=>({scope:{...(scope as object),sourceId:'fixture',activationRevision:1},status:'ready',revision:4,
      supportsDirectionalLinesV2:true,supportsPavementDirectionSegmentsV1:true,supportsPavementBidirectionalSegmentsV1:true,
      supportsPavementRoadKindIsolationV1:true,roadKind:'main',provenance:'own_pavement_row_baseline',
      hasStoredGeometry:true,canWrite:true,geometry:{type:'LineString',coordinates:[[101.145,6.705],[101.165,6.725]]}}),
    save:()=>{writes++;throw new Error('Unexpected write');},assertCurrent:()=>{},onReadback:()=>{},tileUrl:'/not-a-tile/{z}/{x}/{y}.png'
   });
  }});
 });
 const open=(key:string)=>page.evaluate(k=>(window as any).qaOpenOverlay(k),key);
 await open('0201');
 await expect.poll(()=>requests).toEqual([asset('0201')]);
 await expect(page.locator('dialog[open] [data-pv-layer=uploaded]')).toBeHidden();
 await page.locator('dialog[open] [data-direction-close-top]').click();
 await open('0202');
 await expect.poll(()=>requests).toEqual([asset('0201'),asset('0202')]);
 const dialog=page.locator('dialog[open]'), layers=dialog.locator('[data-pv-layers]'), toggle=layers.locator('[data-pv-layer=uploaded]');
 await expect(dialog.locator('[data-direction-map]')).toHaveAttribute('data-state','ready');
 await layers.locator('summary').click();
 await expect(toggle).toBeVisible();
 await expect(toggle).toHaveAttribute('aria-pressed','false');
 const canvas=dialog.locator('.leaflet-overlay-pane canvas');
 const image=()=>canvas.evaluate((draw:HTMLCanvasElement)=>draw.toDataURL());
 await expect(canvas).toBeVisible();
 const before=await image();
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-pressed','true');
 await expect.poll(image).not.toBe(before);
 const painted=await image();
 const oldResponse=page.waitForResponse(response=>new URL(response.url()).pathname===asset('0201'));
 releaseFirst();
 await oldResponse;
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 expect(await image()).toBe(painted);
 await toggle.click();
 await expect.poll(image).toBe(before);
 expect(await page.evaluate(()=>(window as any).qaOverlayWrites())).toBe(0);
});
