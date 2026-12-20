import assert from 'node:assert/strict';
import test from 'node:test';
import {makeRowEndpointDB,migration} from './fixture.mjs';
const db=await makeRowEndpointDB();
await db.exec(migration);
const q=async (sql,args=[]) =>(await db.query(sql,args)).rows;
const read=async(id='selected')=>(await q('select public.pn2_highway_read_row_endpoint_draft_v1($1) as result',[id]))[0].result;
const save=async(expected,coords,id='selected')=>(await q('select public.pn2_highway_save_row_endpoint_draft_v1($1,$2::jsonb,$3::jsonb) as result',[id,JSON.stringify(expected),JSON.stringify(coords)]))[0].result;
const points=[[101.01,6.71],[101.01050,6.7104]];
const alt=[[101.01,6.71],[101.01051,6.71042]];
let accepted;
await test('public RPC returns draft capability and fails closed for unsupported/inactive rows',async()=>{
 await db.exec('set role anon');const r=await read();
 assert.equal(r.supportsRowEndpointDraftV1,true);assert.equal(r.status,'ready');assert.equal(r.expected.draftRevision,0);
 assert.equal(r.expected.basis.kmStartM,69759);assert.equal(r.draft,null);
 for(const id of ['inactive','unrelated',null])assert.equal((await read(id)).status,'unsupported');
 await assert.rejects(q('select * from public.doh_highway_row_endpoint_drafts_v1'),{code:'42501'});
 await assert.rejects(q("select public.pn2_highway_row_endpoint_draft_source_v1('selected')"),{code:'42501'});
 await db.exec('reset role');
});
await test('explicit save and reopen changes only selected draft; trusted scope/coordinates remain unchanged',async()=>{
 const oldRows=await q('select * from public.doh_highway_row_segments order by id'),oldSection=await q('select * from public.doh_highway_control_sections');
 await db.exec('set role authenticated'); const initial=await read();
 accepted=await save(initial.expected,points);
 assert.equal(accepted.draft.status,'provisional'); assert.equal(accepted.expected.draftRevision,1);
 assert.deepEqual(accepted.draft.coordinates,points);assert.deepEqual(await read(),accepted);
 assert.equal((await read('next')).draft,null);
 assert.deepEqual(await save(accepted.expected,points),accepted); // no-op doesn't advance revision
 await db.exec('reset role');
 assert.deepEqual(await q('select * from public.doh_highway_row_segments order by id'),oldRows);
 assert.deepEqual(await q('select * from public.doh_highway_control_sections'),oldSection);
 const [row]=await q('select * from public.doh_highway_row_endpoint_drafts_v1');
 assert.equal(row.source_system,'doh_roadnet');assert.equal(row.source_geometry_revision,1);
});
await test('stale confirm tab, altered source proof, malformed or off-corridor coordinates reject without changing draft',async()=>{
 await db.exec('set role anon');
 const old=structuredClone(accepted.expected);old.draftRevision=0;
 await assert.rejects(save(old,alt),{code:'40001'});
 const forged=structuredClone(accepted.expected);forged.basis.sourceGeometryRevision=2;
 await assert.rejects(save(forged,alt),{code:'40001'});
 for(const invalid of [null,[],[points[0],points[0]],[[0,0],points[0]],[['101',6.8],points[0]]])
  await assert.rejects(save(accepted.expected,invalid),{code:'22023'});
 assert.deepEqual(await read(),accepted);await db.exec('reset role');
});
await test('ledger changes mark saved draft needs-review without silent replacement; source revision change disables capability for selected row',async()=>{
 await db.exec("update public.doh_highway_row_segments set row_width_left_m=25,updated_at='2026-12-20T18:00Z' where id='selected'");
 const changed=await read();
 assert.equal(changed.draft.status,'needs-review');assert.deepEqual(changed.draft.coordinates,points);
 await assert.rejects(save(accepted.expected,alt),{code:'40001'});
 const next=await save(changed.expected,alt);
 assert.equal(next.expected.draftRevision,2);assert.equal(next.draft.status,'provisional');
 await db.exec("update public.doh_highway_control_sections set geometry_revision=2");
 assert.equal((await read()).status,'unsupported');
 await assert.rejects(save(next.expected,alt),{code:'40001'});
 const [stored]=await q('select coordinates,revision,source_geometry_revision from public.doh_highway_row_endpoint_drafts_v1');
 assert.deepEqual(stored,{coordinates:alt,revision:2,source_geometry_revision:1});
});
await db.close();
