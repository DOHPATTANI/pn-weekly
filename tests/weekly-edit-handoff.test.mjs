import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeeklyEditHandoff} from '../src/weekly-edit-handoff.js';
const scope=()=>({connection:{},online:true,reportId:'now',funding:'DOH',year:2569,revision:7});
const full=()=>({revision:7,projects:[{id:'a',year:2569,funding:'DOH'},{id:'b',year:2569,funding:'DOH'}],reports:[{id:'now',year:2569,funding:'DOH',locked:false,entries:{a:{actual:30},b:{actual:60}}}],contractRegistry:[],contractors:[],workNames:[]});
function setup(read){
 let current=scope();const events=[];
 const g=createWeeklyEditHandoff({readContext:()=>current,loadFullWorkspace:()=>{events.push('load');return read();},installFullWorkspace:d=>{events.push(['install',d.projects.length]);return true;},openEditor:x=>events.push(['edit',x.projectId])});
 return {g,events,get current(){return current},set current(x){current=x}};
}
test('double-click keeps first intent and opens only after a full workspace is installed',async()=>{
 let receive;const t=setup(()=>new Promise(r=>{receive=r;}));
 const a=t.g.begin('a'),b=t.g.begin('b');assert.equal(a,b);
 await Promise.resolve();assert.deepEqual(t.events,['load']);
 receive(full());assert.equal((await a).status,'editor-opened');assert.deepEqual(t.events,['load',['install',2],['edit','a']]);
});
test('partial, revision drift, locked report and missing entry never enable an editor',async()=>{
 for(const change of [d=>({...d,loadedScope:{}}),d=>({...d,revision:8}),d=>({...d,reports:[{...d.reports[0],locked:true}]}),d=>({...d,reports:[{...d.reports[0],entries:{b:{}}}]})]){
  const t=setup(async()=>change(full()));assert.equal((await t.g.begin('a')).status,'full-workspace-required');assert.deepEqual(t.events,['load']);
 }
});
test('offline and scope change suppress stale handoff',async()=>{
 const offline=setup(async()=>full());offline.current.online=false;
 assert.equal((await offline.g.begin('a')).reason,'offline');assert.deepEqual(offline.events,[]);
 let receive;const t=setup(()=>new Promise(r=>{receive=r;}));const p=t.g.begin('a');await Promise.resolve();
 t.current={...t.current,connection:{}};receive(full());
 assert.equal((await p).reason,'superseded');assert.deepEqual(t.events,['load']);
});

test('in-place report navigation does not mutate the captured edit scope',async()=>{
 let receive;const t=setup(()=>new Promise(r=>{receive=r;}));
 const pending=t.g.begin('a');await Promise.resolve();
 t.current.reportId='new-report';
 const d=full();d.reports.push({...d.reports[0],id:'new-report'});
 receive(d);
 assert.equal((await pending).reason,'superseded');
 assert.deepEqual(t.events,['load']);
});
