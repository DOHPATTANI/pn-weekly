import test from 'node:test';
import assert from 'node:assert/strict';
import { planRoadnetCsvGeometryChanges, planRightOfWayCsvGeometryPreview } from './fixtures/row-csv-geometry-planner.mjs';

const scope={routeId:'route-0042',sectionId:'0201',kind:'row',roadPart:'main',startM:70000,endM:74000};
const segment=(startM,endM,side='both',other={})=>({...scope,startM,endM,side,...other});
const line=(start,end)=>({type:'LineString',coordinates:[start,end]});
const A=[101,6],B=[101.01,6],C=[101.02,6],D=[101.03,6],E=[101.04,6];
const current=(id,start,end,geometry,rest={})=>segment(start,end,'both',{id,geometry,active:true,updatedAt:'2026-12-01T00:00:00Z',geometryRevision:3,...rest});
const left=current('original-a',70000,71000,line(A,B));
const right=current('original-b',72000,73000,line(C,D));
const row=(o,over={})=>segment(o.startM,o.endM,o.side,over);
const review=(rows,existing=[],reference=null,opts=scope)=>planRoadnetCsvGeometryChanges({scope:opts,rows,existing,reference});
const supplied={geometry:line(B,C)};
const ref=segment(70000,74000,'both',{direction:'ascending',revision:5,geometry:{type:'LineString',coordinates:[A,B,C,D,E]}});
const at=(stationM,coordinate,referenceRevision=5)=>({stationM,coordinate,referenceRevision});

test('an inserted CSV row between exact matches is an insert without changing its neighbors',()=>{
 const before=structuredClone([left,right]);
 const a=review([row(left),segment(71000,72000,'both',supplied),row(right)],[left,right]);
 const b=review([row(right),row(left),segment(71000,72000,'both',supplied)],[left,right]);
 assert.deepEqual(a.map(r=>r.status),['unchanged','insert','unchanged']);
 assert.deepEqual(a[1].newGeometry,line(B,C));assert.equal(a[1].rowId,null);
 assert.deepEqual(b.map(r=>[r.status,r.rowId]),[['unchanged','original-b'],['unchanged','original-a'],['insert',null]]);
 assert.deepEqual([left,right],before);
});

test('only explicitly matched ranges may replace geometry with revision and old/new preview',()=>{
 const options={geometry:line(A,[101.015,6]),previous:{startM:70000,endM:71000,side:'both'}};
 const [r]=review([segment(70000,71500,'both',options)],[left,right]);
 assert.equal(r.status,'replace');assert.equal(r.rowId,'original-a');
 assert.equal(r.expectedUpdatedAt,left.updatedAt);assert.equal(r.expectedGeometryRevision,3);
 assert.deepEqual(r.oldGeometry,line(A,B));assert.deepEqual(r.newGeometry,options.geometry);
 assert.deepEqual(r.range,{startM:70000,endM:71500,side:'both'});
 assert.equal(review([segment(70000,71500,'both',{geometry:options.geometry})],[left,right])[0].reason,'overlapping-existing-range');
 assert.equal(review([segment(70000,71500,'both',options)],[{...left,updatedAt:null},right])[0].reason,'missing-existing-revision');
 assert.equal(review([segment(70000,71500,'both',options)],[right])[0].reason,'missing-explicit-match');
});

test('blank geometry keeps unchanged coordinates and invalid input never clears an existing line',()=>{
 const [blank]=review([row(left,{geometry:'  '})],[left]);
 assert.deepEqual(blank.newGeometry,blank.oldGeometry);assert.equal(blank.status,'unchanged');
 assert.equal(review([row(left,{geometry:'not GeoJSON'})],[left])[0].reason,'invalid-supplied-geometry');
 assert.equal(review([row(left,{geometry:'null'})],[left])[0].reason,'invalid-supplied-geometry');
 assert.deepEqual(left.geometry,line(A,B));
});

test('the exact registered reference, or calibrated endpoints from its current revision, are allowed',()=>{
 assert.equal(review([segment(70000,74000)],[],ref)[0].source,'registered-exact-range');
 assert.equal(review([segment(71000,72000)],[],ref)[0].reason,'station-calibration-required');
 const trusted={...ref,stations:[at(71000,B),at(72000,C)]};
 const [r]=review([segment(71000,72000)],[],trusted);assert.equal(r.source,'registered-calibrated-range');
 assert.equal(r.referenceRevision,5);assert.deepEqual(r.newGeometry,line(B,C));
 assert.equal(review([segment(71000,72000)],[],{...trusted,revision:6})[0].reason,'station-calibration-required');
 assert.equal(review([segment(71000,72000,'left')],[],trusted)[0].reason,'verified-reference-required');
 assert.equal(review([segment(71000,72000,'both',{roadPart:'frontage'})],[],trusted)[0].reason,'wrong-import-scope');
 assert.equal(review([segment(71000,72000)],[],{...trusted,direction:'unknown'})[0].reason,'verified-reference-required');
});

test('ambiguous, cross-scope, or overlapping rows are isolated without inferring a replacement',()=>{
 const dupe={...left,id:'duplicate'};
 assert.equal(review([row(left,{geometry:line(A,C)})],[left,dupe])[0].reason,'ambiguous-existing-match');
 const a=segment(71000,72500,'both',supplied), b=segment(72000,73000,'left',supplied);
 assert.deepEqual(review([a,b],[]).map(r=>r.reason),['overlapping-csv-rows','overlapping-csv-rows']);
 assert.equal(review([segment(71000,72000,'both',{sectionId:'0202',...supplied})],[])[0].reason,'wrong-import-scope');
 assert.equal(review([segment(69000,72000,'both',supplied)],[])[0].reason,'invalid-segment-range');
 const frontage=current('frontage',71000,72000,line(B,C),{roadPart:'frontage'});
 assert.equal(review([segment(71000,72000,'both',supplied)],[frontage])[0].status,'insert');
 const singleSide=segment(71000,72000,'left',supplied), opposite=segment(71000,72000,'right',supplied);
 assert.deepEqual(review([singleSide,opposite],[]).map(r=>r.status),['insert','insert']);
});

test('the same geometry identity rules work for pavement without sharing ROW records',()=>{
 const pavement={...scope,kind:'pavement'};
 const [r]=review([{...segment(71000,72000,'both',supplied),kind:'pavement'}],[left,right],null,pavement);
 assert.equal(r.status,'insert');assert.equal(r.rowId,null);
});

test('an existing identity cannot be both retained and remapped by separate CSV rows',()=>{
 const moved=segment(73000,74000,'both',{
  previous:{startM:70000,endM:71000,side:'both'},geometry:line(D,E)
 });
 const unchanged=row(left);
 assert.deepEqual(review([unchanged,moved],[left,right]).map(r=>r.reason),[
  'duplicate-previous-match','duplicate-previous-match'
 ]);
});

test('ROW CSV adapter treats blank widths and notes as preservation, updates only explicit columns, and keeps export totals display-only',()=>{
 const existing=[{...left,widthLeftM:20,widthRightM:21,legalReference:'kept'}];
 const lines=['route_code,section_code,km_start,km_end,side,row_width_left_m,row_width_right_m,row_width_m,legal_reference',
 '0042,0201,70+000,71+000,both,25,,,'];
 const rows=planRightOfWayCsvGeometryPreview(lines.join('\n'),{scope,routeCode:'0042',sectionCode:'0201',existing});
 assert.equal(rows[0].status,'update-fields');
 assert.deepEqual(rows[0].properties,{widthLeftM:25});
 assert.deepEqual(rows[0].changes,[{field:'widthLeftM',before:20,after:25}]);
 assert.deepEqual(rows[0].newGeometry,left.geometry);
 assert.equal(existing[0].widthRightM,21);assert.equal(existing[0].legalReference,'kept');
 assert.equal(planRightOfWayCsvGeometryPreview(lines[0]+'\n0042,0201,70+000,71+000,both,20,21,88,',{scope,routeCode:'0042',sectionCode:'0201',existing})[0].reason,'row-total-width-mismatch');
});

test('ROW CSV adapter preserves source row numbers and rejects incomplete remaps and wrong control sections',()=>{
 const raw='route_code,section_code,km_start,km_end,side,previous_km_start,previous_km_end\n0042,0201,71+000,72+000,both,70+000,\n0042,0202,72+000,73+000,both,,\n0042,0201,70+000,71+000,both,,';
 const out=planRightOfWayCsvGeometryPreview(raw,{scope,routeCode:'0042',sectionCode:'0201',existing:[left]});
 assert.deepEqual(out.map(r=>[r.rowNumber,r.status,r.reason]),[
  [2,'conflict','invalid-previous-range'],[3,'conflict','wrong-import-scope'],[4,'unchanged',undefined]
 ]);
});
