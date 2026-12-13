import assert from 'node:assert/strict';
import test from 'node:test';
import { segmentsFromForm,validateNewContractSegmentLinks,assetHistoryRows,inferSegmentDirectionSide,assetRouteDistance,registryCSV,parseRegistryCSV } from '../app.js';
const row=(form,i,fields)=>Object.entries(fields).forEach(([key,value])=>form.set('seg_'+i+'_'+key,value));
test('one contract keeps different work sides and exact intervals as independent rows',()=>{
 const form=new FormData();
 row(form,0,{requireSection:'1',highwaySectionId:'SEC-0201',routeNumber:'0042',controlSection:'0201',kmStart:'70+000',kmEnd:'71+000',direction:'LT+RT'});
 row(form,1,{requireSection:'1',highwaySectionId:'SEC-0201',routeNumber:'0042',controlSection:'0201',kmStart:'72+000',kmEnd:'73+000',direction:'LT'});
 validateNewContractSegmentLinks(form);
 assert.deepEqual(segmentsFromForm(form).map(x=>[x.highwaySectionId,x.kmStart,x.kmEnd,x.direction]),[['SEC-0201','70+000','71+000','LT+RT'],['SEC-0201','72+000','73+000','LT']]);
 assert.equal(inferSegmentDirectionSide([segmentsFromForm(form)[0]]),'ทั้งสองฝั่ง');
 assert.equal(inferSegmentDirectionSide([segmentsFromForm(form)[1]]),'ซ้ายทาง');
});
test('requires linked section and chosen side only for newly populated rows',()=>{
 const f=new FormData();
 row(f,0,{routeNumber:'42',controlSection:'0201',direction:''});
 row(f,1,{requireSection:'1'});
 validateNewContractSegmentLinks(f);
 row(f,1,{kmStart:'70+000'});
 assert.throws(()=>validateNewContractSegmentLinks(f),/เลือกตอนควบคุม/);
 row(f,1,{highwaySectionId:'SEC-0201'});
 assert.throws(()=>validateNewContractSegmentLinks(f),/เลือกฝั่ง/);
 assert.equal(inferSegmentDirectionSide(segmentsFromForm(f)),'ยังไม่ระบุฝั่ง');
});
test('history trusts section ID before legacy text and does not draw an unclassified side',()=>{
 const old={routeNumber:'42',controlSection:'0201',kmStart:'69+759',kmEnd:'70+000',direction:''};
 const scope={routeNumber:'0042',controlSection:'0201',sectionId:'SEC-0201',aliases:[old]};
 const yes={...old,routeNumber:'7777',highwaySectionId:'SEC-0201',kmStart:'70+000',kmEnd:'71+000',direction:'RT'};
 const no={...old,highwaySectionId:'ANOTHER',direction:'LT'};
 const rows=assetHistoryRows({contractRegistry:[{id:'a',year:2569,segments:[yes,no,old]}]},scope);
 assert.deepEqual(rows[0].segments,[yes,old]);
 assert.equal(rows[0].locationCount,2);
 assert.equal(inferSegmentDirectionSide([old]),'ยังไม่ระบุฝั่ง');
});

test('coverage stretches are preserved but excluded from actual-work distance',()=>{
 const f=new FormData();
 row(f,0,{kmStart:'69+759',kmEnd:'90+000',workExtent:'coverage',direction:'LT+RT'});
 row(f,1,{kmStart:'70+000',kmEnd:'71+000',direction:'LT'});
 const spans=segmentsFromForm(f);
 assert.equal(spans[0].workExtent,'coverage');
 assert.equal(assetRouteDistance(spans),1);
 assert.equal(assetRouteDistance([spans[0]]),null);
});

test('system CSV round trip preserves coverage, side and a direct section ID',()=>{
 const r={id:'QA',contract:'QA-1/2569',year:2569,funding:'DOH',segments:[{routeNumber:'0042',controlSection:'0201',highwaySectionId:'SEC',kmStart:'70+000',kmEnd:'72+000',direction:'LT+RT',workExtent:'coverage'}]};
 assert.deepEqual(parseRegistryCSV(registryCSV([r]))[0].segments,r.segments);
});
