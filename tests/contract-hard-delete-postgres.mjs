import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
test('permanent registry delete is revisioned and leaves historical references untouched',async()=>{
 const db=await createPGliteSupabaseFixture(), uid='00000000-0000-0000-0000-000000000001';
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  const doc={revision:7,projects:[{id:'p-remove',registryId:'remove'}],contractRegistry:[{id:'remove'},{id:'historic'},{id:'bulk-a'},{id:'bulk-b'}],reports:[{id:'QA-history',entries:{kept:{registryId:'historic'}}}],audit:[]};
  await db.query('insert into public.pn2_workspaces(workspace_id,revision,document) values($1,7,$2) on conflict(workspace_id) do update set revision=7,document=excluded.document',[uid,doc]);
  await db.query("insert into public.pn2_fiscal_years(workspace_id,year) values($1,2569);",[uid]);
  await db.query("insert into public.pn2_funding_sources(workspace_id,id,name) values($1,'DOH','Synthetic');",[uid]);
  for(const id of ['remove','historic','bulk-a','bulk-b']){
   await db.query("insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,start_date,end_date,base_days,payload) values ($1,$2,$2,2569,'DOH','Test','2026-10-01','2026-10-07',7,'{}')",[uid,id]);
  }
  await db.query("insert into public.pn2_categories(workspace_id,id,name) values($1,'qa-category','QA');",[uid]);
  await db.query("insert into public.pn2_contracts(workspace_id,id,contract_no,fiscal_year,category_id,title,start_date,end_date,base_days,contractor,registry_id,payload) values($1,'p-remove','remove',2569,'qa-category','QA','2026-10-01','2026-10-07',7,'Synthetic','remove','{}');",[uid]);
  await db.query("update public.pn2_contract_registry set project_id='p-remove' where workspace_id=$1 and id='remove';",[uid]);
  const check=async()=>(await db.query('select id from public.pn2_contract_registry order by id')).rows.map(x=>x.id);
  const reports=(await db.query('select document from public.pn2_workspaces where workspace_id=$1',[uid])).rows[0].document.reports;
  const call=async(id,rev)=>(await db.query('select public.pn2_delete_registry_contract_v1($1,$2) value',[id,rev])).rows[0].value;
  await db.exec('set role anon');
  await assert.rejects(()=>call('remove',6),/ข้อมูลเปลี่ยน/);
  await assert.rejects(()=>call('historic',7),/ยังมีรายงาน/);
  await assert.rejects(()=>db.query("select public.pn2_delete_registry_contracts_v1(array['remove','historic'],7)"),/ยังมีรายงาน/);
  assert.deepEqual((await call('remove',7)),{status:'deleted',registryId:'remove',revision:8});
  await db.exec('reset role');
  assert.deepEqual(await check(),['bulk-a','bulk-b','historic']);
  const final=(await db.query('select document,revision from public.pn2_workspaces where workspace_id=$1',[uid])).rows[0];
  assert.equal(Number(final.revision),8);
  assert.deepEqual(final.document.contractRegistry,[{id:'historic'},{id:'bulk-a'},{id:'bulk-b'}]);
  assert.deepEqual(final.document.projects,[]);
  assert.equal((await db.query("select count(*)::int n from public.pn2_contracts where workspace_id=$1 and id='p-remove'",[uid])).rows[0].n,0);
  assert.deepEqual(final.document.reports,reports);
  assert.equal((await db.query('select count(*)::int n from public.pn2_audit where workspace_id=$1 and revision=8',[uid])).rows[0].n,1);
  await db.exec('set role anon');
  const receipt=(await db.query('select public.pn2_delete_registry_contracts_v1($1,$2) value',[['bulk-a','bulk-b'],8])).rows[0].value;
  assert.deepEqual(receipt,{status:'deleted',count:2,revision:10});
  await db.exec('reset role');
  assert.deepEqual(await check(),['historic']);
  const afterBulk=(await db.query('select document,revision from public.pn2_workspaces where workspace_id=$1',[uid])).rows[0];
  assert.equal(Number(afterBulk.revision),receipt.revision);
  assert.deepEqual(afterBulk.document.reports,reports);
  assert.deepEqual(afterBulk.document.contractRegistry,[{id:'historic'}]);
 }finally{await db.close();}
});