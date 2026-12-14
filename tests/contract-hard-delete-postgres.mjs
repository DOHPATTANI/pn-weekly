import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
test('permanent registry delete is revisioned and leaves historical references untouched',async()=>{
 const db=new PGlite(), uid='00000000-0000-0000-0000-000000000001';
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  const doc={revision:7,projects:[],contractRegistry:[{id:'remove'},{id:'historic'}],reports:[{id:'QA-history',entries:{},snapshots:{kept:{registryId:'historic'}}}],audit:[]};
  await db.query('insert into public.pn2_workspaces(workspace_id,revision,document) values($1,7,$2) on conflict(workspace_id) do update set revision=7,document=excluded.document',[uid,doc]);
  for(const id of ['remove','historic']){
   await db.query("insert into public.pn2_contract_registry(workspace_id,id,contract_no,fiscal_year,funding_source,title,start_date,end_date,base_days,payload) values ($1,$2,$2,2569,'DOH','Test','2026-10-01','2026-10-07',7,'{}')",[uid,id]);
  }
  const check=async()=>(await db.query('select id from public.pn2_contract_registry order by id')).rows.map(x=>x.id);
  const call=async(id,rev)=>(await db.query('select public.pn2_delete_registry_contract_v1($1,$2) value',[id,rev])).rows[0].value;
  await db.exec('set role anon');
  await assert.rejects(()=>call('remove',6),/ข้อมูลเปลี่ยน/);
  await assert.rejects(()=>call('historic',7),/ยังมีรายงาน/);
  assert.deepEqual((await call('remove',7)),{status:'deleted',registryId:'remove',revision:8});
  await db.exec('reset role');
  assert.deepEqual(await check(),['historic']);
  const final=(await db.query('select document,revision from public.pn2_workspaces where workspace_id=$1',[uid])).rows[0];
  assert.equal(Number(final.revision),8);
  assert.deepEqual(final.document.contractRegistry,[{id:'historic'}]);
  assert.ok(final.document.reports.length===1);
  assert.equal((await db.query('select count(*)::int n from public.pn2_audit where workspace_id=$1 and revision=8',[uid])).rows[0].n,1);
 }finally{await db.close();}
});