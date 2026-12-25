// Layout-only ROW Roadnet workbook. The caller owns filtered rows and current registry data.
const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE='http://schemas.openxmlformats.org/package/2006/relationships';
const TYPES='http://schemas.openxmlformats.org/package/2006/content-types';
const PART='application/vnd.openxmlformats-officedocument.spreadsheetml.';
const COLUMNS=[[1,3,12.625],[4,5,10.625],[6,6,13.625],[7,7,7.625],[8,8,11.5]];
const MERGES=['A2:H2','A3:H3','A4:H4','A6:A7','B6:B7','D6:E6','F6:F7','G6:G7','H6:H7'];
const HEAD_6=['กม.เริ่มต้น','กม.สิ้นสุด','ความกว้างเขต\n','ความกว้าง\n','','หลักฐานอ้างอิง','สถานะ','หมายเหตุ'];
const HEAD_7=['','','ทางทั้งหมด','เขตทางซ้าย','เขตทางขวา','','',''];
const VOID=Array(8).fill('');
const xml=value=>String(value??'').replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'')
 .replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[ch]);
const doc=text=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+text;
const fail=reason=>{throw new Error(reason);};
const finite=(x)=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const requiredStation=(value,format)=>{
 if(!finite(value))return fail('ข้อมูลหลักกิโลเมตรบัญชีเขตทางไม่สมบูรณ์');
 const label=format(value);
 if(!/^\d+\+\d{3}(?:\.\d{1,2})?$/.test(label))return fail('ข้อมูลหลักกิโลเมตรบัญชีเขตทางไม่ถูกต้อง');
 return label;
};
const width=value=>value===null||value===undefined||value===''?'':finite(value)?value:fail('ข้อมูลความกว้างเขตทางไม่ถูกต้อง');

function styles(){
 const font=(name,size,bold=false,automatic=false)=>'<font>'+(bold?'<b/>':'')+'<sz val="'+size+'"/>'+(automatic?'':'<color rgb="FF000000"/>')+'<name val="'+name+'"/><family val="2"/></font>';
 const fonts=[font('Tahoma',11),font('TH SarabunPSK',16),font('TH SarabunPSK',16,true),font('TH SarabunIT๙',16),font('TH SarabunPSK',16,true,true)];
 const borders=['','lr','lrb','b','lrt','ltb','rtb'].map(s=>'<border>'+['left','right','top','bottom','diagonal'].map(k=>
  s.includes(k[0])?'<'+k+' style="thin"><color auto="1"/></'+k+'>':'<'+k+'/>').join('')+'</border>');
 const definitions=[
  [0,0],[1,0],[1,1,'center'],[1,2,'center'],[2,0,'center'],[2,3,'center'],[2,4,'center','top',true],
  [2,2,'center'],[3,1,'center'],[4,0,'center'],[2,4,'center','center'],[2,2,'center','center'],[2,5,'center','top',true],[2,6,'center','top',true]
 ];
 const xfs=definitions.map(([f,b,h,v,w])=>'<xf numFmtId="0" fontId="'+f+'" fillId="0" borderId="'+b+'" xfId="0"'+
  (f?' applyFont="1"':'')+(b?' applyBorder="1"':'')+(h?' applyAlignment="1"><alignment horizontal="'+h+'"'+
  (v?' vertical="'+v+'"':'')+(w?' wrapText="1"':'')+'/></xf>':'/>'));
 return doc('<styleSheet xmlns="'+NS+'"><fonts count="'+fonts.length+'">'+fonts.join('')+'</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="'+borders.length+'">'+borders.join('')+'</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+xfs.length+'">'+xfs.join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
}
function cells(i,values,style){
 return values.map((v,j)=>{
  const tag='<c r="'+String.fromCharCode(65+j)+i+'" s="'+(Array.isArray(style)?style[j]:style)+'"';
  if(v===''||v==null)return tag+'/>';
  return typeof v==='number'?tag+'><v>'+v+'</v></c>':tag+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 }).join('');
}
const rowRoadnetValues=(item,format)=>[requiredStation(item.kmStartM,format),requiredStation(item.kmEndM,format),width(item.rowWidthM),width(item.rowWidthLeftM),width(item.rowWidthRightM),item.legalReference,item.sourceStatus,item.note];
export function buildRowRoadnetReportModel({rows,sections,depotName='',asOf,sectionId='',sectionIds=null},{formatStation,resolveSections}){
 const ordered=resolveSections({rows,sections,sectionId,sectionIds});
 return {filenameStem:fileName(ordered.map(g=>g.name),String(depotName??'').trim(),asOf).slice(0,-5),groups:ordered.map(({section:s,ranges,items})=>({
  title:'บัญชีเขตทาง',subtitle:'ทางหลวงหมายเลข '+s.routeCode+' '+s.sectionCode+'  ตอน '+s.sectionName,
  bounds:'ระหว่าง '+ranges.map(r=>'กม.'+requiredStation(r.start,formatStation)+' - กม.'+requiredStation(r.end,formatStation)).join(' และ '),
  rows:items.map(item=>rowRoadnetValues(item,formatStation))
 }))};
}
function sheet(s,ranges,items,format,bool,columnScale){
 const configured=Array.isArray(columnScale)&&columnScale.length===8&&columnScale.every(x=>Number.isFinite(x)&&x>=.8&&x<=1.5);
 const cols=configured?COLUMNS.flatMap(([a,b,w])=>Array.from({length:b-a+1},(_,i)=>[a+i,a+i,w*columnScale[a+i-1]])):COLUMNS;
 const last=Math.max(21,7+items.length);
 const row=(i,vs,style,ht=null)=>'<row r="'+i+'"'+(ht?' ht="'+ht+'" customHeight="1"':'')+'>'+cells(i,vs,style)+'</row>';
 const title=(i,v,style)=>row(i,[v,...VOID.slice(1)],style);
 const rows=['<row r="1"><c r="H1" s="4"/></row>',
  title(2,'บัญชีเขตทาง ',4),
  title(3,'ทางหลวงหมายเลข '+s.routeCode+' '+s.sectionCode+'  ตอน '+s.sectionName,9),
  title(4,'ระหว่าง '+ranges.map(r=>'กม.'+requiredStation(r.start,format)+' - กม.'+requiredStation(r.end,format)).join(' และ '),4),
  row(5,VOID,[4,4,4,5,5,4,4,4],19.5),row(6,HEAD_6,[10,10,6,12,13,10,10,10],21),
  row(7,HEAD_7,[11,11,7,7,7,11,11,11])];
 for(let i=8;i<=last;i++){
  const item=items[i-8];
  const values=item?rowRoadnetValues(item,format):VOID;
  rows.push(row(i,values,i===last?3:i===8?[2,2,2,2,2,2,8,2]:2));
 }
 return doc('<worksheet xmlns="'+NS+'"><dimension ref="A1:H'+last+'"/><sheetViews><sheetView workbookViewId="0"'+(bool?' tabSelected="1"':'')+'/></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols>'+
 cols.map(([a,b,w])=>'<col min="'+a+'" max="'+b+'" width="'+w+'" style="1" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.join('')+
 '</sheetData><mergeCells count="'+MERGES.length+'">'+MERGES.map(r=>'<mergeCell ref="'+r+'"/>').join('')+
 '</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0" right="0" top="0" bottom="0" header="0.31496062992125984" footer="0.31496062992125984"/><pageSetup paperSize="9" orientation="portrait"/></worksheet>');
}
function fileName(names,depot,date){
 const d=date instanceof Date?date:new Date(date);
 if(!Number.isFinite(+d))return fail('วันที่ออกรายงานไม่ถูกต้อง');
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',calendar:'gregory',day:'2-digit',month:'2-digit',year:'numeric'})
  .formatToParts(d).map(x=>[x.type,x.value]));
 const place=depot?'หมวดทางหลวง'+depot.replace(/^หมวดทางหลวง\s*/,'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_'):names.length===1?'ทล.'+names[0]:'';
 return 'บัญชีเขตทาง '+place+' ข้อมูล ณ วันที่ '+parts.day+'-'+parts.month+'-'+(+parts.year+543)+'.xlsx';
}
/** Rows: the already-filtered ROW view model. Sections: stable ID + canonical registry title and bounds. */
export function buildRowRoadnetWorkbook({rows,sections,depotName='',asOf,sectionId='',sectionIds=null},{zip,formatStation,resolveSections,columnScale}){
 const ordered=resolveSections({rows,sections,sectionId,sectionIds});
 const names=ordered.map(x=>x.name);
 const rel=(id,kind,target)=>'<Relationship Id="rId'+id+'" Type="'+REL+'/'+kind+'" Target="'+target+'"/>';
 const override=(path,type)=>'<Override PartName="/'+path+'" ContentType="'+PART+type+'+xml"/>';
 const files={
 '[Content_Types].xml':doc('<Types xmlns="'+TYPES+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
 override('xl/workbook.xml','sheet.main')+override('xl/styles.xml','styles')+ordered.map((_,i)=>override('xl/worksheets/sheet'+(i+1)+'.xml','worksheet')).join('')+'</Types>'),
 '_rels/.rels':doc('<Relationships xmlns="'+PACKAGE+'">'+rel(1,'officeDocument','xl/workbook.xml')+'</Relationships>'),
 'xl/workbook.xml':doc('<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+
 names.map((n,i)=>'<sheet name="'+xml(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'),
 'xl/_rels/workbook.xml.rels':doc('<Relationships xmlns="'+PACKAGE+'">'+ordered.map((_,i)=>rel(i+1,'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+
 rel(ordered.length+1,'styles','styles.xml')+'</Relationships>'),'xl/styles.xml':styles()
 };
 for(const [i,{section,ranges,items}] of ordered.entries()){
  files['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(section,ranges,items,formatStation,i===0,columnScale);
 }
 const filename=fileName(names,String(depotName??'').trim(),asOf);
 return {blob:zip(files),filename,sheetNames:names};
}
// General ROW model shared by XLSX and printed forms; only the caller's filtered rows enter it.
const rowGeneralStation=/^\d+\+\d{3}(?:\.\d{1,2})?$/;
const rowGeneralStationNumber=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
function rowGeneralWidth(value){
 if(value==null||value==='')return null;
 if(!rowGeneralStationNumber(value))throw Error('ข้อมูลความกว้างเขตทางไม่ถูกต้อง');
 return value;
}
export function buildRowGeneralReportModel({rows,sections,asOf,sectionId='',sectionIds=null,depotName=''},{formatStation,resolveSections}){
 const requestedId=String(sectionId??''),selected=Boolean(requestedId||sectionIds?.length);
 const groups=resolveSections({rows,sections,sectionId:requestedId,sectionIds}).map(({section,items},i)=>({
  sectionId:String(section.id),routeCode:String(section.routeCode),sectionCode:String(section.sectionCode),sectionName:section.sectionName,ordinal:i+1,
  rows:items.map(row=>{
   if(!rowGeneralStationNumber(row.kmStartM)||!rowGeneralStationNumber(row.kmEndM)||row.kmStartM>=row.kmEndM)
    throw Error('ข้อมูลช่วงหลักกิโลเมตรของบัญชีเขตทางไม่ถูกต้อง');
   const from=formatStation(row.kmStartM),to=formatStation(row.kmEndM);
   if(!rowGeneralStation.test(from)||!rowGeneralStation.test(to)||from===to)
    throw Error('ข้อมูลหลักกิโลเมตรของบัญชีเขตทางไม่ถูกต้อง');
   return {kmRange:from+' - '+to,left:rowGeneralWidth(row.rowWidthLeftM),right:rowGeneralWidth(row.rowWidthRightM),total:rowGeneralWidth(row.rowWidthM)};
  })
 }));
 const place=String(depotName??'').trim().replace(/^หมวดทางหลวง\s*/,'').trim();
 const depotLabel=!selected&&place?'หมวดทางหลวง'+place:'';
 const scope=selected?'section':depotLabel?'depot':'all';
 const sheetName=selected?groups[0].routeCode+' '+groups[0].sectionCode:'ทั้งหมด';
 const fileScope=selected?'ทล.'+sheetName:depotLabel.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_');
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
export function buildRowGeneralWorkbook(model,{zip,columnScale=[]}){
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
   rowGeneralColumns.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w*(Number.isFinite(columnScale[i])&&columnScale[i]>=.8&&columnScale[i]<=1.5?columnScale[i]:1)+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.join('')+'</sheetData><mergeCells count="'+rowGeneralMerges.length+'">'+
   rowGeneralMerges.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')+'</mergeCells><printOptions '+(model.scope==='all'?'verticalCentered="1"':'horizontalCentered="1"')+'/><pageMargins left="0.1968503937007874" right="0" top="'+(model.scope==='all'?'0.31496062992125984':'0.5905511811023623')+'" bottom="0.3937007874015748" header="0" footer="0"/>'+
   '<pageSetup paperSize="9" scale="71" orientation="portrait"/></worksheet>'
 };
 for(const path of Object.keys(parts))parts[path]='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+parts[path];
 return {blob:zip(parts),filename:model.filenameStem+'.xlsx',sheetNames:[sheet]};
}
const rowGeneralPageWidth=210*96/25.4, height=297*96/25.4;
const rowGeneralDefaultEdges=[19,71,257,340,542,622,695,765];
const font='TH SarabunPSK';
export const rowGeneralReportFont='18px "'+font+'"';
const bodySize=18, lineStep=24, rowStep=28, gap=28;
const escapes={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>escapes[c]);
const widthText=value=>value==null||value===''?'':Number.isFinite(value)?value.toFixed(2):String(value);

const segmenter=new Intl.Segmenter('th',{granularity:'grapheme'});
const splitLong=(value,limit,measure)=>{
 const lines=[];
 for(const paragraph of String(value??'').split(/\r?\n/u)){
  let line='';
  for(const {segment} of segmenter.segment(paragraph)){
   if(line&&measure(line+segment)>limit){lines.push(line.trimEnd());line='';}
   line+=line?segment:segment.trimStart();
  }
  lines.push(line.trimEnd());
 }
 return lines;
};
const pageTableTop=i=>i===0?141:113;
const pageTableBottom=i=>i===0?1034:1060;

/** Lay out once for HTML/print and shared Canvas image output. measure(text) uses rowGeneralReportFont. */
export function layoutRowGeneralReport(model,measure,columnScale=[]){
 const base=rowGeneralDefaultEdges;
 const widths=base.slice(1).map((x,i)=>(x-base[i])*(Number.isFinite(columnScale[i])&&columnScale[i]>=.8&&columnScale[i]<=1.5?columnScale[i]:1));
 const total=widths.reduce((a,b)=>a+b,0),span=base.at(-1)-base[0];
 const columns=[base[0]];for(const w of widths)columns.push(columns.at(-1)+w*span/total);
 columns[columns.length-1]=base.at(-1);
 const pages=[];
 let page;
 const openPage=()=>{
  const index=pages.length;
  page={index,groups:[],y:pageTableTop(index)+49};
  pages.push(page);
 };
 for(const group of model.groups){
  if(!group.rows.length)continue;
  const name=splitLong(group.sectionName,columns[2]-columns[1]-14,measure);
  const maxNameHeight=Math.max(rowStep,name.length*lineStep+8);
  if(maxNameHeight+lineStep>pageTableBottom(0)-pageTableTop(0)-49)
   throw new Error('ชื่อตอนควบคุมยาวเกินพื้นที่รายงาน กรุณาตรวจข้อมูลทะเบียน');
  let next=0;
  while(next<group.rows.length){
   if(!page)openPage();
   const continued=next>0;
   const heading=continued?[...name,'(ต่อ)']:name;
   const bodyStart=page.y+(page.groups.length?gap:0);
   const available=pageTableBottom(page.index)-bodyStart;
   if(available<Math.max(rowStep,heading.length*lineStep+8)){openPage();continue;}
   const count=Math.min(group.rows.length-next,Math.floor(available/rowStep));
   const rows=group.rows.slice(next,next+count);
   page.groups.push({ordinal:continued?'':String(group.ordinal),name:heading,code:group.routeCode+' '+group.sectionCode,rows,y:bodyStart});
   page.y=bodyStart+Math.max(count*rowStep,heading.length*lineStep+8);
   next+=count;
   if(next<group.rows.length)openPage();
  }
 }
 if(!pages.length)throw new Error('ไม่พบรายการบัญชีเขตทางตามตัวกรอง');
 return {pages:pages.map(p=>renderPage(model,p,pages.length,columns,measure))};
}

function renderPage(model,page,total,columns,measure){
 const center=i=>(columns[i]+columns[i+1])/2;
 const fitted=(value,i,pad=8)=>columns.every((v,j)=>v===rowGeneralDefaultEdges[j])?bodySize:Math.min(bodySize,bodySize*Math.max(1,columns[i+1]-columns[i]-pad)/Math.max(1,measure(String(value??''))));
 const commands=[];
 const text=(value,x,y,size=bodySize,align='center',bold=false)=>{
  if(value!==''&&value!=null)commands.push({type:'text',text:String(value),x,y,size,align,bold});
 };
 const line=(x,y,x2,y2)=>commands.push({type:'line',x,y,x2,y2});
 const top=pageTableTop(page.index),headBottom=top+49;
 const bottom=page.index<total-1?pageTableBottom(page.index):Math.min(pageTableBottom(page.index),page.y+38);
 text('หน้าที่ '+(page.index+1)+'/'+total,720,31,15,'right');
 text(model.title,rowGeneralPageWidth/2,top-43,20,'center',true);
 text(model.subtitle,rowGeneralPageWidth/2,top-19,19,'center',true);
 text('ลำดับ',center(0),top+18,bodySize,'center',true);
 text('ที่',center(0),top+42,bodySize,'center',true);
 text('ตอน',center(1),top+30,bodySize,'center',true);
 text('ตอน',center(2),top+18,bodySize,'center',true);
 text('ควบคุม',center(2),top+42,bodySize,'center',true);
 text('ระหว่าง กม. - กม.',center(3),top+19,bodySize,'center',true);
 text('ความกว้างเขตทาง',(columns[4]+columns[7])/2,top+18,bodySize,'center',true);
 ['ซ้ายทาง','ขวาทาง','รวม'].forEach((label,i)=>text(label,center(i+4),top+42,bodySize,'center',true));
 for(const y of [top,headBottom,bottom])line(columns[0],y,columns[7],y);
 line(columns[4],top+24,columns[7],top+24);
 columns.forEach((x,i)=>line(x,top+(i===5||i===6?24:0),x,bottom));
 for(const g of page.groups){
  const baseline=g.y+18;
  text(g.ordinal,center(0),baseline);
  g.name.forEach((value,i)=>text(value,center(1),baseline+i*lineStep));
  text(g.code,center(2),baseline,fitted(g.code,2));
  g.rows.forEach((row,i)=>{
   const y=baseline+i*rowStep;
   text(row.kmRange,columns[3]+13,y,fitted(row.kmRange,3,20),'left');
   [row.left,row.right,row.total].forEach((value,j)=>text(widthText(value),center(j+4),y,fitted(widthText(value),j+4)));
  });
 }
 text('อัพเดตเมื่อ '+model.dateLabel,720,height-22,12,'right');
 return {width:rowGeneralPageWidth,height,commands};
}

/** Existing documentImageBlobs() consumes the same physical pages as iframe print. */
export function rowGeneralImageDocument(layout){return layout;}

export function rowGeneralReportHTML({pages}){
 const css='<style>@page rowGeneralPage{size:A4 portrait;margin:0}.row-general-paper{display:block;width:210mm;height:297mm;background:#fff;color:#000;flex:none}.row-general-paper svg{display:block;width:100%;height:100%}@media print{body.p301-print-body:has(.row-general-paper){page:rowGeneralPage;margin:0;padding:0}.row-general-paper{break-inside:avoid}.row-general-paper+.row-general-paper{break-before:page}}</style>';
 return css+pages.map(({width,height,commands},i)=>`<section class="row-general-paper" aria-label="หน้าที่ ${i+1}/${pages.length}"><svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" font-family="${font}" fill="currentColor">${commands.map(c=>c.type==='line'?'<line x1="'+c.x+'" y1="'+c.y+'" x2="'+c.x2+'" y2="'+c.y2+'" stroke="currentColor" stroke-width=".7"/>':`<text x="${c.x}" y="${c.y}" font-size="${c.size}" font-weight="${c.bold?700:400}" text-anchor="${c.align==='left'?'start':c.align==='right'?'end':'middle'}">${escape(c.text)}</text>`).join('')}</svg></section>`).join('');
}

/** Roadnet print and image follow the eight-column workbook layout and its exact row values. */
export function layoutRowRoadnetReport(model,measure,columnScale=[]){
 const left=19,right=765,top=145,bottom=1060,headingHeight=64;
 const widths=[12.625,12.625,12.625,10.625,10.625,13.625,7.625,11.5].map((v,i)=>v*(Number.isFinite(columnScale[i])&&columnScale[i]>=.8&&columnScale[i]<=1.5?columnScale[i]:1));
 const sum=widths.reduce((a,b)=>a+b,0),edges=[left];
 for(const w of widths)edges.push(edges.at(-1)+(right-left)*w/sum);edges[8]=right;
 const center=i=>(edges[i]+edges[i+1])/2;
 const headings=['กม.เริ่มต้น','กม.สิ้นสุด','ความกว้างเขตทางทั้งหมด','เขตทางซ้าย','เขตทางขวา','หลักฐานอ้างอิง','สถานะ','หมายเหตุ'];
 const pages=[];
 for(const group of model.groups){
  const all=group.rows.map(row=>row.map((value,i)=>splitLong(value,edges[i+1]-edges[i]-10,measure)));
  while(all.length<14)all.push(Array.from({length:8},()=>['']));
  const titles=[...splitLong(group.subtitle,right-left-20,measure),...splitLong(group.bounds,right-left-20,measure)];
  const tableTop=Math.max(top,60+titles.length*23);
  if(tableTop+headingHeight+28>bottom)throw Error('หัวรายงาน Roadnet ยาวเกินพื้นที่หน้ากระดาษ');
  let index=0;
  while(index<all.length){
   const commands=[];
   const line=(x,y,x2,y2)=>commands.push({type:'line',x,y,x2,y2});
   const txt=(value,x,y,size=bodySize,align='center',bold=false)=>{if(value!==''&&value!=null)commands.push({type:'text',text:String(value),x,y,size,align,bold});};
   txt(group.title+(index?' (ต่อ)':''),rowGeneralPageWidth/2,35,20,'center',true);
   titles.forEach((t,i)=>txt(t,rowGeneralPageWidth/2,59+i*23,18,'center',true));
   const bodyTop=tableTop+headingHeight;
   line(left,tableTop,right,tableTop);line(left,bodyTop,right,bodyTop);
   line(edges[3],tableTop+26,edges[5],tableTop+26);
   txt('ความกว้าง',(edges[3]+edges[5])/2,tableTop+20,18,'center',true);
   headings.forEach((label,i)=>{
    const lines=splitLong(label,edges[i+1]-edges[i]-8,measure);
    const y=i===3||i===4?tableTop+43:tableTop+Math.max(14,(headingHeight-(lines.length-1)*19)/2+2);
    lines.forEach((t,j)=>txt(t,center(i),y+j*19,17,'center',true));
   });
   let y=bodyTop,start=index;
   for(;index<all.length;index++){
    const cells=all[index],h=Math.max(27,Math.max(...cells.map(c=>c.length))*22+8);
    if(y+h>bottom)break;
    cells.forEach((ls,i)=>ls.forEach((t,j)=>txt(t,center(i),y+19+j*22)));
    y+=h;line(left,y,right,y);
   }
   if(index===start)throw Error('ข้อมูลในแถว Roadnet ยาวเกินพื้นที่หน้ากระดาษ');
   edges.forEach((x,i)=>line(x,tableTop+(i===4?26:0),x,y));
   pages.push({width:rowGeneralPageWidth,height,commands});
  }
 }
 if(!pages.length)throw Error('ไม่พบรายการบัญชีเขตทางตามตัวกรอง');
 pages.forEach((p,i)=>p.commands.push({type:'text',text:'หน้าที่ '+(i+1)+'/'+pages.length,x:720,y:31,size:15,align:'right',bold:false}));
 return {pages};
}
// Pavement report shared model for XLSX workbooks and A4 landscape preview/image renderers.
// Pure functions only — no DOM, no storage, no network calls.

/** Ordered 11 surface columns corresponding to Excel columns H..R (2-lane equivalent km). */
export const PAVEMENT_SURFACE_COLUMNS = [
 { key: 'conc', col: 'H', label: 'Conc.', headerTop: 'Conc.', headerBottom: '', asphaltic: false },
 { key: 'ac', col: 'I', label: 'AC.', headerTop: 'AC.', headerBottom: '', asphaltic: true },
 { key: 'mod_ac', col: 'J', label: 'Mod. AC.', headerTop: 'Mod.  AC.', headerBottom: '', asphaltic: true },
 { key: 'cold_mix', col: 'K', label: 'Cold Mix', headerTop: 'Cold  Mix', headerBottom: '', asphaltic: true },
 { key: 'micro_seal', col: 'L', label: 'Micro Seal', headerTop: 'Micro  Seal', headerBottom: '', asphaltic: true },
 { key: 'slurry_seal', col: 'M', label: 'Slurry Seal', headerTop: 'Slurry  Seal', headerBottom: '', asphaltic: true },
 { key: 'cape_seal', col: 'N', label: 'Cape Seal', headerTop: 'Cape  Seal', headerBottom: '', asphaltic: true },
 { key: 'dst', col: 'O', label: 'D.S.T.', headerTop: 'D.S.T.', headerBottom: '', asphaltic: true },
 { key: 'sst', col: 'P', label: 'S.S.T.', headerTop: 'S.S.T.', headerBottom: '', asphaltic: true },
 { key: 'pm', col: 'Q', label: 'P.M.', headerTop: 'P.M.', headerBottom: '', asphaltic: true },
 { key: 'unstd_pm', col: 'R', label: 'Un.Std. P.M.', headerTop: 'Un.Std.', headerBottom: 'P.M.', asphaltic: true }
];

/** Extra surface column T (S.A.) shown alongside H..R, excluded from asphalt total (S) and U total. */
export const PAVEMENT_SA_COLUMN = { key: 'sa', col: 'T', label: 'S.A.' };

/** Exact 18 headers for the Roadnet pavement report (columns A..R). */
export const PAVEMENT_ROADNET_HEADERS = [
 'เริ่ม',
 'สิ้นสุด',
 'ระยะทาง (กม.)',
 'ระยะทางต่อ 2 ช่องจราจร (กม.)',
 'ช่อง',
 'ช่องซ้าย',
 'ช่องขวา',
 'ประเภทฉนวนกั้นกลาง',
 'ความกว้างฉนวนกั้นกลาง',
 'Eq',
 'ภารกิจ',
 'ประเภททาง',
 'ลักษณะทาง',
 'ผิว',
 'ตำบล',
 'อำเภอ',
 'จังหวัด',
 'หมายเหตุ'
];

/** Shared editable width-group labels used by both report settings UI and renderers/workbooks. */
export const PAVEMENT_REPORT_WIDTH_LABELS = {
 general: [
  'ทางหลวง',
  'ตอนควบคุม',
  'ชื่อตอน',
  'เริ่ม–สิ้นสุด กม.',
  'ระยะทางจริง',
  'จำนวนช่อง',
  'ชนิดผิวทาง (H–T)',
  'รวมเทียบ 2 ช่อง',
  'หมายเหตุ'
 ],
 roadnet: [
  'เริ่ม–สิ้นสุด',
  'ระยะทาง/2ช่อง',
  'ช่องจราจร',
  'เกาะกลาง',
  'Eq/ภารกิจ',
  'ประเภท/ลักษณะ',
  'ผิวทาง',
  'พื้นที่ (ต./อ./จ.)',
  'หมายเหตุ'
 ]
};

export const PAVEMENT_GENERAL_WIDTH_LABELS = PAVEMENT_REPORT_WIDTH_LABELS.general;
export const PAVEMENT_ROADNET_WIDTH_LABELS = PAVEMENT_REPORT_WIDTH_LABELS.roadnet;

/** Zero-based column index mapping for each editable width group (22 general cols, 18 roadnet cols). */
export const PAVEMENT_COLUMN_WIDTH_GROUPS = {
 general: [[0], [1], [2], [3, 4], [5], [6], [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], [20], [21]],
 roadnet: [[0, 1], [2, 3], [4, 5, 6], [7, 8], [9, 10], [11, 12], [13], [14, 15, 16], [17]]
};

const pavSurfaceAliasMap = new Map([
 ['conc', 0], ['concrete', 0], ['con', 0], ['pcc', 0], ['rcp', 0], ['คอนกรีต', 0], ['ผิวคอนกรีต', 0],
 ['ac', 1], ['asphalt', 1], ['asphaltconcrete', 1], ['แอสฟัลต์', 1], ['แอสฟัลต์คอนกรีต', 1],
 ['modac', 2], ['modifiedac', 2], ['modifiedasphalt', 2], ['pma', 2], ['polymermodifiedasphalt', 2],
 ['coldmix', 3], ['cm', 3],
 ['microseal', 4], ['microsurfacing', 4], ['ms', 4],
 ['slurryseal', 5], ['ss', 5],
 ['capeseal', 6], ['cs', 6],
 ['dst', 7], ['doublesurfacetreatment', 7],
 ['sst', 8], ['singlesurfacetreatment', 8],
 ['pm', 9], ['penetrationmacadam', 9],
 ['unstdpm', 10], ['unstandardpm', 10], ['unstd', 10],
 ['sa', -1], ['surfaceapplication', -1], ['soilaggregate', -1]
]);

const pavRound3 = n => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
const pavFiniteNonNeg = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const pavStationPattern = /^\d+\+\d{3}(?:\.\d{1,2})?$/;
const pavFileUnsafePattern = /[\\/:*?"<>|\u0000-\u001f]/g;
const pavSheetUnsafePattern = /[\\/?*\[\]:\u0000-\u001f]/g;

const pavCleanText = v => {
 if (v == null) return '';
 return String(v).trim();
};
const pavDashIfEmpty = v => {
 const s = pavCleanText(v);
 return s === '' ? '-' : s;
};
const pavStripDepotPrefix = v => pavCleanText(v).replace(/^หมวดทางหลวง\s*/, '').trim();
const pavSafeFilePart = v => pavCleanText(v).replace(pavFileUnsafePattern, '_');

const pavValidScale = x => typeof x === 'number' && Number.isFinite(x) && x >= 0.8 && x <= 1.5;

/**
 * Expand grouped (9) or per-column (22/18) scale ratios into a full per-column array clamped to valid range.
 * @param {'general'|'roadnet'} kind
 * @param {number[]|undefined} columnScale
 * @returns {number[]}
 */
export function expandPavementColumnScale(kind, columnScale) {
 const groups = PAVEMENT_COLUMN_WIDTH_GROUPS[kind];
 const colCount = kind === 'general' ? 22 : 18;
 const ones = Array(colCount).fill(1);
 if (!Array.isArray(columnScale) || !groups) return ones;
 if (columnScale.length === colCount && columnScale.every(pavValidScale)) {
  return columnScale.slice();
 }
 if (columnScale.length === groups.length && columnScale.every(pavValidScale)) {
  const out = ones.slice();
  groups.forEach((indices, gi) => {
   for (const ci of indices) out[ci] = columnScale[gi];
  });
  return out;
 }
 return ones;
}

const pavOptionalNumber = v => {
 if (v == null || v === '' || v === '-') return null;
 const n = Number(v);
 return Number.isFinite(n) && n >= 0 ? n : null;
};

const pavRequiredStation = (value, formatStation) => {
 if (!pavFiniteNonNeg(value)) throw new Error('ข้อมูลหลักกิโลเมตรบัญชีผิวทางไม่สมบูรณ์');
 const label = formatStation(value);
 if (!pavStationPattern.test(label)) throw new Error('ข้อมูลหลักกิโลเมตรบัญชีผิวทางไม่ถูกต้อง');
 return label;
};

const pavNormalizeSurfaceToken = raw => pavCleanText(raw).toLowerCase().replace(/[\s._-]+/g, '');

const pavMatchSurfaceColumn = raw => {
 const token = pavNormalizeSurfaceToken(raw);
 if (!token) return { colIndex: 10, meta: PAVEMENT_SURFACE_COLUMNS[10], isSa: false, unknown: true, raw: '' };
 if (pavSurfaceAliasMap.has(token)) {
  const idx = pavSurfaceAliasMap.get(token);
  if (idx === -1) return { colIndex: -1, meta: PAVEMENT_SA_COLUMN, isSa: true, unknown: false, raw: pavCleanText(raw) };
  return { colIndex: idx, meta: PAVEMENT_SURFACE_COLUMNS[idx], isSa: false, unknown: false, raw: pavCleanText(raw) };
 }
 // Fallback to Un.Std. P.M. (R) so distance is never silently dropped.
 return { colIndex: 10, meta: PAVEMENT_SURFACE_COLUMNS[10], isSa: false, unknown: true, raw: pavCleanText(raw) };
};

/**
 * Format report date in Asia/Bangkok timezone using Buddhist Era (Gregorian + 543).
 * @param {Date|string|number} asOf
 * @returns {{ day: string, month: string, beYear: string, dmyDash: string, dmySlash: string }}
 */
export function formatPavementReportDate(asOf) {
 if (asOf == null) throw new Error('วันที่ออกรายงานไม่ถูกต้อง');
 const date = asOf instanceof Date ? asOf : new Date(asOf);
 if (!Number.isFinite(+date)) throw new Error('วันที่ออกรายงานไม่ถูกต้อง');
 const parts = Object.fromEntries(
  new Intl.DateTimeFormat('en-GB', {
   timeZone: 'Asia/Bangkok',
   calendar: 'gregory',
   day: '2-digit',
   month: '2-digit',
   year: 'numeric'
  }).formatToParts(date).map(p => [p.type, p.value])
 );
 const beYear = String(+parts.year + 543);
 return {
  day: parts.day,
  month: parts.month,
  beYear,
  dmyDash: `${parts.day}-${parts.month}-${beYear}`,
  dmySlash: `${parts.day}/${parts.month}/${beYear}`
 };
}

/**
 * Sanitize an Excel worksheet name: strip forbidden chars, cap at 31 chars, deduplicate via usedSet.
 * @param {string} name
 * @param {Set<string>} [usedSet]
 * @returns {string}
 */
export function sanitizeExcelSheetName(name, usedSet) {
 let base = pavCleanText(name).replace(pavSheetUnsafePattern, ' ').replace(/\s+/g, ' ').replace(/^'+|'+$/g, '').trim();
 if (!base) base = 'Sheet';
 let candidate = base.slice(0, 31).trim() || 'Sheet';
 if (usedSet) {
  let suffix = 2;
  while (usedSet.has(candidate)) {
   const tail = ` (${suffix++})`;
   candidate = base.slice(0, Math.max(1, 31 - tail.length)).trim() + tail;
  }
  usedSet.add(candidate);
 }
 return candidate;
}

const pavResolveDepotLabel = (section, depots = []) => {
 const direct = pavStripDepotPrefix(section?.depotName ?? section?.depot_name);
 if (direct) return 'หมวดทางหลวง' + direct;
 const depotId = pavCleanText(section?.depotId ?? section?.depot_id);
 if (depotId && Array.isArray(depots)) {
  const found = depots.find(d => pavCleanText(d?.id ?? d?.depotId ?? d?.depot_id) === depotId);
  const name = pavStripDepotPrefix(found?.name ?? found?.depotName ?? found?.depot_name ?? found?.label);
  if (name) return 'หมวดทางหลวง' + name;
 }
 return '';
};

const pavResolveRowLanes = row => {
 const left = pavOptionalNumber(row?.lanesLeft ?? row?.lanes_left);
 const right = pavOptionalNumber(row?.lanesRight ?? row?.lanes_right);
 const explicitTotal = pavOptionalNumber(row?.lanesTotal ?? row?.lanes_total);
 let total = explicitTotal;
 if (total == null && (left != null || right != null)) {
  total = (left ?? 0) + (right ?? 0);
 }
 return { left, right, total };
};

/**
 * Allocate equivalent 2-lane distances per surface column (H..R plus T=S.A.) for a pavement segment.
 * Prefers `laneDetails`/`lane_details` (each lane = distanceKm * 1/2), falling back to `surfaceType` * totalLanes/2.
 * Never silently drops distance: unknown surfaces map to Un.Std. P.M. (R) with a warning.
 * @param {object} row
 * @returns {{
 *   mode: 'lane_details'|'single',
 *   distanceKm: number,
 *   lanesTotal: number,
 *   allocations: Array<{ colIndex: number, key: string, col: string, label: string, isSa: boolean, laneCount: number, distanceKm: number }>,
 *   byCol: number[],
 *   byKey: Record<string, number>,
 *   saKm: number,
 *   asphaltTotalKm: number,
 *   total2LaneKm: number,
 *   warnings: string[]
 * }}
 */
export function allocateSurfaceLanes(row) {
 const kmStartM = row?.kmStartM ?? row?.km_start_m;
 const kmEndM = row?.kmEndM ?? row?.km_end_m;
 let distanceKm = 0;
 if (pavFiniteNonNeg(kmStartM) && pavFiniteNonNeg(kmEndM) && kmEndM > kmStartM) {
  distanceKm = pavRound3((kmEndM - kmStartM) / 1000);
 } else {
  const rawKm = pavOptionalNumber(row?.distanceKm ?? row?.distance_km);
  distanceKm = rawKm != null ? pavRound3(rawKm) : 0;
 }
 const { total: parsedTotal } = pavResolveRowLanes(row);
 const laneDetailsRaw = row?.laneDetails ?? row?.lane_details;
 const activeLanes = Array.isArray(laneDetailsRaw)
  ? laneDetailsRaw.filter(l => pavCleanText(l?.surface_type ?? l?.surfaceType) !== '')
  : [];
 const warnings = [];
 const laneCounts = Array(11).fill(0);
 let saLaneCount = 0;
 let mode = 'single';
 let lanesTotal = parsedTotal ?? 0;

 const addLaneCount = (rawSurface, count) => {
  if (!(count > 0)) return;
  const match = pavMatchSurfaceColumn(rawSurface);
  if (match.unknown) {
   warnings.push(`ไม่พบชนิดผิวทาง "${match.raw || '(ว่าง)'}" — จัดเข้า Un.Std. P.M. (R)`);
  }
  if (match.isSa) saLaneCount += count;
  else laneCounts[match.colIndex] += count;
 };

 if (activeLanes.length > 0) {
  mode = 'lane_details';
  for (const lane of activeLanes) {
   addLaneCount(lane?.surface_type ?? lane?.surfaceType, 1);
  }
  if (parsedTotal != null && parsedTotal > activeLanes.length) {
   const remainder = parsedTotal - activeLanes.length;
   addLaneCount(row?.surfaceType ?? row?.surface_type, remainder);
   warnings.push(`ข้อมูลรายช่องมี ${activeLanes.length}/${parsedTotal} ช่อง — เติมส่วนที่เหลือด้วยชนิดผิวทางรวม`);
   lanesTotal = parsedTotal;
  } else {
   lanesTotal = Math.max(parsedTotal ?? 0, activeLanes.length);
  }
 } else {
  const effectiveLanes = parsedTotal ?? 0;
  lanesTotal = effectiveLanes;
  if (effectiveLanes > 0) {
   addLaneCount(row?.surfaceType ?? row?.surface_type, effectiveLanes);
  }
 }

 const byCol = laneCounts.map(count => (count > 0 ? pavRound3((distanceKm * count) / 2) : 0));
 const saKm = saLaneCount > 0 ? pavRound3((distanceKm * saLaneCount) / 2) : 0;
 const byKey = {};
 const allocations = [];

 PAVEMENT_SURFACE_COLUMNS.forEach((meta, colIndex) => {
  byKey[meta.key] = byCol[colIndex];
  if (laneCounts[colIndex] > 0) {
   allocations.push({
    colIndex,
    key: meta.key,
    col: meta.col,
    label: meta.label,
    isSa: false,
    laneCount: laneCounts[colIndex],
    distanceKm: byCol[colIndex]
   });
  }
 });
 byKey.sa = saKm;
 if (saLaneCount > 0) {
  allocations.push({
   colIndex: -1,
   key: PAVEMENT_SA_COLUMN.key,
   col: PAVEMENT_SA_COLUMN.col,
   label: PAVEMENT_SA_COLUMN.label,
   isSa: true,
   laneCount: saLaneCount,
   distanceKm: saKm
  });
 }

 const asphaltTotalKm = pavRound3(byCol.slice(1).reduce((sum, v) => sum + v, 0));
 const total2LaneKm = pavRound3(byCol.reduce((sum, v) => sum + v, 0));

 return {
  mode,
  distanceKm,
  lanesTotal,
  allocations,
  byCol,
  byKey,
  saKm,
  asphaltTotalKm,
  total2LaneKm,
  warnings
 };
}

const pavSumTotals = rows => {
 const surfaceByCol = Array(11).fill(0);
 let distanceKm = 0;
 let asphaltTotalKm = 0;
 let saKm = 0;
 let total2LaneKm = 0;
 for (const r of rows) {
  distanceKm += r.distanceKm;
  asphaltTotalKm += r.asphaltTotalKm;
  saKm += r.saKm;
  total2LaneKm += r.total2LaneKm;
  for (let i = 0; i < 11; i++) surfaceByCol[i] += r.surfaceByCol[i];
 }
 return {
  distanceKm: pavRound3(distanceKm),
  surfaceByCol: surfaceByCol.map(pavRound3),
  asphaltTotalKm: pavRound3(asphaltTotalKm),
  saKm: pavRound3(saKm),
  total2LaneKm: pavRound3(total2LaneKm)
 };
};

const pavIsMaintenanceRow = row => !row.mission || row.mission === 'ทางบำรุง';

/**
 * Build the Roadnet-format pavement report model (18 columns A..R, 1 sheet per logical control section).
 * @param {{ rows: object[], sections: object[], depots?: object[], depotName?: string, asOf: Date|string|number, sectionId?: string, sectionIds?: string[]|null }} input
 * @param {{ formatStation: (m: number) => string, resolveSections: Function }} deps
 */
export function buildPavementRoadnetReportModel(
 { rows, sections, depots = [], depotName = '', asOf, sectionId = '', sectionIds = null },
 { formatStation, resolveSections }
) {
 const ordered = resolveSections({ rows, sections, sectionId, sectionIds });
 const dateInfo = formatPavementReportDate(asOf);
 const rawDepot = pavStripDepotPrefix(depotName);
 const scope = rawDepot ? 'depot' : ordered.length === 1 ? 'section' : 'all';
 const filenameStem = rawDepot
  ? `บัญชีลักษณะผิวทาง__หมวดทางหลวง${pavSafeFilePart(rawDepot)}_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`
  : ordered.length === 1
   ? `บัญชีลักษณะผิวทาง_ทล.${ordered[0].section.routeCode}_${ordered[0].section.sectionCode}_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`
   : `บัญชีลักษณะผิวทาง_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`;

 const usedSheets = new Set();
 const sheets = ordered.map(({ section: s, ranges, items }) => {
  const sheetName = sanitizeExcelSheetName(`${s.routeCode} ${s.sectionCode}`, usedSheets);
  const bounds = ranges
   .map(r => `กม.${pavRequiredStation(r.start, formatStation)} - กม.${pavRequiredStation(r.end, formatStation)}`)
   .join(' และ ');
  const mappedRows = items.map(item => {
   const kmStartLabel = pavRequiredStation(item.kmStartM, formatStation);
   const kmEndLabel = pavRequiredStation(item.kmEndM, formatStation);
   if (item.kmStartM >= item.kmEndM) throw new Error('ข้อมูลช่วงหลักกิโลเมตรบัญชีผิวทางไม่ถูกต้อง');
   const distanceKm = pavRound3((item.kmEndM - item.kmStartM) / 1000);
   const { left, right, total } = pavResolveRowLanes(item);
   const twoLaneKm = total != null ? pavRound3((distanceKm * total) / 2) : 0;
   const medianWidthNum = pavOptionalNumber(item.medianWidthM ?? item.median_width_m);
   const noteText = pavCleanText(item.note);
   return {
    kmStartM: item.kmStartM,
    kmEndM: item.kmEndM,
    kmStartLabel,
    kmEndLabel,
    distanceKm,
    twoLaneKm,
    lanesTotal: total,
    lanesLeft: left,
    lanesRight: right,
    medianType: pavDashIfEmpty(item.medianType ?? item.median_type),
    medianWidth: medianWidthNum != null ? medianWidthNum : '-',
    eq: pavDashIfEmpty(item.eq),
    mission: pavDashIfEmpty(item.mission),
    roadType: pavDashIfEmpty(item.roadType ?? item.road_type),
    roadForm: pavDashIfEmpty(item.roadForm ?? item.road_form),
    surfaceType: pavDashIfEmpty(item.surfaceType ?? item.surface_type),
    tambon: pavDashIfEmpty(item.tambon ?? item.tambonName ?? item.tambon_name ?? item.subdistrictName ?? item.subdistrict_name),
    amphoe: pavDashIfEmpty(item.amphoe ?? item.amphoeName ?? item.amphoe_name ?? item.districtName ?? item.district_name),
    province: pavDashIfEmpty(item.province ?? item.provinceName ?? item.province_name),
    note: noteText === '' ? '-' : noteText
   };
  });
  const totalDistanceKm = pavRound3(mappedRows.reduce((acc, r) => acc + r.distanceKm, 0));
  const totalTwoLaneKm = pavRound3(mappedRows.reduce((acc, r) => acc + r.twoLaneKm, 0));
  return {
   sheetName,
   routeCode: String(s.routeCode),
   sectionCode: String(s.sectionCode),
   sectionName: String(s.sectionName),
   depotLabel: pavResolveDepotLabel(s, depots),
   title: 'ข้อมูลบัญชีลักษณะผิวทาง  ตามบัญชี Roadnet',
   subtitle: `ทางหลวงหมายเลข ${s.routeCode} ${s.sectionCode}  ตอน ${s.sectionName} ระหว่าง ${bounds}`,
   bounds,
   headers: PAVEMENT_ROADNET_HEADERS,
   rows: mappedRows,
   totalDistanceKm,
   totalTwoLaneKm
  };
 });

 return {
  kind: 'roadnet',
  filenameStem,
  dateLabel: dateInfo.dmySlash,
  dateDash: dateInfo.dmyDash,
  scope,
  depotName: rawDepot ? 'หมวดทางหลวง' + rawDepot : '',
  sheets
 };
}

/**
 * Build the General (มาตรฐาน) pavement report model (22 columns A..V, grouped by depot or single section).
 * @param {{ rows: object[], sections: object[], depots?: object[], depotName?: string, asOf: Date|string|number, sectionId?: string, sectionIds?: string[]|null }} input
 * @param {{ formatStation: (m: number) => string, resolveSections: Function }} deps
 */
export function buildPavementGeneralReportModel(
 { rows, sections, depots = [], depotName = '', asOf, sectionId = '', sectionIds = null },
 { formatStation, resolveSections }
) {
 const ordered = resolveSections({ rows, sections, sectionId, sectionIds });
 const dateInfo = formatPavementReportDate(asOf);
 const rawDepot = pavStripDepotPrefix(depotName);
 const depotFull = rawDepot ? 'หมวดทางหลวง' + rawDepot : '';
 const scope = rawDepot ? 'depot' : ordered.length === 1 ? 'section' : 'all';
 const filenameStem = rawDepot
  ? `บัญชีรายละเอียดลักษณะผิวทาง_หมวดทางหลวง${pavSafeFilePart(rawDepot)}_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`
  : ordered.length === 1
   ? `บัญชีรายละเอียดลักษณะผิวทาง_ทล.${ordered[0].section.routeCode}_${ordered[0].section.sectionCode}_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`
   : `บัญชีรายละเอียดลักษณะผิวทาง_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`;

 const sheetBuckets = [];
 if (depotFull) {
  sheetBuckets.push({ label: depotFull, subtitleOwner: depotFull, groups: ordered });
 } else if (ordered.length === 1) {
  const s = ordered[0].section;
  const owner = pavResolveDepotLabel(s, depots) || 'แขวงทางหลวงปัตตานี';
  sheetBuckets.push({ label: `${s.routeCode} ${s.sectionCode}`, subtitleOwner: owner, groups: ordered });
 } else {
  const byDepot = new Map();
  for (const g of ordered) {
   const label = pavResolveDepotLabel(g.section, depots) || 'ไม่ระบุหมวดทางหลวง';
   if (!byDepot.has(label)) byDepot.set(label, []);
   byDepot.get(label).push(g);
  }
  for (const [label, groups] of byDepot.entries()) {
   const subtitleOwner = label === 'ไม่ระบุหมวดทางหลวง' ? 'แขวงทางหลวงปัตตานี' : label;
   sheetBuckets.push({ label, subtitleOwner, groups });
  }
 }

 const usedSheets = new Set();
 const allWarnings = [];
 const sheets = sheetBuckets.map(bucket => {
  const sheetName = sanitizeExcelSheetName(bucket.label, usedSheets);
  const sectionBlocks = bucket.groups.map(({ section: s, items }) => {
   const blockRows = items.map(item => {
    const kmStartLabel = pavRequiredStation(item.kmStartM, formatStation);
    const kmEndLabel = pavRequiredStation(item.kmEndM, formatStation);
    if (item.kmStartM >= item.kmEndM) throw new Error('ข้อมูลช่วงหลักกิโลเมตรบัญชีผิวทางไม่ถูกต้อง');
    const alloc = allocateSurfaceLanes(item);
    for (const w of alloc.warnings) allWarnings.push(`${s.routeCode} ${s.sectionCode} (${kmStartLabel}-${kmEndLabel}): ${w}`);
    return {
     kmStartM: item.kmStartM,
     kmEndM: item.kmEndM,
     kmStartLabel,
     kmEndLabel,
     distanceKm: alloc.distanceKm,
     lanesTotal: alloc.lanesTotal,
     surfaceByCol: alloc.byCol,
     surfaceByKey: alloc.byKey,
     surfaceAllocations: alloc.allocations,
     asphaltTotalKm: alloc.asphaltTotalKm,
     saKm: alloc.saKm,
     total2LaneKm: alloc.total2LaneKm,
     note: pavCleanText(item.note),
     mission: pavCleanText(item.mission),
     laneMode: alloc.mode,
     warnings: alloc.warnings
    };
   });
   return {
    routeCode: String(s.routeCode),
    sectionCode: String(s.sectionCode),
    sectionName: String(s.sectionName),
    rows: blockRows,
    subtotal: pavSumTotals(blockRows)
   };
  });

  const allSheetRows = sectionBlocks.flatMap(b => b.rows);
  const maintenanceRows = allSheetRows.filter(pavIsMaintenanceRow);
  const maintenanceTotal = pavSumTotals(maintenanceRows);
  const grandTotal = pavSumTotals(allSheetRows);
  const allMaintenance = maintenanceRows.length === allSheetRows.length;

  return {
   sheetName,
   depotLabel: bucket.label,
   title: 'บัญชีรายละเอียดลักษณะผิวทาง',
   subtitle: `ทางหลวงอยู่ในความรับผิดชอบ${bucket.subtitleOwner}`,
   sectionBlocks,
   maintenanceTotal,
   grandTotal,
   allMaintenance
  };
 });

 return {
  kind: 'general',
  filenameStem,
  dateLabel: dateInfo.dmySlash,
  dateDash: dateInfo.dmyDash,
  scope,
  depotName: depotFull,
  surfaceColumns: PAVEMENT_SURFACE_COLUMNS,
  sheets,
  warnings: allWarnings
 };
}
// Roadnet pavement XLSX workbook builder (18 columns A..R, A4 landscape).
// Prefix all private symbols with pavRn* to avoid collisions in concatenated highway-controller.js bundle.

const pavRnNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const pavRnRel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pavRnPkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const pavRnTypes = 'http://schemas.openxmlformats.org/package/2006/content-types';
const pavRnPart = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
const pavRnBaseWidths = [9.5, 9.5, 10.5, 11.5, 6.5, 7.5, 7.5, 24.125, 11.5, 6.5, 9.5, 9.5, 14.375, 6.5, 10, 10, 10, 21];
const pavRnWidthGroups = [[0, 1], [2, 3], [4, 5, 6], [7, 8], [9, 10], [11, 12], [13], [14, 15, 16], [17]];
const pavRnExpandScale = columnScale => {
 const ones = Array(18).fill(1);
 const ok = x => typeof x === 'number' && Number.isFinite(x) && x >= 0.8 && x <= 1.5;
 if (!Array.isArray(columnScale)) return ones;
 if (columnScale.length === 18 && columnScale.every(ok)) return columnScale.slice();
 if (columnScale.length === pavRnWidthGroups.length && columnScale.every(ok)) {
  const out = ones.slice();
  pavRnWidthGroups.forEach((idxs, gi) => idxs.forEach(ci => { out[ci] = columnScale[gi]; }));
  return out;
 }
 return ones;
};

const pavRnXml = value => String(value ?? '')
 .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
 .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);
const pavRnDoc = text => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text;
const pavRnColLetter = index => String.fromCharCode(65 + index);
const pavRnFmtNum = n => (Number.isFinite(n) ? String(n) : '0');

function pavRnStyles() {
 const font = (name, size, bold = false) =>
  `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF000000"/><name val="${name}"/><family val="2"/></font>`;
 const fonts = [
  font('Tahoma', 11, false),       // 0
  font('TH SarabunPSK', 14, false), // 1
  font('TH SarabunPSK', 14, true),  // 2
  font('TH SarabunPSK', 16, true)   // 3
 ];
 const borderDef = edges =>
  '<border>' + ['left', 'right', 'top', 'bottom', 'diagonal']
   .map(edge => (edges.includes(edge[0]) ? `<${edge} style="thin"><color auto="1"/></${edge}>` : `<${edge}/>`))
   .join('') + '</border>';
 const borders = [borderDef(''), borderDef('lrtb')];
 const numFmts = '<numFmts count="2"><numFmt numFmtId="164" formatCode="0.000"/><numFmt numFmtId="165" formatCode="0.00"/></numFmts>';
 // [fontId, borderId, horizontal, vertical, wrapText, numFmtId]
 const xfDefs = [
  [0, 0, '', '', false, 0],            // 0 default
  [3, 0, 'center', 'center', false, 0], // 1 title
  [2, 0, 'center', 'center', false, 0], // 2 subtitle
  [2, 1, 'center', 'center', true, 0],  // 3 header
  [1, 1, 'center', 'center', true, 0],  // 4 body center text
  [1, 1, 'left', 'center', true, 0],    // 5 body left text
  [1, 1, 'right', 'center', false, 164],// 6 body km 0.000
  [1, 1, 'center', 'center', false, 165],// 7 body median width 0.00
  [1, 1, 'center', 'center', false, 0], // 8 body integer/dash
  [2, 1, 'center', 'center', false, 0], // 9 total label
  [2, 1, 'right', 'center', false, 164] // 10 total km 0.000
 ];
 const xfs = xfDefs.map(([f, b, h, v, w, fmt]) =>
  `<xf numFmtId="${fmt}" fontId="${f}" fillId="0" borderId="${b}" xfId="0"${f ? ' applyFont="1"' : ''}${b ? ' applyBorder="1"' : ''}${fmt ? ' applyNumberFormat="1"' : ''}${h ? ` applyAlignment="1"><alignment horizontal="${h}"${v ? ` vertical="${v}"` : ''}${w ? ' wrapText="1"' : ''}/></xf>` : '/>'}`
 );
 return pavRnDoc(
  `<styleSheet xmlns="${pavRnNs}">${numFmts}<fonts count="${fonts.length}">${fonts.join('')}</fonts>` +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  `<borders count="${borders.length}">${borders.join('')}</borders>` +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
 );
}

const pavRnTextCell = (r, c, value, style) => {
 const ref = `${pavRnColLetter(c)}${r}`;
 if (value === '' || value == null) return `<c r="${ref}" s="${style}"/>`;
 return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${pavRnXml(value)}</t></is></c>`;
};

const pavRnNumCell = (r, c, value, style) => {
 const ref = `${pavRnColLetter(c)}${r}`;
 if (value === '' || value == null || typeof value !== 'number' || !Number.isFinite(value)) {
  return pavRnTextCell(r, c, value ?? '-', style);
 }
 return `<c r="${ref}" s="${style}"><v>${pavRnFmtNum(value)}</v></c>`;
};

const pavRnFormulaCell = (r, c, formula, cachedValue, style) =>
 `<c r="${pavRnColLetter(c)}${r}" s="${style}"><f>${pavRnXml(formula)}</f><v>${pavRnFmtNum(cachedValue)}</v></c>`;

function pavRnBuildSheetXml(sheetData, isFirst, colScales) {
 const colsXml = pavRnBaseWidths
  .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${(w * (colScales[i] ?? 1)).toFixed(3)}" customWidth="1"/>`)
  .join('');

 const rowsXml = [];
 const blankStyledRow = (r, style = 0, ht = null) =>
  `<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${Array.from({ length: 18 }, (_, c) => pavRnTextCell(r, c, '', style)).join('')}</row>`;

 rowsXml.push(blankStyledRow(1, 0, 12));
 rowsXml.push(`<row r="2" ht="24" customHeight="1">${pavRnTextCell(2, 0, sheetData.title, 1)}</row>`);
 rowsXml.push(`<row r="3" ht="22" customHeight="1">${pavRnTextCell(3, 0, sheetData.subtitle, 2)}</row>`);
 rowsXml.push(blankStyledRow(4, 0, 10));

 const headerCells = sheetData.headers.map((h, c) => pavRnTextCell(5, c, h, 3)).join('');
 rowsXml.push(`<row r="5" ht="57.75" customHeight="1">${headerCells}</row>`);

 const dataStart = 6;
 sheetData.rows.forEach((row, idx) => {
  const r = dataStart + idx;
  const distFormula = `ROUND(SUBSTITUTE(B${r},"+",".")-SUBSTITUTE(A${r},"+","."),3)`;
  const twoLaneFormula = `ROUND(C${r}*E${r}/2,3)`;
  const cells = [
   pavRnTextCell(r, 0, row.kmStartLabel, 4),
   pavRnTextCell(r, 1, row.kmEndLabel, 4),
   pavRnFormulaCell(r, 2, distFormula, row.distanceKm, 6),
   pavRnFormulaCell(r, 3, twoLaneFormula, row.twoLaneKm, 6),
   row.lanesTotal == null ? pavRnTextCell(r, 4, '-', 8) : pavRnNumCell(r, 4, row.lanesTotal, 8),
   row.lanesLeft == null ? pavRnTextCell(r, 5, '-', 8) : pavRnNumCell(r, 5, row.lanesLeft, 8),
   row.lanesRight == null ? pavRnTextCell(r, 6, '-', 8) : pavRnNumCell(r, 6, row.lanesRight, 8),
   pavRnTextCell(r, 7, row.medianType, 5),
   typeof row.medianWidth === 'number' ? pavRnNumCell(r, 8, row.medianWidth, 7) : pavRnTextCell(r, 8, row.medianWidth, 4),
   pavRnTextCell(r, 9, row.eq, 4),
   pavRnTextCell(r, 10, row.mission, 4),
   pavRnTextCell(r, 11, row.roadType, 4),
   pavRnTextCell(r, 12, row.roadForm, 4),
   pavRnTextCell(r, 13, row.surfaceType, 4),
   pavRnTextCell(r, 14, row.tambon, 4),
   pavRnTextCell(r, 15, row.amphoe, 4),
   pavRnTextCell(r, 16, row.province, 4),
   pavRnTextCell(r, 17, row.note, 5)
  ];
  rowsXml.push(`<row r="${r}" ht="21.75" customHeight="1">${cells.join('')}</row>`);
 });

 const dataEnd = dataStart + sheetData.rows.length - 1;
 const totalRow = Math.max(dataStart, dataEnd + 1);
 const totalDistFormula = sheetData.rows.length ? `SUM(C${dataStart}:C${dataEnd})` : '0';
 const totalTwoLaneFormula = sheetData.rows.length ? `SUM(D${dataStart}:D${dataEnd})` : '0';
 const totalCells = [
  pavRnTextCell(totalRow, 0, 'รวม', 9),
  pavRnTextCell(totalRow, 1, '', 9),
  pavRnFormulaCell(totalRow, 2, totalDistFormula, sheetData.totalDistanceKm, 10),
  pavRnFormulaCell(totalRow, 3, totalTwoLaneFormula, sheetData.totalTwoLaneKm, 10),
  ...Array.from({ length: 14 }, (_, i) => pavRnTextCell(totalRow, 4 + i, '', 9))
 ];
 rowsXml.push(`<row r="${totalRow}" ht="22" customHeight="1">${totalCells.join('')}</row>`);

 const merges = ['A1:R1', 'A2:R2', 'A3:R3', 'A4:R4', `A${totalRow}:B${totalRow}`];
 return pavRnDoc(
  `<worksheet xmlns="${pavRnNs}">` +
  `<dimension ref="A1:R${totalRow}"/>` +
  `<sheetViews><sheetView workbookViewId="0"${isFirst ? ' tabSelected="1"' : ''}/></sheetViews>` +
  '<sheetFormatPr defaultRowHeight="21"/>' +
  `<cols>${colsXml}</cols>` +
  `<sheetData>${rowsXml.join('')}</sheetData>` +
  `<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` +
  '<printOptions horizontalCentered="1"/>' +
  '<pageMargins left="0.2" right="0.2" top="0.25" bottom="0.25" header="0.15" footer="0.15"/>' +
  '<pageSetup paperSize="9" scale="72" orientation="landscape"/>' +
  '</worksheet>'
 );
}

/**
 * Build the Roadnet pavement XLSX workbook from a model returned by `buildPavementRoadnetReportModel`.
 * @param {object} model
 * @param {{ zip: (files: Record<string, string>) => any, columnScale?: number[] }} options
 * @returns {{ blob: any, filename: string, sheetNames: string[] }}
 */
export function buildPavementRoadnetWorkbook(model, { zip, columnScale } = {}) {
 if (!model || !Array.isArray(model.sheets) || !model.sheets.length) {
  throw new Error('ไม่มีข้อมูลรายงานบัญชีลักษณะผิวทาง (Roadnet) สำหรับส่งออก');
 }
 const colScales = pavRnExpandScale(columnScale);
 const sheetNames = model.sheets.map(s => s.sheetName);
 const rel = (id, kind, target) => `<Relationship Id="rId${id}" Type="${pavRnRel}/${kind}" Target="${target}"/>`;
 const override = (path, type) => `<Override PartName="/${path}" ContentType="${pavRnPart}${type}+xml"/>`;

 const files = {
  '[Content_Types].xml': pavRnDoc(
   `<Types xmlns="${pavRnTypes}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
   '<Default Extension="xml" ContentType="application/xml"/>' +
   override('xl/workbook.xml', 'sheet.main') +
   override('xl/styles.xml', 'styles') +
   model.sheets.map((_, i) => override(`xl/worksheets/sheet${i + 1}.xml`, 'worksheet')).join('') +
   '</Types>'
  ),
  '_rels/.rels': pavRnDoc(`<Relationships xmlns="${pavRnPkg}">${rel(1, 'officeDocument', 'xl/workbook.xml')}</Relationships>`),
  'xl/workbook.xml': pavRnDoc(
   `<workbook xmlns="${pavRnNs}" xmlns:r="${pavRnRel}"><bookViews><workbookView activeTab="0"/></bookViews>` +
   `<sheets>${model.sheets.map((s, i) => `<sheet name="${pavRnXml(s.sheetName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>` +
   '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'
  ),
  'xl/_rels/workbook.xml.rels': pavRnDoc(
   `<Relationships xmlns="${pavRnPkg}">` +
   model.sheets.map((_, i) => rel(i + 1, 'worksheet', `worksheets/sheet${i + 1}.xml`)).join('') +
   rel(model.sheets.length + 1, 'styles', 'styles.xml') +
   '</Relationships>'
  ),
  'xl/styles.xml': pavRnStyles()
 };

 model.sheets.forEach((s, i) => {
  files[`xl/worksheets/sheet${i + 1}.xml`] = pavRnBuildSheetXml(s, i === 0, colScales);
 });

 return { blob: zip(files), filename: `${model.filenameStem}.xlsx`, sheetNames };
}
// General (มาตรฐาน) pavement XLSX workbook builder (22 columns A..V, 3-row merged header, A4 landscape).
// Prefix all private symbols with pavGn* to avoid collisions in concatenated highway-controller.js bundle.

const pavGnNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const pavGnRel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pavGnPkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const pavGnTypes = 'http://schemas.openxmlformats.org/package/2006/content-types';
const pavGnPart = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';

// Template-matched column widths for A..V (22 columns).
const pavGnBaseWidths = [
 11.14, 9.71, 28.43, 11.29, 10.43, 10.14, 10.71,
 9.0, 10.0, 8.43, 10.43, 9.43, 8.57, 7.71, 7.14, 7.0, 8.29, 9.14,
 10.14, 7.86, 18.0, 32.29
];

const pavGnHeaderMerges = [
 'A2:V2', 'A3:V3',
 'A5:A7', 'B5:B7', 'C5:C7',
 'D5:E5', 'D6:D7', 'E6:E7',
 'F5:F7', 'G5:G7',
 'H5:T5',
 'H6:H7', 'I6:I7', 'J6:J7', 'K6:K7', 'L6:L7', 'M6:M7', 'N6:N7', 'O6:O7', 'P6:P7', 'Q6:Q7',
 'S6:S7', 'T6:T7',
 'U5:U7', 'V5:V7'
];
const pavGnSurfaceTopHeaders = [
 'Conc.', 'AC.', 'Mod.  AC.', 'Cold  Mix', 'Micro  Seal', 'Slurry  Seal',
 'Cape  Seal', 'D.S.T.', 'S.S.T.', 'P.M.', 'Un.Std.'
];
const pavGnWidthGroups = [[0], [1], [2], [3, 4], [5], [6], [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], [20], [21]];
const pavGnExpandScale = columnScale => {
 const ones = Array(22).fill(1);
 const ok = x => typeof x === 'number' && Number.isFinite(x) && x >= 0.8 && x <= 1.5;
 if (!Array.isArray(columnScale)) return ones;
 if (columnScale.length === 22 && columnScale.every(ok)) return columnScale.slice();
 if (columnScale.length === pavGnWidthGroups.length && columnScale.every(ok)) {
  const out = ones.slice();
  pavGnWidthGroups.forEach((idxs, gi) => idxs.forEach(ci => { out[ci] = columnScale[gi]; }));
  return out;
 }
 return ones;
};

const pavGnXml = value => String(value ?? '')
 .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
 .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);
const pavGnDoc = text => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text;
const pavGnColLetter = index => String.fromCharCode(65 + index);
const pavGnFmtNum = n => (Number.isFinite(n) ? String(n) : '0');

function pavGnStyles() {
 const font = (name, size, bold = false) =>
  `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF000000"/><name val="${name}"/><family val="2"/></font>`;
 const fonts = [
  font('Arial', 10, false),         // 0
  font('TH SarabunPSK', 16, false), // 1
  font('TH SarabunPSK', 16, true),  // 2
  font('TH SarabunPSK', 18, true)   // 3
 ];
 const borderDef = edges =>
  '<border>' + ['left', 'right', 'top', 'bottom', 'diagonal']
   .map(edge => (edges.includes(edge[0]) ? `<${edge} style="thin"><color auto="1"/></${edge}>` : `<${edge}/>`))
   .join('') + '</border>';
 const borders = [borderDef(''), borderDef('lrtb'), borderDef('lrt'), borderDef('lrb'), borderDef('tb')];
 const numFmts = '<numFmts count="1"><numFmt numFmtId="164" formatCode="0.000"/></numFmts>';
 // [fontId, borderId, horizontal, vertical, wrapText, numFmtId]
 const xfDefs = [
  [0, 0, '', '', false, 0],             // 0 default
  [3, 0, 'center', 'center', false, 0], // 1 title
  [2, 0, 'center', 'center', false, 0], // 2 subtitle
  [2, 1, 'center', 'center', true, 0],  // 3 header boxed
  [2, 2, 'center', 'center', true, 0],  // 4 header R6 (Un.Std.)
  [2, 3, 'center', 'center', true, 0],  // 5 header R7 (P.M.)
  [1, 1, 'center', 'center', false, 0], // 6 body center text
  [1, 1, 'left', 'center', true, 0],    // 7 body left text (section name / note)
  [1, 1, 'right', 'center', false, 164],// 8 body km 0.000
  [1, 1, 'center', 'center', false, 0], // 9 body integer (lanes)
  [2, 1, 'right', 'center', false, 164],// 10 subtotal / grand km 0.000
  [2, 1, 'center', 'center', true, 0],  // 11 subtotal / grand label
  [2, 1, 'left', 'center', true, 0]     // 12 total label left
 ];
 const xfs = xfDefs.map(([f, b, h, v, w, fmt]) =>
  `<xf numFmtId="${fmt}" fontId="${f}" fillId="0" borderId="${b}" xfId="0"${f ? ' applyFont="1"' : ''}${b ? ' applyBorder="1"' : ''}${fmt ? ' applyNumberFormat="1"' : ''}${h ? ` applyAlignment="1"><alignment horizontal="${h}"${v ? ` vertical="${v}"` : ''}${w ? ' wrapText="1"' : ''}/></xf>` : '/>'}`
 );
 return pavGnDoc(
  `<styleSheet xmlns="${pavGnNs}">${numFmts}<fonts count="${fonts.length}">${fonts.join('')}</fonts>` +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  `<borders count="${borders.length}">${borders.join('')}</borders>` +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
 );
}

const pavGnTextCell = (r, c, value, style) => {
 const ref = `${pavGnColLetter(c)}${r}`;
 if (value === '' || value == null) return `<c r="${ref}" s="${style}"/>`;
 return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${pavGnXml(value)}</t></is></c>`;
};

const pavGnNumCell = (r, c, value, style) => {
 const ref = `${pavGnColLetter(c)}${r}`;
 if (value == null || value === '' || typeof value !== 'number' || !Number.isFinite(value)) return `<c r="${ref}" s="${style}"/>`;
 return `<c r="${ref}" s="${style}"><v>${pavGnFmtNum(value)}</v></c>`;
};

const pavGnFormulaCell = (r, c, formula, cachedValue, style) =>
 `<c r="${pavGnColLetter(c)}${r}" s="${style}"><f>${pavGnXml(formula)}</f><v>${pavGnFmtNum(cachedValue)}</v></c>`;

const pavGnEmptyRowCells = (r, style) => Array.from({ length: 22 }, (_, c) => pavGnTextCell(r, c, '', style)).join('');

const pavGnSumRefsFormula = (colLetter, rowNums) =>
 rowNums.length ? rowNums.map(rn => `${colLetter}${rn}`).join('+') : '0';

function pavGnBuildSheetXml(sheetData, isFirst, colScales) {
 const colsXml = pavGnBaseWidths
  .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${(w * (colScales[i] ?? 1)).toFixed(3)}" customWidth="1"/>`)
  .join('');

 const rowsXml = [];
 rowsXml.push(`<row r="1" ht="10" customHeight="1">${pavGnEmptyRowCells(1, 0)}</row>`);
 rowsXml.push(`<row r="2" ht="28" customHeight="1">${pavGnTextCell(2, 0, sheetData.title, 1)}</row>`);
 rowsXml.push(`<row r="3" ht="24" customHeight="1">${pavGnTextCell(3, 0, sheetData.subtitle, 2)}</row>`);
 rowsXml.push(`<row r="4" ht="10" customHeight="1">${pavGnEmptyRowCells(4, 0)}</row>`);

 // 3-row merged header A5:V7
 const r5 = Array(22).fill('').map((_, c) => pavGnTextCell(5, c, '', 3));
 r5[0] = pavGnTextCell(5, 0, 'ทางหลวงหมายเลข', 3);
 r5[1] = pavGnTextCell(5, 1, 'หมายเลขควบคุม', 3);
 r5[2] = pavGnTextCell(5, 2, 'ตอน', 3);
 r5[3] = pavGnTextCell(5, 3, 'ระหว่าง', 3);
 r5[5] = pavGnTextCell(5, 5, 'ระยะทางจริง  (กม.)', 3);
 r5[6] = pavGnTextCell(5, 6, 'จำนวนช่องจราจร', 3);
 r5[7] = pavGnTextCell(5, 7, 'ชนิดผิวทางต่อ  2  ช่องจราจร', 3);
 r5[20] = pavGnTextCell(5, 20, 'รวมระยะทางต่อ  2  ช่องจราจร', 3);
 r5[21] = pavGnTextCell(5, 21, 'หมายเหตุ', 3);
 rowsXml.push(`<row r="5" ht="26" customHeight="1">${r5.join('')}</row>`);

 const r6 = Array(22).fill('').map((_, c) => pavGnTextCell(6, c, '', c === 17 ? 4 : 3));
 r6[3] = pavGnTextCell(6, 3, 'กม.', 3);
 r6[4] = pavGnTextCell(6, 4, 'กม.', 3);
 pavGnSurfaceTopHeaders.forEach((label, idx) => {
  r6[7 + idx] = pavGnTextCell(6, 7 + idx, label, idx === 10 ? 4 : 3);
 });
 r6[18] = pavGnTextCell(6, 18, 'รวมผิวลาดยาง', 3);
 r6[19] = pavGnTextCell(6, 19, 'S.A.', 3);
 rowsXml.push(`<row r="6" ht="24" customHeight="1">${r6.join('')}</row>`);

 const r7 = Array(22).fill('').map((_, c) => pavGnTextCell(7, c, '', c === 17 ? 5 : 3));
 r7[17] = pavGnTextCell(7, 17, 'P.M.', 5);
 rowsXml.push(`<row r="7" ht="22" customHeight="1">${r7.join('')}</row>`);

 let cursor = 8;
 const subtotalRows = [];
 const maintenanceRowNums = [];

 for (const block of sheetData.sectionBlocks) {
  if (!block.rows.length) continue;
  const blockStart = cursor;
  block.rows.forEach((row, idx) => {
   const r = cursor++;
   const isFirstInBlock = idx === 0;
   if (!row.mission || row.mission === 'ทางบำรุง') maintenanceRowNums.push(r);

   const rowCells = Array(22).fill('').map((_, c) => pavGnTextCell(r, c, '', 6));
   rowCells[0] = pavGnTextCell(r, 0, isFirstInBlock ? block.routeCode : '', 6);
   rowCells[1] = pavGnTextCell(r, 1, isFirstInBlock ? block.sectionCode : '', 6);
   rowCells[2] = pavGnTextCell(r, 2, isFirstInBlock ? block.sectionName : '', 7);
   rowCells[3] = pavGnTextCell(r, 3, row.kmStartLabel, 6);
   rowCells[4] = pavGnTextCell(r, 4, row.kmEndLabel, 6);
   rowCells[5] = pavGnFormulaCell(r, 5, `ROUND(SUBSTITUTE(E${r},"+",".")-SUBSTITUTE(D${r},"+","."),3)`, row.distanceKm, 8);
   rowCells[6] = row.lanesTotal > 0 ? pavGnNumCell(r, 6, row.lanesTotal, 9) : pavGnTextCell(r, 6, '', 9);

   for (const alloc of row.surfaceAllocations) {
    const colIdx = alloc.isSa ? 19 : 7 + alloc.colIndex;
    const shareExpr = row.laneMode === 'single' ? `G${r}/2` : `${alloc.laneCount}/2`;
    rowCells[colIdx] = pavGnFormulaCell(r, colIdx, `ROUND(F${r}*${shareExpr},3)`, alloc.distanceKm, 8);
   }
   for (let c = 7; c <= 17; c++) {
    if (rowCells[c].includes('s="6"')) rowCells[c] = pavGnTextCell(r, c, '', 8);
   }
   if (rowCells[19].includes('s="6"')) rowCells[19] = pavGnTextCell(r, 19, '', 8);

   rowCells[18] = pavGnFormulaCell(r, 18, `ROUND(SUM(I${r}:R${r}),3)`, row.asphaltTotalKm, 8);
   rowCells[20] = pavGnFormulaCell(r, 20, `ROUND(SUM(H${r}:R${r}),3)`, row.total2LaneKm, 8);
   rowCells[21] = pavGnTextCell(r, 21, row.note, 7);

   rowsXml.push(`<row r="${r}" ht="21.75" customHeight="1">${rowCells.join('')}</row>`);
  });

  const blockEnd = cursor - 1;
  const subRow = cursor++;
  subtotalRows.push(subRow);
  const sub = block.subtotal;
  const subCells = Array(22).fill('').map((_, c) => pavGnTextCell(subRow, c, '', 11));
  subCells[5] = pavGnFormulaCell(subRow, 5, `SUM(F${blockStart}:F${blockEnd})`, sub.distanceKm, 10);
  for (let i = 0; i < 11; i++) {
   const col = 7 + i;
   if (sub.surfaceByCol[i] > 0) {
    const letter = pavGnColLetter(col);
    subCells[col] = pavGnFormulaCell(subRow, col, `SUM(${letter}${blockStart}:${letter}${blockEnd})`, sub.surfaceByCol[i], 10);
   } else {
    subCells[col] = pavGnTextCell(subRow, col, '', 10);
   }
  }
  subCells[18] = pavGnFormulaCell(subRow, 18, `SUM(S${blockStart}:S${blockEnd})`, sub.asphaltTotalKm, 10);
  if (sub.saKm > 0) {
   subCells[19] = pavGnFormulaCell(subRow, 19, `SUM(T${blockStart}:T${blockEnd})`, sub.saKm, 10);
  } else {
   subCells[19] = pavGnTextCell(subRow, 19, '', 10);
  }
  subCells[20] = pavGnFormulaCell(subRow, 20, `SUM(U${blockStart}:U${blockEnd})`, sub.total2LaneKm, 10);
  rowsXml.push(`<row r="${subRow}" ht="22" customHeight="1">${subCells.join('')}</row>`);

  // Blank separator row between section blocks (and before summary totals).
  const sepRow = cursor++;
  rowsXml.push(`<row r="${sepRow}" ht="12" customHeight="1">${pavGnEmptyRowCells(sepRow, 0)}</row>`);
 }

 const buildSummaryRow = (r, label, totalObj, targetRowNums) => {
  const cells = Array(22).fill('').map((_, c) => pavGnTextCell(r, c, '', 11));
  cells[2] = pavGnTextCell(r, 2, label, 12);
  cells[5] = pavGnFormulaCell(r, 5, pavGnSumRefsFormula('F', targetRowNums), totalObj.distanceKm, 10);
  for (let i = 0; i < 11; i++) {
   const col = 7 + i;
   if (totalObj.surfaceByCol[i] > 0) {
    cells[col] = pavGnFormulaCell(r, col, pavGnSumRefsFormula(pavGnColLetter(col), targetRowNums), totalObj.surfaceByCol[i], 10);
   } else {
    cells[col] = pavGnTextCell(r, col, '', 10);
   }
  }
  cells[18] = pavGnFormulaCell(r, 18, pavGnSumRefsFormula('S', targetRowNums), totalObj.asphaltTotalKm, 10);
  if (totalObj.saKm > 0) {
   cells[19] = pavGnFormulaCell(r, 19, pavGnSumRefsFormula('T', targetRowNums), totalObj.saKm, 10);
  } else {
   cells[19] = pavGnTextCell(r, 19, '', 10);
  }
  cells[20] = pavGnFormulaCell(r, 20, pavGnSumRefsFormula('U', targetRowNums), totalObj.total2LaneKm, 10);
  return `<row r="${r}" ht="23" customHeight="1">${cells.join('')}</row>`;
 };

 const maintRow = cursor++;
 const maintRefs = sheetData.allMaintenance ? subtotalRows : maintenanceRowNums;
 rowsXml.push(buildSummaryRow(maintRow, 'รวมทางบำรุง', sheetData.maintenanceTotal, maintRefs));

 const grandRow = cursor++;
 rowsXml.push(buildSummaryRow(grandRow, 'รวมระยะทางควบคุมทั้งสิ้น', sheetData.grandTotal, subtotalRows));

 return pavGnDoc(
  `<worksheet xmlns="${pavGnNs}">` +
  `<dimension ref="A1:V${grandRow}"/>` +
  `<sheetViews><sheetView workbookViewId="0"${isFirst ? ' tabSelected="1"' : ''}/></sheetViews>` +
  '<sheetFormatPr defaultRowHeight="21"/>' +
  `<cols>${colsXml}</cols>` +
  `<sheetData>${rowsXml.join('')}</sheetData>` +
  `<mergeCells count="${pavGnHeaderMerges.length}">${pavGnHeaderMerges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` +
  '<printOptions horizontalCentered="1"/>' +
  '<pageMargins left="0.15" right="0.15" top="0.2" bottom="0.2" header="0.1" footer="0.1"/>' +
  '<pageSetup paperSize="9" scale="54" orientation="landscape"/>' +
  '</worksheet>'
 );
}

/**
 * Build the General (มาตรฐาน) pavement XLSX workbook from a model returned by `buildPavementGeneralReportModel`.
 * @param {object} model
 * @param {{ zip: (files: Record<string, string>) => any, columnScale?: number[] }} options
 * @returns {{ blob: any, filename: string, sheetNames: string[] }}
 */
export function buildPavementGeneralWorkbook(model, { zip, columnScale } = {}) {
 if (!model || !Array.isArray(model.sheets) || !model.sheets.length) {
  throw new Error('ไม่มีข้อมูลรายงานบัญชีรายละเอียดลักษณะผิวทางสำหรับส่งออก');
 }
 const colScales = pavGnExpandScale(columnScale);
 const sheetNames = model.sheets.map(s => s.sheetName);
 const rel = (id, kind, target) => `<Relationship Id="rId${id}" Type="${pavGnRel}/${kind}" Target="${target}"/>`;
 const override = (path, type) => `<Override PartName="/${path}" ContentType="${pavGnPart}${type}+xml"/>`;

 const files = {
  '[Content_Types].xml': pavGnDoc(
   `<Types xmlns="${pavGnTypes}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
   '<Default Extension="xml" ContentType="application/xml"/>' +
   override('xl/workbook.xml', 'sheet.main') +
   override('xl/styles.xml', 'styles') +
   model.sheets.map((_, i) => override(`xl/worksheets/sheet${i + 1}.xml`, 'worksheet')).join('') +
   '</Types>'
  ),
  '_rels/.rels': pavGnDoc(`<Relationships xmlns="${pavGnPkg}">${rel(1, 'officeDocument', 'xl/workbook.xml')}</Relationships>`),
  'xl/workbook.xml': pavGnDoc(
   `<workbook xmlns="${pavGnNs}" xmlns:r="${pavGnRel}"><bookViews><workbookView activeTab="0"/></bookViews>` +
   `<sheets>${model.sheets.map((s, i) => `<sheet name="${pavGnXml(s.sheetName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>` +
   '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'
  ),
  'xl/_rels/workbook.xml.rels': pavGnDoc(
   `<Relationships xmlns="${pavGnPkg}">` +
   model.sheets.map((_, i) => rel(i + 1, 'worksheet', `worksheets/sheet${i + 1}.xml`)).join('') +
   rel(model.sheets.length + 1, 'styles', 'styles.xml') +
   '</Relationships>'
  ),
  'xl/styles.xml': pavGnStyles()
 };

 model.sheets.forEach((s, i) => {
  files[`xl/worksheets/sheet${i + 1}.xml`] = pavGnBuildSheetXml(s, i === 0, colScales);
 });

 return { blob: zip(files), filename: `${model.filenameStem}.xlsx`, sheetNames };
}
// A4 Landscape SVG/Canvas report renderer for Pavement General (22 cols) and Roadnet (18 cols).
// Prefix all private symbols with pavRd* to avoid collisions in concatenated highway-controller.js bundle.
// Zero cross-file imports so both standalone ESM and tools.mjs concatenation work identically.

const pavRdWidth = 297 * 96 / 25.4;
const pavRdHeight = 210 * 96 / 25.4;
const pavRdLeft = 20;
const pavRdRight = pavRdWidth - 20;
const pavRdSpan = pavRdRight - pavRdLeft;
const pavRdFont = 'TH SarabunPSK';
const pavRdMeasureSize = 16;

/** Reference font loaded before calling measure(text) for pavement report layouts. */
export const pavementReportFont = pavRdMeasureSize + 'px "' + pavRdFont + '"';

const pavRdEscMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const pavRdEscape = value => String(value ?? '').replace(/[&<>"']/g, c => pavRdEscMap[c]);
const pavRdSegmenter = new Intl.Segmenter('th', { granularity: 'grapheme' });

// Mirror workbook base column widths and logical scale groups (PAVEMENT_COLUMN_WIDTH_GROUPS).
const pavRdGeneralBaseWidths = [
 11.14, 9.71, 28.43, 11.29, 10.43, 10.14, 10.71,
 9.0, 10.0, 8.43, 10.43, 9.43, 8.57, 7.71, 7.14, 7.0, 8.29, 9.14,
 10.14, 7.86, 18.0, 32.29
];
const pavRdGeneralWidthGroups = [[0], [1], [2], [3, 4], [5], [6], [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], [20], [21]];
const pavRdGeneralSurfaceHeaders = [
 'Conc.', 'AC.', 'Mod.\nAC.', 'Cold\nMix', 'Micro\nSeal', 'Slurry\nSeal',
 'Cape\nSeal', 'D.S.T.', 'S.S.T.', 'P.M.', 'Un.Std.'
];

const pavRdRoadnetBaseWidths = [
 9.5, 9.5, 10.5, 11.5, 6.5, 7.5, 7.5, 24.125, 11.5,
 6.5, 9.5, 9.5, 14.375, 6.5, 10, 10, 10, 21
];
const pavRdRoadnetWidthGroups = [[0, 1], [2, 3], [4, 5, 6], [7, 8], [9, 10], [11, 12], [13], [14, 15, 16], [17]];
const pavRdRoadnetDefaultHeaders = [
 'เริ่ม', 'สิ้นสุด', 'ระยะทาง (กม.)', 'ระยะทางต่อ 2 ช่องจราจร (กม.)',
 'ช่อง', 'ช่องซ้าย', 'ช่องขวา', 'ประเภทฉนวนกั้นกลาง', 'ความกว้างฉนวนกั้นกลาง',
 'Eq', 'ภารกิจ', 'ประเภททาง', 'ลักษณะทาง', 'ผิว',
 'ตำบล', 'อำเภอ', 'จังหวัด', 'หมายเหตุ'
];

const pavRdValidScale = x => typeof x === 'number' && Number.isFinite(x) && x >= 0.8 && x <= 1.5;

const pavRdComputeEdges = (baseWidths, groups, columnScale) => {
 const count = baseWidths.length;
 const scales = Array(count).fill(1);
 if (Array.isArray(columnScale)) {
  if (columnScale.length === count) {
   for (let i = 0; i < count; i++) {
    if (pavRdValidScale(columnScale[i])) scales[i] = columnScale[i];
   }
  } else if (columnScale.length === groups.length) {
   groups.forEach((idxs, gi) => {
    const s = pavRdValidScale(columnScale[gi]) ? columnScale[gi] : 1;
    for (const ci of idxs) scales[ci] = s;
   });
  }
 }
 const widths = baseWidths.map((w, i) => w * scales[i]);
 const total = widths.reduce((a, b) => a + b, 0);
 const edges = [pavRdLeft];
 for (const w of widths) edges.push(edges.at(-1) + (pavRdSpan * w) / total);
 edges[edges.length - 1] = pavRdRight;
 return edges;
};

const pavRdMeasureAt = (measure, text, fontSize) => {
 const str = String(text ?? '');
 if (!str) return 0;
 return measure(str) * (fontSize / pavRdMeasureSize);
};

const pavRdFittedSize = (measure, text, colWidth, baseSize, pad = 5) => {
 const str = String(text ?? '');
 if (!str) return baseSize;
 const measured = pavRdMeasureAt(measure, str, baseSize);
 const avail = Math.max(1, colWidth - pad);
 if (measured <= avail) return baseSize;
 return Math.max(7, (baseSize * avail) / measured);
};

const pavRdWrapText = (value, maxWidth, fontSize, measure) => {
 const raw = String(value ?? '');
 if (!raw) return [''];
 const limit = Math.max(1, maxWidth);
 const lines = [];
 for (const paragraph of raw.split(/\r?\n/u)) {
  let line = '';
  const tokens = paragraph.split(/(\s+)/u).filter(Boolean);
  for (const token of tokens) {
   if (/^\s+$/u.test(token)) {
    if (line && pavRdMeasureAt(measure, line + token, fontSize) <= limit) line += token;
    else if (line) { lines.push(line.trimEnd()); line = ''; }
    continue;
   }
   if (line && pavRdMeasureAt(measure, line + token, fontSize) <= limit) { line += token; continue; }
   if (line) { lines.push(line.trimEnd()); line = ''; }
   if (pavRdMeasureAt(measure, token, fontSize) <= limit) { line = token; continue; }
   for (const { segment } of pavRdSegmenter.segment(token)) {
    const next = line ? line + segment : segment.trimStart();
    if (line && pavRdMeasureAt(measure, next, fontSize) > limit) {
     lines.push(line.trimEnd());
     line = segment.trimStart();
    } else {
     line = next;
    }
   }
  }
  lines.push(line.trimEnd());
 }
 return lines.length ? lines : [''];
};

const pavRdFmtKm = value => (typeof value === 'number' && Number.isFinite(value) ? value.toFixed(3) : '');
const pavRdFmtKmNonZero = value => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value.toFixed(3) : '');
const pavRdFmtIntOrBlank = value => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? String(value) : '');
const pavRdFmtDash = value => {
 if (value == null) return '-';
 const s = String(value).trim();
 return s === '' ? '-' : s;
};
const pavRdFmtMedianWidth = value => {
 if (value === '-' || value == null || value === '') return '-';
 return typeof value === 'number' && Number.isFinite(value) ? String(value) : String(value);
};

const pavRdMakeCanvasOps = commands => ({
 text(value, x, y, size, align = 'center', bold = false) {
  if (value !== '' && value != null) {
   commands.push({ type: 'text', text: String(value), x, y, size, align, bold });
  }
 },
 line(x, y, x2, y2) {
  commands.push({ type: 'line', x, y, x2, y2 });
 }
});

/**
 * Lay out the General (มาตรฐาน) 22-column pavement report onto A4 landscape pages.
 * Repeats the 3-row merged header (A5:V7 structure) on every page and preserves subtotals and totals.
 * @param {object} model Output of buildPavementGeneralReportModel
 * @param {(text: string) => number} measure Width measurer using pavementReportFont
 * @param {number[]} [columnScale=[]] 9-group or 22-column scale factors in [0.8..1.5]
 * @returns {{ pages: Array<{ width: number, height: number, commands: object[] }> }}
 */
export function layoutPavementGeneralReport(model, measure, columnScale = []) {
 if (!model || !Array.isArray(model.sheets) || !model.sheets.length) {
  throw new Error('ไม่พบรายการบัญชีผิวทางตามตัวกรอง');
 }
 const edges = pavRdComputeEdges(pavRdGeneralBaseWidths, pavRdGeneralWidthGroups, columnScale);
 const center = i => (edges[i] + edges[i + 1]) / 2;
 const colW = i => edges[i + 1] - edges[i];

 const titleY = 34;
 const subtitleY = 54;
 const tableTop = 64;
 const headerH = 54; // 3 rows x 18px
 const headRow1End = tableTop + 18;
 const headRow2End = tableTop + 36;
 const headBottom = tableTop + headerH;
 const bodyBottom = pavRdHeight - 28;
 const bodySize = 11.5;
 const headerSize = 11;
 const lineStep = 14;
 const minRowH = 20;
 const sepH = 8;

 const drawHeader = (ops, sheet) => {
  ops.text(sheet.title, pavRdWidth / 2, titleY, 18, 'center', true);
  ops.text(sheet.subtitle, pavRdWidth / 2, subtitleY, 14, 'center', true);

  // Outer horizontal borders and merged header band lines
  ops.line(edges[0], tableTop, edges[22], tableTop);
  ops.line(edges[3], headRow1End, edges[5], headRow1End);
  ops.line(edges[7], headRow1End, edges[20], headRow1End);
  ops.line(edges[0], headBottom, edges[22], headBottom);

  // Vertical header dividers matching merged spans A5:V7
  for (let i = 0; i <= 22; i++) {
   const startY = i === 4 || (i >= 8 && i <= 19) ? headRow1End : tableTop;
   ops.line(edges[i], startY, edges[i], headBottom);
  }

  // Helper to center wrapped lines inside a header cell box
  const boxLabel = (label, xLeft, xRight, yTop, yBottom, size = headerSize) => {
   const lines = label.includes('\n') ? label.split('\n') : pavRdWrapText(label, xRight - xLeft - 4, size, measure);
   const startY = (yTop + yBottom) / 2 - ((lines.length - 1) * (size + 1)) / 2 + size * 0.34;
   const cx = (xLeft + xRight) / 2;
   lines.forEach((ln, idx) => {
    const fs = pavRdFittedSize(measure, ln, xRight - xLeft, size, 3);
    ops.text(ln, cx, startY + idx * (size + 1), fs, 'center', true);
   });
  };

  boxLabel('ทางหลวง\nหมายเลข', edges[0], edges[1], tableTop, headBottom);
  boxLabel('หมายเลข\nควบคุม', edges[1], edges[2], tableTop, headBottom);
  boxLabel('ตอน', edges[2], edges[3], tableTop, headBottom);
  boxLabel('ระหว่าง', edges[3], edges[5], tableTop, headRow1End);
  boxLabel('กม.', edges[3], edges[4], headRow1End, headBottom);
  boxLabel('กม.', edges[4], edges[5], headRow1End, headBottom);
  boxLabel('ระยะทางจริง\n(กม.)', edges[5], edges[6], tableTop, headBottom);
  boxLabel('จำนวน\nช่องจราจร', edges[6], edges[7], tableTop, headBottom);
  boxLabel('ชนิดผิวทางต่อ 2 ช่องจราจร', edges[7], edges[20], tableTop, headRow1End);

  pavRdGeneralSurfaceHeaders.forEach((label, idx) => {
   if (idx === 10) {
    // R6: Un.Std., R7: P.M. (matching Excel template R6/R7)
    boxLabel('Un.Std.', edges[17], edges[18], headRow1End, headRow2End, 10.5);
    boxLabel('P.M.', edges[17], edges[18], headRow2End, headBottom, 10.5);
   } else {
    boxLabel(label, edges[7 + idx], edges[8 + idx], headRow1End, headBottom, 10.5);
   }
  });

  boxLabel('รวมผิว\nลาดยาง', edges[18], edges[19], headRow1End, headBottom, 10.5);
  boxLabel('S.A.', edges[19], edges[20], headRow1End, headBottom, 10.5);
  boxLabel('รวมระยะทางต่อ\n2 ช่องจราจร', edges[20], edges[21], tableTop, headBottom, 10.5);
  boxLabel('หมายเหตุ', edges[21], edges[22], tableTop, headBottom);
 };

 const drawFullGridRowLines = (ops, yTop, yBottom) => {
  ops.line(edges[0], yBottom, edges[22], yBottom);
  for (let i = 0; i <= 22; i++) ops.line(edges[i], yTop, edges[i], yBottom);
 };

 const drawTotalRow = (ops, yTop, rowH, label, totalObj) => {
  const baseline = yTop + rowH / 2 + bodySize * 0.34;
  if (label) {
   const fs = pavRdFittedSize(measure, label, colW(2), bodySize, 6);
   ops.text(label, edges[2] + 4, baseline, fs, 'left', true);
  }
  const fTxt = pavRdFmtKm(totalObj.distanceKm);
  ops.text(fTxt, edges[6] - 3, baseline, pavRdFittedSize(measure, fTxt, colW(5), bodySize, 4), 'right', true);
  for (let i = 0; i < 11; i++) {
   const txt = pavRdFmtKmNonZero(totalObj.surfaceByCol[i]);
   if (txt) {
    ops.text(txt, edges[8 + i] - 2.5, baseline, pavRdFittedSize(measure, txt, colW(7 + i), bodySize, 3), 'right', true);
   }
  }
  const sTxt = pavRdFmtKm(totalObj.asphaltTotalKm);
  ops.text(sTxt, edges[19] - 2.5, baseline, pavRdFittedSize(measure, sTxt, colW(18), bodySize, 3), 'right', true);
  const tTxt = pavRdFmtKmNonZero(totalObj.saKm);
  if (tTxt) {
   ops.text(tTxt, edges[20] - 2.5, baseline, pavRdFittedSize(measure, tTxt, colW(19), bodySize, 3), 'right', true);
  }
  const uTxt = pavRdFmtKm(totalObj.total2LaneKm);
  ops.text(uTxt, edges[21] - 3, baseline, pavRdFittedSize(measure, uTxt, colW(20), bodySize, 4), 'right', true);
  drawFullGridRowLines(ops, yTop, yTop + rowH);
 };

 const pages = [];
 for (const sheet of model.sheets) {
  const nonEmptyBlocks = (sheet.sectionBlocks || []).filter(b => Array.isArray(b.rows) && b.rows.length > 0);
  if (!nonEmptyBlocks.length) continue;

  let cur = null;
  const openPage = () => {
   const commands = [];
   const ops = pavRdMakeCanvasOps(commands);
   drawHeader(ops, sheet);
   cur = { commands, ops, y: headBottom, hasRows: false };
   pages.push(cur);
  };
  openPage();

  for (let bi = 0; bi < nonEmptyBlocks.length; bi++) {
   const block = nonEmptyBlocks[bi];
   if (bi > 0 && cur.hasRows) {
    if (cur.y + sepH + minRowH > bodyBottom) {
     openPage();
    } else {
     cur.y += sepH;
     // Draw top rule for the next block after the blank gap
     cur.ops.line(edges[0], cur.y, edges[22], cur.y);
    }
   }

   let showSectionHeader = true;
   for (let ri = 0; ri < block.rows.length; ri++) {
    const row = block.rows[ri];
    const isContinued = ri > 0 && showSectionHeader;
    const secNameText = showSectionHeader ? block.sectionName + (isContinued ? ' (ต่อ)' : '') : '';
    const nameLines = secNameText ? pavRdWrapText(secNameText, colW(2) - 8, bodySize, measure) : [''];
    const noteLines = row.note ? pavRdWrapText(row.note, colW(21) - 8, bodySize, measure) : [''];
    const rowH = Math.max(minRowH, Math.max(nameLines.length, noteLines.length) * lineStep + 6);

    if (cur.y + rowH > bodyBottom && cur.hasRows) {
     openPage();
     const contLines = ri > 0 ? pavRdWrapText(block.sectionName + ' (ต่อ)', colW(2) - 8, bodySize, measure) : nameLines;
     const contH = Math.max(minRowH, Math.max(contLines.length, noteLines.length) * lineStep + 6);
     if (cur.y + contH > bodyBottom) throw new Error('ข้อมูลในแถวบัญชีผิวทางยาวเกินพื้นที่หน้ากระดาษ');
     drawDataRow(cur.ops, cur.y, contH, block, row, contLines, noteLines, true);
     cur.y += contH;
     cur.hasRows = true;
     showSectionHeader = false;
     continue;
    }
    if (cur.y + rowH > bodyBottom) throw new Error('ข้อมูลในแถวบัญชีผิวทางยาวเกินพื้นที่หน้ากระดาษ');
    drawDataRow(cur.ops, cur.y, rowH, block, row, nameLines, noteLines, showSectionHeader);
    cur.y += rowH;
    cur.hasRows = true;
    showSectionHeader = false;
   }

   // Subtotal row for the section block
   if (cur.y + minRowH > bodyBottom) openPage();
   drawTotalRow(cur.ops, cur.y, minRowH, `รวมตอน ${block.sectionCode}`, block.subtotal);
   cur.y += minRowH;
  }

  // Final maintenance & grand totals kept together when possible
  const summaryH = minRowH * 2;
  if (cur.y + sepH + summaryH > bodyBottom) {
   openPage();
  } else {
   cur.y += sepH;
   cur.ops.line(edges[0], cur.y, edges[22], cur.y);
  }
  drawTotalRow(cur.ops, cur.y, minRowH, 'รวมทางบำรุง', sheet.maintenanceTotal);
  cur.y += minRowH;
  drawTotalRow(cur.ops, cur.y, minRowH, 'รวมระยะทางควบคุมทั้งสิ้น', sheet.grandTotal);
  cur.y += minRowH;
 }

 function drawDataRow(ops, yTop, rowH, block, row, nameLines, noteLines, showHeader) {
  const baseline = yTop + Math.min(rowH / 2 + bodySize * 0.34, 14.5);
  if (showHeader) {
   ops.text(block.routeCode, center(0), baseline, pavRdFittedSize(measure, block.routeCode, colW(0), bodySize, 3), 'center');
   ops.text(block.sectionCode, center(1), baseline, pavRdFittedSize(measure, block.sectionCode, colW(1), bodySize, 3), 'center');
   nameLines.forEach((ln, idx) => {
    const y = nameLines.length === 1 ? yTop + rowH / 2 + bodySize * 0.34 : yTop + 13 + idx * lineStep;
    ops.text(ln, edges[2] + 4, y, pavRdFittedSize(measure, ln, colW(2), bodySize, 6), 'left');
   });
  }
  ops.text(row.kmStartLabel, center(3), baseline, pavRdFittedSize(measure, row.kmStartLabel, colW(3), bodySize, 3), 'center');
  ops.text(row.kmEndLabel, center(4), baseline, pavRdFittedSize(measure, row.kmEndLabel, colW(4), bodySize, 3), 'center');
  const fTxt = pavRdFmtKm(row.distanceKm);
  ops.text(fTxt, edges[6] - 3, baseline, pavRdFittedSize(measure, fTxt, colW(5), bodySize, 4), 'right');
  const gTxt = pavRdFmtIntOrBlank(row.lanesTotal);
  if (gTxt) ops.text(gTxt, center(6), baseline, pavRdFittedSize(measure, gTxt, colW(6), bodySize, 3), 'center');

  for (let i = 0; i < 11; i++) {
   const txt = pavRdFmtKmNonZero(row.surfaceByCol[i]);
   if (txt) {
    ops.text(txt, edges[8 + i] - 2.5, baseline, pavRdFittedSize(measure, txt, colW(7 + i), bodySize, 3), 'right');
   }
  }
  const sTxt = pavRdFmtKm(row.asphaltTotalKm);
  ops.text(sTxt, edges[19] - 2.5, baseline, pavRdFittedSize(measure, sTxt, colW(18), bodySize, 3), 'right');
  const tTxt = pavRdFmtKmNonZero(row.saKm);
  if (tTxt) {
   ops.text(tTxt, edges[20] - 2.5, baseline, pavRdFittedSize(measure, tTxt, colW(19), bodySize, 3), 'right');
  }
  const uTxt = pavRdFmtKm(row.total2LaneKm);
  ops.text(uTxt, edges[21] - 3, baseline, pavRdFittedSize(measure, uTxt, colW(20), bodySize, 4), 'right');

  noteLines.forEach((ln, idx) => {
   if (!ln) return;
   const y = noteLines.length === 1 ? yTop + rowH / 2 + bodySize * 0.34 : yTop + 13 + idx * lineStep;
   ops.text(ln, edges[21] + 4, y, pavRdFittedSize(measure, ln, colW(21), bodySize, 6), 'left');
  });
  drawFullGridRowLines(ops, yTop, yTop + rowH);
 }

 if (!pages.length) throw new Error('ไม่พบรายการบัญชีผิวทางตามตัวกรอง');
 const total = pages.length;
 const dateFooter = model.dateLabel ? `ข้อมูล ณ วันที่ ${model.dateLabel}` : '';
 return {
  pages: pages.map((p, i) => {
   p.ops.text(`หน้าที่ ${i + 1}/${total}`, pavRdRight, 20, 12, 'right', false);
   if (dateFooter) p.ops.text(dateFooter, pavRdRight, pavRdHeight - 12, 11, 'right', false);
   return { width: pavRdWidth, height: pavRdHeight, commands: p.commands };
  })
 };
}

/**
 * Lay out the Roadnet 18-column pavement report onto A4 landscape pages (1+ page per control section).
 * Displays '-' for blank fields and renders the 'รวม' row summing columns C and D.
 * @param {object} model Output of buildPavementRoadnetReportModel
 * @param {(text: string) => number} measure Width measurer using pavementReportFont
 * @param {number[]} [columnScale=[]] 9-group or 18-column scale factors in [0.8..1.5]
 * @returns {{ pages: Array<{ width: number, height: number, commands: object[] }> }}
 */
export function layoutPavementRoadnetReport(model, measure, columnScale = []) {
 if (!model || !Array.isArray(model.sheets) || !model.sheets.length) {
  throw new Error('ไม่พบรายการบัญชีผิวทางตามตัวกรอง');
 }
 const edges = pavRdComputeEdges(pavRdRoadnetBaseWidths, pavRdRoadnetWidthGroups, columnScale);
 const center = i => (edges[i] + edges[i + 1]) / 2;
 const colW = i => edges[i + 1] - edges[i];

 const bodySize = 11.5;
 const headerSize = 11;
 const lineStep = 14.5;
 const headerLineStep = 13.5;
 const minRowH = 21;
 const bodyBottom = pavRdHeight - 28;
 // Alignment per column index A..R: C,D right; H,J,K,L,M,O,P,Q,R left; rest center.
 const leftCols = new Set([7, 17]);
 const rightCols = new Set([2, 3]);

 const pages = [];
 for (const sheet of model.sheets) {
  const headers = Array.isArray(sheet.headers) && sheet.headers.length === 18 ? sheet.headers : pavRdRoadnetDefaultHeaders;
  const wrappedHeaders = headers.map((label, i) => pavRdWrapText(label, colW(i) - 6, headerSize, measure));
  const headerH = Math.max(38, Math.max(...wrappedHeaders.map(lines => lines.length)) * headerLineStep + 10);
  const subtitleLines = pavRdWrapText(sheet.subtitle, pavRdSpan - 12, 14, measure);
  const tableTop = Math.max(66, 48 + subtitleLines.length * 18 + 6);
  const headBottom = tableTop + headerH;
  if (headBottom + minRowH > bodyBottom) {
   throw new Error('หัวรายงานบัญชีผิวทางยาวเกินพื้นที่หน้ากระดาษ');
  }

  const drawHeader = (ops, continued) => {
   ops.text(sheet.title + (continued ? ' (ต่อ)' : ''), pavRdWidth / 2, 32, 18, 'center', true);
   subtitleLines.forEach((ln, idx) => {
    ops.text(ln, pavRdWidth / 2, 52 + idx * 18, 14, 'center', true);
   });
   ops.line(edges[0], tableTop, edges[18], tableTop);
   ops.line(edges[0], headBottom, edges[18], headBottom);
   for (let i = 0; i <= 18; i++) ops.line(edges[i], tableTop, edges[i], headBottom);
   wrappedHeaders.forEach((lines, i) => {
    const startY = tableTop + headerH / 2 - ((lines.length - 1) * headerLineStep) / 2 + headerSize * 0.34;
    lines.forEach((ln, idx) => {
     const fs = pavRdFittedSize(measure, ln, colW(i), headerSize, 3);
     ops.text(ln, center(i), startY + idx * headerLineStep, fs, 'center', true);
    });
   });
  };

  const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
  const formattedRows = rows.map(r => [
   pavRdFmtDash(r.kmStartLabel),
   pavRdFmtDash(r.kmEndLabel),
   pavRdFmtKm(r.distanceKm),
   pavRdFmtKm(r.twoLaneKm),
   pavRdFmtIntOrBlank(r.lanesTotal) || '-',
   pavRdFmtIntOrBlank(r.lanesLeft) || '-',
   pavRdFmtIntOrBlank(r.lanesRight) || '-',
   pavRdFmtDash(r.medianType),
   pavRdFmtMedianWidth(r.medianWidth),
   pavRdFmtDash(r.eq),
   pavRdFmtDash(r.mission),
   pavRdFmtDash(r.roadType),
   pavRdFmtDash(r.roadForm),
   pavRdFmtDash(r.surfaceType),
   pavRdFmtDash(r.tambon),
   pavRdFmtDash(r.amphoe),
   pavRdFmtDash(r.province),
   pavRdFmtDash(r.note)
  ]);

  let cur = null;
  const openPage = continued => {
   const commands = [];
   const ops = pavRdMakeCanvasOps(commands);
   drawHeader(ops, continued);
   cur = { commands, ops, y: headBottom, hasRows: false };
   pages.push(cur);
  };
  openPage(false);

  for (let ri = 0; ri < formattedRows.length; ri++) {
   const vals = formattedRows[ri];
   const wrapped = vals.map((v, ci) =>
    leftCols.has(ci) ? pavRdWrapText(v, colW(ci) - 8, bodySize, measure) : [v]
   );
   const rowH = Math.max(minRowH, Math.max(...wrapped.map(ls => ls.length)) * lineStep + 6);
   if (cur.y + rowH > bodyBottom && cur.hasRows) {
    openPage(true);
   }
   if (cur.y + rowH > bodyBottom) throw new Error('ข้อมูลในแถว Roadnet ยาวเกินพื้นที่หน้ากระดาษ');

   const yTop = cur.y;
   const yBottom = yTop + rowH;
   wrapped.forEach((lines, ci) => {
    lines.forEach((ln, idx) => {
     if (!ln) return;
     const y = lines.length === 1 ? yTop + rowH / 2 + bodySize * 0.34 : yTop + 13 + idx * lineStep;
     if (rightCols.has(ci)) {
      opsText(ln, edges[ci + 1] - 3, y, pavRdFittedSize(measure, ln, colW(ci), bodySize, 4), 'right');
     } else if (leftCols.has(ci)) {
      opsText(ln, edges[ci] + 4, y, pavRdFittedSize(measure, ln, colW(ci), bodySize, 6), 'left');
     } else {
      opsText(ln, center(ci), y, pavRdFittedSize(measure, ln, colW(ci), bodySize, 4), 'center');
     }
    });
   });
   function opsText(txt, x, y, fs, align) {
    cur.ops.text(txt, x, y, fs, align, false);
   }
   cur.ops.line(edges[0], yBottom, edges[18], yBottom);
   for (let i = 0; i <= 18; i++) cur.ops.line(edges[i], yTop, edges[i], yBottom);
   cur.y = yBottom;
   cur.hasRows = true;
  }

  // Total row ("รวม") merging A..B, summing C and D.
  if (cur.y + minRowH > bodyBottom && cur.hasRows) openPage(true);
  const tyTop = cur.y;
  const tyBot = tyTop + minRowH;
  const tyBase = tyTop + minRowH / 2 + bodySize * 0.34;
  cur.ops.text('รวม', (edges[0] + edges[2]) / 2, tyBase, bodySize, 'center', true);
  const cTot = pavRdFmtKm(sheet.totalDistanceKm);
  const dTot = pavRdFmtKm(sheet.totalTwoLaneKm);
  cur.ops.text(cTot, edges[3] - 3, tyBase, pavRdFittedSize(measure, cTot, colW(2), bodySize, 4), 'right', true);
  cur.ops.text(dTot, edges[4] - 3, tyBase, pavRdFittedSize(measure, dTot, colW(3), bodySize, 4), 'right', true);
  cur.ops.line(edges[0], tyBot, edges[18], tyBot);
  for (let i = 0; i <= 18; i++) {
   if (i === 1) continue; // A:B merged for "รวม"
   cur.ops.line(edges[i], tyTop, edges[i], tyBot);
  }
  cur.y = tyBot;
 }

 if (!pages.length) throw new Error('ไม่พบรายการบัญชีผิวทางตามตัวกรอง');
 const total = pages.length;
 const dateFooter = model.dateLabel ? `ข้อมูล ณ วันที่ ${model.dateLabel}` : '';
 return {
  pages: pages.map((p, i) => {
   p.ops.text(`หน้าที่ ${i + 1}/${total}`, pavRdRight, 20, 12, 'right', false);
   if (dateFooter) p.ops.text(dateFooter, pavRdRight, pavRdHeight - 12, 11, 'right', false);
   return { width: pavRdWidth, height: pavRdHeight, commands: p.commands };
  })
 };
}

/** Existing documentImageBlobs() consumes the same physical A4 landscape pages as iframe print. */
export function pavementImageDocument(layout) {
 return layout;
}

/** Render A4 landscape SVG pages isolated with .pavement-report-paper so portrait ROW print CSS does not collide. */
export function pavementReportHTML({ pages }) {
 const css = '<style>@page pavementLandscapePage{size:A4 landscape;margin:0}.pavement-report-paper{display:block;width:297mm;height:210mm;background:#fff;color:#000;flex:none}.pavement-report-paper svg{display:block;width:100%;height:100%}@media print{body.p301-print-body:has(.pavement-report-paper){page:pavementLandscapePage;margin:0;padding:0}.pavement-report-paper{break-inside:avoid}.pavement-report-paper+.pavement-report-paper{break-before:page}}</style>';
 return css + pages.map(({ width, height, commands }, i) =>
  `<section class="pavement-report-paper" aria-label="หน้าที่ ${i + 1}/${pages.length}"><svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" font-family="${pavRdFont}" fill="currentColor">${commands.map(c =>
   c.type === 'line'
    ? `<line x1="${c.x}" y1="${c.y}" x2="${c.x2}" y2="${c.y2}" stroke="currentColor" stroke-width=".7"/>`
    : `<text x="${c.x}" y="${c.y}" font-size="${c.size}" font-weight="${c.bold ? 700 : 400}" text-anchor="${c.align === 'left' ? 'start' : c.align === 'right' ? 'end' : 'middle'}">${pavRdEscape(c.text)}</text>`
  ).join('')}</svg></section>`
 ).join('');
}
import { resolveRowReportGroups } from './row-report-sections.js';

/**
 * Creates the shared highway registry and ledger controller used by the shell and contract views.
 * Factory construction creates controller-local state; returned operations may fetch data,
 * render or bind DOM events, and invoke the existing confirmed write flows through host services.
 * @param {object} host Shell services (cloud, rendering, dialogs, and actions) and live getters for
 *   mutable values such as view, connectivity and funding. The caller in src/operations.js defines
 *   the bindings; the controller reads them at action time and never assigns shell variables.
 * @returns {object} Shared highwayState and operations that load/render the registry, bind its UI,
 *   open route, section and import dialogs, and toggle active records.
 */
export function createHighwayController(host,{deferRowReads=false,deferPavementReads=false}={}){
 function rowCsvOverlapMessage(dataset,error){
  if(dataset!=='row')return '';
  if(error?.rowOverlap===true)return error.message;
  if(/^ช่วง กม\. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ \([^\r\n]+\)$/.test(error?.message||''))
   return 'ช่วง กม. เขตทางทับซ้อนกับรายการที่ใช้งานอยู่ กรุณาตรวจช่วง กม. และฝั่งทางแล้วตรวจข้อมูลใหม่';
  return '';
 }
const pendingOpenLedgerReviews=new Map();
async function sha256Hex(text){
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
}
function splitCsvLine(line){
 const out=[];let cur='',q=false;
 for(let i=0;i<line.length;i++){
  const ch=line[i];
  if(q){if(ch==='"'&&line[i+1]==='"'){cur+='"';i++;}else if(ch==='"')q=false;else cur+=ch;}
  else if(ch==='"')q=true;
  else if(ch===','){out.push(cur.trim());cur='';}
  else cur+=ch;
 }
 out.push(cur.trim());return out;
}
function toCamelKey(k){return k.replace(/_([a-z])/g,(_,c)=>c.toUpperCase());}
function readSegVal(seg,k){return seg?(seg[k]??seg[toCamelKey(k)]??null):null;}
async function planPnModernPavementCsv(payload, sec){
 if(!host.cloudMode||!host.online||highwayState.isSyntheticFallback||typeof host.cloud.loadHighwaySegmentsCloud!=='function')
  throw Error('เชื่อมต่อฐานข้อมูลบัญชีผิวทางก่อนนำเข้า CSV รูปแบบใหม่');
 const data=await host.cloud.loadHighwaySegmentsCloud({kind:'pavement',sectionId:String(sec.id)});
 if(data?.pavement_details_csv_v2!==true||!Array.isArray(data.segments))
  throw Error('ฐานข้อมูลยังไม่รองรับ CSV บัญชีผิวทางรูปแบบใหม่ ยังไม่มีการเขียนข้อมูล');
 const route=(highwayState.registryData?.routes??[]).find(r=>String(r.id)===String(sec.route_id??sec.routeId));
 return (0, host.pavementCsv.planPavementExchangeCsv)(payload.csv,sec,route,data.segments);
}
async function verifyPnLegacyPavementOverlap(sectionId,rows){
 if(!host.cloudMode||!host.online||highwayState.isSyntheticFallback)return;
 if(typeof host.cloud.loadHighwaySegmentsCloud!=='function')throw Error('ตรวจสอบบัญชีผิวทางล่าสุดไม่ได้ จึงยังไม่นำเข้า');
 const latest=await host.cloud.loadHighwaySegmentsCloud({kind:'pavement',sectionId});
 if(!Array.isArray(latest?.segments))throw Error('ตรวจสอบบัญชีผิวทางล่าสุดไม่ได้ จึงยังไม่นำเข้า');
 for(const entry of rows)(0,host.pavementCsv.assertNoLegacyPavementOverlap)(entry.normalized,latest.segments);
}
const needsRowDecimal=record=>[record?.km_start_m,record?.km_end_m].some(value=>value!=null&&!Number.isInteger(Number(value)));
async function requireRowLedgerShape(insertOnly=false,decimal=false){
 if(!host.cloudMode||!host.online||highwayState.isSyntheticFallback||typeof host.cloud.loadHighwaySegmentsCloud!=='function')
  throw Error('กรุณาเชื่อมต่อฐานข้อมูลก่อนบันทึกบัญชีเขตทาง');
 const connection=rowConnection(), result=await host.cloud.loadHighwaySegmentsCloud({kind:'row'});
 if(connection!==rowConnection()||result?.kind!=='row'||result.section_id!==null||!Array.isArray(result.segments)||
    result.row_ledger_columns_v2!==true||(insertOnly&&result.row_ledger_insert_only_v1!==true))
  throw Error('ฐานข้อมูลบัญชีเขตทางยังไม่รองรับรุ่นนี้ กรุณาโหลดใหม่ก่อนบันทึก');
 if(decimal&&result.row_decimal_station_v1!==true)throw Error('ฐานข้อมูลบัญชีเขตทางยังไม่รองรับทศนิยมของหลัก กม. จึงยังไม่บันทึก');
 return result;
}
async function pnPublicCsvRequest(action,payload,rowEditSnapshot=null){
 const sections=highwayState.registryData?.sections??[];
 if(action==='review'){
  const dataset=payload?.dataset||(payload?.kind==='row'?'row':'pavement');
  if(payload?.kind==='csv'||(payload?.csv&&!payload?.action)){
   if(dataset==='row'&&deferredRowReads()&&!await ensureDeferredRow(true))
    throw Error('ยังไม่สามารถตรวจบัญชีเขตทางล่าสุด กรุณาลองใหม่');
   const sec=sections.find(s=>String(s.id)===String(payload.sectionId));
   if(!sec)throw Error('ไม่พบตอนควบคุมที่เลือก');
   if(dataset==='pavement'&&(0, host.isPavementExchangeCsv)(payload.csv)){
    const {rows,reviewRows}=await planPnModernPavementCsv(payload,sec);
    if(!rows.length)return {rows:reviewRows};
    const excludedConflicts=reviewRows.filter(row=>row.status==='conflict');
    const reviewToken='OPEN-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
    pendingOpenLedgerReviews.set(reviewToken,{mode:'csv',kind:'pavement_xml',modernPavement:true,
     fileName:payload.fileName||'import.csv',sectionId:String(sec.id),csvRequest:{...payload},rows,excludedConflicts});
    return {reviewToken,rows:reviewRows.filter(row=>row.status!=='conflict'),excludedConflicts};
   }
   if(dataset==='row')throw Error('กรุณาใช้หน้าตรวจ CSV เขตทางเพื่อดูตัวอย่างและตรวจข้อมูลก่อนนำเข้า');
   const lines=String(payload.csv||'').replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim());
   if(lines.length<2)throw Error('ไฟล์ CSV ไม่มีแถวข้อมูล');
   const headers=splitCsvLine(lines[0]).map(h=>h.toLowerCase());
   if(dataset==='pavement'&&new Set(headers).size!==headers.length)throw Error('หัวตาราง CSV บัญชีผิวทางซ้ำ กรุณาตรวจชื่อคอลัมน์');
   const parsedRows=[],reviewRows=[];
   for(let i=1;i<lines.length;i++){
    const cols=splitCsvLine(lines[i]);
    const rec=Object.fromEntries(headers.map((h,idx)=>[h,cols[idx]??'']));
    if(dataset==='pavement'&&['road_type','roadtype','ประเภททาง','road_form','roadform','ลักษณะทาง'].some(h=>rec[h]?.trim()&&rec[h].trim()!=='-'))
     throw Error('ไฟล์นี้ระบุประเภททาง กรุณาใช้แม่แบบ CSV บัญชีผิวทางจากหน้าส่งออกเพื่อไม่ให้เขียนทับแถวผิดประเภท');
    const kmStartM=(0, host.parseKmMetresStrict)(rec.km_start_m||rec.km_start||rec['เริ่ม']);
    const kmEndM=(0, host.parseKmMetresStrict)(rec.km_end_m||rec.km_end||rec['สิ้นสุด']);
    const side=String(rec.side||rec.direction||'both').trim()||'both';
    if(dataset==='pavement')(0,host.pavementCsv.assertAggregatePavementCsvSide)(rec);
    const norm=payload.kind==='row'
     ?{section_id:String(sec.id),side,km_start_m:kmStartM,km_end_m:kmEndM,row_width_left_m:rec.row_width_left_m||null,row_width_right_m:rec.row_width_right_m||null,row_width_m:rec.row_width_m||null,legal_reference:rec.legal_reference||null}
     :{section_id:String(sec.id),lane:rec.lane||'all',surface_type:rec.surface_type||rec.surface||'AC.',width_m:rec.width_m||null,km_start_m:kmStartM,km_end_m:kmEndM};
    parsedRows.push({row_no:i,raw:rec,normalized:norm,errors:[],warnings:[]});
    reviewRows.push({status:'new',label:'แถว '+i,changes:[{field:'km',label:'ช่วง กม.',before:null,after:(rec.km_start||kmStartM)+' – '+(rec.km_end||kmEndM)}]});
   }
   if(dataset==='pavement')await verifyPnLegacyPavementOverlap(String(sec.id),parsedRows);
   const reviewToken='OPEN-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
   pendingOpenLedgerReviews.set(reviewToken,{mode:'csv',kind:payload.kind==='row'?'row_csv':'pavement_xml',fileName:payload.fileName||'import.csv',sectionId:String(sec.id),rows:parsedRows});
   return {reviewToken,rows:reviewRows};
  }
  const sec=sections.find(s=>String(s.id)===String(payload?.sectionId));
  if(!sec)throw Error('ไม่พบตอนควบคุมที่เลือก');
  if(dataset==='row'&&deferredRowReads()&&rowStatus()!=='ready')throw Error('ยังไม่สามารถตรวจบัญชีเขตทางล่าสุด กรุณาลองใหม่');
  if(dataset==='pavement'&&!await ensurePavementForEdit())throw Error('ยังไม่สามารถโหลดบัญชีผิวทางล่าสุด กรุณาลองใหม่');
  const list=dataset==='row'?(highwayState.rowSegments??[]):(highwayState.pavementSegments??[]);
  let seg=payload?.segmentId?list.find(x=>String(x.id)===String(payload.segmentId)):null;
  const editingRow=dataset==='row'&&Boolean(payload?.segmentId);
  const loadEdit=payload?.action==='load';
  if(editingRow&&loadEdit&&rowEditCasSupported()){
   const connection=rowConnection(),result=await host.cloud.loadHighwaySegmentsCloud({kind:'row',sectionId:String(sec.id)});
   if(connection!==rowConnection()||!host.online||result?.kind!=='row'||result.section_id!==String(sec.id)||
      !Array.isArray(result.segments)||result.segments.some(r=>String(r.section_id??r.sectionId)!==String(sec.id)))
    throw Error('ยังไม่สามารถตรวจบัญชีเขตทางล่าสุด กรุณาเปิดแก้ไขใหม่');
   seg=result.segments.find(r=>String(r.id)===String(payload.segmentId)&&(r.is_active??r.isActive)!==false);
   if(!seg)throw Error('ไม่พบรายการเขตทาง กรุณาเปิดแก้ไขใหม่');
   const version=result.row_ledger_edit_cas_v1===true?(seg.row_edit_version_v1??null):null;
   if(version!==null&&(typeof version!=='string'||!/^[a-f0-9]{64}$/.test(version)))throw Error('ตรวจรุ่นบัญชีเขตทางไม่ได้ กรุณาเปิดแก้ไขใหม่');
   rowEditSnapshot={id:String(seg.id),sectionId:String(sec.id),connection,version,segment:seg};
  }else if(editingRow&&loadEdit&&seg){
   rowEditSnapshot={id:String(seg.id),sectionId:String(sec.id),connection:rowConnection(),version:null,segment:seg};
  }else if(editingRow&&payload?.action==='review'){
   if(!rowEditSnapshot||rowEditSnapshot.id!==String(payload.segmentId)||rowEditSnapshot.sectionId!==String(sec.id)||rowEditSnapshot.connection!==rowConnection())
    throw Error('รายการเขตทางเปลี่ยนหรือยังไม่ได้โหลดรุ่นล่าสุด กรุณาเปิดแก้ไขใหม่');
   seg=rowEditSnapshot.segment;
  }
  const bounds={km_start_m:Number(sec.kmStartM??sec.km_start_m??0),km_end_m:Number(sec.kmEndM??sec.km_end_m??0)};
  if(payload?.action==='form-load'||payload?.action==='load'){
   const fields={};
   for(const [k] of host.PN_PAVEMENT_FORM_FIELDS)fields[k]=readSegVal(seg,k);
   if(!seg){
    fields.km_start_m=bounds.km_start_m;
    fields.km_end_m=bounds.km_end_m;
    fields.province_name=sec.provinceName??sec.province_name??'ปัตตานี';
    fields.amphoe_name=sec.amphoeName??sec.amphoe_name??'';
    fields.tambon_name=sec.tambonName??sec.tambon_name??'';
   }
   fields.lane_details=readSegVal(seg,'lane_details')??[];
   const values=dataset==='row'?{
    km_start_m:{label:'กม. เริ่มต้น (ม.)',value:readSegVal(seg,'km_start_m'),kind:'int'},
    km_end_m:{label:'กม. สิ้นสุด (ม.)',value:readSegVal(seg,'km_end_m'),kind:'int'},
    row_width_left_m:{label:'เขตทางซ้าย (ม.)',value:readSegVal(seg,'row_width_left_m'),kind:'num'},
    row_width_right_m:{label:'เขตทางขวา (ม.)',value:readSegVal(seg,'row_width_right_m'),kind:'num'},
    row_width_m:{label:'ความกว้างเขตทางทั้งหมด (ม.)',value:readSegVal(seg,'row_width_m'),kind:'num'}
   }:{
    km_start_m:{label:'กม. เริ่มต้น (ม.)',value:fields.km_start_m,kind:'int'},
    km_end_m:{label:'กม. สิ้นสุด (ม.)',value:fields.km_end_m,kind:'int'},
    side:{label:'ฝั่งทาง (both/left/right)',value:readSegVal(seg,'side')||'both',kind:'required'},
    lane:{label:'ช่องจราจร',value:readSegVal(seg,'lane')||'all',kind:'text'},
    surface_type:{label:'ชนิดผิวทาง',value:fields.surface_type,kind:'required'},
    width_m:{label:'ความกว้างผิวทางรวม (ม.)',value:fields.width_m,kind:'num'},
    note:{label:'หมายเหตุ',value:fields.note,kind:'text'}
   };
   return {manualRecord:{segmentId:String(payload?.segmentId??''),sectionId:String(sec.id),preserveGeometry:Boolean(seg?.geometry||seg?.hasGeometry),expected:seg?String(seg.updatedAt??seg.updated_at??seg.id):'new',bounds,fields,values,rowEditSnapshot:editingRow?rowEditSnapshot:null}};
  }
  if(payload?.action==='form-remove'){
   const reviewToken='OPEN-DEL-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
   pendingOpenLedgerReviews.set(reviewToken,{mode:'remove',dataset,sectionId:String(sec.id),segmentId:String(payload.segmentId)});
   return {reviewToken,rows:[{status:'changed',label:'ลบรายการ',changes:[{field:'is_active',label:'สถานะ',before:'ใช้งาน',after:'นำออกจากบัญชี'}]}]};
  }
  const nextVals=payload?.patch?.values??payload?.patch??{};
  const insertOnly=dataset==='row'&&payload.insertOnly===true;
  if(insertOnly){
   const a=Number(nextVals.km_start_m),b=Number(nextVals.km_end_m);
   if(!(host.pnRowChainage.parse(a)!==null&&host.pnRowChainage.parse(b)!==null&&a>=bounds.km_start_m&&b<=bounds.km_end_m&&a<b))
    throw Error('ช่วง กม. ไม่ถูกต้องหรืออยู่นอกตอนควบคุมที่เลือก');
  }
  const changes=[];
  for(const [k,v] of Object.entries(nextVals)){
   if(k==='lane_details')continue;
   const prev=readSegVal(seg,k);
   if(String(prev??'')!==String(v??''))changes.push({field:k,label:k,before:prev,after:v});
  }
  if(!changes.length)changes.push({field:'surface_type',label:'ข้อมูลช่วงทาง',before:null,after:nextVals.surface_type||nextVals.side||'บันทึกข้อมูล'});
  const reviewToken='OPEN-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  pendingOpenLedgerReviews.set(reviewToken,{mode:'manual',dataset,sectionId:String(sec.id),segmentId:String(payload?.segmentId??''),values:nextVals,seg,insertOnly,rowEditSnapshot:editingRow?rowEditSnapshot:null});
  return {reviewToken,rows:[{status:seg?'changed':'new',label:seg?'แก้ไขช่วงทาง':'เพิ่มช่วงทางใหม่',changes}]};
 }
 if(action==='confirm'){
  const entry=pendingOpenLedgerReviews.get(payload?.reviewToken);
  if(!entry)throw Error('ไม่พบรายการตรวจข้อมูล กรุณากดตรวจข้อมูลใหม่อีกครั้ง');
  pendingOpenLedgerReviews.delete(payload.reviewToken);
  if(entry.modernPavement){
   const sec=sections.find(s=>String(s.id)===entry.sectionId);
   if(!sec)throw Error('ไม่พบตอนควบคุมที่เลือก');
   const latest=await planPnModernPavementCsv(entry.csvRequest,sec);
   if(JSON.stringify(latest.reviewRows.filter(row=>row.status==='conflict'))!==JSON.stringify(entry.excludedConflicts)||JSON.stringify(latest.rows)!==JSON.stringify(entry.rows))
    throw Error('ข้อมูลเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจใหม่ก่อนบันทึก');
   if(typeof host.cloud.stageHighwayImportCloud!=='function'||typeof host.cloud.commitHighwayImportCloud!=='function')
    throw Error('ไม่พบระบบบันทึกชุดนำเข้า');
  }
  if(entry.mode==='csv'&&entry.kind==='pavement_xml'&&!entry.modernPavement)await verifyPnLegacyPavementOverlap(entry.sectionId,entry.rows);
  if(entry.mode==='remove'){
   if(host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.toggleHighwayActiveCloud==='function'){
    await host.cloud.toggleHighwayActiveCloud(entry.dataset==='row'?'row':'pavement',entry.segmentId,false);
   }
   if(entry.dataset==='row')highwayState.rowSegments=(highwayState.rowSegments??[]).filter(x=>String(x.id)!==entry.segmentId);
   else highwayState.pavementSegments=(highwayState.pavementSegments??[]).filter(x=>String(x.id)!==entry.segmentId);
   (0, host.render)();
   return {status:'saved',committed:1};
  }
  const pick=(k,fallback=null)=>Object.hasOwn(entry.values??{},k)?entry.values[k]:(readSegVal(entry.seg,k)??fallback);
  const manualNorm=entry.dataset==='row'?{
   ...(entry.segmentId?{id:entry.segmentId}:{}),
   section_id:entry.sectionId,
   ...(entry.insertOnly?{insert_only:true}:{}),
   ...(entry.rowEditSnapshot?.version?{expected_row_edit_version_v1:entry.rowEditSnapshot.version}:{}),
   km_start_m:Number(pick('km_start_m')),
   km_end_m:Number(pick('km_end_m')),
   row_width_left_m:pick('row_width_left_m'),
   row_width_right_m:pick('row_width_right_m')
  }:{
   ...(entry.segmentId?{id:entry.segmentId}:{}),
   section_id:entry.sectionId,
   side:pick('side','both')||'both',
   lane:pick('lane','all')||'all',
   surface_type:pick('surface_type','AC.')||'AC.',
   width_m:pick('width_m'),
   km_start_m:Number(pick('km_start_m')),
   km_end_m:Number(pick('km_end_m')),
   lanes_left:pick('lanes_left'),
   lanes_right:pick('lanes_right'),
   lane_details:pick('lane_details',[]),
   median_type:pick('median_type'),
   median_width_m:pick('median_width_m'),
   eq:pick('eq'),
   mission:pick('mission'),
   road_type:pick('road_type'),
   road_form:pick('road_form'),
   province_name:pick('province_name'),
   amphoe_name:pick('amphoe_name'),
   tambon_name:pick('tambon_name'),
   note:pick('note')
  };
  if(entry.mode==='manual'&&entry.dataset==='row'){
   if(entry.rowEditSnapshot&&entry.rowEditSnapshot.connection!==rowConnection())
    throw Error('รายการเขตทางเปลี่ยน กรุณาเปิดแก้ไขใหม่');
   const shape=await requireRowLedgerShape(entry.insertOnly,needsRowDecimal(manualNorm));
   if(entry.rowEditSnapshot?.version&&shape.row_ledger_edit_cas_v1!==true)
    throw Error('ยังไม่สามารถยืนยันรุ่นบัญชีเขตทาง กรุณาเปิดแก้ไขใหม่');
   if(typeof host.cloud.upsertHighwayRowCloud!=='function')throw Error('ระบบบันทึกบัญชีเขตทางยังไม่พร้อม');
  }
  const rows=entry.mode==='csv'?entry.rows:[{row_no:1,raw:entry.values,normalized:manualNorm,errors:[],warnings:[]}];
  const kind=entry.mode==='csv'?entry.kind:(entry.dataset==='row'?'row_csv':'pavement_xml');
  if(host.cloudMode&&host.online&&!highwayState.isSyntheticFallback){
   if(entry.mode==='manual'&&entry.dataset==='row'&&typeof host.cloud.upsertHighwayRowCloud==='function'){
    const result=await host.cloud.upsertHighwayRowCloud(manualNorm);
    const saved=result?.segment;
    if(!saved?.id||saved.section_id!==manualNorm.section_id||host.pnRowChainage.parse(saved.km_start_m)!==manualNorm.km_start_m||
       host.pnRowChainage.parse(saved.km_end_m)!==manualNorm.km_end_m||(entry.insertOnly?result.updated!==false:saved.id!==entry.segmentId||result.updated!==true))
     throw Error('ยังยืนยันผลบันทึกเขตทางไม่ได้ กรุณาโหลดบัญชีล่าสุดก่อนลองใหม่');
   }else if(entry.mode==='manual'&&entry.dataset!=='row'&&typeof host.cloud.upsertHighwayPavementCloud==='function'){
    await host.cloud.upsertHighwayPavementCloud(manualNorm);
   }else if(typeof host.cloud.stageHighwayImportCloud==='function'){
    const fileName=entry.fileName||('open-'+kind+'-'+Date.now()+'.json');
    const fileSha256=await sha256Hex(JSON.stringify({kind,fileName,rows,ts:Date.now()}));
    const staged=await host.cloud.stageHighwayImportCloud({kind,file_name:fileName,file_sha256:fileSha256,rows});
    const batchId=staged?.batch?.id||staged?.batch_id||staged?.id;
    if(!batchId)throw Error('ไม่สามารถสร้างชุดนำเข้าข้อมูลได้');
    const committed=await host.cloud.commitHighwayImportCloud(batchId);
    if(entry.mode==='csv'){
     const count=Number(committed?.committed),skipped=Number(committed?.skipped);
     if(!Number.isInteger(count)||count<0||!Number.isInteger(skipped)||skipped<0)
      throw Error('ตรวจสอบจำนวนรายการที่บันทึกไม่ได้ กรุณาโหลดทะเบียนใหม่ก่อนดำเนินการอีกครั้ง');
     if(count===0){
      const batch=typeof host.cloud.loadHighwayImportBatchCloud==='function'?await host.cloud.loadHighwayImportBatchCloud(batchId):null;
      const reason=batch?.rows?.find(r=>Array.isArray(r.errors)&&r.errors.length)?.errors?.[0];
      throw Error(reason||'ไม่มีรายการจาก CSV ที่บันทึกสำเร็จ กรุณาตรวจข้อมูลล่าสุด');
     }
     return {status:'saved',committed:count,skipped:skipped+(entry.excludedConflicts?.length||0)};
    }
    if(committed&&Number(committed.committed||0)===0&&Number(committed.skipped||0)>0){
     const detail=typeof host.cloud.loadHighwayImportBatchCloud==='function'?await host.cloud.loadHighwayImportBatchCloud(batchId):null;
     const firstErr=detail?.rows?.find(r=>Array.isArray(r.errors)&&r.errors.length)?.errors?.[0];
     throw Error(firstErr||'ไม่สามารถบันทึกข้อมูลลงฐานข้อมูลได้ (พบข้อมูลซ้ำซ้อนหรือไม่ถูกต้อง)');
    }
   }
  }else{
   if(entry.mode==='csv')throw Error('ยังไม่เชื่อมต่อฐานข้อมูล จึงยังไม่ได้บันทึกข้อมูลนำเข้า');
   const list=entry.dataset==='row'?(highwayState.rowSegments??=[]):(highwayState.pavementSegments??=[]);
   for(const r of rows){
    const n=r.normalized;
    if(entry.seg)Object.assign(entry.seg,n,{kmStartM:n.km_start_m,kmEndM:n.km_end_m,surfaceType:n.surface_type,widthM:n.width_m});
    else list.unshift({id:'LOCAL-SEG-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),...n,kmStartM:n.km_start_m,kmEndM:n.km_end_m,surfaceType:n.surface_type,widthM:n.width_m,isActive:true});
   }
  }
  if(entry.mode==='csv')throw Error('ไม่พบระบบบันทึกชุดนำเข้า');
  return {status:'saved',committed:rows.length};
 }
 throw Error('ไม่รองรับคำสั่ง '+action);
}
const renderLedgerEditRemove=()=>`<button type="button" class="btn danger" data-ledger-edit-remove disabled>${(0, host.miniIcon)("delete")}ลบ</button>`;
async function removeLedgerFromEdit(opener,scope,record){
 const dialog=opener.closest('dialog'),pavement=scope.dataset==='pavement',noun=pavement?'บัญชีผิวทาง':'บัญชีเขตทาง';
 if(!record?.expected||!scope.sectionId||!scope.segmentId||!dialog?.open)return;
 const isOpen=()=>dialog.open&&opener.isConnected;
 const session=(0, host.makeLedgerSaveSession)(pnPublicCsvRequest);
 try{
  const result=await session.preview({...scope,action:'form-remove',patch:{expected:record.expected}});
  if(!isOpen())return;
  if(!result?.canConfirm)throw Error('ไม่สามารถลบได้ กรุณาเปิดรายการล่าสุดแล้วลองใหม่');
  const start=record.fields?.km_start_m??record.values?.km_start_m?.value,end=record.fields?.km_end_m??record.values?.km_end_m?.value;
  const label=start!=null&&end!=null?'ช่วง กม. '+(0, host.formatKmPlusFromMetres)(start)+' – '+(0, host.formatKmPlusFromMetres)(end):'ช่วงทางที่เปิดแก้ไข';
  const confirmed=await (0, host.askActionConfirmation)(dialog,{kind:'ledger-delete',title:'ยืนยันลบออกจาก'+noun,message:'<p>'+(0, host.esc)(label)+' จะไม่แสดงใน'+noun+'หรือแผนที่ แต่ยังเก็บข้อมูลและประวัติไว้</p>',confirmText:'ยืนยันลบ',danger:true,opener});
  if(!confirmed||!isOpen())return;
  const saved=await session.confirm(result.id);
  if(saved?.status!=='saved')throw Error('ข้อมูลเปลี่ยนระหว่างตรวจ กรุณาเปิดรายการล่าสุดแล้วลองใหม่');
  if(isOpen())dialog.close();
  (0, host.toast)('นำช่วงออกจาก'+noun+'แล้ว');
  await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
 }finally{session.clear();}
}
function pnPavementDialogs(){
 return (0, host.createPnPavementDialogs)({getView:()=>host.view,getHighwayState:()=>highwayState,loadHighwayRegistry,refreshHighwayPavementSection,modal: host.modal,esc: host.esc,$: host.$,toast: host.toast,
  pnPublicCsvRequest,makeLedgerSaveSession: host.makeLedgerSaveSession,renderCsvReviewPanel: host.renderCsvReviewPanel,withButtonLock: host.withButtonLock,renderLedgerEditRemove,removeLedgerFromEdit,
  formatControlSectionOption: host.formatControlSectionOption,renderModalAction: host.renderModalAction,mountNativeSmartChoice:host.mountNativeSmartChoice});
}
function openPnRowArchiveDialog(row){
 if(highwayState.isSyntheticFallback||row?.isReadOnlySample||!row?.id||!row?.sectionId)return;
 const scope={kind:'manual',dataset:'row',sectionId:String(row.sectionId),segmentId:String(row.id)};
 const title=[row.routeCode&&`ทล. ${row.routeCode}`,row.sectionCode&&`ตอน ${row.sectionCode}`,`กม. ${row.kmStartLabel}–${row.kmEndLabel}`].filter(Boolean).join(' · ');
 (0, host.modal)('ลบรายการเขตทาง',`<section id="pn-row-archive">
  <p><strong>${(0, host.esc)(title)}</strong></p><p>ช่วงนี้จะถูกนำออกจากตารางและแผนที่ แต่ยังเก็บข้อมูลกับประวัติไว้</p>
  <p role="alert" data-row-archive-error></p><div data-row-archive-panel></div>
  <div class="dialog-actions record-actions">${host.renderModalAction('cancel',{hook:'data-row-archive-cancel'})}</div>
 </section>`);
 const archiveRoot=(0, host.$)('#pn-row-archive');if(!archiveRoot)return;
 const panel=archiveRoot.querySelector('[data-row-archive-panel]'),error=archiveRoot.querySelector('[data-row-archive-error]'),dialog=archiveRoot.closest('dialog');
 const session=(0, host.makeLedgerSaveSession)(pnPublicCsvRequest);
 archiveRoot.querySelector('[data-row-archive-cancel]').onclick=()=>{session.clear();dialog.close();};
 void (async()=>{
  try{
   const source=await pnPublicCsvRequest('review',{...scope,action:'form-load'});
   if(!archiveRoot.isConnected||!dialog.open)return;
   const current=source.manualRecord;
   if(!current?.expected||current.segmentId!==scope.segmentId||current.sectionId!==scope.sectionId)
    throw Error(source.rows?.[0]?.reason||'ไม่พบช่วงเขตทางที่เลือก');
   const state=await session.preview({...scope,action:'form-remove',patch:{expected:current.expected}});
   if(!archiveRoot.isConnected||!dialog.open||!state)return;
   panel.innerHTML=(0, host.renderCsvReviewPanel)({rows:state.review.rows,manual:true,allowConfirm:state.canConfirm});
   const confirm=panel.querySelector('[data-hw-action="confirm-csv-review"]');
   if(confirm){confirm.textContent='ยืนยันลบออกจากบัญชี';confirm.classList.add('danger');
    confirm.onclick=()=>(0, host.withButtonLock)(confirm,async()=>{
     const outcome=await session.confirm(state.id);
     if(outcome?.status!=='saved'){panel.replaceChildren();throw Error('ข้อมูลเปลี่ยนหลังตรวจ กรุณาเปิดช่วงล่าสุดแล้วตรวจใหม่');}
     dialog.close();(0, host.toast)('นำช่วงออกจากบัญชีเขตทางแล้ว ประวัติยังอยู่');
     await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
    },e=>{if(archiveRoot.isConnected&&dialog.open)error.textContent=e.message;});
   }
  }catch(err){if(archiveRoot.isConnected&&dialog.open)error.textContent=err.message;}
 })();
}
function ledgerManualCard(legend, content){
 return `<fieldset class="pn-manual-card"><legend>${(0, host.esc)(legend)}</legend>${content}</fieldset>`;
}

// Open-access manual entry on /highways.
async function openPnPublicManualDialog(selectedSegment=null, selectedDataset=null){
  const state=highwayState;
 if(state.loading)await loadHighwayRegistry({silent:true});
 if(host.view!=='highways')return;
 if(state.isSyntheticFallback){(0, host.toast)('ยังไม่สามารถโหลดช่วงทางจากทะเบียนจริงได้',true);return;}
 const sections=(state.registryData?.sections??[]).filter(s=>s.is_active!==false&&s.isActive!==false);
 const routes=state.registryData?.routes??[];
 const activeTab=selectedDataset??(state.tab==='row'?'row':'pavement');
 if(activeTab==='pavement'&&!await ensurePavementForEdit()){(0,host.toast)('ยังไม่สามารถโหลดบัญชีผิวทางล่าสุด กรุณาลองใหม่',true);return;}
 if(host.view!=='highways')return;
 const startSection=String(selectedSegment?.sectionId ?? (activeTab==='row'?state.rowFilters:state.pavementFilters)?.sectionId ?? '');
 const rowEdit=activeTab==='row'&&Boolean(selectedSegment?.id)&&sections.some(s=>String(s.id)===startSection);
 const sectionChoices=sections.map(s=>{
  const r=routes.find(x=>String(x.id)===String(s.routeId??s.route_id));
  return '<option value="'+(0, host.esc)(s.id)+'">'+(0, host.esc)((0, host.formatControlSectionOption)(s,r?.routeCode??r?.route_code))+'</option>';
 }).join('');
 (0, host.modal)(rowEdit?'แก้ไขบัญชีเขตทาง':'กรอกข้อมูลช่วงทาง',`<form id="pn-manual-form">
 ${ledgerManualCard(rowEdit?'ตอนควบคุมและช่วง กม.':'เลือกช่วงทาง',`<div class="${rowEdit?'pn-manual-single':'form-grid'}">
  <label class="field" ${rowEdit?'hidden':''}>ชุดข้อมูล<select name="dataset"><option value="pavement">บัญชีผิวทาง</option><option value="row">บัญชีเขตทาง</option></select></label>
  <label class="field">ตอนควบคุม<select name="sectionId" ${rowEdit?'disabled':''}><option value="">เลือกตอนควบคุม</option>${sectionChoices}</select></label>
  <label class="field" ${rowEdit?'hidden':''}>ช่วงทาง<select name="segmentId"><option value="">เลือกช่วงทาง</option></select></label>
 </div>${rowEdit?'<div class="form-grid pn-manual-stations" data-manual-stations></div>':''}`)}
 <p class="hint">เว้นช่องว่างเพื่อคงค่าเดิม ตรวจค่าก่อนยืนยันบันทึก</p>
 <p role="status" data-manual-status></p>
 <p role="alert" data-manual-error></p>
 <div class="pn-manual-groups" data-manual-fields></div>
 <div data-manual-review></div>
 <div class="actions ledger-edit-actions">${rowEdit?renderLedgerEditRemove():''}<button type="button" class="btn" data-close>ปิด</button><button type="button" class="btn primary" data-manual-prepare disabled>${rowEdit?'บันทึก':'ตรวจค่าที่แก้'}</button></div>
 </form>`);
 const form=(0, host.$)('#pn-manual-form');if(!form)return;
 form.querySelector('[data-close]').onclick=()=>{if(form.getAttribute('aria-busy')!=='true')form.closest('dialog')?.close();};
 const els=form.elements,status=form.querySelector('[data-manual-status]'),error=form.querySelector('[data-manual-error]');
 const fields=form.querySelector('[data-manual-fields]'),stations=form.querySelector('[data-manual-stations]'),panel=form.querySelector('[data-manual-review]'),prepare=form.querySelector('[data-manual-prepare]');
 const remove=form.querySelector('[data-ledger-edit-remove]');
 let seq=0,loaded=null,busy=false;
 const session=(0, host.makeLedgerSaveSession)((phase,payload)=>pnPublicCsvRequest(phase,payload,loaded?.rowEditSnapshot));
 if(remove)remove.onclick=()=>(0, host.withButtonLock)(remove,async()=>{if(busy||!loaded)return;setBusy(true);try{await removeLedgerFromEdit(remove,ownScope(),loaded);}finally{if(form.isConnected){setBusy(false);remove.focus({preventScroll:true});}}},e=>{error.textContent=e.message;});
 const ownScope=()=>({kind:'manual',dataset:els.dataset.value,sectionId:els.sectionId.value,segmentId:els.segmentId.value});
 const noValue=v=>v==null?'':String(v);
 function resetReview(){session.clear();panel.replaceChildren();error.textContent='';}
 function syncSegment(){
  const {dataset,sectionId}=ownScope(),list=dataset==='row'?state.rowSegments:state.pavementSegments;
  const matches=(list??[]).filter(x=>String(x.sectionId??x.section_id)===sectionId&&x.is_active!==false&&x.isActive!==false);
  const km=host.pnRowChainage.format;
  els.segmentId.innerHTML='<option value="">เลือกช่วงทาง</option>'+matches.map(x=>'<option value="'+(0, host.esc)(x.id)+'">'+
   (0, host.esc)(km(x.kmStartM??x.km_start_m)+' – '+km(x.kmEndM??x.km_end_m)+' · '+({left:'ซ้าย',right:'ขวา',both:'ทั้งสองฝั่ง'}[x.side]??''))+'</option>').join('');
  els.segmentId.disabled=!sectionId||!matches.length;
  return matches.length;
 }
 const stationField=key=>key==='km_start_m'||key==='km_end_m';
 const stationMetres=value=>rowEdit?host.pnRowChainage.parse(value):(0,host.parseKmMetresStrict)(typeof value==='string'&&/^\d+$/.test(value)?Number(value):value);
 function renderFields(record){
  const data=record.values;
  const field=key=>{
   const row=data[key];
   const label=stationField(key)?row.label.replace(/\s*\(ม\.\)$/,''):key==='side'?'ฝั่งทาง':row.label;
   const attr=' data-manual-field="'+(0, host.esc)(key)+'"'+(key==='row_width_m'?' readonly aria-describedby="pn-row-width-note"':'');
   const value=stationField(key)&&row.value!=null?(rowEdit?host.pnRowChainage.format:(0,host.formatKmPlusFromMetres))(row.value):noValue(row.value);
   const control=key==='side'
    ? '<select'+attr+'><option value="">ไม่เปลี่ยนฝั่งทาง</option>'+Object.entries({both:'ทั้งสองฝั่ง',left:'ซ้ายทาง',right:'ขวาทาง'}).map(([v,title])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+title+'</option>').join('')+'</select>'
    : '<input'+attr+' value="'+(0, host.esc)(value)+'" '+(stationField(key)?'placeholder="เช่น 69+759"':['num','int','positive'].includes(row.kind)?'inputmode="decimal"':'')+'>';
   return '<label class="field">'+(0, host.esc)(label)+control+'</label>';
  };
  const used=new Set();
  const group=(legend,keys,columns='')=>{
   const present=keys.filter(key=>Object.hasOwn(data,key));
   present.forEach(key=>used.add(key));
   return present.length?ledgerManualCard(legend,'<div class="form-grid '+columns+'">'+present.map(field).join('')+'</div>'):'';
  };
  if(stations){
   const keys=['km_start_m','km_end_m'].filter(key=>Object.hasOwn(data,key));
   stations.innerHTML=keys.map(field).join('');
   keys.forEach(key=>used.add(key));
  }
  fields.innerHTML=(stations?'':group('ช่วง กม.',['km_start_m','km_end_m']))
   +group('ความกว้างเขตทาง',['row_width_left_m','row_width_right_m','row_width_m'],'pn-manual-widths') + (data.row_width_m?'<p id="pn-row-width-note" class="hint">เขตทางรวมคำนวณจากซ้ายและขวาเมื่อมีค่าครบ</p>':'')
   +group('รายละเอียดเพิ่มเติม',Object.keys(data).filter(key=>!used.has(key)));
 }
 const rowWidths=()=>{
  const total=form.querySelector('[data-manual-field=row_width_m]');
  if(!loaded||!total)return null;
  const keys=['row_width_left_m','row_width_right_m'];
  const before=keys.map(key=>noValue(loaded.values[key]?.value));
  const entered=keys.map(key=>form.querySelector('[data-manual-field='+key+']')?.value.trim()||'');
  const number=value=>/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)&&Number.isFinite(Number(value))?Number(value):null;
  const widths=entered.map((value,i)=>number(value||before[i]));
  const combined=widths.every(value=>value!==null)?widths[0]+widths[1]:NaN;
  const sum=Number.isFinite(combined)?String(Number(combined.toFixed(8))):'';
  total.value=sum;
 };
 async function load(display=''){
  const id=++seq,scope=ownScope();
  loaded=null;resetReview();fields.replaceChildren();stations?.replaceChildren();prepare.disabled=true;if(remove)remove.disabled=true;
  status.textContent=scope.segmentId?'กำลังโหลดค่าจากทะเบียน…':'เลือกช่วงทางที่ต้องการกรอก';
  if(!scope.segmentId)return;
  try{
   const response=await pnPublicCsvRequest('review',{...scope,action:'load'});
   if(id!==seq||!form.isConnected)return;
   const record=response.manualRecord;
   if(!record||record.segmentId!==scope.segmentId||!record.values)throw Error(response.rows?.[0]?.reason||'ไม่พบช่วงทางที่เลือก');
   loaded=record;renderFields(record);rowWidths();prepare.disabled=false;if(remove)remove.disabled=!record.expected;
   status.textContent=display?display+' · เปิดจากทะเบียนอีกครั้งแล้ว':'แสดงค่าที่บันทึกอยู่ในทะเบียน';
  }catch(e){
   if(id===seq&&form.isConnected){status.textContent=display||'';error.textContent=e.message;}
  }
 }
 function setBusy(value){
  busy=value;els.dataset.disabled=value||rowEdit;els.sectionId.disabled=value||rowEdit;
  if(value)els.segmentId.disabled=true;
  else els.segmentId.disabled=rowEdit||!els.sectionId.value||els.segmentId.options.length<2;
  form.querySelectorAll('[data-manual-field]').forEach(el=>{el.disabled=value;});
  if(remove)remove.disabled=value||!loaded?.expected;
 }
 function show(state){
  if(!state||!form.isConnected)return;
  const displayStation=value=>{
   const metres=stationMetres(value);
   return metres===null?value:(0, host.formatKmPlusFromMetres)(metres);
  };
  const rows=state.review.rows.map(row=>({...row,changes:(row.changes||[]).map(change=>stationField(change.field)
   ? {...change,label:change.field==='km_start_m'?'กม. เริ่มต้น':'กม. สิ้นสุด',before:displayStation(change.before),after:displayStation(change.after)} : change)}));
  panel.innerHTML=(0, host.renderCsvReviewPanel)({rows,manual:true,allowConfirm:state.canConfirm,showUpdatedPopup:state.showUpdatedPopup});
  panel.querySelector('[data-hw-action="confirm-csv-review"]')?.addEventListener('click',e=>(0, host.withButtonLock)(e.currentTarget,async()=>{
   setBusy(true);
   try{
    const reply=await session.confirm(state.id);
    if(!reply||!form.isConnected)return;
    if(reply.status==='needs_confirmation'){show(reply);return;}
    if(reply.status!=='saved')throw Error('ยังไม่ได้บันทึก กรุณาตรวจค่าล่าสุดก่อนยืนยัน');
    await load('บันทึกข้อมูลช่วงทางแล้ว');
    // Refresh the underlying canonical list, never inject supplement into public reads.
    await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
   }finally{if(form.isConnected)setBusy(false);}
  },e=>{error.textContent=e.message;}));
 }
 prepare.onclick=()=>(0, host.withButtonLock)(prepare,async()=>{
  if(!loaded||busy)return;
  resetReview();
  const patch={};
  for(const input of form.querySelectorAll('[data-manual-field]')){
   const key=input.dataset.manualField,previous=loaded.values[key]?.value;
   const value=input.value.trim();
   if(key==='row_width_m'||!value)continue;
   if(stationField(key)){
    const metres=stationMetres(value);
    if(metres===null)throw Error('กรุณากรอก กม. เป็นรูปแบบ 69+759 หรือจำนวนเมตร');
    if(metres!==stationMetres(previous))patch[key]=String(metres);
   }else if(value!==noValue(previous))patch[key]=value;
  }
  rowWidths();
  if(!Object.keys(patch).length){status.textContent='ยังไม่มีค่าที่เปลี่ยน';return;}
  setBusy(true);
  try{show(await session.preview({...ownScope(),action:'review',patch}));}
  finally{if(form.isConnected)setBusy(false);}
 },e=>{error.textContent=e.message;});
 form.addEventListener('submit',e=>e.preventDefault());
 let scopeSequence=0;
 function syncManualScope(selectedId=''){
  const version=++scopeSequence,scope=ownScope();
  const isRow=scope.dataset==='row',deferred=isRow?deferredRowReads():Boolean(pavementStatus());
  if(!deferred||!scope.sectionId){
   syncSegment();
   if(selectedId&&Array.from(els.segmentId.options).some(x=>x.value===selectedId))els.segmentId.value=selectedId;
   return void load();
  }
  els.segmentId.replaceChildren(new Option('เลือกช่วงทาง',''));
  void load();
  els.segmentId.disabled=true;
  const name=isRow?'เขตทาง':'ผิวทาง';
  status.textContent='กำลังโหลดบัญชี'+name+'…';
  void (isRow?ensureDeferredRow():ensurePavementForEdit()).then(ready=>{
   if(!form.isConnected||version!==scopeSequence||scope.dataset!==els.dataset.value||scope.sectionId!==els.sectionId.value)return;
   if(!ready){status.textContent='';error.textContent='ยังไม่สามารถโหลดบัญชี'+name+' กรุณาลองใหม่';return;}
   const matches=syncSegment();
   if(selectedId&&Array.from(els.segmentId.options).some(x=>x.value===selectedId))els.segmentId.value=selectedId;
   if(!matches)status.textContent='ไม่มีช่วง'+name+'ในตอนควบคุมนี้';
   else void load();
  });
 }
 els.dataset.onchange=els.sectionId.onchange=()=>syncManualScope();
 els.segmentId.onchange=()=>void load();
 form.addEventListener('input',e=>{if(!busy&&e.target.matches('[data-manual-field]')){rowWidths();resetReview();}});

 els.dataset.value=activeTab;
 if(Array.from(els.sectionId.options).some(x=>x.value===startSection))els.sectionId.value=startSection;
 if(deferredRowReads()||pavementStatus())syncManualScope(selectedSegment?.id);
 else{
  syncSegment();
  if(selectedSegment&&Array.from(els.segmentId.options).some(x=>x.value===selectedSegment.id)){
   els.segmentId.value=selectedSegment.id;
   void load();
  }
 }

}

function openPnPublicCsvDialog({rowEntry=false,sectionId:initialSectionId=''}={}){
 if((rowEntry&&highwayState.isSyntheticFallback))return;
 const activeKind=rowEntry?'row':highwayState.tab==='pavement'?'pavement':highwayState.tab==='row'?'row':'';
 const sections=(highwayState.registryData?.sections??[]).filter(s=>s.is_active!==false&&s.isActive!==false);
 const routes=(highwayState.registryData?.routes??[]).filter(r=>r.is_active!==false&&r.isActive!==false&&sections.some(s=>String(s.routeId??s.route_id)===String(r.id)));
 const options=routes.map(r=>`<option value="${(0, host.esc)(r.id)}">ทล.${(0, host.esc)(r.routeCode??r.route_code)} · ${(0, host.esc)(r.officialName??r.official_name??'')}</option>`).join('');
 const preselected=sections.find(s=>String(s.id)===String(initialSectionId||((activeKind==='pavement'?highwayState.pavementFilters:activeKind==='row'?highwayState.rowFilters:null)?.sectionId??'')));
 const kindField=`<label class="field">ชุดข้อมูล<select name="kind" ${activeKind?'disabled':''}><option value="pavement">บัญชีผิวทาง</option><option value="row" ${activeKind==='row'?'selected':''}>บัญชีเขตทาง</option></select></label>`;
 const routeField=`<label class="field">ทางหลวง<select name="routeId"><option value="">เลือกหมายเลขทางหลวง</option>${options}</select></label>`;
 const sectionField=`<label class="field" data-csv-section>ตอนควบคุม<select name="sectionId" disabled><option value="">เลือกทางหลวงก่อน</option></select></label>`;
 const addFields=()=>ledgerManualCard('ตอนควบคุมและช่วง กม.',`
   <div class="pn-manual-single">${routeField}${sectionField}</div>
   <div class="form-grid pn-manual-stations">
    <label class="field">กม. เริ่มต้น<input name="kmStart" placeholder="70+000" required></label>
    <label class="field">กม. สิ้นสุด<input name="kmEnd" placeholder="70+100" required></label>
   </div>`)
   +ledgerManualCard('ความกว้างเขตทาง',`
   <div class="form-grid pn-manual-widths">
    <label class="field">เขตทางซ้าย (ม.)<input name="leftWidth" type="number" min="0" step="any"></label>
    <label class="field">เขตทางขวา (ม.)<input name="rightWidth" type="number" min="0" step="any"></label>
    <label class="field">ความกว้างเขตทางทั้งหมด (ม.)<input data-row-add-width-total readonly aria-describedby="pn-row-width-note"></label>
   </div>`)
   +'<p id="pn-row-width-note" class="hint">เขตทางรวมคำนวณจากซ้ายและขวาเมื่อมีค่าครบ</p>';
 (0, host.modal)(rowEntry?'เพิ่มรายการเขตทาง':activeKind==='pavement'?'นำเข้าบัญชีผิวทาง':'นำเข้า CSV ผิวทางและเขตทาง',`<form id="pn-csv-form" ${rowEntry?'data-row-entry':''}>
  ${rowEntry?`<div hidden>${kindField}</div>${addFields()}`:`<div class="form-grid">${kindField}${routeField}${sectionField}
   <label class="field">ไฟล์ CSV<input name="file" type="file" accept=".csv,text/csv" required></label>
  </div>`}
  ${rowEntry&&rowMapDesktop()?'<button class="btn" type="button" data-row-map-add>จัดการแนวบนแผนที่</button>':''}
  <p role="status" data-csv-target></p>
  <p role="alert" data-csv-message></p>
  <div data-csv-review></div>
  <div class="dialog-actions pn-csv-form-actions ${rowEntry?'actions ledger-edit-actions':''}">${host.renderModalAction('close',{hook:'data-close'})}${host.renderModalAction('confirm',{hook:'data-csv-prepare',label:rowEntry?'ตรวจรายการก่อนบันทึก':'ตรวจข้อมูลก่อนนำเข้า'})}</div>
 </form>`);
 const form=(0, host.$)('#pn-csv-form');if(!form)return;
 const mapAdd=form.querySelector('[data-row-map-add]');
 if(mapAdd)mapAdd.onclick=()=>{const id=form.elements.sectionId.value;if(id)void openRowMapOnDesktop(id,null,mapAdd);
  else (0,host.toast)('เลือกตอนควบคุมก่อนเปิดแผนที่',true);};

 const note=form.querySelector('[data-csv-message]'),panel=form.querySelector('[data-csv-review]'),prepare=form.querySelector('[data-csv-prepare]');

 const session=(0, host.makeLedgerSaveSession)(pnPublicCsvRequest);
 const clear=()=>{session.clear();panel.replaceChildren();note.textContent='';};
 const describeScope=()=>{
  const selected=sections.find(s=>String(s.id)===form.elements.sectionId.value);
  const route=routes.find(r=>String(r.id)===form.elements.routeId.value);
  if(!selected||!route||String(selected.routeId??selected.route_id)!==String(route.id))return '';
  return `ปลายทาง: ทล.${route.routeCode??route.route_code} ตอน ${selected.sectionCode??selected.section_code} · ${selected.sectionName??selected.section_name??''} (${selected.kmStartLabel??(0, host.formatKmPlusFromMetres)(selected.kmStartM??selected.km_start_m)}–${selected.kmEndLabel??(0, host.formatKmPlusFromMetres)(selected.kmEndM??selected.km_end_m)})`;
 };
 let syncRowSection;
 const filterSections=()=>{
  const next=sections.filter(s=>String(s.routeId??s.route_id)===form.elements.routeId.value);
  const control=form.elements.sectionId;
  control.replaceChildren(new Option(next.length?'เลือกตอนควบคุม':'เลือกทางหลวงก่อน',''));
  for(const s of next){
   const route=routes.find(r=>String(r.id)===form.elements.routeId.value);
   control.add(new Option((0, host.formatControlSectionOption)(s,route?.routeCode??route?.route_code),String(s.id)));
  }
  control.disabled=!next.length;
  syncRowSection?.();
 };
 const toggle=()=>{
  const scope=describeScope();
  form.querySelector('[data-csv-target]').textContent=scope;
  if(rowEntry){
   const {leftWidth,rightWidth}=form.elements;
   const known=[leftWidth,rightWidth].every(input=>input.validity.valid&&Number.isFinite(input.valueAsNumber));
   form.querySelector('[data-row-add-width-total]').value=known?String(leftWidth.valueAsNumber+rightWidth.valueAsNumber):'';
  }
  prepare.disabled=!scope||(rowEntry?(!form.elements.kmStart.value.trim()||!form.elements.kmEnd.value.trim()):!form.elements.file.files?.length);
 };
 // A Smart Choice search edits only the picker query, not the reviewed ROW draft.
 const isChoiceQuery=target=>rowEntry&&target.matches('.pn-smart-choice-input > input[type=search]');
 form.addEventListener('submit',e=>e.preventDefault());
 form.addEventListener('change',e=>{if(e.target.matches('[data-csv-accept-partial]')||isChoiceQuery(e.target))return;clear();if(e.target===form.elements.routeId)filterSections();toggle();});
 if(rowEntry)form.addEventListener('input',e=>{if(e.target.matches('input')&&!isChoiceQuery(e.target)&&form.getAttribute('aria-busy')!=='true'){clear();toggle();}});
 if(preselected)form.elements.routeId.value=String(preselected.routeId??preselected.route_id);
 filterSections();
 if(preselected)form.elements.sectionId.value=String(preselected.id);
 if(rowEntry){
  host.mountNativeSmartChoice?.(form.elements.routeId,'hw-row-add-route','ทางหลวง');
  syncRowSection=host.mountNativeSmartChoice?.(form.elements.sectionId,'hw-row-add-section','ตอนควบคุม');
 }
 form.querySelector('[data-close]').onclick=()=>{if(form.getAttribute('aria-busy')!=='true')form.closest('dialog')?.close();};
 const show=state=>{
  if(!state||!form.isConnected)return;
  if(rowEntry&&state.review.rows.some(r=>r.status==='changed'||r.status==='unchanged')){
   clear();note.textContent='ช่วงเขตทางนี้มีอยู่แล้ว กรุณาใช้ปุ่มแก้ไขในรายการเดิม';return;
  }
  const bindReview=host=>{
   const button=host.querySelector('[data-hw-action="confirm-csv-review"]');
   const skip=host.querySelector('[data-csv-accept-partial]');
   if(skip)skip.onchange=()=>{button.disabled=!skip.checked;};
   button?.addEventListener('click',()=>{if(!skip||skip.checked)confirm(state.id,host);});
  };
  if(state.showUpdatedPopup){
   let dialog=form.querySelector('dialog[data-csv-refreshed]');
   if(!dialog){
    dialog=document.createElement('dialog');
    dialog.dataset.csvRefreshed='';
    dialog.setAttribute('aria-label','ข้อมูลอัปเดตก่อนบันทึก');
    Object.assign(dialog.style,{background:'var(--bg-surface)',color:'var(--text-primary)',border:'1px solid var(--border)',borderRadius:'12px'});
    form.append(dialog);
   }
   dialog.innerHTML=(0, host.renderCsvReviewPanel)({rows:state.review.rows,excludedConflicts:state.review.excludedConflicts,omittedColumns:state.review.omittedColumns,blankWidthCount:state.review.blankWidthCount,allowConfirm:state.canConfirm,showUpdatedPopup:true})+
    host.renderModalAction('close',{hook:'data-csv-review-close',label:'กลับไปตรวจ'});
   if(!dialog.open)dialog.showModal();
   dialog.querySelector('[data-csv-review-close]').onclick=()=>dialog.close();
   bindReview(dialog);
  }else{
   panel.innerHTML=(0, host.renderCsvReviewPanel)({rows:state.review.rows,excludedConflicts:state.review.excludedConflicts,omittedColumns:state.review.omittedColumns,blankWidthCount:state.review.blankWidthCount,allowConfirm:state.canConfirm});
   bindReview(panel);
  }
 };
 async function confirm(id,reviewRoot){
  const button=reviewRoot.querySelector('[data-hw-action="confirm-csv-review"]');
  let retryReview=false,keepComparison=false;
  await (0, host.withButtonLock)(button,async()=>{
   const response=await session.confirm(id);
   if(!response||!form.isConnected)return;
   if(response.status==='needs_confirmation'){
    if(reviewRoot instanceof HTMLDialogElement)reviewRoot.close();
    show(response);return;
   }
   if(response.status!=='saved')throw Error('ยังไม่ได้บันทึก กรุณาตรวจใหม่อีกครั้ง');
   if(reviewRoot instanceof HTMLDialogElement)reviewRoot.close();
   const kind=form.elements.kind.value,sectionId=form.elements.sectionId.value;
   const summary='บันทึกลงทะเบียนแล้ว '+response.committed+' รายการ'+(response.skipped?' · ไม่บันทึก '+response.skipped+' รายการ':'');
   if(host.view==='highways'&&(kind==='pavement'||kind==='row')&&highwayState.tab===kind){
    const filters=kind==='pavement'?highwayState.pavementFilters:highwayState.rowFilters;
    if(filters)filters.sectionId=sectionId;
    if(kind==='pavement')highwayState.pavementPage=1;else highwayState.rowPage=1;
   }
   form.closest('dialog')?.close();
   (0, host.operationFeedback)('success',{title:'บันทึกสำเร็จ',detail:summary});
   const refreshed=await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
   if(!refreshed?.[kind])(0, host.operationFeedback)('success',{title:'บันทึกสำเร็จ',detail:summary+' · ตารางยังโหลดข้อมูลล่าสุดไม่สำเร็จ กรุณาโหลดหน้าใหม่ ไม่ต้องนำเข้าซ้ำ'});
  },e=>{
   retryReview=true;
   const overlap=rowCsvOverlapMessage(form.elements.kind.value,e);
   keepComparison=Boolean(overlap)&&reviewRoot instanceof HTMLDialogElement;
   if(reviewRoot instanceof HTMLDialogElement&&!keepComparison)reviewRoot.close();
   note.textContent=(overlap||e.message)+' · กดตรวจข้อมูลอีกครั้งก่อนยืนยัน';
   if(keepComparison){
    const warning=document.createElement('p');warning.className='notice';warning.setAttribute('role','alert');
    warning.textContent=note.textContent;reviewRoot.prepend(warning);
    reviewRoot.querySelector('[data-csv-review-close]')?.focus();
   }
  });
  if(retryReview){
   for(const action of form.querySelectorAll('[data-hw-action="confirm-csv-review"],[data-csv-accept-partial]'))action.disabled=true;
   if(!keepComparison)note.scrollIntoView({block:'nearest'});
  }
 }
 prepare.onclick=()=>(0, host.withButtonLock)(prepare,async()=>{
  clear();
  const els=form.elements,kind=els.kind.value,sectionId=els.sectionId.value;
  if(!sectionId||!describeScope())throw Error('กรุณาเลือกทางหลวงและตอนควบคุมในทะเบียน');
  let csv,fileName;
  if(rowEntry){
   if(!form.reportValidity())return;
   const a=host.pnRowChainage.parse(els.kmStart.value),b=host.pnRowChainage.parse(els.kmEnd.value);
   const width=el=>el.value.trim()===''?null:el.valueAsNumber;
   if(a===null||b===null)throw Error('กรุณากรอกช่วง กม. ให้ถูกต้อง');
   show(await session.preview({kind,dataset:'row',action:'review',insertOnly:true,sectionId,
    patch:{km_start_m:a,km_end_m:b,row_width_left_m:width(els.leftWidth),row_width_right_m:width(els.rightWidth)}}));
   return;
  }else{
   const file=els.file.files[0];if(!file)throw Error('กรุณาเลือกไฟล์ CSV');
   if(file.size>400000)throw Error('ไฟล์ใหญ่เกินไป กรุณาแบ่งเป็นไฟล์ย่อย');
   csv=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());fileName=file.name;
  }
  show(await session.preview({kind,sectionId,fileName,csv}));
 },e=>{note.textContent=e.message;});
 toggle();
}

const highwayState={
 get deferredRowStatus(){return rowStatus();},
 get pavementDistanceSegments(){return sameRowScope(pavementDistance?.scope,rowScope())?pavementDistance.segments:null;},
 get deferredPavementStatus(){return pavementStatus();},
 get pavementDiagramSnapshot(){return sameRowScope(pavementDiagram?.scope,rowScope())?pavementDiagram:null;},
 pavementForDiagram(sectionId){
  if(!pavementStatus()||pavementStatus()==='ready')return highwayState.pavementSegments;
  const detail=highwayState.pavementDiagramSnapshot;
  return detail?.id===String(sectionId)&&detail.status==='ready'?detail.segments:[];
 },
 get pavementForDistance(){return !pavementStatus()||pavementStatus()==='ready'?(highwayState.pavementSegments??[]):(highwayState.pavementDistanceSegments??(highwayState.pavementDiagramSnapshot?.status==='ready'?highwayState.pavementDiagramSnapshot.segments:[]));},
 tab:'search',searchDepotId:'',routesDepotId:'',sectionDepotId:'',sectionArea:{},
 mobilePane:'table',
 loading:false,
 loaded:false,
 error:'',
 isSyntheticFallback:false,
 registryData:null,
 pavementSegments:null,
 rowSegments:null,
 filters:{
  query:'',
  kmFrom:'',
  kmTo:'',
  statusFilter:'active',
  routeId:''
 },
 pavementFilters:{
  sectionId:'',
  surfaceType:'',
  side:'',
  query:''
 },
 rowFilters:{
  sectionId:'',
  side:'',
  widthMin:'',
  widthMax:'',
  query:''
 },
 selectedSectionId:'',
 selectedRouteId:'',
 selectedPavementId:'',
 selectedRowId:'',
 searchPage:1,
 routesPage:1,
 sectionTableSort:null,
 pavementTableSort:null,
 rowTableSort:null,
 sectionsPage:1,
 pavementPage:1,
 rowPage:1,
 importState:{
  kind:'pavement_xml',
  defaultSide:'both',
  defaultSectionId:'',
  sourceDatasetVersion:'',
  fileName:'',
  fileSha256:'',
  rawText:'',
  mappingOverrides:{},
  parsed:null,
  normalizedRows:[],
  summary:null,
  previewFilter:'all',
  activeBatch:null,
  activeBatchRows:[],
  blockedRowBatches:new Set(),
  batches:[],
  bundleCsvFileName:'',
  bundleCsvText:'',
  bundleCsvParsed:null,
  bundleZipFileName:'',
  bundleZipBuffer:null,
  bundleZipParsed:null,
  bundleMerged:null,
  bundleCommitResult:null,
  busy:false,
  error:''
 },
 auditDrawer:{open:false,entityKind:'all',entityId:'',title:''}
};
let highwayMapHandle=null,highwayLoadToken=0,highwayLoadPromise=null,highwayHasRegistrySnapshot=false;
function ensureHighwayRegistrySeed(){
 if(!highwayState.registryData||highwayState.isSyntheticFallback){
  highwayState.registryData={routes:[],sections:[],audit:[]};
  highwayState.excludedSampleIds=undefined;
  highwayState.pavementSegments=[];
  highwayState.rowSegments=[];
  highwayState.isSyntheticFallback=false;
 }
}
// Keep deferred receipts local to the current registry connection.
const deferredRowReads=()=>deferRowReads===true;
let pendingDeferredRow=null,rowReceipt=null,eagerRowReceipt=null,rowRegistryConnection=null,rowRegistryToken=null;
let observedRowConfig=undefined,rowConnectionEpoch=null;
function rowConnection(){
 const config=host.cloudMode&&typeof host.cloud.config==='function'?host.cloud.config():null;
 if(config!==observedRowConfig){observedRowConfig=config;rowConnectionEpoch=config==null?null:{};}
 return rowConnectionEpoch;
}
function rowScope(){
 const key=rowConnection();
 return key==null||key!==rowRegistryConnection||rowRegistryToken!==highwayLoadToken?null:{key,token:highwayLoadToken,excluded:highwayState.excludedSampleIds};
}
const sameRowScope=(a,b)=>!!a&&!!b&&a.key===b.key&&a.token===b.token&&a.excluded===b.excluded;
const rowEditCasSupported=()=>deferredRowReads()
 ?(sameRowScope(rowReceipt?.scope,rowScope())&&rowReceipt.status==='ready'&&rowReceipt.editCas===true)
 :(eagerRowReceipt?.key===rowConnection()&&eagerRowReceipt.editCas===true);
function rowStatus(){
 if(!deferredRowReads())return null;
 const now=rowScope();
 // An offline retry can invalidate the attempted token but does not replace the accepted registry.
 // Only the earlier verified same-connection snapshot may remain descriptive, never a live count.
 if(!host.online){
  const scope=rowReceipt?.scope;
  return rowReceipt?.status==='ready'&&scope.key===rowConnection()&&scope.token===rowRegistryToken&&scope.excluded===highwayState.excludedSampleIds?'cached':'offline';
 }
 if(sameRowScope(pendingDeferredRow?.scope,now))return 'loading';
 if(!sameRowScope(rowReceipt?.scope,now))return 'idle';
 return rowReceipt.status;
}
function ensureDeferredRow(refresh=false){
 if(!deferredRowReads())return Promise.resolve(false);
 const scope=rowScope();
 if(!scope||!host.cloudMode||!host.online||highwayState.isSyntheticFallback||
    typeof host.cloud.loadHighwaySegmentsCloud!=='function')return Promise.resolve(false);
 if(sameRowScope(pendingDeferredRow?.scope,scope))return pendingDeferredRow.promise;
 if(!refresh&&sameRowScope(rowReceipt?.scope,scope)&&rowReceipt.status==='ready')return Promise.resolve(true);
 const pending={scope};
 pendingDeferredRow=pending;
 pending.promise=Promise.resolve().then(()=>host.cloud.loadHighwaySegmentsCloud({kind:'row'})).then(result=>{
  if(pendingDeferredRow!==pending||!sameRowScope(rowScope(),scope))return false;
  if(result?.kind!=='row'||result.section_id!==null||!Array.isArray(result.segments))throw Error('ROW snapshot not verified');
  highwayState.rowSegments=(0, host.filterRoadnetSampleSegments)(result.segments,scope.excluded);
  rowReceipt={scope,status:'ready',editCas:result.row_ledger_edit_cas_v1===true};
  return true;
 }).catch(()=>{
  if(pendingDeferredRow===pending&&sameRowScope(rowScope(),scope))rowReceipt={scope,status:'error'};
  return false;
 }).finally(()=>{if(pendingDeferredRow===pending)pendingDeferredRow=null;});
 return pending.promise;
}

let pavementDistance=null,pavementDistanceRequest=null,pavementFull=null,pavementDiagram=null;
const pavementScope=()=>deferPavementReads&&typeof host.cloud.loadHighwayPavementDistanceCloud==='function'?rowScope():null;
function pavementStatus(){
 const scope=pavementScope();
 if(!scope)return deferPavementReads&&host.cloudMode&&typeof host.cloud.loadHighwayPavementDistanceCloud==='function'&&!highwayState.isSyntheticFallback?'idle':null;
 return sameRowScope(pavementFull?.scope,scope)?pavementFull.status:'idle';
}
function readFullPavement(scope,refresh=false){
 if(sameRowScope(pavementFull?.scope,scope)){
  if(pavementFull.status==='loading')return pavementFull.promise;
  if(!refresh&&pavementFull.status==='ready')return Promise.resolve(true);
 }
 const receipt={scope,status:'loading'};
 pavementFull=receipt;
 receipt.promise=Promise.resolve().then(()=>host.cloud.loadHighwaySegmentsCloud({kind:'pavement'})).then(data=>{
  if(pavementFull!==receipt||!sameRowScope(pavementScope(),scope))return false;
  if(data?.kind!=='pavement'||data.section_id!==null||!Array.isArray(data.segments))throw Error('Invalid complete pavement snapshot');
  highwayState.pavementSegments=(0,host.filterRoadnetSampleSegments)(data.segments,scope.excluded);
  highwayState.stalePavementSections?.clear();
  receipt.status='ready';
  return true;
 }).catch(()=>{
  if(pavementFull===receipt)receipt.status='error';
  return false;
 });
 return receipt.promise;
}
function ensurePavementForEdit(){
 if(!pavementStatus())return true;
 const scope=pavementScope();
 return Boolean(host.online&&scope)&&readFullPavement(scope);
}
function readPavementDistance(scope){
 if(sameRowScope(pavementDistanceRequest?.scope,scope))return pavementDistanceRequest.promise;
 const receipt={scope,promise:null};pavementDistanceRequest=receipt;
 receipt.promise=Promise.resolve().then(()=>host.cloud.loadHighwayPavementDistanceCloud()).then(data=>{
  if(pavementDistanceRequest!==receipt||!sameRowScope(pavementScope(),scope))return false;
  if(data?.kind!=='pavement-distance-v1'||!Array.isArray(data.segments))throw Error('Invalid pavement distance projection');
  pavementDistance={scope,segments:(0,host.filterRoadnetSampleSegments)(data.segments,scope.excluded)};
  return true;
 }).catch(()=>pavementDistanceRequest===receipt&&sameRowScope(pavementScope(),scope)&&readFullPavement(scope));
 return receipt.promise;
}
function readInitialPavement(scope){
 if(host.view!=='highways')return true;
 if(highwayState.tab==='pavement')return readFullPavement(scope,true);
 return readPavementDistance(scope);
}
async function loadAssetPavementSection(sectionId){
 const scope=pavementScope(),id=String(sectionId??'');
 if(!scope||!id||!host.online||pavementStatus()==='ready')return;
 if(pavementDiagram?.id===id&&sameRowScope(pavementDiagram.scope,scope)&&['loading','ready'].includes(pavementDiagram.status))return;
 const receipt={scope,id,status:'loading',segments:[]};
 pavementDiagram=receipt;
 try{
  const data=await host.cloud.loadHighwaySegmentsCloud({kind:'pavement',sectionId:id});
  if(pavementDiagram!==receipt||!sameRowScope(pavementScope(),scope))return;
  if(data?.kind!=='pavement'||data.section_id!==id||!Array.isArray(data.segments)
     ||data.segments.some(r=>String(r.section_id??r.sectionId??'')!==id))throw Error('Invalid scoped pavement snapshot');
  receipt.segments=(0,host.filterRoadnetSampleSegments)(data.segments,scope.excluded);
  receipt.status='ready';
 }catch{receipt.status='error';}
}
async function loadHighwayPhase2Cloud(){
 if(!(host.cloudMode&&host.online&&!highwayState.isSyntheticFallback))return;
 const token=highwayLoadToken,excluded=highwayState.excludedSampleIds;
 const stripSynthetic=rows=>(0, host.filterRoadnetSampleSegments)(rows,excluded);
 highwayState.pavementSegments=stripSynthetic(highwayState.pavementSegments);
 highwayState.rowSegments=stripSynthetic(highwayState.rowSegments);
 const useDeferred=deferredRowReads()&&!!rowScope(),pavScope=pavementScope();
 // A force refresh is not ROW intent; only the open tab or an earlier demand on this connection is.
 const wantsRow=highwayState.tab==='row'||rowReceipt?.scope.key===rowConnection();
 const readyRow=()=>useDeferred?(wantsRow?ensureDeferredRow(true):null):typeof host.cloud.loadHighwaySegmentsCloud==='function'?host.cloud.loadHighwaySegmentsCloud({kind:'row'}):null;
 const [pavRes,rowRes,batchRes]=await Promise.allSettled([
  pavScope?readInitialPavement(pavScope):typeof host.cloud.loadHighwaySegmentsCloud==='function'?host.cloud.loadHighwaySegmentsCloud({kind:'pavement'}):Promise.resolve(null),
  readyRow(),
  typeof host.cloud.loadHighwayImportBatchCloud==='function'?host.cloud.loadHighwayImportBatchCloud(null):Promise.resolve(null)
 ]);
 if(token!==highwayLoadToken||excluded!==highwayState.excludedSampleIds)return;
 if(!pavScope&&pavRes.status==='fulfilled'&&Array.isArray(pavRes.value?.segments)){highwayState.pavementSegments=stripSynthetic(pavRes.value.segments);highwayState.stalePavementSections?.clear();}
 if(!useDeferred&&rowRes.status==='fulfilled'&&Array.isArray(rowRes.value?.segments)){highwayState.rowSegments=stripSynthetic(rowRes.value.segments);eagerRowReceipt={key:rowConnection(),editCas:rowRes.value.row_ledger_edit_cas_v1===true};}
 if(batchRes.status==='fulfilled'&&Array.isArray(batchRes.value?.batches))highwayState.importState.batches=batchRes.value.batches;
 return {pavement:pavRes.status==='fulfilled'&&(pavScope?pavRes.value===true:Array.isArray(pavRes.value?.segments)),row:rowRes.status==='fulfilled'&&(useDeferred?rowRes.value===true:Array.isArray(rowRes.value?.segments))};
}
const highwayPavementRefreshTokens=new Map();
async function refreshHighwayPavementSection(sectionId){
 const id=String(sectionId??'');
 if(!id)return false;
 const serial=(highwayPavementRefreshTokens.get(id)??0)+1;
 highwayPavementRefreshTokens.set(id,serial);
 // A canonical mutation makes pending reads unreliable; never let them repopulate old caches.
 const scope=pavementScope();
 if(scope){
  pavementDistance=null;pavementDistanceRequest=null;
  if(pavementFull?.status==='loading')pavementFull=null;
  if(pavementDiagram?.id===id)pavementDiagram=null;
 }
 try{
  if(highwayLoadPromise)await highwayLoadPromise;
  if(highwayPavementRefreshTokens.get(id)!==serial)return false;
  const token=highwayLoadToken,excluded=highwayState.excludedSampleIds;
  const result=await host.cloud.loadHighwaySegmentsCloud({sectionId:id,kind:'pavement'});
  if(highwayPavementRefreshTokens.get(id)!==serial)return false;
  if(token!==highwayLoadToken||excluded!==highwayState.excludedSampleIds||!Array.isArray(result?.segments))throw Error('Scoped pavement read superseded or incomplete');
  const key=row=>String(row.sectionId??row.section_id??'');
  if(result.segments.some(row=>key(row)!==id))throw Error('Scoped pavement read returned a different control section');
  const rows=(0, host.filterRoadnetSampleSegments)(result.segments,excluded);
  if(!scope||pavementStatus()==='ready'){
   const prior=Array.isArray(highwayState.pavementSegments)?highwayState.pavementSegments:[];
   highwayState.pavementSegments=[...prior.filter(row=>key(row)!==id),...rows];
  }else if(sameRowScope(pavementScope(),scope)&&(!pavementDiagram||pavementDiagram.id===id)){
   pavementDiagram={scope,id,status:'ready',segments:rows};
  }
  highwayState.stalePavementSections?.delete(id);
  return true;
 }catch{
  if(highwayPavementRefreshTokens.get(id)===serial)(highwayState.stalePavementSections??=new Set()).add(id);
  return false;
 }finally{
  if(highwayPavementRefreshTokens.get(id)===serial&&(host.view==='highways'||host.view==='assetHistory'))(0, host.render)();
 }
}
async function loadHighwayRegistry(optionsOrForce=false){
 const opts=(optionsOrForce&&typeof optionsOrForce==='object')?optionsOrForce:{force:Boolean(optionsOrForce),silent:false};
 const force=Boolean(opts.force);
 const silent=Boolean(opts.silent);
 const renderAfter=Boolean(opts.renderAfter);
 if(highwayState.loading&&!force&&highwayLoadPromise)return highwayLoadPromise;
 const token=++highwayLoadToken;
 highwayState.loading=true;
 highwayState.error='';
 if(!silent&&host.view==='highways')(0, host.render)();
 highwayLoadPromise=(async()=>{
  try{
   if(host.cloudMode&&host.online&&typeof host.cloud.loadHighwayRegistryCloud==='function'){
    const requestedConnection=(deferredRowReads()||deferPavementReads)?rowConnection():null;
    const data=await host.cloud.loadHighwayRegistryCloud({province:null,query:null,includeInactive:true});
    if((deferredRowReads()||deferPavementReads)&&requestedConnection!==rowConnection())throw Error('ทะเบียนเปลี่ยนแหล่งข้อมูล กรุณาโหลดอีกครั้ง');
    if(token!==highwayLoadToken)return;
    if(data&&Array.isArray(data.routes)&&Array.isArray(data.sections)){
     const {registry,excluded}=(0, host.filterRoadnetSampleRegistry)(data);
     highwayState.registryData=registry;
     rowRegistryConnection=requestedConnection; rowRegistryToken=token;
     highwayState.excludedSampleIds=excluded;
     highwayState.isSyntheticFallback=false;
     highwayHasRegistrySnapshot=true;
     const refreshed=await loadHighwayPhase2Cloud();
     if(token!==highwayLoadToken)return;
     highwayState.loaded=true;
     return refreshed;
    }else{
     throw Error('ฐานข้อมูลส่งข้อมูลทะเบียนไม่สมบูรณ์');
    }
   }else{
    throw Error('ยังไม่สามารถเชื่อมต่อทะเบียนทางหลวง');
   }
   highwayState.loaded=true;
  }catch(e){
   if(token!==highwayLoadToken)return;
   highwayState.error=e.message||'โหลดทะเบียนทางหลวงไม่สำเร็จ';
   if(!highwayHasRegistrySnapshot){
    ensureHighwayRegistrySeed();
   }
   highwayState.loaded=true;
  }finally{
   if(token===highwayLoadToken){
    highwayState.loading=false;
    highwayLoadPromise=null;
    if((!silent||renderAfter)&&(host.view==='highways'||host.view==='catalog'))(0, host.render)();
   }
  }
 })();
 return highwayLoadPromise;
}
// Product map is desktop-only; ordinary ledger editing is independent.
const rowMapDesktop=()=>globalThis.matchMedia?.('(min-width:1024px) and (pointer:fine)')?.matches===true;
let rowMapReadback;
function rowMapAxis(sectionId){
 if(highwayState.tab!=='row'||highwayState.isSyntheticFallback||highwayState.deferredRowStatus!=='ready'||!rowMapDesktop())return null;
 const section=highwayState.registryData?.sections?.find(s=>s.id===sectionId);
 if(!section||(section.isActive??section.is_active)===false)return null;
 const read=(camel,snake)=>section[camel]??section[snake],shape=read('referenceGeom','reference_geom');
 const direction=read('kmDirectionStatus','km_direction_status'),sourceSystem=read('sourceSystem','source_system');
 const revision=Number(read('geometryRevision','geometry_revision')),start=Number(read('kmStartM','km_start_m')),end=Number(read('kmEndM','km_end_m'));
 const coords=shape?.coordinates;
 if(!['doh_roadnet','manual'].includes(sourceSystem)||!['ascending','reversed'].includes(direction)||
    !Number.isSafeInteger(revision)||revision<1||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=end||
    shape?.type!=='LineString'||!Array.isArray(coords)||coords.length<2||coords.length>20000||
    !coords.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90&&
     (!i||p[0]!==coords[i-1][0]||p[1]!==coords[i-1][1])))return null;
 const route=highwayState.registryData?.routes?.find(r=>r.id===read('routeId','route_id'));
 if(!route||(route.isActive??route.is_active)===false)return null;
 const line=direction==='ascending'?coords:coords.slice().reverse();
 return {sectionId,mode:'provisional-registry',direction:'ascending',registryDirection:direction,sourceSystem,revision,
  routeCode:route.routeCode??route.route_code,sectionCode:read('sectionCode','section_code'),line,rawLine:coords,
  anchors:[{km:start,index:0},{km:end,index:line.length-1}]};
}
async function openRowMapOnDesktop(sectionId,rowId,opener){
 const axis=rowMapAxis(sectionId),connection=host.cloud?.config?.();
 const current=()=>{
  const next=rowMapAxis(sectionId);
  return host.view==='highways'&&host.online&&host.cloudMode&&host.cloud?.config?.()===connection&&next&&axis&&
   next.rawLine===axis.rawLine&&next.routeCode===axis.routeCode&&next.sectionCode===axis.sectionCode&&
   next.registryDirection===axis.registryDirection&&next.sourceSystem===axis.sourceSystem&&next.revision===axis.revision&&
   next.anchors[0].km===axis.anchors[0].km&&next.anchors.at(-1).km===axis.anchors.at(-1).km;
 };
 if(!axis||!connection||!host.cloudMode||!host.online){
  (0,host.toast)('แผนที่แก้ไขต้องมีแนวทะเบียนเดิมที่ตรวจได้และเชื่อมต่อระบบ ยังเพิ่มจากแบบฟอร์มเดิมได้',true);return;
 }
 const key=rowId??'section:'+sectionId;
 const base=rowId?rowAreaRecords(sectionId).find(item=>item.id===rowId):
  {id:key,section:sectionId,start:axis.anchors[0].km,end:axis.anchors.at(-1).km,side:'both',left:null,right:null,revision:null};
 if(!base)return;
 const read=async id=>{
  if(!current())throw Error('หน้าหรือแนวทะเบียนเปลี่ยน กรุณาเปิดรายการใหม่');
  const result=await host.cloud.loadRowMapEditorV2Cloud(sectionId,id).catch(()=>{
   throw Error('ยังไม่รองรับการบันทึกแผนที่ตอนนี้ แบบฟอร์มเดิมยังใช้งานได้');
  });
  const b=result?.expected?.basis;
  if(!current()||result?.supportsRowMapEditorV2!==true||result.status!=='ready'||(id?result.row?.id!==id:result.row!==null)||
     b?.sectionId!==sectionId||b.routeCode!==axis.routeCode||b.sectionCode!==axis.sectionCode||b.sourceSystem!==axis.sourceSystem||
     b.sourceGeometryRevision!==axis.revision||b.kmDirectionStatus!==axis.registryDirection||
     b.kmStartM!==axis.anchors[0].km||b.kmEndM!==axis.anchors.at(-1).km||
     JSON.stringify(result.reference?.coordinates)!==JSON.stringify(axis.rawLine))
   throw Error('ยังไม่รองรับการบันทึกแผนที่ตอนนี้ หรือแนวทะเบียนเปลี่ยน แบบฟอร์มเดิมยังใช้งานได้');
  return id&&rowReceipt?.editCas!==true?{...result,maySave:false}:result;
 };
 try{
  let initial=await read(rowId??null);
  const [{openRowMapEditorV2},{withConfirmedRowMapFeature}]=await Promise.all([import('./row-map-editor-v2.js'),import('./row-map-readback-v2.js')]);
  if(!current()||!opener.isConnected)return;
  rowMapReadback=null;
  const formatStation=n=>Number.isFinite(n)?Math.floor(n/1000)+'+'+String(n%1000).padStart(3,'0'):'–';
   const scopeRows=id=>rowAreaRecords(id).filter(row=>Number.isFinite(row.start)&&Number.isFinite(row.end)).sort((a,b)=>a.start-b.start||a.end-b.end).map(row=>({
    value:row.id,label:'กม. '+formatStation(row.start)+'–'+formatStation(row.end)
   }));
   const sections=(highwayState.registryData?.sections??[]).flatMap(item=>{
    const id=String(item.id??'');const a=id===sectionId?axis:rowMapAxis(id);
    if(!a||(!scopeRows(id).length&&id!==sectionId))return [];
    const title=item.sectionName??item.section_name??'';
    return [{value:id,label:'ทล. '+a.routeCode+' / '+a.sectionCode+(title?' · '+title:''),aliases:[a.routeCode,a.sectionCode]}];
   }).sort((a,b)=>a.label.localeCompare(b.label,'th',{numeric:true}));
   const rowMapConfig=hwRowViewModel().config;
   openRowMapEditorV2({id:key,opener,sectionOnly:rowId==null,icon:host.miniIcon,
    longdoApiKey:rowMapConfig.features?.longdoMap===false?'':rowMapConfig.longdoApiKey,
    scopeOptions:{sections,rows:scopeRows},
    onScopeChange:(targetSection,targetRow)=>sections.some(item=>item.value===targetSection)&&scopeRows(targetSection).some(item=>item.value===targetRow)
     ?openRowMapOnDesktop(targetSection,targetRow,opener):false,
   getRows:()=>{const rows=rowAreaRecords(sectionId);return rowId?rows:[base,...rows];},
   getAxis:id=>id===sectionId&&current()?axis:null,
   readRecord:id=>{if(initial&&id===(rowId??null)&&current()){const proof=initial;initial=null;return Promise.resolve(proof);}return read(id);},
   saveRecord:(id,expected,payload)=>{
    if(!current()||(id&&rowReceipt?.editCas!==true))throw Error('ยังไม่สามารถยืนยันรุ่นบัญชีเขตทาง กรุณาเปิดแก้ไขใหม่');
    return host.cloud.saveRowMapEditorV2Cloud(sectionId,id,expected,payload);
   },
   onClose:(proof,committed)=>{
    if(!proof?.row?.id||!current())return;
    rowMapReadback={id:proof.row.id,sectionId,connection,proof,withConfirmedRowMapFeature};
    highwayState.selectedRowId=proof.row.id;
    if(committed){
     if(opener.closest('#pn-csv-form'))opener.closest('dialog')?.close();
     void loadHighwayRegistry({force:true,silent:true,renderAfter:true});
    }else (0,host.render)();
   },
   onVerifyReference:()=>(0,host.toast)('ตรวจแนวทะเบียนและหลักฐานความกว้างของตอนนี้ก่อน ขณะนี้ยังไม่เปลี่ยนแนวหรือค่าที่บันทึก',true)
  });
  return true;
 }catch(error){if(opener.isConnected)(0,host.toast)(error?.message||'ยังไม่เปิดใช้แผนที่แก้ไขสำหรับตอนนี้',true);return false;}
}
function rowAreaRecords(sectionId){
 const value=(r,camel,snake)=>r[camel]??r[snake]??null;
 const optionalNumber=v=>v==null||v===''?null:Number(v);
 return (highwayState.rowSegments??[]).filter(r=>!r.isReadOnlySample&&(r.isActive??r.is_active)!==false&&
   String(value(r,'sectionId','section_id'))===sectionId).map(r=>({
    id:String(r.id),section:sectionId,start:optionalNumber(value(r,'kmStartM','km_start_m')),
    end:optionalNumber(value(r,'kmEndM','km_end_m')),side:r.side,
    left:optionalNumber(value(r,'rowWidthLeftM','row_width_left_m')),
    right:optionalNumber(value(r,'rowWidthRightM','row_width_right_m')),
    revision:[value(r,'geometryRevision','geometry_revision'),value(r,'updatedAt','updated_at')]
   }));
}
/** Render highways from the current registry state. @returns {string} HTML; does not save business records. */
function highways(){
 if(!host.PN_PAGES.highways){
  (0, host.loadHighwayPage)(()=>{if(host.view==='highways')(0, host.render)();});
  return host.highwayPageError
   ? '<div class="notice" role="alert">โหลดหน้าทะเบียนทางหลวงไม่สำเร็จ <button type="button" class="btn" data-retry-highway-page>โหลดหน้าใหม่</button></div>'
   : '<div class="notice" role="status">กำลังโหลดทะเบียนทางหลวง…</div>';
 }
 ensureHighwayRegistrySeed();
 return host.PN_PAGES.highways({...(0, host.getPageContext)(),rowMapDesktop:rowMapDesktop()});
}
function hwViewModel(){
 ensureHighwayRegistrySeed();
 return (0, host.selectHighwayWorkspaceViewModel)({
  state: host.state,
  registryData:highwayState.registryData,
  filters:{...highwayState.filters,depotId:({search:highwayState.searchDepotId,routes:highwayState.routesDepotId,sections:highwayState.sectionDepotId})[highwayState.tab],routeDepotActiveOnly:highwayState.tab==='routes',sectionArea:highwayState.tab==='sections'?highwayState.sectionArea:{}},
  sectionAreaRows:pavementStatus()&&pavementStatus()!=='ready'?[]:highwayState.pavementSegments,
  selectedSectionId:highwayState.selectedSectionId,
  selectedRouteId:highwayState.selectedRouteId,
  config:host.state?.settings?.highwayConfig,
  isSyntheticFallback:highwayState.isSyntheticFallback
 });
}
function hwPavementViewModel(){
 ensureHighwayRegistrySeed();
 return (0, host.selectPavementViewModel)({
  registryData:highwayState.registryData,
  pavementSegments:highwayState.pavementSegments||[],
  filters:highwayState.pavementFilters,
  selectedSegmentId:highwayState.selectedPavementId,
  config:host.state?.settings?.highwayConfig
 });
}
function hwRowViewModel(){
 ensureHighwayRegistrySeed();
 return (0, host.selectRowViewModel)({
  registryData:highwayState.registryData,
  rowSegments:highwayState.rowSegments||[],
  filters:highwayState.rowFilters,
  selectedSegmentId:highwayState.selectedRowId,
  config:host.state?.settings?.highwayConfig
 });
}
function openHighwayRouteDialog(routeId=''){
 ensureHighwayRegistrySeed();
 const routes=highwayState.registryData.routes||[];
 const existing=routeId?routes.find(r=>r.id===routeId):null;
 const ownerVal=existing?(existing.networkOwnerCode??existing.network_owner_code??'DOH'):'DOH';
 const codeVal=existing?(existing.routeCode??existing.route_code??''):'';
 const nameVal=existing?(existing.officialName??existing.official_name??''):'';
 const classVal=existing?(existing.highwayClass??existing.highway_class??'ทางหลวงแผ่นดิน'):'ทางหลวงแผ่นดิน';
 const aliasesVal=existing&&Array.isArray(existing.aliases)?existing.aliases.join(', '):'';
 const validFromVal=existing?(existing.validFrom??existing.valid_from??''):'';
 const validToVal=existing?(existing.validTo??existing.valid_to??''):'';
 (0, host.modal)(existing?`แก้ไขสายทาง · ทล. ${codeVal}`:'เพิ่มสายทางหลวง',`<form id="hw-route-form"><fieldset class="pn-manual-card"><legend>เลขและชื่อสายทาง</legend><p class="hint">รหัสสายทางคงเลขศูนย์นำหน้า (เช่น 0043)</p><div class="form-grid">${(0, host.field)('หมายเลขทางหลวง (คงเลขศูนย์นำหน้า)','routeCode',codeVal,'text','required maxlength="30"')}${(0, host.field)('ชื่อสายทางทางการ','officialName',nameVal,'text','required maxlength="300"')}</div></fieldset><fieldset class="pn-manual-card"><legend>ชื่อเรียกอื่น</legend>${(0, host.field)('ชื่อเรียกอื่น (คั่นด้วยจุลภาค)','aliases',aliasesVal,'text','maxlength="400"')}</fieldset><p class="form-error" role="alert"></p>${(0, host.buttons)(existing?'บันทึกการแก้ไขสายทาง':'เพิ่มสายทาง')}</form>`,async f=>{
  const networkOwnerCode=ownerVal;
  const routeCode=(0, host.normalizeHighwayCodeInput)(f.get('routeCode'));
  const officialName=(0, host.normalizeHighwayCodeInput)(f.get('officialName'));
  const highwayClass=classVal;
  const aliases=String(f.get('aliases')||'').split(',').map(x=>(0, host.normalizeHighwayCodeInput)(x)).filter(Boolean);
  const validFrom=validFromVal||null;
  const validTo=validToVal||null;
  if(!routeCode)throw Error('กรุณาระบุหมายเลขทางหลวง');
  if(!officialName)throw Error('กรุณาระบุชื่อสายทางทางการ');
  const candidate={networkOwnerCode,routeCode};
  if(routes.some(r=>r.id!==existing?.id&&(0, host.isSameNetworkRoute)(r,candidate)))throw Error(`พบรหัสสายทาง ${routeCode} ซ้ำในเจ้าของโครงข่าย ${networkOwnerCode}`);
  const payload={...(existing?{id:existing.id}:{}),networkOwnerCode,routeCode,officialName,highwayClass,aliases,validFrom,validTo,isActive:existing?(existing.isActive??existing.is_active??true)!==false:true,sourceSystem:existing?(existing.sourceSystem??existing.source_system??'manual'):'manual'};
  if(host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.upsertHighwayRouteCloud==='function'){
   await host.cloud.upsertHighwayRouteCloud(payload);
   await loadHighwayRegistry(true);
  }else{
   const now=new Date().toISOString();
   const nextId=existing?.id||'HWY-R-LOCAL-'+(0, host.uid)();
   const beforeDoc=existing?(0, host.clone)(existing):null;
   const saved={...(existing||{}),...payload,id:nextId,updatedAt:now,createdAt:existing?.createdAt||existing?.created_at||now};
   if(existing){
    highwayState.registryData.routes=routes.map(r=>r.id===existing.id?saved:r);
   }else{
    highwayState.registryData.routes=[saved,...routes];
   }
   highwayState.registryData.audit=[{id:'LOCAL-AUDIT-'+(0, host.uid)(),entityKind:'route',entityId:nextId,action:existing?'update':'create',beforeDoc,afterDoc:saved,changedAt:now},...(highwayState.registryData.audit||[])];
   (0, host.render)();
  }
  (0, host.toast)(existing?'บันทึกการแก้ไขสายทางแล้ว':'เพิ่มสายทางหลวงแล้ว');
 });
}
function openHighwaySectionDialog(sectionId=''){
 ensureHighwayRegistrySeed();
 const routes=highwayState.registryData.routes||[];
 const sections=highwayState.registryData.sections||[];
 if(!routes.length)return (0, host.toast)('กรุณาเพิ่มสายทางหลวงก่อนเพิ่มตอนควบคุม',true);
 const existing=sectionId?sections.find(s=>s.id===sectionId):null;
 const routeOpts=routes.map(r=>({value:r.id,label:`ทล.${r.routeCode??r.route_code??''} · ${r.officialName??r.official_name??''}`}));
 const curRouteId=existing?(existing.routeId??existing.route_id??routes[0].id):(highwayState.filters.routeId||routes[0].id);
 const curKmStart=existing?(0, host.formatKmPlusFromMetres)(existing.kmStartM??existing.km_start_m):'0+000';
 const curKmEnd=existing?(0, host.formatKmPlusFromMetres)(existing.kmEndM??existing.km_end_m):'';
 const curGeom=existing?(existing.referenceGeom??existing.reference_geom??null):null;
 (0, host.modal)(existing?`แก้ไขตอนควบคุม · ${existing.sectionCode??existing.section_code??''}`:'เพิ่มตอนควบคุมทางหลวง',`<form id="hw-section-form"><fieldset class="pn-manual-card"><legend>ข้อมูลอ้างอิง</legend><div class="form-grid">${(0, host.selectField)('สายทางอ้างอิง','routeId',routeOpts,curRouteId)}${(0, host.field)('รหัสตอนควบคุม (คงเลขศูนย์นำหน้า)','sectionCode',existing?(existing.sectionCode??existing.section_code??''):'','text','required maxlength="30"')}${(0, host.field)('ชื่อตอนควบคุม','sectionName',existing?(existing.sectionName??existing.section_name??''):'','text','required maxlength="300"')}${(0, host.field)('ต้นทาง','originName',existing?(existing.originName??existing.origin_name??''):'','text','maxlength="200"')}${(0, host.field)('ปลายทาง','destinationName',existing?(existing.destinationName??existing.destination_name??''):'','text','maxlength="200"')}</div></fieldset><fieldset class="pn-manual-card"><legend>ช่วง กม. และทิศทาง</legend><p class="hint">กม. ใช้รูปแบบเช่น 0+000 หรือ 94+952 (ต้องมี กม.สิ้นสุด มากกว่า กม.เริ่มต้น)</p><div class="form-grid">${(0, host.field)('กม. เริ่มต้น','kmStartText',curKmStart==='–'?'':curKmStart,'text','required placeholder="เช่น 0+000 หรือ 94+952"')}${(0, host.field)('กม. สิ้นสุด','kmEndText',curKmEnd==='–'?'':curKmEnd,'text','required placeholder="เช่น 98+427"')}${(0, host.selectField)('ทิศอ้างอิง กม.','kmDirectionStatus',[{value:'ascending',label:'กม. เพิ่มขึ้นตามแนว (ascending)'},{value:'reversed',label:'กม. ย้อนทิศ (reversed)'},{value:'unconfirmed',label:'รอยืนยัน (unconfirmed)'}],existing?(existing.kmDirectionStatus??existing.km_direction_status??'unconfirmed'):'unconfirmed')}</div></fieldset><fieldset class="pn-manual-card"><legend>แนวเส้น</legend><p class="hint">พิกัด GeoJSON ใช้ [lon, lat]</p>${(0, host.field)('แนวเส้น GeoJSON (LineString / MultiLineString — เว้นว่างได้)','referenceGeomText',curGeom?JSON.stringify(curGeom):'','textarea','rows="3" placeholder=\'{"type":"LineString","coordinates":[[101.1824,6.8421],[101.2112,6.8519]]}\'')}</fieldset><p class="form-error" role="alert"></p>${(0, host.buttons)(existing?'บันทึกการแก้ไขตอนควบคุม':'เพิ่มตอนควบคุม')}</form>`,async f=>{
  const candidate={
   ...(existing?{id:existing.id}:{}),
   routeId:f.get('routeId'),
   sectionCode:f.get('sectionCode'),
   sectionName:f.get('sectionName'),
   originName:f.get('originName'),
   destinationName:f.get('destinationName'),
   kmStartM:f.get('kmStartText'),
   kmEndM:f.get('kmEndText'),
   kmDirectionStatus:f.get('kmDirectionStatus'),
   referenceGeom:String(f.get('referenceGeomText')||'').trim()||null,
   isActive:existing?(existing.isActive??existing.is_active??true)!==false:true
  };
  const check=(0, host.validateControlSectionInput)(candidate,routes,sections);
  if(!check.valid)throw Error(check.error);
  if(check.warnings?.length)(0, host.toast)(check.warnings[0],false);
  const {bureauCode,districtCode,subdistrictCode,provinceName,amphoeName,tambonName,...normalized}=check.normalized;
  const payload={...normalized,sourceSystem:existing?(existing.sourceSystem??existing.source_system??'manual'):'manual'};
  if(host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.upsertHighwaySectionCloud==='function'){
   await host.cloud.upsertHighwaySectionCloud(payload);
   await loadHighwayRegistry(true);
  }else{
   const now=new Date().toISOString();
   const nextId=existing?.id||'HWY-S-LOCAL-'+(0, host.uid)();
   const beforeDoc=existing?(0, host.clone)(existing):null;
   const prevGeom=existing?(existing.referenceGeom??existing.reference_geom??null):null;
   const prevRev=Number(existing?(existing.geometryRevision??existing.geometry_revision):1)||1;
   const geomChanged=JSON.stringify(prevGeom)!==JSON.stringify(payload.referenceGeom);
   const saved={...(existing||{}),...payload,id:nextId,geometryRevision:existing?(geomChanged?prevRev+1:prevRev):1,updatedAt:now,createdAt:existing?.createdAt||existing?.created_at||now};
   if(existing){
    highwayState.registryData.sections=sections.map(s=>s.id===existing.id?saved:s);
   }else{
    highwayState.registryData.sections=[saved,...sections];
   }
   highwayState.registryData.audit=[{id:'LOCAL-AUDIT-'+(0, host.uid)(),entityKind:'section',entityId:nextId,action:existing?'update':'create',beforeDoc,afterDoc:saved,changedAt:now},...(highwayState.registryData.audit||[])];
   highwayState.selectedSectionId=nextId;
   (0, host.render)();
  }
  (0, host.toast)(existing?'บันทึกการแก้ไขตอนควบคุมแล้ว':'เพิ่มตอนควบคุมทางหลวงแล้ว');
 });
 (0, host.$)('#modal').style.width='920px';
 host.mountNativeSmartChoice?.((0,host.$)('#hw-section-form select[name=routeId]'),'hw-section-form-route','สายทางอ้างอิง');
}
function toggleHighwayActiveRecord(entityKind,targetId,nextActive){
 ensureHighwayRegistrySeed();
 const isRoute=entityKind==='route';
 const list=isRoute?(highwayState.registryData.routes||[]):(highwayState.registryData.sections||[]);
 const item=list.find(x=>x.id===targetId);
 if(!item)return;
 const label=isRoute?`ทล. ${item.routeCode??item.route_code??''}`:`ตอน ${item.sectionCode??item.section_code??''} (${item.sectionName??item.section_name??''})`;
 (0, host.confirmAction)(`${nextActive?'เปิดใช้งาน':'ปิดใช้งาน'}${isRoute?'สายทาง':'ตอนควบคุม'} ${label}`,nextActive?'นำรายการนี้กลับมาแสดงในทะเบียนใช้งานปกติ':'ซ่อนรายการนี้จากการใช้งานปกติโดยเก็บประวัติและการอ้างอิงทั้งหมดไว้ (Soft Deactivate)',async()=>{
  if(host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.toggleHighwayActiveCloud==='function'){
   await host.cloud.toggleHighwayActiveCloud(entityKind,targetId,nextActive);
   await loadHighwayRegistry(true);
  }else{
   const now=new Date().toISOString();
   const beforeDoc=(0, host.clone)(item);
   const updated={...item,isActive:nextActive,updatedAt:now};
   if(isRoute)highwayState.registryData.routes=list.map(x=>x.id===targetId?updated:x);
   else highwayState.registryData.sections=list.map(x=>x.id===targetId?updated:x);
   highwayState.registryData.audit=[{id:'LOCAL-AUDIT-'+(0, host.uid)(),entityKind,entityId:targetId,action:nextActive?'reactivate':'deactivate',beforeDoc,afterDoc:updated,changedAt:now},...(highwayState.registryData.audit||[])];
   (0, host.render)();
  }
  (0, host.toast)(`${nextActive?'เปิดใช้งาน':'ปิดใช้งาน'} ${label} แล้ว`);
 });
}
async function previewControlSectionDelete(opener,targetId=opener.dataset.hwSectionDeletePreview,selected=false){
 const sec=hwViewModel().filteredSections.find(item=>String(item.id)===targetId);
 if(!sec)return;
 const scope=rowConnection(),id=sec.id,esc=host.esc;
 const labels={contracts:'สัญญาที่เชื่อมแล้ว',pavement:'บัญชีผิวทาง',row:'บัญชีเขตทาง',provisionalDrafts:'ร่างแนวเขตทาง',imports:'ชุดนำเข้าที่ยังใช้รหัสนี้',legacyContracts:'สัญญาเก่าที่อ้างรหัสเดียวกัน',assetHistory:'จุดในประวัติทรัพย์สิน'};
 const heading=`ทางหลวงหมายเลข ${sec.routeCode} ตอนควบคุม ${sec.sectionCode} · ${sec.sectionName}`;
 const range=`ระหว่าง กม. ${sec.kmStartLabel} - กม. ${sec.kmEndLabel}`;
 const action=host.renderModalAction;
 host.modal(selected?'ลบตอนควบคุมที่เลือก 1 รายการ':'ลบตอนควบคุม',`<p><strong>${esc(heading)}</strong></p><p>${esc(range)}</p><div data-section-delete-links></div><p role="status" data-section-delete-status>กำลังตรวจข้อมูลที่เชื่อมอยู่…</p><div class="dialog-actions" data-section-delete-actions>${action('close',{hook:'data-modal-cancel'})}</div>`);
 const dialog=host.$('#modal'),panel=dialog.querySelector('[data-section-delete-links]'),status=dialog.querySelector('[data-section-delete-status]'),actions=dialog.querySelector('[data-section-delete-actions]');
 const displayed=()=>dialog.open&&status.isConnected;
 const current=()=>displayed()&&host.view==='highways'&&host.online&&scope!==null&&scope===rowConnection();
 dialog.addEventListener('close',()=>{if(opener.isConnected)opener.focus({preventScroll:true});},{once:true});
 const unavailable='ยังตรวจข้อมูลที่เชื่อมอยู่ไม่ได้ จึงยังไม่สามารถลบได้';
 if(!current()||highwayState.isSyntheticFallback||typeof host.cloud.readHighwaySectionDeleteCloud!=='function'){status.textContent=unavailable;return;}
 try{
  const receipt=await host.cloud.readHighwaySectionDeleteCloud(id);
  if(!current()){if(displayed())status.textContent=unavailable;return;}
  if(receipt?.supportsControlSectionDeleteV1!==true){status.textContent=unavailable;return;}
  if(receipt.status==='not-found'){status.textContent='ไม่พบตอนควบคุมนี้ในทะเบียน กรุณาโหลดรายการใหม่';return;}
  const counts=Object.entries(labels);
  if(receipt.section?.id!==id||!counts.every(([key])=>Number.isSafeInteger(receipt.links?.[key])&&receipt.links[key]>=0)){
   status.textContent=unavailable;return;
  }
  panel.innerHTML='<dl class="record-facts">'+counts.map(([key,label])=>`<div><dt>${label}</dt><dd>${receipt.links[key]}</dd></div>`).join('')+'</dl>';
  if(counts.some(([key])=>receipt.links[key]>0)){status.textContent='ยังลบไม่ได้ เพราะตอนควบคุมนี้มีข้อมูลอ้างอิง';return;}
  const expected=receipt.expected;
  if(receipt.status!=='ready'||receipt.schemaSupported!==true||expected?.sectionId!==id||typeof expected.revision!=='string'||!expected.revision||typeof host.cloud.deleteHighwaySectionCloud!=='function'){
   status.textContent=unavailable;return;
  }
  status.textContent='ไม่พบข้อมูลอ้างอิง หากยืนยัน ระบบจะลบตอนควบคุมนี้ออกจากทะเบียน';
  actions.insertAdjacentHTML('beforeend',action('delete',{hook:'data-confirm-section-delete',label:'ยืนยันลบตอนควบคุม'}));
  const confirm=actions.querySelector('[data-confirm-section-delete]');
  confirm.onclick=()=>void host.withButtonLock(confirm,async()=>{
   if(!current()){confirm.remove();status.textContent=unavailable;return;}
   const dismiss=[...dialog.querySelectorAll('[data-close],[data-modal-cancel]')];
   const blockCancel=event=>event.preventDefault();
   dismiss.forEach(button=>{button.disabled=true;});dialog.addEventListener('cancel',blockCancel);
   status.textContent='กำลังรอผลการลบจากฐานข้อมูล…';
   try{
    const result=await host.cloud.deleteHighwaySectionCloud(id,{sectionId:id,revision:expected.revision});
    if(result?.supportsControlSectionDeleteV1!==true||result.status!=='deleted'||result.sectionId!==id||result.revision!==expected.revision)
     throw Error('missing exact delete receipt');
    if(!current())return;
    await loadHighwayRegistry(true);
    if(!current())return;
    const remains=highwayState.registryData?.sections?.some(section=>String(section.id)===id);
    confirm.remove();
    if(highwayState.error||remains)status.textContent='ฐานข้อมูลยืนยันการลบแล้ว แต่ยังตรวจทะเบียนรอบใหม่ไม่ได้';
    else {dialog.close();host.toast('ลบตอนควบคุมแล้ว');}
   }catch{
    if(displayed()){confirm.remove();status.textContent='ยังยืนยันผลการลบไม่ได้ กรุณาปิดหน้าต่างและตรวจรายการล่าสุดก่อนลองใหม่';}
   }finally{dialog.removeEventListener('cancel',blockCancel);dismiss.forEach(button=>{button.disabled=false;});}
  });
 }catch{if(displayed())status.textContent=unavailable;}
}
function openHighwayAuditDrawer(entityKind,entityId,opener=null){
 if(!['route','section','pavement','row'].includes(entityKind)||!entityId)return;
 ensureHighwayRegistrySeed();
 const vm=hwViewModel();
 let title='ประวัติการแก้ไขทะเบียนทางหลวง';
 if(entityKind==='route'){
  const r=vm.filteredRoutes.find(x=>x.id===entityId)||highwayState.registryData.routes.find(x=>x.id===entityId);
  if(r)title=`ประวัติสายทาง · ทล. ${r.routeCode??r.route_code??''}`;
 }else if(entityKind==='section'){
  const s=vm.filteredSections.find(x=>x.id===entityId)||highwayState.registryData.sections.find(x=>x.id===entityId);
  if(s)title=`ประวัติตอนควบคุม · ${s.sectionCode??s.section_code??''} ${s.sectionName??s.section_name??''}`;
 }else{
  const vm=entityKind==='pavement'?hwPavementViewModel():hwRowViewModel();
  const rows=vm.filteredSegments;
  const r=(rows??[]).find(item=>String(item.id)===entityId);
  title=entityKind==='pavement'?'ประวัติบัญชีผิวทาง':'ประวัติบัญชีเขตทาง';
  if(r)title+=` · ทล. ${r.routeCode} ตอน ${r.sectionCode} · ${r.kmStartLabel}–${r.kmEndLabel}`;
 }
 const drawer={open:true,entityKind,entityId,title,trigger:opener?.dataset.hwAuditEntity,items:[],loading:false,nextOffset:null,
  requestOffset:0,snapshotAt:null,error:null,connection:host.cloud?.config?.(),tab:highwayState.tab};
 highwayState.auditDrawer=drawer;
 void loadHighwayAuditPage(drawer,0);
}
function closeHighwayAuditDrawer(){
 const drawer=highwayState.auditDrawer;
 drawer.open=false;(0,host.render)();
 if(drawer.trigger){
  const target=[...(0,host.$$)('[data-hw-audit-entity]')].find(el=>el.dataset.hwAuditEntity===drawer.trigger);
  target?.focus();
 }
}
async function loadHighwayAuditPage(drawer,offset){
 if(!drawer?.open||drawer.loading)return;
 drawer.loading=true;drawer.error=null;drawer.requestOffset=offset;
 const current=()=>host.view==='highways'&&drawer===highwayState.auditDrawer&&drawer.open&&
  drawer.tab===highwayState.tab&&drawer.connection===host.cloud?.config?.();
 const render=()=>{
  if(!current())return;
  (0,host.render)();
  (0,host.$)('.hw-audit-drawer button[data-hw-close-audit]')?.focus();
 };
 render();
 try{
  if(!host.cloudMode||!host.online)throw Error('ต้องเชื่อมต่อฐานข้อมูลเพื่อดูประวัติของรายการนี้');
  const dto=await host.cloud.loadHighwayRecordHistoryCloud(drawer.entityKind,drawer.entityId,offset,drawer.snapshotAt);
  if(!current())return;
  if(dto?.supportsHighwayRecordHistoryV1!==true||dto.kind!==drawer.entityKind||dto.id!==drawer.entityId||
    !Array.isArray(dto.entries)||dto.entries.length>40||typeof dto.snapshotAt!=='string'||
    (dto.nextOffset!=null&&dto.nextOffset!==offset+40))throw Error('ยังเปิดประวัติของรายการนี้ไม่ได้');
  drawer.items=offset?drawer.items.concat(dto.entries):dto.entries;drawer.nextOffset=dto.nextOffset;drawer.snapshotAt=dto.snapshotAt;
 }catch{
  if(current())drawer.error=host.online?'โหลดประวัติไม่สำเร็จ กรุณาลองใหม่':'ต้องเชื่อมต่อฐานข้อมูลเพื่อดูประวัติของรายการนี้';
 }finally{
  if(current()){drawer.loading=false;render();}
 }
}
function syncHighwayLineStylePanel(section){
 const panel = (0, host.$)('[data-hw-line-style-panel]');
 const form = panel?.querySelector('form');
 if (!form) return;
 const routeId = section?.routeId == null ? '' : String(section.routeId);
 const style = section?.hasGeometry && !highwayState.isSyntheticFallback
  ? (0, host.highwayStylePreviewForRegistry)(highwayState).get(routeId) : null;
 panel.hidden = !style;
 if (!style) {
  panel.open = false;
  form.dataset.hwLineStylePreview = '';
  return;
 }
 if (form.dataset.hwLineStylePreview === routeId) return;
 panel.querySelector('summary').textContent = 'ปรับรูปแบบเส้นของสาย ทล. ' + section.routeCode;
 form.dataset.hwLineStylePreview = routeId;
 for (const key of ['color','width','borderColor','borderWidth']) form.elements.namedItem(key).value = style[key];
 form.querySelector('output').textContent = '';
}

function setHighwayMapCollapsed(collapsed){
 const isPav=highwayState.tab==='pavement',isRow=highwayState.tab==='row';
 const isBrowse = highwayState.tab === 'routes' || highwayState.tab === 'sections';
 const layout=(0, host.$)(isBrowse?'[data-hw-browse-layout]':isPav?'[data-hw-pavement-layout]':isRow?'[data-hw-row-layout]':'[data-hw-search-layout]');
 if(!layout)return;
 highwayState[isBrowse?highwayState.tab+'MapCollapsed':isPav?'pavementMapCollapsed':isRow?'rowMapCollapsed':'searchMapCollapsed']=collapsed;
 if(window.matchMedia('(max-width:640px)').matches){
  highwayState.mobilePane=collapsed?'table':'map';(0, host.render)();
  (0, host.$)('[data-hw-map-collapse]')?.focus();return;
 }
 if(collapsed&&layout.classList.contains('is-map-expanded-layout'))layout.querySelector('[data-hw-map-expand]')?.click();
 layout.classList.toggle('is-map-collapsed',collapsed);
 const button=isBrowse?(0, host.$)('[data-hw-map-collapse]'):layout.querySelector('[data-hw-map-collapse]');
 if(button){
  const label=collapsed?'แสดงแผนที่':'ซ่อนแผนที่';
  button.setAttribute('aria-label',label);button.title=label;
  button.setAttribute('aria-expanded',String(!collapsed));
 }
 if(!collapsed)requestAnimationFrame(()=>{
  try{highwayMapHandle?.map?.resize?.();}catch{}
 });
}
function refreshHighwayRouteColors(){
 const styles=(0, host.visibleHighwayLineStyles)(highwayState);
 (0, host.updateHighwayMap)(highwayMapHandle,{routeLineStyles:styles});
 for(const swatch of (0, host.$$)('[data-hw-route-swatch]')){
  const color=styles?.get(swatch.dataset.hwRouteSwatch)?.color;
  swatch.hidden=!color;
  if(color)swatch.style.setProperty('--hw-route-color',color);
  else swatch.style.removeProperty('--hw-route-color');
 }
}

function bindHighwayRoadManager(){
 const launcher=(0, host.$)('[data-hw-open-road-manager]');
 if(!launcher)return;
 const dialog=(0, host.$)('#hw-road-manager');
 if(!dialog){
  launcher.onclick=()=>{
   highwayState.roadManagerReturnTab=highwayState.tab;
   highwayState.roadManagerOpen=true;
   highwayState.tab='search';
   (0, host.render)();
  };
  return;
 }
 const panel=dialog.querySelector('[data-hw-manager-tools]'), mapHost=dialog.querySelector('[data-hw-manager-map]');
 const select=dialog.querySelector('#hw-manager-section'), hint=dialog.querySelector('[data-hw-manager-selection]');
 const syncSectionChoice=host.mountNativeSmartChoice?.(select,'hw-manager-section-choice','ตอนควบคุม');
 const mapPane=(0, host.$)('#hw-longdo-map')?.closest('.hw-map-pane');
 const moved=[];
 const resize=()=>requestAnimationFrame(()=>{
  if(!mapPane?.isConnected)return;
  try{highwayMapHandle?.map?.resize?.();}catch{}
 });
 const place=(node,destination)=>{
  const placeholder=document.createComment('highway manager');
  node.before(placeholder);destination.append(node);moved.push([node,placeholder]);
 };
 const section=()=>hwViewModel().filteredSections.find(row=>row.id===highwayState.selectedSectionId);
 const sync=()=>{
  const current=section();
  select.value=current?.id??'';
  syncSectionChoice?.();
  hint.textContent=current ? (current.hasGeometry ? current.kmStartLabel+' – '+current.kmEndLabel : 'ตอนนี้ยังไม่มีแนวเส้นให้แก้') : (select.disabled ? 'ไม่พบตอนควบคุมจากตัวกรองปัจจุบัน' : 'เลือกตอนควบคุมเพื่อดูบนแผนที่');
  for(const button of dialog.querySelectorAll('[data-hw-manager-existing]')){
   const action=button.dataset.hwManagerExisting;
   if(action==='add')continue;
   button.disabled=!current;
   if(action==='active')button.textContent=current?.isActive===false?'เปิดใช้งานตอนควบคุม':'ปิดใช้งานตอนควบคุม';
  }
 };
 dialog.syncRoadManager=sync;
 select.onchange=()=>{
  if(select.value)focusHighwaySectionOnMap(select.value,false);
  else sync();
 };
 const show=()=>{
  if(dialog.open||!mapPane||!panel||!mapHost)return;
  highwayState.roadManagerOpen=true;
  place(mapPane,mapHost);
  sync();
  dialog.showModal();
  resize();
 };
 launcher.onclick=show;
 let openExisting=null;
 dialog.addEventListener('close',()=>{
  highwayState.roadManagerOpen=false;
  for(const tool of panel.querySelectorAll('#hw-reference-preview, #hw-reference-editor'))tool.open=false;
  for(const [node,placeholder] of moved.splice(0).reverse()) if(placeholder.isConnected)placeholder.replaceWith(node);
  resize();
  const prior=highwayState.roadManagerReturnTab;
  highwayState.roadManagerReturnTab=null;
  if(prior && prior!=='search'){
   highwayState.tab=prior;
   (0, host.render)();
  }
  if(openExisting){const next=openExisting;openExisting=null;next();}
  else (0, host.$)('[data-hw-open-road-manager]')?.focus({preventScroll:true});
 });
 dialog.querySelector('[data-hw-manager-close]').onclick=()=>dialog.close();
 for(const button of dialog.querySelectorAll('[data-hw-manager-existing]'))button.onclick=()=>{
  if(!(0, host.canManageHighwayRoadManager)({synthetic:highwayState.isSyntheticFallback})){
   (0, host.toast)('ยังไม่สามารถโหลดตอนควบคุมจากทะเบียนจริงได้',true);
   return;
  }
  const action=button.dataset.hwManagerExisting,current=section();
  if(action!=='add'&&!current)return;
  openExisting=action==='add'?()=>openHighwaySectionDialog()
   :action==='edit'?()=>openHighwaySectionDialog(current.id)
   :()=>toggleHighwayActiveRecord('section',current.id,current.isActive===false);
  dialog.close();
 };
 if(highwayState.roadManagerOpen)show();
}
function focusHighwaySectionOnMap(sectionId,switchMobile=false){
 highwayState.selectedSectionId=sectionId;
 if(switchMobile)highwayState.mobilePane='map';
 const vm=hwViewModel();
 const sec=vm.filteredSections.find(s=>s.id===sectionId)||vm.selectedSection;
 if(!['search','routes','sections'].includes(highwayState.tab)){
  highwayState.tab='search';
  (0, host.render)();
  return;
 }
 if(['routes','sections'].includes(highwayState.tab))highwayState.browseMapFocusSectionId=sectionId;
 if(switchMobile){
  const split=(0, host.$)('#app .hw-split-layout');
  split?.classList.toggle('is-mobile-map',true);
  split?.classList.toggle('is-mobile-table',false);
  (0, host.$$)('[data-hw-mobile-pane]').forEach(b=>{
   const on=b.dataset.hwMobilePane==='map';
   b.classList.toggle('primary',on);
   b.setAttribute('aria-pressed',String(on));
  });
  try{highwayMapHandle?.map?.resize?.();}catch{}
 }
 (0, host.$$)('[data-hw-select-section]').forEach(row=>{
  const on=row.dataset.hwSelectSection===sectionId;
  row.classList.toggle('is-selected',on);
  row.setAttribute('aria-selected',String(on));
 });
 const sub=(0, host.$)('#app .hw-map-pane .hw-pane-head .sub:not([data-hw-construction-scope])');
 if(sub&&sec){
  sub.textContent=`ทล. ${sec.routeCode} ตอน ${sec.sectionCode} · ${sec.sectionName} (${sec.kmStartLabel} – ${sec.kmEndLabel})`;
 }
 const focusBtn=(0, host.$)('#app .hw-map-pane [data-hw-action="focus-map"]');
 if(focusBtn)focusBtn.disabled=!sec;
 syncHighwayLineStylePanel(sec);
 (0, host.$)('#hw-road-manager')?.syncRoadManager?.();
 if(highwayMapHandle){
  (0, host.updateHighwayMap)(highwayMapHandle,{layerMode:'sections',features:vm.mapFeatures,selectedSectionId:sectionId});
  if(sec){
   const zoomed=(0, host.zoomToHighwaySection)(highwayMapHandle,sec);
   if(!sec.hasGeometry||!zoomed){
    if(!sec.hasGeometry)(0, host.toast)('ตอนที่เลือกยังไม่มีแนวเส้น GeoJSON — แสดงตารางข้อมูลต่อเนื่อง');
   }
  }
 }
}
function focusHighwayPhase2FeatureOnMap(tabKind,featureId,switchMobile=false){
 const isPav=tabKind==='pavement';
 if(isPav)highwayState.selectedPavementId=featureId;
 else highwayState.selectedRowId=featureId;
 const vm=isPav?hwPavementViewModel():hwRowViewModel();
 const item=vm.filteredSegments.find(s=>s.id===featureId)||vm.selectedSegment;
 const mapItem=isPav?vm.mapFeatures.find(s=>s.id===item?.id):item;
 if(switchMobile&&(!isPav||mapItem))highwayState.mobilePane='map';
 if(highwayState.tab!==tabKind){
  highwayState.tab=tabKind;
  (0, host.render)();
  return;
 }
 if(switchMobile&&(!isPav||mapItem)){
  const split=(0, host.$)('#app .hw-split-layout');
  split?.classList.toggle('is-mobile-map',true);
  split?.classList.toggle('is-mobile-table',false);
  (0, host.$$)('[data-hw-mobile-pane]').forEach(b=>{
   const on=b.dataset.hwMobilePane==='map';
   b.classList.toggle('primary',on);
   b.setAttribute('aria-pressed',String(on));
  });
  try{highwayMapHandle?.map?.resize?.();}catch{}
 }
 const selAttr=isPav?'data-hw-select-pavement':'data-hw-select-row';
 (0, host.$$)(`[${selAttr}]`).forEach(row=>{
  const on=row.getAttribute(selAttr)===featureId;
  row.classList.toggle('is-selected',on);
  row.setAttribute('aria-selected',String(on));
 });
 const sub=(0, host.$)('#app .hw-map-pane .hw-pane-head .sub');
 if(sub&&item){
  sub.textContent=isPav
   ?(mapItem?`ทล. ${item.routeCode} ตอน ${item.sectionCode} · ${item.surfaceType} (${item.kmStartLabel} – ${item.kmEndLabel})`:'รายการนี้แสดงเฉพาะในตารางบัญชีผิวทาง')
   :`ทล. ${item.routeCode} ตอน ${item.sectionCode} · ${item.sideLabel} (ซ้าย ${item.rowWidthLeftM??'–'} / ขวา ${item.rowWidthRightM??'–'} ม.)`;
 }
 const focusBtn=(0, host.$)('#app .hw-map-pane [data-hw-action^="focus-"]');
 if(focusBtn)focusBtn.disabled=!mapItem?.hasGeometry;
 if(highwayMapHandle){
  (0, host.updateHighwayMap)(highwayMapHandle,{layerMode:tabKind,features:vm.mapFeatures,selectedSectionId:isPav?mapItem?.id??null:featureId});
  if(item){
   const zoomed=mapItem&&(0, host.zoomToHighwaySection)(highwayMapHandle,mapItem);
   if(!item.hasGeometry||!zoomed){
    if(!item.hasGeometry)(0, host.toast)('ช่วงที่เลือกยังไม่มีแนวเส้น GeoJSON — แสดงตารางข้อมูลต่อเนื่อง');
   }
  }
 }
}
function hwBuildImportMappingArg(){
 const ov=highwayState.importState.mappingOverrides||{};
 const entries=Object.entries(ov).filter(([,v])=>String(v||'').trim()!=='');
 if(!entries.length)return undefined;
 return {fields:Object.fromEntries(entries.map(([k,v])=>[k,{source:String(v).trim()}]))};
}
async function hwComputeSha256(text){
 if(typeof sha256Hex==='function'){
  try{return await sha256Hex(text);}catch{}
 }
 if(globalThis.crypto?.subtle){
  const buf=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(text??'')));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
 }
 let h1=0x811c9dc5,h2=0x9e3779b9;
 const str=String(text??'');
 for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,0x01000193);h2=Math.imul(h2^c,0x85ebca6b);}
 return ((h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0')).repeat(4);
}
function hwRecomputeRegistryBundle(){
 const imp=highwayState.importState;
 if(!imp.bundleCsvParsed&&!imp.bundleZipParsed){
  imp.bundleMerged=null;
  imp.bundleCommitResult=null;
  return;
 }
 imp.bundleMerged=(0, host.mergeRegistrySources)(imp.bundleCsvParsed,imp.bundleZipParsed);
 imp.bundleCommitResult=null;
 imp.error='';
}
let hwRegistryFileRequest=0,hwRowCsvFileRequest=0;
const hwRowCsvReadPending=imp=>imp.kind==='row_csv'&&imp.rowCsvReading;
function hwInvalidateRowCsvRead(imp){
 if(imp.kind==='row_csv'){hwRowCsvFileRequest++;imp.rowCsvReading=false;}
}
function hwInvalidateRegistryFileRead(imp){
 hwRegistryFileRequest++;
 imp.bundleReading=false;
}
function hwClearCurrentImport({renderAfter=true}={}){
 const imp=highwayState.importState;
 if(imp.busy)return;
 hwInvalidateRegistryFileRead(imp);
 hwInvalidateRowCsvRead(imp);
 Object.assign(imp,{fileName:'',fileSha256:'',rawText:'',parsed:null,normalizedRows:[],summary:null,activeBatch:null,activeBatchRows:[],defaultSectionId:'',bundleCsvFileName:'',bundleCsvText:'',bundleCsvParsed:null,bundleZipFileName:'',bundleZipBuffer:null,bundleZipParsed:null,bundleMerged:null,bundleCommitResult:null,error:''});
 if(renderAfter)(0, host.render)();
}
async function hwReadRegistryImportFile(kind,file){
 const imp=highwayState.importState;
 if(imp.busy)return;
 const request=++hwRegistryFileRequest;
 const current=()=>request===hwRegistryFileRequest&&highwayState.importState===imp;
 imp.bundleReading=true;
 // A new file replaces the previous preview; a ZIP never rides along with a CSV.
 Object.assign(imp,{bundleCsvFileName:'',bundleCsvText:'',bundleCsvParsed:null,
  bundleZipFileName:'',bundleZipBuffer:null,bundleZipParsed:null,error:''});
 hwRecomputeRegistryBundle();
 (0, host.render)();
 try{
  if(kind==='csv'){
   const text=await file.text();
   if(!current())return;
   const parsed=(0, host.parseRegistryCsv)(text);
   Object.assign(imp,{bundleCsvFileName:file.name,bundleCsvText:text,bundleCsvParsed:parsed});
  }else{
   const buffer=await file.arrayBuffer();
   const parsed=await (0, host.parseShapefileZip)(buffer);
   if(!current())return;
   Object.assign(imp,{bundleZipFileName:file.name,bundleZipBuffer:buffer,bundleZipParsed:parsed});
  }
  hwRecomputeRegistryBundle();
 }catch(err){
  if(!current())return;
  imp.error=err.message||(kind==='csv'?'ไม่สามารถอ่านไฟล์ Roadnet CSV ได้':'ไม่สามารถอ่านไฟล์ Shapefile .zip ได้');
 }
 if(current()){
  imp.bundleReading=false;
  (0, host.render)();
 }
}
function hwReparseCurrentImport(){
 const imp=highwayState.importState;
 if(imp.kind==='registry_bundle'){
  hwRecomputeRegistryBundle();
  return;
 }
 if(!imp.rawText){
  imp.parsed=null;imp.normalizedRows=[];imp.summary=null;
  return;
 }
 ensureHighwayRegistrySeed();
 const mapping=hwBuildImportMappingArg();
 const sections=highwayState.registryData.sections||[];
 const routes=highwayState.registryData.routes||[];
 const defaultSecId=String(imp.defaultSectionId||'').trim();
 const defaultSec=defaultSecId?sections.find(s=>String(s.id)===defaultSecId):null;
 const defaultRoute=defaultSec?routes.find(r=>String(r.id)===String(defaultSec.routeId??defaultSec.route_id)):null;
 const defaultRouteCode=defaultSec?String(defaultRoute?.routeCode??defaultRoute?.route_code??defaultSec.routeCode??defaultSec.route_code??''):'';
 const defaultSectionCode=defaultSec?String(defaultSec.sectionCode??defaultSec.section_code??''):'';
 const parseOpts=defaultSecId?{defaultSectionId:defaultSecId,defaultRouteCode,defaultSectionCode}:undefined;
 const isXml=/^\s*</.test(imp.rawText)||/\.(xml|gml)$/i.test(imp.fileName||'');
 const parsed=isXml?(0, host.parsePavementGml)(imp.rawText,mapping):(0, host.parseRowCsv)(imp.rawText,mapping,parseOpts);
 const normalizedRows=(0, host.normalizeImportBatch)(parsed,{
  sections,
  routes,
  defaultSide:imp.defaultSide||'both',
  rowCsvAggregate:imp.kind==='row_csv',
  defaultSectionId:defaultSecId,
  defaultRouteCode,
  defaultSectionCode
 });
 const summary=(0, host.summarizeImportBatch)(normalizedRows,parsed);
 imp.parsed=parsed;
 imp.normalizedRows=normalizedRows;
 imp.summary=summary;
 imp.activeBatch=null;
 imp.activeBatchRows=[];
 imp.error='';
}
function hwLocalStageBatch(payload){
 const imp=highwayState.importState;
 const dup=(imp.batches||[]).find(b=>b.file_sha256===payload.file_sha256&&(b.status==='staged'||b.status==='committed'));
 if(dup)throw Error(`ไฟล์นี้ถูกพักหรือยืนยันนำเข้าแล้ว (SHA-256 ซ้ำกับชุด ${dup.id})`);
 const seenKeys=new Map();
 const rows=(payload.rows||[]).map(r=>{
  const errs=[...(r.errors||[])];
  const warns=[...(r.warnings||[])];
  const n=r.normalized?(0, host.clone)(r.normalized):null;
  if(n&&!errs.length){
   const sideVal=n.side||'both';
   const laneVal=n.lane||'all';
   const key=payload.kind==='pavement_xml'
    ?`${n.section_id}|${sideVal}|${laneVal}`
    :`${n.section_id}|${sideVal}`;
   const prevList=seenKeys.get(key)||[];
   if(prevList.some(p=>(0, host.kmIntervalsOverlap)(p.km_start_m,p.km_end_m,n.km_start_m,n.km_end_m))){
    errs.push('intra_batch_overlap');
   }else{
    prevList.push({km_start_m:n.km_start_m,km_end_m:n.km_end_m});
    seenKeys.set(key,prevList);
   }
  }
  return {id:'LOCAL-ROW-'+(0, host.uid)(),row_no:r.row_no,raw:r.raw||{},normalized:n,errors:errs,warnings:warns,target_id:null};
 });
 const batch={
  id:'LOCAL-BATCH-'+(0, host.uid)(),
  kind:payload.kind,
  file_name:payload.file_name,
  file_sha256:payload.file_sha256,
  source_dataset_version:payload.source_dataset_version||null,
  status:'staged',
  row_count:rows.length,
  error_count:rows.filter(r=>r.errors.length>0).length,
  warning_count:rows.filter(r=>r.warnings.length>0).length,
  committed_count:0,
  skipped_count:0,
  created_at:new Date().toISOString(),
  committed_at:null,
  discarded_at:null,
  _localRows:rows
 };
 imp.batches=[batch,...(imp.batches||[])];
 return {batch,rows};
}
function hwLocalCommitBatch(batchId){
 const imp=highwayState.importState;
 const batch=(imp.batches||[]).find(b=>b.id===batchId);
 if(!batch)throw Error('ไม่พบชุดนำเข้าที่ต้องการ');
 if(batch.status==='committed')return {batch,committed:batch.committed_count,skipped:batch.skipped_count,already_committed:true};
 if(batch.status!=='staged')throw Error('ไม่สามารถยืนยันชุดนำเข้าที่ถูกยกเลิกแล้ว');
 ensureHighwayRegistrySeed();
 const isPav=batch.kind==='pavement_xml';
 const targetList=isPav?(highwayState.pavementSegments||[]):(highwayState.rowSegments||[]);
 const rows=batch._localRows||[];
 let committed=0,skipped=0;
 for(const row of rows){
  if(row.errors.length||!row.normalized){skipped++;continue;}
  const n=row.normalized;
  const matchKey=seg=>isPav
   ?(String(seg.section_id??seg.sectionId)===String(n.section_id)&&String(seg.side||'both')===String(n.side||'both')&&String(seg.lane||'all')===String(n.lane||'all'))
   :(String(seg.section_id??seg.sectionId)===String(n.section_id)&&String(seg.side||'both')===String(n.side||'both'));
  const activeSameKey=targetList.filter(s=>(s.is_active??s.isActive??true)!==false&&matchKey(s));
  const exact=activeSameKey.find(s=>Number(s.km_start_m??s.kmStartM)===Number(n.km_start_m)&&Number(s.km_end_m??s.kmEndM)===Number(n.km_end_m));
  const partial=activeSameKey.find(s=>!(Number(s.km_start_m??s.kmStartM)===Number(n.km_start_m)&&Number(s.km_end_m??s.kmEndM)===Number(n.km_end_m))&&(0, host.kmIntervalsOverlap)(Number(s.km_start_m??s.kmStartM),Number(s.km_end_m??s.kmEndM),n.km_start_m,n.km_end_m));
  if(partial){
   row.errors=[...row.errors,'existing_overlap'];
   skipped++;
   continue;
  }
  if(exact){
   const geomChanged=JSON.stringify(exact.geometry??null)!==JSON.stringify(n.geometry??null);
   Object.assign(exact,{...n,id:exact.id,geometry_revision:(Number(exact.geometry_revision)||1)+(geomChanged?1:0),source_batch_id:batch.id,is_active:true,source_system:'local_import'});
   row.target_id=exact.id;
  }else{
   const newSeg={...n,id:(isPav?'HWY-PAV-LOC-':'HWY-ROW-LOC-')+(0, host.uid)(),geometry_revision:1,source_batch_id:batch.id,is_active:true,source_system:'local_import'};
   targetList.push(newSeg);
   row.target_id=newSeg.id;
  }
  committed++;
 }
 if(isPav)highwayState.pavementSegments=targetList;
 else highwayState.rowSegments=targetList;
 batch.status='committed';
 batch.committed_count=committed;
 batch.skipped_count=skipped;
 batch.error_count=rows.filter(r=>r.errors.length>0).length;
 batch.committed_at=new Date().toISOString();
 return {batch,committed,skipped,already_committed:false};
}
function hwLocalDiscardBatch(batchId){
 const imp=highwayState.importState;
 const batch=(imp.batches||[]).find(b=>b.id===batchId);
 if(!batch)throw Error('ไม่พบชุดนำเข้าที่ต้องการ');
 if(batch.status!=='staged')throw Error('ยกเลิกได้เฉพาะชุดนำเข้าที่อยู่ในสถานะ staged เท่านั้น');
 batch.status='discarded';
 batch.discarded_at=new Date().toISOString();
 return {batch};
}
async function stageCurrentHighwayImport(){

 const imp=highwayState.importState;
 if(hwRowCsvReadPending(imp))return;
 if(!imp.summary?.canStage)throw Error('กรุณาเลือกไฟล์ที่ผ่านการตรวจโครงสร้างก่อนพักข้อมูล');
 hwInvalidateRowCsvRead(imp);
 const payload={
  kind:imp.kind||'pavement_xml',
  file_name:imp.fileName||'import.csv',
  file_sha256:imp.fileSha256,
  source_dataset_version:imp.sourceDatasetVersion||null,
  default_section_id:imp.defaultSectionId||null,
  rows:(imp.normalizedRows||[]).map(r=>({
   row_no:r.sourceIndex,
   ...(imp.kind==='row_csv'?{}:{raw:r.raw||{}}),
   normalized:r.normalized||null,
   errors:r.errors||[],
   warnings:r.warnings||[]
  }))
 };
 imp.busy=true;imp.error='';(0, host.render)();
 try{
  const useCloud=host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.stageHighwayImportCloud==='function';
  if(payload.kind==='row_csv'){
   if(!useCloud)throw Error('กรุณาเชื่อมต่อก่อนตรวจ CSV เขตทาง');
   const result=await requireRowLedgerShape(false,payload.rows.some(row=>needsRowDecimal(row.normalized)));
   if(highwayState.importState!==imp)
    throw Error('ยังตรวจบัญชีเขตทางล่าสุดไม่ได้ กรุณาลองใหม่');
   const split=result.segments.filter(seg=>(seg.is_active??seg.isActive)!==false&&seg.side&&seg.side!=='both');
   if(payload.rows.some(({normalized:n})=>n&&split.some(seg=>String(seg.section_id??seg.sectionId)===n.section_id&&
      Number(seg.km_start_m??seg.kmStartM)<n.km_end_m&&n.km_start_m<Number(seg.km_end_m??seg.kmEndM))))
    throw Error('ช่วง กม. ซ้อนกับข้อมูลเขตทางเดิมที่แยกฝั่ง กรุณาตรวจทะเบียนก่อนนำเข้า');
  }
  const res=useCloud?await host.cloud.stageHighwayImportCloud(payload,payload.kind==='row_csv'):hwLocalStageBatch(payload);
  imp.activeBatch=res.batch||null;
  imp.activeBatchRows=Array.isArray(res.rows)?res.rows:[];
  if(useCloud)await loadHighwayPhase2Cloud();
  (0, host.toast)(`พักข้อมูลชุดนำเข้าเรียบร้อย (${imp.activeBatch?.row_count??0} แถว)`);
 }catch(e){
  imp.error=e.message||'พักข้อมูลชุดนำเข้าไม่สำเร็จ';
  (0, host.toast)(imp.error,true);
 }finally{
  imp.busy=false;
  (0, host.render)();
 }
}
async function commitRegistryBundleImport(){

 const imp=highwayState.importState;
 if(imp.busy||imp.bundleReading)return;
 const merged=imp.bundleMerged;
 const sourceDatasetVersion=imp.sourceDatasetVersion||null;
 if(imp.bundleCsvParsed&&imp.bundleZipParsed)throw Error('กรุณานำเข้าทะเบียน CSV และแนวเส้น ZIP แยกกัน');
 if(!merged)throw Error('กรุณาเลือกไฟล์ทะเบียน CSV หรือไฟล์แนวเส้น ZIP ก่อนนำเข้า');
 const allowGeometry=Boolean(imp.bundleZipParsed);
 if(merged.errors?.length)throw Error('กรุณาแก้ไขข้อผิดพลาดระดับไฟล์ก่อนนำเข้าทะเบียนทางหลวง');
 if(!merged.routes?.length&&!merged.sections?.length)throw Error('ไม่พบข้อมูลสายทางหรือตอนควบคุมสำหรับนำเข้า');
 ensureHighwayRegistrySeed();
 imp.busy=true;imp.error='';(0, host.render)();
 try{
  const useCloud=host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.upsertHighwayRouteCloud==='function'&&typeof host.cloud.upsertHighwaySectionCloud==='function';
  const existingRoutes=[...(highwayState.registryData?.routes||[])];
  const existingSections=[...(highwayState.registryData?.sections||[])];
  if(imp.bundleCsvParsed&&!allowGeometry){
   // Validate the whole CSV before upserting any route. Shared boundaries and exact updates are valid.
   for(const sec of merged.sections){
    const route=existingRoutes.find(r=>(0, host.isSameNetworkRoute)(r,{networkOwnerCode:'DOH',routeCode:String(sec.route_code||'')}));
    if(!route?.id)continue;
    const start=Number(sec.km_start_m),end=Number(sec.km_end_m);
    const overlaps=existingSections.some(s=>{
     if((s.isActive??s.is_active)===false||String(s.routeId??s.route_id)!==String(route.id)||
        String(s.sectionCode??s.section_code)!==String(sec.section_code))return false;
     const priorStart=Number(s.kmStartM??s.km_start_m),priorEnd=Number(s.kmEndM??s.km_end_m);
     return priorStart<end&&start<priorEnd&&(priorStart!==start||priorEnd!==end);
    });
    if(overlaps)throw Error(`ช่วง กม. ของ ทล.${sec.route_code} ตอน ${sec.section_code} ทับข้อมูลเดิม จึงยังไม่ได้บันทึก`);
   }
  }
  const routeIdByKey=new Map();
  let routeSavedCount=0,sectionSavedCount=0;
  for(const rt of merged.routes){
   const owner=String(rt.network_owner_code||'DOH').toUpperCase();
   const rCode=String(rt.route_code||'');
   const existing=existingRoutes.find(x=>(0, host.isSameNetworkRoute)(x,{networkOwnerCode:owner,routeCode:rCode}));
   const payload={
    ...(existing?.id?{id:existing.id}:{}),
    network_owner_code:owner,
    route_code:rCode,
    official_name:rt.official_name,
    highway_class:rt.highway_class||'ทางหลวงแผ่นดิน',
    aliases:Array.isArray(rt.aliases)?rt.aliases:[],
    is_active:rt.is_active!==false,
    source_system:rt.source_system||'doh_roadnet',
    source_dataset_version:sourceDatasetVersion,
    source_record_id:rt.source_record_id||null
   };
   if(useCloud){
    const res=await host.cloud.upsertHighwayRouteCloud(payload);
    const saved=res?.route||null;
    const savedId=saved?.id||existing?.id;
    if(!savedId)throw Error(`ไม่สามารถบันทึกรหัสสายทาง ${rCode}`);
    routeIdByKey.set(`${owner}|${rCode}`,savedId);
   }else{
    const now=new Date().toISOString();
    const nextId=existing?.id||'HWY-R-LOCAL-'+(0, host.uid)();
    const saved={...(existing||{}),...payload,id:nextId,updatedAt:now,createdAt:existing?.createdAt||existing?.created_at||now};
    if(existing){
     const idx=existingRoutes.findIndex(x=>x.id===existing.id);
     if(idx>=0)existingRoutes[idx]=saved;
    }else{
     existingRoutes.unshift(saved);
    }
    routeIdByKey.set(`${owner}|${rCode}`,nextId);
   }
   routeSavedCount++;
  }
  for(const sec of merged.sections){
   const owner='DOH';
   const rCode=String(sec.route_code||'');
   const routeId=routeIdByKey.get(`${owner}|${rCode}`);
   if(!routeId)throw Error(`ไม่พบรหัสสายทางอ้างอิงสำหรับ ทล.${rCode} ตอน ${sec.section_code}`);
   // Match discontinuous sections by (route_id, section_code, km_start_m, km_end_m) so pieces like 4157 0101 stay distinct.
   const existing=existingSections.find(s=>
    String(s.routeId??s.route_id)===String(routeId)&&
    String(s.sectionCode??s.section_code)===String(sec.section_code)&&
    Number(s.kmStartM??s.km_start_m)===Number(sec.km_start_m)&&
    Number(s.kmEndM??s.km_end_m)===Number(sec.km_end_m)
   );
   const payload={
    ...(existing?.id?{id:existing.id}:{}),
    route_id:routeId,
    section_code:sec.section_code,
    section_name:sec.section_name,
    origin_name:sec.origin_name||null,
    destination_name:sec.destination_name||null,
    km_start_m:sec.km_start_m,
    km_end_m:sec.km_end_m,
    district_code:sec.district_code??existing?.districtCode??existing?.district_code??null,
    subdistrict_code:sec.subdistrict_code??existing?.subdistrictCode??existing?.subdistrict_code??null,
    province_name:sec.province_name||host.DEFAULT_HIGHWAY_CONFIG.defaultProvince,
    ...(allowGeometry&&sec.referenceGeom?{reference_geom:sec.referenceGeom}:{}),
    km_direction_status:allowGeometry&&sec.referenceGeom?(sec.km_direction_status||'unconfirmed'):(existing?.kmDirectionStatus??existing?.km_direction_status??'unconfirmed'),
    is_active:sec.is_active!==false,
    source_system:sec.source_system||'doh_roadnet',
    source_dataset_version:sourceDatasetVersion,
    source_record_id:sec.source_record_id??existing?.sourceRecordId??existing?.source_record_id??null
   };
   if(useCloud){
    await host.cloud.upsertHighwaySectionCloud(payload);
   }else{
    const now=new Date().toISOString();
    const nextId=existing?.id||'HWY-S-LOCAL-'+(0, host.uid)();
    const previousGeometry=existing?.referenceGeom??existing?.reference_geom??null;
    const hasNewGeometry=Object.hasOwn(payload,'reference_geom');
    const geometryChanged=hasNewGeometry&&JSON.stringify(payload.reference_geom)!==JSON.stringify(previousGeometry);
    const nextGeometryRevision=existing?(Number(existing.geometryRevision??existing.geometry_revision)||1)+Number(geometryChanged):1;
    const saved={...(existing||{}),...payload,id:nextId,...(hasNewGeometry?{referenceGeom:payload.reference_geom}:{}),geometryRevision:nextGeometryRevision,updatedAt:now,createdAt:existing?.createdAt||existing?.created_at||now};
    if(existing){
     const idx=existingSections.findIndex(x=>x.id===existing.id);
     if(idx>=0)existingSections[idx]=saved;
    }else{
     existingSections.unshift(saved);
    }
   }
   sectionSavedCount++;
  }
  if(useCloud){
   await loadHighwayRegistry(true);
  }else{
   highwayState.registryData={...(highwayState.registryData||{}),routes:existingRoutes,sections:existingSections};
  }
  const withGeomCount=allowGeometry?merged.sections.filter(s=>s.hasGeometry).length:0;
  imp.bundleCommitResult={routesCount:routeSavedCount,sectionsCount:sectionSavedCount,withGeomCount};
  (0, host.toast)(`นำเข้าทะเบียนทางหลวงสำเร็จ ${routeSavedCount} สายทาง · ${sectionSavedCount} ตอนควบคุม`);
 }catch(e){
  imp.error=e.message||'นำเข้าทะเบียนสายทางและตอนควบคุมไม่สำเร็จ';
  (0, host.toast)(imp.error,true);
 }finally{
  imp.busy=false;
  (0, host.render)();
 }
}
async function commitHighwayImportBatch(batchId){
 const imp=highwayState.importState;
 if(imp.blockedRowBatches.has(batchId)||hwRowCsvReadPending(imp))return;
 hwInvalidateRowCsvRead(imp);
 imp.busy=true;imp.error='';(0, host.render)();
 try{
  const useCloud=host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.commitHighwayImportCloud==='function';
  const batch=imp.activeBatch?.id===batchId?imp.activeBatch:imp.batches.find(item=>item.id===batchId);
  const guarded=batch?.kind==='row_csv';
  if(!batch||(guarded&&!useCloud))throw Error('กรุณาโหลดชุดนำเข้าและเชื่อมต่อใหม่');
  if(guarded)await requireRowLedgerShape(false,imp.activeBatchRows.some(row=>needsRowDecimal(row.normalized)));
  const res=useCloud?await host.cloud.commitHighwayImportCloud(batchId,guarded):hwLocalCommitBatch(batchId);
  imp.activeBatch=res.batch||null;
  if(useCloud){
   const detail=await host.cloud.loadHighwayImportBatchCloud(batchId);
   imp.activeBatchRows=Array.isArray(detail?.rows)?detail.rows:[];
   await loadHighwayPhase2Cloud();
  }else{
   imp.activeBatchRows=imp.activeBatch?._localRows||[];
  }
  (0, host.toast)(`ยืนยันนำเข้าสำเร็จ ${res.committed??0} แถว (ข้าม ${res.skipped??0} แถว)`);
 }catch(e){
  const failed=imp.activeBatch?.id===batchId?imp.activeBatch:imp.batches.find(batch=>batch.id===batchId);
  const overlap=rowCsvOverlapMessage(failed?.kind==='row_csv'||e.rowOverlap?'row':'',e);
  const needsRowReview=Boolean(overlap)||(failed?.kind==='row_csv'&&e.code==='40001');
  if(needsRowReview)imp.blockedRowBatches.add(batchId);
  imp.error=overlap?overlap+' · กรุณาตรวจไฟล์และพักข้อมูลเป็นชุดใหม่ก่อนยืนยัน':e.message||'ยืนยันนำเข้าไม่สำเร็จ';
  // Keep the studio's accessible inline alert from being obscured by duplicate feedback.
  if(!needsRowReview||!highwayState.importDialogOpen)(0, host.toast)(imp.error,true);
 }finally{
  imp.busy=false;
  (0, host.render)();
 }
}
async function discardHighwayImportBatch(batchId){

 const imp=highwayState.importState;
 if(hwRowCsvReadPending(imp))return;
 imp.busy=true;imp.error='';(0, host.render)();
 try{
  const useCloud=host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.discardHighwayImportCloud==='function';
  const res=useCloud?await host.cloud.discardHighwayImportCloud(batchId):hwLocalDiscardBatch(batchId);
  imp.activeBatch=res.batch||null;
  if(useCloud)await loadHighwayPhase2Cloud();
  (0, host.toast)('ยกเลิกชุดนำเข้าแล้ว (สามารถอัปโหลดไฟล์เดิมใหม่ได้)');
 }catch(e){
  imp.error=e.message||'ยกเลิกชุดนำเข้าไม่สำเร็จ';
  (0, host.toast)(imp.error,true);
 }finally{
  imp.busy=false;
  (0, host.render)();
 }
}
async function openHighwayImportBatch(batchId){

 const imp=highwayState.importState;
 if(hwRowCsvReadPending(imp))return;
 imp.busy=true;imp.error='';(0, host.render)();
 try{
  const useCloud=host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.loadHighwayImportBatchCloud==='function';
  if(useCloud){
   const res=await host.cloud.loadHighwayImportBatchCloud(batchId);
   imp.activeBatch=res?.batch||null;
   imp.activeBatchRows=Array.isArray(res?.rows)?res.rows:[];
  }else{
   const b=(imp.batches||[]).find(x=>x.id===batchId)||null;
   imp.activeBatch=b;
   imp.activeBatchRows=b?._localRows||[];
  }
  imp.summary=imp.activeBatch?{
   total:imp.activeBatch.row_count??imp.activeBatchRows.length,
   valid:imp.activeBatchRows.filter(r=>r.normalized&&!(r.errors||[]).length).length,
   invalid:imp.activeBatchRows.filter(r=>(r.errors||[]).length>0).length,
   withGeometry:imp.activeBatchRows.filter(r=>r.normalized?.geometry).length,
   totalLengthM:imp.activeBatchRows.reduce((s,r)=>s+(Number(r.normalized?.length_m)||0),0),
   fileErrors:[],fileWarnings:[],canStage:false
  }:null;
 }catch(e){
  imp.error=e.message||'โหลดรายละเอียดชุดนำเข้าไม่สำเร็จ';
  (0, host.toast)(imp.error,true);
 }finally{
  imp.busy=false;
  (0, host.render)();
 }
}

const rowReportWidthKey='pn-weekly:row-report-widths:v1';
const pavementReportWidthKey='pn-weekly:pavement-report-widths:v1';
const rowReportWidthLabels={
 general:['ลำดับที่','ชื่อตอน','ตอนควบคุม','ระหว่าง กม. - กม.','ซ้ายทาง','ขวาทาง','รวม'],
 roadnet:['กม.เริ่มต้น','กม.สิ้นสุด','ความกว้างทั้งหมด','เขตทางซ้าย','เขตทางขวา','หลักฐานอ้างอิง','สถานะ','หมายเหตุ']
};
const reportWidthConfig=scope=>scope==='pavement'
 ?{key:pavementReportWidthKey,labels:PAVEMENT_REPORT_WIDTH_LABELS}
 :{key:rowReportWidthKey,labels:rowReportWidthLabels};
let lastRowReportTemplate='general';
let lastPavementReportTemplate='general';
const defaultRowReportWidths=(kind,scope='row')=>reportWidthConfig(scope).labels[kind].map(()=>100);
function getRowReportWidths(kind,scope='row'){
 const cfg=reportWidthConfig(scope);
 try{
  const values=JSON.parse(localStorage.getItem(cfg.key)||'{}')[kind];
  if(Array.isArray(values)&&values.length===cfg.labels[kind].length&&values.every(v=>Number.isInteger(v)&&v>=80&&v<=150))return values;
 }catch{}
 return defaultRowReportWidths(kind,scope);
}
function saveRowReportWidths(kind,values,scope='row'){
 const key=reportWidthConfig(scope).key;
 let stored={};try{stored=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
 localStorage.setItem(key,JSON.stringify({...stored,[kind]:values}));
}
function rowReportSettingsMarkup(){
 const action=host.renderModalAction;
 return '<section class="hw-row-form-settings" id="hw-row-settings-panel" hidden aria-label="ตั้งค่าแบบฟอร์ม"><p class="hint">ความกว้างเทียบกับแบบเดิม (%) · บันทึกแยกตามรูปแบบในเบราว์เซอร์นี้</p><div class="hw-row-width-grid" id="hw-row-width-fields"></div><p role="status" id="hw-row-width-status" class="hint"></p><div class="dialog-actions">'+
 action('retry',{id:'hw-row-width-reset',label:'คืนค่าเริ่มต้น'})+action('save',{id:'hw-row-width-save',label:'บันทึกค่ารูปแบบ'})+'</div></section>';
}
function bindRowReportSettings(choice,onSave=()=>{},scope='row'){
 const $=host.$,panel=$('#hw-row-settings-panel'),fields=$('#hw-row-width-fields'),status=$('#hw-row-width-status');
 const draw=(values=getRowReportWidths(choice.value,scope))=>{
  fields.innerHTML=reportWidthConfig(scope).labels[choice.value].map((label,i)=>'<label class="field">'+label+' (%)<input type="number" min="80" max="150" step="1" required data-row-report-width="'+i+'" value="'+values[i]+'"></label>').join('');
  status.textContent='';
 };
 $('#hw-row-width-reset').onclick=()=>draw(defaultRowReportWidths(choice.value,scope));
 $('#hw-row-width-save').onclick=()=>{
  const inputs=[...fields.querySelectorAll('input')];
  if(inputs.some(x=>!x.checkValidity())){status.textContent='กรุณาระบุความกว้าง 80–150% ทุกช่อง';inputs.find(x=>!x.checkValidity())?.focus();return;}
  try{saveRowReportWidths(choice.value,inputs.map(x=>Number(x.value)),scope);status.textContent='บันทึกค่ารูปแบบนี้แล้ว';onSave();}
  catch{status.textContent='ไม่สามารถบันทึกค่าในเบราว์เซอร์นี้';}
 };
 draw();
 return {panel,draw};
}
function openFormSettingsDialog(title,scope){
 const $=host.$;
 host.modal(title,'<label class="field">รูปแบบรายงาน<select id="hw-row-settings-template"><option value="general">มาตรฐาน</option><option value="roadnet">Roadnet</option></select></label>'+rowReportSettingsMarkup());
 const choice=$('#hw-row-settings-template');
 choice.value=scope==='pavement'?lastPavementReportTemplate:lastRowReportTemplate;
 const settings=bindRowReportSettings(choice,()=>{},scope);
 settings.panel.hidden=false;
 choice.onchange=()=>{if(scope==='pavement')lastPavementReportTemplate=choice.value;else lastRowReportTemplate=choice.value;settings.draw();};
}
const openRowFormSettings=()=>openFormSettingsDialog('ตั้งค่าแบบฟอร์มบัญชีเขตทาง','row');
const openPavementFormSettings=()=>openFormSettingsDialog('ตั้งค่าแบบฟอร์มบัญชีผิวทาง','pavement');

function openHighwayReportDialog(label,{pending=false,previewTitle='ตัวอย่างรายงานบัญชีเขตทาง'}={}){
 const actions=(0,host.renderModalAction);
 const reportType='<label class="field hw-report-template-field">รูปแบบรายงาน<select id="hw-row-report-template"><option value="general">มาตรฐาน</option><option value="roadnet">Roadnet</option></select></label>';
 const settingsBtn=pending?'':actions('edit',{id:'hw-row-report-settings',label:'ตั้งค่าแบบฟอร์ม'});
 const exportButtons='<div class="dialog-actions hw-report-actions">'+
  actions('export',{id:'hw-row-report-xlsx',label:'ดาวน์โหลด Excel',variant:'primary',disabled:pending})+
  '<span id="hw-row-report-print-actions">'+actions('print',{id:'hw-row-report-print',label:'พิมพ์ / บันทึก PDF',disabled:true})+
  actions('export',{id:'hw-row-report-image',label:'ดาวน์โหลดภาพ',disabled:true})+'</span></div>';
 const dialogText='<div class="hw-report-toolbar"><div class="hw-report-toolbar-main">'+reportType+settingsBtn+'</div>'+exportButtons+'</div>'+
  (pending?'':rowReportSettingsMarkup())+
  '<p class="hint hw-report-status" role="status" id="hw-row-report-status">'+(pending?'ยังไม่มีเทมเพลตรายงานสำหรับตารางนี้':'')+'</p>'+
  (pending?'':'<iframe id="hw-row-report-preview" class="p301-preview hw-report-preview" title="'+(0,host.esc)(previewTitle)+'" hidden></iframe>');
 (0,host.modal)('พิมพ์ / รายงาน'+label,dialogText);
 for(const [id,short] of [['xlsx','Excel'],['print','PDF'],['image','ภาพ']]){
  const action=(0,host.$)('#hw-row-report-'+id);
  action.dataset.shortLabel=short;
  action.title=action.getAttribute('aria-label');
 }
 if(pending){
  const template=(0,host.$)('#hw-row-report-template'), extra=(0,host.$)('#hw-row-report-print-actions');
  template.onchange=()=>{extra.hidden=false;};
 }
}
function openPendingHighwayTableReport(){
 const labels={search:'ค้นหาและสรุป',routes:'ทะเบียนสายทาง',sections:'ตอนควบคุม'};
 const label=labels[highwayState.tab];
 if(label)openHighwayReportDialog(label,{pending:true});
}

function openRowReport(){
 const token=rowScope(),control=highwayState.registryData,source=highwayState.rowSegments,filters=JSON.stringify(highwayState.rowFilters);
 const usable=()=>host.view==='highways'&&highwayState.tab==='row'&&host.online&&host.cloudMode&&
  highwayState.loaded&&!highwayState.loading&&!highwayState.error&&!highwayState.isSyntheticFallback&&rowStatus()==='ready'&&
  sameRowScope(token,rowScope())&&highwayState.registryData===control&&highwayState.rowSegments===source&&JSON.stringify(highwayState.rowFilters)===filters;
 if(!usable())return (0,host.toast)('บัญชีเขตทางยังไม่พร้อม กรุณาโหลดข้อมูลล่าสุดแล้วลองใหม่',true);
 const vm=hwRowViewModel(),rows=vm.filteredSegments;
 if(!rows.length)return (0,host.toast)('ไม่พบรายการบัญชีเขตทางตามตัวกรอง',true);
 const rawById=new Map(source.map(row=>[String(row.id),row]));
 if(rows.some(row=>{const raw=rawById.get(String(row.id));return !raw||raw.isReadOnlySample||(raw.sourceSystem??raw.source_system)==='synthetic_phase2_sample';}))
  return (0,host.toast)('ไม่สามารถส่งออกรายงานที่มีข้อมูลตัวอย่าง',true);
 const ids=new Set(rows.map(row=>row.sectionId));
 const sections=vm.sectionOptions.filter(s=>ids.has(s.id)&&s.isActive);
 const depotId=highwayState.rowFilters.depotId, depotName=depotId?(control.depots||[]).find(d=>String(d.id)===String(depotId))?.name:'';
 if(depotId&&!depotName)return (0,host.toast)('ไม่พบชื่อหมวดทางหลวงที่เลือก กรุณาโหลดข้อมูลล่าสุด',true);
   const sectionIds=vm.selectedSectionIds,asOf=new Date(),zip=host.zip;
 openHighwayReportDialog('บัญชีเขตทาง');
const $=host.$,choice=$('#hw-row-report-template'),status=$('#hw-row-report-status'),save=$('#hw-row-report-xlsx');
 const frame=$('#hw-row-report-preview'),print=$('#hw-row-report-print'),image=$('#hw-row-report-image'),printActions=$('#hw-row-report-print-actions');
 const general=()=>choice.value==='general';
 const scales=()=>getRowReportWidths(choice.value).map(v=>v/100);
 const settings=bindRowReportSettings(choice,()=>{layout=null;loaded=false;previewVersion++;paint();});
 $('#hw-row-report-settings').onclick=()=>{settings.panel.hidden=!settings.panel.hidden;if(!settings.panel.hidden)settings.draw();};
 const open=()=>choice.isConnected&&choice.closest('dialog')?.open;
 let model,roadnetModel,layout,resolvedGroups,loaded=false,preparing=false,imageBusy=false,previewVersion=0;
 const fresh=()=>{
  if(!open())return false;
  if(usable())return true;
  save.disabled=true;if(print)print.disabled=image.disabled=true;
  status.textContent='ข้อมูลหรือตัวกรองเปลี่ยน กรุณาปิดแล้วเปิดรายงานใหม่';return false;
 };
 const reportInput={rows,sections,asOf,sectionIds,depotName};
 const resolveSections=input=>resolvedGroups??=resolveRowReportGroups(input);
 const reportModel=()=>model??=buildRowGeneralReportModel(reportInput,{formatStation:host.pnRowChainage.format,resolveSections});
 const roadnetReportModel=()=>roadnetModel??=buildRowRoadnetReportModel(reportInput,{formatStation:host.pnRowChainage.format,resolveSections});
 const selectedModel=()=>general()?reportModel():roadnetReportModel();
 const excel=(data,filename,type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')=>(0,host.download)(data,filename,type,{timestamp:false,preserveSpaces:true});
 const paint=()=>{
  if(!fresh())return;
  save.disabled=false;
    try{status.textContent='ใช้ทุกรายการตามตัวกรองปัจจุบัน '+rows.length+' รายการ · '+resolveSections(reportInput).length+' ตอนควบคุม'+(vm.sectionScopeWarning?' · '+vm.sectionScopeWarning:'');}
  catch(e){save.disabled=true;status.textContent=e.message;return;}
  if(!frame)return;
  frame.hidden=!loaded;printActions.hidden=false;
  print.disabled=!loaded;image.disabled=!loaded||imageBusy;
  if(!layout&&!preparing)void preview();
 };
 const preview=async()=>{
  preparing=true;const version=previewVersion,kind=choice.value;
  try{
   const current=selectedModel();
   await document.fonts.load(rowGeneralReportFont);
   if(!fresh()||kind!==choice.value||version!==previewVersion)return;
   const canvas=document.createElement('canvas').getContext('2d');
   canvas.font=rowGeneralReportFont;
   layout=(kind==='general'?layoutRowGeneralReport:layoutRowRoadnetReport)(current,text=>canvas.measureText(text).width,scales());
   frame.onload=async()=>{
    const doc=frame.contentDocument;
    if(!doc?.querySelector('.row-general-paper'))return;
    await doc.fonts.ready;
    if(!fresh()||version!==previewVersion)return;
    doc.title=current.filenameStem;loaded=true;paint();
   };
   frame.srcdoc=(0,host.p301PreviewHTML)(rowGeneralReportHTML(layout));
  }catch(e){if(open()&&version===previewVersion)status.textContent=e.message;}
  finally{preparing=false;if(version!==previewVersion&&open())paint();}
 };
 choice.onchange=()=>{lastRowReportTemplate=choice.value;settings.draw();layout=null;loaded=false;previewVersion++;paint();};paint();
 save.onclick=()=>{
  if(!fresh())return;
  try{
   const {blob,filename}=general()?buildRowGeneralWorkbook(reportModel(),{zip,columnScale:scales()}):
    buildRowRoadnetWorkbook(reportInput,{zip,formatStation:host.pnRowChainage.format,resolveSections,columnScale:scales().every(v=>v===1)?undefined:scales()});
   excel(blob,filename);
  }catch(e){status.textContent=e.message;}
 };
 if(print)print.onclick=()=>{if(fresh()&&loaded)frame.contentWindow.print();};
 if(image)image.onclick=async()=>{
  if(!fresh()||!loaded||imageBusy)return;
  const version=previewVersion; imageBusy=true;image.disabled=true;
  try{
   const images=await (0,host.documentImageBlobs)(rowGeneralImageDocument(layout)),stem=selectedModel().filenameStem;
   if(!fresh()||version!==previewVersion)return;
   if(images.length===1)excel(images[0],stem+'.png','image/png');
   else{
    const files={};
    for(const [i,blob] of images.entries())files[stem+'-หน้า-'+(i+1)+'.png']=new Uint8Array(await blob.arrayBuffer());
    if(fresh()&&version===previewVersion)excel(zip(files),stem+'.zip','application/zip');
   }
  }catch(e){if(open()&&version===previewVersion)status.textContent=e.message;}
  finally{imageBusy=false;if(open()&&usable())image.disabled=!loaded;}
 };

}

function openPavementReport(){
 const usesScope=deferredRowReads()||deferPavementReads;
 const token=usesScope?rowScope():null,control=highwayState.registryData,source=highwayState.pavementSegments,filters=JSON.stringify(highwayState.pavementFilters);
 const pavementReady=()=>!pavementStatus()||pavementStatus()==='ready';
 const usable=()=>host.view==='highways'&&highwayState.tab==='pavement'&&host.online&&host.cloudMode&&
  highwayState.loaded&&!highwayState.loading&&!highwayState.error&&!highwayState.isSyntheticFallback&&pavementReady()&&
  (!usesScope||sameRowScope(token,rowScope()))&&highwayState.registryData===control&&highwayState.pavementSegments===source&&JSON.stringify(highwayState.pavementFilters)===filters;
 if(!usable())return (0,host.toast)('บัญชีผิวทางยังไม่พร้อม กรุณาโหลดข้อมูลล่าสุดแล้วลองใหม่',true);
 const vm=hwPavementViewModel();
 if(!vm.filteredSegments.length)return (0,host.toast)('ไม่พบรายการบัญชีผิวทางตามตัวกรอง',true);
 const rawById=new Map((source||[]).map(row=>[String(row.id),row]));
 if(vm.filteredSegments.some(row=>{const raw=rawById.get(String(row.id));return !raw||raw.isReadOnlySample||(raw.sourceSystem??raw.source_system)==='synthetic_phase2_sample';}))
  return (0,host.toast)('ไม่สามารถส่งออกรายงานที่มีข้อมูลตัวอย่าง',true);
 // Preserve canonical filtered order while keeping raw DB-only fields (eq, mission, lane_details, road_type/form).
 const rows=vm.filteredSegments.map(row=>{
  const raw=rawById.get(String(row.id))??{};
  const laneDetails=Array.isArray(row.laneDetails)&&row.laneDetails.length?row.laneDetails:(Array.isArray(raw.lane_details)?raw.lane_details:(Array.isArray(raw.laneDetails)?raw.laneDetails:[]));
  return {...row,laneDetails,eq:row.eq??raw.eq??null,mission:row.mission??raw.mission??null,roadType:row.recordedRoadType||raw.road_type||raw.roadType||row.roadType||'',roadForm:row.roadForm||raw.road_form||raw.roadForm||'',note:row.note||raw.note||''};
 });
 const ids=new Set(rows.map(row=>row.sectionId));
 const sections=vm.sectionOptions.filter(s=>ids.has(s.id)&&s.isActive);
 const depots=control.depots||[],depotId=highwayState.pavementFilters.depotId,depotName=depotId?depots.find(d=>String(d.id)===String(depotId))?.name:'';
 if(depotId&&!depotName)return (0,host.toast)('ไม่พบชื่อหมวดทางหลวงที่เลือก กรุณาโหลดข้อมูลล่าสุด',true);
 const sectionIds=vm.selectedSectionIds,asOf=new Date(),zip=host.zip;
 openHighwayReportDialog('บัญชีผิวทาง',{previewTitle:'ตัวอย่างรายงานบัญชีผิวทาง'});
 const $=host.$,choice=$('#hw-row-report-template'),status=$('#hw-row-report-status'),save=$('#hw-row-report-xlsx');
 const frame=$('#hw-row-report-preview'),print=$('#hw-row-report-print'),image=$('#hw-row-report-image'),printActions=$('#hw-row-report-print-actions');
 const general=()=>choice.value==='general';
 const scales=()=>getRowReportWidths(choice.value,'pavement').map(v=>v/100);
 const settings=bindRowReportSettings(choice,()=>{layout=null;loaded=false;previewVersion++;paint();},'pavement');
 $('#hw-row-report-settings').onclick=()=>{settings.panel.hidden=!settings.panel.hidden;if(!settings.panel.hidden)settings.draw();};
 const open=()=>choice.isConnected&&choice.closest('dialog')?.open;
 let model,roadnetModel,layout,resolvedGroups,loaded=false,preparing=false,imageBusy=false,previewVersion=0;
 const fresh=()=>{
  if(!open())return false;
  if(usable())return true;
  save.disabled=true;if(print)print.disabled=image.disabled=true;
  status.textContent='ข้อมูลหรือตัวกรองเปลี่ยน กรุณาปิดแล้วเปิดรายงานใหม่';return false;
 };
 const reportInput={rows,sections,depots,depotName,asOf,sectionIds};
 const resolveSections=input=>resolvedGroups??=resolveRowReportGroups(input);
 const generalReportModel=()=>model??=buildPavementGeneralReportModel(reportInput,{formatStation:host.pnRowChainage.format,resolveSections});
 const roadnetReportModel=()=>roadnetModel??=buildPavementRoadnetReportModel(reportInput,{formatStation:host.pnRowChainage.format,resolveSections});
 const selectedModel=()=>general()?generalReportModel():roadnetReportModel();
 const emit=(data,filename,type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')=>(0,host.download)(data,filename,type,{timestamp:false,preserveSpaces:true});
 const paint=()=>{
  if(!fresh())return;
  save.disabled=false;
  try{status.textContent='ใช้ทุกรายการตามตัวกรองปัจจุบัน '+rows.length+' รายการ · '+resolveSections(reportInput).length+' ตอนควบคุม'+(vm.sectionScopeWarning?' · '+vm.sectionScopeWarning:'');}
  catch(e){save.disabled=true;status.textContent=e.message;return;}
  if(!frame)return;
  frame.hidden=!loaded;printActions.hidden=false;
  print.disabled=!loaded;image.disabled=!loaded||imageBusy;
  if(!layout&&!preparing)void preview();
 };
 const preview=async()=>{
  preparing=true;const version=previewVersion,kind=choice.value;
  try{
   const current=selectedModel();
   await document.fonts.load(pavementReportFont);
   if(!fresh()||kind!==choice.value||version!==previewVersion)return;
   const canvas=document.createElement('canvas').getContext('2d');
   canvas.font=pavementReportFont;
   layout=(kind==='general'?layoutPavementGeneralReport:layoutPavementRoadnetReport)(current,text=>canvas.measureText(text).width,scales());
   frame.onload=async()=>{
    const doc=frame.contentDocument;
    if(!doc?.querySelector('.pavement-report-paper'))return;
    await doc.fonts.ready;
    if(!fresh()||version!==previewVersion)return;
    doc.title=current.filenameStem;loaded=true;paint();
   };
   frame.srcdoc=(0,host.p301PreviewHTML)(pavementReportHTML(layout));
  }catch(e){if(open()&&version===previewVersion)status.textContent=e.message;}
  finally{preparing=false;if(version!==previewVersion&&open())paint();}
 };
 choice.onchange=()=>{lastPavementReportTemplate=choice.value;settings.draw();layout=null;loaded=false;previewVersion++;paint();};paint();
 save.onclick=()=>{
  if(!fresh())return;
  try{
   const {blob,filename}=general()?buildPavementGeneralWorkbook(generalReportModel(),{zip,columnScale:scales()}):
    buildPavementRoadnetWorkbook(roadnetReportModel(),{zip,columnScale:scales()});
   emit(blob,filename);
  }catch(e){status.textContent=e.message;}
 };
 if(print)print.onclick=()=>{if(fresh()&&loaded)frame.contentWindow.print();};
 if(image)image.onclick=async()=>{
  if(!fresh()||!loaded||imageBusy)return;
  const version=previewVersion;imageBusy=true;image.disabled=true;
  try{
   const images=await (0,host.documentImageBlobs)(pavementImageDocument(layout)),stem=selectedModel().filenameStem;
   if(!fresh()||version!==previewVersion)return;
   if(images.length===1)emit(images[0],stem+'.png','image/png');
   else{
    const files={};
    for(const [i,blob] of images.entries())files[stem+'-หน้า-'+(i+1)+'.png']=new Uint8Array(await blob.arrayBuffer());
    if(fresh()&&version===previewVersion)emit(zip(files),stem+'.zip','application/zip');
   }
  }catch(e){if(open()&&version===previewVersion)status.textContent=e.message;}
  finally{imageBusy=false;if(open()&&usable())image.disabled=!loaded;}
 };
}

function highwayBulkDeleteReason(owner,ids){
 if(owner==='routes')return 'ทะเบียนสายทางยังไม่รองรับการลบที่เลือก การปิดใช้งานไม่ใช่การลบ';
 if(owner==='pavement'||owner==='row')return 'บัญชีนี้รองรับการเก็บถาวรทีละรายการจากปุ่มจัดการท้ายแถว ไม่รองรับการลบที่เลือก';
 if(ids.length>1)return 'การตรวจข้อมูลที่เชื่อมและลบตอนควบคุมรองรับทีละรายการเท่านั้น';
 if(!host.online||!rowConnection()||highwayState.isSyntheticFallback||typeof host.cloud.readHighwaySectionDeleteCloud!=='function')return 'ยังตรวจข้อมูลที่เชื่อมอยู่ไม่ได้ จึงยังไม่สามารถลบได้';
 return '';
}
function highwayBulkSelection(owner,action,ids,opener){
 if(!['search','routes','sections','pavement','row'].includes(owner))return;
 if(action==='deleteReason')return highwayBulkDeleteReason(owner,ids);
 if(!ids.length||host.view!=='highways'||highwayState.tab!==owner)throw Error('กรุณาเลือกรายการในตารางปัจจุบันอีกครั้ง');
 const values=new Set(ids.map(String)),model=owner==='pavement'?hwPavementViewModel():owner==='row'?hwRowViewModel():hwViewModel();
 const source=(owner==='pavement'||owner==='row')?model.filteredSegments:owner==='routes'?model.filteredRoutes:model.filteredSections;
 const rows=(source??[]).filter(row=>values.has(String(row.id)));
 if(rows.length!==values.size)throw Error('ข้อมูลตามตัวกรองเปลี่ยนแล้ว กรุณาเลือกใหม่');
 const field=(row,a,b)=>row[a]??row[b], real=row=>!row.isReadOnlySample&&!String(field(row,'sourceSystem','source_system')??'').startsWith('synthetic_');
 const routeById=new Map((highwayState.registryData.routes??[]).map(row=>[String(row.id),row]));
 const sectionById=new Map((highwayState.registryData.sections??[]).map(row=>[String(row.id),row]));
 const inspect=row=>{
  const issues=[];
  if(highwayState.isSyntheticFallback||!real(row))issues.push('เป็นข้อมูลตัวอย่าง');
  const route=owner==='routes'?row:routeById.get(String(field(row,'routeId','route_id')??''));
  const section=owner==='search'||owner==='sections'?row:sectionById.get(String(field(row,'sectionId','section_id')??''));
  const parent=section&&routeById.get(String(field(section,'routeId','route_id')??''));
  const routeCode=field(row,'routeCode','route_code')??field(parent??route??{},'routeCode','route_code')??'';
  const sectionCode=field(row,'sectionCode','section_code')??field(section??{},'sectionCode','section_code')??'';
  if(!/^\d{4}$/.test(String(routeCode)))issues.push('เลขสายทางไม่ครบ 4 หลัก');
  if(owner==='routes'){
   if(!String(field(row,'officialName','official_name')??'').trim())issues.push('ไม่ระบุชื่อสายทาง');
  }else{
   if(!/^\d{4}$/.test(String(sectionCode)))issues.push('รหัสตอนควบคุมไม่ครบ 4 หลัก');
   if(!parent)issues.push('ไม่พบสายทางต้นสังกัดในทะเบียน');
   const start=field(row,'kmStartM','km_start_m'),end=field(row,'kmEndM','km_end_m');
   if(!(owner==='row'?Number.isFinite(start)&&Number.isFinite(end):Number.isSafeInteger(start)&&Number.isSafeInteger(end))||start<0||end<=start)issues.push('ช่วง กม. ไม่ถูกต้อง');
   if(owner==='pavement'||owner==='row'){
    if(!section)issues.push('ไม่พบตอนควบคุมในทะเบียน');
    else if(start<field(section,'kmStartM','km_start_m')||end>field(section,'kmEndM','km_end_m'))issues.push('ช่วง กม. อยู่นอกตอนควบคุม');
    for(const [a,b,label] of owner==='pavement'?[['lanesLeft','lanes_left','จำนวนช่องซ้าย'],['lanesRight','lanes_right','จำนวนช่องขวา']]:[['rowWidthLeftM','row_width_left_m','ความกว้างซ้าย'],['rowWidthRightM','row_width_right_m','ความกว้างขวา']]){
     const value=field(row,a,b);
     if(value==null||value==='')issues.push('ไม่ระบุ'+label);
     else if(!Number.isFinite(Number(value))||Number(value)<0||(owner==='pavement'&&!Number.isInteger(Number(value))))issues.push(label+'ไม่ถูกต้อง');
    }
   }
  }
  return {label:[routeCode,sectionCode].filter(Boolean).join(' ')||'ไม่ระบุรหัส',issues};
 };
 if(action==='review'){
  const findings=rows.map(inspect),count=findings.filter(row=>row.issues.length).length,esc=host.esc;
  host.modal('ตรวจข้อมูลที่เลือก '+rows.length+' รายการ','<p>พบข้อที่ต้องตรวจ '+count+' รายการ · ตรวจจากข้อมูลที่โหลดไว้ ไม่ได้บันทึกผลหรือเปลี่ยนข้อมูล</p><ul>'+findings.map(row=>'<li><strong>'+esc(row.label)+'</strong> · '+esc(row.issues.join(' / ')||'ไม่พบปัญหาตามเงื่อนไขที่ตรวจ')+'</li>').join('')+'</ul><div class="dialog-actions">'+host.renderModalAction('close',{hook:'data-modal-cancel'})+'</div>');
  return;
 }
 if(action==='delete'){
  const reason=highwayBulkDeleteReason(owner,ids);
  if(reason)throw Error(reason);
  return previewControlSectionDelete(opener,String(rows[0].id),true);
 }
 if(action!=='export')return;
 if(highwayState.isSyntheticFallback||rows.some(row=>!real(row)))throw Error('รายการที่เลือกมีข้อมูลตัวอย่าง จึงไม่สามารถส่งออกได้');
 if(owner==='pavement'||owner==='row')return exportHighwaySegments(owner+'-csv',rows);
 let csv;
 if(owner==='routes'){
  const cell=value=>'"'+String(value??'').replace(/"/g,'""')+'"';
  csv='\uFEFFRoad No.,Road Name\r\n'+rows.map(row=>[field(row,'routeCode','route_code'),field(row,'officialName','official_name')].map(cell).join(',')).join('\r\n')+'\r\n';
 }else{
  const result=host.buildVisibleHighwayRegistryCsv([...routeById.values()],rows);
  if(result.count!==rows.length)throw Error('บางรายการที่เลือกมีข้อมูลทะเบียนไม่ครบ กรุณาตรวจข้อมูลก่อนส่งออก');
  csv=result.csv;
 }
 host.download(csv,host.datasetExportStem(owner==='routes'?'ทะเบียนสายทางที่เลือก':'ตอนควบคุมที่เลือก',rows)+'.csv','text/csv;charset=utf-8');
}
function exportHighwaySegments(target,selectedRows=null){
 if(target==='row-geojson')return (0,host.toast)('ยังไม่รองรับการส่งออก GIS ทั้งตาราง กรุณาเปิดแนวเส้นของแถวที่บันทึกแล้ว',true);
 if(target==='registry-csv'){
  if(highwayState.isSyntheticFallback)return (0, host.toast)('ไม่มีข้อมูลทะเบียนจริงสำหรับส่งออก',true);
  const model=hwViewModel();
  const {csv,count}=(0, host.buildVisibleHighwayRegistryCsv)(model.filteredRoutes,model.filteredSections);
  if(!count)return (0, host.toast)('ไม่มีตอนควบคุมตามตัวกรองสำหรับส่งออก',true);
  (0, host.download)(csv,(0, host.datasetExportStem)('ฐานข้อมูลทางหลวง',model.filteredSections)+'.csv','text/csv;charset=utf-8');
  (0, host.toast)(`ส่งออกทะเบียนสายทาง.csv แล้ว (${count} ตอนควบคุม)`);
  return;
 }
  let rows=[];
 let baseName='highway-segments';
 if(target.startsWith('pavement-')){
  rows=hwPavementViewModel().filteredSegments||[];
  baseName='ชุดข้อมูลบัญชีผิวทาง';
 }else if(target.startsWith('row-')){
  rows=hwRowViewModel().filteredSegments||[];
  baseName='ชุดข้อมูลเขตทาง';
 }else if(target.startsWith('import-')){
  const imp=highwayState.importState;
  const srcRows=imp.activeBatch&&imp.activeBatchRows.length?imp.activeBatchRows:(imp.normalizedRows||[]);
  rows=srcRows.filter(r=>r.normalized&&!(r.errors||[]).length).map(r=>r.normalized);
  baseName='ข้อมูลนำเข้าที่ผ่านเกณฑ์';
 }
  if(selectedRows)rows=selectedRows; if(!rows.length)return (0, host.toast)('ไม่มีข้อมูลสำหรับส่งออก',true);
 // Preserve the existing CSV filename contract.
 baseName=(0, host.datasetExportStem)(baseName,rows);
 if(target.endsWith('-csv')){
  if(target==='pavement-csv') {
   const raw=new Map((highwayState.pavementSegments??[]).map(segment=>[String(segment.id),segment]));
   rows=rows.filter(row=>!row.isReadOnlySample&&row.sourceSystem!=='synthetic_phase2_sample').map(row=>{
    const source=raw.get(String(row.id))??{};
    return {...row,laneDetails:source.lane_details??source.laneDetails??[],mission:source.mission??null,
     eq:source.eq??null,roadType:source.road_type??source.roadType??null,pavement_csv_note:source.pavement_csv_note??null};
   });
   if(!rows.length)return (0, host.toast)('ไม่มีข้อมูลจริงสำหรับส่งออก',true);
  }
  const rowCsv=target==='row-csv'||(target==='import-csv'&&highwayState.importState.kind==='row_csv');
  let csv;
  try{
   if(target==='pavement-csv')csv=(0,host.pavementCsv.buildPavementPublicExportCsv)(rows);
   else if(rowCsv)csv=(0,host.buildVisibleHighwaySegmentsCsv)(rows,'row');
   else csv=(0,host.buildSegmentsCsv)(rows);
  }catch(error){return (0,host.toast)(error.message,true);}
  (0, host.download)(csv,`${baseName}.csv`,'text/csv;charset=utf-8');
  (0, host.toast)(`ส่งออก ${baseName}.csv แล้ว (${rows.length} รายการ)`);
 }else if(target.endsWith('-geojson')){
  const fc=(0, host.buildSegmentsGeoJson)(rows.map(row=>Object.hasOwn(row,'recordedGeometry')
   ? {...row,geometry:row.recordedGeometry,referenceGeom:row.recordedGeometry} : row));
  (0, host.download)(JSON.stringify(fc,null,2),`${baseName}.geojson`,'application/geo+json;charset=utf-8');
  (0, host.toast)(`ส่งออก ${baseName}.geojson แล้ว (${rows.length} ฟีเจอร์)`);
 }
}
let directionDismiss=null, directionScope=null, directionOpening=false, directionOpenToken=0;
const directionPlacements=new Map();
const toIntOrNull=v=>{if(v===null||v===undefined||v==='')return null;const n=Number(v);return Number.isSafeInteger(n)?n:null;};
function bindDirectionalLineActions(){
 const connection=rowConnection(),tab=highwayState.tab,stamp=highwayLoadToken;
 const ready=host.view==='highways'&&host.cloudMode&&host.online&&connection&&highwayState.loaded&&!highwayState.isSyntheticFallback&&
   ['routes','sections','pavement'].includes(tab)&&window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches;
 if(!ready||directionScope?.connection!==connection||directionScope?.stamp!==stamp){
   directionOpenToken++;directionOpening=false;directionDismiss?.();directionPlacements.clear();directionScope=ready?{connection,stamp}:null;
 }
 if(!ready)return;
 const [ownerType,attr]={
  routes:['registry','data-hw-edit-route'],sections:['control','data-hw-edit-section'],pavement:['pavement','data-hw-edit-pavement']
 }[tab];
 const hwVm=hwViewModel();
 const sections=hwVm.sections??highwayState.registryData?.sections??[];
 const routeCodeById=new Map((hwVm.routes??highwayState.registryData?.routes??[]).map(r=>[String(r.id??''),r.routeCode??r.route_code??'']));
 const pavList=ownerType==='pavement'?(hwPavementViewModel().filteredSegments??[]):[];
 for(const item of document.querySelectorAll('['+attr+']')){
  if(item.parentElement?.querySelector('[data-hw-direction-owner]'))continue;
  const ownerId=item.getAttribute(attr);
  const pav=ownerType==='pavement'?pavList.find(seg=>String(seg.id)===ownerId):null;
  const linked=sections.flatMap(sec=>{
    const sectionId=String(sec.id??''),routeId=String(sec.routeId??sec.route_id??'');
    const active=sec.isActive??sec.is_active;
    const mine=ownerType==='registry'?routeId===ownerId:ownerType==='control'?sectionId===ownerId:sectionId===String(pav?.sectionId??pav?.section_id??'');
    if(active===false||(!mine&&ownerType!=='pavement')||!routeId||!sectionId)return [];
    const routeCode=sec.routeCode??sec.route_code??routeCodeById.get(routeId)??'';
    const sectionCode=sec.sectionCode??sec.section_code??'';
    const sectionName=sec.sectionName??sec.section_name??'';
    const g=sec.referenceGeom??sec.reference_geom??sec.geometry;
    const line=g?.type==='Feature'?g.geometry:g;
    const parts=line?.type==='LineString'?[line.coordinates]:line?.type==='MultiLineString'?line.coordinates:[];
    const referenceParts=(Array.isArray(parts)?parts:[]).filter(part=>Array.isArray(part)&&part.length>1&&part.every(p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite))).map(part=>part.map(p=>p.slice(0,2)));
    const kmDirection=sec.kmDirectionStatus??sec.km_direction_status,sourceSystem=sec.sourceSystem??sec.source_system;
    const sourceRevision=Number(sec.geometryRevision??sec.geometry_revision);
    const officialAxis=referenceParts.length===1&&['ascending','reversed'].includes(kmDirection)&&['doh_roadnet','manual'].includes(sourceSystem)&&Number.isSafeInteger(sourceRevision)&&sourceRevision>0
      ? {line:kmDirection==='reversed'?referenceParts[0].slice().reverse():referenceParts[0],mode:'provisional-registry',direction:'ascending',anchors:[{km:toIntOrNull(sec.kmStartM??sec.km_start_m),index:0},{km:toIntOrNull(sec.kmEndM??sec.km_end_m),index:referenceParts[0].length-1}]}:null;
    return [{sectionId,routeId,routeCode,sectionCode,sectionName,originName:sec.originName??sec.origin_name,destinationName:sec.destinationName??sec.destination_name,label:(sectionCode+' '+sectionName).trim(),
      referenceParts,officialAxis,
      kmStartM:toIntOrNull(sec.kmStartM??sec.km_start_m),kmEndM:toIntOrNull(sec.kmEndM??sec.km_end_m)}];
  });
  if(!linked.length)continue;
  const asPavement=r=>{
    const roadType=String(r.roadType??r.road_type??r.details?.road_type??r.details?.roadType??'').trim();
    const roadKind=/ขนาน|parallel|frontage/i.test(roadType)?'parallel':/หลัก|main/i.test(roadType)?'main':'unknown';
    return {id:String(r.id??''),sectionId:String(r.sectionId??r.section_id??''),kmStartM:toIntOrNull(r.kmStartM??r.km_start_m),
     kmEndM:toIntOrNull(r.kmEndM??r.km_end_m),lane:String(r.lane??''),roadType,roadKind,lanesLeft:toIntOrNull(r.lanesLeft??r.lanes_left??r.details?.lanes_left??r.details?.lanesLeft),lanesRight:toIntOrNull(r.lanesRight??r.lanes_right??r.details?.lanes_right??r.details?.lanesRight),lanesTotal:toIntOrNull(r.lanesTotal??r.lanes_total??r.details?.lanes_total??r.details?.lanesTotal)};
   };
   const pavementSegment=ownerType==='pavement'&&pav?asPavement(pav):null;
   const pavementOptions=ownerType==='pavement'?[...new Map([...(highwayState.pavementSegments??[]),...pavList]
    .filter(r=>!r.isReadOnlySample&&(r.isActive??r.is_active)!==false).map(r=>[String(r.id),asPavement(r)])).values()]
    .filter(r=>r.id&&linked.some(s=>s.sectionId===r.sectionId)):[];
  const button=document.createElement('button');button.type='button';button.className='btn hw-btn-sm';
  button.dataset.hwDirectionOwner=ownerType;button.textContent='แนวเส้น';
  button.onclick=async event=>{
   event.stopPropagation();
   if(directionDismiss||directionOpening)return;
   directionOpening=true;
   const openToken=++directionOpenToken;
   try{
    const {showDirectionalLineDialog}=await import('./highway-direction-dialog.js');
    if(openToken!==directionOpenToken||directionDismiss||!button.isConnected)return;
    let redraw=false;
    const assertCurrent=()=>{
     if(host.view!=='highways'||!host.online||highwayState.tab!==tab||rowConnection()!==connection||highwayLoadToken!==stamp)
      throw Error('ตอนหรือแหล่งข้อมูลเปลี่ยน กรุณาเปิดใหม่');
    };
    assertCurrent();
    directionDismiss=showDirectionalLineDialog({owner:{ownerType,ownerId},pavementSegment,pavementOptions,sections:linked,assertCurrent,icon:host.miniIcon,mountNativeSmartChoice:host.mountNativeSmartChoice,
     longdoApiKey:['registry','pavement','control'].includes(ownerType)&&hwVm.config.features?.longdoMap!==false?hwVm.config.longdoApiKey:'',
     read:req=>host.cloud.readDirectionLineCloud(req),save:payload=>host.cloud.saveDirectionLineCloud(payload),
     onReadback(receipt){if(ownerType!=='pavement'){directionPlacements.set(receipt.scope.sectionId+':'+receipt.scope.side,receipt);redraw=true;}},
     onClose(){directionDismiss=null;if(redraw&&host.view==='highways'&&highwayState.tab===tab)host.render();else if(button.isConnected)button.focus();}
    });
   }catch(error){
    if(openToken===directionOpenToken)(0, host.toast)(error?.message||'ไม่สามารถเปิดหน้าต่างจัดการแนวเส้นได้',true);
   }finally{
    if(openToken===directionOpenToken)directionOpening=false;
   }
  };
  const details=ownerType==='control'?'[data-hw-section-view]':ownerType==='pavement'?'[data-hw-detail-pavement]':null;
  const mapAction=ownerType==='control'?'[data-hw-show-section-map]':ownerType==='pavement'?'[data-hw-map-pavement]':null;
  if(details){
   const container=item.parentElement;
   (container?.querySelector(mapAction)??container?.querySelector(details)??item).before(button);
  }
  else (item.parentElement?.querySelector('[data-hw-audit-entity]')??item).before(button);
 }
}
function confirmedDirectionalMapFeatures(features,layerMode){
 if(layerMode!=='sections'||!['routes','sections'].includes(highwayState.tab)||!directionPlacements.size)return features;
 return features.flatMap(feature=>{
  const selected=['left','right'].map(side=>directionPlacements.get(String(feature.id)+':'+side)).filter(Boolean);
  // Keep the original reference separate; never fabricate the excluded side.
  return [feature,...selected.map(row=>({...feature,geometry:row.geometry,referenceGeom:row.geometry,
   sectionName:(feature.sectionName??'')+' · แนวที่บันทึก '+(row.scope.side==='left'?'ซ้าย':'ขวา')}))];
 });
}
function bindHighways(){
 bindDirectionalLineActions();
 if(host.view==='highways'&&!host.PN_PAGES.highways){
  const retry=(0, host.$)('[data-retry-highway-page]');
  if(retry)retry.onclick=()=>location.reload();
  return;
 }
 (0, host.$$)('[data-hw-remove-row]').forEach(button=>button.onclick=e=>{
  e.stopPropagation();
  const match=(hwRowViewModel().filteredSegments??[]).find(row=>String(row.id)===button.dataset.hwRemoveRow);
  if(match)openPnRowArchiveDialog(match);
 });
 const importPavementCsv=(0, host.$)('[data-hw-import-csv]');if(importPavementCsv)importPavementCsv.onclick=()=>{const menu=importPavementCsv.closest('.hw-transfer-menu');if(menu)menu.open=false;openPnPublicCsvDialog();};
 const addPavement=(0, host.$)('[data-hw-add-pavement-entry]');if(addPavement)addPavement.onclick=()=>void pnPavementDialogs().openPnPavementForm();
 const addRow=(0, host.$)('[data-hw-add-row-entry]');if(addRow)addRow.onclick=()=>openPnPublicCsvDialog({rowEntry:true});
 const mapTabs=new Set(['search','routes','sections','pavement','row']);
 if(host.view!=='highways'||!mapTabs.has(highwayState.tab)){
  (0, host.destroyHighwayMap)(highwayMapHandle);
  highwayMapHandle=null;
 }
 if(host.view!=='highways'){
  highwayState.roadManagerOpen=false;
  highwayState.roadManagerReturnTab=null;
  return;
 }
 ensureHighwayRegistrySeed();
 for(const trigger of (0,host.$$)('[data-row-map-edit]'))trigger.onclick=event=>{
  event.stopPropagation();void openRowMapOnDesktop(trigger.dataset.rowMapSection,trigger.dataset.rowMapEdit,trigger);
 };
 if(!highwayState.loaded&&!highwayState.loading&&host.cloudMode&&host.online)void loadHighwayRegistry();
 const demandScope=highwayState.loaded&&!highwayState.loading&&host.online&&pavementScope();
 if(demandScope&&highwayState.tab!=='pavement'&&pavementStatus()!=='ready'&&!sameRowScope(pavementDistanceRequest?.scope,demandScope))
  void readPavementDistance(demandScope).then(()=>{if(host.view==='highways')(0,host.render)();});

 const tabRail=(0, host.$)('.hw-tabs');
 const currentTab=tabRail?.querySelector('[aria-selected="true"]');
 if(currentTab && tabRail.scrollWidth>tabRail.clientWidth){
  const offset=currentTab.getBoundingClientRect().left-tabRail.getBoundingClientRect().left;
  tabRail.scrollLeft+=offset-(tabRail.clientWidth-currentTab.offsetWidth)/2;
 }
 (0, host.$$)('[data-hw-tab]').forEach(btn=>btn.onclick=()=>{
  if(btn.disabled||false)return;
  highwayState.tab=btn.dataset.hwTab;
  const pavScope=highwayState.tab==='pavement'&&pavementScope();
  if(pavScope)void readFullPavement(pavScope).then(()=>{if(host.view==='highways'&&highwayState.tab==='pavement')(0,host.render)();});
  if(highwayState.tab==='row'&&deferredRowReads())void ensureDeferredRow().then(()=>{if(host.view==='highways'&&highwayState.tab==='row')(0,host.render)();});
  highwayState.browseMapFocusSectionId=null;
  (0, host.render)();
 });
 for(const [owner,sortKey,pageKey] of [['highways-routes','routeTableSort','routesPage'],['highways-sections','sectionTableSort','sectionsPage'],['highways-pavement','pavementTableSort','pavementPage'],['highways-row','rowTableSort','rowPage']]){
  const table=`[data-table-owner="${owner}"]`;
  (0, host.$$)(`${table} [data-pn-column-sort]`).forEach(button=>button.onclick=()=>{
   const key=button.dataset.pnColumnSort,current=highwayState[sortKey];
   highwayState[sortKey]={key,direction:current?.key===key&&current.direction==='ascending'?'descending':'ascending'};
   highwayState[pageKey]=1;
   (0,host.render)();
   (0,host.$)(`${table} [data-pn-column-sort="${key}"]`)?.focus({preventScroll:true});
  });
 }
 (0, host.$$)('[data-hw-page]').forEach(btn=>btn.onclick=()=>{
  const [tabName,p]=btn.dataset.hwPage.split(':');
  const nextPage=Math.max(1,Number(p)||1);
  if(tabName==='search')highwayState.searchPage=nextPage;
  if(tabName==='routes')highwayState.routesPage=nextPage;
  if(tabName==='sections')highwayState.sectionsPage=nextPage;
  if(tabName==='pavement')highwayState.pavementPage=nextPage;
  if(tabName==='row')highwayState.rowPage=nextPage;
  (0, host.render)();
 });
 const mapCollapse=(0, host.$)('[data-hw-map-collapse]');
 if(mapCollapse)mapCollapse.onclick=()=>setHighwayMapCollapsed(mapCollapse.getAttribute('aria-expanded')==='true');
 const streetView=(0, host.$)('[data-hw-street-view]');
 if(streetView)streetView.onclick=()=>{
  const point=highwayMapHandle?.map?.location?.();
  if(!Number.isFinite(point?.lat)||!Number.isFinite(point?.lon))return (0, host.toast)('แผนที่ยังไม่พร้อมระบุตำแหน่ง',true);
  const url=new URL('https://www.google.com/maps/@');
  url.search=new URLSearchParams({api:'1',map_action:'pano',viewpoint:point.lat+','+point.lon}).toString();
  window.open(url.toString(),'_blank','noopener,noreferrer');
 };
 const expand=(0, host.$)('[data-hw-map-expand]');
 if(expand){
  const pane=expand.closest('.hw-map-pane');
  const setExpanded=on=>{
   pane.classList.toggle('is-map-expanded',on);
   pane.closest('.hw-split-layout')?.classList.toggle('is-map-expanded-layout',on);
   const label=on?'คืนขนาดแผนที่':'ขยายแผนที่';
   expand.setAttribute('aria-pressed',String(on));expand.setAttribute('aria-label',label);expand.title=label;
   requestAnimationFrame(()=>highwayMapHandle?.map?.resize?.());
  };
  expand.onclick=()=>setExpanded(!pane.classList.contains('is-map-expanded'));
  pane.addEventListener('keydown',e=>{if(e.key==='Escape'&&pane.classList.contains('is-map-expanded')){setExpanded(false);expand.focus();}});
 }
 (0, host.$$)('[data-hw-mobile-pane]').forEach(btn=>btn.onclick=()=>{
  highwayState.mobilePane=btn.dataset.hwMobilePane==='map'?'map':'table';
  if(highwayState.mobilePane==='map' && ['routes','sections'].includes(highwayState.tab))highwayState[highwayState.tab+'MapCollapsed']=false;
  (0, host.render)();
 });
 const closeTransfer=button=>{const menu=button.closest('.hw-transfer-menu');if(menu){menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}};
 for(const menu of (0, host.$$)('.hw-transfer-menu')){
  menu.onkeydown=e=>{if(e.key==='Escape'&&menu.open){e.stopPropagation();menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}};
  menu.ontoggle=()=>{if(menu.open)for(const other of (0, host.$$)('.hw-transfer-menu[open]'))if(other!==menu)other.open=false;};
 }
 (0, host.$$)('[data-hw-export]').forEach(btn=>btn.onclick=()=>{closeTransfer(btn);exportHighwaySegments(btn.dataset.hwExport);});
 (0, host.$$)('[data-hw-go-import]').forEach(btn=>btn.onclick=()=>{
  const kind=btn.dataset.hwGoImport||'registry_bundle',imp=highwayState.importState;
  if(imp.busy)return;
  closeTransfer(btn);
  if(imp.kind!==kind)hwClearCurrentImport({renderAfter:false});
  // A retained ROW preview and its fallback belong to the same draft.
  if(kind!=='row_csv'||imp.kind!==kind)imp.defaultSectionId=kind==='pavement_xml'?(highwayState.pavementFilters?.sectionId||''):'';
  imp.kind=kind;
  highwayState.importDialogOpen=true;
  (0, host.render)();
 });
 const review=(0, host.$)('[data-hw-import-dialog]');
 if(review){
  const close=()=>{
   if(highwayState.importState.busy)return;
   const kind=highwayState.importState.kind;
   hwInvalidateRowCsvRead(highwayState.importState);
   highwayState.importDialogOpen=false;
   review.close();(0, host.render)();
   const opener=(0, host.$$)('[data-hw-go-import]').find(btn=>btn.dataset.hwGoImport===kind);
   (opener?.closest('details')?.querySelector('summary')||opener)?.focus({preventScroll:true});
  };
  review.oncancel=e=>{e.preventDefault();close();};
  review.querySelector('[data-hw-close-import-dialog]').onclick=close;
  if(!review.open)review.showModal();
 }
 (0, host.$$)('[data-hw-action]').forEach(btn=>btn.onclick=()=>{
  const act=btn.dataset.hwAction;
  if(act==='row-report')openRowReport();
  else if(act==='row-form-settings')openRowFormSettings();
  else if(act==='pavement-form-settings')openPavementFormSettings();
  else if(act==='table-report')highwayState.tab==='pavement'?openPavementReport():openPendingHighwayTableReport();
  else if(act==='add-route')openHighwayRouteDialog();
  else if(act==='add-section')openHighwaySectionDialog();
  else if(act==='refresh')void (0, host.withButtonLock)(btn,()=>loadHighwayRegistry(true),e=>(0, host.toast)(e.message,true));
  else if(act==='apply-search'){
   highwayState.filters.query=(0, host.$)('#hw-search-query')?.value??'';
   highwayState.filters.kmFrom=(0, host.$)('#hw-filter-km-from')?.value??'';
   highwayState.filters.kmTo=(0, host.$)('#hw-filter-km-to')?.value??'';
   highwayState.filters.statusFilter=(0, host.$)('#hw-filter-status')?.value??'active';
   highwayState.searchPage=1;
   (0, host.render)();
  }else if(act==='reset-registry-filters'){
   highwayState.filters={query:'',kmFrom:'',kmTo:'',statusFilter:'active',routeId:''};
   if(highwayState.tab==='sections'){highwayState.sectionDepotId='';highwayState.sectionArea={};}else if(highwayState.tab==='routes')highwayState.routesDepotId='';highwayState.selectedSectionId=highwayState.selectedRouteId='';
   highwayState.routesPage=highwayState.sectionsPage=1;(0,host.render)();
  }else if(act==='reset-search'){
   highwayState.filters={query:'',kmFrom:'',kmTo:'',statusFilter:'active',routeId:''};
   highwayState.searchDepotId='';highwayState.selectedSectionId='';
   highwayState.searchPage=1;
   (0, host.render)();
  }else if(act==='focus-map'){
   if(highwayState.searchMapCollapsed)setHighwayMapCollapsed(false);
   const vm=hwViewModel();
   const target=vm.selectedSection||vm.filteredSections[0];
   if(!target)return (0, host.toast)('ไม่มีตอนควบคุมในรายการ',true);
   focusHighwaySectionOnMap(target.id,window.innerWidth<=900);
  }else if(act==='reset-pavement'){
   highwayState.pavementFilters={sectionId:'',surfaceType:'',query:''};
   highwayState.selectedPavementId='';
   highwayState.pavementPage=1;
   (0, host.render)();
  }else if(act==='focus-pavement-map'){
   if(highwayState.pavementMapCollapsed)setHighwayMapCollapsed(false);
   const pavVm=hwPavementViewModel();
   const target=pavVm.mapFeatures.find(s=>s.id===pavVm.selectedSegment?.id)||pavVm.mapFeatures[0];
   if(!target)return (0, host.toast)('ไม่มีแนวเส้นทางหลักตามตัวกรอง',true);
   focusHighwayPhase2FeatureOnMap('pavement',target.id,window.innerWidth<=900);
  }else if(act==='reset-row'){
   highwayState.rowFilters={sectionId:'',side:'',widthMin:'',widthMax:'',query:''};
   highwayState.selectedRowId='';
   highwayState.rowPage=1;
   (0, host.render)();
  }else if(act==='focus-row-map'){
   if(highwayState.rowMapCollapsed)setHighwayMapCollapsed(false);
   const rowVm=hwRowViewModel();
   const target=rowVm.selectedSegment||rowVm.mapFeatures[0]||rowVm.filteredSegments[0];
   if(!target)return (0, host.toast)('ไม่มีช่วงเขตทางในรายการ',true);
   focusHighwayPhase2FeatureOnMap('row',target.id,window.innerWidth<=900);
  }else if(act==='apply-mapping'){
   if(hwRowCsvReadPending(highwayState.importState))return;
   hwReparseCurrentImport();
   (0, host.render)();
  }else if(act==='reset-mapping'){
   if(hwRowCsvReadPending(highwayState.importState))return;
   highwayState.importState.mappingOverrides={};
   hwReparseCurrentImport();
   (0, host.render)();
  }else if(act==='clear-import'){
   hwClearCurrentImport();
  }else if(act==='refresh-batches'){
   void (0, host.withButtonLock)(btn,()=>loadHighwayPhase2Cloud().then(()=>(0, host.render)()),e=>(0, host.toast)(e.message,true));
  }else if(act==='stage-import'){
   void (0, host.withButtonLock)(btn,()=>stageCurrentHighwayImport());
  }else if(act==='commit-import'){
   const id=highwayState.importState.activeBatch?.id;
   if(id)void (0, host.withButtonLock)(btn,()=>commitHighwayImportBatch(id));
  }else if(act==='discard-import'){
   const id=highwayState.importState.activeBatch?.id;
   if(id)void (0, host.withButtonLock)(btn,()=>discardHighwayImportBatch(id));
  }else if(act==='commit-bundle'){
   void (0, host.withButtonLock)(btn,()=>commitRegistryBundleImport());
  }
 });

 const syncSearchInputs=(id,targetObj,key,pageKey,liveText=false,picker=false)=>{
  const el=(0, host.$)(id);
  if(!el)return;
  const eventName=el.tagName==='SELECT'?'change':'input';
  el.addEventListener(eventName,e=>{
   const pos=e.target.selectionStart;
   targetObj[key]=e.target.value;
   if(pageKey)highwayState[pageKey]=1;
   if(el.tagName==='SELECT'||(liveText&&!e.isComposing)){
    const pickerId=(picker||id==='#hw-row-section')&&el.closest('label')?.nextElementSibling?.querySelector('.pn-smart-choice-trigger:focus')?.id;
    (0, host.render)();
    if(pickerId)(0,host.$)('#'+pickerId)?.focus({preventScroll:true});
    if(liveText){
     const next=(0, host.$)(id);
     next?.focus();
     if(typeof pos==='number'&&next?.type!=='number')next?.setSelectionRange?.(pos,pos);
    }
   }
  });
  if(el.tagName==='INPUT'){
   el.addEventListener('keydown',e=>{
    if(e.key==='Enter'){
     e.preventDefault();
     const pos=el.selectionStart;
     targetObj[key]=el.value;
     if(pageKey)highwayState[pageKey]=1;
     (0, host.render)();
     const next=(0, host.$)(id);
     next?.focus();
     if(typeof pos==='number'&&next?.type!=='number')next?.setSelectionRange?.(pos,pos);
    }
   });
  }
 };
 syncSearchInputs('#hw-search-query',highwayState.filters,'query','searchPage');
 syncSearchInputs('#hw-filter-km-from',highwayState.filters,'kmFrom','searchPage');
 syncSearchInputs('#hw-filter-km-to',highwayState.filters,'kmTo','searchPage');
 syncSearchInputs('#hw-routes-search',highwayState.filters,'query','routesPage');
 syncSearchInputs('#hw-sections-search',highwayState.filters,'query','sectionsPage');
 for(const [id,key,pageKey,label] of [
  ['hw-filter-status','statusFilter','searchPage','สถานะ'],
  ['hw-routes-status','statusFilter','routesPage','สถานะ'],
  ['hw-sections-route','routeId','sectionsPage','สายทาง'],
  ['hw-sections-status','statusFilter','sectionsPage','สถานะ']
 ]){
  const selector='#'+id;
  host.mountNativeSmartChoice?.((0,host.$)(selector),id+'-choice',label);
  syncSearchInputs(selector,highwayState.filters,key,pageKey,false,true);
 }

 syncSearchInputs('#hw-pav-query',highwayState.pavementFilters,'query','pavementPage',true);
 for(const [id,key,label] of [
  ['hw-pav-section','sectionId','ตอนควบคุม'],
  ['hw-pav-surface','surfaceType','ประเภทผิวทาง'],
  ['hw-pav-road-type','roadType','ประเภทถนน'],['hw-pav-lanes-total','lanesTotal','จำนวนช่องจราจร'],['hw-pav-province','province','จังหวัด'],['hw-pav-amphoe','amphoe','อำเภอ'],['hw-pav-tambon','tambon','ตำบล']
 ]){
  const selector='#'+id;
  const el=(0,host.$)(selector);host.mountNativeSmartChoice?.(el,id+'-choice',label);
  if(el)el.addEventListener('change',()=>{if(key==='province'){highwayState.pavementFilters.amphoe='';highwayState.pavementFilters.tambon='';}if(key==='amphoe')highwayState.pavementFilters.tambon='';highwayState.selectedPavementId='';});
  syncSearchInputs(selector,highwayState.pavementFilters,key,'pavementPage',false,true);
 }

 syncSearchInputs('#hw-row-query',highwayState.rowFilters,'query','rowPage',true);
 syncSearchInputs('#hw-row-section',highwayState.rowFilters,'sectionId','rowPage');
 syncSearchInputs('#hw-row-width-min',highwayState.rowFilters,'widthMin','rowPage',true);
 syncSearchInputs('#hw-row-width-max',highwayState.rowFilters,'widthMax','rowPage',true);
 for(const [id,key] of [['hw-row-km-from','kmFrom'],['hw-row-km-to','kmTo']]){const el=(0,host.$)('#'+id);el?.addEventListener('input',()=>{highwayState.selectedRowId='';});syncSearchInputs('#'+id,highwayState.rowFilters,key,'rowPage',true);}
 for(const [key,label] of [['province','จังหวัด'],['amphoe','อำเภอ'],['tambon','ตำบล']]){const id='hw-sections-area-'+key,el=(0,host.$)('#'+id);if(!el)continue;host.mountNativeSmartChoice?.(el,id+'-choice',label);el.addEventListener('change',()=>{if(key==='province'){highwayState.sectionArea.amphoe='';highwayState.sectionArea.tambon='';}if(key==='amphoe')highwayState.sectionArea.tambon='';highwayState.selectedSectionId='';});syncSearchInputs('#'+id,highwayState.sectionArea,key,'sectionsPage',false,true);}
 if(highwayState.tab==='sections'&&pavementStatus()&&pavementStatus()!=='ready'){const toggle=(0,host.$)('#dashboard-tools-toggle');const loadArea=()=>{if(host.view!=='highways'||highwayState.tab!=='sections'||toggle?.getAttribute('aria-expanded')!=='true'||!['idle','error'].includes(pavementStatus()))return;void Promise.resolve(ensurePavementForEdit()).then(()=>{if(host.view==='highways'&&highwayState.tab==='sections')(0,host.render)();});};toggle?.addEventListener('click',loadArea);if(pavementStatus()==='idle'&&toggle?.getAttribute('aria-expanded')==='true')loadArea();}
 for(const [id,target,key,pageKey,selected] of [
  ['hw-search-depot',highwayState,'searchDepotId','searchPage','selectedSectionId'],
  ['hw-routes-depot',highwayState,'routesDepotId','routesPage','selectedRouteId'],
  ['hw-sections-depot',highwayState,'sectionDepotId','sectionsPage','selectedSectionId'],
  ['hw-pav-depot',highwayState.pavementFilters,'depotId','pavementPage','selectedPavementId'],
  ['hw-row-depot',highwayState.rowFilters,'depotId','rowPage','selectedRowId']
 ]){
  const el=(0,host.$)('#'+id);
  if(!el)continue;
  host.mountNativeSmartChoice?.(el,id+'-choice','หมวดทางหลวง');
  el.addEventListener('change',()=>{highwayState[selected]='';});
  syncSearchInputs('#'+id,target,key,pageKey,false,true);
 }


 const impKindEl=(0, host.$)('#hw-imp-kind');
 const impNow=highwayState.importState;
 if(impNow.kind==='registry_bundle'&&impNow.busy){
  for(const selector of ['#hw-imp-kind','#hw-imp-dataset-ver','#hw-imp-bundle-csv','#hw-imp-bundle-zip','[data-hw-action="clear-import"]']){
   const control=(0, host.$)(selector);if(control)control.disabled=true;
  }
 }else if(impNow.kind==='registry_bundle'&&impNow.bundleReading){
  const clear=(0, host.$)('[data-hw-action="clear-import"]');if(clear)clear.disabled=false;
 }
 if(impKindEl)impKindEl.onchange=()=>{
  const imp=highwayState.importState;if(imp.busy)return;
  if(imp.kind==='registry_bundle'&&impKindEl.value!==imp.kind)hwInvalidateRegistryFileRead(imp);
  if(impKindEl.value!==imp.kind)hwInvalidateRowCsvRead(imp);
  imp.kind=impKindEl.value;imp.error='';if(imp.rawText||imp.kind==='registry_bundle')hwReparseCurrentImport();(0, host.render)();
 };
 const rowCsvStudio=impNow.kind==='row_csv'&&Boolean(review);
 for(const [selector,id,label,key,value,alwaysRender] of [
  ['#hw-imp-default-section','hw-row-import-section','ตอนควบคุมเป้าหมาย','defaultSectionId',v=>v||'',true],
  ['#hw-imp-default-side','hw-row-import-side','ฝั่งทางเริ่มต้น','defaultSide',v=>v||'both',false]
 ]){
  const el=(0, host.$)(selector);
  if(!el)continue;
  el.onchange=()=>{
   const imp=highwayState.importState;
   if(rowCsvStudio&&(imp.busy||hwRowCsvReadPending(imp)||imp.kind!=='row_csv'||!el.isConnected))return;
   const restore=rowCsvStudio&&el.ownerDocument.activeElement?.id===id+'-trigger';
   imp[key]=value(el.value);
   if(imp.rawText)hwReparseCurrentImport();
   if(alwaysRender||imp.rawText){
    (0, host.render)();
    if(restore)(0,host.$)('#'+id+'-trigger')?.focus({preventScroll:true});
   }
  };
  if(rowCsvStudio){
   el.disabled=Boolean(impNow.busy||hwRowCsvReadPending(impNow));
   host.mountNativeSmartChoice?.(el,id,label);
  }
 }
 const impVerEl=(0, host.$)('#hw-imp-dataset-ver');
 if(impVerEl)impVerEl.oninput=()=>{if(!highwayState.importState.busy&&!hwRowCsvReadPending(highwayState.importState))highwayState.importState.sourceDatasetVersion=impVerEl.value;};
 (0, host.$$)('[data-hw-map-source]').forEach(input=>{
  input.oninput=()=>{if(!hwRowCsvReadPending(highwayState.importState))highwayState.importState.mappingOverrides[input.dataset.hwMapSource]=input.value;};
 });
 const impFileEl=(0, host.$)('#hw-import-file');
 if(impFileEl&&rowCsvStudio)impFileEl.disabled=impNow.busy;
 if(impFileEl)impFileEl.onchange=async e=>{
  const file=e.target.files?.[0];
  if(!file||(rowCsvStudio&&impNow.busy))return;
  const request=rowCsvStudio?++hwRowCsvFileRequest:null;
  if(request!==null){
   impNow.rowCsvReading=true;impNow.error='';
   (0, host.render)();
  }
  const ownsRead=()=>request!==null&&request===hwRowCsvFileRequest&&highwayState.importDialogOpen&&highwayState.importState===impNow&&impNow.kind==='row_csv';
  const current=()=>request===null||(ownsRead()&&!impNow.busy);
  let fileGuidance='';
  try{
   const text=await file.text();
   if(!current())return;
   if((0, host.isPavementExchangeCsv)(text)){
    fileGuidance='ใช้ปุ่มนำเข้า CSV ในหน้าบัญชีผิวทางสำหรับไฟล์รูปแบบใหม่';
    throw Error(fileGuidance);
   }
   const sha=await hwComputeSha256(text);
   if(!current())return;
   const imp=highwayState.importState;
   if(request!==null)imp.rowCsvReading=false;
   imp.fileName=file.name;
   imp.fileSha256=sha;
   imp.rawText=text;
   if(/\.(xml|gml)$/i.test(file.name)||/^\s*</.test(text))imp.kind='pavement_xml';
   else if(/\.csv$/i.test(file.name)&&(!imp.kind||imp.kind==='registry_bundle'))imp.kind='row_csv';
   hwReparseCurrentImport();
   (0, host.render)();
  }catch(err){
   if(!current())return;
   if(request!==null){
    impNow.rowCsvReading=false;
    impNow.error=fileGuidance||(impNow.fileName?'อ่านไฟล์เขตทางใหม่ไม่สำเร็จ ยังไม่เปลี่ยนไฟล์เดิม':'อ่านไฟล์เขตทางไม่สำเร็จ กรุณาเลือกไฟล์ใหม่');
   }else highwayState.importState.error=err.message||'ไม่สามารถอ่านไฟล์ได้';
   (0, host.render)();
  }finally{
   if(ownsRead()&&impNow.rowCsvReading){
    impNow.rowCsvReading=false;
    if(!impNow.busy)(0,host.render)();
   }
  }
 };
 for(const [kind,selector] of [['csv','#hw-imp-bundle-csv'],['zip','#hw-imp-bundle-zip']]){
  const input=(0, host.$)(selector);
  if(input)input.onchange=e=>{
   const file=e.target.files?.[0];
   if(file)void hwReadRegistryImportFile(kind,file);
  };
 }
 (0, host.$$)('[data-hw-imp-filter]').forEach(btn=>btn.onclick=()=>{
  highwayState.importState.previewFilter=btn.dataset.hwImpFilter||'all';
  (0, host.render)();
 });
 (0, host.$$)('[data-hw-open-batch]').forEach(btn=>btn.onclick=()=>void (0, host.withButtonLock)(btn,()=>openHighwayImportBatch(btn.dataset.hwOpenBatch)));
 (0, host.$$)('[data-hw-commit-batch]').forEach(btn=>btn.onclick=()=>void (0, host.withButtonLock)(btn,()=>commitHighwayImportBatch(btn.dataset.hwCommitBatch)));
 (0, host.$$)('[data-hw-discard-batch]').forEach(btn=>btn.onclick=()=>void (0, host.withButtonLock)(btn,()=>discardHighwayImportBatch(btn.dataset.hwDiscardBatch)));

 (0, host.$$)('[data-hw-select-section]').forEach(row=>{
  row.onclick=e=>{
   if(e.target.closest('button'))return;
   focusHighwaySectionOnMap(row.dataset.hwSelectSection,false);
  };
  row.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){
    if(e.target.closest('button'))return;
    e.preventDefault();
    focusHighwaySectionOnMap(row.dataset.hwSelectSection,false);
   }
  };
 });
 (0, host.$$)('[data-hw-map-section]').forEach(btn=>btn.onclick=e=>{
  if(highwayState.searchMapCollapsed)setHighwayMapCollapsed(false);
  e.stopPropagation();
  focusHighwaySectionOnMap(btn.dataset.hwMapSection,window.innerWidth<=900);
 });
 (0, host.$$)('[data-hw-select-pavement]').forEach(row=>{
  row.onclick=e=>{
   if(e.target.closest('button'))return;
   focusHighwayPhase2FeatureOnMap('pavement',row.dataset.hwSelectPavement,false);
  };
  row.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){
    if(e.target.closest('button'))return;
    e.preventDefault();
    focusHighwayPhase2FeatureOnMap('pavement',row.dataset.hwSelectPavement,false);
   }
  };
 });
 for(const [dataset, selector, readView, dataKey] of [
  ['pavement','[data-hw-edit-pavement]',()=>hwPavementViewModel(),'hwEditPavement'],
  ['row','[data-hw-edit-row]',()=>hwRowViewModel(),'hwEditRow']
 ]){
  (0, host.$$)(selector).forEach(btn=>btn.onclick=e=>{
   e.stopPropagation();
   if(highwayState.isSyntheticFallback)return;
   const match=readView().filteredSegments.find(item=>item.id===btn.dataset[dataKey]&&!item.isReadOnlySample);
   if(match)void (host.PN_PAVEMENT_FORM_ENABLED&&dataset==='pavement'?pnPavementDialogs().openPnPavementForm(match):openPnPublicManualDialog(match,dataset));
  });
 }
 (0, host.$$)('[data-hw-remove-pavement]').forEach(btn=>btn.onclick=e=>{
  e.stopPropagation();
  if(highwayState.isSyntheticFallback)return;
  const match=hwPavementViewModel().filteredSegments.find(item=>item.id===btn.dataset.hwRemovePavement&&!item.isReadOnlySample);
  if(match)pnPavementDialogs().openPnPavementDetail(match.id,{confirmRemoval:true});
 });
 (0, host.$$)('[data-hw-detail-pavement]').forEach(btn=>btn.onclick=e=>{
  e.stopPropagation();pnPavementDialogs().openPnPavementDetail(btn.dataset.hwDetailPavement);
 });
 (0, host.$$)('[data-hw-map-pavement]').forEach(btn=>btn.onclick=e=>{
  if(highwayState.pavementMapCollapsed)setHighwayMapCollapsed(false);
  e.stopPropagation();
  focusHighwayPhase2FeatureOnMap('pavement',btn.dataset.hwMapPavement,window.innerWidth<=900);
 });
 (0, host.$$)('[data-hw-select-row]').forEach(row=>{
  row.onclick=e=>{
   if(e.target.closest('button'))return;
   focusHighwayPhase2FeatureOnMap('row',row.dataset.hwSelectRow,false);
  };
  row.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){
    if(e.target.closest('button'))return;
    e.preventDefault();
    focusHighwayPhase2FeatureOnMap('row',row.dataset.hwSelectRow,false);
   }
  };
 });
 (0, host.$$)('[data-hw-map-row]').forEach(btn=>btn.onclick=e=>{
  if(highwayState.rowMapCollapsed)setHighwayMapCollapsed(false);
  e.stopPropagation();
  focusHighwayPhase2FeatureOnMap('row',btn.dataset.hwMapRow,window.innerWidth<=900);
 });
 (0, host.$$)('[data-hw-show-section-map]').forEach(btn=>btn.onclick=()=>{
  if(highwayState.sectionsMapCollapsed)setHighwayMapCollapsed(false);
  focusHighwaySectionOnMap(btn.dataset.hwShowSectionMap,window.innerWidth<=900);
 });
 (0, host.$$)('[data-hw-search-view]').forEach(button=>button.onclick=e=>{e.stopPropagation();const row=button.closest('tr'),table=button.closest('table');if(row&&table)(0, host.rowDetailDialog)(table,row);});
 (0, host.$$)('[data-hw-section-view]').forEach(button=>{
  const row=button.closest('tr'),table=button.closest('table');
  const show=opener=>{
   (0, host.rowDetailDialog)(table,row,opener);
   const actions=(0, host.$)('#modal .row-detail .record-actions');
   if(!actions)return;
   actions.insertAdjacentHTML('beforeend',(0, host.renderModalAction)('detail',{hook:'data-hw-section-audit',label:'ดูประวัติ'}));
   actions.querySelector('[data-hw-section-audit]').onclick=()=>{
    actions.closest('dialog')?.close();
    openHighwayAuditDrawer('section',button.dataset.hwSectionView);
   };
  };
  button.onclick=e=>{e.stopPropagation();show(button);};
  row.ondblclick=e=>{if(!e.target.closest('button,a,input,textarea,select,label,[contenteditable=true]'))show(row);};
  row.onkeydown=e=>{if(e.target===row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();show(row);}};
 });
 (0, host.$$)('[data-hw-section-delete-preview]').forEach(button=>button.onclick=()=>void previewControlSectionDelete(button));
 (0, host.$$)('[data-hw-edit-route]').forEach(btn=>btn.onclick=()=>openHighwayRouteDialog(btn.dataset.hwEditRoute));
 (0, host.$$)('[data-hw-edit-section]').forEach(btn=>btn.onclick=()=>openHighwaySectionDialog(btn.dataset.hwEditSection));
 (0, host.$$)('[data-hw-toggle-active]').forEach(btn=>btn.onclick=event=>{
  event.stopPropagation();
  const [kind,id,nextStr]=btn.dataset.hwToggleActive.split(':');
  toggleHighwayActiveRecord(kind,id,nextStr==='true');
 });
 (0, host.$$)('[data-hw-audit-entity]').forEach(btn=>btn.onclick=e=>{
  e.stopPropagation();
  const [kind,id]=btn.dataset.hwAuditEntity.split(':');
  openHighwayAuditDrawer(kind,id,btn);
 });
 (0,host.$$)('[data-hw-close-audit]').forEach(el=>el.onclick=closeHighwayAuditDrawer);
 const historyMore=(0,host.$)('[data-hw-audit-more]'),historyRetry=(0,host.$)('[data-hw-audit-retry]');
 if(historyMore)historyMore.onclick=()=>void loadHighwayAuditPage(highwayState.auditDrawer,highwayState.auditDrawer.nextOffset);
 if(historyRetry)historyRetry.onclick=()=>void loadHighwayAuditPage(highwayState.auditDrawer,highwayState.auditDrawer.requestOffset);
 const auditDialog=(0,host.$)('.hw-audit-drawer');
 if(auditDialog)auditDialog.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();closeHighwayAuditDrawer();return;}
  if(e.key!=='Tab')return;
  const items=[...auditDialog.querySelectorAll('button:not([disabled])')];
  if(!items.length)return;
  if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}
  else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}
 };

 const styleForm = (0, host.$)('form[data-hw-line-style-preview]');
 if (styleForm) styleForm.onsubmit = event => {
  event.preventDefault();
  const routeId = styleForm.dataset.hwLineStylePreview;
  const form = new FormData(styleForm);
  const style = (0, host.parseHighwayLineStyle)(form.get('color'), form.get('width'), form.get('borderColor'), form.get('borderWidth'));
  const output = styleForm.querySelector('output');
  const styles = (0, host.highwayStylePreviewForRegistry)(highwayState);
  if (!style || !styles.has(routeId)) { output.textContent = 'ข้อมูลรูปแบบเส้นไม่ถูกต้อง'; return; }
  if ([...styles].some(([id, other]) => id !== routeId && other.color === style.color)) {
   output.textContent = 'สีนี้ใช้กับสายทางอื่นแล้ว'; return;
  }
  (highwayState.previewLineStyles ??= new Map()).set(routeId, style);
  refreshHighwayRouteColors();
  output.textContent = 'เปลี่ยนรูปแบบเฉพาะในแผนที่หน้านี้แล้ว';
 };

 const colorsButton = styleForm?.querySelector('[data-hw-line-colors]');
 if (colorsButton) colorsButton.onclick = () => {
  highwayState.previewAutoLineColors = highwayState.previewAutoLineColors === false;
  colorsButton.setAttribute('aria-pressed', String(highwayState.previewAutoLineColors));
  refreshHighwayRouteColors();
  styleForm.querySelector('output').textContent = highwayState.previewAutoLineColors
   ? 'แสดงสีแยกแต่ละสายแล้ว' : 'ปิดสีแยกอัตโนมัติแล้ว';
 };

 const mapEl=(0, host.$)('#hw-longdo-map');
 if(mapTabs.has(highwayState.tab)&&mapEl){
  let mapCfg,features,selectedId,layerMode,onSelect;
  if(highwayState.tab==='pavement'){
   const pavVm=hwPavementViewModel();
   if(!highwayState.selectedPavementId&&pavVm.filteredSegments.length)highwayState.selectedPavementId=pavVm.filteredSegments[0].id;
   mapCfg=pavVm.config;features=pavVm.mapFeatures;selectedId=highwayState.selectedPavementId;layerMode='pavement';
   onSelect=id=>{highwayState.selectedPavementId=id;(0, host.render)();};
  }else if(highwayState.tab==='row'){
   const rowVm=hwRowViewModel();
   if(!highwayState.selectedRowId&&rowVm.filteredSegments.length)highwayState.selectedRowId=rowVm.filteredSegments[0].id;
   mapCfg=rowVm.config;features=rowVm.mapFeatures;selectedId=highwayState.selectedRowId;layerMode='row';
   const view=rowMapReadback,axis=view&&rowMapAxis(view.sectionId);
   if(view&&axis&&view.id===selectedId&&host.online&&host.cloud?.config?.()===view.connection){
    const chosen=rowVm.filteredSegments.find(item=>item.id===selectedId&&item.sectionId===axis.sectionId);
    const placement=view.withConfirmedRowMapFeature(features,chosen,{
     sectionId:axis.sectionId,sourceGeometryRevision:axis.revision,sourceSystem:axis.sourceSystem,
     kmDirectionStatus:axis.registryDirection,kmStartM:axis.anchors[0].km,kmEndM:axis.anchors.at(-1).km,
     coordinates:axis.rawLine
    },view.proof);
    features=placement.features;
    if(placement.status==='confirmed-approximate'){
     const label=mapEl.ownerDocument.createElement('p');label.className='notice';label.setAttribute('role','status');
     label.dataset.rowMapPlacementStatus=placement.status;
     label.textContent='แสดงแนวที่อ่านยืนยันล่าสุด (ค่าประมาณ) · Longdo';
     mapEl.before(label);
    }
   }
   onSelect=id=>{highwayState.selectedRowId=id;(0, host.render)();};
  }else{
   const vm=hwViewModel();
   if(!highwayState.selectedSectionId&&vm.filteredSections.length)highwayState.selectedSectionId=vm.filteredSections[0].id;
   syncHighwayLineStylePanel(vm.filteredSections.find(s => s.id === highwayState.selectedSectionId));
   mapCfg=vm.config;features=vm.mapFeatures;layerMode='sections';
   selectedId=highwayState.tab==='search'?highwayState.selectedSectionId:highwayState.browseMapFocusSectionId??null;
   onSelect=id=>focusHighwaySectionOnMap(id,false);
  }
  const scopeNotice = (0, host.$)('[data-hw-construction-scope]');
  const switcher = (0, host.$)('[data-hw-construction-enabled]');
  const buildConstructionLayer = () => {
   if (layerMode !== 'sections' || !switcher?.checked || highwayState.isSyntheticFallback) {
    if (scopeNotice) scopeNotice.textContent = 'พื้นที่ก่อสร้างตามปีและแหล่งงบที่เลือก';
    return [];
   }
   const layer = (0, host.selectConstructionMapOverlays)({
    records: host.state.contractRegistry || [], year: host.year, funding: host.funding, registry: highwayState.registryData, projectKm: host.kmMetres
   });
   const fundingLabel = (0, host.fundingName)(host.state, host.funding);
   scopeNotice.textContent =
    `พื้นที่ก่อสร้าง · ปี ${host.year} · ${fundingLabel}: ${layer.overlays.length} ช่วงตรงตามแนวอ้างอิง · ${layer.unresolved.length} ช่วงยังไม่วาด`;
   return layer.overlays.map(work => ({...work, fundingLabel}));
  };
  (0, host.destroyHighwayMap)(highwayMapHandle);
  highwayMapHandle=(0, host.mountHighwayMap)(mapEl,{
   apiKey:mapCfg.features?.longdoMap===false?'':mapCfg.longdoApiKey,
   center:mapCfg.mapCenter,
   zoom:mapCfg.mapZoom,
   layerMode,
   features:confirmedDirectionalMapFeatures(features,layerMode),
   selectedSectionId:selectedId,
   referencePanel:layerMode==='sections'&&host.cloudMode&&host.online&&highwayState.loaded&&!highwayState.isSyntheticFallback?(0, host.$)('#hw-reference-preview'):null,
   editorPanel:layerMode==='sections'&&host.cloudMode&&host.online&&highwayState.loaded&&!highwayState.isSyntheticFallback?(0, host.$)('#hw-reference-editor'):null,
   fallbackContainer:(0, host.$)('#hw-longdo-fallback'),
   constructionOverlays: buildConstructionLayer(),
   registryMapView: highwayState.tab,
   sectionColors: highwayState.tab==='sections' ? (0, host.highwaySectionDisplayColors)(highwayState) : null,
   routeLineStyles: highwayState.tab==='routes' ? (0, host.highwayRouteDisplayStyles)(highwayState) : (0, host.visibleHighwayLineStyles)(highwayState),
   pavementSegmentColors: layerMode==='pavement' ? (0, host.highwayPavementDisplayColors)(highwayState) : null,
   onSelectSection:onSelect
  });
  if (switcher) switcher.onchange = () => {
   highwayState.showConstructionOverlays = switcher.checked;
   (0, host.updateHighwayMap)(highwayMapHandle, {constructionOverlays: buildConstructionLayer()});
  };
  const outline = (0, host.$)('[data-hw-construction-outline]');
  const color = (0, host.$)('[data-hw-construction-color]');
  const label = (0, host.$)('[data-hw-construction-color-label]');
  if (outline && color && label) {
   outline.value = highwayState.constructionOutlinePreset || '#111111';
   color.value = highwayState.constructionOutlineCustom ?? '#111111';
   const paint = () => {
    highwayState.constructionOutlinePreset = outline.value;
    highwayState.constructionOutlineCustom = color.value;
    label.hidden = outline.value !== 'custom';
    (0, host.updateHighwayMap)(highwayMapHandle, {constructionOutlineColor: label.hidden ? outline.value : color.value});
   };
   outline.onchange = color.onchange = paint;
   if (outline.value !== '#111111') paint();
  }
 }
 bindHighwayRoadManager();
}
return { bindHighways, ensureHighwayRegistrySeed, loadAssetPavementSection, highwayState, highways, loadHighwayRegistry, openPnPublicManualDialog, rowStatus, openHighwayRouteDialog, openHighwaySectionDialog, openPnPublicCsvDialog, toggleHighwayActiveRecord, highwayBulkSelection };
}
