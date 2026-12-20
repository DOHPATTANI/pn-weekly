import {mountHighwayRowDraftMap} from './renderer.mjs';
const el=id=>document.getElementById(id);
const start=el('start'),stop=el('stop'),map=el('map'),status=el('status');
const synthetic=Array.from({length:1508},(_,i)=>{
 const t=i/1507;
 return [100.503+0.014*t,13.7563+0.0025*Math.sin(2*Math.PI*t)];
});
let mapHandle=null, serial=0;
function cleanup(){
 serial++; mapHandle?.destroy();mapHandle=null;start.disabled=false;stop.disabled=true;
 status.textContent='ปิดแผนที่ทดสอบแล้ว ไม่มีข้อมูลที่บันทึก';
}
start.onclick=async()=>{
 const seq=++serial;start.disabled=true;stop.disabled=false;
 status.textContent='กำลังเตรียมตัวตรวจแผนที่';
 try{
  const {DEFAULT_HIGHWAY_CONFIG}=await import('../roadnet.js');
  if(seq!==serial)return;
  const apiKey=DEFAULT_HIGHWAY_CONFIG?.longdoApiKey;
  if(!apiKey){cleanup();status.textContent='ไม่พบการตั้งค่า Longdo ที่เผยแพร่ร่วมกับรุ่นนี้';return;}
  let points=[synthetic[0],synthetic.at(-1)].map(p=>p.slice()), moved=0;
  mapHandle=mountHighwayRowDraftMap(map,{apiKey,line:synthetic,
   getEndpoints:()=>points,getFocusPath:()=>synthetic,
   getDraftPath:()=>moved?points:null,getDraftVertex:()=>null,
   onMove:(i,coord)=>{
    if(seq!==serial||i>1)return;
    points=points.map((p,k)=>i===k?coord:p);moved++;
    status.textContent='ย้ายจุดสมมุติบนแผนที่ได้แล้ว ไม่มีการบันทึก';
   },
   onState:state=>{
    if(seq!==serial)return;
    status.textContent=state==='ready'?'ตัวแสดง Longdo พร้อมและเพิ่มแนวสมมุติแล้ว กรุณาตรวจว่าพื้นแผนที่และแนวปรากฏจริง':
     state==='loading'?'กำลังโหลด Longdo':'แผนที่ไม่พร้อม ตรวจสาเหตุและโดเมนที่ถูกปิดกั้นก่อน ไม่อนุญาตโดเมนเพิ่มอัตโนมัติ';
    if(state==='fallback'){start.disabled=false;stop.disabled=true;}
   }
  });
 }catch{if(seq===serial){cleanup();status.textContent='ไม่สามารถเปิดตัวทดสอบได้ ระบบไม่ได้ส่งข้อมูลบัญชีเขตทาง';}}
};
stop.onclick=cleanup;
addEventListener('pagehide',cleanup,{once:true});
