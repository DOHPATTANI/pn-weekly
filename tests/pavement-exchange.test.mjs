
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPavementExchangeCsv,readPavementExchangeCsv,planPavementExchangeCsv,isPavementExchangeCsv} from '../src/highway-import.js';

test('pavement CSV round-trips geography, lanes and a multi-line note',()=>{
 const csv=buildPavementExchangeCsv([{routeCode:'0042',sectionCode:'0201',kmStartM:20000,kmEndM:21000,
  side:'both',lanesLeft:2,lanesRight:1,province:'ปัตตานี',amphoe:'หนองจิก',tambon:'บางเขา',
  surveyYear:2569,widthM:7,surfaceType:'AC.',note:'หนึ่ง, สอง\n"สาม"',laneDetails:[
   {lane:'L1',surface_type:'AC.',shoulder_type:'Conc.'},{lane:'R1',surface_type:'Conc.'}
  ]}]);
 const h=csv.split(/\r?\n/)[0].split(',');
 assert.ok(!h.includes('survey_year')&&!h.includes('surface_type')&&!h.includes('width_m'));
 const [row]=readPavementExchangeCsv(csv);
 assert.equal(row.route_code,'0042');
 assert.equal(row.section_code,'0201');
 assert.equal(row.km_start,'20+000');
 assert.equal(row.province_name,'ปัตตานี');
 assert.equal(row.amphoe_name,'หนองจิก');
 assert.equal(row.tambon_name,'บางเขา');
 assert.equal(row.note,'หนึ่ง, สอง\n"สาม"');
 assert.equal(row.distance_km,'1.000');
 assert.equal(row.two_lane_distance_km,'1.500');
 assert.deepEqual(row.lane_details,[
  {lane:'L1',surface_type:'AC.',shoulder_type:'Conc.'},
  {lane:'R1',surface_type:'Conc.',shoulder_type:null}
 ]);
});
test('pavement CSV exports both visible distances as km to three decimals',()=>{
 const row={route_code:'0042',section_code:'0201',km_start_m:69759,km_end_m:77300,lanes_left:1,lanes_right:1};
 const csv=buildPavementExchangeCsv([row]);
 const [parsed]=readPavementExchangeCsv(csv);
 assert.equal(parsed.distance_km,'7.541');
 assert.equal(parsed.two_lane_distance_km,'7.541');
 assert.equal(parsed.length_m,undefined);
 assert.equal(parsed.km_start,'69+759');
 assert.equal(parsed.km_end,'77+300');
});
test('CSV rejects missing route identity, duplicate headers and malformed quotes',()=>{
 for(const input of ['km_start,km_end\n1+000,2+000','route_code,section_code,km_start,km_end,km_end\n42,201,1+000,2+000,2+000','route_code,section_code,km_start,km_end\n42,201,1+000,"2+000'])assert.throws(()=>readPavementExchangeCsv(input),/CSV/);
});

const route={route_code:'0042'},section={id:'s1',section_code:'0201',km_start_m:10000,km_end_m:30000};
const exchange=(overrides={})=>buildPavementExchangeCsv([{route_code:'0042',section_code:'0201',km_start_m:10000,km_end_m:12000,side:'both',lanes_left:2,lanes_right:1,note:'ใหม่',...overrides}]);
const old={id:'historical',section_id:'s1',km_start_m:10000,km_end_m:12000,side:'both',survey_year:2557,width_m:7,surface_type:'Old',lane:'all',updated_at:'2026-01-01T00:00:00+00:00',province_name:'Keep'};
test('joins only matching scope and preserves exact old keys and blank detail fields',()=>{
 const {rows,reviewRows}=planPavementExchangeCsv(exchange(),section,route,[old],2569);
 assert.equal(reviewRows[0].status,'changed');
 const n=rows[0].normalized;
 assert.equal(Object.hasOwn(n,'survey_year'),false);
 assert.equal(n.surface_type,'Old');
 assert.equal(n.width_m,7);
 assert.equal(n.pavement_expected_id,'historical');
 assert.equal(n.pavement_expected_updated_at,old.updated_at);
 assert.equal(n.pavement_details_v2.province_name,undefined);
 assert.equal(n.pavement_details_v2.note,'ใหม่');
});
test('rejects wrong route, ambiguous historical identity and inconsistent lane fields',()=>{
 for(const [csv,segments] of [
  [exchange({route_code:'0043'}),[old]],
  [exchange(),[old,{...old,id:'other',survey_year:2558}]],
  [exchange({lanes_left:1,lane_details:[{lane:'L2',surface_type:'AC'}]}),[old]]
 ]){
  const result=planPavementExchangeCsv(csv,section,route,segments,2569);
  assert.equal(result.rows.length,0);assert.equal(result.reviewRows[0].status,'conflict');
 }
});
test('uses modern marker and skips matching value changes on reimport',()=>{
 const csv=exchange();
 assert.equal(isPavementExchangeCsv(csv),true);
 assert.equal(isPavementExchangeCsv('survey_year,surface_type,width_m\n2569,AC,7'),false);
 const result=planPavementExchangeCsv(csv,section,route,[{...old,lanes_left:2,lanes_right:1,note:'ใหม่'}],2569);
 assert.equal(result.rows.length,0);assert.equal(result.reviewRows[0].status,'unchanged');
});

test('accepts an explicit zero on either side, without treating blank as zero',()=>{
 for(const [left,right,lane] of [[0,1,'R1'],[4,0,'L4']]){
  const result=planPavementExchangeCsv(exchange({lanes_left:left,lanes_right:right,lane_details:[{lane,surface_type:'AC'}]}),section,route,[],2569);
  assert.equal(result.reviewRows[0].status,'new');
  const details=result.rows[0].normalized.pavement_details_v2;
  assert.equal(details.lanes_left,left);
  assert.equal(details.lanes_right,right);
 }
 const patched=planPavementExchangeCsv(exchange({lanes_left:0,lanes_right:null}),section,route,[{...old,lanes_left:1,lanes_right:2}],2569);
 assert.equal(patched.reviewRows[0].status,'changed');
 assert.equal(patched.rows[0].normalized.pavement_details_v2.lanes_left,0);
 assert.equal(Object.hasOwn(patched.rows[0].normalized.pavement_details_v2,'lanes_right'),false);
 const noteOnly=planPavementExchangeCsv(exchange({lanes_left:null,lanes_right:null}),section,route,[old],2569);
 assert.deepEqual(noteOnly.rows[0].normalized.pavement_details_v2,{note:'ใหม่'});
});
test('rejects no positive lane, out-of-range counts and lane attributes on zero or blank sides',()=>{
 for(const overrides of [
  {lanes_left:0,lanes_right:0}, {lanes_left:0,lanes_right:null},
  {lanes_left:5,lanes_right:2}, {lanes_left:-1,lanes_right:2}, {lanes_left:'1.5',lanes_right:2},
  {lanes_left:0,lanes_right:1,lane_details:[{lane:'L1',surface_type:'AC'}]},
  {lanes_left:null,lanes_right:1,lane_details:[{lane:'L1',surface_type:'AC'}]}
 ]){
  const result=planPavementExchangeCsv(exchange(overrides),section,route,[],2569);
  assert.equal(result.reviewRows[0].status,'conflict',JSON.stringify(overrides));
  assert.equal(result.rows.length,0);
 }
});

test('explicit parallel never updates a main row and does not count as the same file key',()=>{
 const main={...old,route_code:'0042',section_code:'0201',road_type:'ทางหลัก',lanes_left:1,lanes_right:1};
 const next={...main,lane:null,note:'ใหม่'},parallel={...next,road_type:'ทางขนาน'};
 for(const existing of [main,{...main,road_type:null}]){
  const only=planPavementExchangeCsv(buildPavementExchangeCsv([parallel]),section,route,[existing],2569);
  assert.deepEqual(only.rows,[]);
  assert.match(only.reviewRows[0].reason,/ไม่เขียนทับแถวประเภทอื่น/);
  const both=planPavementExchangeCsv(buildPavementExchangeCsv([next,parallel]),section,route,[existing],2569);
  assert.deepEqual(both.reviewRows.map(r=>r.status),['changed','conflict']);
  assert.equal(both.rows[0].normalized.pavement_expected_id,existing.id);
 }
 const oldParallel={...main,id:'parallel',road_type:'ทางขนาน',lane:'ทางขนาน'};
 const both=planPavementExchangeCsv(buildPavementExchangeCsv([next,parallel]),section,route,[main,oldParallel],2569);
 assert.deepEqual(both.rows.map(r=>r.normalized.pavement_expected_id),[main.id,oldParallel.id]);
 const fresh=planPavementExchangeCsv(buildPavementExchangeCsv([parallel]),section,route,[],2569);
 assert.equal(fresh.reviewRows[0].status,'new');
 assert.equal(fresh.rows[0].normalized.lane,'all');
 assert.equal(fresh.rows[0].normalized.pavement_details_v2.road_type,'ทางขนาน');
 const overlaps=planPavementExchangeCsv(buildPavementExchangeCsv([{...parallel,km_start_m:11000,km_end_m:14000}]),section,route,[main],main.survey_year);
 assert.deepEqual(overlaps.rows,[]);
 const adjacent=planPavementExchangeCsv(buildPavementExchangeCsv([{...parallel,km_start_m:12000,km_end_m:14000}]),section,route,[main],main.survey_year);
 assert.equal(adjacent.reviewRows[0].status,'new');
});

test('pavement side-free CSV preserves legacy both/blank but refuses separate sides',()=>{
 const modern=exchange();
 const expectedHeaders=[
  'route_code','section_code','km_start','km_end','distance_km','two_lane_distance_km',
  'lanes_total','lanes_left','lanes_right',
  'median_type','median_width_m','eq','mission','road_type','road_form',
  'tambon_name','amphoe_name','province_name','note',
  'l1_surface_type','l1_shoulder_type','l2_surface_type','l2_shoulder_type',
  'l3_surface_type','l3_shoulder_type','l4_surface_type','l4_shoulder_type',
  'r1_surface_type','r1_shoulder_type','r2_surface_type','r2_shoulder_type',
  'r3_surface_type','r3_shoulder_type','r4_surface_type','r4_shoulder_type','lane'
 ];
 const [header,record]=modern.trim().split(/\r\n/);
 assert.equal(expectedHeaders.length,36);
 assert.deepEqual(header.split(','),expectedHeaders);
 assert.ok(!header.split(',').includes('side'));
 const {side:_,...rowWithoutSide}=old;
 for(const side of [null,'','both',' BOTH ','left','right']){
  const csv=side===null?modern:header+',side\n'+record+','+side;
  const result=planPavementExchangeCsv(csv,section,route,[rowWithoutSide],2569);
  if(side==='left'||side==='right'){
   assert.equal(result.rows.length,0);
   assert.match(result.reviewRows[0].reason,/รวมข้อมูลช่องซ้ายและขวาเป็นแถวเดียว/);
  }else{
   assert.equal(result.rows[0].normalized.pavement_expected_id,old.id);
   assert.ok(!Object.hasOwn(result.rows[0].normalized,'side'));
  }
 }
 const conflict=planPavementExchangeCsv(modern,section,route,[{...old,side:'left'}],2569);
 assert.equal(conflict.rows.length,0);
 assert.match(conflict.reviewRows[0].reason,/ข้อมูลผิวทางเดิมแยกฝั่ง/);
});

test('CSV retirement rejects explicit/malformed legacy side aliases before normalizing a rich import',()=>{
 const [header,record]=exchange().trim().split(/\r\n/);
 for(const fields of [['direction','left'],['ฝั่งทาง','right'],['side,direction','both,right'],['side','malformed'],['side,side','both,left']]){
  const csv=header+','+fields[0]+'\n'+record+','+fields[1];
  if(fields[0]==='side,side')assert.throws(()=>planPavementExchangeCsv(csv,section,route,[old],2569),/หัวตาราง/);
  else {
   const result=planPavementExchangeCsv(csv,section,route,[old],2569);
   assert.equal(result.rows.length,0);
   assert.match(result.reviewRows[0].reason,/ระบุฝั่งไม่ถูกต้อง/);
  }
 }
});
test('legacy partial overlaps are blocked only in the same active pavement section/lane across legacy years',()=>{
 const split={...old,km_start_m:10001,km_end_m:11000,survey_year:2569,side:'left'};
 const [yes,otherYear,...no]=[split,{...split,survey_year:2568},{...split,lane:'L1'},{...split,section_id:'other'},{...split,km_start_m:12000,km_end_m:13000},{...split,is_active:false}];
 const plan=row=>planPavementExchangeCsv(exchange(),section,route,[row],2569);
 assert.match(plan(yes).reviewRows[0].reason,/ข้อมูลผิวทางเดิมแยกฝั่ง/);
 assert.equal(plan(otherYear).reviewRows[0].status,'conflict');
 for(const row of no)assert.equal(plan(row).rows.length,1);
});
test('public exchange exporter fails closed for non-aggregate rows',()=>{
 assert.throws(()=>exchange({side:'left'}),/กรุณารวมข้อมูลซ้ายและขวา/);
});

test('generated CSV total is computed from both physical counts (including zero) and does not change distance',()=>{
 const csv=exchange({lanes_left:0,lanes_right:0,tambon_name:'ตุยง',amphoe_name:'หนองจิก',province_name:'ปัตตานี'});
 const [head]=csv.trim().split(/\r\n/);
 assert.deepEqual(head.split(',').slice(6,9),['lanes_total','lanes_left','lanes_right']);
 assert.deepEqual(head.split(',').slice(15,19),['tambon_name','amphoe_name','province_name','note']);
 assert.equal(readPavementExchangeCsv(csv)[0].lanes_total,'0');
 for(const [right,total,equivalent] of [[0,'1','1.000'],[null,'',''],['','','']]){
  const [row]=readPavementExchangeCsv(exchange({lanes_left:1,lanes_right:right,lanes_total:8}));
  assert.equal(row.lanes_total,total);
  if(right!=='')assert.equal(row.two_lane_distance_km,equivalent);
 }
});
test('legacy column order and absent total work; explicit total validates but never normalizes as writable',()=>{
 const [header,record]=exchange({lanes_left:1,lanes_right:0}).trim().split(/\r\n/);
 const fields=header.split(','), values=record.split(','), pos=fields.indexOf('lanes_total');
 const candidate=(h,v)=>h.join(',')+'\n'+v.join(',');
 for(const input of [candidate(fields,values),candidate(fields.filter((_,i)=>i!==pos).reverse(), values.filter((_,i)=>i!==pos).reverse())]){
  const [row]=planPavementExchangeCsv(input,section,route,[],2569).rows;
  assert.ok(row);
  assert.equal(row.normalized.pavement_details_v2.lanes_right,0);
  assert.ok(!Object.hasOwn(row.normalized.pavement_details_v2,'lanes_total'));
  assert.ok(!Object.hasOwn(row.normalized,'lanes_total'));
 }
 for(const bad of ['2','wrong','9']){
  const badRow=values.map((v,i)=>i===pos?bad:v);
  const result=planPavementExchangeCsv(candidate(fields,badRow),section,route,[],2569);
  assert.equal(result.rows.length,0);
  assert.match(result.reviewRows[0].reason,/จำนวนช่องจราจรรวมต้องตรง/);
 }
 const unknown=values.map((v,i)=>i===fields.indexOf('lanes_right')?'':v);
 assert.equal(planPavementExchangeCsv(candidate(fields,unknown),section,route,[],2569).rows.length,0);
});

test('legacy survey years are ignored; exact lane selects just one active natural key',()=>{
 const [head,line]=exchange({lane:'L1'}).trimEnd().split(/\r?\n/);
 const legacy=head+',survey_year\r\n'+line+',not-a-year\r\n';
 assert.equal(Object.hasOwn(readPavementExchangeCsv(legacy)[0],'survey_year'),false);
 const prior={...old,id:'left',lane:'L1'},other={...old,id:'right',lane:'R1',survey_year:2568};
 const {rows,reviewRows}=planPavementExchangeCsv(legacy,section,route,[prior,other]);
 assert.equal(reviewRows[0].status,'changed');
 assert.equal(rows[0].normalized.lane,'L1');
 assert.equal(rows[0].normalized.pavement_expected_id,'left');
 assert.equal(Object.hasOwn(rows[0].normalized,'survey_year'),false);
 assert.equal(Object.hasOwn(rows[0].raw,'survey_year'),false);
 assert.equal(planPavementExchangeCsv(exchange(),section,route,[prior,other]).reviewRows[0].status,'conflict');
});
