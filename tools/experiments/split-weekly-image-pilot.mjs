import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {chromiumLaunchOptions} from '../test-runtime.mjs';
import {chromium} from 'playwright';
// Local experiment only; outputs stay in ignored work/. Run from the repo root.
const output='work/split-image';
const source=await readFile('src/image-export.js','utf8');
const bundle=await readFile('app.js','utf8');
const signature='export async function exportImages(s,r,year,{collect=false}={}){';
const [prefix,body,...extra]=source.split(signature);
assert(prefix && body && extra.length===0,'Image export signature changed; review the pilot before using it');
const slices=bundle.split(source);
assert.equal(slices.length,2,'Rebuild app.js from source first');
const dependencies='fmt,wrapped,rowsFor,reportLayout,reportValues,summaryRows,reportTitle,download,weeklyImageFilename';
const renderer=signature.replace('{collect=false}={}','{collect=false, helpers}')+'\n const {'+dependencies+'}=helpers;'+body;
const shim=prefix+signature+`
 const {exportImages:render}=await import('./image-export.js');
 return render(s,r,year,{collect,helpers:{${dependencies}}});
}
`;
const splitBundle=slices.join(shim);
await mkdir(output,{recursive:true});
await Promise.all([writeFile(output+'/app.js',splitBundle),writeFile(output+'/image-export.js',renderer)]);
const routes={'/baseline.js':['app.js','text/javascript'],'/split/app.js':['work/split-image/app.js','text/javascript'],'/split/image-export.js':['work/split-image/image-export.js','text/javascript'],'/THSarabun.ttf':['THSarabun.ttf','font/ttf']};
const server=createServer(async (q,r)=>{
 if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<style>@font-face{font-family:"TH SarabunPSK";src:url("/THSarabun.ttf")}</style>');}
 const entry=routes[q.url];if(!entry){r.statusCode=404;return r.end();}
 r.setHeader('content-type',entry[1]);r.end(await readFile(entry[0]));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch(chromiumLaunchOptions(chromium));
try {
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 const requested=[];page.on('request',q=>requested.push(new URL(q.url()).pathname));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.evaluate(async()=>{window.base=await import('/baseline.js');window.split=await import('/split/app.js')});
 assert(!requested.includes('/split/image-export.js'),'image-only module loaded eagerly');
 const compare=await page.evaluate(async()=>{
  const state=base.normalizeState({version:1,projects:[],contractors:[],years:[2569],reports:[]});
  const report={start:'2026-12-07',end:'2026-12-13',entries:{},locked:false,funding:'DOH'};
  async function measure(app){
   const blobs=await app.exportImages(state,report,2569,{collect:true});
   return Promise.all(blobs.map(async (blob,i)=>({name:app.weeklyImageFilename(report,i+1,blobs.length),size:blob.size,digest:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('')})));
  }
  return [await measure(base),await measure(split)];
 });
 assert.deepEqual(compare[0],compare[1]);assert.equal(compare[1].length,1);assert.equal(requested.filter(path=>path==='/split/image-export.js').length,1);
 console.log({initialBundleBytesBefore:Buffer.byteLength(bundle),initialBundleBytesAfter:Buffer.byteLength(splitBundle),imageModuleBytes:Buffer.byteLength(renderer),moduleRequestsBeforeExport:0,moduleRequestsAfterExport:1,sameImageAndFilename:compare[1]});
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
