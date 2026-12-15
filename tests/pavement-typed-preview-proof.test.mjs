import assert from 'node:assert/strict';
import test from 'node:test';
import {planPavementExchangeCsv} from '../src/highway-import.js';
const section={id:'qa-sec',section_code:'0201',km_start_m:1000,km_end_m:14000};
const route={route_code:'0042'};
const row=(id,kind)=>({id,section_id:section.id,side:'both',km_start_m:10000,km_end_m:11000,survey_year:2569,surface_type:'AC.',road_type:kind,updated_at:'2026-12-15T00:00:00Z',note:'original'});
const main=row('main-record','ทางหลัก'),parallel=row('parallel-record','ทางขนาน');
const csv=(...rows)=>'route_code,section_code,km_start,km_end,side,road_type,note\n'+rows.map(([kind,note])=>'0042,0201,10+000,11+000,both,'+kind+','+note).join('\n');
const check=(input,records,enabled=true)=>planPavementExchangeCsv(input,section,route,records,2569,{separateRoadTypes:enabled});
test('typed preview resolves separate pavement identities at the same KM without changing legacy default',()=>{
 const two=csv(['ทางหลัก','change main'],['ทางขนาน','change parallel']);
 const current=check(two,[main,parallel]);
 assert.deepEqual(current.rows.map(r=>r.normalized.pavement_expected_id),[main.id,parallel.id]);
 assert.deepEqual(current.rows.map(r=>r.normalized.pavement_expected_updated_at),[main.updated_at,parallel.updated_at]);
 assert.deepEqual(check(two,[main,parallel],false).reviewRows.map(r=>r.status),['conflict','conflict']);
 const newParallel=check(csv(['ทางขนาน','new parallel']),[main]);
 assert.equal(newParallel.reviewRows[0].status,'new');
 assert.equal(newParallel.rows[0].normalized.pavement_expected_id,null);
});
test('blank type preserves a single match but cannot select among multiple identities or create an unknown type',()=>{
 assert.equal(check(csv(['','change']),[main]).rows[0].normalized.pavement_expected_id,main.id);
 for(const rows of [[main,parallel],[]])assert.equal(check(csv(['','change']),rows).reviewRows[0].status,'conflict');
 assert.deepEqual(check(csv(['','change'],['ทางหลัก','second change']),[main]).reviewRows.map(r=>r.status),['conflict','conflict']);
 assert.equal(check(csv(['unknown','change']),[main]).reviewRows[0].status,'conflict');
});
