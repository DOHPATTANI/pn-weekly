import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import test from 'node:test';

test('scoped write model guards authoritative payment state and atomically rolls back a mixed batch', async () => {
 const db=new PGlite();
 try {
  await db.exec(await readFile(new URL('./fixtures/weekly-write-interlock.review.sql',import.meta.url),'utf8'));
  await db.exec("insert into scope_write_revision values (1,7)");
  const row=(payment,paymentDate='')=>({plan:100,weekly:5,actual:40,note:'original',payment,paymentDate});
  for (const [id,data] of Object.entries({
   active:row('รอส่งมอบงาน'), ready:row('รอเบิกจ่าย'),
   stale:row('รอเบิกจ่าย'), legacy:row('เบิกจ่ายแล้ว'), dateOnly:row('รอเบิกจ่าย','2026-12-14')
  })) await db.query("insert into scope_write_entries (report_id,contract_id,data) values ('current',$1,$2)",[id,data]);
  const save=async (rev,mode,patch,confirm=false)=>Number((await db.query(
   "select scope_write_review('current',$1,$2,$3,$4) as rev",[rev,mode,patch,confirm])).rows[0].rev);
  const snapshot=async()=> (await db.query('select * from scope_write_entries order by contract_id')).rows;
  const revision=async()=> Number((await db.query('select rev from scope_write_revision')).rows[0].rev);

  assert.equal(await save(7,'ordinary',{active:{note:'active updated'},ready:{confirmed:true}}),8);
  const beforeStale=await snapshot();
  assert.deepEqual(beforeStale.find(r=>r.contract_id==='ready').data.confirmed,true);
  assert.equal(beforeStale.find(r=>r.contract_id==='active').data.note,'active updated');
  await assert.rejects(save(8,'ordinary',{ready:{payment:'เบิกจ่ายแล้ว',paymentDate:'2026-12-14'}}),/payment_lifecycle/);

  // Simulate another actor finishing payment under the shared workspace lock protocol.
  await db.transaction(async tx=>{
   await tx.exec("select rev from scope_write_revision where id=1 for update");
   await tx.query("update scope_write_entries set data = data || $1::jsonb where contract_id='stale'",[
    {payment:'เบิกจ่ายแล้ว',paymentDate:'2026-12-14'}]);
   await tx.exec("update scope_write_revision set rev=rev+1 where id=1");
  });
  const paidState=await snapshot();
  const mixed={active:{note:'should roll back'},stale:{note:'should remain paid'}};
  await assert.rejects(save(8,'ordinary',mixed),/stale_revision/);
  // Also reject even if an online or queued caller re-fetches the current revision.
  await assert.rejects(save(9,'ordinary',mixed),/paid_entry_requires_manual/);
  for (const id of ['legacy','dateOnly']) {
   await assert.rejects(save(9,'ordinary',{[id]:{confirmed:true}}),/paid_entry_requires_manual/);
  }
  assert.deepEqual(await snapshot(),paidState);
  assert.equal(await revision(),9);
  assert.equal(await save(9,'manual',{stale:{note:'original'}}),9);
  await assert.rejects(save(9,'manual',{stale:{note:'changed'}}),/manual_correction_requires/);
  await assert.rejects(save(9,'manual',{stale:{note:'changed'},legacy:{note:'changed'}},true),/manual_correction_requires/);
  await assert.rejects(save(9,'manual',{active:{note:'changed'}},true),/manual_correction_requires/);
  assert.deepEqual(await snapshot(),paidState);
  assert.equal(await save(9,'manual',{stale:{note:'deliberate correction'}},true),10);
  assert.equal(await save(10,'manual',{stale:{note:'deliberate correction'}},true),10);
  assert.deepEqual(await snapshot(),paidState.map(r=>r.contract_id==='stale'
   ? {...r,data:{...r.data,note:'deliberate correction'}} : r));
 } finally { await db.close(); }
});
