import test from 'node:test';
import assert from 'node:assert/strict';
import {selectControlSectionTwoLaneDistance as calculate} from '../app.js';

const section={id:'exact-section',kmStartM:10000,kmEndM:12000};
const row=(a,b,side,l,r,extra={})=>({section_id:section.id,km_start_m:a,km_end_m:b,side,lanes_left:l,lanes_right:r,...extra});
const from=(rows,state={})=>calculate(section,{pavementSegments:rows,...state});
test('exact section match uses ledger lane counts, not a stored total or similar section code',()=>{
 const value=from([row(10000,12000,'both',3,1,{two_lane_distance_km:999}),row(10000,12000,'both',4,4,{section_id:'other',section_code:'exact-section'})]);
 assert.equal(value.km,4);
 assert.equal(value.complete,true);
});
test('opposing sides combine through staggered boundaries; certain single lane contributes no equivalent',()=>{
 const value=from([row(10000,12000,'left',1,0),row(11000,12000,'right',0,1)]);
 assert.equal(value.km,1);
 assert.equal(value.complete,true);
 assert.equal(value.singleLane,true);
 assert.equal(from([row(10000,12000,'left',1,0)]).km,null);
});
test('same-side duplicates exclude ambiguous overlapping spans instead of double counting',()=>{
 const value=from([row(10000,11100,'both',1,1),row(11000,12000,'both',2,2)]);
 assert.equal(value.km,2.8);
 assert.equal(value.complete,false);
 assert.equal(value.overlap,true);
 assert.equal(from([row(10000,12000,'left',1,0),row(10000,12000,'left',1,0)]).km,null);
});
test('missing lanes, gaps, inconsistent totals, and malformed bounds are not estimated',()=>{
 assert.equal(from([row(10000,12000,'both',1,null,{two_lane_distance_km:998})]).km,null);
 assert.equal(from([row(10000,12000,'both',1,1,{lanes_total:5})]).km,null);
 assert.equal(from([row(10000,11000,'both',1,1)]).complete,false);
 assert.equal(from([row(9999,12000,'both',1,1)]).km,null);
});
test('inactive and synthetic rows do not mix with live rows; stale reads cannot suggest current totals',()=>{
 assert.equal(from([row(10000,12000,'both',2,2,{is_active:false}),row(10000,12000,'both',1,1,{source_system:'synthetic_phase2_sample'})]).km,null);
 assert.equal(from([row(10000,12000,'both',1,1)],{stalePavementSections:new Set([section.id])}).km,null);
});

test('frontage is excluded from mainline coverage without masking genuine duplicate lanes',()=>{
 const main=row(10000,12000,'both',2,2,{road_type:'ทางหลัก'});
 const frontage=row(10500,11500,'left',1,0,{road_type:'ทางขนาน'});
 assert.equal(from([main]).km,4);
 for(const separate of [frontage,{...frontage,road_type:'  Ｆｒｏｎｔａｇｅ　Ｒｏａｄ  '},{...frontage,road_type:'ทางหลัก',road_form:'ทางคู่ขนาน'},{...frontage,road_type:'ทางอื่นๆ',road_form:'U-turn'}]){
  const actual=from([main,separate]);assert.equal(actual.km,4);assert.equal(actual.complete,true);assert.equal(actual.overlap,false);
 }
 assert.equal(from([main,{...frontage,road_type:'ทางหลัก'}]).overlap,true);
 assert.equal(from([frontage]).km,null);
});
test('legacy blank roads are compatible; explicit unknown type is excluded and flagged without false overlap',()=>{
 const legacy=row(10000,12000,'both',2,2,{road_type:'　 '});
 assert.equal(from([legacy]).complete,true);
 const unknown=row(10500,11500,'left',3,0,{roadType:'  Ｕｎｋｎｏｗｎ  '});
 const actual=from([legacy,unknown]);
 assert.equal(actual.km,4);assert.equal(actual.complete,false);assert.equal(actual.overlap,false);assert.equal(actual.unknownRoadType,true);
 assert.equal(from([unknown]).km,null);
});

test('uses latest applicable survey per interval and preserves older uncovered portions',()=>{
 const old=row(10000,12000,'both',1,1,{survey_year:2568});
 const current=row(10000,12000,'both',2,2,{surveyYear:'2569'});
 assert.equal(from([old,current]).km,4);assert.equal(from([old,current]).overlap,false);
 const split={...current,km_start_m:10500,km_end_m:11500};
 const incremental=from([old,split]);assert.equal(incremental.km,3);assert.equal(incremental.complete,true);
 const duplicate=from([old,current,{...current,km_start_m:10500,km_end_m:11500}]);
 assert.equal(duplicate.km,2);assert.equal(duplicate.overlap,true);
 const newestOneSide=row(10500,11500,'left',2,null,{survey_year:2569});
 assert.equal(from([old,newestOneSide]).km,1);assert.equal(from([old,newestOneSide]).complete,false);
});
test('blank, malformed and out-of-range years cannot outrank known observations',()=>{
 const selected=row(10000,12000,'both',2,2,{survey_year:2569});
 const unknown=row(10000,12000,'both',9,9);
 for(const survey_year of ['', ' ', null, 'not a year', 9999]){
  assert.equal(from([selected,{...unknown,survey_year}]).km,4);
  assert.equal(from([{...unknown,survey_year}]).km,18);
 }
 assert.equal(from([unknown,{...unknown,survey_year:' '}]).overlap,true);
});
test('known legacy lane road labels exclude frontage, ordinary lane positions and counts do not',()=>{
 const main=row(10000,12000,'both',2,2,{road_type:'ทางหลัก'});
 const legacy=row(10500,11500,'left',1,0,{lane:'ทางขนาน'});
 assert.equal(from([main,legacy]).km,4);assert.equal(from([main,legacy]).overlap,false);
 for(const lane of ['L1','left','1','all','ช่องซ้าย'])assert.equal(from([{...main,road_type:null,lane}]).km,4);
 assert.equal(from([main,{...legacy,road_type:'ทางหลัก'}]).overlap,true);
});
