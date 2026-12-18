import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyExportStem,weeklyImageFilename,p301PdfStem,datasetExportStem,assetHistoryExportStem,exportFilename,printWeeklyReport,reportTitle,reportHTML} from '../app.js';
const report={start:'2026-12-07',end:'2026-12-13',entries:{},locked:false};
const expected='รายงานประจำสัปดาห์ ระหว่างวันที่ 7 ธันวาคม 2569 ถึงวันที่ 13 ธันวาคม 2569';
test('weekly names use selected report period instead of download time',()=>{
 assert.equal(weeklyExportStem(report),expected);
 assert.equal(exportFilename(weeklyImageFilename(report,1,1),{timestamp:false}),expected+'.jpg');
 assert.equal(weeklyImageFilename(report,2,3),expected+' หน้า 2.jpg');
 assert.match(weeklyExportStem({start:'2026-12-29',end:'2027-01-04'}),/29 ธันวาคม 2569 ถึงวันที่ 4 มกราคม 2570/);
 assert.throws(()=>weeklyExportStem({start:'2026-02-30',end:'2026-03-01'}),/ช่วงวันที่/);
 assert.throws(()=>weeklyExportStem({start:'2026-12-30',end:'2026-12-01'}),/ช่วงวันที่/);
});
test('dataset filename only asserts road context common to exported records',()=>{
 const a={routeCode:'0042',sectionCode:'0201'},b={route_code:'0042',section_code:'0202'},c={routeNumber:'0043',controlSection:'0302'};
 assert.equal(datasetExportStem('ชุดข้อมูลเขตทาง',[a]),'ชุดข้อมูลเขตทาง ทางหลวงหมายเลข 42 ตอนควบคุม 0201');
 assert.equal(datasetExportStem('ชุดข้อมูลเขตทาง',[a,b]),'ชุดข้อมูลเขตทาง ทางหลวงหมายเลข 42');
 assert.equal(datasetExportStem('ชุดข้อมูลเขตทาง',[a,c]),'ชุดข้อมูลเขตทาง');
 const now=new Date('2026-12-11T18:00:05Z');
 assert.equal(exportFilename('ฐานข้อมูลผู้รับจ้าง.csv',{now}),'ฐานข้อมูลผู้รับจ้าง_20261212-010005.csv');
});
test('print uses report title for the suggested PDF name and restores the app title',()=>{
 const fake=new EventTarget();fake.document={title:'PN Weekly'};
 fake.print=()=>assert.equal(fake.document.title,expected);
 printWeeklyReport(fake,report);
 fake.dispatchEvent(new Event('afterprint'));
 assert.equal(fake.document.title,'PN Weekly');
 fake.print=()=>{throw Error('print failed');};
 assert.throws(()=>printWeeklyReport(fake,report),/failed/);
 assert.equal(fake.document.title,'PN Weekly');
});
test('draft mark is excluded only when explicitly rendering printable weekly content',()=>{
 const s={activeFunding:'DOH',settings:{title:'รายงานความก้าวหน้า',organization:'แขวงทางหลวงปัตตานี'},projects:[],contractRegistry:[]};
 assert.match(reportTitle(s,report,2569),/ฉบับร่าง/);
 assert.doesNotMatch(reportHTML(s,report,2569,{includeDraftMark:false}),/ฉบับร่าง/);
 assert.match(reportHTML(s,report,2569),/ฉบับร่าง/);
});
test('P.3-01 PDF name uses actual contract numbers and a filesystem-safe separator',()=>{
 assert.equal(p301PdfStem([{contractNo:'42/2569'}]),'ทะเบียนคุมทรัพย์สิน 42-2569');
 assert.equal(p301PdfStem([{contractNo:'ปน. 42/2569'},{contractNo:'43/2569'},{contractNo:'ปน. 42/2569'}]),'ทะเบียนคุมทรัพย์สิน ปน. 42-2569, 43-2569');
 assert.equal(p301PdfStem(Array.from({length:50},(_,i)=>({contractNo:`${i+17}/2569`})),{allYears:true}),'ทะเบียนคุมทรัพย์สิน 50 สัญญา ทุกปี');
});

import { formatKmPlusFromMetres } from '../src/highway-rules.js';
const now=new Date('2026-12-18T17:02:03Z');
const asset={routeNumber:'0042',controlSection:'0101',sectionName:'ชื่อเดิม'};
const section={sectionName:'ตอน คลองแงะ - นาทวี',kmStartM:0,kmEndM:12400};

test('preserves official codes, label, zero km and Bangkok midnight suffix',()=>{
 assert.equal(assetHistoryExportStem(asset,section,formatKmPlusFromMetres,now),
  'ประวัติบำรุงรักษาทางหลวง ทล.0042 0101 ตอน คลองแงะ - นาทวี ระหว่าง กม.0+000 - กม.12+400_20261219_000203');
});
test('omits unknown or invalid ranges and sanitizes the available scope',()=>{
 for(const canonical of [null,{kmStartM:null,kmEndM:12400},{kmStartM:12400,kmEndM:0}]){
  assert.equal(assetHistoryExportStem({...asset,sectionName:'คลองแงะ/นาทวี'},canonical,formatKmPlusFromMetres,now),
   'ประวัติบำรุงรักษาทางหลวง ทล.0042 0101 ตอน คลองแงะ-นาทวี_20261219_000203');
 }
 assert.equal(exportFilename('รายงานเดิม.xlsx',{now}),'รายงานเดิม_20261219-000203.xlsx');
});
