import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {projectAt,parsePaymentDate,rowsFor,selectWeeklyReferenceMetrics} from '../app.js';
const db=new PGlite();
const uid='00000000-0000-0000-0000-000000000001';
const year=2569,funding='DOH';
const project=i=>({id:'p'+i,year,funding,contract:i+'/2569',title:'ต้นทาง '+i,contractor:'ผู้รับจ้างต้นทาง',supervisor:'ผู้ควบคุมต้นทาง'});
const entry=(i)=>({plan:100,weekly:5,actual:i<3?80:100,note:'ทดสอบ',payment:i<4?'รอส่งมอบงาน':i===4?'รอเบิกจ่าย':'เบิกจ่ายแล้ว',confirmed:i>5,deliveryDate:'',acceptanceDate:'',paymentDate:i>5?'2026-12-07':''});
const report={id:'current',year,funding,locked:false,start:'2026-12-01',end:'2026-12-07',entries:Object.fromEntries(Array.from({length:185},(_,i)=>['p'+(i+1),entry(i+1)]))};
const legacy={settings:{
 reportDisplayNames:{current:{p1:'ชื่อโดยตรง'},previous:{p2:'ชื่อรอบก่อน'},future:{p3:'ไม่ใช้อนาคต'}},
 reportContractorNames:{current:{p4:''}},
 reportSupervisorNames:{current:{p5:'ชื่อกำกับ'}},
 reportNameHistory:{p1:[{effectiveFrom:'2026-12-05',title:'ห้ามทับโดยตรง'}],p2:[{effectiveFrom:'2026-11-30',title:'ชื่อจากประวัติ'}]},
 reportBaselines:{current:{p1:{actual:1},p3:{actual:30,note:'วันที่ 12 ตุลาคม 2569'}}}
 },
 projects:Array.from({length:185},(_,i)=>project(i+1)),
 supervisors:[{id:'s',name:'ชื่อตัวอย่าง นามสกุล'}],
 contractRegistry:[{projectId:'p3',personnelAssignments:[{personId:'s',group:'supervision',ordinal:1,duty:'ผู้ควบคุมงาน'}]},{projectId:'p4'}],
 reports:[report,{id:'previous',year,funding,end:'2026-11-30',entries:{p1:{actual:60},p2:{actual:50}}},
 {id:'older',year,funding,end:'2026-11-23',entries:{p1:{actual:50}}},
 {id:'outside',year:2568,funding,end:'2026-11-30',entries:{p3:{actual:90}}},
 {id:'future',year,funding,end:'2026-12-14',entries:{p1:{actual:99}}}],
 loadedScope:{reportId:'current',previousEntries:{p1:{actual:60},p2:{actual:50}}}};
const dateOf=(p)=>p?{...p,paymentDate:p.paymentDate||parsePaymentDate(p.note)}:undefined;
const scopeSource=await readFile(new URL('../src/operations.js',import.meta.url),'utf8');
const functionBody=scopeSource.match(/^function previousEntry[^\r\n]+/m)[0];
const canonicalPrevious=new Function('state','previousCache','parsePaymentDate',functionBody+';return previousEntry')(legacy,new WeakMap(),parsePaymentDate);
const query=await readFile(new URL('./fixtures/weekly-scope-v2.sql',import.meta.url),'utf8');
try{
 await db.exec(`create table pn2_workspaces(workspace_id uuid primary key,revision bigint,document jsonb);
 create table pn2_reports(workspace_id uuid,id text,fiscal_year int,funding_source text,start_date date,end_date date,reference_date date,locked bool,title text);
 create table pn2_contracts(workspace_id uuid,id text,fiscal_year int,funding_source text,payload jsonb);
 create table pn2_entries(workspace_id uuid,report_id text,contract_id text,plan_percent numeric,weekly_percent numeric,actual_percent numeric,note text,payment_status text,confirmed bool,delivery_date date,acceptance_date date,payment_date date);`);
 await db.query('insert into pn2_workspaces values ($1,7,$2)',[uid,legacy]);
 await db.query("insert into pn2_reports values ($1,'current',2569,'DOH','2026-12-01','2026-12-07','2026-12-07',false,'Current'),($1,'old',2569,'DOH','2026-11-24','2026-11-30','2026-11-30',true,'Locked')",[uid]);
 await db.query("insert into pn2_contracts select $1,p->>'id',2569,'DOH',p from jsonb_array_elements($2) p",[uid,JSON.stringify(legacy.projects)]);
 await db.query(`insert into pn2_entries select $1,'current',k,(e->>'plan')::numeric,(e->>'weekly')::numeric,(e->>'actual')::numeric,e->>'note',e->>'payment',(e->>'confirmed')::bool,null,null,nullif(e->>'paymentDate','')::date from jsonb_each($2) x(k,e)`,[uid, report.entries]);
 const read=async(id='current',paid=false,y=year,f=funding)=>(await db.query(query,[f,y,id,paid])).rows[0].result;
 const brief=await read(),full=await read('current',true);
 await db.exec("update pn2_entries set payment_date=null where contract_id in ('p6','p7','p8')");
 assert.equal((await read()).rows.length,8,'actionable population is not capped');
 await db.exec("update pn2_entries set payment_date='2026-12-07' where contract_id in ('p6','p7','p8')");
 assert.equal(brief.rows.length,5);assert.equal(full.rows.length,185);assert.deepEqual(brief.totals,full.totals);
 assert.equal(brief.totals.all,185);assert.equal(brief.totals.missingPaymentDate,1);
 const actualRows=brief.rows.map(({nameContext,id,project,entry,previous})=>{
  const p=projectAt({...nameContext,projects:[project]},report,id);
  assert.deepEqual(p,projectAt(legacy,report,id),id);assert.deepEqual(dateOf(previous),canonicalPrevious(report,id),id);
  assert.deepEqual(entry,report.entries[id],id);return {p,e:entry};
 });
 assert.equal(actualRows[0].p.title,'ชื่อโดยตรง');assert.equal(actualRows[1].p.title,'ชื่อจากประวัติ');
 assert.equal(actualRows[2].p.supervisor,'ชื่อตัวอย่างฯ');assert.equal(actualRows[3].p.contractor,'');assert.equal(actualRows[4].p.supervisor,'ชื่อกำกับ');
 const canonical=rowsFor({...legacy,activeFunding:funding},report,year);
 assert.deepEqual(selectWeeklyReferenceMetrics(canonical),selectWeeklyReferenceMetrics(full.rows.map(({project,entry})=>({p:project,e:entry}))));
 assert.deepEqual(await read('old'),{status:'use-existing-locked-report',version:'weekly-scope-v2',revision:7});
 assert.equal(await read('current',false,2568),null);assert.equal(await read('current',false,year,'OTHER'),null);
 console.log(JSON.stringify({brief:brief.rows.length,full:full.rows.length,bytesBrief:Buffer.byteLength(JSON.stringify(brief)),bytesFull:Buffer.byteLength(JSON.stringify(full)),totals:true,names:true,previous:true,canonicalEntry:true,locked:'existing read path'}));
const {createWeeklyViewCache}=await import('../src/weekly-scoped-read.js');
 let revision=7,online=true,pendingMode='',writes=0,completeAvailable=false;
 const fullWorkspace={...structuredClone(legacy),revision:7,contractors:[]};
 const off=createWeeklyViewCache({getCurrentRevision:()=>revision,readSlice:()=>assert.fail('disabled must not fetch')});
 assert.equal((await off.open({year,funding,reportId:'current',currentDraft:true})).reason,'capability-disabled');
 const reader=createWeeklyViewCache({enabled:true,hasCapability:()=>true,projectAt,parsePaymentDate,getCurrentRevision:()=>revision,isOnline:()=>online,
 readSlice:async q=>{if(q.includePaid&&pendingMode==='race')await new Promise(r=>setTimeout(r,35));return read(q.reportId,q.includePaid,q.year,q.funding);},
 loadCompleteWorkspace:async()=>completeAvailable?{verifiedFullWorkspace:true,workspace:fullWorkspace}:{verifiedFullWorkspace:false,workspace:brief},
 runExistingMutation:async(w,change)=>{assert.equal(w,fullWorkspace);assert.equal(change.id,'p1');writes++;return {status:'existing-save'};}});
 const request={year,funding,reportId:'current',currentDraft:true};
 assert.deepEqual((await reader.open(request)).view.rows,actualRows.map(({p,e})=>({p,e,previous:canonicalPrevious(report,p.id)})));
 assert.equal(writes,0);
 assert.equal((await reader.open({...request,filtered:true})).reason,'scope-not-supported');
 assert.equal((await reader.open({...request,reportId:'old'})).reason,'locked-report');
 online=false;assert.equal((await reader.open(request)).status,'cached');
 assert.equal((await reader.open({...request,year:2568})).reason,'offline-cache-miss');
 online=true;pendingMode='race';const oldRequest=reader.open({...request,includePaid:true});await reader.open(request);assert.equal((await oldRequest).status,'superseded');
 assert.equal((await reader.mutate({id:'p1'})).status,'full-workspace-required');assert.equal(writes,0);
 completeAvailable=true;assert.equal((await reader.mutate({id:'p1'})).status,'existing-save');assert.equal(writes,1);
 online=false;assert.equal((await reader.open(request)).reason,'offline-cache-miss');
 online=true;revision++;assert.equal((await reader.open(request)).reason,'stale-revision');
 console.log('PASS client hydration from actual fixture SQL; stale and superseded blocked; online/offline caches isolated; locked/default-filter fallback preserved; existing writer receives only full workspace.');
 if(process.env.PN_WEEKLY_SCOPE_BROWSER==='1'){const {checkWeeklyBrowser}=await import('./fixtures/weekly-scope-browser.fixture.mjs');await checkWeeklyBrowser({read,legacy});}
}finally{await db.close();}
