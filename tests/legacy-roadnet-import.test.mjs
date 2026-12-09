import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {roadMasterRowsFromCsv,appendRoadMasterCsv} from '../app.js';
const hdr='District Code,District Name,Road No.,CS No.,Depot Code,Depot Name,Description,Start,End,Length,Proclaim Date,Remark';
const row=(name,start,end)=>`313,ขท.ปัตตานี,0042,0201,31303,หมวดตัวอย่าง,${name},${start},${end},1.000,2019-06-18,,`;
test('original Roadnet header and split intervals produce one master row, without importing chainage',()=>{
 const data=roadMasterRowsFromCsv('\ufeff'+[hdr,row('ชื่อตอนเดิม','69+000','70+000'),row('ชื่อตอนเดิม','70+000','71+000')].join('\r\n'));
 assert.deepEqual(data,{roadnet:true,rows:[{routeNumber:'0042',controlSection:'0201',sectionName:'ชื่อตอนเดิม'}]});
});
test('old Thai format and header error remain intact',()=>{
 const data=roadMasterRowsFromCsv('หมายเลขทางหลวง,ตอนควบคุม,ชื่อตอน/โครงการ\r\n42,201,ตอนตัวอย่าง');
 assert.deepEqual(data,{roadnet:false,rows:[{routeNumber:'42',controlSection:'201',sectionName:'ตอนตัวอย่าง'}]});
 assert.throws(()=>roadMasterRowsFromCsv('foo,bar\n1,2'),/หัวคอลัมน์ไม่ครบ/);
 assert.throws(()=>roadMasterRowsFromCsv([hdr.replace('Road No.','Other'),row('ชื่อตอนเดิม','69+000','70+000')].join('\n')),/อ่านไฟล์ทะเบียน Roadnet ไม่สำเร็จ/);
});
test('existing master row with different zero-padding is not overwritten or duplicated',()=>{
 const existing={id:'existing',routeNumber:'42',controlSection:'201',sectionName:'เจ้าหน้าที่ตั้งชื่อไว้'};
 const s={settings:{roadSections:[existing]},contractRegistry:[]};
 const p=roadMasterRowsFromCsv([hdr,row('คนละชื่อในไฟล์','69+000','70+000')].join('\n'));
 appendRoadMasterCsv(s,p,()=>{throw Error('should not generate ID for existing master');});
 assert.deepEqual(s.settings.roadSections,[existing]);
 const newRow={routeNumber:'0042',controlSection:'0202',sectionName:'ตอนใหม่'};
 appendRoadMasterCsv(s,{roadnet:true,rows:[newRow]},()=> 'fresh');
 assert.deepEqual(s.settings.roadSections,[existing,{id:'fresh',...newRow}]);
});
test('reject mismatched names for same official route and section',()=>{
 assert.throws(()=>roadMasterRowsFromCsv([hdr,row('ชื่อหนึ่ง','69+000','70+000'),row('ชื่อสอง','70+000','71+000')].join('\n')),/ชื่อตอนต่างกัน/);
});
if(process.env.PN_ORIGINAL_ROADNET_FILE)test('original supplied file maps exactly to 38 distinct master identities',()=>{
 const p=roadMasterRowsFromCsv(readFileSync(process.env.PN_ORIGINAL_ROADNET_FILE,'utf8'));assert.equal(p.rows.length,38);
 assert.ok(p.rows.some(x=>x.routeNumber==='0042'&&x.controlSection==='0201'&&x.sectionName==='นาจวก - ดอนยาง'));
});
