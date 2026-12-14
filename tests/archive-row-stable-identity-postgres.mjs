import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,readdir} from 'node:fs/promises';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
import * as A from '../app.js';
const lf=s=>s.replace(/\r\n/g,'\n');
const schemaSnapshot=lf(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
const migrationDir=new URL('../supabase/migrations/',import.meta.url);
const candidates=(await readdir(migrationDir)).filter(name=>/^\d{14}_archive_row_removal_v1_disabled\.sql$/.test(name));
assert.equal(candidates.length,1);
const migration=lf(await readFile(new URL(candidates[0],migrationDir),'utf8'));
const stableFiles=(await readdir(migrationDir)).filter(name=>/^\d{14}_archive_row_stable_identity_v1_disabled\.sql$/.test(name));
assert.equal(stableFiles.length,1);
const candidate=lf(await readFile(new URL(stableFiles[0],migrationDir),'utf8'));
const integratedAt=schemaSnapshot.lastIndexOf(candidate.trimEnd());
const schema=integratedAt<0?schemaSnapshot:schemaSnapshot.slice(0,integratedAt);
const makeProject=(id,funding='DOH')=>({id,contract:id+'/2569',title:'Sealed '+id,year:2569,funding,category:'QA',start:'2026-01-01',end:'2027-03-01',originalEnd:'2027-03-01',duration:425,extensions:[],contractor:'Sealed contractor',supervisor:'Sealed staff',extras:{}});
const entry={plan:40,weekly:25,actual:25,note:'never a real record',payment:'รอส่งมอบงาน',confirmed:true};
for(const scenario of ['frozen-id','unique-exact-alias','conflicting-frozen-id'])test('sealed official schema: '+scenario,async()=>{
 const db=await createPGliteSupabaseFixture();
 const sql=async(q,params=[])=> (await db.query(q,params)).rows[0];
 try {
  await installPGliteSupabaseFixture(db);
  await db.exec(schema);
  const projects=['QA-REMOVE','QA-SAME'].map(id=>makeProject(id)).concat(makeProject('QA-UNRELATED','PROVINCE'));
  const seed=A.applyWorkCodeCatalog(A.normalizeState({version:1,years:[2569],projects,categories:[{id:'QA',name:'Sealed'}],settings:{title:'Sealed'},reports:[],audit:[],importHistory:[]}));
  const registryKey=seed.contractRegistry.find(r=>r.projectId==='QA-REMOVE').id;
  seed.reports.push(
   {id:'QA-CLOSED',year:2569,funding:'DOH',title:'Sealed closed',start:'2026-09-01',end:'2026-09-07',reference:'2026-09-07',locked:true,imported:true,entries:{'QA-REMOVE':entry,'QA-SAME':entry},snapshots:Object.fromEntries(projects.slice(0,2).map(p=>[p.id,{...p,registryId:p.id==='QA-REMOVE'&&scenario==='unique-exact-alias'?undefined:p.id==='QA-REMOVE'&&scenario==='conflicting-frozen-id'?'wrong-registry':seed.contractRegistry.find(r=>r.projectId===p.id).id}])),settingsSnapshot:A.clone(seed.settings)},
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
  const acl=async()=> (await sql("select jsonb_object_agg(p.proname,jsonb_build_array(p.proowner,p.proacl,p.prosecdef)) as rights from pg_proc p where p.oid in ('pn2_archive_row_private.prevent_reappearance()'::regprocedure,'pn2_archive_row_private.remove_entry(text,jsonb,bigint)'::regprocedure,'public.pn2_amend_report_delta(text,jsonb,bigint)'::regprocedure,'public.pn2_load_report_detail(text)'::regprocedure)")).rights;
  const aclBefore=await acl();
  await db.exec(candidate);
  assert.deepEqual(await acl(),aclBefore);
  assert.equal((await sql('select enabled from pn2_archive_row_private.control')).enabled,false);
  const replayBefore=await sql('select revision,document from public.pn2_workspaces');
  const fingerprints=async()=> (await sql("select jsonb_object_agg(p.proname,md5(replace(p.prosrc,chr(13),''))) as hashes from pg_proc p where p.oid in ('pn2_archive_row_private.prevent_reappearance()'::regprocedure,'pn2_archive_row_private.remove_entry(text,jsonb,bigint)'::regprocedure)")).hashes;
  const afterHashes=await fingerprints();
  await db.exec(candidate);
  assert.deepEqual(await fingerprints(),afterHashes);
  assert.deepEqual(await acl(),aclBefore);
  assert.deepEqual(await sql('select revision,document from public.pn2_workspaces'),replayBefore);
  assert.equal((await sql('select enabled from pn2_archive_row_private.control')).enabled,false);
  if(scenario==='frozen-id'){
   const extractGuard=body=>body.match(/CREATE OR REPLACE FUNCTION pn2_archive_row_private\.prevent_reappearance\(\)[\s\S]*?END \$guard\$;/)[0];
   await assert.rejects(db.transaction(async t=>{await t.exec(extractGuard(migration));await t.exec(candidate);}),/archive_stable_identity_contract_mismatch/);
   await assert.rejects(db.transaction(async t=>{await t.exec(extractGuard(candidate).replace('BEGIN','BEGIN -- fixture drift'));await t.exec(candidate);}),/archive_stable_identity_contract_mismatch/);
   await assert.rejects(db.transaction(async t=>{await t.exec('update pn2_archive_row_private.control set enabled=true');await t.exec(candidate);}),/archive_stable_identity_requires_disabled_v1/);
   await assert.rejects(db.transaction(async t=>{await t.exec("insert into pn2_archive_row_private.removed(workspace_id,report_id,entry_id,removed_revision) values ('00000000-0000-0000-0000-000000000001','QA-CLOSED','QA-OLD',1)");await t.exec(candidate);}),/archive_stable_identity_existing_markers_need_review/);
   assert.deepEqual(await fingerprints(),afterHashes);
  }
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
  await db.exec('reset role');
  if(scenario==='conflicting-frozen-id'){
   await assert.rejects(call(baseline.revision),/archive_registry_identity_unverified/);
   assert.deepEqual(await getDetail('QA-CLOSED'),{...original,archiveRowDeletion:{version:1,reportId:'QA-CLOSED',revision:baseline.revision}});
   assert.equal((await sql('select count(*)::int as n from pn2_archive_row_private.removed')).n,0);
   assert.deepEqual(await sql('select revision,document from public.pn2_workspaces'),baseline);
   return;
  }
  const result=(await call(baseline.revision)).d;
  assert.deepEqual(result.archiveRowDeletion,{version:1,reportId:'QA-CLOSED',entryId:'QA-REMOVE',revision:baseline.revision+1});
  const after=await getDetail('QA-CLOSED');
  assert.deepEqual(Object.keys(after.report.entries),['QA-SAME']);
  assert.deepEqual(Object.keys(after.report.snapshots),['QA-SAME']);
  assert.deepEqual(after.report.settingsSnapshot,original.report.settingsSnapshot);
  assert.deepEqual(after.report._archiveRemovedEntryIds,['QA-REMOVE']);
  assert.deepEqual(after.report._archiveRemovedRegistryIds,[registryKey]);
  const check=await sql('select registry_id,to_jsonb(removed) as marker from pn2_archive_row_private.removed');
  assert.equal(check.registry_id,registryKey);assert.equal(JSON.stringify(check.marker).includes('never a real record'),false);
  const otherScope=structuredClone((await sql('select document from public.pn2_workspaces')).document);
  otherScope.projects.find(p=>p.id==='QA-UNRELATED').registry_id=registryKey;
  // Probe the archive trigger alone: foreign-scope project metadata is not this report's alias.
  otherScope.reports.find(r=>r.id==='QA-CLOSED').entries['QA-UNRELATED']=entry;
  await assert.rejects(db.transaction(async tx=>{
   await tx.query('update public.pn2_workspaces set document=$1::jsonb',[JSON.stringify(otherScope)]);
   throw Error('rollback unrelated fixture');
  }),/rollback unrelated fixture/);
  const registryOnly=structuredClone((await sql('select document from public.pn2_workspaces')).document);
  registryOnly.contractRegistry.find(g=>g.id===registryKey).projectId='QA-SAME';
  await assert.rejects(sql('update public.pn2_workspaces set document=$1::jsonb',[JSON.stringify(registryOnly)]),/ถูกลบออกจากรายงานย้อนหลังแล้ว/);
  const alias=structuredClone((await sql('select document from public.pn2_workspaces')).document);
  alias.contractRegistry.find(g=>g.id===registryKey).projectId='QA-RENAMED';
  alias.reports.find(r=>r.id==='QA-CLOSED').entries['QA-RENAMED']=entry;
  await assert.rejects(sql('update public.pn2_workspaces set document=$1::jsonb',[JSON.stringify(alias)]),/ถูกลบออกจากรายงานย้อนหลังแล้ว/);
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
