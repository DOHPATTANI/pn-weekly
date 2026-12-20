const directions=new Set(['left','right','both']);
const ownSource=new Set(['registry','control','pavement']);
const copy=points=>points.map(point=>[...point]);
function valid(points){return Array.isArray(points)&&points.length>=2&&points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90)&&points.some(([x,y])=>x!==points[0][0]||y!==points[0][1]);}
export function makeLinePilot({sections,segments,store}){
 function start(source,ownerId){
  if(!ownSource.has(source)||!ownerId)throw Error('เลือกแหล่งเริ่มต้นก่อน');
  const segment=source==='pavement'?segments.find(x=>x.id===ownerId):null;
  const allowed=sections.filter(x=>x.active&&(source==='registry'?x.routeId===ownerId:source==='control'?x.id===ownerId:x.id===segment?.sectionId));
  return {source,allowed:allowed.map(({id,label})=>({id,label})),choices(sectionId){const section=allowed.find(x=>x.id===sectionId);if(!section?.origin||!section.destination)return [];const a=section.origin,b=section.destination;return section.topology==='paired'?[{value:'left',label:a+' → '+b},{value:'right',label:b+' → '+a}]:section.topology==='shared'?[{value:'both',label:a+' ↔ '+b}]:[];},async select(sectionId,direction){
   if(!allowed.some(x=>x.id===sectionId)||!directions.has(direction))throw Error('ตอนควบคุมหรือด้านไม่ตรงกับรายการ');
   const section=allowed.find(x=>x.id===sectionId);
   if(section.topology==='shared'?direction!=='both':section.topology!=='paired'||direction==='both')throw Error('ด้านไม่ตรงกับรูปแบบแนวเส้นที่บันทึกไว้');
   const key=sectionId+':'+direction;
    const current=await store.read(key);
    if(!current||!valid(current.points)||!Number.isSafeInteger(current.rev)||current.rev<0)throw Error('ยังไม่มีแนวอ้างอิงที่ตรวจสอบได้');
    let points=copy(current.points),revision=current.rev,preview=false,saving=false,saved=false;
    const changed=()=>JSON.stringify(points)!==JSON.stringify(current.points);
    return Object.freeze({key,sectionId,direction,revision,points:()=>copy(points),
     set(next){if(saving||saved||!valid(next))return false;points=copy(next);preview=false;return true;},
     preview(){if(!changed()||saving||saved)return null;preview=true;return copy(points);},
     async save(){if(!preview||!changed()||saving||saved)return false;saving=true;try{
       const result=await store.compareAndSwap(key,revision,copy(points));
       if(result?.rev!==revision+1)throw Error('ยืนยันรุ่นบันทึกไม่ได้ กรุณาตรวจรายการก่อนลองใหม่');
       const readback=await store.read(key);
       if(readback?.rev!==result.rev||JSON.stringify(readback.points)!==JSON.stringify(points))throw Error('ยืนยันพิกัดที่บันทึกไม่ได้ กรุณาเปิดตรวจสอบใหม่');
       saved=true;return true;
      }catch(error){preview=false;throw error;}finally{saving=false;}
     }
    });
  }};
 }
 return {start};
}
