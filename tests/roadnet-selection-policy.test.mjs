import assert from 'node:assert/strict';
import {test} from 'node:test';
import {selectionToolbarMarkup} from '../app.js';
import {createHighwayController} from '../highway-controller.js';
import {buildPavementPublicExportCsv,buildVisibleHighwaySegmentsCsv} from '../roadnet.js';

test('only explicit pavement/ROW keys receive selection export and single-edit actions',()=>{
 for(const kind of ['pavement','row']){
  const html=selectionToolbarMarkup('highway-ledger:'+kind);
  assert.match(html,/data-select-all/);
  assert.match(html,/data-selection-export/);
  assert.match(html,/data-selection-edit/);
  assert.match(html,/data-selection-mode/);
  assert.doesNotMatch(html,/data-selection-(?:review|confirm|delete)/);
 }
 assert.doesNotMatch(selectionToolbarMarkup('highway-ledger:unknown'),/data-selection-edit/);
 assert.match(selectionToolbarMarkup('weekly:fixture'),/data-selection-confirm/);
});

test('selected ledger CSV normalizes to current filtered IDs and does not include sample, private or other rows',()=>{
 const ordinary={id:'a',routeCode:'0042',sectionCode:'0201',kmStartM:10000,kmEndM:10100,side:'both',internalNote:'PRIVATE'};
 const unrelated={...ordinary,id:'b',kmStartM:10200,kmEndM:10300};
 const sample={...ordinary,id:'sample',kmStartM:10400,kmEndM:10500,isReadOnlySample:true};
 const writes=[],downloads=[];
 const host={view:'highways',DEFAULT_HIGHWAY_CONFIG:{defaultProvince:'ปัตตานี'},
  selectPavementViewModel:()=>({filteredSegments:[ordinary,unrelated,sample]}),
  selectRowViewModel:()=>({filteredSegments:[ordinary,unrelated,sample]}),
  buildPavementPublicExportCsv,buildVisibleHighwaySegmentsCsv,datasetExportStem:a=>a,
  download:(csv,name)=>downloads.push({csv,name}),toast:()=>{},
  cloud:{write:()=>writes.push('unexpected')}};
 const controller=createHighwayController(host);
 controller.exportHighwaySelection('highway-ledger:unknown',['a']);
 controller.exportHighwaySelection('highway-ledger:row',[]);
 controller.exportHighwaySelection('highway-ledger:row',['missing']);
 assert.deepEqual(downloads,[]);
 for(const kind of ['pavement','row']){
  controller.highwayState.tab=kind;
  controller.exportHighwaySelection('highway-ledger:'+kind,['a','sample','invalid']);
 }
 assert.equal(downloads.length,2);
 for(const {csv,name} of downloads){
  assert.match(name,/\.csv$/);
  assert.match(csv,/10\+000,10\+100/);
  assert.doesNotMatch(csv,/10\+200|10\+400|PRIVATE/);
  assert.equal(csv.trim().split(/\r?\n/).length,2);
 }
 assert.deepEqual(writes,[]);
});
