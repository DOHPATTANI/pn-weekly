import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../src/highway-rules.js';
import {createRowReadIntentPrototype} from '../src/roadnet-row-intents.prototype.js';

const registryData={routes:[{id:'r',route_code:'0042'}],sections:[
 {id:'s',route_id:'r',section_code:'0201',km_start_m:0,km_end_m:5000},
 {id:'other',route_id:'r',section_code:'0202',km_start_m:0,km_end_m:5000},
]};
const registry=scopeKey=>({scopeKey,registryScopeKey:scopeKey,registryData});
const row={id:'A',section_id:'s',side:'left',km_start_m:100,km_end_m:200};
const reply=(segments=[row])=>({kind:'row',section_id:null,segments});
const waitTurn=()=>Promise.resolve();

test('ordinary registry opens neither ledger; generic ROW editor and first tab share one proof',async()=>{
 const calls=[];
 const seam=createRowReadIntentPrototype({enabled:true,readRegistry:()=>registry('epoch-a'),
  request:async(rpc,body)=>{calls.push([rpc,body]);return reply([row,{...row,id:'B',section_id:'other'}]);}});
 assert.deepEqual(seam.badge(),{status:'idle',count:null});
 const editor=seam.manual('s'),tab=seam.tab();
 assert.equal(seam.badge().status,'loading');
 assert.deepEqual((await editor).rows,[row]);
 assert.equal((await tab).rows.length,2);
 assert.deepEqual(calls,[['pn2_highway_list_segments',
  {requested_kind:'row',requested_section_id:null,requested_survey_year:null}]]);
 assert.deepEqual(seam.badge({sectionId:'s'}),{status:'ready',count:1});
 const released=await seam.manual('s');
 released.rows[0].side='mutated';
 assert.equal((await seam.manual('s')).rows[0].side,'left');
});

test('existing planner receives mocked fresh section rows only; never called offline, never writes',async()=>{
 let online=true,bodyCalls=0,planCalls=0;
 const seam=createRowReadIntentPrototype({enabled:true,isOnline:()=>online,readRegistry:()=>registry('epoch-a'),
  request:async(rpc,body)=>{
   assert.equal(rpc,'pn2_highway_list_segments');
   assert.equal(body.requested_kind,'row');
   bodyCalls++;return reply([row,{...row,id:'B',section_id:'other'}]);
  },
  planPreview:({sectionId,csv,rows})=>{
   planCalls++;assert.equal(sectionId,'s');assert.equal(csv,'synthetic.csv');
   return {existing:rows.map(x=>x.id),committable:false};
  }});
 assert.deepEqual((await seam.preview('s','synthetic.csv')).preview,{existing:['A'],committable:false});
 online=false;
 const cached=await seam.manual('s');
 assert.deepEqual(cached.rows,[row]);
 assert.equal(cached.status,'cached');
 assert.equal(cached.current,false);
 assert.deepEqual(seam.badge(),{status:'cached',count:null});
 assert.equal((await seam.preview('s','synthetic.csv')).preview,null);
 assert.equal(bodyCalls,1);
 assert.equal(planCalls,1);
 assert.equal(seam.save,undefined);
 assert.equal(seam.export,undefined);
});

test('workspace swap while reading or planning discards the obsolete result',async()=>{
 let scope='a',finishPreview;
 const finish=[];
 const seam=createRowReadIntentPrototype({enabled:true,readRegistry:()=>registry(scope),
  request:async()=>new Promise(resolve=>finish.push(resolve)),
  planPreview:()=>new Promise(resolve=>{finishPreview=resolve;})});
 const older=seam.manual('s');await waitTurn();
 scope='b';
 const newer=seam.preview('s','synthetic.csv');await waitTurn();
 finish[0](reply());
 assert.equal((await older).status,'superseded');
 finish[1](reply());
 await new Promise(resolve=>setImmediate(resolve));
 scope='c';
 finishPreview({old:true});
 const answer=await newer;
 assert.equal(answer.preview,null);
 assert.equal(answer.status,'superseded');
 assert.equal(seam.badge().count,null);
});

test('fallback is permission-neutral; real empty is distinct from offline, stale and unsupported',async()=>{
 const fallback=[];
 const legacy=async data=>{fallback.push(data);return 'legacy';};
 const disabled=createRowReadIntentPrototype({legacy,request:()=>{throw Error('must not call');}});
 assert.equal(await disabled.manual('s'),'legacy');
 const unavailable=createRowReadIntentPrototype({enabled:true,legacy,readRegistry:()=>registry('a')});
 assert.equal(await unavailable.tab(),'legacy');
 assert.deepEqual(fallback,[{intent:'manual',sectionId:'s'},{intent:'tab'}]);
 let online=false,wrong=false;
 const seam=createRowReadIntentPrototype({enabled:true,isOnline:()=>online,readRegistry:()=>registry('a'),
  request:async()=>wrong?{status:403}:reply([])});
 assert.deepEqual(await seam.tab(),{status:'offline',rows:null,current:false});
 assert.equal(seam.badge().count,null);
 online=true;
 assert.deepEqual(await seam.tab(),{status:'ready',rows:[],current:true});
 assert.equal(seam.badge().count,0);
 seam.invalidate();
 assert.deepEqual(seam.badge(),{status:'stale',count:null});
 wrong=true;
 assert.equal((await seam.tab()).status,'error');
 assert.equal(seam.badge().count,null);
 assert.equal(fallback.length,2,'malformed/denied results must not route around the normal transport');
 assert.equal((await seam.preview('s','fixture')).status,'unsupported');
 assert.equal((await seam.manual('not-a-section')).status,'unsupported');
});


test('new preview refreshes a warm ledger and withholds results invalidated mid-plan',async()=>{
 let reads=0,finish;
 const seam=createRowReadIntentPrototype({enabled:true,readRegistry:()=>registry('a'),
  request:async()=>reply([{...row,id:String(++reads)}]),
  planPreview:({rows})=>new Promise(resolve=>{assert.equal(rows[0].id,'2');finish=resolve;})});
 assert.equal((await seam.tab()).rows[0].id,'1');
 const pending=seam.preview('s','synthetic.csv');
 await new Promise(resolve=>setImmediate(resolve));
 seam.invalidate();
 finish({planned:true});
 assert.equal((await pending).preview,null);
 assert.equal(seam.badge().count,null);
 assert.equal(reads,2);
});
