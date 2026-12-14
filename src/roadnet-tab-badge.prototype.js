import {createRoadnetTabController,createRoadnetLedgerReads} from './roadnet-tab-loading.prototype.js';
import {createRoadnetFilterProjection,coversRoadnetLedgerBadge} from './roadnet-tab-projection.prototype.js';

const labels={
 idle:'ยังไม่ได้โหลด', offline:'ยังไม่มีข้อมูลออฟไลน์', cached:'ข้อมูลที่โหลดไว้',
 loading:'กำลังโหลด', stale:'ข้อมูลยังไม่อัปเดต', error:'โหลดไม่สำเร็จ', ready:'ยังไม่ทราบจำนวน',
};

export function createVerifiedRoadnetLedgerRead(request,readRegistry){
 return async({kind})=>{
  const before=readRegistry();
  if(!before?.scopeKey||before.registryScopeKey!==before.scopeKey)throw Error('Registry snapshot unavailable');
  const scopeKey=before.scopeKey;
  const body=Object.freeze({requested_kind:kind,requested_section_id:null,requested_survey_year:null});
  const result=await request('pn2_highway_list_segments',body);
  if(readRegistry()?.scopeKey!==scopeKey)throw Error('Ledger scope changed during request');
  // Exact legacy RPC response confirms kind and section; survey year is not
  // echoed, so rely on the actual captured outgoing payload, not UI filters.
  if(result?.kind!==kind||result.section_id!==null||!Array.isArray(result.segments))throw Error('Unverified ledger response');
  return {segments:result.segments,provenance:{scopeKey,request:body}};
 };
}

// No new RPC, requests or production import. The single ordinary selected-tab
// read yields both rows and its own receipt, never a synthetic count-only read.
export function createRoadnetBadgePrototype({request,readRegistry,isOnline=()=>true,filterRows,refreshImportHistory}){
 const initial=readRegistry()?.scopeKey??null;
 let activeScope=initial;
 const read=createVerifiedRoadnetLedgerRead(request,readRegistry);
 const reads=createRoadnetLedgerReads(read,{isOnline,filter:filterRows});
 const controller=createRoadnetTabController({enabled:true,reads,isOnline,refreshImportHistory,
  filterVisible(kind,rows,filters,proof){
   const current=readRegistry();
   if(!isOnline()||!current||!coversRoadnetLedgerBadge(proof?.request,kind))return null;
   return createRoadnetFilterProjection(()=>({...current,ledgerScopeKey:proof.scopeKey,
    ledgerRequest:proof.request}))(kind,rows,filters);
  }
 });
 async function event(type,input={}){
  const scope=readRegistry()?.scopeKey??null;
  const changed=activeScope!==scope;
  activeScope=scope;
  return controller.event(type,{...input,registryChanged:changed||input.registryChanged});
 }
 function ledger(kind,filters){
  // Never expose rows from another workspace/registry while awaiting a route
  // event. The next event invalidates obsolete in-flight responses too.
  const scope=readRegistry()?.scopeKey??null;
  const data=scope!==activeScope?{rows:null,status:isOnline()?'idle':'offline',count:null}:controller.ledger(kind,filters);
  const key=!isOnline()&&data.status==='ready'?'cached':data.status;
  return {...data,badge:data.count===null?{text:'',description:labels[key]}:{text:String(data.count),description:null}};
 }
 return {event,ledger};
}
