import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createOwnerCsvIntake} from './owner-csv-intake.mjs';
import {createPnCsvDbBindings} from './owner-csv-db-bindings.mjs';
import {renderCsvReviewPanel} from './csv-review-panel.mjs';
import {makeCsvReviewSession} from './csv-review-session.mjs';
const {PGlite}=await import(process.env.PGLITE_ENTRY||'@electric-sql/pglite');
const db=new PGlite();
try{
 await db.exec('create role anon; create role authenticated;');
 for(const f of ['../../supabase/migrations/20261208112158_highway_registry.sql','../../supabase/migrations/20261208130338_highway_phase2.sql','phase2-confirm-draft.sql','registry-confirm-draft.sql','owner-csv-plan-store.sql'])
  await db.exec(await readFile(f.startsWith('/')?f:new URL(f,import.meta.url),'utf8'));
 await db.exec("insert into doh_highway_routes(id,route_code,official_name) values('r','0042','Fixture'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values('s','r','0201','เดิม',69000,90000)");
 const projectRef='pn-fixture',origin='https://weekly.example';
 const bindings=createPnCsvDbBindings({db,projectRef});
 const handler=createOwnerCsvIntake({origin,projectRef,...bindings,authorizeOwner:async req=>req.headers.get('x-test-owner')==='fixture'?{projectRef,id:'owner',permission:'roadnet:import'}:null});
 const request=async(name,body,authorized=true)=>{
  const result=await handler(new Request(origin+'/roadnet/csv/'+name,{method:'POST',headers:{origin,'content-type':'application/json','x-test-owner':authorized?'fixture':'no'},body:JSON.stringify(body)}));
  assert.equal(result.status,authorized?200:403);return await result.json();
 };
 const current=async()=>(await db.query("select section_name from doh_highway_control_sections where id='s'")).rows[0].section_name;
 const session=makeCsvReviewSession({getReview:args=>request('review',args),commitReview:args=>request('confirm',args)});
 const csv='District Code,District Name,Road No.,CS No.,Depot Code,Depot Name,Description,Start,End,Length,Proclaim Date,Remark\n,,0042,0201,,,จาก CSV,69+000,90+000,21.000,,';
 const first=await session.preview({kind:'registry',fileName:'fixture.csv',csv});
 assert.equal(first.canConfirm,true,JSON.stringify(first));
 assert.equal(await current(),'เดิม');
 await db.exec("update doh_highway_control_sections set section_name='แก้หลังตรวจ' where id='s'");
 const again=await session.confirm(first.id);
 assert.equal(again.status,'needs_confirmation');
 assert.ok(again.review.rows.some(r=>r.changes.some(d=>d.before==='แก้หลังตรวจ'&&d.after==='จาก CSV')));
 assert.equal(await current(),'แก้หลังตรวจ');
 assert.deepEqual(await session.confirm(again.id),{status:'saved',committed:1});
 assert.equal(await current(),'จาก CSV');
 const same=await session.preview({kind:'registry',fileName:'fixture.csv',csv});
 assert.equal(same.canConfirm,false);
 const row=await session.preview({kind:'row',sectionId:'s',fileName:'row.csv',
  csv:'กม. เริ่มต้น,กม. สิ้นสุด,ความกว้างเขตทางซ้าย,ความกว้างเขตทางขวา\n70+000,70+100,20,20'});
 assert.equal(row.canConfirm,true,JSON.stringify(row));
 assert.deepEqual(await session.confirm(row.id),{status:'saved',committed:1});
 const manifest=(await db.query('select count(*)::int n from doh_highway_row_segments')).rows[0].n;
 assert.equal(manifest,1);
 const pavement=await session.preview({kind:'pavement',sectionId:'s',surveyYear:2569,fileName:'surface.csv',
  csv:'กม. เริ่มต้น,กม. สิ้นสุด,ชนิดผิวทาง,ความกว้าง\n70+000,70+100,AC,11.25'});
 assert.equal(pavement.canConfirm,true,JSON.stringify(pavement));
 assert.deepEqual(await session.confirm(pavement.id),{status:'saved',committed:1});
 assert.equal((await db.query('select width_m::float8 n from doh_highway_pavement_segments')).rows[0].n,11.25);
 const rowCsv='กม. เริ่มต้น,กม. สิ้นสุด,ความกว้างเขตทางซ้าย,ความกว้างเขตทางขวา,สถานะ\n71+100,71+200,8,12,ตัวอย่าง';
 const extended=await session.preview({kind:'row',sectionId:'s',fileName:'extended.csv',csv:rowCsv});
 assert.deepEqual(extended.review.omittedColumns,[{header:'สถานะ',rowNumbers:[1],availability:'ยังไม่มีช่องกรอกในทะเบียน'}]);
 assert.equal(extended.canConfirm,true);
 const panel=renderCsvReviewPanel({rows:extended.review.rows,omittedColumns:extended.review.omittedColumns,allowConfirm:true});
 assert.ok(panel.indexOf('สถานะ')<panel.indexOf('ยืนยันและบันทึก'));
 assert.deepEqual(await session.confirm(extended.id),{status:'saved',committed:1});
 const repeated=await session.preview({kind:'row',sectionId:'s',csv:rowCsv});
 assert.equal(repeated.canConfirm,false);
 assert.equal(repeated.review.rows[0].status,'unchanged');

 const extendedPav='เริ่ม,สิ้นสุด,ผิว,ช่องซ้าย,ช่องขวา,<script>\n70+000,70+100,CONC,2,2,ไม่เก็บ\n71+100,71+200,AC,1,2,ไม่เก็บ';
 const pavementNotice=await session.preview({kind:'pavement',sectionId:'s',surveyYear:2569,csv:extendedPav});
 assert.equal(pavementNotice.review.omittedColumns.length,3);
 assert.equal(pavementNotice.review.blankWidthCount,1);
 const html=renderCsvReviewPanel({rows:pavementNotice.review.rows,omittedColumns:pavementNotice.review.omittedColumns,blankWidthCount:1,allowConfirm:true});
 assert.match(html,/&lt;script&gt;/);
 assert.doesNotMatch(html,/<script>/);
 assert.deepEqual(await session.confirm(pavementNotice.id),{status:'saved',committed:2});
 assert.equal((await db.query('select width_m::float8 n from doh_highway_pavement_segments where km_start_m=70000')).rows[0].n,11.25);
 assert.equal((await db.query('select width_m from doh_highway_pavement_segments where km_start_m=71100')).rows[0].width_m,null);
 const unsupportedPrecision=await session.preview({kind:'pavement',sectionId:'s',surveyYear:2570,
  csv:'เริ่ม,สิ้นสุด,ผิว,ความกว้าง\n71+100,71+200,AC,11.259'});
 assert.ok(unsupportedPrecision.review.rows.some(r=>r.status==='conflict'));
 assert.equal(unsupportedPrecision.canConfirm,false);
 assert.deepEqual(await request('review',{kind:'registry',csv},false),{code:'not_authorized'});
 console.log('PASS original parser→owner HTTP→review→real isolated DB: all three CSV types, unchanged skip, stale popup reapproval, unauthorized blocked');
}finally{await db.close();}
