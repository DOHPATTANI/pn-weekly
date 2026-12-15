import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHighwayController} from '../src/highway-controller.js';

const A={},B={};
function setup({enabled=false,connection=A}={}){
 let config=connection,row=async name=>({kind:'row',section_id:null,segments:[{id:name}]}),readRegistry;
 const calls=[];
 readRegistry=async name=>({routes:[{id:name}],sections:[],audit:[]});
 const host={view:'none',cloudMode:true,online:true,DEFAULT_HIGHWAY_CONFIG:{},render:()=>{},
  filterRoadnetSampleRegistry:registry=>({registry,excluded:new Set()}),filterRoadnetSampleSegments:rows=>rows??[],
  cloud:{config:()=>config,loadHighwayRegistryCloud:()=>readRegistry(config===A?'A':'B'),
   loadHighwaySegmentsCloud:async({kind})=>{
    const name=config===A?'A':'B';calls.push(name+':'+kind);
    return kind==='row'?row(name):{kind,section_id:null,segments:[]};
   }}};
 return {controller:createHighwayController(host,{deferRowReads:enabled}),calls,host,
  setConfig:value=>{config=value;},setRow:value=>{row=value;},setRegistry:value=>{readRegistry=value;}};
}
test('the shell opts in to deferred ROW; compatibility mode is eager without a deferred receipt',async()=>{
 const shell=await readFile(new URL('../src/operations.js',import.meta.url),'utf8');
 assert.match(shell,/createHighwayController\(\{[\s\S]*?\},\{deferRowReads:true,deferPavementReads:true\}\);/);
 const ordinary=setup();
 await ordinary.controller.loadHighwayRegistry({silent:true});
 assert.deepEqual(ordinary.calls,['A:pavement','A:row']);
 assert.equal(ordinary.controller.rowStatus(),null);
 const unbound=setup({enabled:true,connection:null});
 await unbound.controller.loadHighwayRegistry({silent:true});
 assert.deepEqual(unbound.calls,['B:pavement','B:row']);
 assert.equal(unbound.controller.rowStatus(),'idle');
});
test('warm epoch is not borrowed; active ROW reload establishes scope and failed response remains unknown',async()=>{
 const f=setup({enabled:true});
 await f.controller.loadHighwayRegistry({silent:true});
 assert.deepEqual(f.calls,['A:pavement']);
 f.controller.highwayState.tab='row';
 await f.controller.loadHighwayRegistry({force:true,silent:true});
 assert.equal(f.controller.rowStatus(),'ready');
 assert.deepEqual(f.controller.highwayState.rowSegments,[{id:'A'}]);
 f.host.online=false;
 assert.equal(f.controller.rowStatus(),'cached');
 await f.controller.loadHighwayRegistry({force:true,silent:true});
 assert.equal(f.controller.rowStatus(),'cached');
 assert.deepEqual(f.controller.highwayState.rowSegments,[{id:'A'}]);
 f.host.online=true;
 assert.equal(f.controller.rowStatus(),'idle');
 f.setConfig(B);f.controller.highwayState.tab='search';
 assert.equal(f.controller.rowStatus(),'idle');
 await f.controller.loadHighwayRegistry({silent:true});
 assert.deepEqual(f.calls,['A:pavement','A:pavement','A:row','B:pavement']);
 f.setRow(async()=>({kind:'row',section_id:'other',segments:[]}));
 f.controller.highwayState.tab='row';
 const failed=await f.controller.loadHighwayRegistry({force:true,silent:true});
 assert.deepEqual(failed,{pavement:true,row:false});
 assert.equal(f.controller.rowStatus(),'error');
 f.setRow(async()=>({kind:'row',section_id:null,segments:[]}));
 await f.controller.loadHighwayRegistry({force:true,silent:true});
 assert.equal(f.controller.rowStatus(),'ready');
 assert.deepEqual(f.controller.highwayState.rowSegments,[]);
});
test('workspace change discards a pending registry and does not present its old scope',async()=>{
 const f=setup({enabled:true});
 let release;
 f.setRegistry(()=>new Promise(resolve=>{release=resolve;}));
 const first=f.controller.loadHighwayRegistry({silent:true});
 f.setConfig(B);
 release({routes:[{id:'old'}],sections:[],audit:[]});
 await first;
 assert.equal(f.controller.rowStatus(),'idle');
 assert.deepEqual(f.calls,[]);
 assert.deepEqual(f.controller.highwayState.registryData.routes,[]);
});


test('workspace change during a ROW read discards its response without certifying a count',async()=>{
 const f=setup({enabled:true});
 let release;
 f.setRow(()=>new Promise(resolve=>{release=resolve;}));
 f.controller.highwayState.tab='row';
 const initial=f.controller.loadHighwayRegistry({silent:true});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.controller.rowStatus(),'loading');
 f.setConfig(B);
 release({kind:'row',section_id:null,segments:[{id:'old-row'}]});
 assert.deepEqual(await initial,{pavement:true,row:false});
 assert.equal(f.controller.rowStatus(),'idle');
 assert.deepEqual(f.controller.highwayState.rowSegments,[]);
});

test('cold force refresh keeps ROW deferred, and an observed A ? B ? A does not revive old counts',async()=>{
 const f=setup({enabled:true});
 await f.controller.loadHighwayRegistry({force:true,silent:true});
 assert.deepEqual(f.calls,['A:pavement']);
 assert.equal(f.controller.rowStatus(),'idle');
 f.controller.highwayState.tab='row';
 await f.controller.loadHighwayRegistry({force:true,silent:true});
 assert.equal(f.controller.rowStatus(),'ready');
 f.controller.highwayState.tab='search';
 await f.controller.loadHighwayRegistry({force:true,silent:true});
 assert.deepEqual(f.calls,['A:pavement','A:pavement','A:row','A:pavement','A:row']);
 f.setConfig(B);
 assert.equal(f.controller.rowStatus(),'idle');
 f.setConfig(A);
 assert.equal(f.controller.rowStatus(),'idle');
 await f.controller.loadHighwayRegistry({force:true,silent:true});
 assert.equal(f.controller.rowStatus(),'idle');
 assert.equal(f.calls.at(-1),'A:pavement');
});
