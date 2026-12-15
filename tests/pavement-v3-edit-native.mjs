import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
import {buildPavementExchangeCsv,readPavementExchangeCsv} from '../src/highway-import.js';
  const container = process.env.PN_QA_POSTGRES_CONTAINER;
  assert.match(container ?? '', /^[a-f0-9]{64}$/i, 'run only against the dedicated CI service container');
  const session = () => {
    const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-U', 'pn_fixture',
      '-d', 'pn_row_contention_fixture', '-qAt', '-v', 'ON_ERROR_STOP=1'], { timeout: 30000 });
    const output = { stdout: '', stderr: '' };
    child.stdout.on('data', (chunk) => { output.stdout += chunk; });
    child.stderr.on('data', (chunk) => { output.stderr += chunk; });
    child.stdin.on('error', () => {}); // Exit status/stderr, not a broken pipe, is authoritative.
    const done = new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('close', (code) => resolve({ ...output, code }));
    });
    return { child, output, done };
  };
  const scalar = async (sql) => {
    const { child, done } = session();
    child.stdin.end(sql + '\n');
    const out = await done;
    assert.equal(out.code, 0, out.stderr);
    return out.stdout.trim();
  };
  const poll = async (predicate, message) => {
    const end = Date.now() + 10000;
    while (Date.now() < end) {
      const value = await predicate();
      if (value) return value;
      await delay(75);
    }
    assert.fail(message);
  };
const sqlJson=value=>"'"+JSON.stringify(value).replaceAll("'","''")+"'::jsonb";
await installPGliteSupabaseFixture({exec:scalar});
for(const name of ['20261208112158_highway_registry.sql','20261208130338_highway_phase2.sql','20261212101000_highway_segment_open_writes.sql','20261213192249_highway_row_stored_distance.sql','20261214112700_highway_row_csv_skip_unchanged.sql']){
 await scalar(await readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8'));
}
await scalar(`
 insert into public.doh_highway_routes(id,route_code,official_name) values('qa-route','0042','Fixture');
 insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('qa-section','qa-route','0201','Fixture',1000,10000);
 insert into public.doh_highway_pavement_segments(id,section_id,survey_year,side,lane,surface_type,km_start_m,km_end_m,details,updated_at)
 values('main-id','qa-section',2569,'both','all','AC.',1000,2000,'{"road_type":"ทางหลัก","note":"main stays"}','2026-01-01T00:00:00Z');
`);
await scalar(await readFile(new URL('./fixtures/pavement-v3-edit-proof.sql',import.meta.url),'utf8'));
const base={id:'parallel-id',section:'qa-section',year:2569,side:'both',lane:'all',type:'parallel',start:1000,end:2000};
const call=d=>'select qa_pav.write_row('+sqlJson(d)+');';
const stage=(id,d)=>scalar("select qa_pav.stage('"+id+"',"+sqlJson([d])+');');
const confirm=id=>"select qa_pav.confirm('"+id+"');";
const snapshot=async()=>JSON.parse(await scalar("select jsonb_agg(to_jsonb(p) order by id) from doh_highway_pavement_segments p;"));
const receipt=id=>scalar("select coalesce(receipt,'null') from qa_pav.stages where id='"+id+"';");
await scalar(call(base));
const [main,parallel]=await snapshot();
const [parsed]=readPavementExchangeCsv(buildPavementExchangeCsv([{route_code:'0042',section_code:'0201',km_start_m:1000,km_end_m:2000,side:'both',road_type:'ทางขนาน',mission:'csv new',note:null}]));
assert.deepEqual([parsed.route_code,parsed.section_code,parsed.note],['0042','0201','']);
const staged={...base,action:'edit',updated_at:parallel.updated_at,mission:parsed.mission,note:parsed.note};
await stage('stale',staged);
assert.deepEqual(await snapshot(),[main,parallel]);
assert.equal(await receipt('stale'),'null');
const writer=session();let waiter;
try{
 writer.child.stdin.write("set application_name='pn_pav_manual'; begin; "+call({...staged,note:'manual wins',mission:null})+"\n");
 const writerPid=await poll(async()=>Number(await scalar("select pid from pg_stat_activity where application_name='pn_pav_manual' and state='idle in transaction';")),'manual SQL did not reach hold barrier');
 waiter=session();
 waiter.child.stdin.end("set application_name='pn_pav_csv'; set statement_timeout='18s'; \\set VERBOSITY verbose\n".replace('; \\set',';\n\\set')+confirm('stale')+'\n');
 const waiterPid=await poll(async()=>Number(await scalar("select pid from pg_stat_activity where application_name='pn_pav_csv' and wait_event_type='Lock' and wait_event='advisory' and "+writerPid+"=any(pg_blocking_pids(pid));")),'CSV never actually waited behind the manual writer');
 assert.notEqual(writerPid,waiterPid);
 assert.deepEqual(await snapshot(),[main,parallel]);
 writer.child.stdin.end('commit;\n');
 const [a,b]=await Promise.all([writer.done,waiter.done]);
 assert.equal(a.code,0,a.stderr);
 assert.notEqual(b.code,0);
 assert.match(b.stderr,/40001.*stale review/);
 assert.equal(await receipt('stale'),'null');
 const [afterMain,afterManual]=await snapshot();
 assert.deepEqual(afterMain,main);
 assert.equal(afterManual.id,parallel.id);
 assert.equal(afterManual.details.note,'manual wins');
 assert.equal(afterManual.details.mission,undefined);
 const fresh={...staged,updated_at:afterManual.updated_at};
 await stage('fresh',fresh);
 assert.deepEqual(await snapshot(),[main,afterManual]);
 assert.deepEqual(JSON.parse(await scalar(confirm('fresh'))),[parallel.id]);
 assert.equal(await receipt('fresh'),'["parallel-id"]');
 assert.deepEqual(JSON.parse(await scalar(confirm('fresh'))),[parallel.id]);
 const [finalMain,afterRetry]=await snapshot();
 assert.deepEqual(finalMain,main);
 assert.equal(afterRetry.id,parallel.id);
 assert.equal(afterRetry.lane,'all');
 assert.equal(afterRetry.road_type_key,'parallel');
 assert.equal(afterRetry.details.note,'manual wins');
 assert.equal(afterRetry.details.mission,'csv new');
 console.log('PASS: holder PID '+writerPid+' blocked distinct CSV PID '+waiterPid+' on real advisory lock; stale 40001 left receipt empty; fresh CSV preserved main/parallel IDs and the manually saved blank CSV field.');
}finally{
 writer.child.kill();
 waiter?.child.kill();
}

const [beforeReverseMain,beforeReverse]=await snapshot();
const reverse={...staged,updated_at:beforeReverse.updated_at,mission:'csv wins first',note:''};
await stage('reverse',reverse);
await stage('reverse-stale-preview',{...reverse,mission:'stale csv'});
const winner=session();let formWaiter;
try{
 winner.child.stdin.write("set application_name='pn_pav_csv_first'; begin; "+confirm('reverse')+"\n");
 const winnerPid=await poll(async()=>Number(await scalar("select s.pid from pg_stat_activity s join pg_locks l on l.pid=s.pid where application_name='pn_pav_csv_first' and s.state='idle in transaction' and l.locktype='advisory' and l.granted;")),'CSV never reached the locked transaction barrier');
 formWaiter=session();
 formWaiter.child.stdin.end("set application_name='pn_pav_form_wait'; set statement_timeout='18s';\n\\set VERBOSITY verbose\n"+call({...reverse,note:'stale form',mission:null})+'\n');
 const formPid=await poll(async()=>Number(await scalar("select pid from pg_stat_activity where application_name='pn_pav_form_wait' and wait_event_type='Lock' and wait_event='advisory' and "+winnerPid+"=any(pg_blocking_pids(pid));")),'form never actually waited behind CSV');
 assert.notEqual(winnerPid,formPid);
 assert.deepEqual(await snapshot(),[beforeReverseMain,beforeReverse]);
 assert.equal(await receipt('reverse'),'null');
 winner.child.stdin.end('commit;\n');
 const [first,second]=await Promise.all([winner.done,formWaiter.done]);
 assert.equal(first.code,0,first.stderr);
 assert.notEqual(second.code,0);
 assert.match(second.stderr,/40001.*stale or wrong-type target/);
 assert.equal(await receipt('reverse'),'["parallel-id"]');
 assert.deepEqual(JSON.parse(await scalar(confirm('reverse'))),[beforeReverse.id]);
 const [committedMain,committedParallel]=await snapshot();
 assert.deepEqual(committedMain,main);
 assert.equal(committedParallel.id,beforeReverse.id);
 assert.equal(committedParallel.details.mission,'csv wins first');
 assert.equal(committedParallel.details.note,beforeReverse.details.note);
 await assert.rejects(scalar(confirm('reverse-stale-preview')),/stale review/);
 assert.equal(await receipt('reverse-stale-preview'),'null');
 assert.deepEqual(await snapshot(),[main,committedParallel]);
 await scalar(call({...reverse,updated_at:committedParallel.updated_at,note:'fresh form',mission:''}));
 const [finalMain,finalParallel]=await snapshot();
 assert.deepEqual(finalMain,main);
 assert.equal(finalParallel.id,beforeReverse.id);
 assert.equal(finalParallel.road_type_key,'parallel');
 assert.equal(finalParallel.lane,'all');
 assert.equal(finalParallel.details.mission,'csv wins first');
 assert.equal(finalParallel.details.note,'fresh form');
 console.log('PASS reverse: CSV PID '+winnerPid+' blocked form PID '+formPid+'; stale form and stale CSV rejected; fresh form retained winning CSV value, same ID and intact main.');
}finally{
 winner.child.kill();
 formWaiter?.child.kill();
}
