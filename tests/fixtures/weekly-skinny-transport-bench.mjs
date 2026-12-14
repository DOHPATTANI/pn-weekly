import {createServer} from 'node:http';
import {once} from 'node:events';
import {gzipSync} from 'node:zlib';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const profiles=[{latencyMs:80,bandwidthBps:125000},{latencyMs:80,bandwidthBps:32000}];
const median=ns=>Number([...ns].sort((a,b)=>a-b)[Math.floor(ns.length/2)].toFixed(3));

export async function syntheticWeeklyTransport(variants,queries){
 let profile;
 const server=createServer(async(req,res)=>{
  const route=req.url?.slice(1);
  if(!Object.hasOwn(queries,route)){res.writeHead(404).end();return;}
  try {
   const start=performance.now();
   const value=await queries[route]();
   const serverMs=performance.now()-start;
   const json=JSON.stringify(value);
   const zipped=gzipSync(json);
   await sleep(profile.latencyMs);
   res.writeHead(200,{'Content-Type':'application/json','Content-Encoding':'gzip',
    'Content-Length':zipped.length,'X-Fixture-Json-Bytes':Buffer.byteLength(json),
    'X-Fixture-Db-Ms':serverMs.toString()});
   const epoch=performance.now();
   for(let offset=0;offset<zipped.length;offset+=256){
    const end=Math.min(offset+256,zipped.length);
    const wait=epoch+(end*1000/profile.bandwidthBps)-performance.now();
    if(wait>0) await sleep(wait);
    res.write(zipped.subarray(offset,end));
   }
   res.end();
  } catch (error) { res.destroy(error); }
 });
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const endpoint='http://127.0.0.1:'+server.address().port;
 try {
  for (profile of profiles) {
   const records={broad:[],targeted:[]};
   for(let round=0;round<9;round++){
    for(const route of round%2?['targeted','broad']:['broad','targeted']){
     const start=performance.now();
     const response=await fetch(endpoint+'/'+route);
     assert.equal(response.status,200);
     const value=await response.json();
     const elapsed=performance.now()-start;
     assert.deepEqual(value,variants[route]);
     if(round>=2)records[route].push({jsonBytes:Number(response.headers.get('X-Fixture-Json-Bytes')),
      gzipBytes:Number(response.headers.get('Content-Length')), dbMs:Number(response.headers.get('X-Fixture-Db-Ms')),elapsed});
    }
   }
   const result=Object.fromEntries(Object.entries(records).map(([name,x])=>[name,{
    jsonBytes:x[0].jsonBytes,gzipBytes:x[0].gzipBytes,dbMedianMs:median(x.map(v=>v.dbMs)),httpMedianMs:median(x.map(v=>v.elapsed))
   }]));
   console.log('WEEKLY TRANSPORT '+JSON.stringify({type:'loopback HTTP, server-paced synthetic network, actual gzip/fetch/decode',
    ...profile,warmup:2,n:7,result}));
  }
 }finally {
  server.closeAllConnections();
  await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
 }
}
