import test from 'node:test';
import assert from 'node:assert/strict';
import {graph,callers,balance,assess,comparisonEvidence,coverageEvidence} from './graph.mjs';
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

test('manifest runtime order parses the actual two split app sources with local attribution',()=>{
 const manifest=JSON.parse(readFileSync('src/manifest.json','utf8')), list=manifest['app.js'];
 const fragments=['src/operations.js','src/registry-dialogs.js'];
 assert.deepEqual(list.slice(list.indexOf(fragments[0]),list.indexOf(fragments[0])+2),fragments);
 const files=Object.fromEntries(Object.values(manifest).flat()
   .filter(f=>f.startsWith('src/')&&f.endsWith('.js')).map(f=>[f,readFileSync(f,'utf8')]));
 assert.equal(graph(Object.fromEntries(fragments.map(f=>[f,files[f]]))).errors.length,2);
 const {nodes,errors}=graph(files,manifest);
 assert.deepEqual(errors,[]);
 const spanning=nodes.find(n=>n.file===fragments[0]&&n.endFile===fragments[1]);
 assert.ok(spanning&&spanning.endLine>0,'a real crossing function retains its start and end source owners');
 for(const [name,file] of [['showFormError',fragments[0]],['svgIcon',fragments[1]]]){
   const fn=nodes.find(n=>n.name===name&&n.file===file);
   assert.ok(fn,name+' is attributed to the owning source');
   const source=files[file].replace(/\r\n/g,'\n');
   assert.equal(fn.line,source.slice(0,fn.start).split('\n').length);
   assert.ok(fn.start<fn.end&&fn.end<=source.length);
 }
});
test('unowned input, missing test IDs or mismatched tree keep fallback full',()=>{
 const proof={statuses:[{status:0,files:['a.spec.ts'],sha:'a'.repeat(40),tree:'b'.repeat(40),
   lock:'c'.repeat(64),image:'sha256:'+'d'.repeat(64)}],plan:[{files:['a.spec.ts']}],
   sha:'a'.repeat(40),tree:'b'.repeat(40),lock:'c'.repeat(64),expected:['1'],observed:['1'],errors:[],missing:[]};
 assert.equal(comparisonEvidence(proof).complete,true);
 const errors=graph({'src/a.js':'const a=()=>1','src/unknown.js':'const x=()=>0'},{'app.js':['src/a.js']}).errors;
 assert.deepEqual(errors,['src/unknown.js']);
 for(const changed of [{errors},{observed:['2']},{expected:['1','1']},{tree:'f'.repeat(40)},
   {missing:['b.spec.ts']},{statuses:[]}]){
   assert.equal(comparisonEvidence({...proof,...changed}).fallback,'full');
 }
});

test('coverage proof rejects duplicates, missing and unexpected captures but preserves CSS-only always-run cases',()=>{
 const timing=[{id:'a'},{id:'css'},{id:'skipped',skipped:true}];
 const captures=[{id:'a',complete:true,hits:['app.js#f']},{id:'css',complete:true,hits:[]}];
 assert.deepEqual(coverageEvidence(timing,captures).errors,[]);
 assert.deepEqual(coverageEvidence(timing,captures).alwaysRun,['css']);
 assert.match(coverageEvidence(timing,[...captures,captures[0]]).errors.join(','),/duplicate:a/);
 assert.match(coverageEvidence(timing,captures.slice(0,1)).errors.join(','),/incomplete:css/);
 assert.match(coverageEvidence(timing,[...captures,{id:'foreign',complete:true,hits:[]}]).errors.join(','),/unexpected-id/);
});
