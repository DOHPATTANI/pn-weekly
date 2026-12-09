import assert from 'node:assert/strict';
import test from 'node:test';
import { clipCalibratedConstructionReference as clip } from '../src/construction-stations.js';

const geometry = { type:'LineString', coordinates:[[101.20,6.81],[101.21,6.82],[101.22,6.81],[101.23,6.82]] };
const calibration = {
 sectionId:'42-0201', geometryRevision:3,
 anchors:[{vertexIndex:0,stationM:69000},{vertexIndex:1,stationM:69759.25},{vertexIndex:3,stationM:72500}]
};
const base = { geometry, sectionId:'42-0201', geometryRevision:3, calibration, kmStartM:69759.25, kmEndM:72500 };

test('clips exact internal stations and preserves the reference path and source', () => {
 const before = structuredClone(base);
 const out = clip(base);
 assert.deepEqual(out.coordinates, geometry.coordinates.slice(1));
 assert.notEqual(out.coordinates[0], geometry.coordinates[1]);
 assert.deepEqual(base, before);
 assert.deepEqual(clip({...base,kmStartM:72500,kmEndM:69759.25}).coordinates, geometry.coordinates.slice(1).reverse());
});

test('does not fabricate intermediate coordinates and checks section and revision', () => {
 assert.equal(clip({...base,kmStartM:69759.26}),null);
 assert.equal(clip({...base,kmStartM:'69759.25'}),null);
 assert.equal(clip({...base,geometryRevision:2}),null);
 assert.equal(clip({...base,sectionId:'other'}),null);
 assert.equal(clip({...base,calibration:null}),null);
});

test('rejects invalid anchors, wrong order, duplicates, and multipart geometry', () => {
 for (const anchors of [
  [null,...calibration.anchors.slice(1)],
  [...calibration.anchors].reverse(),
  [...calibration.anchors.slice(0,2),{vertexIndex:3,stationM:69500}],
  [...calibration.anchors.slice(0,2),{vertexIndex:3,stationM:69759.25}],
  [...calibration.anchors.slice(0,2),{vertexIndex:4,stationM:72500}]
 ]) assert.equal(clip({...base,calibration:{...calibration,anchors}}),null);
 assert.equal(clip({...base,geometry:{type:'MultiLineString',coordinates:[geometry.coordinates,geometry.coordinates]}}),null);
});

test('supports measured reverse geometry without changing the contract direction', () => {
 const ref = { type:'LineString', coordinates:[...geometry.coordinates].reverse() };
 const rev = [{vertexIndex:0,stationM:72500},{vertexIndex:2,stationM:69759.25},{vertexIndex:3,stationM:69000}];
 assert.deepEqual(clip({...base,geometry:ref,calibration:{...calibration,anchors:rev}}).coordinates,geometry.coordinates.slice(1));
});
