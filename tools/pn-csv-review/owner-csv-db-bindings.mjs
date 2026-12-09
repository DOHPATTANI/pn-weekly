import { PN_PAVEMENT_FORM_PROFILE, PN_PAVEMENT_FORM_FIELDS, pnValidatePavementForm, pnPavementDistances } from '../../src/pavement-roadnet-form.js';
// Expects a private database adapter behind the independently authorized owner transport.
import {parseRowCsv,tokenizeCsv,normalizeImportBatch} from '../../src/highway-import.js';
import {summarizeCsvProjection} from './csv-projection-notice.mjs';
import {manualSchema,readManualPhase2,planManualPhase2} from './manual-phase2.mjs';
import {diffPhase2Csv} from './phase2-diff.mjs';
import {mapCsvDiffForReview} from './csv-review-session.mjs';
const workspace='00000000-0000-0000-0000-000000000001';
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
const nonce=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const labels={surface_type:'ชนิดผิวทาง',width_m:'ความกว้าง (ม.)',row_width_left_m:'เขตทางซ้าย (ม.)',row_width_right_m:'เขตทางขวา (ม.)',legal_reference:'เอกสารอ้างอิง',geometry:'แนวเส้น'};
export function createPnCsvDbBindings({db,projectRef}){
 if(typeof db?.query!=='function'||!projectRef)throw Error('missing_private_database');
 const fetchDocs=async(sql,params)=>(await db.query(sql,params)).rows.map(x=>x.doc);
 const scoped=given=>{if(given!==projectRef)throw Error('project_mismatch');};
 const parseBlocked=reason=>({publicRows:[{status:'conflict',label:'ไฟล์ CSV',reason}],actionable:false});
 const archiveProfiles={
  pavement:{form:'roadnet-pavement-remove-v1',label:'บัญชีผิวทาง'},
  row:{form:'roadnet-row-remove-v1',label:'เขตทาง'}
 };
 async function buildArchiveReview(dataset,section,row,patch){
  const profile=archiveProfiles[dataset];
  if(!profile||!row||!patch||Object.keys(patch).length!==1||!patch.expected||
   Object.keys(patch.expected).length!==2||patch.expected.updated_at!==row.updated_at||
   patch.expected.geometry_revision!==row.geometry_revision)return parseBlocked('ข้อมูลเปลี่ยนแล้ว กรุณาเปิดรายการใหม่ก่อนลบ');
  const plan={manual:true,form:profile.form,segment_id:row.id,expected:{updated_at:row.updated_at,geometry_revision:row.geometry_revision},fields:{}};
  return {publicRows:[{status:'changed',label:'นำออกจาก'+profile.label+' · '+section.route_code+' '+section.section_code+' · '+row.km_start_m+'–'+row.km_end_m+' ม.',
   changes:[{field:'is_active',label:'การแสดงรายการ',before:'แสดงในบัญชีและแผนที่',after:'นำออกจากรายการที่ใช้งาน เก็บข้อมูลและประวัติเดิมไว้'}]}],actionable:true,
   confirmedPlan:{kind:dataset,sectionId:section.id,fileName:'manual-'+dataset+'-remove',fileHash:await hash(JSON.stringify(plan)),rows:[plan]}};
 }
 return {
  async buildReview(actor,input){
   scoped(actor.projectRef);
   if(input.kind==='manual'&&input.dataset==='row'&&['form-load','form-remove'].includes(input.action)){
    const {sectionId,segmentId}=input;
    if(typeof sectionId!=='string'||!sectionId||sectionId.length>200||
     typeof segmentId!=='string'||!segmentId||segmentId.length>200)return parseBlocked('กรุณาเลือกช่วงเขตทาง');
    const sections=await fetchDocs("select to_jsonb(s)||jsonb_build_object('route_code',r.route_code) doc from public.doh_highway_control_sections s join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id where s.workspace_id=$1 and s.id=$2 and s.is_active and r.is_active and r.network_owner_code='DOH'",[workspace,sectionId]);
    if(sections.length!==1)return parseBlocked('ไม่พบตอนควบคุมที่เปิดใช้งาน');
    const docs=await fetchDocs('select to_jsonb(t) doc from public.doh_highway_row_segments t where workspace_id=$1 and section_id=$2',[workspace,sectionId]);
    const matches=docs.filter(row=>row.id===segmentId&&row.section_id===sectionId&&row.is_active===true);
    if(matches.length!==1)return parseBlocked('ไม่พบช่วงเขตทางในตอนควบคุมที่เลือก');
    const row=matches[0];
    if(input.action==='form-remove')return buildArchiveReview('row',sections[0],row,input.patch);
    return {manualRecord:{segmentId,sectionId,expected:{updated_at:row.updated_at,geometry_revision:row.geometry_revision}},publicRows:[],actionable:false};
   }
   if(input.kind==='manual'&&['form-load','form-review','form-remove'].includes(input.action)){
    const {dataset, sectionId, segmentId, action}=input;
    if(dataset!=='pavement'||typeof sectionId!=='string'||!sectionId||sectionId.length>200||
     typeof segmentId!=='string'||segmentId.length>200)return parseBlocked('กรุณาเลือกตอนควบคุม');
    const sections=await fetchDocs("select to_jsonb(s)||jsonb_build_object('route_code',r.route_code) doc from public.doh_highway_control_sections s join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id where s.workspace_id=$1 and s.id=$2 and s.is_active and r.is_active and r.network_owner_code='DOH'",[workspace,sectionId]);
    if(sections.length!==1)return parseBlocked('ไม่พบตอนควบคุมที่เปิดใช้งาน');
    const section=sections[0];
    const docs=segmentId||action==='form-review'?await fetchDocs("select to_jsonb(t)||jsonb_build_object('roadnet_source',pn_csv_review_draft.pavement_form_source(to_jsonb(t))) doc from public.doh_highway_pavement_segments t where t.workspace_id=$1 and t.section_id=$2 and t.is_active",[workspace,sectionId]):[];
    const existing=segmentId?docs.find(row=>row.id===segmentId&&row.section_id===sectionId&&row.is_active):null;
    if(segmentId&&!existing)return parseBlocked('ไม่พบช่วงทางในตอนควบคุมที่เลือก');
    const expected=existing?{updated_at:existing.updated_at,geometry_revision:existing.geometry_revision}:null;
    const core=new Set(['km_start_m','km_end_m','survey_year','surface_type','width_m']);
    const metadata=existing?.roadnet_source??{};
    const values=Object.fromEntries(PN_PAVEMENT_FORM_FIELDS.map(([key])=>[key,(core.has(key)?existing?.[key]:metadata[key])??null]));
    values.lane_details=Array.isArray(metadata.lane_details)?metadata.lane_details:[];
    const record={segmentId,sectionId,expected,fields:values,bounds:{km_start_m:section.km_start_m,km_end_m:section.km_end_m},preserveGeometry:Boolean(existing?.geometry)};
    if(action==='form-load')return {manualRecord:record,publicRows:[],actionable:false};
    if(action==='form-remove')return buildArchiveReview('pavement',section,existing,input.patch);

    if(!input.patch||Object.keys(input.patch).length!==2||!Object.hasOwn(input.patch,'values')||
     !Object.hasOwn(input.patch,'expected')||(expected===null?input.patch.expected!==null:
     input.patch.expected?.updated_at!==expected.updated_at||input.patch.expected?.geometry_revision!==expected.geometry_revision))
     return parseBlocked('ข้อมูลเปลี่ยนหลังเปิดฟอร์ม กรุณาโหลดล่าสุดก่อนแก้ไข');
    try{
     const fields=pnValidatePavementForm(input.patch.values,section);
     if(existing?.geometry&&(fields.km_start_m!==existing.km_start_m||fields.km_end_m!==existing.km_end_m))
      return parseBlocked('ช่วงนี้มีแนวเส้นที่บันทึกไว้ จึงยังเปลี่ยนช่วง กม. ในฟอร์มนี้ไม่ได้');
     const side=existing?.side??'both',lane=existing?.lane??'all';
     if(docs.some(row=>row.id!==segmentId&&Number(row.survey_year)===fields.survey_year&&Number(row.km_start_m)<fields.km_end_m&&fields.km_start_m<Number(row.km_end_m)&&
      (row.side===side||[row.side,side].includes('both'))&&(row.lane===lane||[row.lane,lane].includes('all'))))
      return parseBlocked('ช่วง กม. ซ้อนกับรายการในปีสำรวจเดียวกัน');
     const plan={manual:true,form:PN_PAVEMENT_FORM_PROFILE,segment_id:segmentId||null,expected,fields};
     const compare=(v)=>v==null?'':typeof v==='object'?JSON.stringify(v):String(v);
     const changes=PN_PAVEMENT_FORM_FIELDS.map(([key,label])=>({field:key,label,before:values[key],after:fields[key]}))
      .filter(item=>compare(item.before)!==compare(item.after));
     if(JSON.stringify(values.lane_details)!==JSON.stringify(fields.lane_details))changes.push({field:'lane_details',label:'รายละเอียดช่องจราจร',before:values.lane_details.length+' ช่อง',after:fields.lane_details.length+' ช่อง'});
     const distance=pnPavementDistances(fields.km_start_m,fields.km_end_m,fields.lanes_left,fields.lanes_right);
     return {manualRecord:record,publicRows:[{status:changes.length?(segmentId?'changed':'new'):'unchanged',label:`กม. ${fields.km_start_m} – ${fields.km_end_m} · ${distance.distanceKm.toFixed(3)} กม.`,changes}],actionable:changes.length>0,
      confirmedPlan:{kind:'pavement',sectionId,fileName:'manual-pavement-form',fileHash:await hash(JSON.stringify(plan)),rows:[plan]}};
    }catch(err){return parseBlocked(err.message);}
   }
   if(input.kind==='manual'){
    const {dataset,sectionId,segmentId,action}=input;
    if(!manualSchema(dataset)||!['load','review'].includes(action)||typeof sectionId!=='string'||!sectionId||sectionId.length>200||
    typeof segmentId!=='string'||!segmentId||segmentId.length>200)return parseBlocked('กรุณาเลือกช่วงทางในทะเบียน');
    const section=await fetchDocs("select to_jsonb(s)||jsonb_build_object('route_code',r.route_code) doc from public.doh_highway_control_sections s join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id where s.workspace_id=$1 and s.id=$2 and s.is_active and r.is_active and r.network_owner_code='DOH'",[workspace,sectionId]);
    if(section.length!==1)return parseBlocked('ไม่พบตอนควบคุมที่เปิดใช้งาน');
    const table=dataset==='row'?'doh_highway_row_segments':'doh_highway_pavement_segments';
    const extras=dataset==='row'?'row_source':'pavement_source';
    const docs=await fetchDocs("select to_jsonb(t)||jsonb_build_object('roadnet_source',coalesce(m.source,'{}'::jsonb)) doc from public."+table+
     " t left join pn_csv_review_draft."+extras+" m on m.segment_id=t.id where t.workspace_id=$1 and t.section_id=$2 and t.is_active",[workspace,sectionId]);
    const hits=docs.filter(r=>r?.section_id===sectionId&&r.id===segmentId&&r.is_active);
    if(hits.length!==1)return parseBlocked('ไม่พบช่วงทางในตอนควบคุมที่เลือก');
    try{
     const record=readManualPhase2(dataset,hits[0]);
     if(action==='load')return {manualRecord:record,publicRows:[],actionable:false};
     const result=planManualPhase2(dataset,hits[0],input.patch);
     return {manualRecord:record,publicRows:[{status:result.changes.length?'changed':'unchanged',
      label:'ช่วง '+record.kmStartM+'–'+record.kmEndM+' ม.',changes:result.changes}],actionable:result.changes.length>0,
      confirmedPlan:{kind:dataset,sectionId,fileName:'manual-edit',fileHash:await hash(JSON.stringify(result.plan)),rows:[result.plan]}};
    }catch(err){return parseBlocked('ข้อมูลกรอกมือยังใช้ไม่ได้: '+err.message);}
   }
   const fileName=String(input.fileName??'import.csv').split(/[\\/]/).pop().slice(0,160);
   if(!fileName||!input.csv||typeof input.csv!=='string')return parseBlocked('ไม่พบไฟล์ CSV');
   if(!['row','pavement'].includes(input.kind)||typeof input.sectionId!=='string')return parseBlocked('กรุณาเลือกตอนควบคุมในทะเบียน');
   const matches=await fetchDocs('select to_jsonb(s)||jsonb_build_object(\'route_code\',r.route_code) doc from public.doh_highway_control_sections s join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id where s.workspace_id=$1 and s.id=$2 and s.is_active and r.is_active and r.network_owner_code=\'DOH\'',[workspace,input.sectionId]);
   if(matches.length!==1)return parseBlocked('ไม่พบตอนควบคุมที่เปิดใช้งาน');
   const section=matches[0],o={defaultSectionId:section.id,defaultRouteCode:section.route_code,defaultSectionCode:section.section_code};
   const year=Number(input.surveyYear);
   if(input.kind==='pavement'&&(!Number.isInteger(year)||year<1900||year>2700))return parseBlocked('กรุณาระบุปีสำรวจ');
   const raw=parseRowCsv(input.csv,undefined,o);
   if(raw.errors.length||!raw.records.length)return parseBlocked('หัวคอลัมน์ CSV ไม่ครบหรือรูปแบบไม่ถูกต้อง');
   if(raw.records.length>500||raw.headers.length>100)return parseBlocked('รับไม่เกิน 500 แถวและ 100 คอลัมน์ต่อไฟล์');
   if(new Set(raw.headers.map(h=>h.normalize('NFKC').toLowerCase())).size!==raw.headers.length||
    raw.headers.some(h=>!h||['__proto__','constructor','prototype'].includes(h)))return parseBlocked('พบชื่อคอลัมน์ว่าง ซ้ำ หรือไม่รองรับ');
   const data=tokenizeCsv(input.csv,raw.delimiter).rows.slice(1);
   if(data.some(r=>r.length<raw.headers.length||r.slice(raw.headers.length).some(x=>x.trim())))
    return parseBlocked('จำนวนช่องข้อมูลไม่ตรงกับหัวตาราง CSV');
   const mapped=normalizeImportBatch(raw,{sections:matches,routes:[{id:section.route_id,route_code:section.route_code}],surveyYear:year||2569,defaultSurveyYear:year||2569,defaultSide:'both',...o});
   const fields=input.kind==='row'?['row_width_left_m','row_width_right_m','legal_reference']:['surface_type','width_m'];
   const checked=mapped.map((item,i)=>{
    const src=raw.records[i]?.fields??{},n=item.normalized;
    if(!n||n.section_id!==section.id||(input.kind==='pavement'&&Number(n.survey_year)!==year))return {...item,errors:['scope_mismatch']};
    const supplied=fields.filter(key=>{
     const value=String(src[key]??'').trim();
     return value&&!/^[-–—]$/.test(value);
    });
    for(const k of supplied.filter(k=>['width_m','row_width_left_m','row_width_right_m'].includes(k))){
     if(!/^\d{1,6}(\.\d{1,2})?$/.test(String(src[k]).trim()))
      return {...item,errors:[k+': ความกว้างเป็นเมตร ทศนิยมไม่เกิน 2 ตำแหน่ง']};
    }
    const rowTotal=String(src.row_width_m??'').trim();
    if(input.kind==='row'&&rowTotal&&!/^[-–—]$/.test(rowTotal)&&(!/^\d{1,6}(\.\d{1,2})?$/.test(rowTotal)||!supplied.includes('row_width_left_m')||!supplied.includes('row_width_right_m')||
      Math.round(Number(rowTotal)*100)!==Math.round((Number(n.row_width_left_m)+Number(n.row_width_right_m))*100)))return {...item,errors:['width_total_mismatch']};
    return {...item,warnings:(item.warnings??[]).filter(w=>w!=='geometry_missing'),normalized:{...n,lane:src.lane&&String(src.lane).trim()!=='-'?String(src.lane).trim():'all'},providedFields:supplied};
   });
   const table=input.kind==='row'?'doh_highway_row_segments':'doh_highway_pavement_segments';
   const previous=await fetchDocs('select to_jsonb(t) doc from public.'+table+' t where workspace_id=$1 and section_id=$2',[workspace,section.id]);
   const plan=diffPhase2Csv(input.kind,checked,previous);
   const publicRows=mapCsvDiffForReview(input.kind,{...plan,rows:plan.rows.map(r=>({...r,changes:r.changes?.map(d=>({...d,label:labels[d.field]??d.field}))}))});
   const pavementLengthValidated=input.kind==='pavement'&&raw.records.every(({fields},i)=>{
    const d=String(fields.distance_km??'').trim(), n=checked[i].normalized;
    return !d||/^[-–—]$/.test(d)||(!!n&&/^\d{1,6}(\.\d{1,3})?$/.test(d)&&Math.round(Number(d)*1000)===n.km_end_m-n.km_start_m);
   });
   const omittedColumns=summarizeCsvProjection(input.kind,raw,pavementLengthValidated);
   const blankWidthCount=input.kind==='pavement'?plan.actionable.filter(r=>r.status==='new'&&r.normalized.width_m===null).length:0;
   return {publicRows,omittedColumns,blankWidthCount,actionable:plan.actionable.length>0,confirmedPlan:{kind:input.kind,sectionId:section.id,fileName,fileHash:await hash(input.csv),rows:plan.actionable}};
  },
  planStore:{
   async issue({actorId,projectRef:given,confirmedPlan:p}){
    scoped(given);if(!['pavement','row'].includes(p?.kind)||!p?.sectionId||!Array.isArray(p.rows)||p.rows.length<1||p.rows.length>500)throw Error('invalid_plan');
    const token=nonce();const digest=await hash(token);
    await db.query("insert into pn_csv_review_draft.review_plan(digest,actor,kind,section_id,file_name,file_hash,payload,expires_at) values($1,$2,$3,$4,$5,$6,$7::jsonb,clock_timestamp()+interval '10 minutes')",
     [digest,actorId,p.kind,p.sectionId,p.fileName,p.fileHash,JSON.stringify(p.rows)]);return token;
   },
   async consumeAndApply({actorId,projectRef:given,token}){
    scoped(given);
    const result=await db.query('select pn_csv_review_draft.confirm($1,$2) result',[await hash(token),actorId]);
    return result.rows[0]?.result;
   }
  }
 };
}
