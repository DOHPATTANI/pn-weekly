import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../src/highway-rules.js';
import {createRoadnetBadgePrototype} from '../src/roadnet-tab-badge.prototype.js';

const registryData={routes:[{id:'r',route_code:'0042'}],
 sections:[{id:'s',route_id:'r',section_code:'0201',km_start_m:0,km_end_m:5000}]};
const fixture=(scopeKey='fixture/registry-A')=>({scopeKey,registryScopeKey:scopeKey,registryData});
const segment={id:'r1',section_id:'s',km_start_m:1000,km_end_m:2000,side:'left',
 survey_year:2569,surface_type:'AC',row_width_left_m:12};
const reply=(kind,segments=[segment])=>({kind,section_id:null,segments});

test('unknown cold badge makes no read; opened ledger projects real zero and exact counts without extra reads',async()=>{
 const calls=[];
 let online=true;
 const proto=createRoadnetBadgePrototype({readRegistry:fixture,isOnline:()=>online,
  request:async(name,payload)=>{calls.push([name,payload]);return reply(payload.requested_kind);}});
 await proto.event('startup',{tab:'sections'});
 assert.deepEqual(calls,[]);
 assert.deepEqual(proto.ledger('pavement'),{rows:null,status:'idle',count:null,badge:{text:'',description:'ยังไม่ได้โหลด'}});
 online=false;
 await proto.event('tab',{tab:'row'});
 assert.equal(proto.ledger('row').status,'offline');
 assert.equal(proto.ledger('row').count,null);
 assert.deepEqual(calls,[]);
 online=true;
 await proto.event('tab',{tab:'pavement'});
 assert.equal(proto.ledger('pavement',{surveyYear:2569,side:'left'}).count,1);
 assert.equal(proto.ledger('pavement',{surveyYear:2568}).badge.text,'0');
 assert.equal(proto.ledger('row').count,null);
 assert.deepEqual(calls,[['pn2_highway_list_segments',
  {requested_kind:'pavement',requested_section_id:null,requested_survey_year:null}]]);
 online=false;
 assert.deepEqual(proto.ledger('pavement'),{rows:[segment],status:'ready',count:null,badge:{text:'',description:'ข้อมูลที่โหลดไว้'}});
});

test('save/import/reconnect preserve warm rows, clear stale badge and refresh visited only',async()=>{
 const calls=[];
 let online=true, respond;
 const proto=createRoadnetBadgePrototype({readRegistry:fixture,isOnline:()=>online,
  request:async(name,body)=>{calls.push(body.requested_kind);return new Promise(r=>{respond=r;});},
  refreshImportHistory:type=>calls.push('history:'+type)});
 const begin=proto.event('tab',{tab:'row'});
 await Promise.resolve();
 respond(reply('row'));await begin;
 assert.equal(proto.ledger('row',{widthMin:12}).count,1);
 const save=proto.event('save',{kind:'row'});
 await Promise.resolve();
 assert.equal(proto.ledger('row').badge.description,'กำลังโหลด');
 assert.deepEqual(proto.ledger('row').rows,[segment]);
 respond(reply('pavement',[]));await save;
 assert.deepEqual(proto.ledger('row'),{rows:[segment],status:'error',count:null,badge:{text:'',description:'โหลดไม่สำเร็จ'}});
 await proto.event('import',{kind:'pavement'});
 assert.deepEqual(calls,['row','row','history:import']);
 online=false;
 await proto.event('reconnect');
 assert.equal(proto.ledger('row').badge.description,'ข้อมูลยังไม่อัปเดต');
 assert.deepEqual(proto.ledger('row').rows,[segment]);
 online=true;
 const refresh=proto.event('reconnect');
 await Promise.resolve();
 respond(reply('row',[]));await refresh;
 assert.equal(proto.ledger('row').badge.text,'0');
 assert.deepEqual(calls,['row','row','history:import','history:reconnect','row']);
});

test('never mixes rows from old registry epoch or accepts section-limited result metadata',async()=>{
 let scope='old';const pending=[];
 const proto=createRoadnetBadgePrototype({readRegistry:()=>fixture(scope),
  request:async()=>new Promise(r=>pending.push(r))});
 const old=proto.event('tab',{tab:'pavement'});await Promise.resolve();
 scope='fresh';
 assert.equal(proto.ledger('pavement').rows,null);
 const current=proto.event('tab',{tab:'pavement'});await Promise.resolve();
 pending[0](reply('pavement',[{...segment,id:'old'}]));await old;
 assert.equal(proto.ledger('pavement').status,'loading');
 pending[1]({...reply('pavement'),section_id:'s'});await current;
 assert.equal(proto.ledger('pavement').rows,null);
 assert.equal(proto.ledger('pavement').count,null);
 assert.equal(proto.ledger('pavement').status,'error');
 const retry=proto.event('tab',{tab:'pavement'});await Promise.resolve();
 pending[2](reply('pavement'));await retry;
 assert.equal(proto.ledger('pavement').count,1);
});


test('new registry reconnect does not fetch a ledger only visited under the prior registry',async()=>{
 let scope='old';const calls=[];
 const proto=createRoadnetBadgePrototype({readRegistry:()=>fixture(scope),
  request:async(name,body)=>{calls.push(scope+':'+body.requested_kind);return reply(body.requested_kind);}});
 await proto.event('tab',{tab:'pavement'});
 await proto.event('tab',{tab:'row'});
 scope='current';
 await proto.event('reconnect');
 assert.deepEqual(calls,['old:pavement','old:row','current:row']);
 assert.equal(proto.ledger('pavement').count,null);
 assert.equal(proto.ledger('row').count,1);
});
