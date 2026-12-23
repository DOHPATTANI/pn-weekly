import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,mkdirSync,readFileSync,rmSync,statSync,unlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {nextVersion,parseReleaseHtml,prepareRelease,checkRelease,stripReleaseMetadata,releaseProductPaths,runReleaseCommand} from '../tools/release-version.mjs';

const idA='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',idB='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const html=v=>'<link rel="stylesheet" href="styles.css?v=original-pin"><div class="version-label">Version '+v+'</div><script type="module" src="app.js?v=original-pin"></script>';
const product=(base,current,opts={})=>prepareRelease({baseHtml:base,currentHtml:current,product:true,newId:()=>idA,...opts});
const check=(base,current,opts={})=>checkRelease({baseHtml:base,currentHtml:current,product:true,...opts});

test('version segments are integers; only explicit major resets minor to zero',()=>{
 assert.equal(nextVersion('28.9'),'28.10');assert.equal(nextVersion('28.39'),'28.40');assert.equal(nextVersion('28.99'),'28.100');
 assert.equal(nextVersion('28.39','major'),'29.0');
 for(const invalid of ['28.039','28.3.9','28','v28.39','28.-1','28.39 '])assert.throws(()=>nextVersion(invalid),/Invalid/);
 assert.throws(()=>nextVersion('28.39','patch'),/Invalid/);
});

test('prepare writes one stable intent and only canonical version metadata; check is read-only',()=>{
 const base=html('28.39'),current=base.replace('</script>','</script><p>other product change</p>');
 const first=product(base,current);assert.equal(first.status,'prepared');assert.equal(first.version,'28.40');
 assert.deepEqual(parseReleaseHtml(first.html).intent,{id:idA,from:'28.39',parent:'legacy',kind:'minor'});
 assert.equal(stripReleaseMetadata(first.html),stripReleaseMetadata(current));
 const second=product(base,first.html,{newId:()=>{throw Error('must not generate another identifier')}});
 assert.equal(second.status,'already-prepared');assert.equal(second.html,first.html);
 assert.equal(check(base,first.html).status,'release-verified');assert.equal(check(base,first.html).version,'28.40');
 assert.throws(()=>product(base,first.html,{kind:'major'}),/already prepared/);
 const major=product(base,current,{kind:'major'});assert.equal(major.version,'29.0');
 assert.throws(()=>parseReleaseHtml(first.html+first.html),/exactly one/);
 assert.throws(()=>parseReleaseHtml(first.html.replace('PN_RELEASE_INTENT:v1','PN_RELEASE_INTENT:v2')),/Malformed/);
 assert.throws(()=>parseReleaseHtml(first.html.replace('Version 28.40','Version 28.41')),/does not match/);
});

test('no product change means no version bump; marker reuse/deletion cannot bypass release checks',()=>{
 const base=html('28.39');
 const noop=prepareRelease({baseHtml:base,currentHtml:base,product:false,newId:()=>{throw Error('must not generate identifier')}});
 assert.equal(noop.status,'not-a-product-release');assert.equal(noop.html,base);
 assert.equal(checkRelease({baseHtml:base,currentHtml:base,product:false}).status,'unchanged');
 assert.throws(()=>check(base,base),/Stale or missing/);
 assert.throws(()=>product(base,html('28.40')),/Stale or missing/);
 const first=product(base,base).html;
 assert.throws(()=>checkRelease({baseHtml:base,currentHtml:first,product:false}),/without product/);
 assert.throws(()=>check(first,first),/Stale or missing/);
 assert.throws(()=>checkRelease({baseHtml:first,currentHtml:html('28.40'),product:false}),/without product/);
});

test('parallel candidates for the same number cannot reuse one another after main advances',()=>{
 const base=html('28.39'),a=product(base,base).html,b=product(base,base,{newId:()=>idB}).html;
 assert.equal(parseReleaseHtml(a).version,parseReleaseHtml(b).version);
 assert.throws(()=>check(a,b),/Stale or missing/);
 assert.throws(()=>product(a,b),/Stale or missing/);
 const next=product(a,a,{newId:()=>idB});
 assert.equal(next.version,'28.41');assert.equal(next.intent.parent,idA);
 assert.equal(check(a,next.html).status,'release-verified');
 assert.equal(product(a,next.html).status,'already-prepared');
});

test('bounded 28.39 bootstrap never exempts another unmarked product release',()=>{
 const from=html('28.38'),pending=html('28.39'),gate={legacyBootstrap:'28.38:28.39'};
 assert.throws(()=>check(from,pending),/Stale or missing/);
 assert.equal(check(from,pending,gate).status,'legacy-bootstrap-transition');
 assert.throws(()=>check(pending,html('28.40'),gate),/Stale or missing/);
 assert.throws(()=>check(pending,pending,gate),/Stale or missing/);
 const first=product(pending,pending).html;
 assert.equal(check(pending,first,gate).status,'release-verified');
 assert.throws(()=>check(first,html('28.41'),gate),/Stale or missing/);
});

test('release scope distinguishes publishable artifacts / build behavior from metadata, tests, docs and DB-only changes',()=>{
 const manifest=JSON.stringify({'app.js':['src/main.js'],'styles.css':['src/theme.css'],'new-page.js':['src/pages/new.js']});
 const build="const prelude='same';\nif(mode==='source'){source()}else if(mode==='test'){oldTest()}else if(mode==='build'){build()}else if(mode==='serve'){serve()}";
 const base={'src/manifest.json':manifest,'index.html':html('28.39'),'tools.mjs':build};
 const current={...base,'index.html':product(base['index.html'],base['index.html']).html,'tools.mjs':build.replace('oldTest()','newTest()')};
 const scope=(paths,other={})=>releaseProductPaths({paths,readBase:f=>base[f],readCurrent:f=>({...current,...other})[f]});
 assert.deepEqual(scope(['index.html','tools.mjs','README.md','docs/decision-log.md','tests/visual/test.spec.ts','.github/workflows/ci.yml','tools/release-version.mjs','supabase/migrations/001.sql','supabase/schema.sql']),[]);
 assert.deepEqual(scope(['src/main.js','app.js','src/theme.css','styles.css','new-page.js','src/pages/new.js','404.html','manifest.webmanifest','THSarabun.ttf','icons/icon-192.png','highway-reference-v1/a.json']),['404.html','THSarabun.ttf','app.js','highway-reference-v1/a.json','icons/icon-192.png','manifest.webmanifest','new-page.js','src/main.js','src/pages/new.js','src/theme.css','styles.css']);
 assert.deepEqual(scope(['index.html'],{'index.html':current['index.html']+'<p>real change</p>'}),['index.html']);
 assert.deepEqual(scope(['tools.mjs'],{'tools.mjs':build.replace('build()','changedBuild()')}),['tools.mjs']);
 assert.deepEqual(scope(['tools.mjs'],{'tools.mjs':build.replace("prelude='same'","prelude='new'")}),['tools.mjs']);
 assert.deepEqual(scope(['tools.mjs'],{'tools.mjs':'ambiguous restructure'}),['tools.mjs']);
 assert.deepEqual(scope(['src/manifest.json'],{'src/manifest.json':'{"app.js":["src/another.js"]}'}),['src/manifest.json']);
});

test('Git fixture prepares only tracked index metadata, detects stale base, and check/rerun never writes',()=>{
 const root=mkdtempSync(path.join(tmpdir(),'pn-release-version-test-'));
 const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
 const write=(file,text)=>writeFileSync(path.join(root,file),text);
 const read=file=>readFileSync(path.join(root,file),'utf8');
 const options=base=>({cwd:root,mode:'prepare',baseRef:base});
 try{
  git('init','-q');git('config','user.name','Release fixture');git('config','user.email','fixture@example.invalid');
  mkdirSync(path.join(root,'src'));write('src/manifest.json','{"app.js":["src/main.js"]}');write('src/main.js','const a=1;');write('app.js','const a=1;');write('index.html',html('28.39'));write('package.json','{"version":"27.3.5"}');
  git('add','.');git('commit','-qm','base');const base=git('rev-parse','HEAD');git('update-ref','refs/remotes/origin/main',base);
  write('README.md','docs only');assert.equal(runReleaseCommand(options(base)).status,'not-a-product-release');assert.equal(read('index.html'),html('28.39'));
  write('src/main.js','const a=2;');write('app.js','const a=2;');
  const lock=path.resolve(root,git('rev-parse','--git-path','pn-release-prepare.lock'));writeFileSync(lock,'fixture lock');
  assert.throws(()=>runReleaseCommand(options(base)),/already running/);assert.equal(read('index.html'),html('28.39'));unlinkSync(lock);
  const result=runReleaseCommand(options(base));assert.equal(result.version,'28.40');assert.equal(result.status,'prepared');
  const prepared=read('index.html'),mtime=statSync(path.join(root,'index.html')).mtimeMs;
  assert.equal(runReleaseCommand(options(base)).status,'already-prepared');assert.equal(read('index.html'),prepared);assert.equal(statSync(path.join(root,'index.html')).mtimeMs,mtime);
  assert.equal(read('package.json'),'{"version":"27.3.5"}');assert.match(prepared,/app.js\?v=original-pin/);assert.equal(existsSync(lock),false);
  git('add','.');git('commit','-qm','release');const head=git('rev-parse','HEAD');
  const checkArgs={cwd:root,mode:'check',baseRef:base,headRef:head};
  assert.equal(runReleaseCommand(checkArgs).status,'release-verified');assert.equal(runReleaseCommand(checkArgs).version,'28.40');
  assert.equal(runReleaseCommand({...checkArgs,baseRef:head}).status,'unchanged');assert.equal(read('index.html'),prepared);assert.equal(git('status','--porcelain'),'');
  git('update-ref','refs/remotes/origin/main',head);
  assert.throws(()=>runReleaseCommand(options(base)),/differs from locally known origin\/main/);
  assert.equal(runReleaseCommand(options(head)).status,'not-a-product-release');
  write('README.md','another docs edit');git('add','README.md');git('commit','-qm','docs only');const docs=git('rev-parse','HEAD');
  assert.equal(runReleaseCommand({...checkArgs,baseRef:head,headRef:docs}).status,'unchanged');
  git('update-ref','refs/remotes/origin/main',docs);
  write('app.js','const a=3;');const second=runReleaseCommand(options(docs));assert.equal(second.version,'28.41');assert.equal(second.intent.parent,result.intent.id);
  git('add','.');git('commit','-qm','second release');const secondHead=git('rev-parse','HEAD');
  assert.equal(runReleaseCommand({...checkArgs,baseRef:docs,headRef:secondHead}).status,'release-verified');
  write('app.js','const a=4;');git('add','app.js');git('commit','-qm','bad unversioned product');const bad=git('rev-parse','HEAD');
  assert.throws(()=>runReleaseCommand({...checkArgs,baseRef:secondHead,headRef:bad}),/Stale or missing/);
  assert.throws(()=>runReleaseCommand({...checkArgs,baseRef:bad,headRef:bad}),/Unversioned product changes/);
  write('README.md','docs cannot hide bad product');git('add','README.md');git('commit','-qm','docs atop bad');const badDocs=git('rev-parse','HEAD');
  assert.throws(()=>runReleaseCommand({...checkArgs,baseRef:bad,headRef:badDocs}),/Unversioned product changes/);
  git('update-ref','refs/remotes/origin/main',badDocs);assert.throws(()=>runReleaseCommand(options(badDocs)),/Unversioned product changes/);
 }finally{
  const parent=path.resolve(tmpdir()),target=path.resolve(root);
  assert.equal(path.dirname(target),parent);assert.ok(path.basename(target).startsWith('pn-release-version-test-'));
  rmSync(target,{recursive:true,force:true});
 }
});

test('Git adoption preserves the pending legacy 28.39 and requires first managed 28.40 even across tooling/dispatch commits',()=>{
 const root=mkdtempSync(path.join(tmpdir(),'pn-release-version-test-'));
 const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
 const write=(file,text)=>writeFileSync(path.join(root,file),text);
 const commit=label=>{git('add','.');git('commit','-qm',label);return git('rev-parse','HEAD');};
 const guard=(base,head=git('rev-parse','HEAD'))=>runReleaseCommand({cwd:root,mode:'check',baseRef:base,headRef:head,legacyBootstrap:'28.38:28.39'});
 try{
  git('init','-q');git('config','user.name','Release fixture');git('config','user.email','fixture@example.invalid');
  mkdirSync(path.join(root,'src'));write('src/manifest.json','{"app.js":["src/main.js"]}');
  write('src/main.js','old');write('app.js','old');write('index.html',html('28.38'));const base=commit('existing 28.38');
  assert.equal(guard(base,base).status,'unchanged');
  write('src/main.js','legacy');write('app.js','legacy');write('index.html',html('28.39'));const legacy=commit('legacy 28.39');
  assert.equal(guard(base,legacy).status,'legacy-bootstrap-transition');
  assert.throws(()=>runReleaseCommand({cwd:root,mode:'check',baseRef:base,headRef:legacy}),/Stale or missing/);
  assert.equal(guard(legacy,legacy).status,'unchanged');
  mkdirSync(path.join(root,'tools'));write('tools/release-version.mjs','tool-only adoption');const tooling=commit('install release tooling');
  git('update-ref','refs/remotes/origin/main',tooling);
  assert.equal(guard(legacy,tooling).status,'unchanged');
  assert.equal(guard(tooling,tooling).status,'unchanged');
  assert.equal(runReleaseCommand({cwd:root,mode:'prepare',baseRef:tooling}).status,'not-a-product-release');
  write('src/main.js','first managed');write('app.js','first managed');
  const prepared=runReleaseCommand({cwd:root,mode:'prepare',baseRef:tooling});
  assert.equal(prepared.version,'28.40');assert.equal(prepared.intent.from,'28.39');assert.equal(prepared.intent.parent,'legacy');
  const managed=commit('managed 28.40');
  assert.equal(guard(tooling,managed).status,'release-verified');assert.equal(guard(managed,managed).status,'unchanged');
  write('src/main.js','no new intent');write('app.js','no new intent');const invalid=commit('product without next marker');
  assert.throws(()=>guard(managed,invalid),/Stale or missing/);
  git('switch','-q','--detach',tooling);write('src/main.js','manual');write('app.js','manual');write('index.html',html('28.40'));const unmarked=commit('manual 28.40');
  assert.throws(()=>guard(tooling,unmarked),/Stale or missing/);assert.throws(()=>guard(unmarked,unmarked),/Stale or missing/);
 }finally{
  const parent=path.resolve(tmpdir()),target=path.resolve(root);
  assert.equal(path.dirname(target),parent);assert.ok(path.basename(target).startsWith('pn-release-version-test-'));
  rmSync(target,{recursive:true,force:true});
 }
});
