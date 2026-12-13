const fs=require('node:fs');function rep(s,a,b){if(s.split(a).length!==2)throw Error('Anchor mismatch: '+a.slice(0,95));return s.replace(a,b);}
const p='src/operations.js';let s=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
s=rep(s,"audit.className='pencil-action registry-link';audit.type='button';audit.title='ตรวจสอบการเชื่อมโยงกับทะเบียนสัญญา';audit.setAttribute('aria-label',audit.title);","audit.className='btn pn-management-action registry-link';audit.type='button';audit.id='weekly-registry-sync';audit.title='ดึงสัญญาที่ขาดจากทะเบียน โดยคงผลงานเดิม';");
s=rep(s,"</svg>';audit.onclick=checkReportLinks;","</svg><span>ซิงก์จากทะเบียนสัญญา</span>';audit.onclick=()=>withButtonLock(audit,checkReportLinks,e=>toast(e.message,true));");
fs.writeFileSync(p,s);
const c='src/cascade-00.css';let css=fs.readFileSync(c,'utf8').replace(/\r\n/g,'\n');
css=rep(css,"#app .registry-link{margin-left:10px;vertical-align:middle;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;background:transparent;border:0;color:var(--green)}\n#app .registry-link:hover{color:#0c493d;background:var(--mint)}","#app .page-heading .registry-link{margin-inline-start:10px;vertical-align:middle}");
fs.writeFileSync(c,css);
