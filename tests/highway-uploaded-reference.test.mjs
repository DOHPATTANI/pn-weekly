import test from 'node:test';
import assert from 'node:assert/strict';
import {parseUploadedReferenceAsset,readUploadedReference,uploadedReferencePaths} from '../src/highway-uploaded-reference.js';
const path=uploadedReferencePaths[0],kind='main',scope={routeCode:'0042',sectionCode:'0201',kind};
const pair={outbound:[[101.2,6.7],[101.3,6.75]],inbound:[[101.3,6.76],[101.2,6.71]]};
const doc={version:1,...scope,...pair}, json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json'}});
test('strict scope, shape, only display geometry',()=>{
 assert.equal(uploadedReferencePaths.length,10);
 assert.deepEqual(parseUploadedReferenceAsset(JSON.stringify(doc),path),pair);
 for(const wrong of [{...doc,sectionCode:'0202'},{...doc,kind:'parallel'},{...doc,sourceName:'do not ship'},{...doc,outbound:[[101,6,4],[102,7]]},{...doc,inbound:[[0,0],[0,1]]}])
  assert.equal(parseUploadedReferenceAsset(JSON.stringify(wrong),path),null);
});
test('one same-origin read, never probes for unsupported keys',async()=>{
 const calls=[];
 const fetcher=(url,options)=>{calls.push([url.href,options]);return json(doc);};
 const base='https://example.test/pn-weekly/highway-uploaded-reference.js';
 assert.equal(await readUploadedReference({...scope,kind:'parallel'},{base,fetcher}),null);
 assert.equal(await readUploadedReference({...scope,sectionCode:'9999'},{base,fetcher}),null);
 assert.deepEqual(calls,[]);
 assert.deepEqual(await readUploadedReference(scope,{base,fetcher}),pair);
 assert.deepEqual(calls,[[new URL(path,base).href,{cache:'no-store',credentials:'same-origin',redirect:'error'}]]);
});
test('public absent or invalid data stays empty; only loopback can read private preview fallback',async()=>{
 const calls=[];const fetcher=url=>{calls.push(url.pathname);return calls.length===1?json({},404):json({sections:{'0042/0201/main':pair}});};
 assert.equal(await readUploadedReference(scope,{base:'https://example.test/pn-weekly/highway-uploaded-reference.js',fetcher}),null);
 assert.equal(calls.length,1);calls.length=0;
 assert.deepEqual(await readUploadedReference(scope,{base:'http://127.0.0.1:4175/highway-uploaded-reference.js',fetcher}),pair);
 assert.deepEqual(calls,['/'+path,'/verified-upload-direction-reference.json']);
});
