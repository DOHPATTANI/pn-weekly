// Pure owner-only Phase2 manual patch helpers.
const schema={"pavement":{"surface_type":["ชนิดผิวทาง","required",200,true],"width_m":["ความกว้างผิวทาง","positive",2,true],"lanes_left":["ช่องซ้าย","int",0],"lanes_right":["ช่องขวา","int",0],"median_type":["ประเภทเกาะกลาง","text",300],"median_width_m":["ความกว้างเกาะกลาง","num",3],"road_type":["ประเภททาง","text",300],"road_form":["ลักษณะทาง","text",300],"mission":["ภารกิจ","text",300],"eq":["Eq","text",300],"tambon_name":["ตำบล","text",300],"amphoe_name":["อำเภอ","text",300],"province_name":["จังหวัด","text",300],"source_status":["สถานะต้นฉบับ","text",300],"note":["หมายเหตุ","text",1000]},"row":{"row_width_left_m":["ความกว้างเขตทางซ้าย","num",2,true],"row_width_right_m":["ความกว้างเขตทางขวา","num",2,true],"legal_reference":["เอกสารอ้างอิง","text",500,true],"source_status":["สถานะต้นฉบับ","text",300],"note":["หมายเหตุ","text",1000]}};
const own=(o,k)=>Object.hasOwn(o,k), plain=v=>v&&Object.getPrototypeOf(v)===Object.prototype;
export const manualSchema=kind=>own(schema,kind)?schema[kind]:null;
export function readManualPhase2(kind,row){
 const specs=manualSchema(kind);
 if(!specs||!plain(row?.roadnet_source))throw Error('manual_schema_unavailable');
 return {segmentId:row.id,kmStartM:row.km_start_m,kmEndM:row.km_end_m,side:row.side,values:Object.fromEntries(
  Object.entries(specs).map(([key,[label,kind,,core]])=>[key,{label,kind,value:(core?row[key]:row.roadnet_source[key])??null}]))};
}
export function planManualPhase2(kind,row,patch){
 const before=readManualPhase2(kind,row),specs=manualSchema(kind);
 if(!plain(patch)||!Object.keys(patch).length)throw Error('missing_manual_patch');
 const changes=[],checked={},expected={};
 for(const [key,raw] of Object.entries(patch)){
  if(!own(specs,key))throw Error('invalid_manual_key');
  const [label,t,p]=specs[key];let v=raw,o=before.values[key].value;
  if(raw===null){if(t==='required')throw Error('required_field');}
  else if(t==='text'||t==='required'){
   if(typeof raw!=='string'||!raw.trim()||raw.length>p||/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(raw))throw Error('invalid_text');
   v=raw.trim().normalize('NFC');
  }else{
   if(typeof raw!=='number'&&typeof raw!=='string')throw Error('invalid_number');
   const re=t==='int'?/^\d{1,2}$/:new RegExp('^\\d{1,6}(\\.\\d{1,'+p+'})?$');
   if(!re.test(String(raw))||(t==='positive'&&+raw<=0))throw Error('invalid_number');
   v=+raw;
  }
  if(o!==null&&!['text','required'].includes(t))o=+o;
  if(Object.is(o,v))continue;
  checked[key]=v;expected[key]=o;changes.push({field:key,label,before:o,after:v});
 }
 if(kind==='row'&&['row_width_left_m','row_width_right_m'].every(k=>(own(checked,k)?checked[k]:row[k])==null))throw Error('missing_row_width');
 return {changes,plan:{manual:true,segment_id:row.id,updated_at:row.updated_at,geometry_revision:row.geometry_revision,expected,patch:checked}};
}
