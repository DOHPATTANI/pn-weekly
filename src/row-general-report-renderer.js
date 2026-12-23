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
