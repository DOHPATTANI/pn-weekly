import { expect,test } from '@playwright/test';
import { applyWorkCodeCatalog,normalizeState,segmentsFromForm,validateNewContractSegmentLinks } from '../../app.js';
const contract={id:'qa-contract',year:2569,funding:'DOH',contract:'QA-1/2569',title:'ข้อมูลทดสอบ',start:'2026-01-01',end:'2026-12-31',duration:365};
const state=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],contractRegistry:[contract],contractors:[],reports:[],settings:{}}));
const route={id:'qa-route',route_code:'0042',is_active:true};
const emptyRoute={id:'qa-empty',route_code:'1234',is_active:true};
const section={id:'qa-section',route_id:'qa-route',section_code:'0201',section_name:'นาจวก - ดอนยาง',km_start_m:69759,km_end_m:90000,is_active:true};
test.use({serviceWorkers:'block'});
test('each contract span chooses its official section, station range and own side',async({page,hasTouch})=>{
 const writes:string[]=[];
 await page.route('**/*',req=>{
  const u=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
  const rpc=u.pathname.split('/').at(-1)||'';
  if(rpc==='pn2_load_screen')return req.fulfill({json:state});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[route,emptyRoute],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return req.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(/patch|save|delete|upsert|apply/.test(rpc))writes.push(rpc);
  return req.abort();
 });
 await page.goto('/projects');
 await page.locator('[data-action=new-project]').filter({visible:true}).first().click();
 const form=page.locator('#contract-form');
 const add=form.locator('[data-contract-child-table=segments] [data-contract-child-add]');
 for(const [i,start,end,side] of [[0,'70+000','71+000','LT+RT'],[1,'72+000','73+000','LT']] as const){
  await add.click();
  const line=page.locator('[data-contract-child-popup]');
  await expect(line.getByText('แนะนำตอนควบคุมจากทะเบียน HDMS')).toHaveCount(0);
  const choose=async(key:string,match:RegExp)=>{
   await line.locator('#contract-native-'+key+'-trigger').click();
   const option=line.getByRole('option',{name:match});
   if(hasTouch)await option.tap();else await option.click();
   await expect(line.locator('#contract-native-'+key+'-trigger')).toBeFocused();
  };
  await expect(line.locator('#contract-native-section-trigger')).toBeDisabled();
  await choose('route',/1234/);
  await expect(line.locator('[data-reg-route]')).toHaveValue('qa-empty');
  await expect(line.locator('#contract-native-section-trigger')).toBeDisabled();
  await choose('route',/0042/);
  await expect(line.locator('[data-reg-route] option:checked')).toHaveText(/0042/);
  await choose('section',/0201/);
  await expect(line.locator('[name=seg_'+i+'_highwaySectionId]')).toHaveValue('qa-section');
  await line.locator('[name=seg_'+i+'_kmStart]').fill(start);
  await line.locator('[name=seg_'+i+'_kmEnd]').fill(end);
  await choose('side',side==='LT'?/ซ้ายทาง/:/ทั้งสองฝั่ง/);
  await expect(line.locator('#contract-native-extent-trigger')).toContainText('ช่วงที่ทำงานจริง');
  if(i===1){await choose('extent',/ช่วงครอบคลุม/);await expect(line.locator('[name=seg_1_workExtent]')).toHaveValue('coverage');}
  await line.locator('[data-contract-child-save]').click();
  await page.locator('[data-action-confirm-submit]').click();
  await expect(line).toHaveCount(0);
 }
 const raw=await form.evaluate(n=>Array.from(new FormData(n as HTMLFormElement)));
 const fd=new FormData();for(const [k,v] of raw)if(typeof v==='string')fd.append(k,v);
 validateNewContractSegmentLinks(fd);
 expect(segmentsFromForm(fd).map(s=>[s.highwaySectionId,s.kmStart,s.kmEnd,s.direction])).toEqual([['qa-section','70+000','71+000','LT+RT'],['qa-section','72+000','73+000','LT']]);
 expect(segmentsFromForm(fd).map(s=>s.workExtent??'')).toEqual(['','coverage']);
 expect(writes).toEqual([]);
});
