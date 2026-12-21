import assert from 'node:assert/strict';
import test from 'node:test';
import { exportHighwayGis,importHighwayGis } from '../src/highway-gis-codec.js';
import { gisFixture } from './fixtures/highway-gis-codec.mjs';

for(const format of ['geojson','shapefile'])test(format+' preserves separated lines, Thai labels and business identifiers',async()=>{
 const blob=exportHighwayGis(format,gisFixture);
 assert.deepEqual(await importHighwayGis(format,blob.bytes),gisFixture);
});

test('GIS codec rejects invalid and unsupported geometry rather than dropping it',()=>{
 for(const coordinates of [[[101,6],[101,6]],[[101,6],[181,6]],[[101,6],[101.1,6.1,1]]]){
  const fc=structuredClone(gisFixture);fc.features[1].geometry.coordinates=coordinates;
  assert.throws(()=>exportHighwayGis('geojson',fc));
 }
 const fc={...gisFixture,crs:{type:'name',properties:{name:'EPSG:3857'}}};
 assert.throws(()=>exportHighwayGis('geojson',fc));
});

test('Shapefile rejects tampered bytes and cannot silently truncate Thai attributes',async()=>{
 const zip=exportHighwayGis('shapefile',gisFixture).bytes;
 zip[40]^=1;
 await assert.rejects(()=>importHighwayGis('shapefile',zip),/ZIP/);
 const fc=structuredClone(gisFixture);
 fc.features[0].properties.section_name='ท'.repeat(85);
 assert.throws(()=>exportHighwayGis('shapefile',fc),/ยาวเกิน/);
});
