import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHighwayController} from '../src/highway-controller.js';
import {selectAssetDiagramPavement,selectControlSectionTwoLaneDistance,selectPavementViewModel} from '../app.js';
import {selectAssetPavementTableRows} from '../src/pages/asset-history.js';

const section={id:'qa-s',kmStartM:1000,kmEndM:3000};
const summary={id:'qa-p',section_id:section.id,km_start_m:1000,km_end_m:3000,side:'both',lane:'all',road_type:'ทางหลัก',lanes_left:2,lanes_right:2};
const detail={...summary,surface_type:'AC.',median_type:'แบบสี',width_m:14,geometry:{type:'LineString',coordinates:[[101,6],[101.01,6.01]]}};
function fixture({deferPavementReads=true,missing=false}={}){
 const log=[];
 const host={cloudMode:true,online:true,view:'highways',DEFAULT_HIGHWAY_CONFIG:{},render(){},filterRoadnetSampleRegistry:registry=>({registry,excluded:new Set()}),filterRoadnetSampleSegments:rows=>rows??[]};
 const config={};
 host.cloud={config:()=>config,loadHighwayRegistryCloud:async()=>({routes:[],sections:[section]}),
  loadHighwayPavementDistanceCloud:async()=>{log.push('summary');if(missing)throw Error('RPC missing');return {kind:'pavement-distance-v1',segments:[summary]};},
  loadHighwaySegmentsCloud:async({kind,sectionId=null})=>{log.push(kind+(sectionId?':'+sectionId:''));return {kind,section_id:sectionId,segments:kind==='pavement'?[detail]:[]};}
 };
 return {c:createHighwayController(host,{deferPavementReads,deferRowReads:true}),host,log};
}
test('opt-in initial read keeps thin rows outside full ledger and selected diagram equals baseline',async()=>{
 const {c,log}=fixture(),state=c.highwayState;
 await c.loadHighwayRegistry({silent:true});
 assert.deepEqual(log,['summary']);
 assert.deepEqual(state.pavementSegments,[]);
 assert.deepEqual(state.pavementDistanceSegments,[summary]);
 assert.deepEqual(selectControlSectionTwoLaneDistance(section,state),selectControlSectionTwoLaneDistance(section,{pavementSegments:[detail]}));
 await c.loadAssetPavementSection(section.id);
 await c.loadAssetPavementSection(section.id);
 assert.deepEqual(log,['summary','pavement:qa-s']);
 assert.deepEqual(state.pavementSegments,[]);
 const context={sectionId:section.id,section,matched:true};
 const expected=selectAssetDiagramPavement(context,{pavementSegments:[detail]});
 assert.equal(expected.length,1);
 assert.deepEqual(selectAssetDiagramPavement(context,state),expected);
 state.tab='pavement';
 await c.loadHighwayRegistry({force:true,silent:true});
 assert.deepEqual(log,['summary','pavement:qa-s','pavement']);
 assert.deepEqual(state.pavementSegments,[detail]);
 assert.equal(state.deferredPavementStatus,'ready');
});
test('missing read capability uses full legacy reader, while the default never calls new RPC',async()=>{
 for(const [options,expected] of [[{missing:true},['summary','pavement']],[{deferPavementReads:false},['pavement']]]){
  const {c,log}=fixture(options);
  await c.loadHighwayRegistry({silent:true});
  assert.deepEqual(log,expected);
  assert.deepEqual(c.highwayState.pavementSegments,[detail]);
 }
});
test('an out-of-order section response cannot replace the selected diagram',async()=>{
 const {c,host}=fixture();
 await c.loadHighwayRegistry({silent:true});
 const gates=new Map();
 host.cloud.loadHighwaySegmentsCloud=({sectionId})=>new Promise(resolve=>gates.set(sectionId,resolve));
 const previous=c.loadAssetPavementSection('older'),current=c.loadAssetPavementSection(section.id);
 gates.get(section.id)({kind:'pavement',section_id:section.id,segments:[detail]});await current;
 gates.get('older')({kind:'pavement',section_id:'older',segments:[{...detail,section_id:'older'}]});await previous;
 assert.equal(c.highwayState.pavementDiagramSnapshot.id,section.id);
 assert.deepEqual(c.highwayState.pavementDiagramSnapshot.segments,[detail]);
 assert.deepEqual(c.highwayState.pavementSegments,[]);
});


test('contract and catalog route lookups do not read pavement until the registry needs it',async()=>{
 const {c,host,log}=fixture();
 for(const view of ['projects','catalog']){
  host.view=view;
  await c.loadHighwayRegistry({force:true,silent:true});
 }
 assert.deepEqual(log,[]);
 host.view='highways';
 await c.loadHighwayRegistry({force:true,silent:true});
 assert.deepEqual(log,['summary']);
});

test('direct Asset History asks only for the selected section and derives the same distance',async()=>{
 const {c,host,log}=fixture();
 host.view='assetHistory';
 await c.loadHighwayRegistry({silent:true});
 assert.deepEqual(log,[]);
 await c.loadAssetPavementSection(section.id);
 assert.deepEqual(log,['pavement:qa-s']);
 assert.deepEqual(c.highwayState.pavementSegments,[]);
 const context={matched:true,sectionId:section.id,section};
 assert.deepEqual(selectAssetPavementTableRows(context,c.highwayState,selectPavementViewModel).map(row=>row.id),[detail.id]);
 assert.deepEqual(selectAssetPavementTableRows({...context,sectionId:'other'},c.highwayState,selectPavementViewModel),[]);
 assert.deepEqual(selectControlSectionTwoLaneDistance(section,c.highwayState),selectControlSectionTwoLaneDistance(section,{pavementSegments:[detail]}));
});

test('manual editor never opens with a thin or incomplete ledger',async()=>{
 const {c,host,log}=fixture();
 await c.loadHighwayRegistry({silent:true});
 const baseline=host.cloud.loadHighwaySegmentsCloud;
 let modal=0,toast='';
 Object.assign(host,{modal(){modal++;},toast(message){toast=message;},esc:String,formatControlSectionOption:()=>'',$:()=>null});
 host.cloud.loadHighwaySegmentsCloud=async()=>{log.push('rejected full');return {kind:'pavement-distance-v1',segments:[summary]};};
 await c.openPnPublicManualDialog();
 assert.equal(modal,0);
 assert.match(toast,/โหลดบัญชีผิวทาง/);
 assert.deepEqual(c.highwayState.pavementSegments,[]);
 host.cloud.loadHighwaySegmentsCloud=baseline;
 await c.openPnPublicManualDialog();
 assert.equal(modal,1);
 assert.deepEqual(log,['summary','rejected full','pavement']);
 assert.deepEqual(c.highwayState.pavementSegments,[detail]);
});

test('scoped readback after a save stays outside a full ledger that was never loaded',async()=>{
 const {c,host}=fixture();
 host.view='assetHistory';
 await c.loadHighwayRegistry({silent:true});
 await c.loadAssetPavementSection(section.id);
 let refresh;
 const add={};
 Object.assign(host,{$:selector=>selector==='[data-hw-add-pavement-entry]'?add:null,$$:()=>[],
  destroyHighwayMap(){},createPnPavementDialogs(deps){refresh=deps.refreshHighwayPavementSection;return{openPnPavementForm(){}};}});
 c.bindHighways();
 add.onclick();
 const changed={...detail,lanes_right:1};
 host.cloud.loadHighwaySegmentsCloud=async({kind,sectionId})=>({kind,section_id:sectionId,segments:[changed]});
 assert.equal(await refresh(section.id),true);
 assert.deepEqual(c.highwayState.pavementSegments,[]);
 assert.deepEqual(c.highwayState.pavementDiagramSnapshot.segments,[changed]);
 assert.deepEqual(selectControlSectionTwoLaneDistance(section,c.highwayState),selectControlSectionTwoLaneDistance(section,{pavementSegments:[changed]}));
});
