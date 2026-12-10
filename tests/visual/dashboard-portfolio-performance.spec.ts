import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const items=[
 {id:'qa-done',contract:'สัญญาทดสอบ A',title:'ผิวทางสำเร็จ',plan:100,actual:100},
 {id:'qa-expired',contract:'สัญญาทดสอบ B',title:'พื้นที่ล่าช้า',plan:50,actual:0,end:'2026-11-30'},
 {id:'qa-ahead',contract:'สัญญาทดสอบ C',title:'พื้นที่เร็วกว่าแผน',plan:10,actual:30}
];
const projects=items.map(x=>({id:x.id,contract:x.contract,title:x.title,year:2569,funding:'DOH',
 start:'2026-10-01',end:x.end??'2027-09-30',amount:1000,duration:365,category:'UNCATEGORIZED',extensions:[],contractor:'ทดสอบ'}));
const entries=Object.fromEntries(items.map(x=>[x.id,{plan:x.plan,actual:x.actual,weekly:0,note:'',
 confirmed:false,payment:x.id==='qa-done'?'เบิกจ่ายแล้ว':'รอส่งมอบงาน'}]));
const report={id:'qa-report',title:'สัปดาห์ที่ 50',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',
 year:2569,funding:'DOH',locked:false,entries};
const data=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects,contractors:[],reports:[report],settings:{}}));

test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('paired overview cards use the same scoped rows and open the existing attention table',async({page},info)=>{
 const widths={'desktop-reference':1440,'tablet-768':768,'mobile-390':375};
 await page.setViewportSize({width:widths[info.project.name],height:920});
 await page.clock.setFixedTime(new Date('2026-12-10T09:00:00+07:00'));
 await page.route('**/*',rt=>{
  const u=new URL(rt.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return rt.continue();
  if(u.hostname.endsWith('.supabase.co')&&u.pathname.endsWith('/pn2_load_screen'))return rt.fulfill({json:data});
  return rt.abort();
 });
 await page.goto('/dashboard');
 const pair=page.locator('.dash-executive-pair');
 const portfolio=pair.getByRole('button',{name:'ความคืบหน้าโครงการ'});
 const performance=pair.getByRole('region',{name:'ผลงานจริงเทียบแผนสะสม'});
 await expect(portfolio.locator('#dash-portfolio-ratio')).toHaveText('33.3%เสร็จ 1 / 3 สัญญา');
 await expect(portfolio.locator('.dash-portfolio-stat svg')).toHaveCount(4);
 await expect(portfolio.locator('.is-attention')).toHaveText('1 ต้องติดตาม 33.3%');
 await expect(portfolio.locator('.is-expired')).toHaveText('1 หมดอายุสัญญา 33.3%');
 await expect(portfolio.locator('.is-done')).toHaveText('1 แล้วเสร็จ 33.3%');
 await expect(portfolio.locator('.is-remaining')).toHaveText('2 คงเหลือ 66.7%');
 await expect(portfolio.locator('.dash-portfolio-ring-done')).toHaveCSS('animation-name','none');
 await expect(performance).toContainText('43.33%');
 await expect(performance).toContainText('53.33%');
 await expect(performance).toContainText('−10.00 จุดเปอร์เซ็นต์');
 await expect(performance).toContainText('ผลงานสะสมต่ำกว่าแผน');
 await expect(performance.getByRole('button')).toHaveCount(0);
 await expect(portfolio).toHaveAccessibleDescription(/เปิดตารางโครงการที่ต้องติดตาม/);
 await expect(portfolio.locator('#dash-portfolio-action')).toHaveCSS('clip-path','inset(50%)');
 await expect(portfolio).toHaveCSS('text-align','right');
 await expect(performance).toHaveCSS('text-align','right');

 const rects=await pair.locator(':scope > *').evaluateAll(nodes=>nodes.map(el=>({y:el.getBoundingClientRect().y,x:el.getBoundingClientRect().x,right:el.getBoundingClientRect().right})));
 expect(rects.every(r=>r.right<=widths[info.project.name]+1)).toBe(true);
 if(info.project.name==='mobile-390'){expect(rects[0].x).toBe(rects[1].x);expect(rects[1].y).toBeGreaterThan(rects[0].y);}else expect(rects[0].y).toBe(rects[1].y);
 await info.attach('paired-overview-'+info.project.name,{body:await pair.screenshot(),contentType:'image/png'});
 const query=page.getByRole('searchbox',{name:'ค้นหาโครงการ',exact:true});
 await query.fill('พื้นที่');
 await expect(portfolio.locator('#dash-portfolio-ratio')).toHaveText('0%เสร็จ 0 / 2 สัญญา');
 await expect(performance).toContainText('−15.00 จุดเปอร์เซ็นต์');
 if(info.project.name==='mobile-390')await portfolio.tap();
 else await portfolio.press('Enter');
 const pending=page.locator('#dashboard-pending-table');
 await expect(pending).toBeFocused();
 await expect(pending.getByText('พื้นที่ล่าช้า',{exact:true})).toBeVisible();
 await expect(pending.getByText('พื้นที่เร็วกว่าแผน',{exact:true})).toHaveCount(0);
 await expect(query).toHaveValue('พื้นที่');
 await query.fill('พื้นที่เร็วกว่าแผน');
 await expect(performance).toContainText('+20.00 จุดเปอร์เซ็นต์');
 await expect(performance).toContainText('ผลงานสะสมสูงกว่าแผน');
 await query.fill('ผิวทางสำเร็จ');
 await expect(performance).toContainText('0.00 จุดเปอร์เซ็นต์');
 await expect(performance).toContainText('ผลงานสะสมเท่ากับแผน');
 await query.fill('พื้นที่ล่าช้า');
 await expect(performance).toContainText('0.00%');
 await query.fill('ไม่มีรายการนี้');
 await expect(portfolio.locator('#dash-portfolio-ratio')).toHaveText('—เสร็จ 0 / 0 สัญญา');
 await expect(performance).toContainText('ไม่มีข้อมูลในตัวกรองที่เลือก');
 await expect(performance.locator('.dash-comparison-track i')).toHaveCount(0);
});

test('portfolio animates once; incomplete numbers stay missing instead of becoming fake zero',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference','Motion and the filtered model are viewport-independent.');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:'dark',fontSize:16,motion:true})));
 const missing=structuredClone(data);
 missing.reports[0].entries['qa-ahead'].plan=null;
 await page.route('**/*',rt=>{
  const u=new URL(rt.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return rt.continue();
  if(u.hostname.endsWith('.supabase.co')&&u.pathname.endsWith('/pn2_load_screen'))return rt.fulfill({json:missing});
  return rt.abort();
 });
 await page.goto('/dashboard');
 const portfolio=page.getByRole('button',{name:'ความคืบหน้าโครงการ'});
 const performance=page.getByRole('region',{name:'ผลงานจริงเทียบแผนสะสม'});
 await expect(portfolio.locator('.dash-portfolio-ring-done')).toHaveCSS('animation-name','dash-portfolio-indicate');
 await expect(performance.locator('.dash-comparison-value.is-plan b')).toHaveText('—');
 await expect(performance).toContainText('ข้อมูลผลงานจริงหรือแผนสะสมยังไม่ครบ');
 await expect(performance.locator('.dash-comparison-gap b')).toHaveCount(0);
 await page.getByRole('searchbox',{name:'ค้นหาโครงการ',exact:true}).fill('ผิวทางสำเร็จ');
 await expect(portfolio.locator('#dash-portfolio-ratio')).toHaveText('100%เสร็จ 1 / 1 สัญญา');
 await expect(portfolio.locator('.dash-portfolio-ring-done')).toHaveCSS('animation-name','none');
 await expect(performance.locator('.dash-comparison-value.is-plan b')).toHaveText('100.00%');
});
