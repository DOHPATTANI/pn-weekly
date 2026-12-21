import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectPavementViewModel,selectRowViewModel} from '../src/highway-selectors.js';

const line=(...coords)=>({type:'LineString',coordinates:coords.map(x=>[x,6.75])});
const prev={id:'lower',route_id:'route',km_start_m:0,km_end_m:2208,reference_geom:line(100.98,101)};
const cur={id:'this',route_id:'route',km_start_m:2208,km_end_m:4416,reference_geom:line(101,101.01,101.02)};
const next={id:'higher',route_id:'route',km_start_m:4416,km_end_m:6624,reference_geom:line(101.02,101.04)};
const account={id:'A',section_id:cur.id,km_start_m:2208,km_end_m:3312,side:'left',survey_year:2569,surface_type:'AC',road_type:'ทางหลัก'};
const pavementAccount={...account,side:'both',lanes_left:1,lanes_right:0};
const select=(kind,sections,segments=[kind==='pavement'?pavementAccount:account],filters={})=>(kind==='pavement'?selectPavementViewModel:selectRowViewModel)({
 registryData:{sections,routes:[{id:'route',route_code:'0042'}]},[kind==='pavement'?'pavementSegments':'rowSegments']:segments,filters
});
for(const kind of ['pavement','row']){
 const record=kind==='pavement'?pavementAccount:account;
 test(kind+' inherits registered centreline, preserves filtering and table color metadata',()=>{
  const out=select(kind,[prev,cur,next]);
  assert.equal(out.mapFeatures.length,1);
  const f=out.mapFeatures[0];
  assert.equal(f.geometrySource,'registry-estimate');
  assert.equal(f.side,kind==='pavement'?'both':'left');
  assert.equal(kind==='pavement'?f.surfaceTone:f.colorTokenVar,kind==='pavement'?'ac':'--hw-row-left-fg');
  assert.ok(Math.abs(f.geometry.coordinates.at(-1)[0]-101.01)<1e-7);
  assert.equal(out.mapFeatures[0].geometry.coordinates[0][0],101);
  if(kind==='pavement'){
   assert.equal(select(kind,[cur,next],[pavementAccount],{surfaceType:'Concrete'}).mapFeatures.length,0);
   assert.equal(select(kind,[cur,next],[pavementAccount],{surfaceType:'AC',side:'right'}).mapFeatures.length,1);
   assert.equal(out.filteredSegments[0].lanesLeft,1);
   assert.equal(out.filteredSegments[0].lanesRight,0);
  }else{
   assert.equal(select(kind,[cur,next],[account],{side:'right'}).mapFeatures.length,1);
  }
  assert.equal(account.geometry,undefined);
 });
 test(kind+' orients reversed geometry using the neighbouring station, not coordinate order',()=>{
  const r={...cur,reference_geom:line(101.02,101.01,101)};
  const out=select(kind,[r,next]);
  assert.deepEqual(out.mapFeatures[0].geometry.coordinates.at(-1),[101,6.75]);
 });
 test(kind+' rejects unsupported scope, unverified direction, and wrong route',()=>{
  assert.equal(select(kind,[cur]).mapFeatures.length,0);
  assert.equal(select(kind,[{...cur,km_direction_status:'ascending'}]).mapFeatures.length,1);
  assert.equal(select(kind,[{...cur,km_direction_status:'reversed'},next]).mapFeatures.length,0);
  assert.equal(select(kind,[cur,{...next,route_id:'wrong'}]).mapFeatures.length,0);
  assert.equal(select(kind,[cur,next],[{...record,km_start_m:2000}]).mapFeatures.length,0);
  assert.equal(select(kind,[cur,next],[{...record,section_id:'other'}]).mapFeatures.length,0);
  const full=select(kind,[cur],[{...record,km_end_m:4416}]).mapFeatures[0];
  assert.equal(full.geometrySource,'registry');
  assert.deepEqual(full.geometry,cur.reference_geom);
 });
}

test('pavement map hides frontage roads while its table keeps their records',()=>{
 const rows=[{...pavementAccount,id:'main',road_type:'ทางหลัก'},{...pavementAccount,id:'frontage',road_type:'ทางขนาน'}];
 const vm=select('pavement',[prev,cur,next],rows);
 assert.deepEqual(vm.filteredSegments.map(r=>r.id).sort(),['frontage','main']);
 assert.deepEqual(vm.mapFeatures.map(r=>r.id),['main']);
});
