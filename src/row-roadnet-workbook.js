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
