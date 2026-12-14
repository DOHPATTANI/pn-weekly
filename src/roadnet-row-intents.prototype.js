import {createRoadnetLedgerReads} from './roadnet-tab-loading.prototype.js';
import {createVerifiedRoadnetLedgerRead} from './roadnet-tab-badge.prototype.js';
import {createRoadnetFilterProjection} from './roadnet-tab-projection.prototype.js';

const sectionOf=row=>String(row?.section_id??row?.sectionId??'');
const unsupported=()=>({status:'unsupported',rows:null,current:false});
const superseded=()=>({status:'superseded',rows:null,current:false});

// Read-only opt-in seam for the future native controller. The existing ROW
// writer, paving caches and all live wiring deliberately remain untouched.
export function createRowReadIntentPrototype({enabled=false,request,readRegistry,isOnline=()=>true,
 filterRows,legacy,planPreview}={}){
 const active=enabled&&typeof request==='function'&&typeof readRegistry==='function';
 const readers=active?createRoadnetLedgerReads(createVerifiedRoadnetLedgerRead(request,readRegistry),
  {isOnline,filter:filterRows}):null;
 let epoch, generation=0;
 function sync(){
  const context=readRegistry?.();
  const key=context?.scopeKey??null;
  if(key!==epoch){
   epoch=key;
   generation++;
   readers?.invalidate('row',{clear:true});
  }
  return context;
 }
 function invalidate(){
  generation++;
  readers?.invalidate('row');
 }
 function fallback(input){return typeof legacy==='function'?legacy(input):unsupported();}
 function valid(context){
  return !!context?.scopeKey&&context.scopeKey===context.registryScopeKey&&
   Array.isArray(context.registryData?.routes)&&Array.isArray(context.registryData?.sections);
 }
 function inScope(context,sectionId){
  return !!sectionId&&context.registryData.sections.some(section=>String(section.id)===sectionId);
 }
 function readState(data){
  const status=!isOnline()&&data.status==='ready'?'cached':data.status;
  return {status,rows:structuredClone(data.rows),current:status==='ready'};
 }
 async function intent(purpose,input={}){
  if(!active)return fallback({intent:purpose,...input});
  const context=sync();
  if(!valid(context)||(purpose!=='tab'&&!inScope(context,input.sectionId)))return unsupported();
  if(purpose==='preview'&&typeof planPreview!=='function')return {...unsupported(),preview:null};
  // A new online preview refreshes a warm snapshot before comparing CSV.
  // Coalesce only when a current read is already in flight.
  if(purpose==='preview'&&isOnline()&&readers.snapshot('row').status==='ready')invalidate();
  const token=generation;
  const data=await readers.load('row');
  sync();
  if(token!==generation)return {...superseded(),...(purpose==='preview'?{preview:null}:{})};
  const scoped=readState(data);
  if(purpose!=='tab'&&Array.isArray(scoped.rows))scoped.rows=scoped.rows.filter(row=>sectionOf(row)===input.sectionId);
  if(purpose!=='preview')return scoped;
  if(!scoped.current)return {...scoped,preview:null};
  const preview=await planPreview({sectionId:input.sectionId,csv:input.csv,rows:scoped.rows});
  sync();
  return token===generation&&isOnline()?{...scoped,preview}:{...superseded(),preview:null};
 }
 function badge(filters){
  if(!active)return fallback({intent:'badge',filters});
  const context=sync();
  if(!valid(context))return {status:'unsupported',count:null};
  const data=readers.snapshot('row'), proof=readers.provenance('row');
  const status=!isOnline()&&data.status==='ready'?'cached':data.status;
  const projected=status==='ready'?createRoadnetFilterProjection(()=>({...context,
   ledgerScopeKey:proof?.scopeKey,ledgerRequest:proof?.request}))('row',data.rows,filters):null;
  return {status,count:Array.isArray(projected)?projected.length:null};
 }
 return {tab:()=>intent('tab'),manual:sectionId=>intent('manual',{sectionId}),
  preview:(sectionId,csv)=>intent('preview',{sectionId,csv}),badge,invalidate};
}
