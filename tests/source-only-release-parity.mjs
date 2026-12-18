import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {access,appendFile,cp,lstat,mkdir,mkdtemp,readFile,readdir,realpath,rename,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const offlineEngine=process.env.PN_SOURCE_BUILD_OFFLINE_ENGINE;
const repo=fileURLToPath(new URL('../',import.meta.url));
const manifest=JSON.parse(await readFile(path.join(repo,'src/manifest.json'),'utf8'));
const generated=Object.keys(manifest).sort();
assert.ok(generated.includes('app.js')&&generated.includes('styles.css'));
for(const name of generated) assert.match(name,/^[a-zA-Z0-9_-]+\.(?:js|css)$/,'Only flat runtime output names are supported');
const eol=execFileSync('git',['check-attr','eol','--',...generated],{cwd:repo,encoding:'utf8'}).trim().split(/\r?\n/);
assert.deepEqual(eol,generated.map(name=>name+': eol: lf'),'Tracked runtime outputs must keep exact LF bytes on Windows');
const fixed=['tools.mjs','package.json','tailwind.config.cjs','postcss.config.cjs','tests/pglite-supabase-fixture.mjs','tools/test-runtime.mjs','index.html','404.html','manifest.webmanifest','THSarabun.ttf',...generated];
const source=execFileSync('git',['ls-files','-z','--','src','icons'],{cwd:repo,encoding:'utf8'}).split('\0').filter(Boolean);
assert.ok(source.includes('src/manifest.json'));
const deps=await realpath(path.join(repo,'node_modules'));
await access(path.join(deps,'tailwindcss','lib','cli.js'));

const scratch=await mkdtemp(path.join(tmpdir(),'pn-source-build-parity-'));
const at=(name)=>path.join(scratch,name);
const digest=(bytes)=>createHash('sha256').update(bytes).digest('hex');
const run=(command,expectedError)=>{
 const output=spawnSync(process.execPath,['tools.mjs',command],{cwd:scratch,encoding:'utf8'});
 if(output.error) throw output.error;
 const logs=output.stdout+'\n'+output.stderr;
 if(!expectedError) assert.equal(output.status,0,logs);
 else{
  assert.notEqual(output.status,0,'Expected nonzero exit from '+command);
  assert.match(logs,expectedError);
 }
};
async function snapshot(folder,root=folder){
 const result={};
 for(const item of await readdir(folder,{withFileTypes:true})){
  const file=path.join(folder,item.name);
  if(item.isDirectory()) Object.assign(result,await snapshot(file,root));
  else if(item.isFile()) result[path.relative(root,file).split(path.sep).join('/')]=digest(await readFile(file));
  else assert.fail('Unexpected non-file build artifact: '+file);
 }
 return result;
}
try{
 for(const name of new Set([...fixed,...source])){
  const file=path.join(repo,name);
  assert.ok((await lstat(file)).isFile(),'Expected a regular project input: '+name);
  await mkdir(path.dirname(at(name)),{recursive:true});
  await cp(file,at(name));
 }
 await symlink(deps,at('node_modules'),process.platform==='win32'?'junction':'dir');
 run('build');
 const standard=await snapshot(at('dist'));
 if(offlineEngine)await cp(at('dist'),at('standard'),{recursive:true});
 await rm(at('dist'),{recursive:true});

 // This gates publication even if a tracked bundle was accidentally edited.
 await appendFile(at('app.js'),'\n// deliberately stale parity fixture\n');
 run('build',/Generated app\.js differs from src/);
 await assert.rejects(access(at('dist')),{code:'ENOENT'});

 // Simulate a fresh CI input with all generated output files omitted.
 for(const name of [...generated,'src/tailwind.generated.css']) await rm(at(name),{force:true});
 run('build',/ENOENT/);
 await assert.rejects(access(at('dist')),{code:'ENOENT'});
 // Missing inputs must fail regeneration rather than publish an incomplete artifact.
 await rename(at('src/manifest.json'),at('src/manifest.json.parity-hold'));
 run('source',/ENOENT.*manifest\.json/);
 await assert.rejects(access(at('dist')),{code:'ENOENT'});
 await rename(at('src/manifest.json.parity-hold'),at('src/manifest.json'));
 run('source');
 run('build');
 const regenerated=await snapshot(at('dist'));
 const expected=[...generated,'index.html','404.html','manifest.webmanifest','THSarabun.ttf',...source.filter(name=>name.startsWith('icons/'))].sort();
 assert.deepEqual(Object.keys(regenerated).sort(),expected,'Unexpected Pages release payload');
 assert.deepEqual(regenerated,standard,'Source-only build output differs from the standard build');

 const app=await readFile(at('dist/app.js'),'utf8');
 const offline=JSON.parse(app.match(/const PN_OFFLINE_DIGESTS=(\{[^\r\n]*\});/)?.[1]??'null');
 const members=expected.filter(name=>!['app.js','index.html','404.html'].includes(name));
 assert.deepEqual(Object.keys(offline??{}).sort(),members);
 for(const name of members) assert.equal(offline[name],regenerated[name],'Offline digest mismatch for '+name);
 const html=await readFile(at('dist/index.html'),'utf8');
 for(const name of ['app.js','styles.css']) assert.ok(html.includes('"'+name+'?v='+regenerated[name].slice(0,16)+'"'),'Versioned entry mismatch for '+name);
 console.log('Source-only parity: '+Object.keys(regenerated).length+' artifact SHA-256 matches; '+members.length+' offline digests; app and CSS fingerprints match.');
 console.log('Failure gates passed: stale bundle, missing generated outputs and missing source manifest produced no dist.');
 const handoffOutput=process.env.PN_QA_HANDOFF_DIR;
 if(handoffOutput||process.env.PN_QA_TEST_HANDOFF==='1'){
  const {rehearseHandoff,writeHandoff}=await import('./source-only-artifact-handoff.mjs');
  if(process.env.PN_QA_TEST_HANDOFF==='1')await rehearseHandoff(at('dist'),scratch,regenerated);
  if(handoffOutput){
   assert.ok(path.isAbsolute(handoffOutput),'Use an absolute, isolated QA artifact folder');
   assert.ok(process.env.GITHUB_OUTPUT,'Producer digest needs an independent job output');
   const manifestHash=await writeHandoff({dist:at('dist'),output:handoffOutput,verified:regenerated,
    commit:process.env.GITHUB_SHA,comparisonBase:process.env.PN_QA_COMPARISON_BASE});
   await appendFile(process.env.GITHUB_OUTPUT,'manifest_sha256='+manifestHash+'\n');
  }
 }

 if(offlineEngine){
  for(const name of ['highway-controller.js','pavement-ledger.js']){
   const [input]=manifest[name];
   assert.ok(input?.startsWith('src/'));
   await appendFile(at(input),'\n// Second-release source fixture: '+name+'\n');
  }
  for(const name of [...generated,'src/tailwind.generated.css'])await rm(at(name),{force:true});
  await rm(at('dist'),{recursive:true});
  run('source');
  run('build');
  const {verifySourceOnlyOffline}=await import('./source-only-release-offline.mjs');
  await verifySourceOnlyOffline(at('standard'),at('dist'),{standard,regenerated:await snapshot(at('dist'))},offlineEngine);
 }
}finally{
 // Never recursively traverse the dependency junction or remove the real checkout.
 await rm(at('node_modules'),{force:true});
 await rm(scratch,{recursive:true,force:true});
}
