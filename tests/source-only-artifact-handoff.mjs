import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {appendFile,cp,lstat,mkdir,readFile,readdir,rename,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const checkSha=(sha,label)=>assert.match(sha??'',/^[a-f0-9]{40}$/,`Invalid ${label} commit`);
const checkHash=(sha,label)=>assert.match(sha??'',/^[a-f0-9]{64}$/,`Invalid ${label} SHA-256`);
const manifestName='source-only-handoff.json';
const entries=async folder=>(await readdir(folder)).sort();
const regular=async (file,kind)=>assert.ok((await lstat(file))[kind](),`Unexpected file type: ${file}`);

async function snapshot(root,folder=root){
 await regular(folder,'isDirectory');
 const result={};
 for(const name of await entries(folder)){
  assert.match(name,/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/,'Unsafe relative artifact name');
  const file=path.join(folder,name),info=await lstat(file);
  if(info.isDirectory()) Object.assign(result,await snapshot(root,file));
  else{
   assert.ok(info.isFile(),'Non-regular artifact member: '+file);
   result[path.relative(root,file).split(path.sep).join('/')]=digest(await readFile(file));
  }
 }
 return Object.fromEntries(Object.entries(result).sort(([a],[b])=>a<b?-1:a>b?1:0));
}

export async function writeHandoff({dist,output,verified,commit,comparisonBase}){
 checkSha(commit,'candidate');
 checkSha(comparisonBase,'comparison base');
 assert.notEqual(commit,comparisonBase,'A QA candidate must identify a distinct base');
 const files=await snapshot(dist);
 assert.deepEqual(files,verified,'Only the verified candidate dist can enter the handoff');
 await mkdir(output);
 await cp(dist,path.join(output,'dist'),{recursive:true,errorOnExist:true,force:false});
 assert.deepEqual(await snapshot(path.join(output,'dist')),files,'Candidate changed while packaging');
 const bytes=Buffer.from(JSON.stringify({format:1,commit,comparisonBase,files},null,2)+'\n');
 await writeFile(path.join(output,manifestName),bytes,{flag:'wx'});
 return digest(bytes);
}

export async function verifyHandoff({input,expectedDigest,commit,comparisonBase}){
 checkHash(expectedDigest,'producer manifest');
 checkSha(commit,'candidate');
 checkSha(comparisonBase,'comparison base');
 await regular(input,'isDirectory');
 assert.deepEqual(await entries(input),['dist',manifestName],'Unexpected artifact wrapper files');
 const manifest=path.join(input,manifestName);
 await regular(manifest,'isFile');
 const bytes=await readFile(manifest);
 assert.equal(digest(bytes),expectedDigest,'Manifest does not match the independent producer digest');
 const doc=JSON.parse(bytes);
 assert.deepEqual(Object.keys(doc).sort(),['commit','comparisonBase','files','format']);
 assert.equal(doc.format,1);
 assert.equal(doc.commit,commit,'Wrong candidate commit');
 assert.equal(doc.comparisonBase,comparisonBase,'Wrong comparison base');
 const dist=path.join(input,'dist');
 const received=await snapshot(dist);
 assert.deepEqual(received,doc.files,'Downloaded candidate file paths or bytes differ');
 const app=await readFile(path.join(dist,'app.js'),'utf8');
 const offline=JSON.parse(app.match(/const PN_OFFLINE_DIGESTS=(\{[^\r\n]*\});/)?.[1]??'null');
 assert.ok(offline&&Object.keys(offline).length>0,'Offline cache member list is empty');
 for(const [name,expected] of Object.entries(offline)){
  checkHash(expected,'offline member '+name);
  assert.equal(received[name],expected,'Offline cache byte hash mismatch: '+name);
 }
 const html=await readFile(path.join(dist,'index.html'),'utf8');
 for(const name of ['app.js','styles.css']){
  checkHash(received[name],name);
  assert.ok(html.includes('"'+name+'?v='+received[name].slice(0,16)+'"'),'Entry fingerprint mismatch: '+name);
 }
 return {files:Object.keys(received).length,offline:Object.keys(offline).length};
}

export async function rehearseHandoff(dist,scratch,verified){
 const one=path.join(scratch,'handoff'),two=path.join(scratch,'received');
 const commit='a'.repeat(40),comparisonBase='b'.repeat(40);
 const expectedDigest=await writeHandoff({dist,output:one,verified,commit,comparisonBase});
 await cp(one,two,{recursive:true});
 const args={input:two,expectedDigest,commit,comparisonBase};
 const got=await verifyHandoff(args);
 await assert.rejects(verifyHandoff({...args,commit:'c'.repeat(40)}),/Wrong candidate commit/);
 await assert.rejects(verifyHandoff({...args,comparisonBase:'c'.repeat(40)}),/Wrong comparison base/);
 const member=path.join(two,'dist','highway-controller.js'),held=member+'.hold';
 await rename(member,held);
 await assert.rejects(verifyHandoff(args),/file paths or bytes differ/);
 await rename(held,member);
 const unexpected=path.join(two,'dist','unexpected.txt');
 await writeFile(unexpected,'unlisted');
 await assert.rejects(verifyHandoff(args),/file paths or bytes differ/);
 await rm(unexpected);
 await appendFile(member,'tampered');
 await assert.rejects(verifyHandoff(args),/file paths or bytes differ/);
 // Re-basing a manifest checksum inside the artifact never changes producer job output.
 const manifest=path.join(two,manifestName);
 const spoof=JSON.parse(await readFile(manifest,'utf8'));
 spoof.files['highway-controller.js']=digest(await readFile(member));
 await writeFile(manifest,JSON.stringify(spoof));
 await assert.rejects(verifyHandoff(args),/independent producer digest/);
 console.log(`Local copied handoff: ${got.files} file hashes, ${got.offline} offline digests, tamper/path/wrong-revision gates passed.`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input]=process.argv.slice(2);
 assert.ok(input,'Usage: node tests/source-only-artifact-handoff.mjs <downloaded-folder>');
 const result=await verifyHandoff({input,expectedDigest:process.env.PN_QA_MANIFEST_SHA256,
  commit:process.env.GITHUB_SHA,comparisonBase:process.env.PN_QA_COMPARISON_BASE});
 console.log(`Downloaded verified candidate without rebuilding: ${result.files} files, ${result.offline} offline digests.`);
}
