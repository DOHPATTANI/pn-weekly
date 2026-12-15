import {expect,test} from '@playwright/test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

test.use({serviceWorkers:'block'});
test('browser runtime protects catalog associations and explicitly checks registry CSV links',async({page})=>{
 const mount='https://dohpattani.github.io/pn-weekly/';
 await page.route('**/*',route=>route.request().url().startsWith(mount)&&['GET','HEAD'].includes(route.request().method())?route.continue():route.abort());
 const appJs=page.waitForResponse(r=>r.ok()&&new URL(r.url()).pathname==='/pn-weekly/app.js');
 await page.goto(mount);
 const sha=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
 expect(sha(await (await appJs).body())).toBe(sha(readFileSync('dist/app.js')));
 const result=await page.evaluate(async()=>{
  const A=await import('/pn-weekly/app.js');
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
  const legacySource={...row,id:'REG-LEGACY',contract:'QA-LEGACY/2569',title:'ชื่อสัญญาแบบไม่ผูก',workCode:'0099',budgetAccount:'งบเก่า'};
  delete legacySource.workCodeId;delete legacySource.workNameId;delete legacySource.budgetAccountId;
  const retired=A.normalizeState({...structuredClone(s),version:1,settings:{},years:[2569],contractRegistry:[legacySource],
   workCodes:[{id:'retired',name:'0099',archived:true},{id:'a',name:'0077'},{id:'b',name:'0077'}],
   budgetAccounts:[{id:'retired-budget',name:'งบเก่า',deletedAt:'2025-01-01'},{id:'B2',name:'งบใหม่'}],
   workNames:[{id:'j1',name:legacySource.title},{id:'j2',name:legacySource.title}]});
  const legacy=retired.contractRegistry[0];
  const newSource={...legacySource,id:'',contract:'QA-NEW/2569'};
  const [retiredNew]=A.previewRegistryImport(retired,[newSource],2569,'DOH');
  const [ambiguousNew]=A.previewRegistryImport(retired,[{...newSource,workCode:'0077',budgetAccount:'งบใหม่'}],2569,'DOH');
  const [heldLegacy]=A.previewRegistryImport(retired,[legacySource],2569,'DOH');
  const projectOnly=A.normalizeState({version:1,settings:{},years:[2569],reports:[],
   projects:[{id:'P',contract:'QA-P/2569',title:'งานสร้างข้อมูลกลางครั้งแรก',year:2569,funding:'DOH',start:r.start,end:r.end,duration:r.duration,workCode:'0042',workTypeId:'T1'}],
   workTypes:[{id:'T1',name:'ประเภทใหม่'}],workCodes:[{id:'WX',name:'0042'}]});
  const newMaster=projectOnly.workNames.find(w=>w.id===projectOnly.projects[0].workNameId);
  const batchState=(second)=>{const csv=A.registryCSV([{...row,id:''},{...second,id:''}]);const items=A.previewRegistryImport(s,A.parseRegistryCSV(csv),2569,'DOH');
   const [out]=A.applyRegistryImport(s,items,{0:'overwrite',1:'overwrite'}).state.contractRegistry;
   return [out.workCodeId,out.budgetAccountId];};
  const repeatedBatch=batchState(row),revertedBatch=batchState({...row,workCode:r.workCode,budgetAccount:r.budgetAccount}),
   blankBatch=batchState({...row,workCode:'',budgetAccount:''});
  return {firstSeed:[newMaster.typeId,newMaster.codeIds],repeatedBatch,revertedBatch,blankBatch,legacyIds:[legacy.workCodeId,legacy.budgetAccountId,legacy.workNameId],legacyTitle:legacy.title,
   retiredStillArchived:retired.workCodes.find(r=>r.id==='retired').archived,
   retiredErrors:retiredNew.errors.length,ambiguousErrors:ambiguousNew.errors.length,legacyErrors:heldLegacy.errors.length,
   originalId:s.contractRegistry[0].workCodeId,masterCodeIds:s.workNames[0].codeIds,changedIds:[changed.workCodeId,changed.budgetAccountId],
   title:changed.title,unknown:unknown.errors[0]};
 });
 expect(result).toEqual({firstSeed:['T1',['WX']],repeatedBatch:['W2','B2'],revertedBatch:['W1','B1'],blankBatch:['W2','B2'],legacyIds:['','',''],legacyTitle:'ชื่อสัญญาแบบไม่ผูก',retiredStillArchived:true,retiredErrors:2,ambiguousErrors:1,legacyErrors:2,originalId:'W1',masterCodeIds:['W2'],changedIds:['W2','B2'],title:'ชื่อสัญญา',unknown:expect.stringContaining('รหัสงานที่เปลี่ยนไม่พบ')});
});
