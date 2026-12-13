import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
const migration = await readFile(new URL('../supabase/migrations/20261213182900_highway_row_stored_distance.sql',import.meta.url),'utf8');
const fixture = `create table public.doh_highway_row_segments (
 id text primary key, km_start_m integer not null check(km_start_m >= 0), km_end_m integer not null,
 row_width_m numeric, legal_reference text, check(km_end_m > km_start_m)
);`;

test('preexisting and later right-of-way lengths follow the exact endpoints with no write-field changes', async()=>{
 const db = new PGlite();
 try {
  await db.exec(fixture);
  await db.exec("insert into public.doh_highway_row_segments(id,km_start_m,km_end_m,row_width_m,legal_reference) values ('old',69759,69811,40,'existing')");
  await db.exec(migration);
  await db.exec(migration);
  let r = await db.query("select distance_km,row_width_m,legal_reference from public.doh_highway_row_segments where id='old'");
  assert.equal(r.rows[0].distance_km,'0.052');
  assert.equal(Number(r.rows[0].row_width_m),40);
  assert.equal(r.rows[0].legal_reference,'existing');
  await db.exec("update public.doh_highway_row_segments set km_end_m=69812 where id='old'; insert into public.doh_highway_row_segments(id,km_start_m,km_end_m) values ('new',0,113)");
  r = await db.query("select id,distance_km from public.doh_highway_row_segments order by id");
  assert.deepEqual(r.rows,[{id:'new',distance_km:'0.113'},{id:'old',distance_km:'0.053'}]);
  await assert.rejects(db.exec("update public.doh_highway_row_segments set distance_km=1 where id='old'"));
  await assert.rejects(db.exec("insert into public.doh_highway_row_segments(id,km_start_m,km_end_m) values ('invalid',10,10)"));
 } finally { await db.close(); }
});
test('an incompatible existing column is rejected instead of silently accepted',async()=>{
 const db = new PGlite();
 try{
  await db.exec(fixture);
  await db.exec('alter table public.doh_highway_row_segments add column distance_km integer default 0');
  await assert.rejects(db.exec(migration),/not the expected stored station difference/);
 } finally { await db.close(); }
});
