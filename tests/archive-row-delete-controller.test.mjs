import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { verifiedArchiveRowDeletion, archiveRowDeletionAcknowledged } from '../app.js';

const source=await fs.readFile(new URL('../src/operations.js',import.meta.url),'utf8');
const seam=source.slice(source.indexOf('let archiveRowDeleteProbe;'),source.indexOf('function rowDetailDialog('));
const harness=new Function('globals',`
 const {cloud,navigator,cloudMode,view,selected,report,state,busy,pendingWrites,scopePending,editDrafts,outbox,ensureScope,render,requestAnimationFrame,$$,$,toast,document,miniIcon,esc,archiveDateRange,askActionConfirmation,verifiedArchiveRowDeletion,archiveRowDeletionAcknowledged}=globals;
 ${seam}
 return bindArchiveRowDelete;
`);
class Control {
 constructor(){this.attrs=new Map();this.dataset={};this.isConnected=true;}
 setAttribute(k,v){this.attrs.set(k,v);}
 focus(){this.focused=true;}
 replaceWith(node){this.isConnected=false;node.isConnected=true;this.replacement=node;}
}
function fake(mode){
 const closed={id:'ARCHIVED-1',locked:true,title:'Archived week',start:'2026-11-24',end:'2026-11-30',
  entries:{a:{note:'keep authoritative'},b:{}},snapshots:{a:{contract:'FROZEN-01'},b:{contract:'FROZEN-02'}}};
 const second={id:'ARCHIVED-2',entries:{a:{note:'untouched'}}};
 const state={revision:42},calls=[],errors=[],selectors=new Map();
 const round={report:closed,confirmClicks:[],reads:0,scopeReads:0,rendered:0};
 const c={close:new Control(),limits:new Control(),commands:new Control(),cancel:new Control(),submit:new Control(),neighbor:new Control()};
 c.neighbor.dataset.id='b';c.neighbor.getClientRects=()=>[{}];
 const handlers=new Map();
 const dialog={
  open:true,querySelector:k=>k==='[data-close]'?c.close:k==='#row-detail-limits'?c.limits:null,
  addEventListener:(k,fn)=>handlers.set(k,fn),removeEventListener:k=>handlers.delete(k),
  close(){this.open=false;handlers.get('close')?.();}
 };
 const document={createElement:tag=>{
  const node=new Control();selectors.set(tag,node);
  node.closest=()=>c.commands;
  node.querySelector=k=>k==='[data-archive-delete-cancel]'?c.cancel:k==='[data-archive-delete-submit]'?c.submit:null;
  return node;
 }};
 const config={};
 let release;
 const gate=new Promise(resolve=>{release=resolve;});
 const cloud={
  config:()=>config,
  loadDetailCloud:async id=>{round.reads++;assert.equal(id,closed.id);
   if(mode==='retry-detail'&&round.reads===1)throw Error('temporary detail request failure');
   return {
   revision:42,report:closed,archiveRowDeletion:mode==='unsupported'?undefined:{version:1,reportId:id,revision:42}
  };},
  amendCloud:async(...args)=>{
   calls.push(args);await gate;
   if(mode==='network')throw Error('network failed');
   return mode==='ambiguous'?{revision:43}:{archiveRowDeletion:{version:1,reportId:closed.id,entryId:'a',revision:43}};
  }
 };
 const bind=harness({
  cloud,navigator:{onLine:mode!=='offline'},cloudMode:true,view:'weekly',selected:closed.id,report:()=>closed,state,busy:false,pendingWrites:0,scopePending:null,
  editDrafts:new Map(),outbox:[],ensureScope:async(id,options)=>{
   round.scopeReads++;assert.equal(id,closed.id);assert.deepEqual(options,{syncReport:false});
   if(mode==='verified'){delete closed.entries.a;closed._archiveRemovedEntryIds=['a'];state.revision=43;}
  },
  render:()=>round.rendered++,requestAnimationFrame:cb=>cb(),$$:sel=>sel.includes('tr[data-id]')?[c.neighbor]:[],$:()=>null,
  toast:(...x)=>errors.push(x),document,miniIcon:()=>'<svg/>',esc:String,archiveDateRange:(a,b)=>a+' – '+b,
  askActionConfirmation:(_parent,opts)=>new Promise(resolve=>{round.options=opts;c.cancel.focus();round.confirm=()=>resolve(true);round.dismiss=()=>{opts.opener.focus();resolve(false);};}),
  verifiedArchiveRowDeletion,archiveRowDeletionAcknowledged
 });
 const row={nextElementSibling:{dataset:{id:'b'}}},mount=async id=>{
  const disabled=new Control();disabled.disabled=true;
  await bind(dialog,row,disabled,closed.id,id,42);return disabled.replacement;
 };
 return {mount,round,selectors,c,calls,errors,release,dialog,second,closed,handlers};
}
test('unsupported current detail does not replace disabled delete and probe is once per report revision',async()=>{
 const h=fake('unsupported');
 assert.equal(await h.mount('a'),undefined);assert.equal(await h.mount('b'),undefined);
 assert.equal(h.round.reads,1);assert.deepEqual(h.calls,[]);
});
test('offline state does not advertise capability or attempt an archive write',async()=>{
 const h=fake('offline');
 assert.equal(await h.mount('a'),undefined);
 assert.equal(h.round.reads,0);assert.deepEqual(h.calls,[]);
});
for(const mode of ['verified','network','ambiguous']){
 test('sealed archive deletion controller: '+mode,async()=>{
  const h=fake(mode);
  const open=await h.mount('a');assert.equal(open.attrs.get('aria-label'),'ลบออกจากรายงานนี้');assert.equal(open.innerHTML,'<svg/>');
  const cancelled=open.onclick();
  assert.match(h.round.options.message,/FROZEN-01/);
  assert.match(h.round.options.message,/2026-11-24 – 2026-11-30/);
  assert.equal(h.round.options.confirmText,'ยืนยันลบ');assert.ok(h.c.cancel.focused);h.round.dismiss();await cancelled;
  assert.ok(open.focused);assert.deepEqual(h.calls,[]);
  await h.mount('b');assert.equal(h.round.reads,1);
  const first=open.onclick(),secondClick=open.onclick();
  h.round.confirm();h.release();await Promise.all([first,secondClick]);
  assert.deepEqual(h.calls,[['ARCHIVED-1',{'$archive-row-delete-v1':{entryId:'a'}},42]]);
  assert.equal(h.round.scopeReads,1);
  assert.equal(Object.hasOwn(h.closed.entries,'a'),mode!=='verified');
  assert.deepEqual(h.second.entries,{a:{note:'untouched'}});
  assert.equal(h.errors.some(([message])=>message==='ลบรายการออกจากรายงานนี้แล้ว'),mode==='verified');
  assert.equal(h.dialog.open,false);
  if(mode==='verified')assert.ok(h.c.neighbor.focused);
 });
}

test('a failed detail probe retries at the same revision without submitting a mutation',async()=>{
 const h=fake('retry-detail');
 assert.equal(await h.mount('a'),undefined);
 assert.equal(h.round.reads,1);
 assert.ok(await h.mount('a'));
 assert.ok(await h.mount('b'));
 assert.equal(h.round.reads,2);
 assert.deepEqual(h.calls,[]);
});
