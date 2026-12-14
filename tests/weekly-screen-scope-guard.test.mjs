import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeeklyScreenStartup} from '../src/weekly-screen-compat.js';

test('wrong scope, locked report, or invalid revision never renders a projected startup',async()=>{
 const scope={funding:'DOH',year:2569,reportId:'draft'};
 const dto={version:'weekly-scope-v2',status:'ready',revision:2,
  report:{id:'draft',fiscal_year:2569,funding_source:'DOH',locked:false},rows:[],totals:{}};
 for(const bad of [...[{id:'other'},{fiscal_year:2568},{funding_source:'OTHER'},{locked:true}].map(partial=>({...dto,report:{...dto.report,...partial}})),{...dto,revision:-1},{...dto,revision:'2'},{...dto,rows:null}]){
  let calls=0;
  const start=createWeeklyScreenStartup({request:async()=>++calls===1?bad:{reports:[]}});
  assert.deepEqual(await start(scope,{enabled:true}),{kind:'existing',data:{reports:[]}});
  assert.equal(calls,2);
 }
});
