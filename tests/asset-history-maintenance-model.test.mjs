import assert from 'node:assert/strict';
import test from 'node:test';
import {createMaintenanceSections,maintenancePrintHeadings,maintenancePrintWidths} from '../asset-history-page.js';
const measure=text=>[...text].length*8;

test('maintenance workbook vocabulary and legacy layout fallback are deliberate',()=>{
 assert.deepEqual(maintenancePrintHeadings,['ปีงบประมาณ','ที่','รหัสงาน','ลักษณะงาน','กม.ดำเนินการ','ปริมาณงาน','เลขที่สัญญา','ลงวันที่','ค่างาน','วันที่ส่งมอบงาน','วันที่คณะกรรมการตรวจรับ','วันที่หมดประกันสัญญา','หมายเหตุ']);
 const legacy={widths:[40,70,500,130,250]};
 assert.deepEqual(maintenancePrintWidths(legacy),maintenancePrintWidths());
 assert.deepEqual(legacy.widths,[40,70,500,130,250]);
 assert.throws(()=>maintenancePrintWidths({widths:[33,33]}),/13 คอลัมน์/);
 const resized=maintenancePrintWidths({widths:[62,30,50,141,108,68,82,70,81,72,78,83,119]});
 assert.ok(Math.abs(resized.reduce((a,b)=>a+b,0)-1042)<0.00001);
});

test('newest fiscal first; typed actual and date values; no warranty or contractor guesses',()=>{
 const rows=[{id:'a',year:2568},{id:'b',year:2571,signedAt:'2026-04-15',amount:0,quantity:0},{id:'c',year:2571,signedAt:'2026-04-16',amount:120,amountIsContractTotal:true,contractQuantity:250,note:'not a contractor'}];
 const contracts=[{id:'b',contractorId:'named',contractorRaw:'original',deliveryDate:'2026-07-01'},{id:'c',contractorId:'no-record',deliveryDate:'2026-02-30'}];
 const pages=createMaintenanceSections(rows,contracts,[{id:'named',name:'ผู้รับจ้างตามทะเบียน'}],maintenancePrintWidths(),measure);
 const [b,c,a]=pages.flat();
 assert.deepEqual([b.fiscalYear,c.fiscalYear,a.fiscalYear],[2571,2571,2568]);
 assert.deepEqual([b.ordinal,c.ordinal,a.ordinal],[1,2,1]);
 assert.deepEqual([b.cells[0],c.cells[0],a.cells[0]],['2571','','2568']);
 assert.equal(b.typed[8],0);assert.equal(b.typed[5],0);assert.equal(b.cells[11],'');
 assert.equal(b.cells[12].split('\n').join(''),'ผู้รับจ้างตามทะเบียน');
 assert.equal(b.cells[9].replace(/\s+/g,''),'01/07/2569');
 assert.equal(c.cells[5],'');assert.equal(c.cells[12],'');assert.equal(c.cells[9],'');
 assert.equal(c.aggregate,true);assert.equal(c.typed[8],120);
 assert.equal(a.cells[8],'');
});

test('district Excel projects each stable ID independently, preserves empty tabs, and never emits partial books',async()=>{
 const {createMaintenanceWorkbookSheets,maintenanceWorkbook}=await import('../asset-history-page.js');
 const {assetHistoryRows,assetHistoryDistrictExcelStem,inferSegmentDirectionSide}=await import('../app.js');
 assert.equal(assetHistoryDistrictExcelStem(new Date('2026-12-18T17:01:02Z')),'ประวัติบำรุงรักษาทางหลวง ขท.ปัตตานี_20261219_000102');
 const sections=[1,2,3].map(i=>({id:'test-'+i,routeNumber:'0042',controlSection:'010'+i}));
 const target=(id,code)=>({highwaySectionId:id,routeNumber:'0042',controlSection:code,kmStart:'1+001',kmEnd:'1+002',direction:'LT'});
 const contracts=[
  {id:'both',year:2571,contract:'Aggregate fixture',actualCost:123,segments:[target('test-1','0101'),target('test-2','0102')]},
  {id:'second',year:2570,contract:'Second fixture',actualCost:15,segments:[target('test-2','0102')]},
  {id:'right',year:2570,contract:'Wrong side fixture',segments:[{...target('test-2','0102'),direction:'RT'}]},
  {id:'unknown',year:2570,contract:'Unlinked fixture',segments:[target('','0103')]}
 ];
 const seen=[],alias={routeNumber:'42',controlSection:'102'};
 const assets=[...sections.slice(0,2),alias,alias,{routeNumber:'9999',controlSection:'0102'}];
 const read=async(route,code)=>{seen.push([route,code]);return {revision:3,assets,asset:code==='102'?alias:sections.find(s=>s.controlSection===code),contractRegistry:code==='102'?contracts:contracts.slice(0,1)};};
 const widths=maintenancePrintWidths();
 const options={sections,read,active:()=>true,side:'left',sideOf:inferSegmentDirectionSide,project:(snapshot,section)=>assetHistoryRows(snapshot,{...section,sectionId:section.id,aliases:[]}),build:(section,rows,original)=>({widths,subtitle:section.controlSection,subtitleLines:[section.controlSection],headerHeight:60,pages:createMaintenanceSections(rows,original,[],widths,measure)})};
 const report=await createMaintenanceWorkbookSheets(options);
 assert.deepEqual(report.map(s=>s.name),['0042 0101','0042 0102','0042 0103']);
 assert.deepEqual(report.map(s=>s.report.pages.flat().map(row=>row.typed[8])),[[null],[null,15],[]]);
 assert.equal(seen.some(([,code])=>code==='0103'),false);
 assert.equal(seen.filter(([route,code])=>route==='42'&&code==='102').length,1);
 assert.equal(seen.some(([route])=>route==='9999'),false);
 assert.equal(report[1].report.pages.flat().filter(row=>row.cells[6]==='Second fixture').length,1);
 await assert.rejects(createMaintenanceWorkbookSheets({...options,read:async(...args)=>({...await read(...args),...(args[1]==='102'?{asset:sections[1]}:{})})}),/เปลี่ยนหรือโหลดไม่ครบ/);
 const files=maintenanceWorkbook(report,files=>files);
 assert.match(files['xl/workbook.xml'],/name="0042 0101"[^]*name="0042 0102"[^]*name="0042 0103"/);
 assert.doesNotMatch(files['xl/worksheets/sheet1.xml'],/Second fixture/);
 assert.doesNotMatch(files['xl/worksheets/sheet2.xml'],/Wrong side fixture|Unlinked fixture/);
 assert.match(files['xl/worksheets/sheet3.xml'],/ไม่พบรายการตามขอบเขตที่เลือก/);
 await assert.rejects(createMaintenanceWorkbookSheets({...options,read:async(...args)=>({...await read(...args),revision:args[1]==='0102'?4:3})}),/เปลี่ยนหรือโหลดไม่ครบ/);
 let checks=0;
 await assert.rejects(createMaintenanceWorkbookSheets({...options,active:()=>++checks<2}),/ขอบเขตรายงานเปลี่ยนหรือปิดแล้ว/);
});

test('warranty estimate uses delivery only, exact work-code modes and longer tied duration',async()=>{
 const {maintenanceWorkbook,maintenanceReportHTML,maintenanceImageDocument}=await import('../asset-history-page.js');
 const cases=[
  ['11400','2024-02-29','28/02/2569'],
  ['26300','2024-06-15','15/06/2569'],
  ['27100','2024-06-15','15/06/2569'],
  ['33200','2024-06-15','15/06/2568'],
  ['31410','2024-06-15','15/06/2570'],
  ['31430','',''],
  ['31430','2026-02-30',''],
  ['31411','2024-06-15','']
 ];
 cases.push(['11400','2024-02-29','17/03/2572']);
 const widths=maintenancePrintWidths();
 const pages=createMaintenanceSections(cases.map(([workCode],i)=>({id:i,year:2569,workCode,contract:String(i),date:'2024-07-29'})),cases.map(([,deliveryDate],id)=>({id,deliveryDate,...(id===8?{warrantyExpiryDate:'2029-03-17'}:{})})),[],widths,measure);
 assert.deepEqual(pages.flat().map(row=>row.cells[11]),cases.map(x=>x[2]));
 assert.equal(pages.flat()[0].typed[11],46081);
 assert.equal(pages.flat()[7].typed[11],null);
 const report={widths,pages,subtitle:'ทดสอบ',subtitleLines:['ทดสอบ'],heads:maintenancePrintHeadings.map(x=>[x]),headerHeight:60};
 const files=maintenanceWorkbook(report,v=>v);
 assert.match(files['xl/worksheets/sheet1.xml'],/<c r="L4" s="2"><v>46081<\/v>/);
 assert.doesNotMatch(files['xl/styles.xml'],/numFmtId="166"/);
 assert.doesNotMatch(files['xl/worksheets/sheet1.xml'],/ค่าประมาณ/);
 assert.match(maintenanceReportHTML(report),/28\/02\/2569/);
 assert.ok(maintenanceImageDocument(report).pages[0].commands.some(c=>c.text==='28/02/2569'));
});
