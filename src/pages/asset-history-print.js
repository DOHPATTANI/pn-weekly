// Explicit pages share one data projection across PDF, image and editable Excel output.
const maintenanceTitle='ประวัติบำรุงรักษาทางหลวง';
const maintenanceFootnote='* ยอดเบิกจ่ายจริงเป็นยอดรวมทั้งสัญญา ไม่ได้จัดสรรให้เฉพาะช่วงนี้; ไม่แสดงปริมาณงานที่ยังแยกเฉพาะช่วงไม่ได้';
// Most frequent observed duration per exact PN work code; longer duration breaks a tie.
const warrantyYears=new Map(Object.entries({
 31200:1,31300:1,31500:1,33200:1,
 11100:2,11400:2,12100:2,13000:2,20500:2,20530:2,20540:2,22100:2,22200:2,23200:2,23300:2,24100:2,25200:2,26200:2,26300:2,27100:2,27200:2,28003:2,28004:2,29100:2,31800:2,33100:2,33300:2,33500:2,
 31400:3,31410:3,31430:3
}));
export const maintenancePrintHeadings=['ปีงบประมาณ','ที่','รหัสงาน','ลักษณะงาน','กม.ดำเนินการ','ปริมาณงาน','เลขที่สัญญา','ลงวันที่','ค่างาน','วันที่ส่งมอบงาน','วันที่คณะกรรมการตรวจรับ','วันที่หมดประกันสัญญา','หมายเหตุ'];
const headerLines=[['ปีงบประมาณ'],['ที่'],['รหัสงาน'],['ลักษณะงาน'],['กม.','ดำเนินการ'],['ปริมาณงาน'],['เลขที่สัญญา'],['ลงวันที่'],['ค่างาน'],['วันที่','ส่งมอบงาน'],['วันที่','คณะกรรมการ','ตรวจรับ'],['วันที่','หมดประกัน','สัญญา'],['หมายเหตุ']];
const defaultWidths=[76,28,47,132,108,63,77,75,77,75,85,85,114];
const pageWidth=1122.52,pageHeight=793.70,contentWidth=1042,lineHeight=20,rowPadding=9,fontSize=18,bodyHeight=560;
const printEscape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const words=new Intl.Segmenter('th',{granularity:'word'}),graphemes=new Intl.Segmenter('th',{granularity:'grapheme'});
function maintenanceWrap(value,max,measure,{stations=false}={}){
 return String(value??'').split('\n').flatMap(paragraph=>{
  const lines=[];let line='';
  const push=()=>{if(line)lines.push(line.trimEnd());line='';};
  const tokens=stations?paragraph.split(/(\d+[+]\d{3})/).flatMap(token=>/^\d+[+]\d{3}$/.test(token)?[token]:Array.from(words.segment(token),part=>part.segment)):Array.from(words.segment(paragraph),part=>part.segment);
  for(const segment of tokens){
   if(measure(line+segment)<=max){line+=segment;continue;}
   push();
   if(measure(segment)<=max||stations&&/^\d+[+]\d{3}$/.test(segment)){line=segment.trimStart();continue;}
   for(const {segment:glyph} of graphemes.segment(segment)){
    if(line&&measure(line+glyph)>max)push();
    line+=glyph;
   }
  }
  push();return lines.length?lines:[''];
 });
}
export function maintenancePrintWidths(layout){
 const raw=layout?.widths;
 if(!raw||raw.length===5)return [...defaultWidths];
 if(!Array.isArray(raw)||raw.length!==13||raw.some(value=>!Number.isFinite(Number(value))||Number(value)<28||Number(value)>600))throw Error('ความกว้างต้องมี 13 คอลัมน์ และอยู่ระหว่าง 28–600');
 const widths=raw.map(Number),sum=widths.reduce((a,b)=>a+b,0),scaled=widths.map(w=>w/sum*contentWidth);
 if(scaled.some(w=>w<22))throw Error('บางคอลัมน์แคบเกินไปสำหรับกระดาษ A4 กรุณาปรับความกว้างอีกครั้ง');
 return scaled;
}
const thaiNumber=new Intl.NumberFormat('th-TH',{maximumFractionDigits:3});
const thaiAmount=new Intl.NumberFormat('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
function maintenanceDate(value){
 const iso=String(value??''),match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
 if(!match)return null;
 const date=new Date(iso+'T00:00:00Z');
 if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==iso)return null;
 const [,year,month,day]=match;
 return {display:day+'/'+month+'/'+(Number(year)+543),serial:(+date-Date.UTC(1899,11,30))/86400000};
}
function maintenanceWarrantyEstimate(delivery,workCode){
 const years=warrantyYears.get(String(workCode??'').trim());
 if(!years||!maintenanceDate(delivery))return null;
 const date=new Date(delivery+'T00:00:00Z'),month=date.getUTCMonth();
 date.setUTCFullYear(date.getUTCFullYear()+years);
 if(date.getUTCMonth()!==month)date.setUTCDate(0);
 return maintenanceDate(date.toISOString().slice(0,10));
}
function maintenanceWarranty(contract,workCode){
 const confirmed=maintenanceDate(contract?.warrantyExpiryDate);
 const date=confirmed??maintenanceWarrantyEstimate(contract?.deliveryDate,workCode);
 return date?{...date,estimated:!confirmed}:null;
}
function maintenanceWarrantyStatus(contract,workCode,asOf){
 const expiry=maintenanceWarranty(contract,workCode),day=maintenanceDate(asOf);
 return expiry&&day?(expiry.serial>=day.serial?'active':'expired'):'unknown';
}
const scopeHint='แสดงเฉพาะรายการที่ผูกกับรหัสตอนควบคุมในทะเบียน ไม่รวมรายการเดิมที่ยังไม่ผูก; ไม่แสดงยอดรวมสัญญาที่แยกเฉพาะตอนนี้ไม่ได้';
const sheetKey=section=>[section.routeNumber,section.controlSection].join(' ');
// Match zero-padding variants only to locate RPC batches; rows still use official section IDs.
const lookupPart=value=>String(value??'').normalize('NFKC').trim().replace(/^0+(?=\d+$)/,'');
const lookupKey=section=>JSON.stringify([lookupPart(section.routeNumber),lookupPart(section.controlSection)]);
export async function createMaintenanceWorkbookSheets({sections,read,project,build,active,selected,query='',side='all',sideOf,workCode='',warrantyStatus='',asOf=''}){
 const ordered=sections.map(section=>({...section}));
 if(!ordered.length||ordered.some(s=>!s.id||!/^\d+ \d+$/.test(sheetKey(s)))||new Set(ordered.map(lookupKey)).size!==ordered.length||new Set(ordered.map(s=>s.id)).size!==ordered.length)throw Error('ทะเบียนตอนควบคุมไม่ครบหรือมีรหัสซ้ำ จึงยังส่งออกทุกตอนไม่ได้');
 const alive=()=>{if(!active())throw Error('ขอบเขตรายงานเปลี่ยนหรือปิดแล้ว จึงไม่ได้ส่งออก Excel');};
 alive();
 const baseline=await read();
 alive();
 if(baseline?.revision==null||!Array.isArray(baseline.assets)||!Array.isArray(baseline.contractRegistry))throw Error('โหลดขอบเขตประวัติทรัพย์สินไม่ครบ กรุณาลองใหม่');
 const officialKeys=new Set(ordered.map(lookupKey));
 const batches=new Map();
 for(const source of baseline.assets){
  if(!source||!officialKeys.has(lookupKey(source)))continue;
  const tuple=[String(source.routeNumber),String(source.controlSection)];
  batches.set(JSON.stringify(tuple),tuple);
 }
 const requested=[...batches.values()];
 const records=new Map();
 let next=0,failed=false;
 const worker=async()=>{
  while(!failed&&next<requested.length){
   alive();
   const [route,control]=requested[next++],batch=await read(route,control);
   alive();
   if(batch?.revision!==baseline.revision||!Array.isArray(batch.contractRegistry)||!batch.asset||String(batch.asset.routeNumber)!==route||String(batch.asset.controlSection)!==control)throw Error('ข้อมูลประวัติทรัพย์สินเปลี่ยนหรือโหลดไม่ครบ กรุณาลองส่งออกใหม่');
   for(const r of batch.contractRegistry)records.set(String(r.id),r);
  }
 };
 await Promise.all(Array.from({length:Math.min(requested.length,3)},()=>worker().catch(e=>{failed=true;throw e;})));
 alive();
 if((await read())?.revision!==baseline.revision)throw Error('ข้อมูลประวัติทรัพย์สินเปลี่ยน กรุณาลองส่งออกใหม่');
 alive();
 const contracts=[...records.values()],queryText=query.toLowerCase();
 return ordered.map(section=>{
  const rows=project({contractRegistry:contracts},section).filter(r=>{
   if(selected&&!selected.has(String(r.id)))return false;
   if(workCode&&String(r.workCode??'').trim()!==workCode)return false;
   if(warrantyStatus&&maintenanceWarrantyStatus(records.get(String(r.id)),r.workCode,asOf)!==warrantyStatus)return false;
   const label=sideOf(r.segments);
   if(side!=='all'&&label!=='ทั้งสองฝั่ง'&&(side==='left'?label!=='ซ้ายทาง':label!=='ขวาทาง'))return false;
   return !queryText||[r.contract,r.title,r.workCode,r.year,label,...r.segments.map(s=>[s.kmStart,s.kmEnd,s.direction].join(' '))].join(' ').toLowerCase().includes(queryText);
  }).map(r=>r.amountIsContractTotal?{...r,amount:null,contractQuantity:null}:r);
  return {name:sheetKey(section),report:{...build(section,rows,contracts),sheetNote:scopeHint}};
 });
}
const fiscalNumber=value=>/^\d{4}$/.test(String(value??''))?Number(value):null;
export function createMaintenanceSections(rows,contracts,contractors,widths,measure,capacity=bodyHeight){
 const source=new Map((contracts??[]).map(x=>[String(x.id),x]));
 const names=new Map((contractors??[]).map(x=>[String(x.id),x.name]));
 const ordered=[...rows].sort((a,b)=>(fiscalNumber(b.year)??-1)-(fiscalNumber(a.year)??-1)
  ||String(a.date||a.signedAt||'').localeCompare(String(b.date||b.signedAt||''))
  ||String(a.contract??'').localeCompare(String(b.contract),'th',{numeric:true}));
 const pages=[];let page=[],remaining=capacity,previousYear,ordinal=0,printedYear;
 const nextPage=()=>{pages.push(page);page=[];remaining=capacity;printedYear=undefined;};
 for(const row of ordered){
  const fy=fiscalNumber(row.year)??'',contract=source.get(String(row.id));
  if(fy!==previousYear){ordinal=0;previousYear=fy;}
  ordinal++;
  const ranges=(row.segments??[]).map(seg=>{
   const begin=String(seg.kmStart??'').trim(),end=String(seg.kmEnd??'').trim(),direction=String(seg.direction??'').trim();
   return [begin||end?[begin,end].filter(Boolean).join(' – '):'',direction].filter(Boolean).join(' ');
  }).filter(Boolean).join('\n');
  const amount=Number.isFinite(row.amount)?row.amount:null,quantity=Number.isFinite(row.quantity)?row.quantity:null;
  const quantityDisplay=quantity===null?'':[thaiNumber.format(quantity),row.unit].filter(Boolean).join(' ');
  const name=String(names.get(String(contract?.contractorId))||contract?.contractorRaw||'').trim();
  const aggregate=Boolean(row.amountIsContractTotal&&(amount!==null||row.contractQuantity!==''&&row.contractQuantity!=null));
  const dates=[maintenanceDate(row.signedAt),maintenanceDate(contract?.deliveryDate),maintenanceDate(row.date)];
  const warranty=maintenanceWarranty(contract,row.workCode);
  const values=[fy,ordinal,row.workCode,row.title,ranges,quantityDisplay,row.contract,dates[0]?.display,amount===null?'':thaiAmount.format(amount)+(aggregate?'*':''),dates[1]?.display,dates[2]?.display,warranty?.display,name];
  const typed={0:typeof fy==='number'?fy:null,1:ordinal,5:row.unit||quantity===null?null:quantity,7:dates[0]?.serial??null,8:amount,9:dates[1]?.serial??null,10:dates[2]?.serial??null,11:warranty?.serial??null};
  const lines=values.map((value,i)=>[0,1,2,6,7,9,10,11].includes(i)?[String(value??'')]:maintenanceWrap(value,widths[i]-12,measure,{stations:i===4}));
  const count=Math.max(...lines.map(x=>x.length)),height=count*lineHeight+rowPadding;
  if(page.length&&height>remaining)nextPage();
  let offset=0;
  while(offset<count){
   const available=Math.floor((remaining-rowPadding)/lineHeight);
   if(available<1){nextPage();continue;}
   const take=Math.min(count-offset,available);
   const chunk=lines.map(cell=>cell.slice(offset,offset+take).join('\n'));
   chunk[0]=printedYear===fy?'':String(fy);printedYear=fy;
   if(offset)chunk[1]=String(ordinal);
   page.push({fiscalYear:fy,ordinal,continuation:offset>0,cells:chunk,typed:offset?{0:typed[0],1:ordinal}:typed,aggregate,height:take*lineHeight+rowPadding});
   remaining-=take*lineHeight+rowPadding;
   offset+=take;
   if(offset<count)nextPage();
  }
 }
 if(page.length||!pages.length)pages.push(page);
 return pages;
}
export function createAssetHistoryMaintenanceReport(asset,rows,{contracts=[],contractors=[],canonical,formatSection,layout}){
 const ctx=document.createElement('canvas').getContext('2d');
 ctx.font=fontSize+'px "TH SarabunPSK"';
 const measure=text=>ctx.measureText(text).width,widths=maintenancePrintWidths(layout);
 const subtitle=canonical?.matched?formatSection(canonical.section):formatSection(asset)+' · ยังไม่พบช่วง กม. ในทะเบียน';
 const subtitleLines=maintenanceWrap(subtitle,contentWidth-8,measure);
 const heads=headerLines;
 const fit=(text,i,bold=false)=>{
  ctx.font=(bold?'bold ':'')+fontSize+'px "TH SarabunPSK"';
  const width=ctx.measureText(text).width;
  ctx.font=fontSize+'px "TH SarabunPSK"';
  return width>widths[i]-12?Math.floor(10*fontSize*(widths[i]-12)/width)/10:fontSize;
 };
 const headerHeight=Math.max(...heads.map(x=>x.length))*lineHeight+rowPadding;
 const pages=createMaintenanceSections(rows,contracts,contractors,widths,measure,Math.max(90,bodyHeight-headerHeight+49-24*(subtitleLines.length-1)));
 const sheetName=canonical?.matched?[asset.routeNumber,asset.controlSection].join(' '):undefined;
 return {widths,pages,subtitle,subtitleLines,heads,headerHeight,fit,sheetName};
}
const titleFor=i=>maintenanceTitle+(i?' (ต่อ)':'');
export function maintenanceReportHTML(report){
 const line=(value,i,bold=false)=>'<span style="white-space:nowrap;font-size:'+(report.fit?.(value,i,bold)??fontSize)+'px">'+printEscape(value)+'</span>';
 const columns=report.widths.map(w=>'<col style="width:'+w+'px">').join('');
 return '<article class="maintenance-register">'+report.pages.map((page,i)=>'<section class="p301-page maintenance-page" data-page-number="'+(i+1)+'"><header><h1>'+titleFor(i)+'</h1><p>'+printEscape(report.subtitle)+'</p></header><table><colgroup>'+columns+'</colgroup><thead><tr>'+maintenancePrintHeadings.map((h,j)=>'<th scope="col" aria-label="'+h+'">'+report.heads[j].map(value=>line(value,j,true)).join('')+'</th>').join('')+'</tr></thead><tbody>'+
  (page.length?page.map(r=>'<tr data-fiscal-year="'+r.fiscalYear+'" data-order="'+r.ordinal+'"'+(r.continuation?' data-record-continuation':'')+'>'+r.cells.map((c,j)=>'<td>'+c.split('\n').map(value=>line(value,j)).join('')+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="13">ไม่พบรายการตามขอบเขตที่เลือก</td></tr>')+'</tbody></table>'+
  (page.some(r=>r.aggregate)?'<p class="maintenance-footnote">'+maintenanceFootnote+'</p>':'')+'</section>').join('')+'</article>';
}
export function maintenanceImageDocument(report){
 const xs=[40];report.widths.forEach(w=>xs.push(xs.at(-1)+w));
 return {pages:report.pages.map((rows,index)=>{
  const commands=[],text=(value,x,y,size=fontSize,align='left',bold=false)=>commands.push({type:'text',text:String(value??''),x,y,size,align,bold}),line=(x,y,x2,y2)=>commands.push({type:'line',x,y,x2,y2});
  text(titleFor(index),pageWidth/2,57,28,'center',true);
  report.subtitleLines.forEach((value,i)=>text(value,pageWidth/2,81+24*i,20,'center',true));
  let y=96+24*(report.subtitleLines.length-1);const top=y;
  line(xs[0],y,xs.at(-1),y);
  report.heads.forEach((cell,i)=>cell.forEach((value,j)=>text(value,(xs[i]+xs[i+1])/2,y+18+j*lineHeight,report.fit?.(value,i,true)??fontSize,'center',true)));
  y+=report.headerHeight;line(xs[0],y,xs.at(-1),y);
  if(!rows.length){text('ไม่พบรายการตามขอบเขตที่เลือก',pageWidth/2,y+24,18,'center');y+=36;line(xs[0],y,xs.at(-1),y);}
  for(const row of rows){
   row.cells.forEach((cell,i)=>{
    const align=[5,8].includes(i)?'right':[3,4,12].includes(i)?'left':'center';
    const x=align==='right'?xs[i+1]-5:align==='left'?xs[i]+5:(xs[i]+xs[i+1])/2;
    cell.split('\n').forEach((value,j)=>text(value,x,y+18+j*lineHeight,report.fit?.(value,i)??fontSize,align));
   });
   y+=row.height;line(xs[0],y,xs.at(-1),y);
  }
  xs.forEach(x=>line(x,top,x,y));
  if(rows.some(r=>r.aggregate))text(maintenanceFootnote,xs[0],y+22,15);
  return {width:pageWidth,height:pageHeight,commands};
 })};
}

const workbookNS=()=>{
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 return {ns,rel,pkg,xml};
};
function maintenanceWorksheet(report,{ns,xml}){
 const rows=[],merges=[],breaks=[];let line=1;
 const cell=(value,index,number=null,style=0)=>`<c r="${String.fromCharCode(65+index)}${line}" s="${style}"${number===null?' t="inlineStr"':''}>${number===null?'<is><t xml:space="preserve">'+printEscape(value)+'</t></is>':'<v>'+number+'</v>'}</c>`;
 const row=(cells,height)=>{rows.push(`<row r="${line}" ht="${height*.75}" customHeight="1">${cells.join('')}</row>`);line++;};
 const banner=(value,height)=>{merges.push('A'+line+':M'+line);row([cell(value,0,null,1)],height);};
 report.pages.forEach((page,index)=>{
  banner(titleFor(index),34);banner(report.subtitle,24*report.subtitleLines.length);
  row(maintenancePrintHeadings.map((value,i)=>cell(value,i,null,1)),report.headerHeight);
  let year='',start=0;
  const flush=()=>{if(start&&line-start>1)merges.push('A'+start+':A'+(line-1));};
  page.forEach(record=>{
   const newYear=record.fiscalYear!==year||!start;
   if(newYear){flush();year=record.fiscalYear;start=line;}
   row(record.cells.map((value,i)=>{
    const typed=i===0&&!newYear?null:record.typed[i]??null;
    const serial=[7,9,10,11].includes(i)&&typed!==null;
    return cell(i===0&&!newYear?'':value,i,typed,serial?2:i===8&&typed!==null?(record.aggregate?4:3):0);
   }),record.height);
  });
  flush();if(!page.length)banner('ไม่พบรายการตามขอบเขตที่เลือก',28);
  if(page.some(r=>r.aggregate))banner(maintenanceFootnote,25);
  if(index===0&&report.sheetNote)banner(report.sheetNote,25);
  if(index<report.pages.length-1)breaks.push(line-1);
 });
 return xml+`<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${report.widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w/7}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')}</mergeCells><pageMargins left="0.3" right="0.3" top="0.3" bottom="0.3" header="0" footer="0"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>${breaks.length?'<rowBreaks count="'+breaks.length+'" manualBreakCount="'+breaks.length+'">'+breaks.map(id=>'<brk id="'+id+'" min="0" max="16383" man="1"/>').join('')+'</rowBreaks>':''}</worksheet>`;
}

export function maintenanceWorkbook(report,zip){
 const scope=workbookNS(),{ns,rel,pkg,xml}=scope;
 const sheets=Array.isArray(report)?report:[{name:report.sheetName||maintenanceTitle,report}];
 if(!sheets.length||new Set(sheets.map(sheet=>sheet.name)).size!==sheets.length||sheets.some(({name})=>!name||name.length>31||/[\\:/?*\[\]]/.test(name)))throw Error('รหัสตอนควบคุมไม่ครบหรือซ้ำกัน จึงยังสร้างไฟล์ Excel ไม่ได้');
 const sheetEntries={},parts=[],refs=[],tabs=[];
 for(const [i,{name,report:sheet}] of sheets.entries()){
  const id=i+1,part='worksheets/sheet'+id+'.xml';
  sheetEntries['xl/'+part]=maintenanceWorksheet(sheet,scope);
  parts.push('<Override PartName="/xl/'+part+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
  refs.push('<Relationship Id="rId'+id+'" Type="'+rel+'/worksheet" Target="'+part+'"/>');
  tabs.push('<sheet name="'+printEscape(name)+'" sheetId="'+id+'" r:id="rId'+id+'"/>');
 }
 const styles=xml+`<styleSheet xmlns="${ns}"><numFmts count="2"><numFmt numFmtId="164" formatCode="[$-th-TH]dd/mm/bbbb"/><numFmt numFmtId="165" formatCode="#,##0.00&quot;*&quot;"/></numFmts><fonts count="2"><font><sz val="13.5"/><name val="TH SarabunPSK"/></font><font><b/><sz val="13.5"/><name val="TH SarabunPSK"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5">${[0,0,164,4,165].map((n,i)=>`<xf numFmtId="${n}" fontId="${i===1?1:0}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" horizontal="${i===1||i===2?'center':i>=3?'right':'left'}" wrapText="1"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 return zip({
  '[Content_Types].xml':xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+parts.join('')+'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  '_rels/.rels':xml+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml':xml+`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${tabs.join('')}</sheets></workbook>`,
  'xl/_rels/workbook.xml.rels':xml+`<Relationships xmlns="${pkg}">${refs.join('')}<Relationship Id="rId${sheets.length+1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
  ...sheetEntries,'xl/styles.xml':styles
 });
}

export function createMaintenanceTools(getBindings){
 return {
  build:(asset,rows,layout)=>createAssetHistoryMaintenanceReport(asset,rows,getBindings().maintenanceOptions(asset,layout)),
  districtExcel:async frame=>{
   const {districtOptions,districtStem,maintenanceOptions,zip}=getBindings();
   const reports=await createMaintenanceWorkbookSheets({...districtOptions(frame),build:(asset,rows,contracts)=>createAssetHistoryMaintenanceReport(asset,rows,{...maintenanceOptions(asset),contracts})});
   return {workbook:maintenanceWorkbook(reports,zip),stem:districtStem()};
  },
  html:maintenanceReportHTML,image:maintenanceImageDocument,excel:maintenanceWorkbook,
  headings:maintenancePrintHeadings,widths:maintenancePrintWidths
 };
}
