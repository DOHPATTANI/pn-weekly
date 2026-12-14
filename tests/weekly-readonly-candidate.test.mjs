import assert from 'node:assert/strict';
import test from 'node:test';
import {mountWeeklyReadonlyCandidate} from '../src/weekly-readonly-candidate.js';
class E{
 constructor(doc){this.ownerDocument=doc;this.children=[];this.textContent='';}
 append(...nodes){for(const x of nodes){x.parent=this;this.children.push(x);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 setAttribute(){}
}
function fixture(over={}){
 const doc={createElement:()=>new E(doc)},root=new E(doc),calls=[];
 let scope={view:'weekly',online:true,connection:{},year:2569,funding:'DOH',reportId:'draft',revision:7};
 const full={revision:7,projects:[{id:'one',year:2569,funding:'DOH'}],
 reports:[{id:'draft',year:2569,funding:'DOH',locked:false,entries:{one:{actual:50}}}],contractRegistry:[],contractors:[],workNames:[]};
 const dto={version:'weekly-scope-v2',status:'ready',revision:7,report:{id:'draft',fiscal_year:2569,funding_source:'DOH',locked:false},rows:[{id:'one',entry:{actual:50},project:{title:'Synthetic'}}]};
 const options={root,readContext:()=>scope,readProjection:async()=>{calls.push('read');return dto;},
 loadFullWorkspace:async()=>{calls.push('full');return full;},installFullWorkspace:()=>{calls.push('install');return true;},mayEdit:()=>true,
 openEditor:()=>calls.push('edit'),openExisting:()=>calls.push('legacy'),...over};
 return {options,root,calls,scope,button:()=>root.children[0].children[2].children[1].children[0].children[2].children[0]};
}
test('default does not read or replace legacy container',async()=>{
 const f=fixture(); assert.equal(await mountWeeklyReadonlyCandidate(f.options),null);assert.deepEqual(f.calls,[]);assert.equal(f.root.children.length,0);
});
test('projection is inert until click; canonical state precedes editor',async()=>{
 const f=fixture({enabled:true});await mountWeeklyReadonlyCandidate(f.options);assert.deepEqual(f.calls,['read']);
 const b=f.button();await b.onclick();assert.deepEqual(f.calls,['read','full','install','edit']);assert.equal(f.root.children.length,0);
});
test('stale page read and paid restriction do not open editor',async()=>{
 const f=fixture({enabled:true,mayEdit:()=>false});await mountWeeklyReadonlyCandidate(f.options);await f.button().onclick();
 assert.deepEqual(f.calls,['read','full']);assert.equal(f.root.children.length,1);
 const stale=fixture({enabled:true});const render=mountWeeklyReadonlyCandidate(stale.options);stale.scope.view='reports';assert.equal(await render,null);
});
