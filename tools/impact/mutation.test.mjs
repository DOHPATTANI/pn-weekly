import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// In-memory mutants only. The unmodified code must pass the same assertions first.
async function check(path, before, after, verify) {
  const source=readFileSync(path,'utf8');
  assert.equal(source.split(before).length,2,'Mutation target changed; review this test');
  const load=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
  verify(await load(source));
  const mutant=await load(source.replace(before,after));
  assert.throws(()=>verify(mutant),{code:'ERR_ASSERTION'});
}
test('Weekly detail hides Open unless requested',async()=>{
  await check('src/pages/weekly-table.js',"open?weeklyAction('open'","!open?weeklyAction('open'",m=>{
    const render=m.createWeeklyRenderers(()=>({esc:String})).detailDialog;
    for(const open of [true,false]) assert.equal(render('','',open,'',k=>'['+k+']').includes('[open]'),open);
  });
});
test('a missing upstream caller is detected',async()=>{
  const source=readFileSync('tools/impact/graph.mjs','utf8');
  const verify=fn=>assert.deepEqual([...fn([{id:'parent',targets:['leaf']}],['leaf'])],['leaf','parent']);
  const {callers}=await import('./graph.mjs');
  verify(callers);
  const mutant=source.slice(source.indexOf('export function callers'),source.indexOf('export function balance')).replace('result.add(parent)','result.add(id)');
  const m=await import('data:text/javascript;base64,'+Buffer.from(mutant).toString('base64'));
  assert.throws(()=>verify(m.callers),{code:'ERR_ASSERTION'});
});
