import { expect, test, devices } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[]
}));
test.use({serviceWorkers:'block',locale:'th-TH',timezoneId:'Asia/Bangkok'});

test('shared date displays only Thai BE text while saving ISO CE',async({browser})=>{
 const context=await browser.newContext({
  ...(browser.browserType().name()==='webkit'?devices['iPhone 13']:devices['Pixel 7']),
  locale:'th-TH',timezoneId:'Asia/Bangkok',serviceWorkers:'block',baseURL:process.env.PLAYWRIGHT_BASE_URL??'http://127.0.0.1:4173',
 });
 try{
  await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
   if(url.hostname==='iiuearxdsbilcpsfzhyp.supabase.co'&&url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
   return route.abort();
  });
  const page=await context.newPage();
  await page.goto('/projects');
  await page.getByRole('button',{name:/เพิ่มสัญญา/}).filter({visible:true}).first().click();
  const dialog=page.getByRole('dialog',{name:'เพิ่มสัญญาใหม่'});
  const field=dialog.locator('.thai-date-field').filter({has:page.locator('input[name=signedAt]')});
  const date=field.locator('input[type=date][data-thai-date]');
  const display=field.locator('.thai-date-text');
  await expect(date).toHaveCount(1);
  await date.fill('2026-07-13');
  await expect(date).toHaveValue('2026-07-13');
  await expect(display).toHaveText('13 กรกฎาคม 2569');
  await date.blur();
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await expect(date).toHaveCSS('color','rgba(0, 0, 0, 0)');
  expect(await date.evaluate(e=>getComputedStyle(e).webkitTextFillColor)).toBe('rgba(0, 0, 0, 0)');
  const before=await field.screenshot({animations:'disabled',scale:'css'});
  const mask=await page.addStyleTag({content:'.thai-date-field > input[type=date][data-thai-date]::-webkit-datetime-edit{visibility:hidden!important;opacity:0!important}'});
  const after=await field.screenshot({animations:'disabled',scale:'css'});
  expect(before.equals(after)).toBe(true);
  await mask.evaluate(e=>e.remove());
  await date.focus();
  await date.press('Enter');
  const picker=page.getByRole('dialog',{name:'เลือกวันที่ พ.ศ.'});
  await expect(picker).toBeVisible();
  await expect(page.locator('[data-pn-calendar-anchor]')).toHaveCount(1);
  await expect(page.locator('[data-pn-calendar-anchor]')).toBeHidden();
  const rightmostDay=picker.locator('.dayContainer .flatpickr-day').nth(6);
  expect(await rightmostDay.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('.flatpickr-calendar')!.getBoundingClientRect();return r.right<=Math.min(innerWidth,p.right)+1;})).toBe(true);

  await page.setViewportSize({width:320,height:700});
  await page.evaluate(()=>{document.documentElement.dataset.uiMode='dark';document.documentElement.dataset.uiEffectiveMode='dark';});
  const measurePaint=()=>picker.evaluate(el=>{
   const rgb=(c:string)=>(c.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
   const lum=(c:string)=>rgb(c).map(v=>{const x=v/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
   const bg=lum(getComputedStyle(el).backgroundColor),btn=lum(getComputedStyle(el.querySelector('.calendar-footer button')!).color);
   const bounds=el.getBoundingClientRect(),day=el.querySelectorAll('.dayContainer .flatpickr-day')[6].getBoundingClientRect();
   return {contrast:(Math.max(bg,btn)+.05)/(Math.min(bg,btn)+.05),dayFits:day.right<=Math.min(innerWidth,bounds.right)+1};
  });
  await expect.poll(async()=>(await measurePaint()).dayFits).toBe(true);
  expect((await measurePaint()).contrast).toBeGreaterThanOrEqual(4.5);
  await picker.getByRole('button',{name:'ล้างวันที่'}).click();
  await expect(date).toHaveValue('');
  await expect(display).toHaveText('เลือกวันที่ (พ.ศ.)');
  await expect(date).toBeFocused();
  await date.click();
  await expect(picker).toBeVisible();
  await picker.locator('.flatpickr-day:not(.prevMonthDay):not(.nextMonthDay):not(.flatpickr-disabled)').first().click();
  await expect(date).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await expect(display).not.toHaveText('เลือกวันที่ (พ.ศ.)');
 }finally{await context.close()}
});
