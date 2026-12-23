import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as app from '../app.js';
import { createProjectsRenderers } from '../src/pages/projects-table.js';
import {pnMetricRendererFixture} from './fixtures/pn-metric-renderer.mjs';

const source = readFileSync(new URL('../src/registry-dialogs.js', import.meta.url), 'utf8');
const operations = readFileSync(new URL('../src/operations.js',import.meta.url),'utf8');
const controls = readFileSync(new URL('../src/runtime-controls.js',import.meta.url),'utf8');
const columnDefinitions = new Function(operations.match(/^const registryColumnDefinitions=[^\r\n]+/m)[0]+';return registryColumnDefinitions;')();
const compare = new Function(controls.match(/^function compareTableValues[^\r\n]+/m)[0]+';return compareTableValues;')();

export function registryFixture(count=185) {
 const year=2569, funding='DOH', people=[{id:'SV',name:'ช่างตัวอย่าง'}], firms=[{id:'CO',name:'บริษัททดสอบ'}];
 const rows=Array.from({length:count},(_,j)=>{
  const i=count-j;
  return {id:'r'+i,projectId:'p'+i,year,funding,contract:i+'/2569',title:'งานทดสอบทางหลวง '+i,
   sourceId:'ID-'+i,contractorId:'CO',supervisorId:'SV',budgetAccount:i%2?'A':'B',contractValue:100*i,actualCost:i%4===0?0:i%3?'':50*i,
   payment:'รอส่งมอบงาน',segments:[{routeNumber:i%2?'0042':'0043',controlSection:'0021'}],start:'2026-09-01',end:'2027-01-01',sourceActual:10};
 });
 const projects=rows.map(r=>({id:r.projectId,year,funding}));
 const reports=Array.from({length:46},(_,i)=>{
  const end=new Date(Date.UTC(2026,0,1+i*7)).toISOString().slice(0,10);
  return {id:'week-'+i,year,funding,end,_unloaded:i<40,entries:i<40?{}:Object.fromEntries(projects.map((p,j)=>[p.id,{actual:40+j%30,weekly:1,payment:'รอส่งมอบงาน'}]))};
 });
 reports.at(-1).entries.p1={actual:100,payment:'เบิกจ่ายแล้ว',note:'เบิกจ่ายแล้ว วันที่ 12 พฤศจิกายน 2569'};
 reports.at(-1).entries.p2={actual:100,payment:'รอเบิกจ่าย',deliveryDate:'2026-10-01',acceptanceDate:'2026-10-02'};
 reports.push({id:'unloaded-newest',year,funding,end:'2026-12-11',_unloaded:true,entries:{}});
 const latestEntries={p2:{actual:100,payment:'รอเบิกจ่าย'},p3:{actual:88,payment:'รอส่งมอบงาน'}};
 const other={...rows[0],id:'other',projectId:'other-project',contract:'1/2569',funding:'OTHER'};
 return {revision:23,settings:{},workCodes:[],workTypes:[],supervisors:people,contractors:firms,
  projects:[...projects,{id:other.projectId,year,funding:other.funding}], contractRegistry:[...rows,other], reports, loadedScope:{latestEntries}};
}

function slice(s,start,end){
 const a=s.indexOf(start),b=s.indexOf(end,a+start.length);
 assert(a>=0&&b>a,[start,end].join(' -> '));
 return s.slice(a,b);
}

export function createRegistryRender(s,options={},file=source) {
 const {funding='DOH',year=2569,sort={key:'contract',dir:1},query='',route='',registryFilter='',page=1,size=50}=options;
 const context={...app,state:s,view:'projects',funding,year,query,registryFilter,budgetFilter:'',page,registrySort:sort,
  compareTableValues:compare,registryColumnDefinitions:columnDefinitions,sortHead:(label,key)=>'<th data-sort="'+key+'">'+label+'</th>',
  tableSize:()=>size,money:x=>String(x),getPage:()=>page,setPage:()=>{},
  advancedFilterMatch:()=>true,sharedRegistryRows:rows=>{
   const index=app.createContractFilterIndex({registry:s.contractRegistry,workCodes:s.workCodes,supervisors:s.supervisors,contractors:s.contractors,stage:()=>''});
   return rows.filter(r=>index.matches({r},{query,route}));
  },
 };
 let calls=0;context.registryCurrent=(...args)=>{calls++;return app.registryCurrent(...args);};
 const shell=new Function(...Object.keys(context),
  slice(file,'const iconButton=','const financeLabels=')+
  ';return {registryVisibleRecords,iconButton};')(...Object.values(context));
 const renderers=createProjectsRenderers(()=>({...context,...shell,...pnMetricRendererFixture(app.miniIcon)}));
 return {table:renderers.table,summary:()=>renderers.summary(context.sharedRegistryRows(shell.registryVisibleRecords())),rows:shell.registryVisibleRecords,calls:()=>calls};
}

function metadata(html,field) {
 const value=html.match(new RegExp('data-'+field+'="([^"]*)"'))?.[1];
 assert.ok(value);
 return JSON.parse(value.replaceAll('&quot;','"').replaceAll('&amp;','&'));
}

test('registry first render keeps complete scoped metadata and Thai search/sort before paging',()=>{
 const s=registryFixture(),v=createRegistryRender(s,{size:10});
 const html=v.table(),ids=metadata(html,'selection-ids'),values=metadata(html,'column-values');
 assert.equal(ids.length,185);assert.equal(values.length,185);
 assert.deepEqual(ids.slice(0,3),['r1','r2','r3']);assert.equal((html.match(/data-registry-row=/g)||[]).length,10);
 assert.equal(values[0][3],'บริษัททดสอบ');assert.match(v.summary(),/185<small>/);
 assert.equal(v.rows().find(r=>r.id==='r3').currentActual,88);
 assert.equal(v.rows().find(r=>r.id==='r1').finalPaymentDate,'2026-11-12');
 assert.equal(v.rows().find(r=>r.id==='r2').acceptanceDate,'2026-10-02');
 const scoped=createRegistryRender(s,{funding:'OTHER'});assert.deepEqual(metadata(scoped.table(),'selection-ids'),['other']);
 const filtered=createRegistryRender(s,{query:'บริษัททดสอบ',route:'0042/0021',sort:{key:'contract',dir:-1}});
 assert.equal(metadata(filtered.table(),'selection-ids').length,93);assert.equal(metadata(filtered.table(),'selection-ids')[0],'r185');
 assert.equal(metadata(createRegistryRender(s,{registryFilter:'pay'}).table(),'selection-ids')[0],'r2');
 assert.equal(metadata(createRegistryRender(s,{registryFilter:'paid'}).table(),'selection-ids')[0],'r1');
 assert.equal(metadata(createRegistryRender(s,{sort:{key:'progress',dir:-1}}).table(),'selection-ids')[0],'r2');
});

test('rename keeps canonical IDs and shows current catalogue without rewriting recorded contract labels',()=>{
 const s=registryFixture(2),r=s.contractRegistry[0];
 Object.assign(r,{workCodeId:'WKC-pinned',workNameId:'JOB-pinned',budgetAccountId:'BUD-pinned',workCode:'0042'});
 s.budgetAccounts=[{id:'BUD-pinned',name:'บัญชีงบใหม่'},{id:'BUD-other',name:r.budgetAccount}];
 s.workCodes=[{id:'WKC-pinned',name:'0088'},{id:'WKC-other',name:'0042'}];
 s.workNames=[{id:'JOB-pinned',name:'ชื่อกลางใหม่'},{id:'JOB-other',name:r.title}];
 const original={title:r.title,workCode:r.workCode,budgetAccount:r.budgetAccount};
 const v=createRegistryRender(s),html=v.table();
 assert.deepEqual([r.budgetAccountId,r.workCodeId,r.workNameId],['BUD-pinned','WKC-pinned','JOB-pinned']);
 assert.deepEqual({title:r.title,workCode:r.workCode,budgetAccount:r.budgetAccount},original);
 assert.match(html,/บัญชีกลางปัจจุบัน: บัญชีงบใหม่/);
 assert.match(html,/รหัสงานปัจจุบัน: 0088/);
 assert.match(html,/ชื่อในบัญชีกลาง: ชื่อกลางใหม่/);
 assert.match(html,/0042/);
 assert.ok(html.includes(original.title));
});

test('render after a master rename creates no twins or relinks, keeps official filter metadata and skips absent IDs',()=>{
 const s=registryFixture(3),r=s.contractRegistry[0],legacy=s.contractRegistry[1],unknown=s.contractRegistry[2];
 Object.assign(r,{workCodeId:'WK-A',workNameId:'JOB-A',budgetAccountId:'BUD-A',workCode:'0008'});
 Object.assign(unknown,{workCodeId:'WK-MISSING',workCode:'0008'});
 s.budgetAccounts=[{id:'BUD-A',name:r.budgetAccount}];
 s.workCodes=[{id:'WK-A',name:r.workCode},{id:'WK-OTHER',name:'0999'}];
 s.workNames=[{id:'JOB-A',name:r.title}];
 createRegistryRender(s).table();
 assert.ok(legacy.budgetAccountId&&legacy.workNameId);
 s.workCodes[0].name='0100';
 const before=structuredClone(s),rendered=createRegistryRender(s).table(),values=metadata(rendered,'column-values');
 assert.deepEqual(s,before);
 assert.equal(unknown.workCodeId,'WK-MISSING');
 assert.equal((rendered.match(/รหัสงานปัจจุบัน: 0100/g)||[]).length,1);
 assert.ok(values.some(v=>v.some(x=>typeof x==='string'&&x.includes('0008'))));
 assert.ok(values.every(v=>v.every(x=>typeof x!=='string'||!x.includes('0100'))));
});

test('manual and CSV master saves do not rewrite signed, unsigned or historical contract values',()=>{
const state={
 settings:{}, contractors:[], supervisors:[], categories:[], budgetAccounts:[{id:'B1',name:'งบเดิม'}],
 workCodes:[{id:'W1',name:'0042'},{id:'W2',name:'0077'}],workNames:[{id:'J1',name:'ชื่อกลางเดิม',codeIds:['W1'],typeId:'T1'}],
 workTypes:[{id:'T1',name:'ประเภทเดิม'},{id:'T2',name:'ประเภทใหม่'}],
 projects:[{id:'p1',title:'ชื่อในสัญญา',workNameId:'J1',workTypeId:'T1',workCodeId:'W1'},
 {id:'p2',title:'ชื่อในร่าง',workNameId:'J1',workTypeId:'T1',workCodeId:'W1'}],
 contractRegistry:[{id:'r1',projectId:'p1',year:2569,signedAt:'2026-01-01',title:'ชื่อในสัญญา',workNameId:'J1',workCodeId:'W1',workCode:'0042',budgetAccountId:'B1',budgetAccount:'งบเดิม'},
 {id:'r2',projectId:'p2',year:2569,title:'ชื่อในร่าง',workNameId:'J1',workCodeId:'W1',workCode:'0042'}],
 reports:[{id:'closed',end:'2026-02-01',locked:true,snapshots:{p1:{id:'p1',title:'ชื่อในรายงานปิด',contractor:'เก่า',supervisor:'เก่า'}},entries:{}}],
};
let submission;
const by=(name,id)=>({dataset:{[name]:id}});
const save=(key,id,name,fields={})=>{
 const edit=by('catalogEdit',id),tab=by('catalogTab',key);
 const control=app.catalogUI({
  getState:()=>state,esc:String,render(){},field:()=>'',buttons:()=>'',selectField:()=>'',
  modal(_title,_html,onSubmit){submission=onSubmit;},
  mutate(_action,callback){callback(state);},
 });
 control.bind({querySelectorAll:key=>key==='[data-catalog-tab]'?[tab]:key==='[data-catalog-edit]'?[edit]:[],querySelector:()=>null});
 tab.onclick();edit.onclick();
 assert.equal(typeof submission,'function');
 const values=new FormData();for(const [k,v] of Object.entries({name,...fields}))values.set(k,v);
 submission(values);
};

 const official=()=>structuredClone({projects:state.projects,registry:state.contractRegistry,reports:state.reports});
 app.ensureRegistry(state);
 app.assignMasterCodes(state);
 const initialState=structuredClone(state),original=official(),exported=app.plannetExportRows(state,state.contractRegistry);
 save('workNames','J1','ชื่อกลางใหม่',{workCode:'0077',typeId:'T2'});
 save('workCodes','W1','0088');
 save('budgetAccounts','B1','งบใหม่');
 assert.equal(state.workNames[0].name,'ชื่อกลางใหม่');
 assert.deepEqual([state.workNames[0].typeId,...state.workNames[0].codeIds],['T2','W2']);
 app.ensureRegistry(state);
 assert.deepEqual([state.workNames[0].typeId,...state.workNames[0].codeIds],['T2','W2']);
 assert.equal(state.workCodes[0].name,'0088');
 assert.equal(state.budgetAccounts[0].name,'งบใหม่');
 assert.deepEqual(Object.keys(app.workspaceChanges(initialState,state).collections).sort(),['budgetAccounts','workCodes','workNames']);
 assert.deepEqual(official(),original);
 assert.deepEqual(app.plannetExportRows(state,state.contractRegistry),exported);
 assert.equal(app.projectAt(state,state.reports[0],'p1').title,'ชื่อในรายงานปิด');
 const beforeNoop=structuredClone(state);
 save('workNames','J1','ชื่อกลางใหม่',{workCode:'0077',typeId:'T2'});
 assert.deepEqual(state,beforeNoop);
 assert.deepEqual(app.workspaceChanges(beforeNoop,state).collections,{});
 const csv='ID,ชื่อ,ประเภทงาน,รหัสงาน\nJ1,บัญชีกลางจาก CSV,ประเภทเดิม,0088';
 const preview=app.previewMasterCSVLegacy(state,'workNames',csv);
 assert.equal(preview[0].matchId,'J1');
 assert.deepEqual(official(),original);
 assert.equal(app.applyMasterCSV(state,'workNames',preview,{[preview[0].index]:'overwrite'}).updated,1);
 assert.equal(state.workNames[0].name,'บัญชีกลางจาก CSV');
 assert.deepEqual([state.workNames[0].typeId,...state.workNames[0].codeIds],['T1','W1']);
 assert.deepEqual(official(),original);
 const noChange=app.previewMasterCSVLegacy(state,'workNames',csv);
 const latest=structuredClone(state);
 assert.equal(app.applyMasterCSV(state,'workNames',noChange,{[noChange[0].index]:'overwrite'}).unchanged,1);
 assert.deepEqual(state,latest);
 assert.deepEqual(app.workspaceChanges(latest,state).collections,{});
 assert.deepEqual(app.plannetExportRows(state,state.contractRegistry),exported);
});

test('contract CSV changes only active exact budget/code links and holds ambiguous or stale preview',()=>{
 const s=registryFixture(1),r=s.contractRegistry[0];
 Object.assign(r,{workCode:'0042',workCodeId:'W1',budgetAccount:'งบเดิม',budgetAccountId:'B1'});
 s.workCodes=[{id:'W1',name:'0042'},{id:'W2',name:'0077'}];
 s.budgetAccounts=[{id:'B1',name:'งบเดิม'},{id:'B2',name:'งบใหม่'}];
 s.workNames=[];app.ensureRegistry(s);
 const row={contract:r.contract,title:r.title,start:r.start,end:r.end,duration:90,workCode:'0077',budgetAccount:'งบใหม่'};
 const preview=(state,payload)=>app.previewRegistryImport(state,[payload],r.year,r.funding);
 const apply=(state,checked)=>app.applyRegistryImport(state,checked,{0:'overwrite'}).state;
 const before=structuredClone(s);
 const [fileRow]=app.parseRegistryCSV(app.registryCSV([row]));
 assert.equal(fileRow.workCode,'0077');
 const checked=preview(s,fileRow);
 assert.deepEqual(s,before);
 assert.deepEqual(checked[0].errors,[]);
 assert.deepEqual(checked[0].catalogLinks,{workCodeId:'W2',budgetAccountId:'B2'});
 const changed=apply(s,checked);app.ensureRegistry(changed);
 assert.deepEqual([changed.contractRegistry[0].workCode,changed.contractRegistry[0].workCodeId,changed.contractRegistry[0].budgetAccount,changed.contractRegistry[0].budgetAccountId],['0077','W2','งบใหม่','B2']);
 assert.deepEqual(changed.workNames,s.workNames);
 assert.deepEqual(changed.reports,s.reports);
 assert.deepEqual(s,before);
 const blank=preview(s,{...row,workCode:'',budgetAccount:''});
 assert.deepEqual(blank[0].catalogLinks,{});
 assert.deepEqual([apply(s,blank).contractRegistry[0].workCodeId,apply(s,blank).contractRegistry[0].budgetAccountId],['W1','B1']);
 assert.deepEqual(preview(s,{...row,workCode:'0042',budgetAccount:'งบเดิม'})[0].catalogLinks,{});
 const unknown=preview(s,{...row,workCode:'0009'});
 assert.match(unknown[0].errors[0],/รหัสงานที่เปลี่ยนไม่พบ/);
 assert.throws(()=>apply(s,unknown),/กรุณาตรวจสอบก่อนนำเข้า/);
 const duplicate=structuredClone(s);duplicate.budgetAccounts.push({id:'B3',name:'งบใหม่'});
 assert.match(preview(duplicate,row)[0].errors[0],/บัญชีงบประมาณ/);
 duplicate.budgetAccounts=duplicate.budgetAccounts.filter(b=>b.id!=='B2');
 assert.throws(()=>apply(duplicate,checked),/ข้อมูลกลางเปลี่ยนหลังตรวจไฟล์/);
 const archived=structuredClone(s);archived.workCodes.find(x=>x.id==='W2').archived=true;
 assert.match(preview(archived,row)[0].errors[0],/รหัสงานที่เปลี่ยนไม่พบ/);
 const addedPreview=preview(s,{...row,contract:'QA-NEW/2569',workCode:'0099',budgetAccount:'งบใหม่ที่เพิ่มจากไฟล์'});
 assert.deepEqual(addedPreview[0].errors,[]);
 const withNew=apply(s,addedPreview);app.ensureRegistry(withNew);
 const added=withNew.contractRegistry.find(x=>x.contract==='QA-NEW/2569');
 assert.equal(withNew.workCodes.find(x=>x.id===added.workCodeId).name,'0099');
 assert.equal(withNew.budgetAccounts.find(x=>x.id===added.budgetAccountId).name,'งบใหม่ที่เพิ่มจากไฟล์');
});

test('registry Save preserves recorded links on unrelated edits and never reactivates a retired match',()=>{
 const binding=source.match(/^ n\.extras=.*$/m)?.[0],jobStage=source.match(/^ const job=.*$/m)?.[0];
 assert.ok(binding&&jobStage);
 let generated=0;
 const apply=(s,r,values={})=>{
  const n={...r},f=new Map(Object.entries({...r,workTypeName:'',contractorName:'',supervisorName:'',...values}));
  new Function('s','r','n','f','uid',binding+'\n'+jobStage)(s,r,n,f,()=>String(++generated));
  return n;
 };
 const r={...registryFixture(1).contractRegistry[0],signedAt:'2026-01-01',workCode:'0042',workCodeId:'W1',workNameId:'J1',budgetAccount:'งบสัญญา',budgetAccountId:'B1'};
 const s=app.normalizeState({version:1,years:[2569],settings:{},reports:[],contractRegistry:[r],projects:[{id:r.projectId,registryId:r.id,workNameId:'J1',title:r.title}],
  workNames:[{id:'J1',name:'ชื่อกลางปัจจุบัน',typeId:'T2',codeIds:['W2']},{id:'J-X',name:r.title,codeIds:[]}],
  workCodes:[{id:'W1',name:'0088'},{id:'W2',name:'0077'},{id:'W-X',name:'0042'},{id:'W-retired',name:'0099',archived:true}],
  budgetAccounts:[{id:'B1',name:'งบกลางปัจจุบัน'},{id:'B2',name:'งบใหม่'},{id:'B-retired',name:'งบเกษียณ',deletedAt:'2025-01-01'}]});
 assert.equal(s.projects[0].workNameId,'J1');
 assert.equal(s.workCodes.find(x=>x.id==='W-retired').archived,true);
 const masters=structuredClone([s.workNames,s.workCodes,s.budgetAccounts]);
 const unchanged=apply(s,r,{note:'แก้เฉพาะหมายเหตุ'});
 assert.equal(unchanged.signedAt,r.signedAt);
 assert.deepEqual([unchanged.workCodeId,unchanged.workNameId,unchanged.budgetAccountId],['W1','J1','B1']);
 assert.deepEqual([s.workNames,s.workCodes,s.budgetAccounts],masters);
 const changed=apply(s,r,{workCode:'0077',budgetAccount:'งบใหม่'});
 assert.deepEqual([changed.workCodeId,changed.workNameId,changed.budgetAccountId],['W2','J1','B2']);
 assert.deepEqual(s.workNames,masters[0]);
 assert.throws(()=>apply(s,r,{workCode:'0099'}),/เก็บเข้าคลัง/);
 assert.throws(()=>apply(s,r,{budgetAccount:'งบเกษียณ'}),/เก็บเข้าคลัง/);
 const duplicate=structuredClone(s);duplicate.budgetAccounts.push({id:'B-copy',name:'งบใหม่'});
 assert.throws(()=>apply(duplicate,r,{budgetAccount:'งบใหม่'}),/ซ้ำ/);
 const added=apply(s,r,{budgetAccount:'งบเฉพาะที่ตั้งใจเพิ่ม'});
 assert.equal(s.budgetAccounts.find(x=>x.id===added.budgetAccountId).name,'งบเฉพาะที่ตั้งใจเพิ่ม');
 const preview=app.previewRegistryImport(s,[{id:r.id,contract:r.contract,title:r.title,start:r.start,end:r.end,duration:90,workCode:'0099'}],r.year,r.funding);
 assert.match(preview[0].errors.join(),/รหัสงานที่เปลี่ยนไม่พบ/);
});

test('retired or ambiguous catalog labels never seed associations for new or ID-less contracts',()=>{
 const input={contract:'QA-LEGACY/2569',title:'ชื่อสัญญาตามจริง',start:'2026-01-01',end:'2026-04-01',duration:90,workCode:'0099',budgetAccount:'งบเลิกใช้'};
 const base=()=>({version:1,years:[2569],settings:{},projects:[],reports:[],contractRegistry:[],
  workCodes:[{id:'retired',name:'0099',archived:true},{id:'A',name:'0077'},{id:'B',name:'0077'},{id:'C',name:'0042'}],
  workNames:[{id:'J1',name:input.title,typeId:'T1'},{id:'J2',name:input.title,typeId:'T2'}],
  workTypes:[{id:'T1',name:'ประเภทแรก'},{id:'T2',name:'ประเภทสอง'}],
  budgetAccounts:[{id:'gone',name:'งบเลิกใช้',deletedAt:'2025-01-01'},{id:'B1',name:'งบปัจจุบัน'}]});
 const before=base();before.contractRegistry.push({...input,year:2569,funding:'DOH',id:'LEGACY'});
 before.projects.push({id:'P1',registryId:'LEGACY',title:input.title});
 const s=app.normalizeState(before),r=s.contractRegistry.find(x=>x.id==='LEGACY');
 assert.equal(r.workCodeId,'');
 assert.equal(r.budgetAccountId,'');
 assert.equal(r.workNameId,'');
 assert.equal(s.projects[0].workNameId,'');
 assert.equal(r.workCode,'0099');
 assert.equal(r.title,input.title);
 assert.equal(s.workCodes.find(x=>x.id==='retired').archived,true);
 assert.equal(s.workCodes.length,4);assert.equal(s.workNames.length,2);assert.equal(s.budgetAccounts.length,2);
 const preview=(state,source)=>app.previewRegistryImport(state,[source],2569,'DOH');
 const existing=preview(s,{...input,id:'LEGACY'});
 assert.equal(existing[0].errors.length,2);
 const fresh=app.normalizeState(base());
 assert.equal(preview(fresh,input)[0].errors.length,2);
 const ambiguous=preview(fresh,{...input,workCode:'0077',budgetAccount:'งบปัจจุบัน'});
 assert.match(ambiguous[0].errors.join(),/มีหลายรายการ/);
 const approved=preview(fresh,{...input,workCode:'0042',budgetAccount:'งบปัจจุบัน'});
 assert.deepEqual(approved[0].errors,[]);
 assert.equal(approved[0].record.workTypeId,undefined);
 const after=app.normalizeState(app.applyRegistryImport(fresh,approved,{0:'overwrite'}).state);
 assert.deepEqual([after.contractRegistry[0].workCodeId,after.contractRegistry[0].budgetAccountId,after.contractRegistry[0].workNameId,after.contractRegistry[0].title],['C','B1','',input.title]);
 assert.equal(after.workNames.length,2);
 const newApproved=preview(fresh,{...input,workCode:'0001',budgetAccount:'งบใหม่จริง'});
 assert.deepEqual(newApproved[0].errors,[]);
 const initialized=app.normalizeState(app.applyRegistryImport(fresh,newApproved,{0:'overwrite'}).state);
 assert.equal(initialized.workCodes.find(c=>c.id===initialized.contractRegistry[0].workCodeId).name,'0001');
 assert.equal(initialized.budgetAccounts.find(c=>c.id===initialized.contractRegistry[0].budgetAccountId).name,'งบใหม่จริง');
});

test('projects-only hydration initializes type/code only for a newly created work master',()=>{
 const p={id:'P',contract:'QA-PROJ/2569',title:'งาน legacy',year:2569,start:'2026-01-01',end:'2026-04-01',duration:90,workCode:'0042',workTypeId:'T1'};
 const seed={version:1,settings:{},years:[2569],reports:[],projects:[p],
  workTypes:[{id:'T1',name:'เดิม'},{id:'T2',name:'ปัจจุบัน'}],workCodes:[{id:'W1',name:'0042'},{id:'W2',name:'0077'}]};
 const initial=app.normalizeState(structuredClone(seed));
 const created=initial.workNames.find(x=>x.id===initial.projects[0].workNameId);
 assert.equal(created.id,initial.contractRegistry[0].workNameId);
 assert.deepEqual([created.typeId,created.codeIds],['T1',['W1']]);
 created.typeId='T2';created.codeIds=['W2'];
 app.normalizeState(initial);
 assert.deepEqual([created.typeId,created.codeIds],['T2',['W2']]);
 const stored={id:'J-current',name:'ชื่อกลางใหม่',typeId:'T2',codeIds:['W2']};
 const existing=app.normalizeState({...structuredClone(seed),projects:[{...p,workNameId:stored.id}],workNames:[structuredClone(stored)]});
 assert.equal(existing.contractRegistry[0].workNameId,stored.id);
 assert.deepEqual([existing.workNames[0].typeId,existing.workNames[0].codeIds],['T2',['W2']]);
});

test('explicit duplicate CSV overwrites use reviewed initial links and apply in file order',()=>{
 const s=registryFixture(1),r=s.contractRegistry[0];
 Object.assign(r,{workCode:'0042',workCodeId:'W1',budgetAccount:'งบเดิม',budgetAccountId:'B1'});
 s.workCodes=[{id:'W1',name:'รหัสกลางเปลี่ยนชื่อแล้ว'},{id:'W2',name:'0077'}];
 s.budgetAccounts=[{id:'B1',name:'งบกลางเปลี่ยนชื่อแล้ว'},{id:'B2',name:'งบใหม่'}];
 const row={contract:r.contract,title:r.title,start:r.start,end:r.end,duration:90,workCode:'0077',budgetAccount:'งบใหม่'};
 const check=(rows)=>app.previewRegistryImport(s,app.parseRegistryCSV(app.registryCSV(rows)),r.year,r.funding);
 const apply=(state,scanned)=>app.applyRegistryImport(state,scanned,{0:'overwrite',1:'overwrite'});
 const repeated=check([row,row]);assert.deepEqual(repeated.map(x=>x.errors),[[],[]]);
 assert.deepEqual(repeated.map(x=>x.fileDuplicate),[false,true]);
 assert.deepEqual(repeated.map(x=>x.catalogLinks),[{workCodeId:'W2',budgetAccountId:'B2'},{workCodeId:'W2',budgetAccountId:'B2'}]);
 const final=(reviews)=>apply(s,reviews).state.contractRegistry[0];
 const linkValues=x=>[x.workCode,x.workCodeId,x.budgetAccount,x.budgetAccountId];
 assert.deepEqual(linkValues(final(repeated)),['0077','W2','งบใหม่','B2']);
 const reverted=check([row,{...row,workCode:'0042',budgetAccount:'งบเดิม'}]);
 assert.deepEqual(reverted[1].catalogLinks,{});
 assert.deepEqual(linkValues(final(reverted)),['0042','W1','งบเดิม','B1']);
 const omitted=check([row,{...row,workCode:'',budgetAccount:''}]);
 assert.deepEqual(linkValues(final(omitted)),['0077','W2','งบใหม่','B2']);
 for(const replacements of [[],[{id:'W-replaced',name:'0077'}]]){
  const latest=structuredClone(s);
  latest.workCodes=latest.workCodes.filter(x=>x.id!=='W2').concat(replacements);
  assert.throws(()=>apply(latest,repeated),/ข้อมูลกลางเปลี่ยน|กรุณาตรวจสอบก่อนนำเข้า/);
  assert.deepEqual(linkValues(latest.contractRegistry[0]),['0042','W1','งบเดิม','B1']);
 }
});
