import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const base=JSON.parse(readFileSync(new URL('./oracle.json',import.meta.url)));
const sort=(x)=>Array.isArray(x)?x.map(sort):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])])):x;
const key=(x)=>JSON.stringify(sort(x));
const compare=(observed)=>{
 assert.equal(String(observed.server_version_num).slice(0,2),'17','requires native PostgreSQL 17 (not PGlite attestations)');
 for(const [collection,id] of [['tables','table'],['functions','signature']]){
  const expected=base.snapshot[collection];const actual=observed[collection];
  assert.ok(Array.isArray(actual));assert.equal(new Set(actual.map(x=>x[id])).size,actual.length);
  assert.deepEqual(actual.map(x=>x[id]).sort(),expected.map(x=>x[id]).sort(),collection+' identity set');
  for(const x of expected)assert.equal(key(actual.find(y=>y[id]===x[id])),key(x),collection+': '+x[id]);
 }
};
if(process.argv[2]==='--query') console.log('BEGIN READ ONLY;\n'+base.query+';\nROLLBACK;');
else if(process.argv[2]==='--selftest'){
 compare(base.snapshot);
 for(const mutate of [x=>x.functions.pop(),x=>x.functions[0].definition_sha256='bad',x=>x.tables[0].acl='bad',x=>x.tables[0].indexes.pop(),x=>x.server_version_num='180001']){
   const specimen=structuredClone(base.snapshot);mutate(specimen);assert.throws(()=>compare(specimen));
 }
 console.log('PASS metadata oracle comparator accepts exact and rejects missing/hash/ACL/index/major drift (self-test only)');
}else{
 compare(JSON.parse(readFileSync(0,'utf8')));
 console.log('PASS current-state metadata matches (no runtime/contention evidence)');
}
