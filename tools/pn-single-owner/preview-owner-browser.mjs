import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {chromium} from 'playwright';

const root=await realpath(process.argv[2]);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(!path.startsWith('/pn-weekly/'))throw Error('Outside deployed path');
  const asset=path.slice('/pn-weekly'.length);
  const candidate=await realpath(resolve(root,'.'+(['/', '/highways'].includes(asset)?'/index.html':asset)));
  if(!candidate.startsWith(root+sep))throw Error('Outside preview');
  const data=await readFile(candidate);
  res.writeHead(200,{'Content-Type':mime[extname(candidate)]??'application/octet-stream','Cache-Control':'no-store'});
  res.end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise((ok,fail)=>server.listen(0,'127.0.0.1',ok).once('error',fail));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PN_CHROMIUM_PATH||undefined,headless:true});
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const context=await browser.newContext({viewport,hasTouch:viewport.width<500,serviceWorkers:'block'});
  try{
   await context.route('**/*',route=>new URL(route.request().url()).origin===url?route.continue():route.abort());
   const page=await context.newPage();
   const exceptions=[];page.on('pageerror',error=>exceptions.push(error.message));
   await page.goto(url+'/pn-weekly/highways');
   const owner=page.locator('#pn-owner-preview-link');
   await owner.getByRole('button',{name:'ส่งลิงก์ยืนยัน'}).waitFor();
   // mountOperationalDock removes the temporary slot and moves the actual buttons.
   const actions=page.locator('#app [data-pn-owner-csv]');
   await page.locator('#app[data-screen=highways]').waitFor();
   assert.equal(await actions.count(),0);
   const before=page.locator('main').getByText('ทะเบียนทางหลวง',{exact:true});
   assert.ok(await before.count()>0);
   await owner.getByRole('textbox').fill('owner@example.invalid');
   await owner.getByRole('button',{name:'ส่งลิงก์ยืนยัน'}).click();
   await Promise.all([
    page.waitForURL(u=>u.pathname==='/pn-weekly/'),
    owner.getByRole('button',{name:'จำลองเปิดลิงก์อีเมล'}).click(),
   ]);
   await owner.getByText('ยืนยันบัญชีสมมุติแล้ว',{exact:true}).waitFor();
   assert.equal(new URL(page.url()).searchParams.has('code'),false);
   await page.goto(url+'/pn-weekly/highways');
   await owner.getByText('ยืนยันบัญชีสมมุติแล้ว',{exact:true}).waitFor();
   try{await actions.first().waitFor({state:'visible',timeout:10000});}
   catch(error){assert.deepEqual(exceptions,[]);throw error;}
   assert.equal(await actions.count(),1);
   assert.equal(await actions.first().isEnabled(),true);
   await owner.getByRole('button',{name:'ทดสอบบันทึกรายสัปดาห์'}).click();
   await owner.getByText('pn2_save_entry',{exact:true}).waitFor();
   for(const [label,action] of [
    ['ทดสอบบันทึกทะเบียนสายทาง','pn2_highway_upsert_route'],
    ['ทดสอบบันทึกตอนควบคุม','pn2_highway_upsert_control_section'],
    ['ทดสอบปิดใช้งานสายทาง','pn2_highway_toggle_active']
   ]){
    await owner.getByRole('button',{name:label,exact:true}).click();
    await owner.getByText(action,{exact:true}).waitFor();
   }
   await owner.getByRole('button',{name:'ทดสอบตรวจบัญชีผิวทาง'}).click();
   await owner.getByText('บัญชีผิวทาง: ตรวจตัวอย่างแล้ว',{exact:true}).waitFor();
   await owner.getByRole('button',{name:'ออกจากโหมดเจ้าของ'}).click();
   await actions.first().waitFor({state:'detached'});
   assert.equal(await owner.getByRole('button',{name:'ทดสอบบันทึกรายสัปดาห์'}).isDisabled(),true);
   assert.deepEqual(exceptions,[]);
   console.log('PN owner preview passed at '+viewport.width+' pixels');
  }finally{await context.close();}
 }
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
