import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseChainage,eligibleRows} from '../src/contract-work-segment.js';

test('parses Thai digits and kilometre chainage without silently rounding',()=>{
 assert.deepEqual(['๑๐+๑๐๐','10.1','10+1000','-2',''].map(parseChainage),[10100,10100,null,null,null]);
});
test('lists only active compatible overlaps plus explicitly shared unallocated rows',()=>{
 const s={workspaceId:'a',sectionId:'b',direction:'LT',surveyYear:2026,kmStartM:10100,kmEndM:10350};
 const row={id:'r',workspace_id:'a',section_id:'b',survey_year:2026,is_active:true,side:'left',km_start_m:10000,km_end_m:10400};
 assert.deepEqual(eligibleRows([row,{...row,id:'inactive',is_active:false},{...row,id:'wrong',workspace_id:'c'},{...row,id:'other-section',section_id:'c'},{...row,id:'bad-year',survey_year:2025},{...row,id:'opposing',side:'right'},{...row,id:'touches',km_end_m:10100},{...row,id:'shared',side:'both'}],s).map(r=>r.id),['r','shared']);
 assert.deepEqual(eligibleRows([row],{...s,direction:''}),[]);
});
