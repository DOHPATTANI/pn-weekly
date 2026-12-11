import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferenceDraft,applyReferenceDraft} from '../src/highway-reference-draft.js';
import {clipHighwayReference} from '../src/highway-map.js';

const points = [[101.25,6.8691],[101.251,6.8691],[101.251,6.8701]];
const scope = JSON.stringify(['qa-section',3,'reference']);
const start = () => createReferenceDraft(scope, points);
const apply = (draft, type, props={}) => applyReferenceDraft(draft,{scope,type,...props},clipHighwayReference);

test('insert, move, remove and midpoint change only the current scoped draft', () => {
 const old = start();
 const mid = apply(old,'midpoint',{index:0}).draft;
 assert.equal(mid.current.points.length,4);
 const shifted=apply(mid,'move',{index:1,point:[101.2505,6.86895]}).draft;
 const deleted=apply(shifted,'remove',{index:1}).draft;
 assert.deepEqual(deleted.current.points,points);
 const added=apply(deleted,'insert',{index:1,point:[101.2505,6.86895]}).draft;
 assert.equal(added.current.points.length,4);
 assert.deepEqual(added.current.points[0],old.current.points[0]);
 assert.deepEqual(added.current.points.at(-1),old.current.points.at(-1));
 assert.deepEqual(old.current.points,points);
});

test('undo, redo, restore and stale geometry revision are safe', () => {
 const old=start(), more=apply(old,'midpoint',{index:0}).draft;
 const undo=apply(more,'undo').draft;
 assert.deepEqual(undo.current,old.current);
 assert.deepEqual(apply(undo,'redo').draft.current,more.current);
 assert.deepEqual(apply(more,'restore').draft.current,old.current);
 assert.equal(apply(more,'remove',{scope:JSON.stringify(['qa-section',4,'reference']),index:1}).draft,more);
 for (const type of ['move','remove']) assert.equal(apply(more,type,{index:0,point:points[1]}).draft,more);
});

test('using real PN clip preserves independent A/B input and rejects far/ambiguous selections', () => {
 const draft=start(), geom={type:'LineString',coordinates:structuredClone(points)};
 const first=points[0].slice(), last=points.at(-1).slice();
 const result=apply(draft,'calculate',{referenceScope:scope,geometry:geom,start:last,end:first});
 assert.equal(result.ok,true);
 assert.equal(result.draft.current.mode,'reference');
 assert.deepEqual(result.draft.current.points,points.slice().reverse());
 assert.deepEqual(geom.coordinates,points);
 assert.deepEqual(last,points.at(-1));
 const far=apply(draft,'calculate',{referenceScope:scope,geometry:geom,start:last,end:[101.5,7.8]});
 assert.equal(far.ok,false);
 assert.equal(far.draft,draft);
});
