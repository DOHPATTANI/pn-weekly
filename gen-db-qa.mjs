import fs from 'node:fs';
const dir=new URL('./',import.meta.url);
const spec=new URL('tests/visual/contract-child-draft.spec.ts',dir);
const source=fs.readFileSync(spec,'utf8');
const start=source.indexOf('const fixture='),end=source.indexOf('test.use(');
const fixture=source.slice(start,end).replace("reports:[]","reports:[{id:'QA-empty-synthetic',year:2569,funding:'DOH',title:'Synthetic SQL prerequisite',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',locked:true,imported:true,entries:{},snapshots:{}}]").replace("personnelAssignments:[","committeeIds:['QA-person'],personnelAssignments:[");
const body=source.slice(source.indexOf(" await page.goto(")).replace("await page.goto('/projects',","await page.goto(liveOrigin+'/pn-weekly/projects',").replace(/expect\(unexpected\)\.toEqual\(\[\]\);\n\}\);[\s\S]*$/,`expect(unexpected).toEqual([]);
 await expect.poll(()=>success).toBe(1);
 await expect(parent).not.toBeVisible();
 const after=await snapshot(db), reread=await rpc(db,'pn2_load_screen',['DOH',2569,null]);
 expect(after.revision).toBe(before.revision+1);
 expect(after.audit).toBe(before.audit+1);
 expect(after.legacyPeople).toBe(1);
 expect(after.registryCount).toBe(before.registryCount);
 expect(before.normalizedLinks).toBe(1);
 expect(after.normalizedLinks).toBe(0);
 expect(after.record.end).toBe('2027-01-05');
 expect(after.record.extensions.map(x=>[x.type,x.days,x.approved])).toEqual([['extend',7,true],['reduce',2,true]]);
 expect(after.record.personnelAssignments.filter(x=>x.group==='inspection')).toHaveLength(0);
 expect(reread.contractRegistry.find(x=>x.id==='QA-child-contract').end).toBe(after.record.end);
 expect(success).toBe(1);
 expect(reads).toBeGreaterThan(0);
 expect(seen.has('app.js')).toBe(true);
 expect(seen.has('styles.css')).toBe(true);
 await page.reload({waitUntil:'domcontentloaded',timeout:30000});
 await editContract();
 await expect(ext.locator('tbody tr')).toHaveCount(2);
 await expect(people.locator('tbody')).toContainText('ยังไม่มีรายการ');
 expect(success).toBe(1);
 console.log(JSON.stringify({verifiedAssetCount:seen.size,requestsForwardedToProductionSupabase:0,parentWrites:success,realScreenReads:reads+1,revisionDelta:after.revision-before.revision,auditDelta:after.audit-before.audit,peopleRetained:after.legacyPeople}));
 } finally {await page.unrouteAll({behavior:'wait'});await db.close();console.log('Disposable in-memory PostgreSQL closed; no persisted database or production records.');}
});
`);
if(!body.includes('after.audit'))throw Error('exact spec footer absent');
const helper=`
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';
const liveOrigin='https://dohpattani.github.io';
const verified={'app.js':'afc4a89930813f06047082c328fa2104030dab31','styles.css':'1a1efce5f0df3bee91062e8c1542a1e77f1d3f7a'};
const schema=new URL('../../supabase/schema.sql',import.meta.url);
const gitHash=buf=>createHash('sha1').update('blob '+buf.length+'\\0').update(buf).digest('hex');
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
 return (await db.query(\`select revision::integer,(select count(*)::int from public.pn2_audit) audit,
 (select count(*)::int from public.pn2_supervisors where id='QA-person') "legacyPeople",
 (select count(*)::int from public.pn2_registry_personnel where registry_id='QA-child-contract') "normalizedLinks",
 jsonb_array_length(document->'contractRegistry') "registryCount",
 (select r from jsonb_array_elements(document->'contractRegistry') r where r->>'id'='QA-child-contract') record
 from public.pn2_workspaces where workspace_id='00000000-0000-0000-0000-000000000001'\`)).rows[0];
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
`;
const route=`
test.use({serviceWorkers:'block'});
test('deployed contract UI with exact isolated PostgreSQL patch and readback',async({page})=>{
 test.setTimeout(120000);
 if(process.env.PN262_LIVE_HASH_APPROVED!==verified['app.js'])throw Error('Deployment not confirmed by release coordinator; no browser navigation sent');
 const db=await isolate();
 try{
 const before=await snapshot(db),patches=[],unexpected=[],seen=new Set();let reads=0,success=0;
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),name=url.pathname.split('/').at(-1)??'';
  if(url.origin===liveOrigin){
   if(req.method()!=='GET'||!url.pathname.startsWith('/pn-weekly/')||url.pathname.endsWith('/seed.json'))return route.abort();
   if(!Object.hasOwn(verified,name))return route.continue();
   const response=await route.fetch();
   const bytes=await response.body();
   if(!response.ok()||gitHash(bytes)!==verified[name]){unexpected.push('unexpected release asset '+name);return route.abort();}
   seen.add(name);return route.fulfill({response,body:bytes,headers:{...response.headers(),'cache-control':'no-store'}});
  }
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,x-client-info,prefer'}});
  if(req.method()!=='POST'||!Object.hasOwn(allowed,name)){unexpected.push(name);return route.abort();}
  try{
   const b=req.postDataJSON();
   if(name==='pn2_patch_workspace'){
    if(patches.length)throw Error('Second parent save attempt');
    const current=await snapshot(db);
    if(current.revision!==before.revision||current.audit!==before.audit)throw Error('Unexpected early database change');
    patches.push(b);
   }
   const result=await rpc(db,name,allowed[name](b));
   if(name==='pn2_patch_workspace')success++;
   if(name==='pn2_load_screen')reads++;
   return route.fulfill({json:result,headers:{'access-control-allow-origin':'*'}});
  }catch(e){unexpected.push(name+': '+e.message);return route.fulfill({status:400,json:{message:e.message}});}
 });
`;
fs.writeFileSync(new URL('tests/visual/contract-child-live-db.qa.spec.ts',dir),source.slice(0,start)+fixture+helper+route+body);
fs.writeFileSync(new URL('tests/visual/contract-child-db.bootstrap.mts',dir),source.slice(source.indexOf('import {applyWorkCodeCatalog'),start)+fixture+helper.replace("'../pglite-supabase-fixture.mjs'","'../pglite-supabase-fixture.mjs'")+`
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
`);

