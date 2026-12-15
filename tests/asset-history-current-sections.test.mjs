import assert from 'node:assert/strict';
import test from 'node:test';
import { assetHistoryRows, currentAssetHistoryCatalog as catalog } from '../src/data-rules.js';

const currentAssetHistoryCatalog=(sections,assets)=>catalog(sections,assets,name=>String(name??'').trim());
const current={id:'42-0201',routeNumber:'0042',controlSection:'0201',sectionName:'Current'};
const legacy={routeNumber:'42',controlSection:'0201',sectionName:'Current',contractCount:10};

test('one current label per section with contracts; retain both sortable lookup aliases',()=>{
 const currentLookup={...current,contractCount:2};
 const actual=currentAssetHistoryCatalog([current,{...current,id:'other',controlSection:'0202'}],[legacy,currentLookup,{...legacy,controlSection:'9999'}]);
 assert.deepEqual(actual,[{...current,aliases:[{routeNumber:'42',controlSection:'0201'},{routeNumber:'0042',controlSection:'0201'}]}]);
 assert.deepEqual(currentAssetHistoryCatalog([current],[{...legacy,contractCount:0}]),[]);
});
test('ambiguous normalized rows never select a different section',()=>{
 assert.deepEqual(currentAssetHistoryCatalog([current,{...current,routeNumber:'42',id:'duplicate'}],[legacy]),[]);
});
test('history includes alias spans, deduplicates the same span and excludes another section',()=>{
 const aliases=currentAssetHistoryCatalog([current],[legacy,{...current,contractCount:1}])[0].aliases;
 const start={routeNumber:'42',controlSection:'0201',kmStart:'69+759',kmEnd:'77+300',direction:'RT'};
 const end={...start,routeNumber:'0042'};
 const other={...start,controlSection:'0202'};
 const rows=assetHistoryRows({contractRegistry:[{id:'a',year:2569,segments:[start,end],quantity:7},{id:'b',year:2569,segments:[other]},{id:'c',year:2568,segments:[start]}]},{...current,aliases,year:2569});
 assert.equal(rows.length,1);
 assert.equal(rows[0].segments.length,1);
 assert.equal(rows[0].quantity,7);
 assert.equal(start.routeNumber,'42');
});

test('legacy name fallback applies only without a stable ID or an exact code match',()=>{
 const differentRoad={...legacy,routeNumber:'743'};
 assert.equal(currentAssetHistoryCatalog([current],[differentRoad])[0].id,current.id);
 assert.deepEqual(currentAssetHistoryCatalog([current],[{...differentRoad,sectionName:'Another section'}]),[]);
 const other={...current,routeNumber:'0743',id:'other'};
 assert.equal(currentAssetHistoryCatalog([current,other],[differentRoad])[0].id,other.id);
});


test('current label follows a stable binding after rename; never use a mutable name to override identity',()=>{
 const renamed={...current,sectionName:'Renamed current section'};
 const another={...current,id:'other',routeNumber:'0043'};
 assert.equal(currentAssetHistoryCatalog([renamed,another],[legacy])[0].sectionName,renamed.sectionName);
 assert.equal(currentAssetHistoryCatalog([renamed,another],[{...legacy,routeNumber:'9742',highwaySectionId:current.id}])[0].id,current.id);
 assert.deepEqual(currentAssetHistoryCatalog([renamed,another],[{...legacy,highwaySectionId:'retired-id'}]),[]);
 assert.deepEqual(currentAssetHistoryCatalog([renamed,another],[{...legacy,highwaySectionId:another.id}]),[]);
 assert.deepEqual(currentAssetHistoryCatalog([renamed,{...renamed,id:'duplicate'}],[legacy]),[]);
 assert.equal(currentAssetHistoryCatalog([renamed,{...renamed,id:'duplicate'}],[{...legacy,highwaySectionId:current.id}])[0].id,current.id);
});
