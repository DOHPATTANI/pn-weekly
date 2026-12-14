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
