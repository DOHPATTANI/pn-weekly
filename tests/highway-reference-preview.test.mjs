import test from 'node:test';
import assert from 'node:assert/strict';
import {clipHighwayReference} from '../src/highway-map.js';

const geometry = {type:'LineString',coordinates:[[101,7],[101.001,7],[101.001,7.001]]};
test('use exact existing corners, clip ends, and preserve pin order without mutating source',()=>{
 const snapshot=structuredClone(geometry);
 const a=[101.0005,7.00002], b=[101.00098,7.0005];
 const expected=[[101.0005,7],[101.001,7],[101.001,7.0005]];
 const round=pairs=>pairs?.map(p=>p.map(n=>Number(n.toFixed(6))));
 assert.deepEqual(round(clipHighwayReference(geometry,a,b)),expected);
 assert.deepEqual(round(clipHighwayReference(geometry,b,a)),expected.slice().reverse());
 assert.deepEqual(geometry,snapshot);
});
test('reject distant or coincident pins, multipart, and malformed source without bridging',()=>{
 assert.equal(clipHighwayReference(geometry,[101,7.01],[101.001,7]),null);
 assert.equal(clipHighwayReference(geometry,[101,7],[101,7]),null);
 assert.equal(clipHighwayReference({type:'MultiLineString',coordinates:[geometry.coordinates,geometry.coordinates]},[101,7],[101.001,7]),null);
 assert.equal(clipHighwayReference({type:'LineString',coordinates:[[101,7],[null,7],[101.001,7]]},[101,7],[101.001,7]),null);
});
test('reject ambiguous doubled-back reference when a pin is equally close to two distant parts',()=>{
 const doubled={type:'LineString',coordinates:[[101,7],[101.004,7],[101.004,7.00010],[101,7.00010]]};
 assert.equal(clipHighwayReference(doubled,[101.002,7.00005],[101.0036,7]),null);
});
