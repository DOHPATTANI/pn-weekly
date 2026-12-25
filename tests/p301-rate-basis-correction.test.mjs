import test from 'node:test';import assert from 'node:assert/strict';
import {calculateP301Schedule,p301Document,p301ReportHTML,p301XlsxBlob} from '../app.js';
// Independent positive rational cents oracle: no intermediate money rounding.
const nearest=(n,d)=>Number((2n*n+d)/(2n*d));
const cents=v=>Math.round(v*100);
const costCents=v=>BigInt(Math.round(v*100));
const annual=(cost,life)=>nearest(costCents(cost),BigInt(life));
const partial=(cost,life,days,basis)=>nearest(costCents(cost)*BigInt(days),BigInt(life*basis));
const overrideAnnual=(cost,rateHundredths)=>nearest(costCents(cost)*BigInt(rateHundredths),10000n);
const overridePartial=(cost,rateHundredths,days,basis)=>nearest(costCents(cost)*BigInt(rateHundredths*days),BigInt(10000*basis));
const seed={acquisitionDate:'2026-09-04',totalCost:861000,usefulLifeYears:15,depreciationRate:6.67,dayCountMethod:'365'};
const assertResidual=s=>{assert.equal(s.rows.at(-1).netBookValue,1);assert.equal(cents(s.rows.at(-1).accumulatedDepreciation),cents(s.totalCost)-100);assert.equal(s.rows.filter(r=>r.kind==='depreciation').reduce((x,r)=>x+cents(r.annualDepreciation),0),cents(s.totalCost)-100);};
test('owner screenshot: 861000 / 15, displayed 6.67%, 27-day first and final residual, no rounded-rate drift',()=>{
 const s=calculateP301Schedule(seed);assert.equal(s.depreciationRate,6.67);assert.equal(s.rows[0].depreciationRate,6.67);assert.equal(s.daysYear1,27);assert.equal(s.firstYearBasis,365);
 assert.equal(s.rows[1].date,'2026-09-30');assert.equal(s.rows[1].annualDepreciation,4246.03);assert.equal(s.rows[2].annualDepreciation,57400);
 assert.equal(s.rows.at(-1).date,'2041-09-03');assert.equal(s.rows.at(-1).days,338);assert.equal(s.rows.at(-1).annualDepreciation,53152.97);assertResidual(s);
 assert.notEqual(s.rows[1].annualDepreciation,4248.15);assert.notEqual(s.rows[2].annualDepreciation,57428.70);
});
test('missing/empty/string or equal rounded reciprocal supplied: life7,15,30 full fiscal year and partial day bases',()=>{
 for(const life of [7,15,30])for(const supplied of [undefined,'',String(+(100/life).toFixed(2)),+(100/life).toFixed(2)]){
  const full=calculateP301Schedule({...seed,acquisitionDate:'2025-10-01',usefulLifeYears:life,depreciationRate:supplied});
  assert.equal(full.rows[1].description,'คำนวณ 1 ปี');assert.equal(cents(full.rows[1].annualDepreciation),annual(seed.totalCost,life));assert.equal(full.depreciationRate,+(100/life).toFixed(2));assert.equal(full.rows.length,life+1);assertResidual(full);
  const p=calculateP301Schedule({...seed,usefulLifeYears:life,depreciationRate:supplied});assert.equal(cents(p.rows[1].annualDepreciation),partial(seed.totalCost,life,27,365));assert.equal(cents(p.rows[2].annualDepreciation),annual(seed.totalCost,life));assertResidual(p);
 }
});
test('actual leap fiscal year versus fixed 365/366, exact first fraction; no change to anniversary method',()=>{
 for(const [method,basis] of [['actual',366],['365',365],['366',366]]){
  const s=calculateP301Schedule({acquisitionDate:'2024-02-29',totalCost:75000.01,usefulLifeYears:3,dayCountMethod:method});assert.equal(s.daysYear1,215);assert.equal(s.firstYearBasis,basis);assert.equal(cents(s.rows[1].annualDepreciation),partial(75000.01,3,215,basis));assert.equal(s.rows[1].date,'2024-09-30');assert.equal(s.rows.at(-1).date,'2027-02-27');assertResidual(s);
 }
});
test('no intermediate rounding of annual base (life7 100.01 / 41 days is 1.60, not 1.61)',()=>{
 const s=calculateP301Schedule({acquisitionDate:'2026-08-21',totalCost:100.01,usefulLifeYears:7,depreciationRate:14.29,dayCountMethod:'365'});assert.equal(s.daysYear1,41);assert.equal(s.rows[1].annualDepreciation,1.60);assert.equal(cents(s.rows[1].annualDepreciation),partial(100.01,7,41,365));assert.notEqual(s.rows[1].annualDepreciation,1.61);assertResidual(s);
});
test('explicit differing rate remains authority, no forced reciprocal or rate metadata rewrite',()=>{
 for(const rateHundredths of [650,666,675]){
  const s=calculateP301Schedule({...seed,depreciationRate:rateHundredths/100});assert.equal(s.depreciationRate,rateHundredths/100);assert.equal(cents(s.rows[1].annualDepreciation),overridePartial(seed.totalCost,rateHundredths,27,365));assert.equal(cents(s.rows[2].annualDepreciation),overrideAnnual(seed.totalCost,rateHundredths));assertResidual(s);
 }
});
test('known separate legacy fixed365 Oct2-in-leap-FY full-year shortcut remains unchanged in rate-only patch',()=>{
 // This asserts observed old boundary, not an approval of the defect: date is one day before
 // anniversary-minus-one. Root must resolve fiscal day/anniversary policy as a separate change.
 const s=calculateP301Schedule({acquisitionDate:'2023-10-02',totalCost:100000,usefulLifeYears:7,dayCountMethod:'365'});
 assert.equal(s.daysYear1,365);assert.equal(s.rows[1].description,'คำนวณ 1 ปี');assert.equal(s.rows.at(-1).date,'2030-09-30');assert.notEqual(s.rows.at(-1).date,'2030-10-01');assertResidual(s);
});
test('document/HTML/XLSX use same corrected shared schedule with displayed standard rate',async()=>{
 const r={...seed,contractNo:'SYN-RATE',description:'งานทดสอบ',assetCategory:'ถนน',department:'Synthetic',division:'Synthetic',unitCount:1,unitLabel:'แห่ง'};
 const schedule=calculateP301Schedule(r),doc=p301Document(r,{});assert.deepEqual(doc.schedule,schedule);
 const html=p301ReportHTML(r,{});assert.match(html,/57,400\.00/);assert.match(html,/4,246\.03/);assert.doesNotMatch(html,/57,428\.70|4,248\.15/);
 const xlsx=p301XlsxBlob(r,{}),bytes=new Uint8Array(await xlsx.arrayBuffer());assert.deepEqual([...bytes.slice(0,4)],[80,75,3,4]);
 // The original stored ZIP contains textual worksheet decimal values; check both output values.
 const data=new TextDecoder().decode(bytes);assert.match(data,/57400/);assert.match(data,/4246\.03/);assert.doesNotMatch(data,/57428\.70|4248\.15/);
});
test('exact half-satang annual, partial, full and capped amounts including high-value assets',()=>{
 for(const [money,life,expected] of [[4455.45,18,247.53],[22985.91,18,1277],[34389.27,6,5731.55]]){
  const s=calculateP301Schedule({...seed,acquisitionDate:'2026-09-05',totalCost:money,usefulLifeYears:life,depreciationRate:undefined});
  assert.equal(s.rows[2].annualDepreciation,expected);assertResidual(s);
 }
 const s=calculateP301Schedule({...seed,totalCost:999999999999.99,usefulLifeYears:18,depreciationRate:undefined});
 assert.equal(cents(s.rows[2].annualDepreciation),annual(s.totalCost,18));assertResidual(s);
 // Fractional-satang input is normalized once by the existing cost-cent basis,
 // rather than introducing a new rejection or capital/residual policy.
 for(const money of [1.005,1.006,100.125,100.1249]){
  const s=calculateP301Schedule({...seed,totalCost:money,usefulLifeYears:7,depreciationRate:undefined});
  assert.equal(cents(s.totalCost),Math.round(money*100));assert.equal(s.rows[0].unitPrice,s.totalCost);assertResidual(s);
 }
});
test('30000 deterministic standard-satang rational oracle schedules including fractions and caps',()=>{
 let state=0x4d334f31;
 const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state;};
 for(let i=0;i<30000;i++){
  const principal=100+(next()%10000000),life=1+next()%100,day=1+next()%28,month=1+next()%12,year=2023+next()%4;
  const method=['365','366','actual'][next()%3],acquisitionDate=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const s=calculateP301Schedule({acquisitionDate,totalCost:principal/100,usefulLifeYears:life,dayCountMethod:method});
  let remaining=principal-100;
  for(const [j,row] of s.rows.slice(1).entries()){
   const last=j===s.rows.length-2,whole=row.description==='คำนวณ 1 ปี';
   const exact=whole?nearest(BigInt(principal),BigInt(life)):nearest(BigInt(principal)*BigInt(row.days),BigInt(life*row.yearBasis));
   const expected=last?remaining:Math.min(remaining,exact);
   assert.equal(cents(row.annualDepreciation),expected,`case ${i} row ${j}`);remaining-=expected;
  }
  assert.equal(remaining,0);assertResidual(s);
 }
});
