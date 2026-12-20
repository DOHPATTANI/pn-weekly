import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('../src/highway-direction-longdo.js',import.meta.url),'utf8').replace('export function','function');
const overlays=new Set(), events=new Set(), positions=[], queued=[];
let cameraLocation={lon:25,lat:13},zoom=12,fitBounds;
const originalSelect=()=>{}, received=[];
class Marker {constructor(position,options){this.point=position;this.options=options;} location(){return this.point;} }
class Polyline {constructor(path){this.path=path;}}
const map={Overlays:{add:v=>overlays.add(v),remove:v=>overlays.delete(v)},Event:{bind:(k,v)=>events.add(v),unbind:(k,v)=>events.delete(v)},resize(){positions.push('resize');}, location(next){if(next)cameraLocation={lon:next.lon,lat:next.lat};else return cameraLocation;},zoom(next){if(next)zoom=next;else return zoom;},bound(next){fitBounds=next;cameraLocation={lon:30,lat:12};zoom=15;}};
const camera={ownerDocument:{createComment(){return{isConnected:true,replaceWith(n){assert.equal(n,camera);positions.push('restored');}};}},isConnected:true,before(n){assert.equal(n.isConnected,true);}};
const host={hidden:true,append(n){assert.equal(n,camera);positions.push('borrowed');}};
const handle={ready:true,map,container:camera,onSelectSection:originalSelect};
let current=handle;
const sandbox={window:{longdo:{Marker,Polyline}},requestAnimationFrame:fn=>queued.push(fn),host,getHandle:()=>current,
 onDrop:(key,point)=>{received.push([key,point.lon,point.lat]);return true;}};
const editor=vm.runInNewContext(src+'\nborrowPnDirectionalCamera(host,getHandle,onDrop)',sandbox);
const line=Array.from({length:404},(_,i)=>[30+i*.001,12+i*.0005]);
editor.show(line);editor.editable(true);queued.shift()();
assert.equal(fitBounds.minLon,30);assert.equal(fitBounds.maxLon,30.403);assert.equal(zoom,15);
assert.equal(handle.onSelectSection,null);
assert.equal(overlays.size,3);
assert.equal([...overlays].find(x=>x instanceof Polyline).path.length,404);
const callback=[...events][0], marker=[...overlays].find(x=>x instanceof Marker);
assert.equal(callback(new Marker({lon:33,lat:13})),false);
assert.equal(events.has(callback),true);
marker.point={lon:32,lat:13};
assert.equal(callback(marker),true);
assert.deepEqual(received,[['a',32,13]]);
assert.deepEqual(line[0],[30,12]);
// Open a different direction in the same frame while callbacks for the old loan are queued.
const reverse=line.slice().reverse().map(([x,y])=>[x+1,y]);
editor.clear();editor.show(reverse);
assert.deepEqual(cameraLocation,{lon:25,lat:13});assert.equal(zoom,12);
const resizeBefore=positions.filter(x=>x==='resize').length;
queued.shift()();assert.equal(positions.filter(x=>x==='resize').length,resizeBefore);
queued.shift()();assert.equal(fitBounds.minLon,31);assert.equal(zoom,15);
assert.equal(callback(marker),false);assert.deepEqual(received,[['a',32,13]]);
editor.dispose();queued.shift()();assert.equal(callback(marker),false);
assert.deepEqual(cameraLocation,{lon:25,lat:13});assert.equal(zoom,12);
assert.equal(handle.onSelectSection,originalSelect);assert.equal(host.hidden,true);
assert.equal(overlays.size,0);assert.equal(events.size,0);
assert.equal(positions.filter(x=>x==='borrowed').length,2);
assert.equal(positions.filter(x=>x==='restored').length,2);
