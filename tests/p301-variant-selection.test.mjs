import test from 'node:test';
import assert from 'node:assert/strict';
import {p301Record,p301VariantSelection,depreciationSourceRule} from '../app.js';
const s={settings:{},contractRegistry:[],workCodes:[],contractors:[]};
const make=(workCode,p301={},funding='DOH')=>({id:'qa',contract:'QA',title:'สมมุติ',funding,year:2569,workCode,actualCost:100000,contractValue:120000,acceptanceDate:'2026-01-01',p301});
const variants={
 '11100':[['ลาดยาง',7],['คอนกรีต',20]],
 '11600':[['ลาดยาง',7],['คอนกรีต',20]],
 '12100':[['ลาดยาง',7],['คอนกรีต',20]],
 '13000':[['ลาดยาง',7],['คอนกรีต',20]],
 '20510':[['อาคารหลัก',40],['สิ่งก่อสร้างประกอบ',15]],
 '20520':[['อาคารหลัก',40],['สิ่งก่อสร้างประกอบ',15]],
 '20530':[['ปรับปรุงอาคารหลัก',20],['ปรับปรุงสิ่งก่อสร้างประกอบ',8]],
 '20540':[['ปรับปรุงอาคารหลัก',20],['ปรับปรุงสิ่งก่อสร้างประกอบ',8]]
};
for(const [code,choices] of Object.entries(variants))test(code+' blocks unselected variants and retains explicit catalog life',()=>{
 const before=p301Record(s,make(code,{confirmed:true,usefulLifeYears:40}));
 assert.equal(before.usefulLifeYears,0);assert.equal(before.depreciationRate,0);assert.equal(before.variantSelectionRequired,true);assert(before.issues.some(x=>x.includes('เลือกลักษณะย่อย')));assert.equal(before.selectedVariantIndex,-1);
 const source=depreciationSourceRule(code);
 assert.equal(p301VariantSelection(source.variants,'ค่าที่เดา').index,-1);
 for(const [featureLabel,life] of choices){const d=p301Record(s,make(code,{featureLabel,confirmed:true,usefulLifeYears:99}));assert.equal(d.usefulLifeYears,life);assert.equal(d.depreciationRate,+(100/life).toFixed(2));assert(d.selectedVariantIndex>=0);assert(!d.issues.some(x=>x.includes('เลือกลักษณะย่อย')));}
});
test('manual province selection is independent of registry code and expense exemption is retained',()=>{
 const d=p301Record(s,make('31510',{workCodeOverride:'20510',featureLabel:'สิ่งก่อสร้างประกอบ',confirmed:true},'PROVINCE'));
 assert.equal(d.registryWorkCode,'31510');assert.equal(d.workCode,'20510');assert.equal(d.usefulLifeYears,15);assert.equal(d.glAccount,'1205040101');
 const expense=p301Record(s,make('20530',{recognitionOverride:'expense',confirmed:true}));assert.equal(expense.status,'exempt');assert.deepEqual(expense.issues,[]);
});