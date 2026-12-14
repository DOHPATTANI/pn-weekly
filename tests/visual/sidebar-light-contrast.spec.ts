import {expect,test} from '@playwright/test';

test.use({serviceWorkers:'block'});

for(const theme of ['emerald','ocean','slate'] as const){
 test('mobile light sidebar uses readable '+theme+' ink and active state',async({page})=>{
  const width=page.viewportSize()?.width??0;
  if(width===390)await page.setViewportSize({width:425,height:822});
  await page.addInitScript(theme=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme,mode:'light',fontSize:16,motion:false})),theme);
  await page.context().route('**/*',req=>{
   const url=new URL(req.request().url());
   return ['127.0.0.1','localhost'].includes(url.hostname) && req.request().method()==='GET' ? req.continue() : req.abort();
  });
  await page.goto('/p301');
  const html=page.locator('html'),drawer=page.locator('#app-sidebar');
  await expect(html).toHaveAttribute('data-ui-effective-mode','light');
  await expect(html).toHaveAttribute('data-ui-theme',theme);
  if(width>850){
   // On desktop the sidebar intentionally retains the dark theme accent surface.
   await expect(drawer).not.toHaveCSS('background-image','none');
   return;
  }
  await page.locator('#mobile-menu').click();
  await expect(drawer).toHaveClass(/\bopen\b/);
  await expect(drawer.locator('[data-view="p301"]')).toHaveClass(/\bactive\b/);
  const evidence=await drawer.evaluate(root=>{
   const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!;
   const px=(v:string)=>{
    ctx.clearRect(0,0,1,1);ctx.fillStyle=v;ctx.fillRect(0,0,1,1);
    return Array.from(ctx.getImageData(0,0,1,1).data);
   };
   const luminance=(rgb:number[])=>rgb.slice(0,3).reduce((sum,n,i)=>{
    const v=n/255;return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
   },0);
   const over=(fg:number[],bg:number[],opacity=1)=>{
    const a=fg[3]*opacity/255;return bg.slice(0,3).map((v,i)=>fg[i]*a+v*(1-a)).concat(255);
   };
   const drawerCSS=getComputedStyle(root),paper=px(drawerCSS.backgroundColor);
   const css=root.querySelector('button.active')!;
   const items=[...root.querySelectorAll('#system-name,.version-label,.nav-caption,.sidebar-toggle,nav button .nav-text,nav button .nav-icon,.sidebar-utility .nav-text')]
    .filter(el=>el.getBoundingClientRect().width && getComputedStyle(el).visibility==='visible')
    .map(el=>{
     let ink=px(getComputedStyle(el).color),surface=paper,opacity=1;
     const path=[];
     for(let n:Element|null=el;n&&n!==root;n=n.parentElement)path.unshift(n);
     for(const n of path){const style=getComputedStyle(n);const alpha=Number(style.opacity);opacity*=alpha;surface=over(px(style.backgroundColor),surface,alpha);}
     const [a,b]=[luminance(over(ink,surface,opacity)),luminance(surface)].sort((a,b)=>a-b);
     return {kind:el.matches('svg,.nav-icon,.sidebar-toggle')?'icon':'text', label:el.id||el.textContent?.trim()||el.parentElement?.textContent?.trim(),ratio:(b+.05)/(a+.05)};
    });
   return {isOpaque:paper[3]===255&&drawerCSS.backgroundImage==='none',activeTint: getComputedStyle(css).backgroundColor!==drawerCSS.backgroundColor,items};
  });
  expect(evidence.isOpaque).toBe(true);
  expect(evidence.activeTint).toBe(true);
  expect(evidence.items.filter(x=>x.kind==='text').length).toBeGreaterThan(8);
  expect(evidence.items.filter(x=>x.kind==='icon').length).toBeGreaterThan(5);
  expect(evidence.items.filter(x=>x.ratio<(x.kind==='text'?4.5:3))).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(drawer).not.toHaveClass(/\bopen\b/);
 });
}
