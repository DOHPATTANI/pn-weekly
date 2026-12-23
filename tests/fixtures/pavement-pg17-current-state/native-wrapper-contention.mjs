import {spawn,execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
const cid=process.env.PN_QA_POSTGRES_CONTAINER;
assert.match(cid??'',/^[a-f0-9]{64}$/,'refuse any non-CI local Docker container');
assert.equal(execFileSync('docker',['inspect','--format','{{index .Config.Labels "org.pn-weekly.fixture"}}',cid],{encoding:'utf8'}).trim(),'pn402394-cloud-review');
const app='pn394_wrapper_';
const session=()=>{
 const p=spawn('docker',['exec','-i',cid,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','postgres','-d','pn_cloud_402394_fixture'],{timeout:30000});
 let stdout='',stderr='';p.stdout.on('data',d=>stdout+=d);p.stderr.on('data',d=>stderr+=d);p.stdin.on('error',()=>{});
 const done=new Promise((res,rej)=>{p.on('error',rej);p.on('close',code=>res({code,stdout,stderr}));});
 return {p,done};
};
const scalar=async(sql)=>{const s=session();s.p.stdin.end(sql+'\n');const o=await s.done;assert.equal(o.code,0,o.stderr);return o.stdout.trim();};
const js=(v)=>"'"+JSON.stringify(v).replaceAll("'","''")+"'::jsonb";
const poll=async(fn)=>{const end=Date.now()+10000;while(Date.now()<end){const v=await fn();if(v)return v;await delay(75);}throw new Error('native contention barrier timed out')};
const proof=JSON.parse(readFileSync(new URL('./proof-sources.json',import.meta.url),'utf8'));
const readPinned=(text,expect)=>{assert.equal(typeof text,'string');assert.equal(createHash('sha256').update(text).digest('hex'),expect);return text};
const helpers=[
 readPinned(proof.validator,'ebca1572c2813781ed337881760211cbbbea32d58f71f3d18a5590f74372c440'),
 readPinned(proof.wrapper,'12890f58ef29576d1245bb12b187cae41720a11696318a32cc98fb44183bb6c1')
].join('\n');
assert.equal(await scalar("show server_version_num;"),'170011');
const seed=`
insert into public.doh_highway_routes(id,route_code,official_name) values('qa394-route','0097','Synthetic wrapper highway');
insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,reference_geom,km_direction_status)
values('qa394-section','qa394-route','0301','Synthetic section',0,500,'{"type":"LineString","coordinates":[[101,6],[101.02,6.02]]}','ascending');
insert into public.doh_highway_pavement_segments(id,section_id,km_start_m,km_end_m,surface_type,details,updated_at) values
('qa394-first','qa394-section',100,200,'asphalt','{"road_type":"main","lanes_left":2,"lanes_right":1}','2026-01-01T00:00:00Z'),
('qa394-stale','qa394-section',200,300,'asphalt','{"road_type":"main","lanes_left":2,"lanes_right":1}','2026-01-01T00:00:00Z');`;
await scalar(seed);
const status=async()=>JSON.parse(await scalar(`select jsonb_build_object('rows',(select jsonb_agg(jsonb_build_array(id,lanes_total,details->>'lanes_right',updated_at::text) order by id) from public.doh_highway_pavement_segments where id in ('qa394-first','qa394-stale')),'audit',(select count(*) from public.doh_highway_audit_log),'staged',(select count(*) from public.doh_highway_import_batches),'importRows',(select count(*) from public.doh_highway_import_rows));`));
const review=(first,second,sha)=>(`select pg_temp.confirm_pavement_multi_v1(${js({sha:sha.repeat(64),rows:[first,second].map(([id,, ,revision],i)=>({id,section:'qa394-section',route:'qa394-route',depot:null,lane:'all',start:100+i*100,end:200+i*100,roadKind:'main',revision,change:{lanes_left:3}}))})},true);`);
const before=await status();
const writer=session();let waiter;
try{
 const input={id:'qa394-stale',section_id:'qa394-section',side:'both',lane:'all',surface_type:'asphalt',km_start_m:200,km_end_m:300,lanes_left:4,lanes_right:1,road_type:'main'};
 writer.p.stdin.write(`set application_name='${app}writer';begin;set local role anon;select public.pn2_highway_upsert_pavement_segment(${js(input)});\n`);
 const pid=await poll(async()=>Number(await scalar(`select pid from pg_stat_activity where application_name='${app}writer' and state='idle in transaction';`)));
 waiter=session();
 waiter.p.stdin.end(`set application_name='${app}waiter';set statement_timeout='20s';${helpers}\n${review(...before.rows,'e')}\n`);
 const key="hashtextextended('00000000-0000-0000-0000-000000000001:highway_p2',0)";
 const waiting=await poll(async()=>Number(await scalar(`select w.pid from pg_locks w join pg_stat_activity s using(pid) join pg_locks h on h.locktype=w.locktype and h.database=w.database and h.classid=w.classid and h.objid=w.objid and h.objsubid=w.objsubid where s.application_name='${app}waiter' and w.locktype='advisory' and not w.granted and w.objsubid=1 and w.classid::bigint=((${key} >> 32) & 4294967295) and w.objid::bigint=(${key} & 4294967295) and h.pid=${pid} and h.granted;`)));
 assert.notEqual(waiting,pid);assert.deepEqual(await status(),before);
 writer.p.stdin.end('commit;\n');assert.equal((await writer.done).code,0);
 const rejected=await waiter.done;assert.notEqual(rejected.code,0);assert.match(rejected.stderr,/40001:/u);
 const after=await status();assert.deepEqual(after.rows[0],before.rows[0]);assert.deepEqual(after.rows[1].slice(0,3),['qa394-stale',5,'1']);
 assert.deepEqual([after.audit,after.staged,after.importRows],[before.audit+1,before.staged,before.importRows]);
 const accepted=JSON.parse(await scalar(helpers+'\n'+review(...after.rows,'f')));assert.deepEqual([accepted.committed,accepted.skipped],[2,0]);
 const fresh=await status();assert.deepEqual(fresh.rows.map(x=>x.slice(1,3)),[[4,'1'],[4,'1']]);assert.equal(fresh.staged,after.staged+1);assert.equal(fresh.importRows,after.importRows+2);
 assert.deepEqual(JSON.parse(await scalar(helpers+'\n'+review(...fresh.rows,'d'))),{committed:0,skipped:0});assert.deepEqual(await status(),fresh);
 console.log('PASS native exact wrapper: P2 lock, stale-last 40001 atomic no-stage/no-audit, scoped retry and true no-op');
}finally{writer.p.kill();waiter?.p.kill();}
