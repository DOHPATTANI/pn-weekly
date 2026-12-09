// Diff canonical PN Weekly Phase 2 segment CSV input. No I/O.
const PROFILES={
 pavement:{fields:['surface_type','width_m','geometry'],required:['surface_type'],numeric:['width_m']},
 row:{fields:['row_width_left_m','row_width_right_m','legal_reference','geometry'],required:[],numeric:['row_width_left_m','row_width_right_m']}
};
const own=(o,k)=>Object.hasOwn(o,k);
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validInt=(v,max)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max
 ||typeof v==='string'&&/^\d{1,10}$/.test(v)&&Number(v)<=max;
const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
function identity(kind,r) {
 if(!isObject(r)||typeof r.section_id!=='string'||!r.section_id.trim()||r.section_id.trim()!==r.section_id||
  !validInt(r.km_start_m,2147483647)||!validInt(r.km_end_m,2147483647)||Number(r.km_end_m)<=Number(r.km_start_m)||
  !['both','left','right'].includes(r.side))throw Error('invalid_identity');
 const n={section_id:r.section_id,km_start_m:Number(r.km_start_m),km_end_m:Number(r.km_end_m),side:r.side};
 if(kind==='pavement'){
  if(!validInt(r.survey_year,2700)||Number(r.survey_year)<1900||typeof r.lane!=='string'||!r.lane.trim()||r.lane.trim()!==r.lane) throw Error('invalid_pavement_scope');
  n.survey_year=Number(r.survey_year);n.lane=r.lane;
 }
 return n;
}
const key=i=>JSON.stringify([i.section_id,i.survey_year??null,i.side,i.lane??null,i.km_start_m,i.km_end_m]);
const group=i=>JSON.stringify([i.section_id,i.survey_year??null]);
const intersects=(a,b)=>a.km_start_m<b.km_end_m&&b.km_start_m<a.km_end_m&&
 (a.side===b.side||a.side==='both'||b.side==='both')&&
 (a.lane===b.lane||a.lane==='all'||b.lane==='all');
function fieldValue(profile, field, value, source) {
 if(value===null){
  if(profile.required.includes(field))throw Error('required_field:'+field);
  return null;
 }
 if(profile.numeric.includes(field)){
  if(typeof value!=='number'&&typeof value!=='string')throw Error('bad_numeric:'+field);
  const m=/^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(String(value));
  if(!m)throw Error('bad_numeric:'+field);
  const cents=Number(m[1])*100+Number((m[2]??'').padEnd(2,'0'));
  if(field==='width_m'&&cents===0)throw Error('bad_numeric:'+field);
  return cents/100;
 }
 if(field==='geometry'){
  if(!isObject(value)||!['LineString','MultiLineString'].includes(value.type)||!Array.isArray(value.coordinates))throw Error('bad_geometry');
  return structuredClone(value);
 }
 if(typeof value!=='string'||value.length>4000||value.includes(String.fromCharCode(0)))throw Error('bad_text:'+field);
 if(!value.trim()&&source==='csv')throw Error('ambiguous_blank:'+field);
 if(profile.required.includes(field)&&!value.trim())throw Error('required_field:'+field);
 return value;
}
/**
 * Existing rows must be complete canonical snapshots of requested active scope.
 * Incoming rows: {row_no,normalized,providedFields?}; optional blanks are missing by
 * default, not clears. Explicit null in providedFields means clear. Use the actual
 * mapped CSV cells to build providedFields: normalized null is sometimes synthesized.
 * Without providedFields, own non-null/non-blank normalized fields are present.
 * Payload carries every field consumed by the legacy exact updater to preserve absent values.
 */
export function diffPhase2Csv(kind,incoming,existing) {
 const profile=PROFILES[kind];
 if(!profile||!Array.isArray(incoming)||!Array.isArray(existing)||incoming.length>1000)throw Error('invalid_diff_input');
 const old=new Map(),byGroup=new Map(),seenGroups=new Map();
 const errors=[],rows=[];
 const add=(m,k,v)=>{const group=m.get(k);if(group)group.push(v);else m.set(k,[v]);};
 for(const r of existing){
  if(r?.is_active===false)continue;
  try{
   const id=identity(kind,r);
   if(typeof r.id!=='string'||!r.id)throw Error('missing_snapshot_id');
   const saved={id, record:r};
   add(old,key(id),saved);add(byGroup,group(id),saved);
  }catch(err){errors.push({code:'invalid_existing',detail:err.message});}
 }
 for(const [idx,r] of incoming.entries()){
  const rowNo=r?.row_no??r?.sourceIndex??idx+1;
  try{
   if(r?.errors?.length||r?.warnings?.length)throw Error('invalid_source_row');
   const n=r?.normalized??r,id=identity(kind,n);
   const inputMatches=seenGroups.get(group(id))??[];
   if(inputMatches.some(saved=>intersects(saved,id)))throw Error('incoming_overlap_or_duplicate');
   add(seenGroups,group(id),id);
   const exact=old.get(key(id))??[];
   if(exact.length>1)throw Error('multiple_existing_matches');
   const overlaps=(byGroup.get(group(id))??[]).filter(o=>key(id)!==key(o.id)&&intersects(id,o.id));
   if(overlaps.length)throw Error('existing_nonexact_overlap');
   const hasExplicit=r&&own(r,'providedFields');
   const supplied=hasExplicit?r.providedFields:profile.fields.filter(f=>own(n,f)&&n[f]!==null&&(typeof n[f]!=='string'||n[f].trim()));
   if(!Array.isArray(supplied)||new Set(supplied).size!==supplied.length||supplied.some(f=>!profile.fields.includes(f)||!own(n,f)))throw Error('invalid_provided_fields');
   const current=exact[0]?.record??null;
   const values={},original={},changes=[];
   for(const field of profile.fields){
    if(current){
     if(!own(current,field))throw Error('incomplete_snapshot:'+field);
     original[field]=fieldValue(profile,field,current[field],'database');
    }
    if(supplied.includes(field)) values[field]=fieldValue(profile,field,n[field],'csv');
    else if(current) values[field]=original[field];
    else if(profile.required.includes(field)) throw Error('required_field:'+field);
    else values[field]=null;
    if(current?stable(original[field])!==stable(values[field]):values[field]!==null){
     changes.push({field,old:current?original[field]:null,new:values[field]});
    }
   }
   if(kind==='row'&&(values.row_width_left_m===null&&values.row_width_right_m===null))throw Error('missing_row_width');
   rows.push({row_no:rowNo,status:current?(changes.length?'changed':'equal'):'new',identity:id,changes,
    expected:current?{id:current.id,fields:original,updated_at:current.updated_at??null,geometry_revision:current.geometry_revision??null}:null,
    normalized:{...id,...values}});
  }catch(err){errors.push({row_no:rowNo,code:err.message});}
 }
 const counts={equal:0,new:0,changed:0,blocked:errors.length};
 for(const r of rows)counts[r.status]++;
 return {rows,errors,counts,actionable:errors.length?[]:rows.filter(r=>r.status!=='equal')};
}
