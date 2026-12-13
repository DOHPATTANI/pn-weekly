import test from 'node:test';
import assert from 'node:assert/strict';
import {selectionToolbarMarkup} from '../src/master-data.js';

const actions = text => [...text.matchAll(/data-(selection-\w+|select-all)\b/g)].map(x=>x[1]);
test('selection toolbars put Cancel last without changing action eligibility',()=>{
 const head=['select-all','selection-export'];
 for(const [key,extras] of [
  ['registry:2569',['selection-review','selection-delete']],
  ['catalog:contractors',['selection-review','selection-delete']],
  ['catalog:roadSections',['selection-delete']],
  ['quality',['selection-review']],
  ['reports:2569',['selection-delete']],
  ['expired:2569',['selection-delete']],
  ['p301:projects',[]],['assetHistory:43:0301:2569:DOH',[]],
  ['import-registry',[]],['import-master',[]],['import-personnel',[]],
  ['future:<script>',[]]
 ])assert.deepEqual(actions(selectionToolbarMarkup(key)),[...head,...extras,'selection-mode'],key);
 assert.deepEqual(actions(selectionToolbarMarkup('weekly:W1')),['select-all','selection-export','selection-edit','selection-confirm','selection-mode']);
 assert.deepEqual(actions(selectionToolbarMarkup('weekly:W1',true)),['select-all','selection-export','selection-edit','selection-mode']);
});
test('shared markup preserves status, accessible name and delete tone',()=>{
 const html=selectionToolbarMarkup('registry:2569');
 assert.match(html,/<span role="status"><\/span>/);
 assert.match(html,/type="checkbox" data-select-all aria-label="เลือกทั้งหมดทุกหน้าตามตัวกรอง"/);
 assert.match(html,/class="btn pn-management-action danger" data-selection-delete>.*aria-hidden="true".*ลบที่เลือก/);
 assert.doesNotMatch(selectionToolbarMarkup('future:<script>'),/<script>/);
});