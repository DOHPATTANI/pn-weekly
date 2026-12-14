import test from 'node:test';
import assert from 'node:assert/strict';
import {openLiveRowFixture} from './fixtures/live-row-disposable-db.mjs';

test('isolated test DB executes actual stage and commit RPCs and is emptied',async()=>{
 const db=await openLiveRowFixture();
 const stage=(name,lo,hi)=>db.rpc('pn2_highway_stage_import',{payload:{kind:'row_csv',file_name:'synthetic-'+name+'.csv',file_sha256:(name==='overlap'?'a':'b').repeat(64),
  rows:[{row_no:1,normalized:{section_id:db.section,side:'both',km_start_m:lo,km_end_m:hi,row_width_left_m:5}}]
 }});
 const commit=batch=>db.rpc('pn2_highway_commit_import',{requested_batch_id:batch.id});
 try{
  const before=await db.counts();
  await assert.rejects(commit({id:'not-issued'}));
  const {batch:overlap}=await stage('overlap',10100,10250);
  const staged=await db.counts();
  await assert.rejects(commit(overlap),e=>e.code==='23P01'&&e.constraint==='doh_highway_row_active_interval_excl');
  const failed=await db.counts();
  assert.equal(failed.rows,before.rows);assert.equal(failed.audit,staged.audit);
  const {batch:adjacent}=await stage('adjacent',11000,11250);
  assert.equal((await commit(adjacent)).committed,1);
  assert.equal((await db.counts()).rows,before.rows+1);
  const real=await db.rpc('pn2_highway_list_segments',{requested_kind:'row'});
  assert.ok(real.segments.some(r=>r.section_id===db.section&&r.side==='both'&&r.km_start_m===11000));
 }finally{
  const clean=await db.cleanup();
  assert.ok(Object.values(clean.remaining).every(v=>v===0));
 }
});
