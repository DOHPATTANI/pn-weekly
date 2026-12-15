import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../src/highway-controller.js',import.meta.url),'utf8');
const runtime=readFileSync(new URL('../highway-controller.js',import.meta.url),'utf8');
const retired=['bureauCode','districtCode','subdistrictCode','provinceName','amphoeName','tambonName'];
const route={id:'fixture-route',route_code:'0043',official_name:'Fixture',network_owner_code:'LEGACY',highway_class:'Legacy class',valid_from:'2020-01-01',valid_to:'2030-01-01'};
const section={id:'fixture-section',route_id:route.id,section_code:'0010',valid_from:'2021-01-01',valid_to:'2029-01-01'};
const geom={type:'LineString',coordinates:[[101.2,6.8],[101.25,6.81]]};

async function form(kind, id, inputs){
 const name='openHighway'+kind+'Dialog';
 const start=source.indexOf('function '+name+'(');
 const end=source.indexOf('\nfunction ',start+1);
 assert.ok(start>=0 && end>start);
 let html, submit, payload, validatorInput;
 const host={
  modal:(_title,markup,save)=>{html=markup;submit=save;},
  field:(_label,key)=>`<input name="${key}">`,
  selectField:(_label,key,options)=>`<select name="${key}">${JSON.stringify(options)}</select>`,
  $:()=>({style:{}}), buttons:()=>'', toast:()=>{}, formatKmPlusFromMetres:()=>'0+000',
  normalizeHighwayCodeInput:v=>String(v??'').trim(),
  isSameNetworkRoute:(row,c)=>row.network_owner_code===c.networkOwnerCode&&row.route_code===c.routeCode,
  validateControlSectionInput:c=>{validatorInput=c;return {valid:true,normalized:{...c,...Object.fromEntries(retired.map(k=>[k,'discarded'])),referenceGeom:geom}};},
  cloudMode:true, online:true,
  cloud:{['upsertHighway'+kind+'Cloud']:data=>{payload=data;}},
 };
 const state={filters:{},registryData:{routes:[route],sections:[section]}};
 new Function('host','highwayState','ensureHighwayRegistrySeed','loadHighwayRegistry','recordId',source.slice(start,end)+'\n'+name+'(recordId);')(host,state,()=>{},()=>{},id);
 await submit({get:k=>inputs[k]??null});
 return {html,payload,validatorInput};
}

test('published highway controller matches its source',()=>assert.equal(runtime,source));
test('route add has only current controls; edit preserves legacy metadata and ID',async()=>{
 const add=await form('Route','',{routeCode:'0044',officialName:'New'});
 assert.deepEqual([...add.html.matchAll(/name="([^"]+)"/g)].map(m=>m[1]),['routeCode','officialName','aliases']);
 assert.deepEqual([add.payload.routeCode,add.payload.networkOwnerCode,add.payload.validFrom,add.payload.validTo],['0044','DOH',null,null]);
 const edit=await form('Route',route.id,{routeCode:'0043',officialName:'Renamed'});
 assert.deepEqual([edit.payload.id,edit.payload.networkOwnerCode,edit.payload.highwayClass,edit.payload.validFrom,edit.payload.validTo],[route.id,'LEGACY','Legacy class','2020-01-01','2030-01-01']);
});
test('control-section add/edit omit retired keys, preserve direction/geometry and existing dates',async()=>{
 for(const id of ['',section.id]){
  const x=await form('Section',id,{routeId:route.id,sectionCode:'0010',sectionName:'Fixture section',kmDirectionStatus:'ascending'});
  for(const key of retired){assert.ok(!x.html.includes('name="'+key+'"'));assert.ok(!Object.hasOwn(x.payload,key));assert.ok(!Object.hasOwn(x.validatorInput,key));}
  assert.ok(!x.html.includes('LEGACY ·'));
  assert.equal(x.payload.routeId,route.id);
  assert.equal(x.payload.sectionCode,'0010');
  assert.equal(x.payload.kmDirectionStatus,'ascending');
  assert.deepEqual(x.payload.referenceGeom,geom);
  if(id)assert.deepEqual([x.payload.id,x.payload.validFrom,x.payload.validTo],[id,'2021-01-01','2029-01-01']);
  else assert.equal(Object.hasOwn(x.payload,'validFrom'),false);
 }
});
