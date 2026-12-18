// Province has grouped headings and no project-title column. Positional fields
// are accepted only after their own labels and enclosing groups are checked.
export function parseProvinceG3Rows(rows,year,date1904,{cleanCell,parseG3Date,parsePaymentMonth}){
 const tag=v=>cleanCell(v).normalize('NFKC').replace(/\s+/g,'').toLowerCase();
 const guards=[[3,3,'ID Code'],[4,5,'หมายเลข'],[4,6,'ตอนควบคุม'],[3,7,'ชื่อตอน/โครงการ'],[3,8,'กม.ดำเนินการ'],[4,8,'เริ่มต้น'],[4,9,'สิ้นสุด'],[4,13,'หมายเหตุ'],[3,16,'ลักษณะงานเข้าข่ายสำนัก'],[3,31,'สัญญา'],[4,31,'ลงวันที่'],[4,32,'เลขที่'],[5,33,'วงเงิน'],[5,34,'ระยะเวลา'],[6,34,'(วัน)'],[4,35,'เริ่มต้น'],[4,36,'สิ้นสุด'],[3,39,'ผู้ดำเนินการ'],[4,40,'ผลงาน(%)'],[4,41,'วันส่งมอบงาน'],[4,42,'วันตรวจรับงาน'],[6,37,'(วัน)'],[4,43,'เบิกจ่าย'],[5,43,'ภายใน'],[6,43,'ปีงบประมาณ'],[5,44,'เบิกจ่ายในส่วน'],[5,45,'รวมโครงการ'],[5,46,'เดือน/ปี'],[5,47,'สถานะ'],[2,48,'บัญชีงบประมาณ'],[2,50,'หมายเหตุ']];
 const fail=()=>Error('หัวตารางไม่ตรงแม่แบบ ก-3 งบจังหวัด กรุณาใช้แม่แบบเดิมโดยไม่ย้ายคอลัมน์');
 for(const [row,col,label] of guards){
  const key=tag(label);
  if(tag(rows[row]?.[col])!==key)throw fail();
 }
 if(rows[5].slice(31,37).filter(v=>tag(v)==='วงเงิน').length!==1)throw fail();
 if(tag(rows[4]?.[37])!=='ขยายระยะเวลา'||!/^เงินกันปี25\d{2}$/.test(tag(rows[6]?.[44])))throw fail();
 for(const [r,c] of [[3,3],[3,8],[3,16],[3,31],[4,43],[2,48]])if(rows[r].filter(v=>tag(v)===tag(rows[r][c])).length!==1)throw fail();
 const yearLabels=[...cleanCell(rows[0]?.[0]).matchAll(/ปีงบประมาณ\s*(25\d{2})/g)];const fileYear=yearLabels.length===1?Number(yearLabels[0][1]):0;
 if(!fileYear||fileYear!==Number(year))throw Error('ปีงบประมาณในไฟล์ ก-3 งบจังหวัดไม่ตรงกับปีที่เลือก');
 const records=[];
 for(let i=7;i<rows.length;i++){
  const cells=rows[i];
  if(!cleanCell(cells[3])&&!cleanCell(cells[32])){
   const required=[3,32],substantive=[5,6,7,8,9,31,35,36,39];
   if(required.some(c=>cells._missingFormulaColumns?.includes(c))||substantive.some(c=>cleanCell(cells[c])))throw Error('แถว '+(i+1)+' มีข้อมูลสัญญาแต่ไม่มี ID Code และเลขสัญญา');
   continue;
  }
  const record={sourceProfile:'pn-province-g3',sourceRow:i+1,year:fileYear,funding:'PROVINCE',title:''};
  const columns={sourceId:3,contract:32,routeNumber:5,controlSection:6,sectionName:7,kmStart:8,kmEnd:9,routeNote:13,signedAt:31,contractValue:33,duration:34,start:35,end:36,sourceExtensionDays:37,contractorRaw:39,sourceActual:40,deliveryDate:41,acceptanceDate:42,paidFiscal:43,paidCarry:44,actualCost:45,paymentMonth:46,budgetAccount:48,note:50};
  for(const [key,col] of Object.entries(columns)){
   const raw=cells[col],value=cleanCell(raw);
   if(cells._missingFormulaColumns?.includes(col))throw Error('แถว '+(i+1)+' มีสูตรที่ยังไม่มีผลคำนวณ กรุณาบันทึกไฟล์จาก Excel ใหม่');
   if(!value)continue;
   if(['sourceId','contract'].includes(key)&&(typeof raw==='number'||cells._dateColumns?.includes(col)))throw Error('แถว '+(i+1)+' ต้องเก็บ ID Code และเลขสัญญาเป็นข้อความ');
   if(['signedAt','start','end','deliveryDate','acceptanceDate'].includes(key))record[key]=parseG3Date(typeof raw==='number'?raw+(date1904?1462:0):raw);
   else if(key==='paymentMonth')record[key]=parsePaymentMonth(typeof raw==='number'?raw+(date1904?1462:0):raw);
   else if(['contractValue','duration','paidFiscal','paidCarry','actualCost','sourceActual','sourceExtensionDays'].includes(key)){const n=Number(value.replace(/,/g,''));if(!Number.isFinite(n))throw Error('แถว '+(i+1)+' มีตัวเลขไม่ถูกต้อง');record[key]=n;}
   else record[key]=value;
  }
  records.push(record);
 }
 return records;
}
export const isScopedRegistryFile=row=>['pn-system','pn-province-g3'].includes(row.sourceProfile);
