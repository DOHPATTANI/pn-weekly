import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {pnOwnerDeviceKeyHash,pnOwnerDeviceNonce,pnOwnerDeviceVerify} from '../../src/owner-device.js';
test.use({serviceWorkers:'block'});
test('pair once on the old URL and save with the existing registry form',async({page})=>{
 const source=(await readFile('app.js','utf8')).replace('const PN_ROADNET_READ_ONLY = false;','const PN_ROADNET_READ_ONLY = true;').replace('const PN_OWNER_DEVICE_ENABLED=false;','const PN_OWNER_DEVICE_ENABLED=true;');
 const data=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
 const routes=[{id:'main-fixture',network_owner_code:'DOH',route_code:'0042',official_name:'สายทดสอบเดิม',is_active:true}];
 const sections=[{id:'sec-fixture',route_id:'main-fixture',section_code:'0201',section_name:'ตอนตัวอย่าง',km_start_m:69000,km_end_m:90000,is_active:true}];
 let key='', issued='', token='', writes=0, opens=0;
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());const n=u.pathname.split('/').at(-1);
  if(['127.0.0.1','localhost'].includes(u.hostname))return u.pathname.endsWith('/app.js')?r.fulfill({body:source,contentType:'text/javascript'}):r.continue();
  if(u.host!=='iiuearxdsbilcpsfzhyp.supabase.co')return r.abort();
  if(n==='pn2_load_screen')return r.fulfill({json:data});
  if(n==='pn2_highway_list_registry')return r.fulfill({json:{routes,sections,audit:[]}});
  if(n==='pn2_highway_list_segments')return r.fulfill({json:{segments:[]}});
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST','access-control-allow-headers':'authorization,content-type'};
  if(!u.pathname.includes('/pn-owner-device/'))return r.fulfill({status:404,json:{}});
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  const body=r.request().postDataJSON();
  if(n==='challenge'){
   if(!key||body.keyHash!==await pnOwnerDeviceKeyHash(key))return r.fulfill({status:403,headers,json:{code:'not_paired'}});
   issued=pnOwnerDeviceNonce();return r.fulfill({headers,json:{nonce:issued}});
  }
  if(n==='session'){
   expect(body.nonce).toBe(issued);
   expect(await pnOwnerDeviceVerify({...body,project:'iiuearxdsbilcpsfzhyp',publicKey:key})).toBe(true);
   opens++;token=pnOwnerDeviceNonce();return r.fulfill({headers,json:{token,expiresIn:600}});
  }
  expect(n).toBe('registry');expect(r.request().headers().authorization).toBe('Bearer '+token);
  expect(body.kind).toBe('route');expect(body.value).toMatchObject({routeCode:'4999',officialName:'ทดสอบบันทึก'});
  writes++;routes.push({id:'new-fixture',network_owner_code:'DOH',route_code:'4999',official_name:'ทดสอบบันทึก',is_active:true});
  return r.fulfill({headers,json:{route:routes.at(-1)}});
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="routes"]').click();
 await expect(page.locator('[data-hw-action="add-route"]')).toHaveCount(0);
 const pending=page.getByRole('button',{name:/เพิ่มสายทาง/});
 await expect(pending).toBeVisible();
 await expect(pending).toBeDisabled();
 await expect(page.getByRole('button',{name:'แก้ไข',exact:true}).first()).toBeDisabled();
 await expect(page.getByRole('button',{name:'ปิดใช้งาน',exact:true}).first()).toBeDisabled();
 expect(writes).toBe(0);
 await page.locator('[data-pn-pair-device]').click();
 await expect(page.locator('[data-pn-owner-code]')).toHaveValue(/^PN1\.[A-Za-z0-9_-]{87}$/);
 key=(await page.locator('[data-pn-owner-code]').inputValue()).slice(4);
 await page.locator('[data-pn-owner-device-check]').click();
 await expect(page.locator('[data-hw-action="add-route"]')).toBeVisible();
 await page.reload();
 await expect(page.locator('[data-hw-tab="routes"]')).toBeVisible();
 await page.locator('[data-hw-tab="routes"]').click();
 await expect(page.locator('[data-hw-action="add-route"]')).toBeVisible();
 expect(opens).toBe(2);expect(new URL(page.url()).hash).toBe('');
 await page.locator('[data-hw-action="add-route"]').click();
 const form=page.locator('#hw-route-form');
 await form.locator('[name="routeCode"]').fill('4999');
 await form.locator('[name="officialName"]').fill('ทดสอบบันทึก');
 await form.getByRole('button',{name:'เพิ่มสายทาง',exact:true}).click();
 await expect(page.getByRole('cell',{name:/^(?:ชื่อสายทางทางการ )?ทดสอบบันทึก$/})).toBeVisible();
 expect(writes).toBe(1);
});
