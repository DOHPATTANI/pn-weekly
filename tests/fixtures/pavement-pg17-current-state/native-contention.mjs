import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
const cid=process.env.PN_QA_POSTGRES_CONTAINER;
assert.match(cid??'',/^[a-f0-9]{64}$/,'refuse any non-CI local Docker container');
assert.equal(execFileSync('docker',['inspect','--format','{{index .Config.Labels "org.pn-weekly.fixture"}}',cid],{encoding:'utf8'}).trim(),'pn402394-cloud-review','refuse unlabeled container');
const app='pn394_synthetic_';
const session=()=>{
 const p=spawn('docker',['exec','-i',cid,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','postgres','-d','pn_cloud_402394_fixture'],{timeout:30000});
 let stdout='',stderr='';p.stdout.on('data',d=>stdout+=d);p.stderr.on('data',d=>stderr+=d);p.stdin.on('error',()=>{});
 const done=new Promise((res,rej)=>{p.on('error',rej);p.on('close',code=>res({code,stdout,stderr}));});
 return {p,done};
};
const scalar=async(sql)=>{const s=session();s.p.stdin.end(sql+'\n');const o=await s.done;assert.equal(o.code,0,o.stderr);return o.stdout.trim();};
const js=(v)=>"'"+JSON.stringify(v).replaceAll("'","''")+"'::jsonb";
const poll=async(fn)=>{const end=Date.now()+10000;while(Date.now()<end){const v=await fn();if(v)return v;await delay(75);}throw new Error('native contention barrier timed out')};
const seed=`
insert into public.doh_highway_routes(id,route_code,official_name) values('qa-route','0043','Synthetic highway');
insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,reference_geom,km_direction_status)
values('qa-section','qa-route','0301','Synthetic section',0,500,'{"type":"LineString","coordinates":[[101,6],[101.02,6.02]]}','ascending');
insert into public.doh_highway_pavement_segments(id,section_id,km_start_m,km_end_m,surface_type,details,updated_at) values
('qa-first','qa-section',100,200,'asphalt','{"road_type":"main","lanes_left":2,"lanes_right":1}','2026-01-01T00:00:00Z'),
('qa-stale','qa-section',200,300,'asphalt','{"road_type":"main","lanes_left":2,"lanes_right":1}','2026-01-01T00:00:00Z');`;
const normalized=(id,a,b)=>({normalized:{section_id:'qa-section',side:'both',lane:'all',surface_type:'asphalt',km_start_m:a,km_end_m:b,pavement_expected_id:id,pavement_expected_updated_at:'2026-01-01T00:00:00Z',pavement_details_v2:{lanes_left:3}}});
const payload={kind:'pavement_xml',file_name:'synthetic.csv',file_sha256:'a'.repeat(64),rows:[normalized('qa-first',100,200),normalized('qa-stale',200,300)]};
const stage=JSON.parse(await scalar(seed+'\nset role anon; select public.pn2_highway_stage_import('+js(payload)+');'));
assert.equal(stage.batch.error_count,0,JSON.stringify(stage.rows));assert.equal(stage.batch.row_count,2);
const status=async()=>JSON.parse(await scalar(`select jsonb_build_object('rows',(select jsonb_agg(jsonb_build_array(id,lanes_total,details->>'lanes_right') order by id) from public.doh_highway_pavement_segments),'audit',(select count(*) from public.doh_highway_audit_log),'batch',(select status from public.doh_highway_import_batches where id='${stage.batch.id}'));`));
const pre=await status();
const writer=session();let waiter;
try{
 const update={id:'qa-stale',section_id:'qa-section',side:'both',lane:'all',surface_type:'asphalt',km_start_m:200,km_end_m:300,lanes_left:4,lanes_right:1,road_type:'main'};
 writer.p.stdin.write(`set application_name='${app}writer';begin;set local role anon;select public.pn2_highway_upsert_pavement_segment(${js(update)});\n`);
 const pid=await poll(async()=>Number(await scalar(`select pid from pg_stat_activity where application_name='${app}writer' and state='idle in transaction';`)));
 waiter=session();
 waiter.p.stdin.end(`set application_name='${app}waiter';set statement_timeout='20s';set role anon;select public.pn2_highway_commit_import('${stage.batch.id}');\n`);
 const key="hashtextextended('00000000-0000-0000-0000-000000000001:highway_p2',0)";
 const waiting=await poll(async()=>Number(await scalar(`select w.pid from pg_locks w join pg_stat_activity s using(pid) join pg_locks h on h.locktype=w.locktype and h.database=w.database and h.classid=w.classid and h.objid=w.objid and h.objsubid=w.objsubid where s.application_name='${app}waiter' and w.locktype='advisory' and not w.granted and w.objsubid=1 and w.classid::bigint=((${key} >> 32) & 4294967295) and w.objid::bigint=(${key} & 4294967295) and h.pid=${pid} and h.granted;`)));
 assert.notEqual(waiting,pid);assert.deepEqual(await status(),pre);
 writer.p.stdin.end('commit;\n');assert.equal((await writer.done).code,0);
 const rejected=await waiter.done;assert.notEqual(rejected.code,0);assert.match(rejected.stderr,/P0001:.*ข้อมูลผิวทางเปลี่ยนหลังตรวจไฟล์/u);
 assert.deepEqual(await status(),{rows:[['qa-first',3,'1'],['qa-stale',5,'1']],audit:pre.audit+1,batch:'staged'});
 console.log('PASS native PG17 exact P2 advisory blocking, stale legacy CAS, unaffected first row, stable staged receipt and audit');
}finally{writer.p.kill();waiter?.p.kill();}
