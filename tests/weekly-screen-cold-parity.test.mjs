import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const db=new PGlite();
const marker='pn-weekly/weekly-scope-v2';
const viewEntry=(actual)=>({actual,plan:100,weekly:10,confirmed:false,payment:'รอส่งมอบงาน'});
const current={id:'current',year:2569,funding:'DOH',locked:false,start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',entries:{resident:viewEntry(50),cold:viewEntry(55),baseline:viewEntry(20)}};
const doc={revision:7,reports:[current,{id:'resident-prior',end:'2026-11-30',year:2569,funding:'DOH',entries:{resident:viewEntry(20)}},{id:'unloaded-cold',end:'2026-10-08',year:2569,funding:'DOH',entries:{}}],
 projects:Object.keys(current.entries).map(id=>({id,year:2569,funding:'DOH'})),settings:{reportBaselines:{current:{cold:viewEntry(5),baseline:viewEntry(10)}}},
 loadedScope:{funding:'DOH',year:2569,reportId:'current',previousEntries:{cold:viewEntry(37)}},contractRegistry:[],supervisors:[],amendments:[]};
try{
 await db.exec("create function public.pn2_load_scope(text,integer,text) returns jsonb language sql stable as $$select current_setting('pn.scope_fixture',true)::jsonb$$;");
 await db.exec(await readFile(new URL('./fixtures/weekly-screen-compat.review.sql',import.meta.url),'utf8'));
 await db.query("select set_config('pn.scope_fixture',$1,false),set_config('request.headers',$2,false)",[JSON.stringify(doc),JSON.stringify({'x-client-info':marker})]);
 const call=async()=> (await db.query("select public.pn2_load_screen('DOH',2569,'current') dto")).rows[0].dto;
 const projection=await call();
 assert.equal(projection.status,'ready');
 const rows=Object.fromEntries(projection.rows.map(row=>[row.id,row.previous?.actual]));
 assert.deepEqual(rows,{baseline:10,cold:37,resident:20});
 await db.query("select set_config('request.headers','{}',false)");
 const existing=await call();
 assert.equal(existing.loadedScope.previousEntries.cold.actual,37);
 assert.equal(existing.reports.find(r=>r.id==='unloaded-cold').entries.cold,undefined);
 console.log('PASS exact scoped screen SQL preserves resident=20, unloaded previousEntries=37, and baseline fallback=10');
}finally{await db.close();}
