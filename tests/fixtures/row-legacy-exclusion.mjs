import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const literal=s=>"'"+s.replaceAll("'","''")+"'";
const geom={type:'LineString',coordinates:[[101,6],[101.01,6.01]]};
const row=(side,start,end)=>({section_id:'sectionA',side,km_start_m:start,km_end_m:end,geometry:geom});
const cast=x=>literal(JSON.stringify(x))+'::jsonb';
const put=(side,start,end)=>'select public.pn2_highway_upsert_row_segment('+cast(row(side,start,end))+')';
const flip=id=>"select public.pn2_highway_toggle_active('row',"+literal(id)+",true)";
const prep=(file,rows)=>"select public.pn2_highway_stage_import("+cast({kind:'row_csv',file_name:file,
 file_sha256:(file==='reject.csv'?'d':file==='race.csv'?'c':'e').repeat(64),rows:rows.map(normalized=>({normalized}))})+");";
const commit=id=>'select public.pn2_highway_commit_import('+literal(id)+');';
const read="select jsonb_build_object('rows',(select count(*) from doh_highway_row_segments),'audit',(select count(*) from doh_highway_audit_log),'receipt',(select count(*) from pn_row_csv_test.preview_stage where receipt is not null),'batches',(select jsonb_object_agg(file_name,status) from doh_highway_import_batches));";

/** Verify the migration and actual legacy write paths only in a disposable database.
 * @param {object} connection Hosted fixture adapters.
 * @param {Function} connection.scalar Execute SQL in the isolated container.
 * @param {Function} connection.reject Assert SQLSTATE 23P01 with no commit.
 * @param {Function} [connection.race] Coordinate two real PostgreSQL clients.
 * @returns {Promise<void>} All atomicity and compatibility assertions.
 */
export async function verifyLegacyRowExclusion({scalar,reject,race}){
 const migration=await readFile(new URL('../../supabase/migrations/20261214160000_highway_row_active_interval_guard.sql',import.meta.url),'utf8');
 await scalar('create schema if not exists extensions;');
 await scalar(migration);
 await scalar(migration); // Reapplying is an intentional no-op.
 const constraint=await scalar("select count(*) from pg_constraint where conrelid='public.doh_highway_row_segments'::regclass and conname='doh_highway_row_active_interval_excl' and contype='x';");
 assert.equal(constraint,'1');
 await scalar("insert into doh_highway_row_segments(id,section_id,side,km_start_m,km_end_m,is_active) values ('inactive-cross','sectionA','both',430,440,false);");
 const batch=async (file,rows)=>{
  await scalar(prep(file,rows));
  const bid=await scalar('select id from doh_highway_import_batches where file_name='+literal(file)+';');
  assert.match(bid,/^HWY-B-[A-Z0-9]+$/);
  assert.equal(await scalar('select count(*) from doh_highway_import_rows where batch_id='+literal(bid)+" and jsonb_array_length(errors)>0;"),'0');
  return bid;
 };
 const bad=await batch('reject.csv',[row('right',405,410),row('both',420,445)]);
 const before=JSON.parse(await scalar(read));
 if(race)await race(put('left',410,450),flip('inactive-cross'));
 else await scalar(put('left',410,450));
 const after=JSON.parse(await scalar(read));
 assert.equal(after.rows,before.rows+1);
 assert.equal(after.audit,before.audit+1);
 assert.equal(after.receipt,before.receipt);
 assert.equal(await scalar("select is_active from doh_highway_row_segments where id='inactive-cross';"),'f');
 await reject(flip('inactive-cross'));
 await reject(put('both',410,450)); // Exact stations, different side; reaches native constraint.
 await reject(commit(bad)); // Earlier adjacent row in same batch must not survive.
 assert.deepEqual(JSON.parse(await scalar(read)),after);
 assert.equal(await scalar("select count(*) from doh_highway_row_segments where km_start_m=405 and km_end_m=410;"),'0');
 if(race)await race(put('left',455,465),put('both',458,460),true);
 assert.equal(await scalar("select count(*) from doh_highway_row_segments where km_start_m=455 or km_start_m=458;"),race?'1':'0');
 if(race){
  const raceBatch=await batch('race.csv',[row('right',465,470),row('both',475,485)]);
  const prior=JSON.parse(await scalar(read));
  await race(put('left',470,490),commit(raceBatch));
  const latest=JSON.parse(await scalar(read));
  assert.equal(latest.rows,prior.rows+1);assert.equal(latest.audit,prior.audit+1);
  assert.equal(latest.batches['race.csv'],prior.batches['race.csv']);
  assert.equal(latest.receipt,prior.receipt);
  assert.equal(await scalar('select count(*) from doh_highway_row_segments where km_start_m=465;'),'0');
 }
 const good=await batch('adjacent.csv',[row('both',450,455)]);
 await scalar(commit(good));
 assert.equal(await scalar("select count(*) from doh_highway_row_segments where km_start_m=450 and km_end_m=455;"),'1');
 assert.equal(JSON.parse(await scalar(read)).batches['reject.csv'],after.batches['reject.csv']);
 assert.equal(JSON.parse(await scalar(read)).receipt,before.receipt);
}
