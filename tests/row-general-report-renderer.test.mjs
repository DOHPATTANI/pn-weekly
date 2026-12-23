import assert from 'node:assert/strict';
import {test} from 'node:test';
import {layoutRowGeneralReport,rowGeneralReportHTML,rowGeneralImageDocument,layoutRowRoadnetReport} from '../src/row-general-report-renderer.js';

const measure=text=>[...text].length*7;
const rows=(first,n)=>Array.from({length:n},(_,i)=>({kmRange:'0+'+String(first+i).padStart(3,'0')+' - 0+999',left:0,right:null,total:12.375}));
const group=(ordinal,sectionName,first,count)=>({ordinal,sectionName,routeCode:'0000',sectionCode:'00'+String(ordinal).padStart(2,'0'),rows:rows(first,count)});
const model=groups=>({title:'บัญชีเขตทางในเส้นทางความรับผิดชอบ',subtitle:'หน่วยทดสอบ',dateLabel:'22/12/2569',groups});
const texts=page=>page.commands.filter(c=>c.type==='text').map(c=>c.text);

test('short A4 remains one page; emits actual zero and no invented width for blanks',()=>{
 const layout=layoutRowGeneralReport(model([group(1,'ตอนทดสอบ <&>',1,2)]),measure);
 const [page]=layout.pages, html=rowGeneralReportHTML(layout);
 assert.equal(layout.pages.length,1);
 assert.equal(page.width/page.height,210/297);
 assert.deepEqual(texts(page).filter(x=>['0.00','12.38'].includes(x)),['0.00','12.38','0.00','12.38']);
 assert.equal(page.commands.filter(c=>c.type==='text'&&c.x>622&&c.x<695&&c.y>190).length,0);
 assert.match(html,/size:A4 portrait/);
 assert.match(html,/ตอนทดสอบ &lt;&amp;&gt;/);
 assert.match(html,/อัพเดตเมื่อ 22\/12\/2569/);
 assert.equal(rowGeneralImageDocument(layout).pages,layout.pages);
});
test('repeat header, continue exactly the split group, emit all ranges once, long Thai name stays in its column',()=>{
 const longName='ชื่อสมมุติภาษาไทยที่ยาวต่อเนื่องแต่ไม่ตัดส่วนใดทิ้งและยังอยู่ในช่องเดิม';
 const groups=[group(1,longName,1,58),group(2,'ตอนสมมุติใหม่',59,20)];
 const {pages}=layoutRowGeneralReport(model(groups),measure);
 assert.ok(pages.length>=3);
 pages.forEach((p,i)=>{
  const t=texts(p);
  assert.ok(t.includes('หน้าที่ '+(i+1)+'/'+pages.length));
  assert.ok(t.includes('ความกว้างเขตทาง'));
  assert.ok(t.includes('0000 0001')||t.includes('0000 0002'));
  assert.equal(t.includes('(ต่อ)'),i>0);
  assert.equal(p.commands.some(c=>c.type==='text'&&c.text==='1'&&c.x===45),i===0);
  p.commands.filter(c=>c.type==='text'&&c.x===164).forEach(c=>assert.ok(measure(c.text)<=172));
 });
 assert.deepEqual(pages.flatMap(texts).filter(s=>/^0\+\d{3} - /.test(s)),groups.flatMap(g=>g.rows.map(r=>r.kmRange)));
 assert.ok(!texts(pages[0]).includes('(ต่อ)'));
 assert.ok(pages.some(p=>p.commands.some(c=>c.type==='text'&&c.text==='2'&&c.x===45)));
});
test('exact page boundary starts a new section without falsely adding a continuation label',()=>{
 const {pages}=layoutRowGeneralReport(model([group(1,'ตอนหนึ่ง',1,30),group(2,'ตอนสอง',31,1)]),measure);
 assert.equal(pages.length,2);
 assert.ok(texts(pages[1]).includes('ตอนสอง'));
 assert.ok(!texts(pages[1]).includes('(ต่อ)'));
 assert.throws(()=>layoutRowGeneralReport(model([]),measure),/ไม่พบรายการ/);
});

test('custom column widths fit A4 and preserve all row values',()=>{
 const sample=model([group(1,'ตอนสมมุติ',1,2)]);
 const original=layoutRowGeneralReport(sample,measure);
 const changed=layoutRowGeneralReport(sample,measure,[1,1.3,1,1,1,1,1]);
 assert.notDeepEqual(changed.pages[0].commands.filter(x=>x.type==='line'),original.pages[0].commands.filter(x=>x.type==='line'));
 assert.deepEqual(texts(changed.pages[0]),texts(original.pages[0]));
 assert.equal(changed.pages[0].width,original.pages[0].width);
 assert.equal(Math.max(...changed.pages[0].commands.filter(x=>x.type==='line').map(x=>x.x2)),765);
});

test('Roadnet uses eight actual fields and repeats separate section headings across A4 pages',()=>{
 const row=['0+001','0+002',12.375,0,null,'อ้างอิง','ตรวจแล้ว','หมายเหตุ'];
 const group={title:'บัญชีเขตทาง',subtitle:'ทางหลวงหมายเลข 0042 0201 ตอน ทดสอบ',bounds:'ระหว่าง กม.0+000 - กม.0+100',rows:Array.from({length:38},()=>row)};
 const layout=layoutRowRoadnetReport({groups:[group,{...group,subtitle:'ทางหลวงหมายเลข 0043 0202 ตอน สอง',rows:[row]}]},measure);
 assert.ok(layout.pages.length>=3);
 assert.equal(layout.pages.flatMap(texts).filter(v=>v==='12.375').length,39);
 assert.equal(layout.pages.flatMap(texts).filter(v=>v==='0').length,39);
 assert.ok(layout.pages.every(p=>p.width/p.height===210/297));
 assert.ok(layout.pages.some(p=>texts(p).includes('บัญชีเขตทาง (ต่อ)')));
 assert.ok(layout.pages.at(-1).commands.some(c=>c.text.includes('0043')));
});
