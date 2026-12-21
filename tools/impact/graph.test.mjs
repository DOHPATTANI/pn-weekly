import test from 'node:test';
import assert from 'node:assert/strict';
import {graph,callers,balance,assess} from './graph.mjs';
import {readFileSync} from 'node:fs';
test('cross-file transitive calls, cycles and unknown syntax',()=>{
 const {nodes,errors}=graph({'a':'function f(){g()} function g(){h()}','b':'const h=()=>g()',bad:'function ('});
 assert.deepEqual(errors,['bad']);
 assert.equal(callers(nodes,[nodes[2].id]).size,3);
});
test('Weekly detail and summary have independent bindings',()=>{
 const nodes=graph({weekly:readFileSync('src/pages/weekly-table.js','utf8')}).nodes;
 assert.ok(nodes.find(n=>n.name==='weeklyDetailDialog').calls.includes('esc'));
 assert.ok(nodes.find(n=>n.name==='weeklySummary').calls.includes('computeStatusDistribution'));
});
test('historical balancing preserves the suite',()=>{
 assert.deepEqual(balance(['a','b','c'],{a:7,b:4,c:3},2).map(b=>b.ms),[7,7]);
});
test('a missed failing case and uncovered function are visible',()=>{
 const r=assess([],['f','g'],[{id:'x',hits:['other']}],[{id:'x',hits:['f'],failed:true}]);
 assert.deepEqual(r.missed,['x']); assert.deepEqual(r.missedFailures,['x']);assert.deepEqual(r.gaps,['g']);
});
