import {applyWorkCodeCatalog,effectiveDays,normalizeState} from '../../app.js';

const fixture=()=>applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[{id:'QA-empty-synthetic',year:2569,funding:'DOH',title:'Synthetic SQL prerequisite',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',locked:true,imported:true,entries:{},snapshots:{}}],contractors:[{id:'QA-contractor',name:'Synthetic contractor'}],
 supervisors:[{id:'QA-person',name:'Synthetic Person',position:'Synthetic Position',personRoles:['inspection']}],
 contractRegistry:[{id:'QA-child-contract',year:2569,funding:'DOH',contract:'QA-CHILD/2569',title:'Synthetic draft isolation',sourceId:'123456',contractorId:'QA-contractor',contractorRaw:'Synthetic contractor',
 start:'2026-01-01',originalEnd:'2026-12-31',end:'2026-12-31',duration:365,contractValue:100000,payment:'รอส่งมอบงาน',
 committeeIds:['QA-person'],personnelAssignments:[{group:'inspection',personId:'QA-person',name:'Synthetic Person',position:'Synthetic Position',duty:'ประธาน',ordinal:1}],
 extensions:[{id:'QA-ext',approved:false,sequence:1,type:'extend',days:7,previousEnd:'2026-12-31',end:'2026-12-31'}]}],settings:{}}));

import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';
const liveOrigin='https://dohpattani.github.io';
const verified={'app.js':'afc4a89930813f06047082c328fa2104030dab31','styles.css':'1a1efce5f0df3bee91062e8c1542a1e77f1d3f7a'};
const schema=new URL('../../supabase/schema.sql',import.meta.url);
const gitHash=buf=>createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex');
const allowed={
 pn2_load_screen:b=>[b.requested_funding??null,b.requested_year??null,b.requested_report??null],
 pn2_load_scope:b=>[b.requested_funding??null,b.requested_year??null,b.requested_report??null],
 pn2_load_branding:b=>[b.known_hash??''],
 pn2_highway_list_registry:b=>[b.requested_province??null,b.requested_query??null,b.requested_include_inactive??false],
 pn2_patch_workspace:b=>[b.changes,b.expected_revision,b.action]
};
async function rpc(db,name,args){
 if(!Object.hasOwn(allowed,name))throw Error('Unexpected SQL RPC');
 const params=args.map(x=>typeof x==='object'&&x!==null?JSON.stringify(x):x);
 return db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.'+name+'('+params.map((_,i)=>'$'+(i+1)).join(',')+') as result',params)).rows[0].result;});
}
async function snapshot(db){
 return (await db.query(`select revision::integer,(select count(*)::int from public.pn2_audit) audit,
 (select count(*)::int from public.pn2_supervisors where id='QA-person') "legacyPeople",
 (select count(*)::int from public.pn2_registry_personnel where registry_id='QA-child-contract') "normalizedLinks",
 jsonb_array_length(document->'contractRegistry') "registryCount",
 (select r from jsonb_array_elements(document->'contractRegistry') r where r->>'id'='QA-child-contract') record
 from public.pn2_workspaces where workspace_id='00000000-0000-0000-0000-000000000001'`)).rows[0];
}
async function isolate(){
 const db=new PGlite();
 try{await installPGliteSupabaseFixture(db);
 const bytes=await readFile(schema);
 if(gitHash(bytes)!=='2273e1cf1192d801a0c8c62cca99d212c55e1862')throw Error('Wrong checked-in schema');
 await db.exec(bytes.toString());
 await db.exec("select set_config('pn2.importing','yes',false)");
 await db.query('select public.pn2_save_workspace($1::jsonb,0)',[JSON.stringify(fixture())]);
 await db.exec("select set_config('pn2.importing','',false)");
 const baseline=await snapshot(db);
 if(baseline.registryCount!==1||baseline.legacyPeople!==1||baseline.normalizedLinks!==1||baseline.record.extensions[0].approved)throw Error('Fixture isolation/preconditions failed');
 return db;
 }catch(e){await db.close();throw e;}
}

const db=await isolate();
try{
const before=await snapshot(db);
const scope=await rpc(db,'pn2_load_screen',['DOH',2569,null]);
const r=scope.contractRegistry[0];
const result=await rpc(db,'pn2_patch_workspace',[{collections:{contractRegistry:{upsert:[{...r,end:'2027-01-07',committeeIds:[],personnelAssignments:[],extensions:r.extensions.map(x=>({...x,approved:true,end:'2027-01-07'}))}],remove:[]}},values:{}},before.revision,'QA isolated patch']);
const after=await snapshot(db);
if(after.revision!==before.revision+1||after.audit!==before.audit+1||after.normalizedLinks!==0||after.legacyPeople!==1||after.record.end!=='2027-01-07'||result.revision!==after.revision)throw Error('Exact SQL patch assertion failed');
console.log(JSON.stringify({databaseOnlyPatch:true,revisionDelta:after.revision-before.revision,auditDelta:after.audit-before.audit,linksAfter:after.normalizedLinks,fixtureContracts:scope.contractRegistry.length,fixturePeople:before.legacyPeople,revision:before.revision,seedAudits:before.audit,patchRpc:(await db.query("select to_regprocedure('public.pn2_patch_workspace(jsonb,bigint,text)')::text as f")).rows[0].f}));
}finally{await db.close();}
