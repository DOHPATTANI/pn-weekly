import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.PN_PLAYWRIGHT_MODULE??'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const allowed=new Set(['index.html','preview.css','preview.js','src/contract-work-segment.js','src/contract-pavement-coverage.js']);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript'};
const server=createServer(async(req,res)=>{
 const file=req.url==='/'?'index.html':req.url.slice(1);
 if(!allowed.has(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',mime[path.extname(file)]);
 res.end(await readFile(path.join(root,file)));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.PN_CHROMIUM,args:['--no-sandbox']});
try{
 for(const cfg of [{width:320,colorScheme:'dark'},{width:390,colorScheme:'light'},{width:1100,colorScheme:'dark'}]){
  const page=await browser.newPage({viewport:{width:cfg.width,height:950},colorScheme:cfg.colorScheme,hasTouch:cfg.width<500});
  const mutations=[];
  await page.route('**/*',r=>{if(r.request().url().startsWith(base)&&r.request().method()==='GET')return r.continue();mutations.push(r.request().url());return r.abort();});
  await page.goto(base);
  const route=page.getByLabel('สายทางจากทะเบียน'),section=page.getByLabel('ตอนควบคุมจากทะเบียน'),direction=page.getByLabel('ฝั่งที่ทำงาน'),year=page.getByLabel('ปีสำรวจผิวทาง');
  await route.waitFor();assert.ok(await section.isDisabled());
  await route.selectOption('route-a');assert.equal(await section.locator('option').count(),2);
  await section.selectOption('section-a');await year.selectOption('2026');
  assert.equal(await page.getByRole('checkbox').count(),0);
  await direction.selectOption('LT+RT');assert.equal(await page.getByRole('checkbox').count(),4);
  for(const box of await page.getByRole('checkbox').all())await box.check();
  const ui=(await page.locator('.pn-segment-results').innerText()).replace(/\n+/g,'\n');
  assert.match(ui,/ระยะทางจริงของช่วงงาน: 0\.250/);
  assert.match(ui,/ซ้ายทาง\nระยะที่มีข้อมูลผิวทาง: 0\.250\s+กม\.\nระยะทางเทียบ 2 ช่องจราจร: 0\.250/);
  assert.match(ui,/ขวาทาง\nระยะที่มีข้อมูลผิวทาง: 0\.100\s+กม\.\nระยะทางเทียบ 2 ช่องจราจร: 0\.050/);
  assert.match(ui,/ข้อมูลทั้งสองฝั่ง 1 รายการ/);
  assert.equal(await page.locator('.pn-segment-results').getByText('ไม่มีแนวเส้นสำรวจของฝั่งนี้').count(),2);
  await direction.selectOption('LT');assert.equal(await page.getByRole('checkbox').count(),3);
  assert.equal(await page.locator('.pn-segment-results').getByRole('heading',{name:'ขวาทาง'}).count(),0);
  assert.equal(await page.locator('input:checked').count(),0);
  await page.getByLabel('กม. เริ่มต้น').fill('9+999');assert.match(await page.getByRole('status').innerText(),/นอกขอบเขต/);
  await route.selectOption('route-b');assert.equal(await section.inputValue(),'');
  assert.equal(await page.getByRole('checkbox').count(),0);
  assert.deepEqual(mutations,[]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.close();console.log(cfg.width,cfg.colorScheme,'passed');
 }
}finally{await browser.close();server.close();}
