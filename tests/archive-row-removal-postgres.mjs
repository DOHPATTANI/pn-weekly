import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,readdir} from 'node:fs/promises';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
import * as A from '../app.js';
const schema=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
const migrationDir=new URL('../supabase/migrations/',import.meta.url);
const candidates=(await readdir(migrationDir)).filter(name=>/^\d{14}_archive_row_removal_v1_disabled\.sql$/.test(name));
assert.equal(candidates.length,1);
const migration=await readFile(new URL(candidates[0],migrationDir),'utf8');
const makeProject=(id,funding='DOH')=>({id,contract:id+'/2569',title:'Sealed '+id,year:2569,funding,category:'QA',start:'2026-01-01',end:'2027-03-01',originalEnd:'2027-03-01',duration:425,extensions:[],contractor:'Sealed contractor',supervisor:'Sealed staff',extras:{}});
const entry={plan:40,weekly:25,actual:25,note:'never a real record',payment:'รอส่งมอบงาน',confirmed:true};
test('exact official PN Weekly schema: guarded Open Access amendment removes one row and exposes matching receipt',async()=>{
 const db=await createPGliteSupabaseFixture();
 const sql=async(q,params=[])=> (await db.query(q,params)).rows[0];
 try {
  await installPGliteSupabaseFixture(db);
  await db.exec(schema);
  const projects=['QA-REMOVE','QA-SAME'].map(id=>makeProject(id)).concat(makeProject('QA-UNRELATED','PROVINCE'));
  const seed=A.applyWorkCodeCatalog(A.normalizeState({version:1,years:[2569],projects,categories:[{id:'QA',name:'Sealed'}],settings:{title:'Sealed'},reports:[],audit:[],importHistory:[]}));
  seed.reports.push(
   {id:'QA-CLOSED',year:2569,funding:'DOH',title:'Sealed closed',start:'2026-09-01',end:'2026-09-07',reference:'2026-09-07',locked:true,imported:true,entries:{'QA-REMOVE':entry,'QA-SAME':entry},snapshots:Object.fromEntries(projects.slice(0,2).map(p=>[p.id,p])),settingsSnapshot:A.clone(seed.settings)},
   {id:'QA-OTHER',year:2569,funding:'PROVINCE',title:'Sealed other',start:'2026-09-08',end:'2026-09-14',reference:'2026-09-14',locked:false,imported:false,entries:{'QA-UNRELATED':entry}}
  );
  await db.exec("select set_config('pn2.importing','yes',false)");
  await sql('select public.pn2_save_workspace($1,0)',[JSON.stringify(seed)]);
  await db.exec("select set_config('pn2.importing','',false)");
  const baseline=await sql('select revision,document from public.pn2_workspaces');
  const getDetail=async rid=>(await sql('select public.pn2_load_report_detail($1) AS d',[rid])).d;
  const original=await getDetail('QA-CLOSED');
  const otherBefore=await getDetail('QA-OTHER');
  assert.equal(Object.keys(original.report.entries).length,2);
  await db.exec(migration);
  await db.exec(migration);
  await db.exec('set role anon');
  assert.equal((await getDetail('QA-CLOSED')).archiveRowDeletion,undefined);
  const deleteAction={'$archive-row-delete-v1':{entryId:'QA-REMOVE'}};
  const call=rev=>sql('select public.pn2_amend_report_delta($1,$2::jsonb,$3) as d',['QA-CLOSED',JSON.stringify(deleteAction),rev]);
  await assert.rejects(call(baseline.revision),/ยังไม่พร้อม/);
  await db.exec('reset role');
  await db.exec('update pn2_archive_row_private.control set enabled=true where singleton');
  await db.exec('set role anon');
  assert.deepEqual((await getDetail('QA-CLOSED')).archiveRowDeletion,{version:1,reportId:'QA-CLOSED',revision:baseline.revision});
  assert.equal((await getDetail('QA-OTHER')).archiveRowDeletion,undefined);
  const result=(await call(baseline.revision)).d;
  assert.deepEqual(result.archiveRowDeletion,{version:1,reportId:'QA-CLOSED',entryId:'QA-REMOVE',revision:baseline.revision+1});
  const after=await getDetail('QA-CLOSED');
  assert.deepEqual(Object.keys(after.report.entries),['QA-SAME']);
  assert.deepEqual(Object.keys(after.report.snapshots),['QA-SAME']);
  assert.deepEqual(after.report.settingsSnapshot,original.report.settingsSnapshot);
  assert.deepEqual(after.report._archiveRemovedEntryIds,['QA-REMOVE']);
  assert.deepEqual((await getDetail('QA-OTHER')).report,otherBefore.report);
  await assert.rejects(call(baseline.revision),/เปลี่ยนแล้ว/);
  await db.exec('reset role');
  const final=await sql('select revision,document from public.pn2_workspaces');
  assert.equal(final.revision,baseline.revision+1);
  assert.deepEqual(final.document.contractRegistry,baseline.document.contractRegistry);
  assert.deepEqual(final.document.projects,baseline.document.projects);
  assert.deepEqual(final.document.settings,baseline.document.settings);
  assert.equal((await sql("select count(*)::int as n from public.pn2_entries where report_id='QA-CLOSED' and contract_id='QA-REMOVE'")).n,0);
 } finally {await db.close();}
});
