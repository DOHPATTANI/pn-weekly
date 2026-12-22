const rowGeneralPageWidth=210*96/25.4, height=297*96/25.4;
const columns=[19,71,257,340,542,622,695,765];
const font='TH SarabunPSK';
export const rowGeneralReportFont='18px "'+font+'"';
const bodySize=18, lineStep=24, rowStep=28, gap=28;
const escapes={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>escapes[c]);
const widthText=value=>value==null||value===''?'':Number.isFinite(value)?value.toFixed(2):String(value);
const center=i=>(columns[i]+columns[i+1])/2;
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
export function layoutRowGeneralReport(model,measure){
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
 return {pages:pages.map(p=>renderPage(model,p,pages.length))};
}

function renderPage(model,page,total){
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
  text(g.code,center(2),baseline);
  g.rows.forEach((row,i)=>{
   const y=baseline+i*rowStep;
   text(row.kmRange,columns[3]+13,y,bodySize,'left');
   [row.left,row.right,row.total].forEach((value,j)=>text(widthText(value),center(j+4),y));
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
