import {execFileSync,spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync,openSync,closeSync,readFileSync,realpathSync,renameSync,statSync,unlinkSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const versionPattern='(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)';
const labelPattern=new RegExp('<div class="version-label">Version ('+versionPattern+')</div>','g');
const uuidPattern='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const intentPattern=new RegExp('<!-- PN_RELEASE_INTENT:v1 id=('+uuidPattern+') from=('+versionPattern+') parent=(legacy|'+uuidPattern+') kind=(minor|major) -->','g');
const normalize=s=>s.replace(/\r\n/g,'\n');

export function nextVersion(version,kind='minor'){
 if(!new RegExp('^'+versionPattern+'$').test(version)||!['minor','major'].includes(kind))throw Error('Invalid release version or increment kind');
 const [major,minor]=version.split('.').map(BigInt);
 return kind==='major'?String(major+1n)+'.0':String(major)+'.'+String(minor+1n);
}

export function parseReleaseHtml(html){
 const labels=[...html.matchAll(labelPattern)];
 if(labels.length!==1||[...html.matchAll(/class="version-label"/g)].length!==1)throw Error('Expected exactly one canonical sidebar version-label in index.html');
 const label=labels[0],markers=[...html.matchAll(intentPattern)],markerCount=[...html.matchAll(/PN_RELEASE_INTENT:/g)].length;
 if(markerCount!==markers.length||markers.length>1)throw Error('Malformed or duplicate release intent marker');
 const match=markers[0];
 let intent=null;
 if(match){
  if(match.index!==label.index+label[0].length)throw Error('Release intent marker must immediately follow version-label');
  const [,id,from,parent,kind]=match;
  if(id===parent||nextVersion(from,kind)!==label[1])throw Error('Release intent does not match the visible version');
  intent={id,from,parent,kind};
 }
 return {version:label[1],intent,start:label.index,end:label.index+label[0].length+(match?.[0].length||0)};
}
const sameIntent=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function metadata(html,version,intent){
 const current=parseReleaseHtml(html);
 const marker=intent?'<!-- PN_RELEASE_INTENT:v1 id='+intent.id+' from='+intent.from+' parent='+intent.parent+' kind='+intent.kind+' -->':'';
 return html.slice(0,current.start)+'<div class="version-label">Version '+version+'</div>'+marker+html.slice(current.end);
}
export function stripReleaseMetadata(html){
 const current=parseReleaseHtml(html);
 return html.slice(0,current.start)+'<div class="version-label">Version RELEASE</div>'+html.slice(current.end);
}
function validateTransition(base,current){
 const intent=current.intent;
 if(!intent||intent.id===base.intent?.id||intent.from!==base.version||intent.parent!==(base.intent?.id||'legacy')||current.version!==nextVersion(base.version,intent.kind)){
  throw Error('Stale or missing release intent: reconcile with the current main release and prepare again');
 }
}
export function prepareRelease({baseHtml,currentHtml,product,kind='minor',newId=randomUUID}){
 const base=parseReleaseHtml(baseHtml),current=parseReleaseHtml(currentHtml);
 const unchanged=current.version===base.version&&sameIntent(current.intent,base.intent);
 if(!product){
  if(!unchanged)throw Error('Release metadata changed without product/distributable changes');
  return {status:'not-a-product-release',html:currentHtml,version:current.version};
 }
 if(!unchanged){
  validateTransition(base,current);
  if(current.intent.kind!==kind)throw Error('Release already prepared as '+current.intent.kind+'; do not increment the same intent twice');
  return {status:'already-prepared',html:currentHtml,version:current.version,intent:current.intent};
 }
 const intent={id:newId(),from:base.version,parent:base.intent?.id||'legacy',kind};
 if(!new RegExp('^'+uuidPattern+'$').test(intent.id)||intent.id===intent.parent)throw Error('Invalid or repeated release intent identifier');
 const version=nextVersion(base.version,kind),html=metadata(currentHtml,version,intent);
 validateTransition(base,parseReleaseHtml(html));
 return {status:'prepared',html,version,intent};
}
export function checkRelease({baseHtml,currentHtml,product,legacyBootstrap}){
 const base=parseReleaseHtml(baseHtml),current=parseReleaseHtml(currentHtml);
 const unchanged=current.version===base.version&&sameIntent(current.intent,base.intent);
 if(!product){
  if(!unchanged)throw Error('Release metadata changed without product/distributable changes');
  return {status:'unchanged',version:current.version};
 }
 // One bounded transition lets the already-prepared 28.39 legacy release land before managed releases.
 // No unmarked product change is exempt after this transition or after either side has an intent.
 if(legacyBootstrap&&!base.intent&&!current.intent){
  const [from,to,...rest]=legacyBootstrap.split(':');
  if(rest.length||nextVersion(from)!==to)throw Error('Invalid legacy bootstrap transition');
  if(base.version===from&&current.version===to)return {status:'legacy-bootstrap-transition',version:current.version};
 }
 validateTransition(base,current);
 return {status:'release-verified',version:current.version,intent:current.intent};
}

const staticRuntime=new Set(['index.html','404.html','manifest.webmanifest','THSarabun.ttf','styles.css','row-leaflet.css','src/manifest.json']);
function manifestPaths(json){
 const manifest=JSON.parse(json),entries=Object.entries(manifest);
 if(!entries.length||entries.some(([target,files])=>!target||!Array.isArray(files)||!files.every(f=>typeof f==='string'&&f.length)))throw Error('Invalid runtime manifest');
 return new Set(entries.flatMap(([target,files])=>[target,...files]));
}
export function buildToolRelevantParts(source){
 const s=normalize(source),markers=["if(mode==='source'){","}else if(mode==='build'){","}else if(mode==='serve'){"];
 const positions=markers.map(m=>s.indexOf(m));
 if(positions.some((p,i)=>p<0||s.indexOf(markers[i],p+1)>=0)||!(positions[0]<positions[1]&&positions[1]<positions[2]))return null;
 return [s.slice(0,positions[0]),s.slice(positions[1],positions[2])];
}
export function releaseProductPaths({paths,readBase,readCurrent}){
 const members=new Set([...manifestPaths(readBase('src/manifest.json')),...manifestPaths(readCurrent('src/manifest.json'))]);
 return [...new Set(paths)].filter(file=>{
  if(file==='index.html')return normalize(stripReleaseMetadata(readBase(file)))!==normalize(stripReleaseMetadata(readCurrent(file)));
  if(file==='tools.mjs'){
   const before=buildToolRelevantParts(readBase(file)),after=buildToolRelevantParts(readCurrent(file));
   return !before||!after||JSON.stringify(before)!==JSON.stringify(after);
  }
  return staticRuntime.has(file)||members.has(file)||file.startsWith('icons/')||file.startsWith('highway-reference-v1/');
 }).sort();
}

const git=(cwd,args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:16*1024*1024});
function resolveCommit(cwd,ref){
 if(!ref||ref.startsWith('-'))throw Error('Specify a valid Git base/head ref');
 const commit=git(cwd,['rev-parse','--verify',ref+'^{commit}']).trim();
 if(!/^[a-f0-9]{40,64}$/.test(commit))throw Error('Invalid Git commit');
 return commit;
}
function assertAncestor(cwd,base,head){
 const result=spawnSync('git',['merge-base','--is-ancestor',base,head],{cwd,encoding:'utf8'});
 if(result.status!==0)throw Error('Release base is not an ancestor of candidate; merge/reconcile current main before preparing/checking');
}
function changedPaths(cwd,base,head){
 const args=['diff','--no-renames','--name-only','-z',base,...(head?[head]:[]),'--'];
 const paths=git(cwd,args).split('\0').filter(Boolean);
 if(!head)paths.push(...git(cwd,['ls-files','--others','--exclude-standard','-z']).split('\0').filter(Boolean));
 return paths;
}
function releaseAnchor(cwd,head){
 const readAt=(sha,file)=>git(cwd,['show',sha+':'+file]),visible=parseReleaseHtml(readAt(head,'index.html'));
 const visits=git(cwd,['log','--first-parent','--format=%H',head,'--','index.html']).trim().split(/\r?\n/).filter(Boolean);
 let anchor;
 for(const sha of visits){
  const item=parseReleaseHtml(readAt(sha,'index.html'));
  if(item.version!==visible.version||!sameIntent(item.intent,visible.intent))break;
  anchor=sha;
 }
 if(!anchor)throw Error('Cannot establish the current release anchor');
 const paths=releaseProductPaths({paths:changedPaths(cwd,anchor,head),readBase:f=>readAt(anchor,f),readCurrent:f=>readAt(head,f)});
 if(paths.length)throw Error('Unversioned product changes after the current release intent: '+paths.join(', '));
 return {anchor,visible,readAt};
}
function verifyUnchangedHead(cwd,head,legacyBootstrap){
 const {anchor,visible,readAt}=releaseAnchor(cwd,head);
 const lineage=git(cwd,['rev-list','--parents','-n','1',anchor]).trim().split(/\s+/);
 if(lineage[0]!==anchor||lineage.some(value=>!/^[a-f0-9]{40,64}$/.test(value)))throw Error('Cannot verify release anchor parents');
 const previous=lineage[1];
 if(!previous){if(visible.intent)throw Error('Managed release intent has no verifiable parent');return;}
 if(!visible.intent&&legacyBootstrap){
  const [from,to,...rest]=legacyBootstrap.split(':');
  if(rest.length||nextVersion(from)!==to)throw Error('Invalid legacy bootstrap transition');
  if(visible.version===from)return; // Known pre-adoption 28.38 baseline.
 }
 const paths=releaseProductPaths({paths:changedPaths(cwd,previous,anchor),readBase:f=>readAt(previous,f),readCurrent:f=>readAt(anchor,f)});
 checkRelease({baseHtml:readAt(previous,'index.html'),currentHtml:readAt(anchor,'index.html'),product:paths.length>0,legacyBootstrap});
}
function withPrepareLock(cwd,fn){
 const lock=path.resolve(cwd,git(cwd,['rev-parse','--git-path','pn-release-prepare.lock']).trim());
 let fd;
 try{fd=openSync(lock,'wx');}
 catch(error){if(error.code==='EEXIST')throw Error('Release prepare already running or a stale lock exists on this worktree; verify the prior process before clearing it');throw error;}
 try{return fn();}
 finally{closeSync(fd);unlinkSync(lock);}
}
function replaceIndex(cwd,html){
 const target=path.join(cwd,'index.html'),temporary=path.join(cwd,'.pn-release-index-'+randomUUID()+'.tmp');
 try{writeFileSync(temporary,html,{encoding:'utf8',flag:'wx',mode:statSync(target).mode});renameSync(temporary,target);}
 finally{if(existsSync(temporary))unlinkSync(temporary);}
}
export function runReleaseCommand({cwd=process.cwd(),mode,baseRef,headRef='HEAD',kind='minor',legacyBootstrap}){
 const root=git(cwd,['rev-parse','--show-toplevel']).trim();
 if(path.relative(realpathSync.native(cwd),realpathSync.native(root)))throw Error('Run release commands from the repository root');
 const base=resolveCommit(cwd,baseRef),head=resolveCommit(cwd,headRef);
 assertAncestor(cwd,base,head);
 const readBase=file=>git(cwd,['show',base+':'+file]);
 if(mode==='check'){
  const readCurrent=file=>git(cwd,['show',head+':'+file]),paths=releaseProductPaths({paths:changedPaths(cwd,base,head),readBase,readCurrent});
  const result=checkRelease({baseHtml:readBase('index.html'),currentHtml:readCurrent('index.html'),product:paths.length>0,legacyBootstrap});
  if(result.status==='unchanged')verifyUnchangedHead(cwd,head,legacyBootstrap);
  return {...result,base,head,paths};
 }
 if(mode!=='prepare'||headRef!=='HEAD'||legacyBootstrap)throw Error('Invalid prepare command options');
 if(base!==resolveCommit(cwd,'refs/remotes/origin/main'))throw Error('Prepare base differs from locally known origin/main; refresh/reconcile current main first');
 return withPrepareLock(cwd,()=>{
  releaseAnchor(cwd,base);
  const readCurrent=file=>readFileSync(path.join(cwd,file),'utf8'),paths=releaseProductPaths({paths:changedPaths(cwd,base),readBase,readCurrent});
  const currentHtml=readCurrent('index.html'),result=prepareRelease({baseHtml:readBase('index.html'),currentHtml,product:paths.length>0,kind});
  if(base!==resolveCommit(cwd,'refs/remotes/origin/main')||head!==resolveCommit(cwd,'HEAD'))throw Error('Release base or candidate HEAD changed during prepare; retry on the current tree');
  if(result.status==='prepared')replaceIndex(cwd,result.html);
  const {html,...summary}=result;
  return {...summary,base,head,paths};
 });
}
function cli(args){
 const [mode,...rest]=args,opts={mode};const seen=new Set();
 for(let i=0;i<rest.length;i++){
  const flag=rest[i];if(seen.has(flag))throw Error('Duplicate option '+flag);seen.add(flag);
  if(flag==='--major'){if(mode!=='prepare')throw Error('--major is prepare-only');opts.kind='major';continue;}
  const key={'--base':'baseRef','--head':'headRef','--legacy-bootstrap':'legacyBootstrap'}[flag];
  if(!key||!rest[i+1]||rest[i+1].startsWith('--'))throw Error('Unknown or missing option '+flag);
  opts[key]=rest[++i];
 }
 if(!opts.baseRef)throw Error('Use prepare --base <current origin/main SHA> [--major], or check --base <base SHA> [--head HEAD]');
 if(mode==='prepare'&&seen.has('--head'))throw Error('--head is check-only');
 const result=runReleaseCommand(opts);
 console.log('Release version:',result.version,'·',result.status,'·',result.paths.length,'product path(s)');
 if(result.intent)console.log('Intent:',result.intent.id,'from',result.intent.from,result.intent.kind);
 if(result.status==='legacy-bootstrap-transition')console.log('Legacy 28.39 transition only; next product release requires a managed intent.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{cli(process.argv.slice(2));}catch(error){console.error('Release version blocked:',error.message);process.exitCode=1;}
}
