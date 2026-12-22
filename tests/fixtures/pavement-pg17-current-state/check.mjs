import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const base=JSON.parse(readFileSync(new URL('./oracle.json',import.meta.url)));
const table='doh_highway_row_segments';
const constraint='doh_highway_row_station_decimal_chk';
const expected="CHECK ((((km_start_m >= (0)::numeric) AND (km_start_m <= (2147483647)::numeric)) AND ((km_end_m >= (0)::numeric) AND (km_end_m <= (2147483647)::numeric)) AND (km_start_m = trunc(km_start_m, 2)) AND (km_end_m = trunc(km_end_m, 2))))";
const roundtrip="CHECK (((km_start_m >= (0)::numeric) AND (km_start_m <= (2147483647)::numeric) AND ((km_end_m >= (0)::numeric) AND (km_end_m <= (2147483647)::numeric)) AND (km_start_m = trunc(km_start_m, 2)) AND (km_end_m = trunc(km_end_m, 2))))";
const compareKeys=(x)=>Array.isArray(x)?x.map(compareKeys):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,compareKeys(x[k])])):x;
const key=(x)=>JSON.stringify(compareKeys(x));
// Parse both exact reviewed definitions against identical numeric columns. No permanent
// DDL, only a session-local relation in the dedicated disposable PostgreSQL service.
const query=()=>`BEGIN;
DO $guard$ BEGIN
 IF current_database() <> 'pn_cloud_402394_fixture' OR current_user <> 'postgres'
    OR current_setting('server_version_num') <> '170011' THEN
    RAISE EXCEPTION 'PG17.11 dedicated scratch is required';
 END IF;
END $guard$;
CREATE TEMP TABLE pn_review_station_decimal (km_start_m numeric, km_end_m numeric,
 CONSTRAINT pn_review_expected ${expected}, CONSTRAINT pn_review_roundtrip ${roundtrip}) ON COMMIT DROP;
WITH measured AS (${base.query})
SELECT jsonb_build_object('snapshot',measured.snapshot,'parse',jsonb_build_object(
 'name','${constraint}','table','${table}','expectedText',$$ ${expected}$$,
 'roundtripText',$$ ${roundtrip}$$,'normalized',
 (SELECT jsonb_object_agg(conname,pg_get_expr(conbin,conrelid,false))
 FROM pg_constraint WHERE conrelid='pg_temp.pn_review_station_decimal'::regclass))) FROM measured;
ROLLBACK;`;
const assertProof=(proof)=>{
 assert.equal(proof?.name,constraint);
 assert.equal(proof?.table,table);
 assert.equal(proof?.expectedText,' '+expected);
 assert.equal(proof?.roundtripText,' '+roundtrip);
 const terms=proof.normalized;
 assert.deepEqual(Object.keys(terms).sort(),['pn_review_expected','pn_review_roundtrip']);
 assert.equal(typeof terms.pn_review_expected,'string');
 assert.ok(terms.pn_review_expected.length>0);
 assert.equal(terms.pn_review_expected,terms.pn_review_roundtrip,'native parser did not prove equivalence');
};
const compare=({snapshot:observed,parse})=>{
 assert.equal(String(observed.server_version_num),'170011','requires exact native PG17.11');
 assertProof(parse);
 let passedNamedRoundtrip=false;
 for(const [collection,id] of [['tables','table'],['functions','signature']]){
  const want=base.snapshot[collection],got=observed[collection];
  assert.ok(Array.isArray(got));assert.equal(new Set(got.map(x=>x[id])).size,got.length);
  assert.deepEqual(got.map(x=>x[id]).sort(),want.map(x=>x[id]).sort(),collection+' identity set');
  for(const x of want){
   let y=got.find(v=>v[id]===x[id]);
   if(collection==='tables'&&x[id]===table){
    const targetExpected=x.constraints.filter(v=>v[0]===constraint), targetActual=y.constraints.filter(v=>v[0]===constraint);
    assert.deepEqual(targetExpected,[[constraint,expected]],'oracle expression changed');
    assert.equal(targetActual.length,1,'expected one named reviewed constraint');
    if(targetActual[0][1]===roundtrip){
     y={...y,constraints:y.constraints.map(v=>v[0]===constraint?[constraint,expected]:v)};
     passedNamedRoundtrip=true;
    }
   }
   assert.equal(key(y),key(x),collection+': '+x[id]);
  }
 }
 return passedNamedRoundtrip;
};
if(process.argv[2]==='--query') console.log(query());
else if(process.argv[2]==='--selftest'){
 const snap=structuredClone(base.snapshot);
 const find=(state)=>state.snapshot.tables.find(x=>x.table===table).constraints.find(x=>x[0]===constraint);
 const record={snapshot:snap,parse:{name:constraint,table,expectedText:' '+expected,roundtripText:' '+roundtrip,normalized:{pn_review_expected:'same simulated parser string',pn_review_roundtrip:'same simulated parser string'}}};
 assert.equal(compare(record),false);
 find(record)[1]=roundtrip;
 assert.equal(compare(record),true);
 for(const mutate of [
  x=>find(x)[1]=roundtrip.replace('>=','>'),x=>find(x)[1]=roundtrip.replace('2147483647','2147483646'),
  x=>find(x)[1]=roundtrip.replace(' AND (km_end_m = trunc(km_end_m, 2))',''),
  x=>find(x)[0]='renamed_constraint',x=>x.snapshot.tables.find(t=>t.table===table).table='wrong_table',
  x=>x.parse.name='different_constraint',x=>x.parse.table='wrong_table',x=>x.parse.normalized.pn_review_roundtrip='different',
  x=>delete x.parse.normalized,x=>x.snapshot.server_version_num='170012',
  x=>x.snapshot.functions[0].definition_sha256='changed',x=>x.snapshot.tables[0].acl='changed',
  x=>x.snapshot.tables[0].indexes.pop(),x=>x.snapshot.tables[0].constraints.pop()
 ]){
  const probe=structuredClone(record);mutate(probe);assert.throws(()=>compare(probe));
 }
 console.log('PASS strict oracle and one simulated named parser witness; 14 drift cases refused');
}else{
 const used=compare(JSON.parse(readFileSync(0,'utf8')));
 console.log(used?'PASS current-state metadata with exactly one native parser-attested station decimal roundtrip':'PASS exact current-state metadata');
}
