import assert from 'node:assert/strict';
import test from 'node:test';
import {canDeferStartupBranding,prepareStartupBranding,restoreStartupBrandingCache} from '../settings-page.js';
import {cloneForMutation,normalizeState,reportLinkAudit} from '../app.js';

test('deferred logo uses only the connection cache, starts once, and skips stale results',async ()=>{
 const loadedScope={year:2569,funding:'DOH',reportId:'R'};
 const cached={logo:'data:image/png;base64,DRAFT',hash:'known',scope:JSON.stringify([1,2569,'DOH','R'])};
 const writes=[],reads=[];
 const restore=Object.fromEntries(['localStorage','navigator'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key.endsWith(':https://qa.local')?JSON.stringify(cached):null,setItem:(...v)=>writes.push(v)}});
 Object.defineProperty(globalThis,'navigator',{configurable:true,writable:true,value:{onLine:true}});
 try{
  const original={url:'https://qa.local'},other={url:'https://other.local'};
  let connection=original,answer;
  const cloud={config:()=>connection,loadBrandingCloud:(...args)=>{reads.push(args);return new Promise(resolve=>{answer=resolve;});}};
  for(const stale of ['old workspace','changed setting','new revision','new connection','offline']){
   const data={settings:{},revision:1,loadedScope},apply=prepareStartupBranding(data,cloud);
   assert.equal(data.settings.logo,cached.logo);
   if(stale==='changed setting')data.settings.logo='replacement';
   if(stale==='new revision')data.revision++;
   if(stale==='new connection')connection=other;
   if(stale==='offline')navigator.onLine=false;
   answer({hash:'new',logo:'other'});
   await apply(()=>stale!=='old workspace');
   assert.equal(data.settings.logo,stale==='changed setting'?'replacement':cached.logo);
   assert.deepEqual(writes,[]);
   connection=original;navigator.onLine=true;
  }
  const data={settings:{},revision:1,loadedScope},apply=prepareStartupBranding(data,cloud);
  answer({notModified:true});
  await apply(candidate=>candidate===data);
  assert.equal(data.settings.logo,cached.logo);
  assert.deepEqual(writes,[['pn-weekly-branding:https://qa.local',JSON.stringify(cached)]]);
  assert.deepEqual(reads,Array.from({length:6},()=>['known',{quiet:true}]));
  const wrongRevision={settings:{},revision:2,loadedScope},applyWrong=prepareStartupBranding(wrongRevision,cloud);
  assert.equal(wrongRevision.settings.logo,undefined);
  answer(null);
  await applyWrong(()=>true);
  assert.deepEqual(reads.at(-1),['known',{quiet:true}]);
  connection=other;
  const uncached={settings:{},revision:1},applyOther=prepareStartupBranding(uncached,cloud);
  answer(null);
  await applyOther(()=>true);
  assert.equal(uncached.settings.logo,undefined);
  assert.deepEqual(reads.at(-1),[undefined,{quiet:true}]);
 }finally{
  for(const [key,descriptor] of Object.entries(restore))if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
 }
});


test('repairable or uncertain startup never bypasses branding eligibility',()=>{
 const data={loadedScope:{year:2569,funding:'DOH',reportId:'R'},contractors:[]};
 const report={id:'R',year:2569,funding:'DOH',entries:{P:{}},snapshots:{}};
 data.reports=[report];
 const clean=(...args)=>{assert.deepEqual(args,[data,report,2569,'DOH']);assert.notEqual(args[0],data);return {missing:[]};};
 const identity=input=>input;
 assert.equal(canDeferStartupBranding(data,report,identity,clean),true);
 assert.equal(canDeferStartupBranding(data,report,identity,()=>({missing:[{id:'unlinked'}]})),false);
 assert.equal(canDeferStartupBranding(data,report,identity,()=>{throw Error('uncertain data');}),false);
 assert.equal(canDeferStartupBranding(data,{...report,locked:true},identity,()=>{assert.fail('missing snapshots');}),false);
 assert.equal(canDeferStartupBranding(data,{...report,year:2568},identity,()=>{assert.fail('wrong scope');}),false);
 assert.equal(canDeferStartupBranding({...data,contractors:undefined},report,identity,()=>{assert.fail('legacy repair');}),false);
});

test('clean classification never mutates the loaded workspace or skips a legacy synthesized row',()=>{
 const report={id:'R',year:2569,funding:'DOH',entries:{}};
 const data={projects:[{id:'legacy',year:2569,contract:'QA/2569',title:'Synthetic legacy',start:'2026-10-01',end:'2026-12-31',extensions:[]}],workCodes:[],contractRegistry:[],contractors:[],reports:[report],loadedScope:{year:2569,funding:'DOH',reportId:'R'}};
 // Existing audit links only exact numeric scoped rows, while normalize completes legacy funding and registry mappings.
 const fallback=structuredClone(data);
 assert.equal(reportLinkAudit(normalizeState(fallback),report,2569,'DOH').missing.length,1);
 assert.equal(canDeferStartupBranding(data,report,normalizeState,reportLinkAudit),false);
 assert.deepEqual(data.contractRegistry,[]);
 assert.deepEqual(data.projects[0].funding,undefined);
});


test('offline presentation restores only the same revisioned workspace and never replaces explicit blank',()=>{
 const url='https://qa.local',connection={url},logo='data:image/png;base64,DRAFT';
 const asset={logo,hash:'verified',scope:JSON.stringify([6,2569,'DOH','R'])};
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key==='pn-weekly-branding:'+url?JSON.stringify(asset):null}});
 try{
  const stored={revision:6,referenceDeferred:true,settings:{},loadedScope:{year:2569,funding:'DOH',reportId:'R'}};
  for(const workspace of [{...stored,revision:7,settings:{}},{...stored,loadedScope:{...stored.loadedScope,reportId:'S'},settings:{}},{...stored,referenceDeferred:false,settings:{}}]){
   restoreStartupBrandingCache(workspace,connection);
   assert.equal(workspace.settings.logo,undefined);
  }
  const explicitBlank={...stored,settings:{logo:''}};
  restoreStartupBrandingCache(explicitBlank,connection);
  assert.equal(explicitBlank.settings.logo,'');
  restoreStartupBrandingCache(stored,{url:'https://other.local'});
  assert.equal(stored.settings.logo,undefined);
  restoreStartupBrandingCache(stored,connection);
  assert.equal(stored.settings.logo,logo);
 }finally{
  if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;
 }
});


test('an omitted deferred logo survives normalization and ordinary mutation clones',()=>{
 const data={revision:2,referenceDeferred:true,settings:{},loadedScope:{year:2569,funding:'DOH',reportId:'R'}};
 normalizeState(data);
 assert.equal(Object.hasOwn(data.settings,'logo'),false);
 const mutation=normalizeState(cloneForMutation(data));
 assert.equal(Object.hasOwn(mutation.settings,'logo'),false);
 mutation.settings.logo='';
 assert.equal(Object.hasOwn(normalizeState(cloneForMutation(mutation)).settings,'logo'),true);
 const ordinary=normalizeState({settings:{}});
 assert.equal(ordinary.settings.logo,'');
});
