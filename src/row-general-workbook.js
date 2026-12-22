// General ROW model shared by XLSX and printed forms; only the caller's filtered rows enter it.
const rowGeneralStation=/^\d+\+\d{3}(?:\.\d{1,2})?$/;
const rowGeneralStationNumber=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
function rowGeneralWidth(value){
 if(value==null||value==='')return null;
 if(!rowGeneralStationNumber(value))throw Error('ข้อมูลความกว้างเขตทางไม่ถูกต้อง');
 return value;
}
export function buildRowGeneralReportModel({rows,sections,asOf,sectionId='',depotName=''},{formatStation}){
 if(!Array.isArray(rows)||!rows.length)throw Error('ไม่พบรายการบัญชีเขตทางตามตัวกรอง');
 if(!Array.isArray(sections))throw Error('ข้อมูลทะเบียนตอนควบคุมไม่พร้อม');
 const registry=new Map(),grouped=new Map();
 for(const item of sections){
  const id=String(item.id??'');
  if(!id||registry.has(id))throw Error('ข้อมูลตอนควบคุมซ้ำหรือไม่สมบูรณ์');
  registry.set(id,item);
 }
 for(const row of rows){
  const sectionId=String(row.sectionId??'');
  const current=registry.get(sectionId);
  if(!current||!/^\d{4}$/.test(current.routeCode)||!/^\d{4}$/.test(current.sectionCode)||!String(current.sectionName??'').trim())
   throw Error('กรุณาตรวจข้อมูลตอนควบคุมจากทะเบียนทางหลวงก่อนส่งออก');
  if(!rowGeneralStationNumber(row.kmStartM)||!rowGeneralStationNumber(row.kmEndM)||row.kmStartM>=row.kmEndM)
   throw Error('ข้อมูลช่วงหลักกิโลเมตรของบัญชีเขตทางไม่ถูกต้อง');
  const from=formatStation(row.kmStartM),to=formatStation(row.kmEndM);
  if(!rowGeneralStation.test(from)||!rowGeneralStation.test(to)||from===to)
   throw Error('ข้อมูลหลักกิโลเมตรของบัญชีเขตทางไม่ถูกต้อง');
  if(!grouped.has(sectionId))grouped.set(sectionId,{sectionId,routeCode:String(current.routeCode),sectionCode:String(current.sectionCode),sectionName:current.sectionName,items:[]});
  grouped.get(sectionId).items.push({start:row.kmStartM,end:row.kmEndM,entry:{
   kmRange:from+' - '+to,left:rowGeneralWidth(row.rowWidthLeftM),right:rowGeneralWidth(row.rowWidthRightM),total:rowGeneralWidth(row.rowWidthM)
  }});
 }
 const ordered=[...grouped.values()].sort((a,b)=>a.routeCode.localeCompare(b.routeCode)||a.sectionCode.localeCompare(b.sectionCode));
 if(new Set(ordered.map(g=>g.routeCode+' '+g.sectionCode)).size!==ordered.length)throw Error('รหัสทางหลวงและตอนควบคุมซ้ำ กรุณาตรวจทะเบียนทางหลวง');
 const groups=ordered.map(({items,...section},i)=>({...section,ordinal:i+1,rows:items.sort((a,b)=>a.start-b.start||a.end-b.end).map(x=>x.entry)}));
 const requestedId=String(sectionId??'');
 if(requestedId&&(groups.length!==1||groups[0].sectionId!==requestedId))throw Error('รายงานไม่ตรงกับตอนควบคุมที่เลือก');
 const place=String(depotName??'').trim().replace(/^หมวดทางหลวง\s*/,'').trim();
 const depotLabel=!requestedId&&place?'หมวดทางหลวง'+place:'';
 const scope=requestedId?'section':depotLabel?'depot':'all';
 const sheetName=requestedId?groups[0].routeCode+' '+groups[0].sectionCode:'ทั้งหมด';
 const fileScope=requestedId?'ทล.'+sheetName:depotLabel.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_');
 const date=asOf instanceof Date?asOf:new Date(asOf);
 if(asOf==null||!Number.isFinite(+date))throw Error('วันที่ออกรายงานไม่ถูกต้อง');
 const fields=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',calendar:'gregory',day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(date).map(p=>[p.type,p.value]));
 const dateParts=[fields.day,fields.month,+fields.year+543];
 return {title:'บัญชีเขตทางในเส้นทางความรับผิดชอบ'+(depotLabel?' '+depotLabel:''),subtitle:'แขวงทางหลวงปัตตานี    สำนักงานทางหลวง ที่ 18 (สงขลา)',dateLabel:dateParts.join('/'),
  filenameStem:'บัญชีเขตทาง '+fileScope+' ข้อมูล ณ วันที่ '+dateParts.join('-'),sheetName,scope,groups};
}

const rowGeneralColumns=[2523,9179,4022,9910,3876,3620,3437].map(w=>w/256);
const rowGeneralMerges=['A1:G1','A2:G2','B4:B5','E4:G4'];
function rowGeneralStyles(){
 const fonts=[['Arial',10],['TH SarabunPSK',22,true],['TH SarabunPSK',20,true],['TH Sarabun New',20,true],['TH SarabunPSK',20],['TH Sarabun New',20]];
 const fontXml=fonts.map(([name,sz,bold])=>'<font>'+(bold?'<b/>':'')+'<sz val="'+sz+'"/><color rgb="FF000000"/><name val="'+name+'"/><family val="2"/></font>').join('');
 const borders=['','lrt','lrb','lr','lrtb'].map(edges=>'<border>'+['left','right','top','bottom','diagonal'].map(edge=>edges.includes(edge[0])?'<'+edge+' style="thin"><color auto="1"/></'+edge+'>':'<'+edge+'/>').join('')+'</border>');
 const xfs=[
  [0,0],[1,0],[2,0],[2,1],[3,1],[2,2],[3,2],[2,4],
  [4,3],[5,3],[4,3,'left'],[4,3,'center',2],
  [4,2],[5,2],[4,2,'left'],[4,2,'center',2]
 ];
 return '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="'+fonts.length+'">'+fontXml+'</fonts>'+
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="'+borders.length+'">'+borders.join('')+'</borders>'+
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+xfs.length+'">'+xfs.map(([font,border,align='center',fmt=0])=>
   '<xf numFmtId="'+fmt+'" fontId="'+font+'" fillId="0" borderId="'+border+'" xfId="0" applyFont="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1">'+
   '<alignment horizontal="'+align+'" vertical="center"'+(align==='left'?' indent="1"':'')+(font===5?' wrapText="1"':'')+'/></xf>').join('')+
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}
export function buildRowGeneralWorkbook(model,{zip}){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const escape=value=>String(value).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'').replace(/[&<>]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[x]);
 const lineup=(index,values,styles,height)=>{
  const cells=styles.map((style,i)=>{
   const t='<c r="'+String.fromCharCode(65+i)+index+'" s="'+style+'"';
   const v=values[i];
   return v==null||v===''?t+'/>':typeof v==='number'?t+'><v>'+v+'</v></c>':t+' t="inlineStr"><is><t xml:space="preserve">'+escape(v)+'</t></is></c>';
  }).join('');
  return '<row r="'+index+'"'+(height?' ht="'+height+'" customHeight="1"':'')+'>'+cells+'</row>';
 };
 const rows=[
  lineup(1,[model.title],Array(7).fill(1),28.5),lineup(2,[model.subtitle],Array(7).fill(2),26.25),lineup(3,[],[],13.5),
  lineup(4,['ลำดับ','ตอน','ตอน','ระหว่าง กม. - กม.','ความกว้างเขตทาง'],[3,4,3,3,7,7,7],26.25),
  lineup(5,['ที่','','ควบคุม','','ซ้ายทาง','ขวาทาง','รวม'],[5,6,5,5,5,5,5],26.25)
 ];
 for(const [groupIndex,g] of model.groups.entries()){
  if(groupIndex)rows.push(lineup(rows.length+1,[],[12,13,12,14,15,15,15]));
  for(const [rowIndex,r] of g.rows.entries()){
   const first=rowIndex===0,end=rowIndex===g.rows.length-1&&groupIndex===model.groups.length-1;
   rows.push(lineup(rows.length+1,[first?g.ordinal:null,first?g.sectionName:null,first?g.routeCode+' '+g.sectionCode:null,r.kmRange,r.left,r.right,r.total],
    end?[12,13,12,14,15,15,15]:[8,9,8,10,11,11,11]));
  }
 }
 const relation=(id,kind,target)=>'<Relationship Id="rId'+id+'" Type="'+rel+'/'+kind+'" Target="'+target+'"/>';
 const relationships=inside=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+inside+'</Relationships>';
 const override=(path,type)=>'<Override PartName="/xl/'+path+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>';
 const sheet=model.sheetName;
 const parts={
  '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
   override('workbook','sheet.main')+override('styles','styles')+override('worksheets/sheet1','worksheet')+'</Types>',
  '_rels/.rels':relationships(relation(1,'officeDocument','xl/workbook.xml')),
  'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="'+sheet+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':relationships(relation(1,'worksheet','worksheets/sheet1.xml')+relation(2,'styles','styles.xml')),
  'xl/styles.xml':rowGeneralStyles(),
  'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><dimension ref="A1:G'+rows.length+'"/><sheetViews><sheetView workbookViewId="0" tabSelected="1"/></sheetViews><sheetFormatPr defaultRowHeight="30.75"/><cols>'+
   rowGeneralColumns.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.join('')+'</sheetData><mergeCells count="'+rowGeneralMerges.length+'">'+
   rowGeneralMerges.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')+'</mergeCells><printOptions '+(model.scope==='all'?'verticalCentered="1"':'horizontalCentered="1"')+'/><pageMargins left="0.1968503937007874" right="0" top="'+(model.scope==='all'?'0.31496062992125984':'0.5905511811023623')+'" bottom="0.3937007874015748" header="0" footer="0"/>'+
   '<pageSetup paperSize="9" scale="71" orientation="portrait"/></worksheet>'
 };
 for(const path of Object.keys(parts))parts[path]='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+parts[path];
 return {blob:zip(parts),filename:model.filenameStem+'.xlsx',sheetNames:[sheet]};
}
