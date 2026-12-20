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
// Does not create a map, access credentials, call routing, or write to storage.
// The caller supplies the already-mounted Longdo map and an endpoint-draft sink.
export function mountDirectionalLongdoEndpoints({map, longdo}, onDrop) {
 const name=longdo.EventName?.OverlayDrop ?? 'overlayDrop';
 const valid=(lon,lat)=>Number.isFinite(lon)&&Number.isFinite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=90;
 const position=([lon,lat])=>({lon,lat});
 let overlays=[], handler=null, points=null, enabled=false, disposed=false;
 function detach(){
  const previous=handler;
  handler=null;
  if(previous)map.Event.unbind(name,previous);
  for(const overlay of overlays)map.Overlays.remove(overlay);
  overlays=[];
 }
 function render(){
  detach();
  if(disposed||!points)return;
  const owners=new Map();
  const track=overlay=>{map.Overlays.add(overlay);overlays.push(overlay);};
  track(new longdo.Polyline(points.map(position),{lineWidth:4,lineColor:'#176077',lineStyle:longdo.LineStyle?.Solid}));
  for(const [key,vertex] of [['a',points[0]],['b',points.at(-1)]]){
   const label=key.toUpperCase();
   const marker=new longdo.Marker(position(vertex),{title:'จุด '+label,draggable:enabled,clickable:true,
    icon:{html:'<span style="display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#176077;color:white">'+label+'</span>',offset:{x:0,y:0}}});
   owners.set(marker,key);
   track(marker);
  }
  const drop=overlay=>{
   if(disposed||!enabled||handler!==drop||!owners.has(overlay))return false;
   const p=overlay.location?.();
   if(p&&valid(p.lon,p.lat)&&onDrop(owners.get(overlay),{lon:p.lon,lat:p.lat}))return true;
   render();return false;
  };
  handler=drop;map.Event.bind(name,drop);
 }
 return {
  show(next){
   if(disposed)return;
   if(!Array.isArray(next)||next.length<2||!next.every(p=>Array.isArray(p)&&p.length===2&&valid(...p)))throw Error('พิกัดแนวเส้นไม่ถูกต้อง');
   points=next.map(p=>[...p]);render();
  },
  editable(value){if(enabled!==value){enabled=value;render();}},
  clear(){points=null;detach();},
  dispose(){disposed=true;points=null;detach();}
 };
}

// Borrow the already-initialized, currently visible PN camera; never create a provider.
function borrowPnDirectionalCamera(host,getHandle,onDrop){
 let lease=null,editable=false;
 const alive=current=>current.handle===getHandle()&&!current.handle.destroyed&&current.camera.isConnected;
 function deferred(current,ownsFrame,callback=()=>{}){requestAnimationFrame(()=>{
  if(!alive(current)||!ownsFrame())return;
  try{current.handle.map?.resize?.();callback();}catch{}
 });}
 function fit(map,points){
  const b={minLon:Infinity,minLat:Infinity,maxLon:-Infinity,maxLat:-Infinity};
  for(const [x,y] of points){b.minLon=Math.min(b.minLon,x);b.minLat=Math.min(b.minLat,y);b.maxLon=Math.max(b.maxLon,x);b.maxLat=Math.max(b.maxLat,y);}
  if(b.maxLon-b.minLon<0.0002&&b.maxLat-b.minLat<0.0002){map.location?.({lon:b.minLon,lat:b.minLat},true);map.zoom?.(14,true);}
  else map.bound?.(b);
 }
 function release(){
  const current=lease;lease=null;
  if(!current)return;
  current.editor.dispose();
  if(current.handle.onSelectSection===null)current.handle.onSelectSection=current.select;
  if(current.placeholder.isConnected){
   current.placeholder.replaceWith(current.camera);
   if(alive(current)){
    try{
     if(current.center)current.handle.map.location?.(current.center,true);
     if(Number.isFinite(current.zoom))current.handle.map.zoom?.(current.zoom,true);
    }catch{}
    deferred(current,()=>lease===null);
   }
  }
  host.hidden=true;
 }
 return {show(points){
  const handle=getHandle(),longdo=window.longdo;
  if(lease&&lease.handle!==handle)release();
  if(!lease){
   const camera=handle?.container;
   if(!camera?.isConnected||!handle?.ready||handle.destroyed||!handle.map?.Overlays||
     !handle.map.Event?.bind||!handle.map.Event?.unbind||!longdo?.Marker||!longdo?.Polyline)return;
   const placeholder=camera.ownerDocument.createComment('existing PN directional camera');
   const editor=mountDirectionalLongdoEndpoints({map:handle.map,longdo},(key,point)=>{
    return lease?.handle===getHandle()&&editable&&onDrop(key,point);
   });
   const position=handle.map.location?.(), zoom=handle.map.zoom?.();
   const center=Number.isFinite(position?.lon)&&Number.isFinite(position?.lat)?{lon:position.lon,lat:position.lat}:null;
   lease={handle,camera,placeholder,select:handle.onSelectSection,editor,center,zoom};
   handle.onSelectSection=null;
   camera.before(placeholder);
   host.hidden=false;host.append(camera);
   const attached=lease;deferred(attached,()=>lease===attached,()=>fit(handle.map,points));
  }
  lease.editor.show(points);lease.editor.editable(editable);
 },editable(value){editable=value;lease?.editor.editable(value);},clear:release,dispose:release};
}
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
 let directionCanary=null;
 function setDirectionCanary(data){
  directionCanary?.close();directionCanary=null;
  if(typeof window==='undefined'||!allowPnDirectionCanary(window))return;
  const connection=rowConnection();let binding;
  const current=()=>{if(directionCanary!==binding||!binding||host.view!=='highways'||!host.cloudMode||!host.online||
    !allowPnDirectionCanary(window)||rowConnection()!==connection)throw Error('หน้าหรือแหล่งข้อมูลทดลองเปลี่ยน กรุณาเปิดใหม่');};
  const fixture=parsePnDirectionCanary(data,{
   read(...args){current();return readPnDirectionFixture(...args);},
   save(...args){current();return savePnDirectionFixture(...args);}
  });
  if(fixture)directionCanary=binding=createPnDirectionCanaryBinding(document,fixture,()=>highwayMapHandle);
 }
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
 return (0, host.planPavementExchangeCsv)(payload.csv,sec,route,data.segments,payload.surveyYear);
}
async function pnPublicCsvRequest(action,payload){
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
     fileName:payload.fileName||'import.csv',surveyYear:payload.surveyYear,sectionId:String(sec.id),csvRequest:{...payload},rows,excludedConflicts});
    return {reviewToken,rows:reviewRows.filter(row=>row.status!=='conflict'),excludedConflicts};
   }
   const lines=String(payload.csv||'').replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim());
   if(lines.length<2)throw Error('ไฟล์ CSV ไม่มีแถวข้อมูล');
   const headers=splitCsvLine(lines[0]).map(h=>h.toLowerCase());
   const parsedRows=[],reviewRows=[];
   for(let i=1;i<lines.length;i++){
    const cols=splitCsvLine(lines[i]);
    const rec=Object.fromEntries(headers.map((h,idx)=>[h,cols[idx]??'']));
    if(dataset==='pavement'&&['road_type','roadtype','ประเภททาง','road_form','roadform','ลักษณะทาง'].some(h=>rec[h]?.trim()&&rec[h].trim()!=='-'))
     throw Error('ไฟล์นี้ระบุประเภททาง กรุณาใช้แม่แบบ CSV บัญชีผิวทางจากหน้าส่งออกเพื่อไม่ให้เขียนทับแถวผิดประเภท');
    const kmStartM=(0, host.parseKmMetresStrict)(rec.km_start_m||rec.km_start||rec['เริ่ม']);
    const kmEndM=(0, host.parseKmMetresStrict)(rec.km_end_m||rec.km_end||rec['สิ้นสุด']);
    const side=String(rec.side||rec.direction||'both').trim()||'both';
    const norm=payload.kind==='row'
     ?{section_id:String(sec.id),side,km_start_m:kmStartM,km_end_m:kmEndM,row_width_left_m:rec.row_width_left_m||null,row_width_right_m:rec.row_width_right_m||null,row_width_m:rec.row_width_m||null,legal_reference:rec.legal_reference||null}
     :{section_id:String(sec.id),survey_year:Number(rec.survey_year||payload.surveyYear||new Date().getFullYear()+543),side,lane:rec.lane||'all',surface_type:rec.surface_type||rec.surface||'AC.',width_m:rec.width_m||null,km_start_m:kmStartM,km_end_m:kmEndM};
    parsedRows.push({row_no:i,raw:rec,normalized:norm,errors:[],warnings:[]});
    reviewRows.push({status:'new',label:'แถว '+i,changes:[{field:'km',label:'ช่วง กม.',before:null,after:(rec.km_start||kmStartM)+' – '+(rec.km_end||kmEndM)}]});
   }
   const reviewToken='OPEN-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
   pendingOpenLedgerReviews.set(reviewToken,{mode:'csv',kind:payload.kind==='row'?'row_csv':'pavement_xml',fileName:payload.fileName||'import.csv',surveyYear:payload.surveyYear,sectionId:String(sec.id),rows:parsedRows});
   return {reviewToken,rows:reviewRows};
  }
  const sec=sections.find(s=>String(s.id)===String(payload?.sectionId));
  if(!sec)throw Error('ไม่พบตอนควบคุมที่เลือก');
  if(dataset==='row'&&deferredRowReads()&&rowStatus()!=='ready')throw Error('ยังไม่สามารถตรวจบัญชีเขตทางล่าสุด กรุณาลองใหม่');
  if(dataset==='pavement'&&!await ensurePavementForEdit())throw Error('ยังไม่สามารถโหลดบัญชีผิวทางล่าสุด กรุณาลองใหม่');
  const list=dataset==='row'?(highwayState.rowSegments??[]):(highwayState.pavementSegments??[]);
  const seg=payload?.segmentId?list.find(x=>String(x.id)===String(payload.segmentId)):null;
  const bounds={km_start_m:Number(sec.kmStartM??sec.km_start_m??0),km_end_m:Number(sec.kmEndM??sec.km_end_m??0)};
  if(payload?.action==='form-load'||payload?.action==='load'){
   const fields={};
   for(const [k] of host.PN_PAVEMENT_FORM_FIELDS)fields[k]=readSegVal(seg,k);
   if(!seg){
    fields.km_start_m=bounds.km_start_m;
    fields.km_end_m=bounds.km_end_m;
    fields.survey_year=new Date().getFullYear()+543;
    fields.province_name=sec.provinceName??sec.province_name??'ปัตตานี';
    fields.amphoe_name=sec.amphoeName??sec.amphoe_name??'';
    fields.tambon_name=sec.tambonName??sec.tambon_name??'';
   }
   fields.lane_details=readSegVal(seg,'lane_details')??[];
   const values=dataset==='row'?{
    km_start_m:{label:'กม. เริ่มต้น (ม.)',value:readSegVal(seg,'km_start_m'),kind:'int'},
    km_end_m:{label:'กม. สิ้นสุด (ม.)',value:readSegVal(seg,'km_end_m'),kind:'int'},
    side:{label:'ฝั่งทาง (both/left/right)',value:readSegVal(seg,'side')||'both',kind:'required'},
    row_width_left_m:{label:'เขตทางซ้าย (ม.)',value:readSegVal(seg,'row_width_left_m'),kind:'num'},
    row_width_right_m:{label:'เขตทางขวา (ม.)',value:readSegVal(seg,'row_width_right_m'),kind:'num'},
    row_width_m:{label:'เขตทางรวม (ม.)',value:readSegVal(seg,'row_width_m'),kind:'num'},
    legal_reference:{label:'เอกสารอ้างอิงกฎหมาย',value:readSegVal(seg,'legal_reference'),kind:'text'}
   }:{
    km_start_m:{label:'กม. เริ่มต้น (ม.)',value:fields.km_start_m,kind:'int'},
    km_end_m:{label:'กม. สิ้นสุด (ม.)',value:fields.km_end_m,kind:'int'},
    survey_year:{label:'ปีสำรวจ',value:fields.survey_year,kind:'int'},
    side:{label:'ฝั่งทาง (both/left/right)',value:readSegVal(seg,'side')||'both',kind:'required'},
    lane:{label:'ช่องจราจร',value:readSegVal(seg,'lane')||'all',kind:'text'},
    surface_type:{label:'ชนิดผิวทาง',value:fields.surface_type,kind:'required'},
    width_m:{label:'ความกว้างผิวทาง (ม.)',value:fields.width_m,kind:'num'},
    note:{label:'หมายเหตุ',value:fields.note,kind:'text'}
   };
   return {manualRecord:{segmentId:String(payload?.segmentId??''),sectionId:String(sec.id),preserveGeometry:Boolean(seg?.geometry||seg?.hasGeometry),expected:seg?String(seg.updatedAt??seg.updated_at??seg.id):'new',bounds,fields,values}};
  }
  if(payload?.action==='form-remove'){
   const reviewToken='OPEN-DEL-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
   pendingOpenLedgerReviews.set(reviewToken,{mode:'remove',dataset,sectionId:String(sec.id),segmentId:String(payload.segmentId)});
   return {reviewToken,rows:[{status:'changed',label:'ลบรายการ',changes:[{field:'is_active',label:'สถานะ',before:'ใช้งาน',after:'นำออกจากบัญชี'}]}]};
  }
  const nextVals=payload?.patch?.values??payload?.patch??{};
  const changes=[];
  for(const [k,v] of Object.entries(nextVals)){
   if(k==='lane_details')continue;
   const prev=readSegVal(seg,k);
   if(String(prev??'')!==String(v??''))changes.push({field:k,label:k,before:prev,after:v});
  }
  if(!changes.length)changes.push({field:'surface_type',label:'ข้อมูลช่วงทาง',before:null,after:nextVals.surface_type||nextVals.side||'บันทึกข้อมูล'});
  const reviewToken='OPEN-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  pendingOpenLedgerReviews.set(reviewToken,{mode:'manual',dataset,sectionId:String(sec.id),segmentId:String(payload?.segmentId??''),values:nextVals,seg});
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
   side:pick('side','both')||'both',
   km_start_m:Number(pick('km_start_m')),
   km_end_m:Number(pick('km_end_m')),
   row_width_left_m:pick('row_width_left_m'),
   row_width_right_m:pick('row_width_right_m'),
   row_width_m:pick('row_width_m'),
   legal_reference:pick('legal_reference')
  }:{
   ...(entry.segmentId?{id:entry.segmentId}:{}),
   section_id:entry.sectionId,
   survey_year:Number(pick('survey_year',new Date().getFullYear()+543)),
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
  const rows=entry.mode==='csv'?entry.rows:[{row_no:1,raw:entry.values,normalized:manualNorm,errors:[],warnings:[]}];
  const kind=entry.mode==='csv'?entry.kind:(entry.dataset==='row'?'row_csv':'pavement_xml');
  if(host.cloudMode&&host.online&&!highwayState.isSyntheticFallback){
   if(entry.mode==='manual'&&entry.dataset==='row'&&typeof host.cloud.upsertHighwayRowCloud==='function'){
    await host.cloud.upsertHighwayRowCloud(manualNorm);
   }else if(entry.mode==='manual'&&entry.dataset!=='row'&&typeof host.cloud.upsertHighwayPavementCloud==='function'){
    await host.cloud.upsertHighwayPavementCloud(manualNorm);
   }else if(typeof host.cloud.stageHighwayImportCloud==='function'){
    const fileName=entry.fileName||('open-'+kind+'-'+Date.now()+'.json');
    const fileSha256=await sha256Hex(JSON.stringify({kind,fileName,rows,ts:Date.now()}));
    const staged=await host.cloud.stageHighwayImportCloud({kind,file_name:fileName,file_sha256:fileSha256,survey_year:entry.surveyYear||null,rows});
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
    if(entry.seg)Object.assign(entry.seg,n,{kmStartM:n.km_start_m,kmEndM:n.km_end_m,surveyYear:n.survey_year,surfaceType:n.surface_type,widthM:n.width_m});
    else list.unshift({id:'LOCAL-SEG-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),...n,kmStartM:n.km_start_m,kmEndM:n.km_end_m,surveyYear:n.survey_year,surfaceType:n.surface_type,widthM:n.width_m,isActive:true});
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
  <div class="dialog-actions record-actions"><button type="button" class="btn" data-row-archive-cancel>ยกเลิก</button></div>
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
 <fieldset class="pn-manual-card"><legend>${rowEdit?'ตอนควบคุมและช่วง กม.':'เลือกช่วงทาง'}</legend><div class="${rowEdit?'pn-manual-single':'form-grid'}">
  <label class="field" ${rowEdit?'hidden':''}>ชุดข้อมูล<select name="dataset"><option value="pavement">บัญชีผิวทาง</option><option value="row">บัญชีเขตทาง</option></select></label>
  <label class="field">ตอนควบคุม<select name="sectionId" ${rowEdit?'disabled':''}><option value="">เลือกตอนควบคุม</option>${sectionChoices}</select></label>
  <label class="field" ${rowEdit?'hidden':''}>ช่วงทาง<select name="segmentId"><option value="">เลือกช่วงทาง</option></select></label>
 </div>${rowEdit?'<div class="form-grid pn-manual-stations" data-manual-stations></div>':''}</fieldset>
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
 const session=(0, host.makeLedgerSaveSession)(pnPublicCsvRequest);
 let seq=0,loaded=null,busy=false;
 if(remove)remove.onclick=()=>(0, host.withButtonLock)(remove,async()=>{if(busy||!loaded)return;setBusy(true);try{await removeLedgerFromEdit(remove,ownScope(),loaded);}finally{if(form.isConnected){setBusy(false);remove.focus({preventScroll:true});}}},e=>{error.textContent=e.message;});
 const ownScope=()=>({kind:'manual',dataset:els.dataset.value,sectionId:els.sectionId.value,segmentId:els.segmentId.value});
 const noValue=v=>v==null?'':String(v);
 function resetReview(){session.clear();panel.replaceChildren();error.textContent='';}
 function syncSegment(){
  const {dataset,sectionId}=ownScope(),list=dataset==='row'?state.rowSegments:state.pavementSegments;
  const matches=(list??[]).filter(x=>String(x.sectionId??x.section_id)===sectionId&&x.is_active!==false&&x.isActive!==false);
  const km=x=>Number.isSafeInteger(Number(x))?Math.floor(Number(x)/1000)+'+'+String(Number(x)%1000).padStart(3,'0'):'–';
  els.segmentId.innerHTML='<option value="">เลือกช่วงทาง</option>'+matches.map(x=>'<option value="'+(0, host.esc)(x.id)+'">'+
   (0, host.esc)(km(x.kmStartM??x.km_start_m)+' – '+km(x.kmEndM??x.km_end_m)+' · '+({left:'ซ้าย',right:'ขวา',both:'ทั้งสองฝั่ง'}[x.side]??'')+
   (dataset==='pavement'?' · '+noValue(x.surveyYear??x.survey_year):''))+'</option>').join('');
  els.segmentId.disabled=!sectionId||!matches.length;
  return matches.length;
 }
 const stationField=key=>key==='km_start_m'||key==='km_end_m';
 const stationMetres=value=>(0, host.parseKmMetresStrict)(typeof value==='string'&&/^\d+$/.test(value)?Number(value):value);
 function renderFields(record){
  const data=record.values;
  const field=key=>{
   const row=data[key];
   const label=stationField(key)?row.label.replace(/\s*\(ม\.\)$/,''):key==='side'?'ฝั่งทาง':row.label;
   const attr=' data-manual-field="'+(0, host.esc)(key)+'"'+(key==='row_width_m'?' readonly aria-describedby="pn-row-width-note"':'');
   const value=stationField(key)&&row.value!=null?(0, host.formatKmPlusFromMetres)(row.value):noValue(row.value);
   const control=key==='side'
    ? '<select'+attr+'><option value="">ไม่เปลี่ยนฝั่งทาง</option>'+Object.entries({both:'ทั้งสองฝั่ง',left:'ซ้ายทาง',right:'ขวาทาง'}).map(([v,title])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+title+'</option>').join('')+'</select>'
    : '<input'+attr+' value="'+(0, host.esc)(value)+'" '+(stationField(key)?'placeholder="เช่น 69+759"':['num','int','positive'].includes(row.kind)?'inputmode="decimal"':'')+'>';
   return '<label class="field">'+(0, host.esc)(label)+control+'</label>';
  };
  const used=new Set();
  const group=(legend,keys,columns='')=>{
   const present=keys.filter(key=>Object.hasOwn(data,key));
   present.forEach(key=>used.add(key));
   return present.length?'<fieldset class="pn-manual-card"><legend>'+(0, host.esc)(legend)+'</legend><div class="form-grid '+columns+'">'+present.map(field).join('')+'</div></fieldset>':'';
  };
  if(stations){
   const keys=['km_start_m','km_end_m'].filter(key=>Object.hasOwn(data,key));
   stations.innerHTML=keys.map(field).join('');
   keys.forEach(key=>used.add(key));
   used.add('side');
   used.add('legal_reference');
  }
  fields.innerHTML=(stations?'':group('ช่วง กม. และฝั่งทาง',['km_start_m','km_end_m','side']))
   +group('ความกว้างเขตทาง',['row_width_left_m','row_width_right_m','row_width_m'],'pn-manual-widths') + (data.row_width_m?'<p id="pn-row-width-note" class="hint">เขตทางรวมคำนวณจากซ้ายและขวาเมื่อมีค่าครบ</p>':'')
   +(stations?'':group('เอกสารอ้างอิง',['legal_reference']))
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
  const changed=entered.some((value,i)=>value!==''&&number(value)!==number(before[i]));
  const combined=widths.every(value=>value!==null)?widths[0]+widths[1]:NaN;
  const sum=Number.isFinite(combined)?String(Number(combined.toFixed(8))):'';
  const stored=noValue(loaded.values.row_width_m.value);
  total.value=changed&&sum?sum:stored||sum;
  return changed&&sum&&number(stored)!==number(sum)?sum:null;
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
  const total=rowWidths();
  if(total!==null)patch.row_width_m=total;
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
 (0, host.modal)(rowEntry?'เพิ่มรายการเขตทาง':activeKind==='pavement'?'นำเข้าบัญชีผิวทาง':'นำเข้า CSV ผิวทางและเขตทาง',`<form id="pn-csv-form">
  <div class="form-grid">
   <label class="field">ชุดข้อมูล<select name="kind" ${activeKind?'disabled':''}><option value="pavement">บัญชีผิวทาง</option><option value="row" ${activeKind==='row'?'selected':''}>บัญชีเขตทาง</option></select></label>
   <label class="field">ทางหลวง<select name="routeId"><option value="">เลือกหมายเลขทางหลวง</option>${options}</select></label>
   <label class="field" data-csv-section>ตอนควบคุม<select name="sectionId" disabled><option value="">เลือกทางหลวงก่อน</option></select></label>
   ${rowEntry?`<label class="field">กม. เริ่มต้น<input name="kmStart" placeholder="70+000" required></label>
   <label class="field">กม. สิ้นสุด<input name="kmEnd" placeholder="70+100" required></label>
   <label class="field">ฝั่งทาง<select name="side"><option value="both">ทั้งสองฝั่ง</option><option value="left">ซ้าย</option><option value="right">ขวา</option></select></label>
   <label class="field">เขตทางซ้าย (ม.)<input name="leftWidth" type="number" min="0" step="any"></label>
   <label class="field">เขตทางขวา (ม.)<input name="rightWidth" type="number" min="0" step="any"></label>
   <label class="field">เอกสารอ้างอิงกฎหมาย<input name="legalReference"></label>`:'<label class="field">ไฟล์ CSV<input name="file" type="file" accept=".csv,text/csv" required></label>'}
  </div>
  <p role="status" data-csv-target></p>
  <p role="alert" data-csv-message></p>
  <div data-csv-review></div>
  <div class="dialog-actions pn-csv-form-actions"><button type="button" class="btn" data-close>ปิด</button><button type="button" class="btn primary" data-csv-prepare>${rowEntry?'ตรวจรายการก่อนบันทึก':'ตรวจข้อมูลก่อนนำเข้า'}</button></div>
 </form>`);
 const form=(0, host.$)('#pn-csv-form');if(!form)return;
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
  host.mountNativeSmartChoice?.(form.elements.side,'hw-row-add-side','ฝั่งทาง');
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
    '<button type="button" class="btn" data-csv-review-close>กลับไปตรวจ</button>';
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
   const route=routes.find(r=>String(r.id)===els.routeId.value), section=sections.find(s=>String(s.id)===sectionId);
   const cols=[route.routeCode??route.route_code,section.sectionCode??section.section_code,els.kmStart.value.trim(),els.kmEnd.value.trim(),els.side.value,els.leftWidth.value,els.rightWidth.value,els.legalReference.value];
   csv='route_code,section_code,km_start,km_end,side,row_width_left_m,row_width_right_m,legal_reference\r\n'+cols.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',');
   fileName='เขตทาง-เพิ่มหนึ่งรายการ.csv';
  }else{
   const file=els.file.files[0];if(!file)throw Error('กรุณาเลือกไฟล์ CSV');
   if(file.size>400000)throw Error('ไฟล์ใหญ่เกินไป กรุณาแบ่งเป็นไฟล์ย่อย');
   csv=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());fileName=file.name;
  }
  show(await session.preview({kind,sectionId,surveyYear:host.year||new Date().getFullYear()+543,fileName,csv}));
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
 tab:'search',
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
  surveyYear:'',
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
 sectionsPage:1,
 pavementPage:1,
 rowPage:1,
 importState:{
  kind:'pavement_xml',
  surveyYear:2569,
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
let pendingDeferredRow=null,rowReceipt=null,rowRegistryConnection=null,rowRegistryToken=null;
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
  rowReceipt={scope,status:'ready'};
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
 if(!useDeferred&&rowRes.status==='fulfilled'&&Array.isArray(rowRes.value?.segments))highwayState.rowSegments=stripSynthetic(rowRes.value.segments);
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
     setDirectionCanary(data);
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
// Restricted pilot: the verified one-line PN Weekly source for 0042/0201 only.
function rowAreaReference(){
 if(highwayState.tab!=='row'||highwayState.isSyntheticFallback||highwayState.deferredRowStatus!=='ready')return null;
 const section=highwayState.registryData?.sections?.find(s=>s.id==='HWY-S-6E46A27FF8F8');
 const read=(camel,snake)=>section?.[camel]??section?.[snake];
 const geometry=read('referenceGeom','reference_geom'),revision=Number(read('geometryRevision','geometry_revision'));
 const start=Number(read('kmStartM','km_start_m')),end=Number(read('kmEndM','km_end_m'));
 if(!section||(section.isActive??section.is_active)===false||read('sectionCode','section_code')!=='0201'||
    read('sourceSystem','source_system')!=='doh_roadnet'||read('kmDirectionStatus','km_direction_status')!=='ascending'||
    revision!==1||start!==69759||end!==90000||geometry?.type!=='LineString'||geometry.coordinates?.length!==1508)return null;
 return {sectionId:section.id,mode:'provisional-registry',direction:'ascending',revision,line:geometry.coordinates,
   anchors:[{km:start,index:0},{km:end,index:geometry.coordinates.length-1}]};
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
 return host.PN_PAGES.highways({...(0, host.getPageContext)(),rowAreaPreviewSectionId:rowAreaReference()?.sectionId});
}
function hwViewModel(){
 ensureHighwayRegistrySeed();
 return (0, host.selectHighwayWorkspaceViewModel)({
  state: host.state,
  registryData:highwayState.registryData,
  filters:highwayState.filters,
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
  const payload={...normalized,...(existing?{validFrom:existing.validFrom??existing.valid_from??null,validTo:existing.validTo??existing.valid_to??null}:{}),sourceSystem:existing?(existing.sourceSystem??existing.source_system??'manual'):'manual'};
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
function openHighwayAuditDrawer(entityKind,entityId){
 ensureHighwayRegistrySeed();
 const vm=hwViewModel();
 let title='ประวัติการแก้ไขทะเบียนทางหลวง';
 if(entityKind==='route'){
  const r=vm.filteredRoutes.find(x=>x.id===entityId)||highwayState.registryData.routes.find(x=>x.id===entityId);
  if(r)title=`ประวัติสายทาง · ทล. ${r.routeCode??r.route_code??''}`;
 }else if(entityKind==='section'){
  const s=vm.filteredSections.find(x=>x.id===entityId)||highwayState.registryData.sections.find(x=>x.id===entityId);
  if(s)title=`ประวัติตอนควบคุม · ${s.sectionCode??s.section_code??''} ${s.sectionName??s.section_name??''}`;
 }
 highwayState.auditDrawer={open:true,entityKind,entityId,title};
 (0, host.render)();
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
  surveyYear:imp.surveyYear||2569,
  defaultSurveyYear:imp.surveyYear||2569,
  defaultSide:imp.defaultSide||'both',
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
   const yearVal=n.survey_year??payload.survey_year??2568;
   if(payload.kind==='pavement_xml')n.survey_year=yearVal;
   const sideVal=n.side||'both';
   const laneVal=n.lane||'all';
   const key=payload.kind==='pavement_xml'
    ?`${n.section_id}|${yearVal}|${sideVal}|${laneVal}`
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
   ?(String(seg.section_id??seg.sectionId)===String(n.section_id)&&Number(seg.survey_year??seg.surveyYear)===Number(n.survey_year)&&String(seg.side||'both')===String(n.side||'both')&&String(seg.lane||'all')===String(n.lane||'all'))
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
  survey_year:imp.surveyYear?Number(imp.surveyYear):null,
  default_section_id:imp.defaultSectionId||null,
  rows:(imp.normalizedRows||[]).map(r=>({
   row_no:r.sourceIndex,
   raw:r.raw||{},
   normalized:r.normalized||null,
   errors:r.errors||[],
   warnings:r.warnings||[]
  }))
 };
 imp.busy=true;imp.error='';(0, host.render)();
 try{
  const useCloud=host.cloudMode&&host.online&&!highwayState.isSyntheticFallback&&typeof host.cloud.stageHighwayImportCloud==='function';
  if(payload.kind==='row_csv'&&!useCloud)throw Error('กรุณาเชื่อมต่อก่อนตรวจ CSV เขตทาง');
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
    valid_from:sec.valid_from||null,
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
function exportHighwaySegments(target){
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
  if(!rows.length)return (0, host.toast)('ไม่มีข้อมูลสำหรับส่งออก',true);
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
  const csv=target==='pavement-csv'?(0, host.buildPavementPublicExportCsv)(rows):target==='row-csv'?(0, host.buildVisibleHighwaySegmentsCsv)(rows,'row'):(0, host.buildSegmentsCsv)(rows);
  (0, host.download)(csv,`${baseName}.csv`,'text/csv;charset=utf-8');
  (0, host.toast)(`ส่งออก ${baseName}.csv แล้ว (${rows.length} รายการ)`);
 }else if(target.endsWith('-geojson')){
  const fc=(0, host.buildSegmentsGeoJson)(rows.map(row=>Object.hasOwn(row,'recordedGeometry')
   ? {...row,geometry:row.recordedGeometry,referenceGeom:row.recordedGeometry} : row));
  (0, host.download)(JSON.stringify(fc,null,2),`${baseName}.geojson`,'application/geo+json;charset=utf-8');
  (0, host.toast)(`ส่งออก ${baseName}.geojson แล้ว (${rows.length} ฟีเจอร์)`);
 }
}
function bindHighways(){
 if(directionCanary&&host.view==='highways'&&allowPnDirectionCanary(window))directionCanary.bind();
 else if(directionCanary){directionCanary.close();directionCanary=null;}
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
 for(const trigger of (0,host.$$)('[data-row-area-preview]'))trigger.onclick=async event=>{
  event.stopPropagation();
  const source=rowAreaReference(),id=trigger.dataset.rowAreaPreview;
  if(!source||!rowAreaRecords(source.sectionId).some(r=>r.id===id))return;
  try{
   const {openRowProvisionalPreview}=await import('./row-area-preview.js');
   if(!trigger.isConnected||host.view!=='highways'||rowAreaReference()?.sectionId!==source.sectionId)return;
   const connection=host.cloud?.config?.();
   const stillCurrent=()=>host.view==='highways'&&rowAreaReference()?.sectionId===source.sectionId&&host.cloud?.config?.()===connection;
   openRowProvisionalPreview({id,opener:trigger,getRows:()=>stillCurrent()?rowAreaRecords(source.sectionId):[],
    getAxis:sectionId=>stillCurrent()&&sectionId===source.sectionId?rowAreaReference():null,
    readDraft:connection&&host.cloudMode&&host.online ? ()=>host.cloud.loadRowEndpointDraftCloud(id) : null,
    saveDraft:connection&&host.cloudMode&&host.online ? (expected,coordinates)=>{
     if(!stillCurrent()||!host.online)throw Error('หน้าหรือการเชื่อมต่อเปลี่ยน กรุณาเปิดร่างใหม่');
     return host.cloud.saveRowEndpointDraftCloud(id,expected,coordinates);
    }:null});
  }catch(e){if(trigger.isConnected)(0,host.toast)(e.message,true);}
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
  url.search=new URLSearchParams({api:'1',map_action:'pano',viewpoint:`${point.lat},${point.lon}`}).toString();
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
  if(act==='add-route')openHighwayRouteDialog();
  else if(act==='add-section')openHighwaySectionDialog();
  else if(act==='refresh')void (0, host.withButtonLock)(btn,()=>loadHighwayRegistry(true),e=>(0, host.toast)(e.message,true));
  else if(act==='apply-search'){
   highwayState.filters.query=(0, host.$)('#hw-search-query')?.value??'';
   highwayState.filters.kmFrom=(0, host.$)('#hw-filter-km-from')?.value??'';
   highwayState.filters.kmTo=(0, host.$)('#hw-filter-km-to')?.value??'';
   highwayState.filters.statusFilter=(0, host.$)('#hw-filter-status')?.value??'active';
   highwayState.searchPage=1;
   (0, host.render)();
  }else if(act==='reset-search'){
   highwayState.filters={query:'',kmFrom:'',kmTo:'',statusFilter:'active',routeId:''};
   highwayState.selectedSectionId='';
   highwayState.searchPage=1;
   (0, host.render)();
  }else if(act==='focus-map'){
   if(highwayState.searchMapCollapsed)setHighwayMapCollapsed(false);
   const vm=hwViewModel();
   const target=vm.selectedSection||vm.filteredSections[0];
   if(!target)return (0, host.toast)('ไม่มีตอนควบคุมในรายการ',true);
   focusHighwaySectionOnMap(target.id,window.innerWidth<=900);
  }else if(act==='reset-pavement'){
   highwayState.pavementFilters={sectionId:'',surveyYear:'',surfaceType:'',side:'',query:''};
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
    const pickerId=(picker||id==='#hw-row-section'||id==='#hw-row-side')&&el.closest('label')?.nextElementSibling?.querySelector('.pn-smart-choice-trigger:focus')?.id;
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
 syncSearchInputs('#hw-filter-status',highwayState.filters,'statusFilter','searchPage');
 syncSearchInputs('#hw-search-query',highwayState.filters,'query','searchPage');
 syncSearchInputs('#hw-filter-km-from',highwayState.filters,'kmFrom','searchPage');
 syncSearchInputs('#hw-filter-km-to',highwayState.filters,'kmTo','searchPage');
 syncSearchInputs('#hw-routes-search',highwayState.filters,'query','routesPage');
 syncSearchInputs('#hw-sections-search',highwayState.filters,'query','sectionsPage');
 for(const [id,key,pageKey,label] of [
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
  ['hw-pav-section','sectionId','ตอนควบคุม'],['hw-pav-year','surveyYear','ปีสำรวจ (พ.ศ.)'],
  ['hw-pav-surface','surfaceType','ประเภทผิวทาง'],['hw-pav-side','side','ฝั่งทาง']
 ]){
  const selector='#'+id;
  host.mountNativeSmartChoice?.((0,host.$)(selector),id+'-choice',label);
  syncSearchInputs(selector,highwayState.pavementFilters,key,'pavementPage',false,true);
 }

 syncSearchInputs('#hw-row-query',highwayState.rowFilters,'query','rowPage',true);
 syncSearchInputs('#hw-row-section',highwayState.rowFilters,'sectionId','rowPage');
 syncSearchInputs('#hw-row-side',highwayState.rowFilters,'side','rowPage');
 syncSearchInputs('#hw-row-width-min',highwayState.rowFilters,'widthMin','rowPage',true);
 syncSearchInputs('#hw-row-width-max',highwayState.rowFilters,'widthMax','rowPage',true);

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
  ['#hw-imp-year','hw-row-import-year','ปีสำรวจ (พ.ศ.)','surveyYear',v=>Number(v)||2569,true],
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
 const searchManage=(0, host.$)('[data-hw-manage-search]');
 if(searchManage)searchManage.onclick=()=>{highwayState.searchManageRows=!highwayState.searchManageRows;(0, host.render)();(0, host.$)('[data-hw-manage-search]')?.focus({preventScroll:true});};
 (0, host.$$)('[data-hw-search-view]').forEach(button=>button.onclick=e=>{e.stopPropagation();const row=button.closest('tr'),table=button.closest('table');if(row&&table)(0, host.rowDetailDialog)(table,row);});
 (0, host.$$)('[data-hw-edit-route]').forEach(btn=>btn.onclick=()=>openHighwayRouteDialog(btn.dataset.hwEditRoute));
 (0, host.$$)('[data-hw-edit-section]').forEach(btn=>btn.onclick=()=>openHighwaySectionDialog(btn.dataset.hwEditSection));
 (0, host.$$)('[data-hw-toggle-active]').forEach(btn=>btn.onclick=()=>{
  const [kind,id,nextStr]=btn.dataset.hwToggleActive.split(':');
  toggleHighwayActiveRecord(kind,id,nextStr==='true');
 });
 (0, host.$$)('[data-hw-audit-entity]').forEach(btn=>btn.onclick=e=>{
  e.stopPropagation();
  const [kind,id]=btn.dataset.hwAuditEntity.split(':');
  openHighwayAuditDrawer(kind,id);
 });
 (0, host.$$)('[data-hw-close-audit]').forEach(el=>el.onclick=()=>{
  highwayState.auditDrawer.open=false;
  (0, host.render)();
 });
 if(highwayState.auditDrawer.open){
  const onEsc=e=>{
   if(e.key==='Escape'&&highwayState.auditDrawer.open&&!(0, host.$)('#modal')?.open&&!(0, host.$)('#hw-road-manager')?.open){
    e.preventDefault();
    highwayState.auditDrawer.open=false;
    document.removeEventListener('keydown',onEsc);
    (0, host.render)();
   }
  };
  document.addEventListener('keydown',onEsc);
 }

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
   features,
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
return { bindHighways, ensureHighwayRegistrySeed, loadAssetPavementSection, highwayState, highways, loadHighwayRegistry, openPnPublicManualDialog, rowStatus, openHighwayRouteDialog, openHighwaySectionDialog, openPnPublicCsvDialog, toggleHighwayActiveRecord };
}
