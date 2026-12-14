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

test('real outbox rebase accepts disjoint fields on newly paid row; fixture vetoes the resulting fresh-revision bulk confirmation', async () => {
 const {rebaseOfflineDelta}=await import('../src/master-data.js');
 const {readFile}=await import('node:fs/promises');
 const db=new PGlite();
 try {
  const before={note:'original',confirmed:false,payment:'waiting',paymentDate:''};
  const paid={...before,payment:'paid',paymentDate:'2026-12-14'};
  const report=(a,z)=>({id:'r',entries:{a_unpaid:a,z_paid:z}});
  const base={revision:7,reports:[report(before,before)]};
  const current={revision:8,reports:[report(before,paid)]};
  const selected={...before,confirmed:true};
  const delta={collections:{reports:{upsert:[report(selected,selected)],remove:[]}},values:{}};
  const rebased=rebaseOfflineDelta(base,current,delta);
  assert.deepEqual(rebased.conflicts,[]);
  const merged=rebased.changes.collections.reports.upsert[0].entries;
  assert.deepEqual(merged.z_paid,{...paid,confirmed:true});
  await db.exec(await readFile(new URL('./fixtures/weekly-write-interlock.review.sql',import.meta.url),'utf8'));
  await db.exec("insert into scope_write_revision values (1,8)");
  for(const [id,data] of Object.entries(current.reports[0].entries))
   await db.query("insert into scope_write_entries(report_id,contract_id,data) values ('r',$1,$2)",[id,data]);
  // The guarded mutation receives the changed fields, not the full paid snapshot.
  const patch=Object.fromEntries(Object.entries(merged).map(([id,e])=>[id,{confirmed:e.confirmed}]));
  await assert.rejects(db.query("select scope_write_review('r',$1,'ordinary',$2)",[current.revision,patch]),/paid_entry_requires_manual/);
  assert.equal(Number((await db.query("select rev from scope_write_revision")).rows[0].rev),8);
  assert.deepEqual(Object.fromEntries((await db.query("select contract_id,data from scope_write_entries")).rows.map(r=>[r.contract_id,r.data])),
   current.reports[0].entries);
 } finally { await db.close(); }
});

test('typed intent isolates lifecycle and binds a changed paid correction to the reviewed row, revision and exact diff', async () => {
 const db=new PGlite();
 try {
  for(const file of ['weekly-write-interlock.review.sql','weekly-write-typed-contract.review.sql'])
   await db.exec(await readFile(new URL('./fixtures/'+file,import.meta.url),'utf8'));
  await db.exec("insert into scope_write_revision values (1,7)");
  const row={actual:100,note:'original',payment:'รอเบิกจ่าย',paymentDate:'',deliveryDate:'2026-12-10',acceptanceDate:'2026-12-12'};
  for(const id of ['active','target']) await db.query("insert into scope_write_entries (report_id,contract_id,data) values ('r',$1,$2)",[id,row]);
  const write=(rev,intent,patch,review=null)=>db.query("select scope_write_typed('r',$1,$2,$3,$4) rev",[rev,intent,patch,review]);
  const snapshot=async()=> (await db.query("select (select rev from scope_write_revision) rev, contract_id,data from scope_write_entries order by contract_id")).rows;
  const diff={note:'corrected'};
  await assert.rejects(write(7,'ordinary_single',{active:{confirmed:true},target:{confirmed:true}}),/invalid_write_shape/);
  await assert.rejects(write(7,'ordinary_single',{target:{paymentDate:'2026-12-14'}}),/payment_lifecycle/);
  await assert.rejects(write(7,'mark_paid',{target:{paymentDate:'2026-12-11'}}),/lifecycle_invalid/);
  assert.equal(Number((await write(7,'mark_paid',{target:{paymentDate:'2026-12-14'}})).rows[0].rev),8);
  const paid=await snapshot();
  await assert.rejects(write(8,'ordinary_bulk',{active:{confirmed:true},target:{confirmed:true}}),/paid_entry_requires_manual/);
  assert.deepEqual(await snapshot(),paid);
  const fingerprint=(await db.query("select encode(sha256(convert_to(data::text,'UTF8')),'hex') fp from scope_write_entries where contract_id='target'")).rows[0].fp;
  const review={reportId:'r',contractId:'target',revision:8,previousFingerprint:fingerprint,diff,confirmed:true};
  for(const modified of [{diff:{note:'different'}},{contractId:'active'},{previousFingerprint:'0'.repeat(64)},{confirmed:false}])
   await assert.rejects(write(8,'paid_note_correction',{target:diff},{...review,...modified}),/review_mismatch/);
  await assert.rejects(write(8,'paid_note_correction',{target:{note:'original'}},null),/empty_correction/);
  assert.deepEqual(await snapshot(),paid);
  await write(8,'ordinary_single',{active:{confirmed:true}});
  await assert.rejects(write(8,'paid_note_correction',{target:diff},review),/stale_revision/);
  await assert.rejects(write(9,'paid_note_correction',{target:diff},review),/review_mismatch/);
  assert.equal(Number((await write(9,'paid_note_correction',{target:diff},{...review,revision:9})).rows[0].rev),10);
  await assert.rejects(write(10,'paid_note_correction',{target:diff},{...review,revision:10}),/empty_correction/);
  const corrected=await snapshot();
  assert.deepEqual(corrected,paid.map(x=>({...x,rev:10,data:x.contract_id==='target'?{...x.data,...diff}:{...x.data,confirmed:true}})));
 } finally { await db.close(); }
});
