const LIMIT=24*1024*1024, FEATURE_LIMIT=3000, VERTEX_LIMIT=250000;
const KML='http://www.opengis.net/kml/2.2';
const WGS84='GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["Degree",0.0174532925199433],AUTHORITY["EPSG","4326"]]';
const FORMATS={
 geojson:['geojson','application/geo+json'], kml:['kml','application/vnd.google-earth.kml+xml'],
 kmz:['kmz','application/vnd.google-earth.kmz'], shapefile:['zip','application/zip']
};
const ESRI_KEYS={dataset:'DATASET',route_code:'ROUTE_CODE',section_code:'CS_CODE',km_start_m:'KM_START_M',km_end_m:'KM_END_M',side:'SIDE',lane:'LANE',survey_year:'SURV_YEAR',section_name:'SEC_NAME',road_name:'ROAD_NAME',depot_name:'DEPOT_NAME'};
const idKeys=Object.entries(ESRI_KEYS);
const text=new TextEncoder(), utf8=new TextDecoder('utf-8',{fatal:true});
const validKey=k=>typeof k==='string'&&/^[a-z][a-z0-9_]{0,63}$/i.test(k)&&!['__proto__','constructor','prototype'].includes(k);
const binary=n=>{const bytes=new Uint8Array(n);return [bytes,new DataView(bytes.buffer)];};
const viewOf=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
function fail(message){throw new Error(message);}
function asBytes(input){
 const b=input instanceof Uint8Array?input:input instanceof ArrayBuffer?new Uint8Array(input):null;
 if(!b?.length||b.length>LIMIT)fail('ไฟล์ว่างหรือมีขนาดเกิน 24 MB');
 return b;
}
function checkedProperties(properties){
 if(properties==null)return {};
 if(typeof properties!=='object'||Array.isArray(properties)||Object.keys(properties).length>64)fail('ข้อมูลกำกับแนวเส้นไม่ถูกต้อง');
 const pairs=[];
 for(const [key,value] of Object.entries(properties)){
  if(!validKey(key)||!(value===null||typeof value==='boolean'||Number.isFinite(value)||(typeof value==='string'&&value.length<=512)))fail('ข้อมูลกำกับแนวเส้นไม่ถูกต้อง');
  if(['km_start_m','km_end_m'].includes(key)){
   if(value==null||value==='')continue;
   const n=typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value)?Number(value):value;
   if(!Number.isFinite(n)||n<0)fail('ช่วง กม. ในข้อมูลกำกับไม่ถูกต้อง');
   pairs.push([key,n]);
  }else{
   if(['route_code','section_code','dataset','side'].includes(key)&&value!=null&&typeof value!=='string')fail('รหัสกำกับแนวเส้นต้องเป็นข้อความ');
   pairs.push([key,value]);
  }
 }
 return Object.fromEntries(pairs);
}
function checkedCollection(fc){
 if(fc?.type!=='FeatureCollection'||fc.crs!==undefined||!Array.isArray(fc.features)||!fc.features.length||fc.features.length>FEATURE_LIMIT)fail('ต้องเป็นชุดแนวเส้น WGS84 และมีจำนวนไม่เกิน 3,000 รายการ');
 let vertices=0;
 return {type:'FeatureCollection',features:fc.features.map(f=>{
  const g=f?.geometry, multi=g?.type==='MultiLineString';
  if(f?.type!=='Feature'||(!multi&&g?.type!=='LineString')||!Array.isArray(g.coordinates)||!g.coordinates.length)fail('รองรับเฉพาะข้อมูลแนวเส้น');
  const lines=multi?g.coordinates:[g.coordinates];
  for(const line of lines){
   if(!Array.isArray(line)||line.length<2||(vertices+=line.length)>VERTEX_LIMIT)fail('จำนวนจุดแนวเส้นไม่ถูกต้องหรือเกินกำหนด');
   for(const p of line)if(!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90)fail('พิกัดแนวเส้นต้องเป็นลองจิจูดและละติจูด WGS84');
   if(!line.some(p=>p[0]!==line[0][0]||p[1]!==line[0][1]))fail('แนวเส้นต้องมีจุดที่ไม่ซ้ำกัน');
  }
  return {type:'Feature',properties:checkedProperties(f.properties),geometry:{type:g.type,coordinates:g.coordinates}};
 })};
}

const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n;});
function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=(crc>>>8)^crcTable[(crc^b)&255];return (crc^0xffffffff)>>>0;}
function storeZip(entries){
 const rows=entries.map(([name,bytes])=>({name:text.encode(name),bytes,crc:crc32(bytes)}));
 const body=rows.reduce((n,r)=>n+30+r.name.length+r.bytes.length,0), cd=rows.reduce((n,r)=>n+46+r.name.length,0);
 if(body+cd+22>LIMIT)fail('ไฟล์ส่งออกมีขนาดเกิน 24 MB');
 const [out,v]=binary(body+cd+22);
 let off=0, offCd=body;
 for(const {name,bytes,crc} of rows){
  v.setUint32(off,0x04034b50,true);v.setUint16(off+4,20,true);v.setUint16(off+6,0x800,true);v.setUint16(off+12,33,true);
  v.setUint32(off+14,crc,true);v.setUint32(off+18,bytes.length,true);v.setUint32(off+22,bytes.length,true);v.setUint16(off+26,name.length,true);
  out.set(name,off+30);out.set(bytes,off+30+name.length);
  v.setUint32(offCd,0x02014b50,true);v.setUint16(offCd+4,20,true);v.setUint16(offCd+6,20,true);v.setUint16(offCd+8,0x800,true);v.setUint16(offCd+14,33,true);
  v.setUint32(offCd+16,crc,true);v.setUint32(offCd+20,bytes.length,true);v.setUint32(offCd+24,bytes.length,true);v.setUint16(offCd+28,name.length,true);
  v.setUint32(offCd+42,off,true);out.set(name,offCd+46);
  off+=30+name.length+bytes.length;offCd+=46+name.length;
 }
 v.setUint32(offCd,0x06054b50,true);v.setUint16(offCd+8,rows.length,true);v.setUint16(offCd+10,rows.length,true);v.setUint32(offCd+12,cd,true);v.setUint32(offCd+16,body,true);
 return out;
}
async function inflateBounded(data, size){
 const output=new Uint8Array(size);
 const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
 let offset=0;
 try{
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   if(offset+value.length>size)fail('ขนาดข้อมูลใน ZIP ไม่ตรงกับส่วนหัว');
   output.set(value,offset);offset+=value.length;
  }
  if(offset!==size)fail('ขนาดข้อมูลใน ZIP ไม่ตรงกับส่วนหัว');
 }finally{await reader.cancel().catch(()=>{});}
 return output;
}
async function readZip(bytes){
 const v=viewOf(bytes), bad=()=>fail('ไฟล์ ZIP ไม่ถูกต้องหรือไม่รองรับ');
 let end=bytes.length-22;
 for(;end>=Math.max(0,bytes.length-65557);end--)if(v.getUint32(end,true)===0x06054b50&&end+22+v.getUint16(end+20,true)===bytes.length)break;
 if(end<0||bytes.length-22-end>65535||v.getUint32(end,true)!==0x06054b50||v.getUint32(end+4,true)!==0)bad();
 const count=v.getUint16(end+10,true), dir=v.getUint32(end+16,true);
 if(!count||count>48||v.getUint16(end+8,true)!==count||dir+v.getUint32(end+12,true)!==end)bad();
 let at=dir,total=0;
 const entries=new Map(), seen=new Set(), ranges=[];
 for(let i=0;i<count;i++){
  if(at+46>end||v.getUint32(at,true)!==0x02014b50)bad();
  const flags=v.getUint16(at+8,true), method=v.getUint16(at+10,true), crc=v.getUint32(at+16,true), compressed=v.getUint32(at+20,true), size=v.getUint32(at+24,true);
  const n=v.getUint16(at+28,true), offset=v.getUint32(at+42,true), next=at+46+n+v.getUint16(at+30,true)+v.getUint16(at+32,true);
  if((flags&~0x80e)||![0,8].includes(method)||next>end||!n||offset+30>dir||v.getUint16(at+34,true)!==0||v.getUint32(offset,true)!==0x04034b50)bad();
  const name=utf8.decode(bytes.subarray(at+46,at+46+n)), localN=v.getUint16(offset+26,true), start=offset+30+localN+v.getUint16(offset+28,true);
  const key=name.toLowerCase();
  if(start+compressed>dir||utf8.decode(bytes.subarray(offset+30,offset+30+localN))!==name||v.getUint16(offset+8,true)!==method||
    /[\\:\x00-\x1f]/.test(name)||name.startsWith('/')||name.split('/').some(p=>p==='..')||seen.has(key)||(total+=size)>LIMIT||
    ranges.some(([a,b])=>offset<b&&start+compressed>a))bad();
  const data=bytes.subarray(start,start+compressed);
  const decoded=method===0?data:await inflateBounded(data,size);
  if(decoded.length!==size||crc32(decoded)!==crc)bad();
  if(!key.endsWith('/'))entries.set(key,decoded);
  seen.add(key);ranges.push([offset,start+compressed]);at=next;
 }
 if(at!==end)bad();
 return entries;
}

const xml=v=>String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
function writeKml(fc){
 const line=points=>'<LineString><coordinates>'+points.map(p=>p.join(',')).join(' ')+'</coordinates></LineString>';
 return text.encode('<?xml version="1.0" encoding="UTF-8"?><kml xmlns="'+KML+'"><Document>'+fc.features.map(({geometry:g,properties:p})=>{
  const geo=g.type==='LineString'?line(g.coordinates):'<MultiGeometry>'+g.coordinates.map(line).join('')+'</MultiGeometry>';
  const data=Object.entries(p).filter(([,v])=>v!=null).map(([k,v])=>'<Data name="'+k+'"><value>'+xml(v)+'</value></Data>').join('');
  const name=p.section_name??p.road_name??p.name??p.route_code;
  return '<Placemark>'+(name==null?'':'<name>'+xml(name)+'</name>')+'<ExtendedData>'+data+'</ExtendedData>'+geo+'</Placemark>';
 }).join('')+'</Document></kml>');
}
function readKml(bytes){
 const source=utf8.decode(bytes);
 if(/<!\s*(?:DOCTYPE|ENTITY)|<\?(?!xml\s)/i.test(source))fail('ไฟล์ KML มีคำสั่ง XML ที่ไม่รองรับ');
 if(typeof DOMParser!=='function')fail('ต้องเปิด KML ในเบราว์เซอร์');
 const doc=new DOMParser().parseFromString(source,'application/xml');
 const invalid=()=>fail('ไฟล์ KML ไม่ถูกต้องหรือมีชั้นข้อมูลที่ไม่รองรับ');
 if(doc.documentElement.localName!=='kml'||doc.documentElement.namespaceURI!==KML||doc.getElementsByTagName('parsererror').length||
    doc.getElementsByTagNameNS('*','NetworkLink').length)invalid();
 const children=(e,name)=>[...e.children].filter(ch=>ch.namespaceURI===KML&&ch.localName===name);
 let vertices=0;
 function readLine(e){
  const coord=children(e,'coordinates');
  if(coord.length!==1)invalid();
  return coord[0].textContent.trim().split(/\s+/).map(pair=>{
   if(++vertices>VERTEX_LIMIT)invalid();
   const p=pair.split(',');
   if(p.length<2||p.length>3||p.some(x=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(x)))invalid();
   return p.slice(0,2).map(Number);
  });
 }
 const placemarks=[...doc.getElementsByTagNameNS(KML,'Placemark')];
 if(!placemarks.length||placemarks.length>FEATURE_LIMIT)invalid();
 return {type:'FeatureCollection',features:placemarks.map(pm=>{
  const single=children(pm,'LineString'),groups=children(pm,'MultiGeometry');
  if(single.length+groups.length!==1||children(pm,'Point').length||children(pm,'Polygon').length)invalid();
  const group=groups[0], lines=group?children(group,'LineString'):single;
  if(!lines.length||(group&&group.children.length!==lines.length))invalid();
  const input=new Map();
  for(const ext of children(pm,'ExtendedData')){
   const add=(k,value)=>{if(!validKey(k)||input.has(k))invalid();input.set(k,value);};
   for(const d of children(ext,'Data'))add(d.getAttribute('name'),children(d,'value')[0]?.textContent??'');
   for(const schema of children(ext,'SchemaData'))for(const d of children(schema,'SimpleData'))add(d.getAttribute('name'),d.textContent);
  }
  if(!children(pm,'ExtendedData').length&&children(pm,'name')[0]?.textContent)input.set('name',children(pm,'name')[0].textContent);
  return {type:'Feature',properties:Object.fromEntries(input),geometry:group?{type:'MultiLineString',coordinates:lines.map(readLine)}:{type:'LineString',coordinates:readLine(lines[0])}};
 })};
}

function writeShapefile(fc){
 const records=fc.features.map(({geometry:g})=>{
  const lines=g.type==='LineString'?[g.coordinates]:g.coordinates;
  const points=lines.flat();
  const bbox=[Infinity,Infinity,-Infinity,-Infinity];
  for(const [x,y] of points){bbox[0]=Math.min(bbox[0],x);bbox[1]=Math.min(bbox[1],y);bbox[2]=Math.max(bbox[2],x);bbox[3]=Math.max(bbox[3],y);}
  return {lines,points,bbox,bytes:44+lines.length*4+points.length*16};
 });
 const all=[Infinity,Infinity,-Infinity,-Infinity];
 for(const {bbox} of records)for(let j=0;j<4;j++)all[j]=(j<2?Math.min:Math.max)(all[j],bbox[j]);
 const box=(v,off,bb)=>bb.forEach((value,j)=>v.setFloat64(off+8*j,value,true));
 function header(size){
  const [bytes,v]=binary(size);v.setInt32(0,9994);v.setInt32(24,size/2);v.setInt32(28,1000,true);v.setInt32(32,3,true);box(v,36,all);
  return [bytes,v];
 }
 const [shp,sv]=header(100+records.reduce((n,r)=>n+8+r.bytes,0)),[shx,xv]=header(100+8*records.length);
 let cursor=100;
 records.forEach(({lines,points,bbox,bytes},i)=>{
  xv.setInt32(100+8*i,cursor/2);xv.setInt32(104+8*i,bytes/2);
  sv.setInt32(cursor,i+1);sv.setInt32(cursor+4,bytes/2);
  const off=cursor+8;
  sv.setInt32(off,3,true);box(sv,off+4,bbox);sv.setInt32(off+36,lines.length,true);sv.setInt32(off+40,points.length,true);
  let index=0;
  lines.forEach((line,j)=>{sv.setInt32(off+44+4*j,index,true);index+=line.length;});
  const pts=off+44+4*lines.length;
  points.forEach(([x,y],j)=>{sv.setFloat64(pts+j*16,x,true);sv.setFloat64(pts+j*16+8,y,true);});
  cursor+=bytes+8;
 });
 const keys=[...new Set(fc.features.flatMap(f=>Object.keys(f.properties)))];
 if(keys.length>64)fail('จำนวนคอลัมน์ Shapefile เกิน 64 คอลัมน์');
 const physical=keys.map((k,i)=>Object.hasOwn(ESRI_KEYS,k)?ESRI_KEYS[k]:'ATTR'+(i+1));
 const properties=Object.fromEntries(keys.map((k,i)=>[physical[i],k]));
 const cells=fc.features.map(f=>keys.map(k=>f.properties[k]==null?new Uint8Array():text.encode(String(f.properties[k]))));
 const sizes=keys.map((_,i)=>cells.reduce((n,row)=>Math.max(n,row[i].length),1));
 if(sizes.some(n=>n>254))fail('ข้อมูลบางคอลัมน์ยาวเกินขนาด Shapefile; ใช้ GeoJSON หรือ KML แทน');
 const head=33+32*keys.length, recordSize=1+sizes.reduce((a,b)=>a+b,0), length=head+recordSize*cells.length+1;
 if(length+shp.length+shx.length>LIMIT)fail('ไฟล์ Shapefile มีขนาดเกิน 24 MB');
 const [dbf,dv]=binary(length);
 dbf[0]=3;dbf[1]=100;dbf[2]=1;dbf[3]=1;
 dv.setUint32(4,cells.length,true);dv.setUint16(8,head,true);dv.setUint16(10,recordSize,true);
 physical.forEach((key,i)=>{const off=32+32*i;dbf.set(text.encode(key),off);dbf[off+11]=67;dbf[off+16]=sizes[i];});
 dbf[head-1]=13;dbf.fill(32,head,length-1);dbf[length-1]=26;
 cells.forEach((row,i)=>{let at=head+1+i*recordSize;row.forEach((v,j)=>{dbf.set(v,at);at+=sizes[j];});});
 return storeZip([['lines.shp',shp],['lines.shx',shx],['lines.dbf',dbf],['lines.prj',text.encode(WGS84)],['lines.cpg',text.encode('UTF-8')],['lines.pn-fields.json',text.encode(JSON.stringify(properties))]]);
}
function checkShapeStreams(shp,shx,dbf){
 const bad=()=>fail('โครงสร้างไฟล์ .shp/.shx/.dbf ไม่ถูกต้องหรือเกินขนาดที่รองรับ');
 const supported=new Set([3,13,23]);
 for(const file of [shp,shx]){
  if(file.length<100)bad();
  const v=viewOf(file);
  if(v.getInt32(0)!==9994||v.getInt32(24)*2!==file.length||v.getInt32(28,true)!==1000||!supported.has(v.getInt32(32,true)))bad();
 }
 const sv=viewOf(shp),xv=viewOf(shx),dv=viewOf(dbf);
 let total=0,count=0,off=100;
 while(off<shp.length){
  if(++count>FEATURE_LIMIT||off+52>shp.length)bad();
  const recordSize=sv.getInt32(off+4)*2, body=off+8, type=sv.getInt32(body,true);
  if(!supported.has(type)||type!==sv.getInt32(32,true)||recordSize<44||body+recordSize>shp.length)bad();
  const index=100+(count-1)*8;
  if(index+8>shx.length||xv.getInt32(index)*2!==off||xv.getInt32(index+4)*2!==recordSize||xv.getInt32(32,true)!==type)bad();
  const parts=sv.getInt32(body+36,true),points=sv.getInt32(body+40,true);
  if(parts<1||points<2||parts>points||(total+=points)>VERTEX_LIMIT||44+parts*4+points*16>recordSize)bad();
  let previous=0;
  for(let j=0;j<parts;j++){
   const value=sv.getInt32(body+44+j*4,true);
   if(j===0?value!==0:value<previous+2||value>points-2)bad();
   previous=value;
  }
  off=body+recordSize;
 }
 if(!count||off!==shp.length||shx.length!==100+count*8||dbf.length<33||dv.getUint32(4,true)!==count)bad();
 const header=dv.getUint16(8,true), size=dv.getUint16(10,true);
 if(header<33||(header-33)%32||header>dbf.length||header>2081||dbf[header-1]!==13||header+count*size>dbf.length)bad();
 const keys=new Set();
 let widths=1;
 for(let i=32;i<header-1;i+=32){
  const key=utf8.decode(dbf.subarray(i,i+11)).replace(/\u0000.*$/,'').trim().toLowerCase();
  if(!validKey(key)||keys.has(key)||dbf[i+16]===0)bad();
  keys.add(key);widths+=dbf[i+16];
 }
 if(widths!==size)bad();
}
async function readShapefile(entries){
 const shapes=[...entries.keys()].filter(name=>name.endsWith('.shp')&&!name.startsWith('__macosx/'));
 if(shapes.length!==1)fail('ZIP ต้องมี Shapefile แนวเส้นเพียงชุดเดียว');
 const stem=shapes[0].slice(0,-4);
 const [shp,shx,dbf,prj,cpg]=['shp','shx','dbf','prj','cpg'].map(ext=>entries.get(stem+'.'+ext));
 if(!shp||!shx||!dbf||!prj)fail('ZIP ต้องมี .shp, .shx, .dbf และ .prj ของชุดเดียวกัน');
 checkShapeStreams(shp,shx,dbf);
 const crs=utf8.decode(prj).trim();
 if(!/^GEOGCS\s*\[/i.test(crs)||!/WGS[_ ](?:19)?84|D_WGS_1984/i.test(crs))fail('ต้องระบุระบบพิกัด WGS84 ในไฟล์ .prj');
 const mapping=new Map(idKeys.map(([k,v])=>[v.toLowerCase(),k]));
 const extra=entries.get(stem+'.pn-fields.json');
 if(extra){
  const parsed=JSON.parse(utf8.decode(extra));
  if(!parsed||Array.isArray(parsed)||typeof parsed!=='object'||Object.entries(parsed).length>64)fail('ไฟล์กำกับคอลัมน์ Shapefile ไม่ถูกต้อง');
  for(const [k,v] of Object.entries(parsed)){
   const key=k.toLowerCase();
   if(!validKey(key)||!validKey(v)||(mapping.has(key)&&mapping.get(key)!==v))fail('ไฟล์กำกับคอลัมน์ Shapefile ไม่ถูกต้อง');
   mapping.set(key,v);
  }
  if(new Set(mapping.values()).size!==mapping.size)fail('พบชื่อคอลัมน์ Shapefile ซ้ำ');
 }
 // Reuse the existing PN reader on an already bounded, verified single dataset.
 const bounded=storeZip([['lines.shp',shp],['lines.shx',shx],['lines.dbf',dbf],['lines.prj',prj],...(cpg?[['lines.cpg',cpg]]:[])]);
 const parse=globalThis.__PN_HIGHWAY_IMPORT__?.parseShapefileZip??(await import('./highway-import.js')).parseShapefileZip;
 const result=await parse(bounded);
 if(!result.crs||result.errors.length||result.records.some(r=>!r.geometry||r.geometryErrors.length))fail('Shapefile ต้องเป็นแนวเส้นที่ถูกต้องในระบบพิกัด WGS84');
 const aliases={road_code:'route_code',code:'section_code',section_co:'section_code',section_na:'section_name',km_start:'km_start_m',km_end:'km_end_m'};
 return {type:'FeatureCollection',features:result.records.map(r=>{
  const pairs=new Map();
  for(const [k,v] of Object.entries(r.raw)){
   if(v==='')continue;
   const key=k.toLowerCase(), mapped=mapping.get(key)??(Object.hasOwn(aliases,key)?aliases[key]:key);
   const value=key==='km_start'?r.km_start_m:key==='km_end'?r.km_end_m:v;
   if(pairs.has(mapped)&&pairs.get(mapped)!==value)fail('ไฟล์มีข้อมูลกำกับที่ขัดกัน');
   pairs.set(mapped,value);
  }
  return {type:'Feature',properties:Object.fromEntries(pairs),geometry:r.geometry};
 })};
}

/** Shared file codec only; callers validate the actual selected dataset and business identity before any write. */
export function exportHighwayGis(format, featureCollection){
 if(!Object.hasOwn(FORMATS,format))fail('ไม่รองรับชนิดไฟล์ที่เลือก');
 const [extension,mimeType]=FORMATS[format], fc=checkedCollection(featureCollection);
 const bytes=format==='geojson'?text.encode(JSON.stringify(fc)):format==='kml'?writeKml(fc):
  format==='kmz'?storeZip([['doc.kml',writeKml(fc)]]):writeShapefile(fc);
 asBytes(bytes);
 return {bytes,extension,mimeType};
}
export async function importHighwayGis(format,input){
 if(!Object.hasOwn(FORMATS,format))fail('ไม่รองรับชนิดไฟล์ที่เลือก');
 const bytes=asBytes(input);
 if(format==='geojson')return checkedCollection(JSON.parse(utf8.decode(bytes)));
 if(format==='kml')return checkedCollection(readKml(bytes));
 const entries=await readZip(bytes);
 if(format==='shapefile')return checkedCollection(await readShapefile(entries));
 const paths=[...entries.keys()].filter(name=>name.endsWith('.kml')&&!name.startsWith('__macosx/'));
 if(paths.length!==1)fail('KMZ ต้องมีไฟล์ KML เพียงชุดเดียว');
 return checkedCollection(readKml(entries.get(paths[0])));
}
// Export projections use the user's table and exact recorded source, never the map fallback overlay.
const pnGisDatasetLabels = Object.freeze({
 routes:'ทะเบียนสายทาง',sections:'ตอนควบคุม',pavement:'บัญชีผิวทาง',row:'บัญชีเขตทาง'
});
const pnGisValue=(row,camel,snake)=>row?.[camel]??row?.[snake];
const pnGisNumber=value=>value==null||String(value).trim()===''||!Number.isFinite(Number(value))?null:Number(value);
const pnGisText=value=>String(value??'').trim().slice(0,160);
const pnGisStation=(row,which)=>pnGisNumber(which==='start'?pnGisValue(row,'kmStartM','km_start_m'):pnGisValue(row,'kmEndM','km_end_m'));
const pnGisScope=(row,owner)=>pnGisStation(owner,'start')!==null&&pnGisStation(owner,'end')>pnGisStation(owner,'start')&&
 pnGisStation(row,'start')===pnGisStation(owner,'start')&&pnGisStation(row,'end')===pnGisStation(owner,'end');
const pnGisReal=row=>row&&!row.isReadOnlySample&&!/^synthetic/.test(pnGisValue(row,'sourceSystem','source_system')??'');
const pnGisId=(row,key)=>String(row?.[key]??'');
const pnGisSide=value=>['left','right','both'].includes(value)?value:null;
function pnGisParts(geometry){
 const lines=geometry?.type==='LineString'?[geometry.coordinates]:geometry?.type==='MultiLineString'?geometry.coordinates:null;
 if(!Array.isArray(lines)||!lines.length||!lines.every(line=>Array.isArray(line)&&line.length>=2&&line.every(p=>
  Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90)&&line.some(p=>p[0]!==line[0][0]||p[1]!==line[0][1])))return null;
 return lines;
}
function pnGisIndex(rows,key){
 const dest=new Map();
 if(!Array.isArray(rows))return dest;
 for(const item of rows)if(pnGisId(item,key)){
  const id=pnGisId(item,key), existing=dest.get(id);
  if(existing)existing.push(item);else dest.set(id,[item]);
 }
 return dest;
}
function pnGisExactLines(candidates,owner,sectionId){
 const accepted=(candidates??[]).filter(row=>pnGisId(row,'section_id')===sectionId&&pnGisScope(row,owner)&&pnGisSide(row.side)&&pnGisParts(row.geometry));
 const sides=new Set(accepted.map(row=>row.side));
 if(!accepted.length||sides.size!==accepted.length||(sides.has('both')&&sides.size!==1))return [];
 return accepted;
}
function pnGisFeature(properties,geometry){
 return {type:'Feature',properties,geometry};
}
function pnGisSectionLabel(row){
 return [pnGisValue(row,'routeCode','route_code'),pnGisValue(row,'sectionCode','section_code'),pnGisValue(row,'sectionName','section_name')].map(pnGisText).filter(Boolean).join(' ');
}
function pnGisRouteLabel(row){
 return [pnGisValue(row,'routeCode','route_code'),pnGisValue(row,'officialName','official_name')].map(pnGisText).filter(Boolean).join(' ');
}
const pnGisKmLabel=value=>{
 if(value==null)return '';
 const [metres,decimal]=String(+(value%1000).toFixed(2)).split('.');
 return Math.floor(value/1000)+'+'+metres.padStart(3,'0')+(decimal?'.'+decimal:'');
};
const pnGisKnown=(row,key)=>pnGisText(pnGisValue(row,key.replace(/_([a-z])/g,(_,c)=>c.toUpperCase()),key));

export function buildHighwayGisExport({dataset,rows,registry,operationalSource,depotId,selectedId}){
 const label=pnGisDatasetLabels[dataset];
 if(!label)throw Error('ไม่รองรับตารางนี้');
 const sectionLines=pnGisIndex(operationalSource?.section_lines,'section_id');
 const pavementLines=pnGisIndex(operationalSource?.pavement_lines,'segment_id');
 const sections=(registry?.sections??[]).filter(pnGisReal);
 const sectionsByRoute=new Map();
 for(const section of sections){
  const routeId=String(pnGisValue(section,'routeId','route_id')??'');
  if((section.isActive??section.is_active)!==false&&routeId){
   const group=sectionsByRoute.get(routeId);
   if(group)group.push(section);else sectionsByRoute.set(routeId,[section]);
  }
 }
 const depotNames=new Map((registry?.depots??[]).map(item=>[String(item.id),pnGisText(item.name)]));
 const sectionById=new Map(sections.map(row=>[String(row.id),row]));
 const matched=(rows??[]).filter(row=>pnGisReal(row)&&(!selectedId||String(row.id)===selectedId));
 const features=[];
 let exportable=0,partial=0,missingSections=0;
 for(const row of matched){
  const id=String(row.id),route_code=pnGisKnown(row,'route_code');
  if(!route_code)continue;
  if(dataset==='routes'){
   const linked=sectionsByRoute.get(id)??[];
   const lines=linked.map(sec=>pnGisExactLines(sectionLines.get(String(sec.id)),sec,String(sec.id)));
   const missing=lines.filter(pieces=>!pieces.length).length;
   missingSections+=missing;
   if(missing&&missing!==linked.length)partial++;
   const routeProps={dataset,route_code,official_name:pnGisKnown(row,'official_name'),section_count:linked.length,is_active:(row.isActive??row.is_active)!==false};
   // Whole-route export preserves exact section business identity and uses disjoint features, not a synthetic connector.
   for(let i=0;i<linked.length;i++)for(const piece of lines[i]){
    const sec=linked[i];
    features.push(pnGisFeature({...routeProps,section_code:pnGisKnown(sec,'section_code'),km_start_m:pnGisStation(sec,'start'),km_end_m:pnGisStation(sec,'end'),side:piece.side},piece.geometry));
   }
   if(lines.some(pieces=>pieces.length))exportable++;
   continue;
  }
  const sectionId=dataset==='sections'?id:String(pnGisValue(row,'sectionId','section_id')??'');
  const section=sectionById.get(sectionId);
  const section_code=pnGisKnown(row,'section_code');
  const km_start_m=pnGisStation(row,'start'),km_end_m=pnGisStation(row,'end');
  if(!section||!section_code||km_start_m==null||!(km_end_m>km_start_m))continue;
  const identity={dataset,route_code,section_code,km_start_m,km_end_m,distance_km:+((km_end_m-km_start_m)/1000).toFixed(5)};
  if(dataset==='row'){
   if(!pnGisSide(row.side)||!pnGisParts(row.recordedGeometry))continue;
   features.push(pnGisFeature({...identity,side:row.side,row_width_left_m:pnGisNumber(row.rowWidthLeftM),
    row_width_right_m:pnGisNumber(row.rowWidthRightM),row_width_m:pnGisNumber(row.totalRowWidthM)},row.recordedGeometry));
   exportable++;
   continue;
  }
  const pavementSide=dataset==='pavement'?pnGisSide(row.side):null;
  const candidates=(dataset==='sections'?sectionLines:pavementLines).get(id);
  const pieces=pnGisExactLines(pavementSide&&pavementSide!=='both'?candidates?.filter(item=>item.side===pavementSide):candidates,row,sectionId);
  if(!pieces.length)continue;
  const properties=dataset==='sections'?{
   section_name:pnGisKnown(row,'section_name'),depot_name:depotNames.get(String(section.depot_id??''))??'',is_active:(row.isActive??row.is_active)!==false
  }:{
   surface_type:pnGisKnown(row,'surface_type'),road_type:pnGisKnown(row,'road_type'),
   survey_year:pnGisNumber(pnGisValue(row,'surveyYear','survey_year')),lane:pnGisText(row.lane),
   lanes_total:pnGisNumber(row.lanesTotal),lanes_left:pnGisNumber(row.lanesLeft),lanes_right:pnGisNumber(row.lanesRight),
   tambon_name:pnGisText(row.tambonName??row.subdistrict),amphoe_name:pnGisText(row.amphoeName??row.district),
   province_name:pnGisText(row.provinceName??row.province)
  };
  exportable++;
  for(const piece of pieces)features.push(pnGisFeature({...identity,...properties,side:piece.side},piece.geometry));
 }
 const one=matched.length===1?matched[0]:null;
 const depot=depotNames.get(String(depotId??''));
 const routeCodes=new Set(matched.map(row=>pnGisKnown(row,'route_code')).filter(Boolean));
 const matchedRoute=routeCodes.size===1?(registry?.routes??[]).filter(route=>routeCodes.has(pnGisKnown(route,'route_code'))):[];
 const routeScope=matchedRoute.length===1?pnGisRouteLabel(matchedRoute[0]):'';
 const name=one?(dataset==='routes'?pnGisRouteLabel(one):[pnGisSectionLabel(one),
  dataset==='sections'?'':[pnGisKmLabel(pnGisStation(one,'start')),pnGisKmLabel(pnGisStation(one,'end'))].filter(Boolean).join('-')
 ].filter(Boolean).join(' ')):depot?'หมวดทางหลวง'+depot+(routeScope?' '+routeScope:''):routeScope||'ตามตัวกรอง';
 return {label,name,matched:matched.length,exportable,missing:matched.length-exportable,partial,missingSections,
  collection:{type:'FeatureCollection',features}};
}

export function highwayGisFilename(label,name,extension,now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',
  month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now).map(({type,value})=>[type,value]));
 const stem=([label,name].filter(Boolean).join('_').replace(/[\u0000-\u001f\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim()).slice(0,124).replace(/[. ]+$/g,'');
 return stem+'_'+parts.year+'-'+parts.month+'-'+parts.day+'_'+parts.hour+parts.minute+parts.second+'.'+extension;
}
