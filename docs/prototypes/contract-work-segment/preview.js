import {mountContractWorkSegment} from './src/contract-work-segment.js';
const row=(id,side,lane,a,b,extra={})=>({id,workspace_id:'demo',section_id:'section-a',survey_year:2026,is_active:true,side,lane,km_start_m:a,km_end_m:b,surface_type:'AC',...extra});
mountContractWorkSegment(document.querySelector('#preview'),{
 workspaceId:'demo',
 routes:[{id:'route-a',route_code:'42',official_name:'สายตัวอย่าง ก'},{id:'route-b',route_code:'43',official_name:'สายตัวอย่าง ข'}],
 sections:[{id:'section-a',route_id:'route-a',section_code:'0201',section_name:'ตอนตัวอย่าง ก',km_start_m:10000,km_end_m:15000},
 {id:'section-b',route_id:'route-b',section_code:'0301',section_name:'ตอนตัวอย่าง ข',km_start_m:13000,km_end_m:15000}],
 years:[2026,2025],
 inventory:[row('l1','left','L1',10040,10400),row('l2','left','L2',10100,10350),row('r1','right','R1',10100,10200),row('shared','both','',10100,10300),row('old','left','L1',10100,10300,{survey_year:2025}),row('wrong','right','R2',10100,10300,{workspace_id:'unavailable'})],
 initial:{kmStart:'10+100',kmEnd:'10+350'},
});
