import assert from 'node:assert/strict';
import test from 'node:test';
import { formatControlSectionOption, selectPavementViewModel, selectRowViewModel } from '../src/highway-selectors.js';
const a={route_code:'0042',section_code:'0201',section_name:'นาจวก - ดอนยาง',km_start_m:69759,km_end_m:90000};
const expected='ทล.0042  0201 ตอน นาจวก - ดอนยาง ระหว่าง กม.69+759 - กม.90+000';
const text=value=>value.replace(/\u00a0/g,' ');
test('format is shared for stored and UI field shapes, retaining leading zeroes and exact bounds',()=>{
 assert.equal(text(formatControlSectionOption(a)),expected);
 assert.equal(text(formatControlSectionOption({routeNumber:'0042',controlSection:'0201',sectionName:'ตอน นาจวก - ดอนยาง',kmStartM:69759,kmEndM:90000})),expected);
 assert.equal(text(formatControlSectionOption({...a,km_start_m:null})),expected.split(' ระหว่าง')[0]);
});
test('both account pickers keep the original section ID and use the shared label',()=>{
 const registryData={routes:[{id:'route',route_code:'0042'}],sections:[{...a,id:'section',route_id:'route'}]};
 for(const pick of [selectPavementViewModel,selectRowViewModel]){
  const model=pick({registryData});
  assert.equal(model.sectionOptions[0].id,'section');
  assert.equal(text(model.sectionOptions[0].label),expected);
 }
});
