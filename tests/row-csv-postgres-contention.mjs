import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { installPGliteSupabaseFixture } from './pglite-supabase-fixture.mjs';
import {verifyLegacyRowExclusion} from './fixtures/row-legacy-exclusion.mjs';

const migrationNames = [
  '20261208112158_highway_registry.sql',
  '20261208130338_highway_phase2.sql',
  '20261212101000_highway_segment_open_writes.sql',
  '20261213192249_highway_row_stored_distance.sql',
  '20261214112700_highway_row_csv_skip_unchanged.sql',
];
const baseAt = '2026-12-11 07:30:00+00';
const original = { type: 'LineString', coordinates: [[101,6],[101.02,6.01]] };
const winner = { type: 'LineString', coordinates: [[101,6],[101.03,6.02]] };
const loser = { type: 'LineString', coordinates: [[101,6],[101.04,6.03]] };
const json = (value) => "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
const seed = [
  "insert into public.doh_highway_routes (id, route_code, official_name, updated_at) values ('routeA','0043','Synthetic route','" + baseAt + "');",
  "insert into public.doh_highway_control_sections (id,route_id,section_code,section_name,km_start_m,km_end_m,reference_geom,geometry_revision,km_direction_status,updated_at) values ('sectionA','routeA','0302','Synthetic section',0,500," + json(original) + ",5,'ascending','" + baseAt + "');",
  "insert into public.doh_highway_row_segments (id,section_id,side,km_start_m,km_end_m,geometry,geometry_revision,row_width_left_m,row_width_right_m,legal_reference,details,updated_at) values ('old','sectionA','left',100,200," + json(original) + ",3,5,9,'fixture law','{\"row_width_m\":17}','" + baseAt + "');",
].join('\n');

const a = "select public.pn2_highway_upsert_row_segment(" + json({
  id: 'old', section_id: 'sectionA', side: 'left', km_start_m: 100, km_end_m: 200,
  geometry: winner, row_width_left_m: 5, row_width_right_m: 9,
  row_width_m: 17, legal_reference: 'fixture law',
}) + ");";

const basis = {
  route_id: 'routeA', section_id: 'sectionA', route_code: '0043', network_owner_code: 'DOH',
  section_code: '0302', expected_route_updated_at: baseAt, expected_section_updated_at: baseAt,
  expected_reference_revision: 5, side: 'left', geometry_source: 'supplied_geojson', geometry: loser,
};
const staleRows = [
  { ...basis, action: 'insert', km_start_m: 200, km_end_m: 300 },
  { ...basis, action: 'replace', row_id: 'old', km_start_m: 100, km_end_m: 200,
    expected_updated_at: baseAt, expected_geometry_revision: 3 },
];
const stale = '00000000-0000-4000-8000-000000000001';
const fresh = '00000000-0000-4000-8000-000000000002';
const claims = (id) => [id, ...['a','b','c'].map((v) => v.repeat(64))].map((v) => "'" + v + "'").join(',');
const stage = (id, rows) => 'select pn_row_csv_test.stage_preview(' + claims(id) + ',' +
  json({ candidates: rows.map((payload, i) => ({ rowNumber: i+1, payload })), shot: {}, csv: 'synthetic' }) + ');';
const confirm = (id, rows) => 'select pn_row_csv_test.confirm_preview(' + claims(id) + ',' + json(rows) + ",'[]'::jsonb) as result;";
const receipt = (id) => "select coalesce(receipt,'null'::jsonb) as receipt from pn_row_csv_test.preview_stage where handle='" + id + "';";
const b = confirm(stale, [1,2]);
const both = confirm(fresh, [1,2]);
const different = confirm(fresh, [1]);
const mismatch = /receipt selection mismatch/;
const snapshot = "select jsonb_build_object('rows', (select count(*) from public.doh_highway_row_segments), 'audit', (select count(*) from public.doh_highway_audit_log), 'revision', geometry_revision, 'geometry', geometry, 'left', row_width_left_m, 'right', row_width_right_m, 'total', details->'row_width_m', 'law', legal_reference) as snapshot from public.doh_highway_row_segments where id='old';";
const expected = (geometry, revision, audit) => ({
  rows: 1, audit, revision, geometry, left: 5, right: 9, total: 17, law: 'fixture law',
});
const staleError = /stale or changed immutable ROW segment/;

async function setup(exec) {
  await installPGliteSupabaseFixture({exec});
  for (const name of migrationNames) {
    await exec(await readFile(new URL('../supabase/migrations/' + name, import.meta.url), 'utf8'));
  }
  await exec(await readFile(new URL('./fixtures/row-csv-atomic-prototype.sql', import.meta.url), 'utf8'));
  await exec(seed);
  await exec(stage(stale, staleRows));
  await exec(stage(fresh, [staleRows[0], { ...staleRows[0], km_start_m: 300, km_end_m: 400 }]));
}

if (process.argv[2] === '--pglite-fixture') {
  const { PGlite } = await import('@electric-sql/pglite');
  const {btree_gist}=await import('@electric-sql/pglite/contrib/btree_gist');
  const db = new PGlite({extensions:{btree_gist}});
  try {
    await setup((sql) => db.exec(sql));
    assert.deepEqual((await db.query(snapshot)).rows[0].snapshot, expected(original, 3, 0));
    await db.exec(a);
    await assert.rejects(db.exec(b), staleError);
    assert.deepEqual((await db.query(snapshot)).rows[0].snapshot, expected(winner, 4, 1));
    assert.equal((await db.query(receipt(stale))).rows[0].receipt, null);
    await db.exec('begin;');
    assert.equal((await db.query(both)).rows[0].result.status, 'committed');
    assert.ok((await db.query(receipt(fresh))).rows[0].receipt);
    await db.exec('rollback;');
    assert.equal((await db.query(receipt(fresh))).rows[0].receipt, null);
    assert.deepEqual((await db.query(snapshot)).rows[0].snapshot, expected(winner, 4, 1));
    const initial = (await db.query(both)).rows[0].result;
    assert.equal(initial.status, 'committed');
    assert.deepEqual((await db.query(both)).rows[0].result, { status: 'replayed', result: initial.result });
    await assert.rejects(db.exec(different), mismatch);
    assert.deepEqual((await db.query(receipt(fresh))).rows[0].receipt, { selected: [1,2], remaps: [], result: initial.result });
    assert.deepEqual((await db.query(snapshot)).rows[0].snapshot, { ...expected(winner, 4, 1), rows: 3, audit: 3 });
    await verifyLegacyRowExclusion({scalar:async sql=>{
      const result=await db.exec(sql);
      const value=Object.values(result.at(-1)?.rows[0]??{})[0];
      return typeof value==='object'?JSON.stringify(value):typeof value==='boolean'?(value?'t':'f'):String(value??'');
    },reject:sql=>assert.rejects(db.exec(sql),e=>e.code==='23P01'&&e.constraint==='doh_highway_row_active_interval_excl')});
    console.log('PGlite fixture SQL and rollback passed (sequential only; no contention claim)');
  } finally {
    await db.close();
  }
} else {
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
  await setup(scalar);
  const writer = session();
  let waiter;
  try {
    writer.child.stdin.write("set application_name='pn_fixture_a'; begin;\n" + a + "\nselect 'writer-ready';\n");
    // Barrier uses server state (writer is idle *inside* its transaction),
    // independent of stdout buffering/OpenSSL behavior.
    const writerPid = await poll(async () => Number(await scalar(
      "select pid from pg_stat_activity where application_name='pn_fixture_a' and state='idle in transaction';",
    )), 'legacy writer never entered idle-in-transaction');
    assert.deepEqual(JSON.parse(await scalar(snapshot)), expected(original, 3, 0));
    waiter = session();
    waiter.child.stdin.end("set application_name='pn_fixture_b'; set statement_timeout='20s';\n" + b + '\n');
    const p2Key = "hashtextextended('00000000-0000-0000-0000-000000000001:highway_p2', 0)";
    const waiterPid = await poll(async () => Number(await scalar(
      "select w.pid from pg_locks w join pg_stat_activity s using(pid) " +
      "join pg_locks h on h.locktype=w.locktype and h.database=w.database " +
      "and h.classid=w.classid and h.objid=w.objid and h.objsubid=w.objsubid " +
      "where s.application_name='pn_fixture_b' and w.locktype='advisory' and not w.granted " +
      "and w.objsubid=1 and w.classid::bigint=((" + p2Key + " >> 32) & 4294967295) " +
      "and w.objid::bigint=(" + p2Key + " & 4294967295) " +
      "and h.pid=" + writerPid + " and h.granted;",
    )), 'candidate never blocked on the legacy writer’s exact :highway_p2 advisory lock');
    assert.notEqual(writerPid, waiterPid);
    assert.deepEqual(JSON.parse(await scalar(snapshot)), expected(original, 3, 0));
    writer.child.stdin.end('commit;\n');
    const committed = await writer.done;
    assert.equal(committed.code, 0, committed.stderr);
    const rejected = await waiter.done;
    assert.equal(rejected.code, 3, rejected.stderr); // psql ON_ERROR_STOP, not timeout/disconnect.
    assert.match(rejected.stderr, staleError);
    assert.deepEqual(JSON.parse(await scalar(snapshot)), expected(winner, 4, 1));
    assert.equal(JSON.parse(await scalar(receipt(stale))), null);
    console.log('PostgreSQL: candidate blocked on :highway_p2, rejected stale revision after commit, and rolled back its earlier selected insert and audit');
  } finally {
    writer.child.stdin.end();
    waiter?.child.stdin.end();
    await Promise.allSettled([writer.done, waiter?.done]);
  }
  // A successfully created receipt still rolls back together with its entire group.
  const discarded = await scalar('begin;\n' + both + '\n' + receipt(fresh) + '\nrollback;');
  const [provisional, provisionalReceipt] = discarded.split(/\r?\n/).map((line) => JSON.parse(line));
  assert.equal(provisional.status, 'committed');
  assert.deepEqual(provisionalReceipt, { selected: [1,2], remaps: [], result: provisional.result });
  assert.equal(JSON.parse(await scalar(receipt(fresh))), null);
  assert.deepEqual(JSON.parse(await scalar(snapshot)), expected(winner, 4, 1));

  // Hold the receipt and writes invisible until the competing transaction has blocked.
  const first = session();
  let replay;
  try {
    first.child.stdin.write("set application_name='pn_fixture_receipt_first'; begin;\n" + both + '\n');
    const holder = await poll(async () => Number(await scalar(
      "select pid from pg_stat_activity where application_name='pn_fixture_receipt_first' and state='idle in transaction';",
    )), 'first confirmation never reached its pre-commit barrier');
    replay = session();
    replay.child.stdin.end("set application_name='pn_fixture_receipt_replay'; set statement_timeout='20s';\n" + both + '\n');
    const blocked = await poll(async () => Number(await scalar(
      "select pid from pg_stat_activity where application_name='pn_fixture_receipt_replay' and " + holder + " = any(pg_blocking_pids(pid));",
    )), 'same-handle replay never blocked on first confirmation');
    assert.notEqual(holder, blocked);
    assert.equal(JSON.parse(await scalar(receipt(fresh))), null);
    assert.deepEqual(JSON.parse(await scalar(snapshot)), expected(winner, 4, 1));
    first.child.stdin.end('commit;\n');
    const committed = await first.done;
    const repeated = await replay.done;
    assert.equal(committed.code, 0, committed.stderr);
    assert.equal(repeated.code, 0, repeated.stderr);
    const initial = JSON.parse(committed.stdout.trim());
    assert.equal(initial.status, 'committed');
    assert.deepEqual(JSON.parse(repeated.stdout.trim()), { status: 'replayed', result: initial.result });
    const mismatchSession = session();
    mismatchSession.child.stdin.end(different + '\n');
    const rejected = await mismatchSession.done;
    assert.equal(rejected.code, 3, rejected.stderr);
    assert.match(rejected.stderr, mismatch);
    assert.deepEqual(JSON.parse(await scalar(receipt(fresh))), { selected: [1,2], remaps: [], result: initial.result });
    assert.deepEqual(JSON.parse(await scalar(snapshot)), { ...expected(winner, 4, 1), rows: 3, audit: 3 });
    console.log('PostgreSQL: same-handle replay returned the initial grouped result without repeat writes; other selection rejected');
  } finally {
    first.child.stdin.end();
    replay?.child.stdin.end();
    await Promise.allSettled([first.done, replay?.done]);
  }
  const sqlstate=/23P01.*doh_highway_row_active_interval_excl/s;
  const reject=async sql=>{
    const s=session();s.child.stdin.end("\\set VERBOSITY verbose\n"+sql+";\n");
    const result=await s.done;
    assert.equal(result.code,3,result.stderr);assert.match(result.stderr,sqlstate);
  };
  const race=async (winnerSql,waiterSql,rollback=false)=>{
    const holder=session();let wait;
    try{
      holder.child.stdin.write("set application_name='pn_row_excl_a'; begin;\n"+winnerSql+";\n");
      const pid=await poll(async()=>Number(await scalar("select pid from pg_stat_activity where application_name='pn_row_excl_a' and state='idle in transaction';")),'ROW holder not ready');
      wait=session();wait.child.stdin.end("\\set VERBOSITY verbose\nset application_name='pn_row_excl_b';set statement_timeout='12s';\n"+waiterSql+";\n");
      const pidB=await poll(async()=>Number(await scalar("select pid from pg_stat_activity where application_name='pn_row_excl_b' and "+pid+"=any(pg_blocking_pids(pid));")),'ROW contender did not block on actual holder');
      assert.notEqual(pid,pidB);
      holder.child.stdin.end(rollback?'rollback;\n':'commit;\n');
      const first=await holder.done,second=await wait.done;
      assert.equal(first.code,0,first.stderr);
      assert.equal(second.code,rollback?0:3,second.stderr);
      if(!rollback)assert.match(second.stderr,sqlstate);
    }finally{
      holder.child.stdin.end();wait?.child.stdin.end();
      await Promise.allSettled([holder.done,wait?.done]);
    }
  };
  await verifyLegacyRowExclusion({scalar,reject,race});
  console.log('PG17 same-workspace legacy RPC contention and ROW exclusion passed');
}
