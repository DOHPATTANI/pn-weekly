import assert from 'node:assert/strict';
import {test} from 'node:test';
import {zip} from '../report-output.js';
import {pnRowChainage} from '../roadnet.js';
import {buildRowGeneralReportModel,buildRowGeneralWorkbook} from '../src/row-general-workbook.js';
import {buildRowRoadnetWorkbook} from '../src/row-roadnet-workbook.js';
import {resolveRowReportGroups} from '../src/row-report-sections.js';
import {layoutRowGeneralReport} from '../src/row-general-report-renderer.js';

const sections=[
 {id:'t2',routeCode:'0022',sectionCode:'0200',sectionName:'ทดสอบสอง'},
 {id:'t1',routeCode:'0011',sectionCode:'0100',sectionName:'=ทดสอบ <หนึ่ง> & ชื่อปัจจุบัน'}
];
const row=(sectionId,kmStartM,kmEndM,values={})=>({sectionId,kmStartM,kmEndM,sectionName:'OLD',routeCode:'0000',...values});
const a=row('t1',1000.01,1050.25,{rowWidthLeftM:0,rowWidthRightM:null,rowWidthM:24.125,note:'private'});
const b=row('t1',1075,1100,{rowWidthLeftM:3.75,rowWidthRightM:6.125,rowWidthM:null});
const c=row('t2',1090,1120,{rowWidthLeftM:7,rowWidthRightM:9,rowWidthM:16});
const fixture={sections,rows:[c,b,a],asOf:new Date('2026-12-21T18:00:00Z')};
const reportDeps={formatStation:pnRowChainage.format,resolveSections:resolveRowReportGroups};
const model=(more={})=>buildRowGeneralReportModel({...fixture,...more},reportDeps);

test('General rows use authoritative stable IDs, ordered chainage, exact width/zero/blank and Thai report date',()=>{
 const result=model();
 assert.equal(result.dateLabel,'22/12/2569');
 assert.equal(result.filenameStem,'บัญชีเขตทาง  ข้อมูล ณ วันที่ 22-12-2569');
 assert.deepEqual(result.groups,[
  {ordinal:1,sectionId:'t1',routeCode:'0011',sectionCode:'0100',sectionName:sections[1].sectionName,rows:[
   {kmRange:'1+000.01 - 1+050.25',left:0,right:null,total:24.125},
   {kmRange:'1+075 - 1+100',left:3.75,right:6.125,total:null}
  ]},
  {ordinal:2,sectionId:'t2',routeCode:'0022',sectionCode:'0200',sectionName:sections[0].sectionName,rows:[
   {kmRange:'1+090 - 1+120',left:7,right:9,total:16}
  ]}
 ]);
 assert.deepEqual(fixture.rows,[c,b,a]);
 assert.deepEqual(model({rows:[c]}).groups.map(x=>x.sectionId),['t2']);
});

test('General spreadsheet rejects empty data, guessed links, duplicate codes, invalid intervals/widths',()=>{
 const rejects=[
  [{rows:[]},/ไม่พบรายการ/],
  [{rows:[{...a,sectionId:'unknown'}]},/ตอนควบคุม/],
  [{sections:[...sections,sections[0]]},/ตอนควบคุมซ้ำ/],
  [{sections:[{...sections[1],id:'t2'},sections[1]]},/รหัสเดียวกันมีข้อมูลขัดแย้ง/],
  [{rows:[{...a,kmEndM:a.kmStartM}]},/ช่วงหลักกิโลเมตร/],
  [{rows:[{...a,rowWidthM:-1}]},/ความกว้าง/],
  [{rows:[{...a,rowWidthRightM:'24.0'}]},/ความกว้าง/],
  [{asOf:null},/วันที่/]
 ];
 for(const [changes,error] of rejects)assert.throws(()=>model(changes),error);
});

async function zipParts(blob){
 const bytes=Buffer.from(await blob.arrayBuffer()),parts={};
 for(let at=0;bytes.readUInt32LE(at)===0x04034b50;){
  assert.equal(bytes.readUInt16LE(at+8),0);
  const file=bytes.toString('utf8',at+30,at+30+bytes.readUInt16LE(at+26));
  const start=at+30+bytes.readUInt16LE(at+26)+bytes.readUInt16LE(at+28),end=start+bytes.readUInt32LE(at+18);
  parts[file]=bytes.toString('utf8',start,end);
  at=end;
 }
 return parts;
}

test('actual XLSX ZIP retains one named/merged template sheet with print setup, typed cells and deterministic separators',async()=>{
 const {blob,filename,sheetNames}=buildRowGeneralWorkbook(model(),{zip});
 assert.equal(filename,'บัญชีเขตทาง  ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 assert.deepEqual(sheetNames,['ทั้งหมด']);
 const parts=await zipParts(blob),sheet=parts['xl/worksheets/sheet1.xml'];
 assert.equal(Object.keys(parts).length,6);
 assert.match(parts['xl/workbook.xml'],/<sheet name="ทั้งหมด" sheetId="1"/);
 assert.match(sheet,/<dimension ref="A1:G9"/);
 assert.deepEqual([...sheet.matchAll(/<mergeCell ref="([^"]+)"/g)].map(x=>x[1]),['A1:G1','A2:G2','B4:B5','E4:G4']);
 assert.deepEqual([...sheet.matchAll(/<col [^>]+ width="([^"]+)"/g)].map(x=>Number(x[1])),[2523,9179,4022,9910,3876,3620,3437].map(x=>x/256));
 assert.match(sheet,/<sheetFormatPr defaultRowHeight="30.75"/);
 assert.match(sheet,/<pageSetup paperSize="9" scale="71" orientation="portrait"/);
 assert.match(parts['xl/styles.xml'],/TH SarabunPSK/);
 assert.match(parts['xl/styles.xml'],/TH Sarabun New/);
 assert.match(sheet,/<c r="A6" s="\d+"><v>1<\/v><\/c>/);
 assert.match(sheet,/<c r="B6" s="\d+" t="inlineStr"><is><t xml:space="preserve">=ทดสอบ &lt;หนึ่ง&gt; &amp; ชื่อปัจจุบัน/);
 assert.match(sheet,/<c r="C6" s="\d+" t="inlineStr"><is><t xml:space="preserve">0011 0100/);
 assert.match(sheet,/<c r="D6"[^>]*><is><t xml:space="preserve">1\+000.01 - 1\+050.25/);
 assert.match(sheet,/<c r="E6" s="\d+"><v>0<\/v><\/c><c r="F6" s="\d+"\/><c r="G6" s="\d+"><v>24.125<\/v>/);
 assert.match(sheet,/<c r="A7" s="\d+"\/><c r="B7" s="\d+"\/><c r="C7" s="\d+"\/>/);
 assert.match(sheet,/<row r="8">(?:<c r="[A-G]8" s="\d+"\/>){7}<\/row><row r="9"><c r="A9" s="\d+"><v>2<\/v>/);
 assert.doesNotMatch(sheet,/<f[ >]|private|OLD|22\/12\/2569/);
});


test('explicit single scope names the actual sheet and preserves its print centering without guessing for filtered All',async()=>{
 const singletonRows=[b,a],all=model({rows:singletonRows});
 assert.equal(all.sheetName,'ทั้งหมด');assert.equal(all.filenameStem,model().filenameStem);
 const one=model({rows:singletonRows,sectionId:'t1'});
 assert.equal(one.sheetName,'0011 0100');
 assert.throws(()=>model({rows:singletonRows,sectionId:'t2'}),/ไม่ตรงกับตอนควบคุม/);
 assert.throws(()=>model({sectionId:'t1'}),/ไม่ตรงกับตอนควบคุม/);
 const {blob,filename}=buildRowGeneralWorkbook(one,{zip});
 assert.equal(filename,'บัญชีเขตทาง ทล.0011 0100 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 const parts=await zipParts(blob);
 assert.match(parts['xl/workbook.xml'],/<sheet name="0011 0100"/);
 assert.match(parts['xl/worksheets/sheet1.xml'],/<printOptions horizontalCentered="1"\/>.* top="0.5905511811023623"/);
});


test('depot scope changes title and filename only for a selected depot with All; explicit section wins',async()=>{
 const scoped=model({rows:[a,b],depotName:'หมวดทางหลวงทดสอบ'});
 assert.equal(scoped.sheetName,'ทั้งหมด');
 assert.equal(scoped.title,'บัญชีเขตทางในเส้นทางความรับผิดชอบ หมวดทางหลวงทดสอบ');
 assert.equal(scoped.filenameStem,'บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569');
 const parts=await zipParts(buildRowGeneralWorkbook(scoped,{zip}).blob);
 assert.match(parts['xl/worksheets/sheet1.xml'],/horizontalCentered="1".* top="0.5905511811023623"/);
 assert.match(parts['xl/worksheets/sheet1.xml'],/หมวดทางหลวงทดสอบ/);
 const single=model({rows:[a,b],depotName:'หมวดทางหลวงทดสอบ',sectionId:'t1'});
 assert.equal(single.title,model().title);
 assert.equal(single.filenameStem,'บัญชีเขตทาง ทล.0011 0100 ข้อมูล ณ วันที่ 22-12-2569');
});

const splitSections=[
 {id:'s2',routeId:'route-qa',routeCode:'0099',sectionCode:'0100',sectionName:'ช่วงทดสอบไม่ต่อเนื่อง',depotId:'dep-a',kmStartM:6000,kmEndM:8500},
 {id:'s1',routeId:'route-qa',routeCode:'0099',sectionCode:'0100',sectionName:'ช่วงทดสอบไม่ต่อเนื่อง',depotId:'dep-a',kmStartM:0,kmEndM:2050}
];
const splitRows=splitSections.flatMap(s=>Array.from({length:3},(_,i)=>row(s.id,s.kmStartM+100*i,s.kmStartM+100*i+80,{rowWidthLeftM:i,rowWidthRightM:12,rowWidthM:12+i}))).reverse();
const splitInput={...fixture,sections:splitSections,rows:splitRows};

test('one official control code with two disjoint stable IDs exports six owned rows in one group/sheet without bridging',async()=>{
 const g=model(splitInput);
 assert.equal(g.groups.length,1);
 assert.equal(g.sheetName,'ทั้งหมด');
 assert.deepEqual(g.groups[0].rows.map(r=>r.kmRange),
  ['0+000 - 0+080','0+100 - 0+180','0+200 - 0+280','6+000 - 6+080','6+100 - 6+180','6+200 - 6+280']);
 const general=await zipParts(buildRowGeneralWorkbook(g,{zip}).blob);
 assert.equal((general['xl/worksheets/sheet1.xml'].match(/>0099 0100</g)||[]).length,1);
 const output=buildRowRoadnetWorkbook(splitInput,{zip,...reportDeps});
 assert.deepEqual(output.sheetNames,['0099 0100']);
 const parts=await zipParts(output.blob),sheet=parts['xl/worksheets/sheet1.xml'];
 assert.equal(parts['xl/worksheets/sheet2.xml'],undefined);
 assert.match(sheet,/ระหว่าง กม\.0\+000 - กม\.2\+050 และ กม\.6\+000 - กม\.8\+500/);
 assert.doesNotMatch(sheet,/กม\.0\+000 - กม\.8\+500/);
 for(const [start,end] of g.groups[0].rows.map(r=>r.kmRange.split(' - ')))assert.match(sheet,new RegExp('>'+start.replace('+','\\+')+'<.*>'+end.replace('+','\\+')+'<'));
 const allRows=splitRows.filter(r=>r.sectionId==='s2');
 const one={...splitInput,rows:allRows,sectionId:'s2'};
 assert.equal(model(one).groups[0].rows.length,3);
 assert.equal(model(one).sheetName,'0099 0100');
 const selected=buildRowRoadnetWorkbook(one,{zip,...reportDeps});
 assert.equal(selected.filename,'บัญชีเขตทาง ทล.0099 0100 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 assert.doesNotMatch((await zipParts(selected.blob))['xl/worksheets/sheet1.xml'],/และ กม\.|กม\.0\+000/);
 const depot={...splitInput,depotName:'หมวดทางหลวงทดสอบ'};
 assert.equal(model(depot).sheetName,'ทั้งหมด');
 assert.equal(model(depot).groups[0].rows.length,6);
 const depotOutput=buildRowRoadnetWorkbook(depot,{zip,...reportDeps});
 assert.match(depotOutput.filename,/หมวดทางหลวงทดสอบ/);
 assert.deepEqual(depotOutput.sheetNames,['0099 0100']);
});

test('same-code rows with conflicting identity, overlap, or range mismatch are never merged',()=>{
 const variants=[
  {sectionName:'different'},{routeId:'other-route'},{depotId:'other-depot'},
  {kmStartM:100},{kmStartM:6100},{kmEndM:6000},{kmStartM:null}
 ];
 for(const changes of variants){
  const input={...splitInput,sections:[{...splitSections[0],...changes},splitSections[1]]};
  assert.throws(()=>model(input),/รหัสเดียวกันมีข้อมูลขัดแย้ง/);
  assert.throws(()=>buildRowRoadnetWorkbook(input,{zip,...reportDeps}),/รหัสเดียวกันมีข้อมูลขัดแย้ง/);
 }
 for(const field of ['routeId','depotId'])for(const value of ['',null,undefined,' ']){
  const input={...splitInput,sections:splitSections.map(s=>({...s,[field]:value}))};
  assert.throws(()=>model(input),/รหัสเดียวกันมีข้อมูลขัดแย้ง/);
  assert.throws(()=>buildRowRoadnetWorkbook(input,{zip,...reportDeps}),/รหัสเดียวกันมีข้อมูลขัดแย้ง/);
 }
 const narrowed={...splitInput,sectionIds:['s1','s2'],rows:[row('s1',2300,2500)]};
 assert.throws(()=>model(narrowed),/รหัสเดียวกันมีข้อมูลขัดแย้ง/);
 assert.throws(()=>buildRowRoadnetWorkbook(narrowed,{zip,...reportDeps}),/รหัสเดียวกันมีข้อมูลขัดแย้ง/);
 const stale={...splitInput,sectionId:'s1'};
 assert.throws(()=>model(stale),/ไม่ตรงกับตอนควบคุม/);
 assert.throws(()=>buildRowRoadnetWorkbook(stale,{zip,...reportDeps}),/ไม่ตรงกับตอนควบคุม/);
});

test('323 synthetic filtered rows render once through both report workbooks and paginated General print',async()=>{
 const bulk={id:'bulk',routeCode:'0100',sectionCode:'0200',sectionName:'อีกตอนหนึ่ง',kmStartM:0,kmEndM:5000};
 const input={...splitInput,sections:[...splitSections,bulk],rows:[...splitRows,
  ...Array.from({length:317},(_,i)=>row('bulk',i*10,i*10+5,{rowWidthLeftM:0,rowWidthRightM:7,rowWidthM:7}))]};
 const g=model(input);
 const doc=layoutRowGeneralReport(g,x=>x.length*5),all=doc.pages.flatMap(p=>p.commands);
 const numbers=all.filter(c=>c.type==='text'&&/^\d+\+\d{3}(?:\.\d+)? - \d+\+\d{3}(?:\.\d+)?$/.test(c.text)).map(c=>c.text);
 assert.deepEqual(numbers,g.groups.flatMap(x=>x.rows.map(r=>r.kmRange)));
 assert.equal(numbers.length,323);
 assert.equal(all.filter(c=>c.type==='text'&&c.text===g.title).length,doc.pages.length);
 assert.ok(all.some(c=>c.type==='text'&&c.text==='(ต่อ)'));
 const general=await zipParts(buildRowGeneralWorkbook(g,{zip}).blob);
 assert.equal((general['xl/worksheets/sheet1.xml'].match(/\d+\+\d{3} - \d+\+\d{3}/g)||[]).length,323);
 const roadnet=await zipParts(buildRowRoadnetWorkbook(input,{zip,...reportDeps}).blob);
 const roadwayHeaders=Object.keys(roadnet).filter(p=>/^xl\/worksheets\/sheet\d+\.xml$/.test(p));
 assert.equal(roadwayHeaders.length,2);
 const expectedRows=[6,317];
 for(const [i,f] of roadwayHeaders.entries()){
  const starts=[...roadnet[f].matchAll(/r="A(\d+)" s="\d+" t="inlineStr"/g)].filter(m=>Number(m[1])>=8);
  assert.equal(starts.length,expectedRows[i]);
 }
});
