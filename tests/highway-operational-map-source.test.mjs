import "../src/highway-rules.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import {selectHighwayWorkspaceViewModel,selectPavementViewModel,selectRowViewModel} from '../src/highway-selectors.js';
import {selectConstructionMapOverlays,validateHighwayConfig} from '../src/highway-rules.js';
const line=(lat)=>({type:'LineString',coordinates:[[101.2,lat],[101.21,lat]]});
const route={id:'r',route_code:'0042',official_name:'ทดสอบ'};
const first={id:'s',route_id:'r',section_code:'0201',section_name:'ต้น',km_start_m:0,km_end_m:1000,reference_geom:line(6.8),km_direction_status:'ascending'};
const next={...first,id:'t',section_code:'0202',section_name:'ปลาย',km_start_m:1000,km_end_m:2000};
const registryData={routes:[route],sections:[first,next]};
const source=(section_id,km_start_m,km_end_m,side,lat)=>({section_id,km_start_m,km_end_m,side,geometry:line(lat)});
const segment={id:'p',section_id:'s',km_start_m:0,km_end_m:1000,surface_type:'AC',road_type:'ทางหลัก',geometry:line(6.8)};
const ledger={id:'row',section_id:'s',km_start_m:0,km_end_m:1000,geometry:line(6.8),row_width_left_m:15,row_width_right_m:25};
const op={section_lines:[source('s',0,1000,'left',6.9),source('s',0,1000,'right',7),source('t',999,2000,'both',7.2)],
 pavement_lines:[{...source('s',0,1000,'right',7.1),segment_id:'p'},{...source('s',0,999,'left',7.2),segment_id:'p'}]};
test('Opt-in map geometry only: preserve registry metadata, distinct carriageways and untouched ROW',()=>{
 const before=structuredClone({registryData,op,ledger,segment});
 const h=selectHighwayWorkspaceViewModel({registryData,operationalMapSource:op});
 assert.equal(validateHighwayConfig().features.operationalSourceMaps,false);
 assert.equal(validateHighwayConfig({features:{operationalSourceMaps:true}}).features.operationalSourceMaps,true);
 assert.equal(h.mapFeatures.length,1);assert.equal(h.mapFeatures[0].id,'s');
 assert.deepEqual(h.mapFeatures[0].geometry,{type:'MultiLineString',coordinates:[line(6.9).coordinates,line(7).coordinates]});
 assert.equal(h.mapFeatures[0].geometryRevision,null);
 assert.deepEqual(h.filteredSections[0].referenceGeom,line(6.8));assert.equal(h.filteredSections[0].kmEndM,1000);
 const p=selectPavementViewModel({registryData,pavementSegments:[segment],operationalMapSource:op});
 assert.deepEqual(p.mapFeatures.map(x=>x.geometry),[line(7.1)]);
 assert.deepEqual(p.filteredSegments[0].referenceGeom,line(6.8));
 const row=selectRowViewModel({registryData,rowSegments:[ledger],operationalMapSource:op});
 assert.deepEqual(row.mapFeatures[0].geometry,line(6.8));assert.equal(row.mapFeatures[0].rowWidthLeftM,15);
 assert.deepEqual({registryData,op,ledger,segment},before);
});
test('A missing, null, or ambiguous source cannot reuse the ROW centreline',()=>{
 const h=source=>selectHighwayWorkspaceViewModel({registryData,operationalMapSource:source});
 assert.equal(h(undefined).mapFeatures.length,2);
 assert.equal(h(null).mapFeatures.length,0);
 assert.equal(h({section_lines:[op.section_lines[0],op.section_lines[0]]}).mapFeatures.length,0);
 const p=selectPavementViewModel({registryData,pavementSegments:[{...segment,side:'left'}],operationalMapSource:op});
 assert.deepEqual(p.mapFeatures,[]);
});
test('Construction keeps ordinary scope validation but cannot draw a held legacy road line under the opt-in',()=>{
 const args={year:2569,funding:'DOH',registry:registryData,projectKm:x=>x,
  records:[{id:'c',contract:'mock',funding:'DOH',year:2569,segments:[{routeNumber:'0042',controlSection:'0201',kmStart:0,kmEnd:1000}]}]};
 assert.deepEqual(selectConstructionMapOverlays(args).overlays[0].referenceGeom,line(6.8));
 assert.deepEqual(selectConstructionMapOverlays({...args,geometryBySection:new Map()}).overlays,[]);
 assert.deepEqual(selectConstructionMapOverlays({...args,geometryBySection:new Map([['s',line(6.9)]])}).overlays[0].referenceGeom,line(6.9));
});
