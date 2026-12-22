import assert from 'node:assert/strict';
import { test } from 'node:test';
import { zip } from '../report-output.js';
import { pnRowChainage } from '../roadnet.js';
import { buildRowRoadnetWorkbook } from '../src/row-roadnet-workbook.js';
import {resolveRowReportGroups} from '../src/row-report-sections.js';

const sections=[
 {id:'fixture-2',routeCode:'0022',sectionCode:'0200',sectionName:'ชื่อทดสอบ สอง',kmStartM:2000,kmEndM:4000},
 {id:'fixture-1',routeCode:'0011',sectionCode:'0100',sectionName:'ชื่อทดสอบ & หนึ่ง',kmStartM:1000,kmEndM:1700}
];
const row=(sectionId,kmStartM,kmEndM,extra={})=>({sectionId,kmStartM,kmEndM,routeCode:'STALE',sectionName:'STALE',...extra});
const late=row('fixture-1',1350,1580,{rowWidthM:20,rowWidthLeftM:7,rowWidthRightM:13});
const early=row('fixture-1',1000.01,1111.28,{rowWidthM:12.375,rowWidthLeftM:0,rowWidthRightM:null,legalReference:'A&B',sourceStatus:'ข้อมูลทดสอบ',note:'=a<b'});
const other=row('fixture-2',2100,2200,{rowWidthM:null,rowWidthLeftM:null,rowWidthRightM:null});
const args={sections,asOf:new Date('2026-12-21T18:00:00Z')};
const workbook=(rows,more={})=>buildRowRoadnetWorkbook({...args,rows,...more},{zip,formatStation:pnRowChainage.format,resolveSections:resolveRowReportGroups});
async function unzipStored(blob){
 const b=Buffer.from(await blob.arrayBuffer()),files=new Map();let pos=0;
 while(b.readUInt32LE(pos)===0x04034b50){
  assert.equal(b.readUInt16LE(pos+8),0);
  const size=b.readUInt32LE(pos+18),length=b.readUInt16LE(pos+26),extra=b.readUInt16LE(pos+28);
  const filename=b.toString('utf8',pos+30,pos+30+length);const start=pos+30+length+extra;
  files.set(filename,b.toString('utf8',start,start+size));pos=start+size;
 }
 assert.equal(b.readUInt32LE(pos),0x02014b50);
 return files;
}
test('single ROW export recreates eight-column source layout without leaking or filling the supplied data',async()=>{
 const result=workbook([late,early]);
 assert.equal(result.filename,'บัญชีเขตทาง ทล.0011 0100 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 assert.deepEqual(result.sheetNames,['0011 0100']);
 const files=await unzipStored(result.blob);assert.equal(files.size,6);
 const sheet=files.get('xl/worksheets/sheet1.xml');
 assert.match(sheet,/dimension ref="A1:H21"/);assert.match(sheet,/defaultRowHeight="21"/);
 const widths=[...sheet.matchAll(/<col min="(\d+)" max="(\d+)" width="([^"]+)"/g)].map(m=>m.slice(1).map(Number));
 assert.deepEqual(widths,[[1,3,12.625],[4,5,10.625],[6,6,13.625],[7,7,7.625],[8,8,11.5]]);
 assert.deepEqual([...sheet.matchAll(/<mergeCell ref="([^"]+)"/g)].map(m=>m[1]),['A2:H2','A3:H3','A4:H4','A6:A7','B6:B7','D6:E6','F6:F7','G6:G7','H6:H7']);
 assert.match(sheet,/ทางหลวงหมายเลข 0011 0100  ตอน ชื่อทดสอบ &amp; หนึ่ง/);
 assert.match(sheet,/ระหว่าง กม\.1\+000 - กม\.1\+700/);assert.doesNotMatch(sheet,/STALE/);
 assert.match(sheet,/<c r="A8"[^>]*t="inlineStr"><is><t xml:space="preserve">1\+000\.01<\/t>/);
 assert.match(sheet,/<c r="B8"[^>]*t="inlineStr"><is><t xml:space="preserve">1\+111\.28<\/t>/);
 assert.match(sheet,/<c r="C8"[^>]*><v>12\.375<\/v>/);assert.match(sheet,/<c r="D8"[^>]*><v>0<\/v>/);
 assert.match(sheet,/<c r="E8"[^>]*\/>/);assert.match(sheet,/A&amp;B/);assert.match(sheet,/ข้อมูลทดสอบ/);assert.match(sheet,/=a&lt;b/);assert.doesNotMatch(sheet,/<f[ >]/);
 assert.match(sheet,/<row r="21"><c r="A21" s="3"\/>/);
 assert.match(sheet,/<printOptions horizontalCentered="1"\/>/);
 assert.match(sheet,/<pageSetup paperSize="9" orientation="portrait"\/>/);
 const styles=files.get('xl/styles.xml');assert.match(styles,/TH SarabunPSK/);assert.match(styles,/TH SarabunIT๙/);
});
test('multi and explicit depot exports name and sort only the already-filtered section groups',async()=>{
 const result=workbook([other,late,early]);
 assert.equal(result.filename,'บัญชีเขตทาง  ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 assert.deepEqual(result.sheetNames,['0011 0100','0022 0200']);
 const files=await unzipStored(result.blob);
 assert.match(files.get('xl/workbook.xml'),/name="0011 0100"[^\n]*name="0022 0200"/);
 assert.match(files.get('xl/worksheets/sheet2.xml'),/<c r="C8" s="2"\/><c r="D8" s="2"\/><c r="E8" s="2"\/>/);
 assert.match(files.get('xl/worksheets/sheet2.xml'),/<c r="G8" s="8"\/><c r="H8" s="2"\/>/);
 const depot=workbook([other],{depotName:'หมวดทางหลวง หน่วยทดสอบ'});
 assert.equal(depot.filename,'บัญชีเขตทาง หมวดทางหลวงหน่วยทดสอบ ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 assert.deepEqual(depot.sheetNames,['0022 0200']);
});
test('empty scope, unresolved selectors or colliding sheet codes fail closed; longer sheets grow',async()=>{
 assert.throws(()=>workbook([]),/ไม่พบรายการ/);
 assert.throws(()=>workbook([early],{sections:[sections[0]]}),/ตรวจข้อมูลตอนควบคุม/);
 assert.throws(()=>workbook([early,other],{sections:[sections[1],{...sections[1],id:'fixture-2'}]}),/รหัสเดียวกันมีข้อมูลขัดแย้ง/);
 assert.throws(()=>workbook([row('fixture-1',NaN,1001)]),/หลักกิโลเมตร/);
 const {blob}=workbook(Array.from({length:18},(_,i)=>row('fixture-1',1000+10*i,1010+10*i)));
 const sheet=(await unzipStored(blob)).get('xl/worksheets/sheet1.xml');assert.match(sheet,/dimension ref="A1:H25"/);
 assert.match(sheet,/<row r="25"><c r="A25" s="3"/);
});
