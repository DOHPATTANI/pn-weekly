const owners=[
 ['registry','data-hw-edit-route','ทะเบียนสายทาง'],
 ['control','data-hw-edit-section','ตอนควบคุม'],
 ['pavement','data-hw-edit-pavement','บัญชีผิวทาง']
];
export function mountLineOwnerActions(root,pilot,open){
 for(const [source,attr,label] of owners)for(const opener of root.querySelectorAll('['+attr+']')){
  const id=opener.getAttribute(attr);
  if(!id||opener.nextElementSibling?.hasAttribute('data-line-pilot-owner'))continue;
  const scope=pilot.start(source,id);
  if(!scope.allowed.length)continue;
  const button=(root.ownerDocument??root).createElement('button');
  button.type='button';button.className='btn hw-btn-sm';button.textContent='แนวเส้น';
  button.setAttribute('aria-label','แนวเส้น · '+label);
  button.setAttribute('data-line-pilot-owner',source);
  button.addEventListener('click',event=>{event.stopPropagation();open(scope,label,button);});
  opener.after(button);
 }
}
export function createLinePilotDialog(doc,{mountMap}={}){
 const node=doc.createElement('dialog');
 node.setAttribute('aria-label','แนวเส้น · ข้อมูลสมมุติ');
 node.innerHTML='<h2>แนวเส้น · ข้อมูลสมมุติ</h2><p>แหล่งเริ่มต้น: <strong data-source></strong></p><label>ตอนควบคุม <select data-section></select></label><label>ทิศทาง <select data-direction></select></label><p data-id></p><fieldset><legend>พิกัดปลายแนว (ละติจูด, ลองจิจูด)</legend><label>พิกัด A <input type="text" data-paste-a inputmode="decimal" disabled placeholder="6.8691, 101.25"></label><button type="button" data-use-a disabled>ใช้พิกัด A</button><label>พิกัด B <input type="text" data-paste-b inputmode="decimal" disabled placeholder="6.8701, 101.251"></label><button type="button" data-use-b disabled>ใช้พิกัด B</button></fieldset><div data-map-stage hidden></div><label>จุดทดสอบ <textarea data-points disabled></textarea></label><button type="button" data-preview disabled>ดูตัวอย่าง</button><output data-status role="status"></output><svg data-diagram viewBox="0 0 160 90" width="160" height="90" aria-label="ตัวอย่างแนวเส้น"></svg><button type="button" data-save disabled>บันทึกร่างสมมุติ</button><button type="button" data-close>ปิด</button>';
 doc.body.append(node);
 const pick=key=>node.querySelector('[data-'+key+']');
 const section=pick('section'),side=pick('direction'),field=pick('points'),preview=pick('preview'),save=pick('save'),status=pick('status'),diagram=pick('diagram'),close=pick('close');
 const coordinateControls=['paste-a','use-a','paste-b','use-b'].map(pick);
 let draft=null,scope=null,opener=null,busy=false,readToken=0;
 const map=mountMap?.(pick('map-stage'),(key,point)=>{
  if(!node.open||busy)return false;
  return useEndpoint(key,point,'ลากจุด');
 });
 function options(select,rows,placeholder){select.replaceChildren();for(const {value,label} of [{value:'',label:placeholder},...rows]){const o=doc.createElement('option');o.value=value;o.textContent=label;select.append(o);}select.disabled=!rows.length;}
 function show(points){
  diagram.replaceChildren();
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),xmin=Math.min(...xs),ymin=Math.min(...ys),span=Math.max(Math.max(...xs)-xmin,Math.max(...ys)-ymin,0.001);
  const path=doc.createElementNS('http://www.w3.org/2000/svg','polyline');
  path.setAttribute('points',points.map(([x,y])=>[8+74*(x-xmin)/span,82-74*(y-ymin)/span].join(',')).join(' '));
  path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','3');diagram.append(path);
 }
 function clear(){readToken++;draft=null;map?.clear();map?.editable(false);for(const el of coordinateControls){el.disabled=true;if(el.tagName==='INPUT'){el.value='';el.removeAttribute('aria-invalid');}}field.value='';field.disabled=true;preview.disabled=true;save.disabled=true;pick('id').textContent='';status.textContent='';diagram.replaceChildren();}
 section.onchange=()=>{clear();options(side,scope.choices(section.value),'เลือกทิศทาง');};
 side.onchange=async()=>{clear();if(!side.value)return;const token=readToken;
  status.textContent='กำลังโหลดแนวเส้น';
  try{const next=await scope.select(section.value,side.value);if(token!==readToken||!node.open)return;
   draft=next;field.value=JSON.stringify(draft.points());map?.show(draft.points());map?.editable(true);for(const el of coordinateControls)el.disabled=false;field.disabled=false;preview.disabled=false;pick('id').textContent='ร่าง '+draft.direction+' · รุ่น '+draft.revision;status.textContent='';
  }catch(error){if(token===readToken&&node.open)status.textContent=error.message;}
 };
 field.oninput=()=>{save.disabled=true;diagram.replaceChildren();status.textContent='';};
 for(const key of ['a','b']){
  const input=pick('paste-'+key);
  pick('use-'+key).onclick=()=>{
   field.oninput();
   const m=input.value.trim().match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/);
   const [lat,lon]=(m?.slice(1)??[]).map(Number);
   if(!draft||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){
    input.setAttribute('aria-invalid','true');status.textContent='พิกัดไม่ถูกต้อง ใช้รูปแบบละติจูด, ลองจิจูด';return;
   }
   if(useEndpoint(key,{lon,lat},'ใช้พิกัด'))input.removeAttribute('aria-invalid');
  };
  input.oninput=()=>{input.removeAttribute('aria-invalid');field.oninput();};
 }

 function useEndpoint(key,{lon,lat},label){
  field.oninput();
  if(!draft||!['a','b'].includes(key)||!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>90){
   status.textContent='พิกัดไม่ถูกต้อง';return false;
  }
  try{
   const next=JSON.parse(field.value);
   if(!Array.isArray(next)||next.length<2)throw Error();
   next[key==='a'?0:next.length-1]=[lon,lat];
   if(!draft.set(next))throw Error();
   field.value=JSON.stringify(next);map?.show(next);
   status.textContent=label+' '+key.toUpperCase()+' ในร่างแล้ว กรุณาดูตัวอย่าง';
   return true;
  }catch{status.textContent='แก้พิกัดไม่ได้ กรุณาตรวจร่างแนวเส้น';return false;}
 }

 preview.onclick=()=>{save.disabled=true;diagram.replaceChildren();try{if(!draft?.set(JSON.parse(field.value)))throw Error('ตรวจรูปแบบจุดหรือร่างที่บันทึกแล้ว');const result=draft.preview();if(!result)throw Error('ยังไม่ได้เปลี่ยนแนวเส้น');show(result);status.textContent='ตรวจตัวอย่างก่อนบันทึก';save.disabled=false;}catch(error){status.textContent=error.message;}};
 save.onclick=async()=>{if(busy||save.disabled||!draft)return;busy=true;map?.editable(false);for(const x of [section,side,field,preview,save,close,...coordinateControls])x.disabled=true;try{status.textContent=await draft.save()?'บันทึกร่างสมมุติแล้ว':'ยังไม่ได้บันทึก';}catch(error){status.textContent=error.message;}finally{busy=false;for(const x of [section,side,field,preview,close,...coordinateControls])x.disabled=false;}};
 const dismiss=()=>{if(!busy){clear();node.close();}};
 close.onclick=dismiss;
 node.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
 node.addEventListener('close',()=>{clear();opener?.focus();});
 const open=(next,label,trigger)=>{if(node.open)return;scope=next;opener=trigger;pick('source').textContent=label;options(section,scope.allowed.map(({id,label})=>({value:id,label})),'เลือกตอนควบคุม');options(side,[],'เลือกทิศทาง');clear();node.showModal();section.focus();};
 open.dispose=()=>{clear();map?.dispose?.();node.remove();};
 return open;
}

// Fixture capability is carried by the already-requested registry payload, never by a real row.
function parsePnDirectionCanary(data, transport){
 const x=data?.direction_canary, route='pn-canary-route', section='pn-canary-section', segment='pn-canary-pavement';
 if(!x||x.protocol!=='pn-line-desktop-fixture-v1'||x.kind!=='synthetic-only'||x.routeId!==route||x.sectionId!==section||x.pavementId!==segment||
   !['paired','shared'].includes(x.topology)||!transport)return null;
 if(!data.routes.some(r=>r.id===route)||!data.sections.some(s=>s.id===section&&(s.routeId??s.route_id)===route))return null;
 const sides=x.topology==='paired'?['left','right']:['both'];
 const labels={left:'forward',right:'reverse',both:'shared'};
 function permitted(key){
  const side=sides.find(side=>key===section+':'+side);
  if(!side)throw Error('ตอนหรือทิศทางไม่ตรงกับข้อมูลทดลอง');
  return labels[side];
 }
 return {
  sections:[{id:section,label:'ตอนควบคุมทดสอบ (ไม่ใช่ข้อมูลจริง)',routeId:route,active:true,
   origin:'ต้นทางทดสอบ',destination:'ปลายทางทดสอบ',topology:x.topology}],
  segments:[{id:segment,sectionId:section}],
  store:{
   async read(key){const direction=permitted(key);const row=await transport.read(section,direction);
    return row?.section_id===section&&row?.direction_key===direction&&Number.isSafeInteger(row?.revision)&&
      Array.isArray(row?.coordinates)&&row.coordinates.length<=20000&&valid(row.coordinates)?{points:row.coordinates,rev:row.revision}:null;},
   async compareAndSwap(key,rev,points){const direction=permitted(key);
    if(!Number.isSafeInteger(rev)||rev<0||!valid(points)||points.length>20000)return null;
    const result=await transport.save(section,direction,rev,points);
    return result?.section_id===section&&result?.direction_key===direction?{rev:result.revision}:null;
   }
  }
 };
}

function allowPnDirectionCanary(win){
 return win.matchMedia('(min-width: 1024px) and (pointer: fine)').matches;
}
function createPnDirectionCanaryBinding(doc,fixture,getHandle){
 const pilot=makeLinePilot(fixture);
 let open;
 return {bind(){open??=createLinePilotDialog(doc,{mountMap:(stage,onDrop)=>borrowPnDirectionalCamera(stage,getHandle,onDrop)});mountLineOwnerActions(doc,pilot,open);},
  close(){open?.dispose();doc.querySelectorAll('[data-line-pilot-owner]').forEach(button=>button.remove());}
 };
}


// Dedicated intercepted fixture route only: never calls the authenticated/production DB client.
async function requestPnDirectionFixture(action, body){
 const target=new URL(action==='read'?'./__pn_direction_fixture__/read':'./__pn_direction_fixture__/save',import.meta.url);
 const response=await fetch(target,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
  headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!response.ok)throw Error('ไม่พบฐานทดสอบแนวเส้น กรุณาเปิดจากชุดทดสอบ');
 return response.json();
}
function readPnDirectionFixture(section,direction){
 return requestPnDirectionFixture('read',{section_id:section,direction_key:direction});
}
function savePnDirectionFixture(section,direction,expected,coordinates){
 return requestPnDirectionFixture('save',{section_id:section,direction_key:direction,expected_revision:expected,proposed_coordinates:coordinates});
}
