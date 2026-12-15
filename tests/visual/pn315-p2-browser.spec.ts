import {expect,test} from '@playwright/test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

test.use({serviceWorkers:'block'});
test('browser runtime protects catalog associations and explicitly checks registry CSV links',async({page})=>{
 await page.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 const appJs=page.waitForResponse(r=>r.ok()&&new URL(r.url()).pathname==='/app.js');
 await page.goto('/');
 const sha=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
 expect(sha(await (await appJs).body())).toBe(sha(readFileSync('dist/app.js')));
 const result=await page.evaluate(async()=>{
  const A=await import('/app.js');
  const r={id:'REG-QA',contract:'QA-001/2569',title:'ชื่อสัญญา',year:2569,funding:'DOH',start:'2026-01-01',end:'2026-06-30',duration:180,
   workCode:'0042',workCodeId:'W1',workNameId:'J1',budgetAccount:'งบเดิม',budgetAccountId:'B1'};
  const s={contractRegistry:[r],projects:[],reports:[],settings:{},contractors:[],supervisors:[],workTypes:[],
   workCodes:[{id:'W1',name:'0042'},{id:'W2',name:'0077'}],workNames:[{id:'J1',name:'ชื่อกลาง',typeId:'T2',codeIds:['W2']}],
   budgetAccounts:[{id:'B1',name:'งบเดิม'},{id:'B2',name:'งบใหม่'}]};
  A.registryRecords(s,2569,'DOH');
  const row={...r,workCode:'0077',budgetAccount:'งบใหม่'};
  const preview=A.previewRegistryImport(s,[row],2569,'DOH');
  const {state}=A.applyRegistryImport(s,preview,{0:'overwrite'});
  const [changed]=A.registryRecords(state,2569,'DOH');
  const [unknown]=A.previewRegistryImport(s,[{...row,workCode:'9999'}],2569,'DOH');
  return {originalId:s.contractRegistry[0].workCodeId,masterCodeIds:s.workNames[0].codeIds,changedIds:[changed.workCodeId,changed.budgetAccountId],
   title:changed.title,unknown:unknown.errors[0]};
 });
 expect(result).toEqual({originalId:'W1',masterCodeIds:['W2'],changedIds:['W2','B2'],title:'ชื่อสัญญา',unknown:expect.stringContaining('รหัสงานที่เปลี่ยนไม่พบ')});
});
