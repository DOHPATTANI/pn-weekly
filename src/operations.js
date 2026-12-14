// ==================== 10. MASTER CSV / STABLE SIX-DIGIT CODES ====================
export const masterLabels={contractors:'ผู้รับจ้าง',supervisors:'บุคลากร',workTypes:'ประเภทงาน',workNames:'ชื่องาน',workCodes:'รหัสงาน',budgetAccounts:'บัญชีงบประมาณ',years:'ปีงบประมาณ'};
export const masterPrefixes={contractors:'C',supervisors:'S',workTypes:'T',workNames:'J',workCodes:'W',budgetAccounts:'B',years:'Y'};
export function assignMasterCodes(s){s.masterSequences||={};s.yearCodes||={};for(const [key,prefix]of Object.entries(masterPrefixes)){const items=key==='years'?(s.years||[]).map(y=>({id:String(y),code:s.yearCodes[y]})):(s[key]||[]);const re=new RegExp('^'+prefix+'(\\d{6})$');let seq=s.masterSequences[key]||0;const used=new Set();for(const item of items){const m=re.exec(item.code||'');if(m){const n=+m[1];if(n>seq)seq=n;used.add(item.code);}}for(const item of items){if(!re.test(item.code||'')){do{seq++;if(seq>999999)throw Error('รหัสข้อมูลเต็มในประเภท '+masterLabels[key]);item.code=prefix+String(seq).padStart(6,'0');}while(used.has(item.code));used.add(item.code);}if(key==='years')s.yearCodes[item.id]=item.code;}s.masterSequences[key]=seq;}return s;}
export function parseCSVTable(text){
 const rows=[];let row=[],cell='',quoted=false,closed=false;const data=String(text).replace(/^\ufeff/,'');
 const finish=()=>{row.push(cell);cell='';closed=false;};
 for(let i=0;i<data.length;i++){const c=data[i];if(quoted){if(c==='"'){if(data[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c==='"'){if((cell!==''&&!/^\s+$/.test(cell))||closed)throw Error('CSV มีเครื่องหมายคำพูดผิดตำแหน่ง');cell='';quoted=true;}
  else if(c===','||c==='\n'||c==='\r'){finish();if(c!==','){if(c==='\r'&&data[i+1]==='\n')i++;if(row.some(x=>x.trim()!==''))rows.push(row);row=[];}}
  else if(closed){if(!/\s/.test(c))throw Error('CSV มีข้อความหลังเครื่องหมายคำพูดปิด');}
  else cell+=c;
 }
 if(quoted)throw Error('CSV ปิดเครื่องหมายคำพูดไม่ครบ');if(cell||row.length||closed){finish();if(row.some(x=>x.trim()!==''))rows.push(row);}
 if(rows.length&&rows.some(r=>r.length!==rows[0].length))throw Error('CSV มีจำนวนคอลัมน์ไม่ตรงหัวตาราง');return rows;
}
export function csvPreviewContext(s){return Object.fromEntries(Object.keys(masterLabels).filter(k=>k!=='years').map(k=>[k,new Map((s[k]||[]).map(x=>[x.id,x]))]));}
export function csvPreviewChanges(s,key,item,context){key=item.masterKey||key;
 if(item.errors.length||item.fileDuplicate)return [];
 if(key==='registry'){
  const old=s.contractRegistry.find(x=>x.id===item.duplicateId),small={contractRegistry:old?[old]:[],projects:[],reports:[],contractors:s.contractors||[]};
  const result=applyRegistryImport(small,[item],{[item.index]:'overwrite'});return importChanges(old||{},result.state.contractRegistry[0]||{}).filter(c=>!['id','year','funding'].includes(c.path)&&!c.path.startsWith('dataChange'));
 }
 const record=key==='years'?null:(context?.[key]?context[key].get(item.matchId):(s[key]||[]).find(x=>x.id===item.matchId)),old=record?{...record}:key==='years'?{year:s.years.find(y=>String(y)===item.matchId)}:{},now={...old};
 if(key==='years'){now.year=+item.name;return importChanges(old,now);}
 now.name=item.name;if(item.hasPositionColumn){old.position||='';now.position=item.position;}if(item.hasAliasesColumn){old.aliases||=[];now.aliases=item.aliases;}if(item.hasNameReviewColumn){old.needsNameReview=!!old.needsNameReview;now.needsNameReview=item.needsNameReview;}if(key==='supervisors'&&item.personRoles)now.personRoles=item.personRoles;if(item.code)now.code=item.code;delete old.archived;delete now.archived;
 if(key==='contractors'){if(item.hasAddressColumn){old.address||='';now.address=item.address;}if(item.hasPhoneColumn){old.phone||='';now.phone=item.phone;}}
 if(key==='workNames'){if(item.hasTypeColumn){old.typeId||='';now.typeId=s.workTypes.find(x=>x.name===item.typeName)?.id||'';}if(item.hasCodeColumn){old.codeIds=(record?.codeIds||[]).map(id=>s.workCodes.find(c=>c.id===id)?.name||id);now.codeIds=item.codes;}}
 return importChanges(old,now).filter(c=>c.path!=='id');
}
export function csvChangeHTML(changes,s){const hidden=new Set(['id','workspaceId','projectId','contractorId','supervisorId','workNameId','workCodeId','budgetAccountId','contractorNeedsReview','reviewedAt','personnelImported']);changes=changes.filter(c=>{const parts=c.path.split(' / ');return !hidden.has(parts.at(-1))&&!parts.includes('dataChange');});const names=s?Object.fromEntries(['contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts'].flatMap(k=>(s[k]||[]).map(r=>[r.id,r.name]))):{};const value=(x,c)=>{if(x==null||x==='')return 'ไม่มีค่า';const key=c.path.split(' / ').at(-1);if(x&&typeof x==='object'&&!Array.isArray(x)&&x.entries&&x.id)return esc('รายงาน '+(x.title||x.id)+' · '+Object.keys(x.entries).length+' งาน · เก็บรายละเอียดครบในไฟล์ประวัติ');if(Array.isArray(x)&&/Ids$/.test(key))return esc(x.map(v=>names[v]||'รายการอ้างอิงจากไฟล์').join(' / ')||'ไม่มีรายการ');if(Array.isArray(x)&&key==='personRoles')return esc(x.map(v=>v==='inspection'?'คณะกรรมการตรวจรับพัสดุ':'ผู้ควบคุมงาน').join(' / '));if(Array.isArray(x)&&key==='segments')return esc(x.map((v,i)=>`${i+1}. ทาง ${v.routeNumber||'–'} ตอน ${v.controlSection||'–'} ${v.sectionName||''} กม.${v.kmStart||'–'} ถึง ${v.kmEnd||'–'} ${v.direction||''}`).join('\n')||'ไม่มีช่วงทาง');if(typeof x==='string'&&/Id$/.test(c.path.split(' / ').at(-1)))return esc(names[x]||'รายการอ้างอิงใหม่จากไฟล์');return esc(typeof x==='object'?JSON.stringify(x):/^\d{4}-\d{2}-\d{2}$/.test(String(x))?fmt(x):String(x));};return changes.length?`<details class="csv-diff"><summary>เปลี่ยน ${changes.length} ช่อง · ดูค่าเดิม / ค่าใหม่</summary><dl>${changes.map(c=>`<div><dt>${esc(importFieldLabels[c.path.split(' / ').at(-1)]||c.path.split(' / ').at(-1))}</dt><dd><span>เดิม: ${value(c.before,c)}</span><strong>ใหม่: ${value(c.after,c)}</strong></dd></div>`).join('')}</dl></details>`:'<span class="csv-unchanged">ข้อมูลตรงกัน · ไม่เขียนทับ</span>';}

export function masterCSV(s,key){
 assignMasterCodes(s);const names={contractors:'ชื่อผู้รับจ้าง',supervisors:'ชื่อบุคลากร',workTypes:'ประเภทงาน',budgetAccounts:'บัญชีงบประมาณ',workNames:'ชื่องาน',workCodes:'รหัสงาน',years:'ปีงบประมาณ'};
 const head=key==='years'?['ปีงบประมาณ']:['รหัส',names[key],...(key==='contractors'?['ที่อยู่','เบอร์โทรศัพท์','ชื่อเรียกอื่น JSON','รอตรวจชื่อ']:key==='workNames'?['รหัสงาน','ประเภทงาน']:key==='supervisors'?['บทบาท','ตำแหน่ง']:[])];
 const rows=key==='years'?s.years.map(y=>[y]):s[key].map(x=>[x.code,x.name,...(key==='contractors'?[x.address||'',x.phone||'',JSON.stringify(x.aliases||[]),x.needsNameReview?'ใช่':'']:key==='workNames'?[(x.codeIds||[]).map(id=>s.workCodes.find(c=>c.id===id)?.name||'').filter(Boolean).join(' | '),s.workTypes.find(t=>t.id===x.typeId)?.name||'']:key==='supervisors'?[(x.personRoles||[]).map(role=>role==='inspection'?'คณะกรรมการตรวจรับพัสดุ':'ผู้ควบคุมงาน').join(' | '),x.position||'']:[])]);
 if(key==='workNames')for(const c of s.workCodes.filter(c=>!s.workNames.some(w=>w.codeIds?.includes(c.id))))rows.push([c.code,'',c.name,'']);
 const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';return '\ufeff'+[head,...rows].map(r=>r.map(q).join(',')).join('\r\n');
}
export function previewMasterCSV(s,key,text){
 const table=parseCSVTable(text);if(table.length<2)throw Error('CSV ไม่มีข้อมูล');const head=table[0].map(x=>x.replace(/^\ufeff/,'').trim()),aliases={contractors:'ชื่อผู้รับจ้าง',supervisors:'ชื่อบุคลากร',workTypes:'ประเภทงาน',budgetAccounts:'บัญชีงบประมาณ',workNames:'ชื่องาน',workCodes:'รหัสงาน',years:'ปีงบประมาณ'};
 const nameIndex=key==='supervisors'?head.findIndex(h=>['ชื่อบุคลากร','ชื่อผู้ควบคุมงาน','ชื่อคณะกรรมการ','ชื่อ'].includes(h)):head.indexOf(aliases[key]),addressIndex=head.indexOf('ที่อยู่'),phoneIndex=head.indexOf('เบอร์โทรศัพท์');const normalizedHead=head.map((h,i)=>i===nameIndex?'ชื่อ':h).map(h=>h==='เก็บเข้าคลัง'?'legacy_ignored_archive':h);
 const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"',normalized=[normalizedHead,...table.slice(1)].map(r=>r.map(q).join(',')).join('\r\n');
 const preview=previewMasterCSVLegacy(s,key,normalized),claimed=new Map();if(key==='workNames'&&nameIndex>=0){const codeIndex=head.indexOf('รหัสงาน'),identityIndex=head.indexOf('รหัส');for(let i=0;i<preview.length;i++){const row=table[i+1];if(!String(row[nameIndex]||'').trim()&&String(row[codeIndex]||'').trim()){const lone=previewMasterCSVLegacy(s,'workCodes',[['รหัส','ชื่อ'],[row[identityIndex]||'',row[codeIndex]]].map(r=>r.map(q).join(',')).join('\r\n'))[0];lone.index=i;lone.masterKey='workCodes';if(!lone.matchId)lone.errors.push('รหัสงานใหม่ต้องระบุชื่องานด้วย');preview[i]=lone;}}}
 for(const item of preview){const row=table[item.index+1];if(key==='supervisors'&&head.includes('ตำแหน่ง')){item.hasPositionColumn=true;item.position=String(row[head.indexOf('ตำแหน่ง')]||'').trim();}if(key==='contractors'&&head.includes('ชื่อเรียกอื่น JSON')){item.hasAliasesColumn=true;try{item.aliases=JSON.parse(row[head.indexOf('ชื่อเรียกอื่น JSON')]||'[]');if(!Array.isArray(item.aliases)||item.aliases.some(x=>typeof x!=='string'))throw Error();}catch{item.errors.push('ชื่อเรียกอื่น JSON ไม่ถูกต้อง');}}if(key==='contractors'&&head.includes('รอตรวจชื่อ')){item.hasNameReviewColumn=true;item.needsNameReview=row[head.indexOf('รอตรวจชื่อ')]==='ใช่';}if(key==='supervisors'&&head.includes('บทบาท')){const value=String(row[head.indexOf('บทบาท')]||'').trim();if(value){item.personRoles=[...new Set(value.split('|').map(x=>x.trim()).map(x=>x==='คณะกรรมการตรวจรับพัสดุ'?'inspection':x==='ผู้ควบคุมงาน'?'supervision':x))];if(item.personRoles.some(x=>!['inspection','supervision'].includes(x)))item.errors.push('บทบาทบุคลากรไม่ถูกต้อง');}}if(key==='contractors'){item.hasAddressColumn=addressIndex>=0;item.hasPhoneColumn=phoneIndex>=0;item.address=String(row[addressIndex]||'').trim();item.phone=String(row[phoneIndex]||'').trim();if(item.address.length>2000)item.errors.push('ที่อยู่ยาวเกิน 2000 ตัวอักษร');if(item.phone.length>80)item.errors.push('เบอร์โทรศัพท์ยาวเกิน 80 ตัวอักษร');}
 if(key==='workNames'&&!item.masterKey){if(!item.matchId&&!item.codes.length)item.errors.push('รายการใหม่ต้องระบุรหัสงาน');for(const code of item.codes){const codeId=s.workCodes.find(c=>c.name===code)?.id,owner=s.workNames.find(w=>w.id!==item.matchId&&w.codeIds?.includes(codeId));if((owner||claimed.has(code)&&claimed.get(code)!==item.index)&&!s.workNames.find(w=>w.id===item.matchId)?.codeIds?.includes(codeId))item.errors.push('รหัสงานนี้จับคู่กับชื่องานอื่นแล้ว');claimed.set(code,item.index);}}
 }return preview;
}

export function legacyMasterCSV(s,key){assignMasterCodes(s);const items=key==='years'?s.years.map(y=>({id:String(y),code:s.yearCodes[y],name:String(y)})):s[key];const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';return '\ufeff'+[['ID','workspace_id','รหัส','ชื่อ','ประเภทงาน','รหัสงาน','เก็บเข้าคลัง'],...items.map(x=>[x.id,CSV_WORKSPACE_ID,x.code,x.name,s.workTypes?.find(t=>t.id===x.typeId)?.name||'',(x.codeIds||[]).map(id=>s.workCodes?.find(c=>c.id===id)?.name||'').filter(Boolean).join(' | '),x.archived?'1':'0'])].map(row=>row.map(q).join(',')).join('\r\n');}
export function previewMasterCSVLegacy(s,key,text){assignMasterCodes(s);const table=parseCSVTable(text);if(table.length<2)throw Error('CSV ไม่มีข้อมูล');const head=table.shift().map(x=>x.replace(/^\ufeff/,'').trim());if(new Set(head).size!==head.length)throw Error('CSV มีชื่อคอลัมน์ซ้ำ');const nameAt=['ชื่อ','ชื่อกิจการ','name','รายการ','ปี','ปี พ.ศ.',masterLabels[key]].map(h=>head.indexOf(h)).find(i=>i>=0)??-1;if(nameAt<0)throw Error('ต้องมีหัวคอลัมน์ ชื่อ หรือ ชื่อกิจการ');const idx=k=>head.indexOf(k),items=key==='years'?s.years.map(y=>({id:String(y),name:String(y),code:s.yearCodes[y]})):s[key];const normalizedName=x=>x.toLowerCase().replace(/\s+/g,' '),byName=new Map(items.map(x=>[normalizedName(x.name),x])),byCode=new Map(items.filter(x=>x.code).map(x=>[x.code,x])),byId=new Map(items.map(x=>[String(x.id),x]));const seen=new Set(),seenIds=new Set(),seenCodes=new Set(),seenMatches=new Set(),codeRe=new RegExp('^'+masterPrefixes[key]+'\\d{6}$');return table.map((row,i)=>{const id=String(row[idx('ID')]||row[idx('id')]||'').trim(),workspaceId=String(row[idx('workspace_id')]||'').trim(),name=String(row[nameAt]||'').trim(),code=String(row[idx('รหัส')]||'').trim().toUpperCase(),typeName=String(row[idx('ประเภทงาน')]||'').trim(),codes=String(row[idx('รหัสงาน')]||'').split('|').map(x=>x.trim()).filter(Boolean),archRaw=idx('เก็บเข้าคลัง')>=0?String(row[idx('เก็บเข้าคลัง')]??'').trim().toLowerCase():'',errors=[];if(workspaceId&&workspaceId!==CSV_WORKSPACE_ID)errors.push('workspace_id ไม่ตรงกับพื้นที่ข้อมูลนี้');if(id&&!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(id))errors.push('รูปแบบ ID ไม่ถูกต้อง');if(id&&seenIds.has(id))errors.push('ID ซ้ำภายในไฟล์');if(id)seenIds.add(id);if(key==='years'&&id&&id!==name)errors.push('ปีเป็นคีย์หลัก กรุณาเพิ่มปีใหม่แทนการเปลี่ยน ID');if(code&&!codeRe.test(code))errors.push('รูปแบบรหัสไม่ถูกต้อง');if(code&&seenCodes.has(code))errors.push('รหัสซ้ำภายในไฟล์');if(code)seenCodes.add(code);if(!name||name.length>300)errors.push('ชื่อว่างหรือยาวเกิน 300 ตัวอักษร');if(idx('เก็บเข้าคลัง')>=0&&!['','0','1','true','false','ใช่','ไม่ใช่','เก็บเข้าคลัง','ปกติ'].includes(archRaw))errors.push('ค่าเก็บเข้าคลังต้องเป็น 0 หรือ 1');if(key==='years'&&(!/^\d{4}$/.test(name)||+name<2500||+name>2700))errors.push('ปีต้องเป็น พ.ศ.2500–2700');if(key==='workNames'&&typeName&&!s.workTypes.some(x=>x.name===typeName))errors.push('ยังไม่มีประเภทงาน '+typeName);if(key==='workNames'&&codes.length>1)errors.push('ชื่องานหนึ่งรายการใช้รหัสงานได้หนึ่งรหัส');const normalized=name.toLowerCase().replace(/\s+/g,' '),nameMatch=byName.get(normalized),codeMatch=code?byCode.get(code):null,idMatch=id?byId.get(id):null,match=id?idMatch:codeMatch||nameMatch,fileDuplicate=seen.has(normalized)||(!!match&&seenMatches.has(match.id));seen.add(normalized);if(match)seenMatches.add(match.id);if(match&&code&&match.code&&match.code!==code)errors.push('รหัสรายการเดิมแก้ไขไม่ได้ กรุณาคงรหัสเดิมไว้');if(nameMatch&&codeMatch&&nameMatch.id!==codeMatch.id)errors.push('ชื่อและรหัสอ้างอิงคนละรายการ');if(id&&[nameMatch,codeMatch].some(x=>x&&String(x.id)!==id))errors.push('ID และชื่อหรือรหัสอ้างอิงคนละรายการ');return{index:i,id,name,code,typeName,codes,hasTypeColumn:idx('ประเภทงาน')>=0,hasCodeColumn:idx('รหัสงาน')>=0,hasArchiveColumn:idx('เก็บเข้าคลัง')>=0,archived:['1','true','ใช่','เก็บเข้าคลัง'].includes(archRaw),matchId:match?.id,fileDuplicate,errors};});}
export function applyMasterCSV(s,key,preview,choices={}){let added=0,updated=0,skipped=0,unchanged=0;s.yearCodes||={};const norm=x=>x.toLowerCase().replace(/\s+/g,' '),byId=new Map((s[key]||[]).filter(x=>x?.id).map(x=>[x.id,x])),byName=new Map((s[key]||[]).filter(x=>x?.name).map(x=>[norm(x.name),x]));for(const item of preview){if(item.masterKey&&item.masterKey!==key){const result=applyMasterCSV(s,item.masterKey,[item],choices);added+=result.added;updated+=result.updated;skipped+=result.skipped;unchanged+=result.unchanged;continue;}const choice=choices[item.index]||((item.errors.length||item.matchId||item.fileDuplicate)?'skip':'add');if(choice==='skip'){skipped++;continue;}if(item.errors.length)throw Error(item.errors.join(', '));if(key==='years'){const y=+item.name;if(s.years.includes(y)){if(choice!=='overwrite'){skipped++;continue;}if(!item.code||s.yearCodes[item.name]===item.code){unchanged++;continue;}if(item.code&&!Object.entries(s.yearCodes).some(([k,c])=>c===item.code&&+k!==y))s.yearCodes[item.name]=item.code;updated++;continue;}s.years.push(y);s.settings||={};s.settings.yearChanges||={};s.settings.yearChanges[y]={kind:'new',at:new Date().toISOString(),source:'นำเข้า CSV ปีงบประมาณ',changes:[{path:'year',before:null,after:y,kind:'added'}]};if(item.code&&!Object.values(s.yearCodes).includes(item.code))s.yearCodes[item.name]=item.code;s.years.sort();added++;continue;}let record=byId.get(item.matchId)||byName.get(norm(item.name));if(record&&choice!=='overwrite'){skipped++;continue;}const recordBefore=record?clone(record):null;if(!record){record={id:item.id||key.toUpperCase()+'-'+uid(),name:item.name,archived:false};if(item.code)record.code=item.code;s[key].push(record);added++;}else{if(byName.has(norm(item.name))&&byName.get(norm(item.name)).id!==record.id)throw Error('ชื่อซ้ำกับรายการอื่น');if(item.code)record.code=item.code;updated++;}byName.delete(norm(record.name));record.name=item.name;if(item.hasPositionColumn&&(item.position||Object.hasOwn(record,'position')))record.position=item.position;if(item.hasAliasesColumn&&(item.aliases.length||Object.hasOwn(record,'aliases')))record.aliases=item.aliases;if(item.hasNameReviewColumn&&(item.needsNameReview||Object.hasOwn(record,'needsNameReview')))record.needsNameReview=item.needsNameReview;if(key==='supervisors'&&item.personRoles)record.personRoles=item.personRoles;if(key==='contractors'){if(item.hasAddressColumn)record.address=item.address;if(item.hasPhoneColumn)record.phone=item.phone;}byName.set(norm(item.name),record);byId.set(record.id,record);delete record.archived;if(key==='workNames'){if(item.hasTypeColumn)record.typeId=s.workTypes.find(x=>x.name===item.typeName)?.id||'';record.typeId||='';if(item.hasCodeColumn)record.codeIds=[...new Set(item.codes.map(name=>{let c=s.workCodes.find(x=>x.name===name);if(!c){c={id:'WORKCODES-'+uid(),name};s.workCodes.push(c);}if(s.workNames.some(w=>w.id!==record.id&&w.codeIds?.includes(c.id))&&!recordBefore?.codeIds?.includes(c.id))throw Error('รหัสงานนี้จับคู่กับชื่องานอื่นแล้ว');return c.id;}))];record.codeIds||=[];}if(recordBefore&&!importChanges({...recordBefore,archived:false,...(key==='contractors'?{address:recordBefore.address||'',phone:recordBefore.phone||''}:{}),...(key==='workNames'?{typeId:recordBefore.typeId||'',codeIds:recordBefore.codeIds||[]}: {})},{...record,archived:false,...(key==='contractors'?{address:record.address||'',phone:record.phone||''}:{}),...(key==='workNames'?{typeId:record.typeId||'',codeIds:record.codeIds||[]}: {})}).length){for(const k of Object.keys(record))delete record[k];Object.assign(record,recordBefore);delete record.archived;updated--;unchanged++;continue;}delete record.reviewedAt;record.dataChange={kind:recordBefore?'updated':'new',at:new Date().toISOString(),source:'นำเข้า CSV ข้อมูลพื้นฐาน',changes:importChanges(recordBefore||{},record).filter(c=>!c.path.startsWith('dataChange'))};updateMasterReferences(s,key,record);}
assignMasterCodes(s);return{added,updated,skipped,unchanged};}
export function updateMasterReferences(s,key,item){for(const p of s.projects||[]){if(key==='contractors'&&p.contractorId===item.id)p.contractor=item.name;if(key==='supervisors'&&p.supervisorId===item.id)p.supervisor=item.name;if(key==='workNames'&&p.workNameId===item.id){p.title=item.name;p.workTypeId=item.typeId||'';p.workCodeId=item.codeIds?.[0]||'';}}for(const r of s.contractRegistry||[]){if(key==='contractors'&&r.contractorId===item.id)r.contractorNeedsReview=!!item.needsNameReview;if(key==='supervisors'&&r.supervisorId===item.id)r.supervisor=item.name;if(key==='workNames'&&r.workNameId===item.id){r.title=item.name;r.workTypeId=item.typeId||'';r.workCodeId=item.codeIds?.[0]||'';r.workCode=s.workCodes.find(c=>c.id===r.workCodeId)?.name||'';}if(key==='workCodes'&&r.workCodeId===item.id)r.workCode=item.name;if(key==='budgetAccounts'&&r.budgetAccountId===item.id)r.budgetAccount=item.name;}}
export function changeDraftWeek(s,id,range){const r=s.reports.find(x=>x.id===id);if(!r||r.locked)throw Error('แก้ช่วงวันที่ได้เฉพาะรายงานฉบับร่าง');if(s.reports.some(x=>x.id!==id&&x.end&&x.end>r.end&&(x.funding||'DOH')===(r.funding||'DOH')&&x.year===r.year))throw Error('มีสัปดาห์ถัดไปแล้ว กรุณาแก้เฉพาะฉบับร่างล่าสุด');if(days(range.end,range.start)!==6||new Date(range.end+'T00:00:00Z').getUTCDay()!==1)throw Error('ช่วงรายงานต้องเป็นอังคาร–จันทร์ครบ7วัน');if(s.reports.some(x=>x.id!==id&&x.start===range.start&&x.year===r.year&&(x.funding||'DOH')===(r.funding||'DOH')))throw Error('มีสัปดาห์ที่ใช้ช่วงวันที่นี้แล้ว');const otherEnds=s.reports.filter(x=>x.id!==id&&x.end&&(x.funding||'DOH')===(r.funding||'DOH')&&(x.year===r.year||(!x.year&&Object.keys(x.entries||{}).some(pid=>s.projects.some(p=>p.id===pid&&p.year===r.year))))).map(x=>x.end);if(otherEnds.some(end=>end>=range.start))throw Error('ช่วงใหม่ต้องอยู่หลังรายงานก่อนหน้าของกลุ่มงบและปีนี้');for(const [pid,e]of Object.entries(r.entries)){const prev=s.reports.filter(x=>x.id!==id&&x.end&&x.end<range.start&&x.entries[pid]).sort((a,b)=>b.end.localeCompare(a.end))[0]?.entries[pid];e.weekly=+(Number(e.actual)-Number(prev?.actual||0)).toFixed(2);validateEntry(e,prev||{actual:0});e.confirmed=false;}Object.assign(r,range,{reference:range.end,modifiedAt:new Date().toISOString()});return r;}


// Maintained flatpickr 4.6.13, MIT; bundled locally to preserve offline shell.
const datePickerFactory=(()=>{if(typeof document==='undefined')return null;const module={exports:{}},exports=module.exports;/* flatpickr v4.6.13,, @license MIT */
!function(e,n){"object"==typeof exports&&"undefined"!=typeof module?module.exports=n():"function"==typeof define&&define.amd?define(n):(e="undefined"!=typeof globalThis?globalThis:e||self).flatpickr=n()}(this,(function(){"use strict";var e=function(){return(e=Object.assign||function(e){for(var n,t=1,a=arguments.length;t<a;t++)for(var i in n=arguments[t])Object.prototype.hasOwnProperty.call(n,i)&&(e[i]=n[i]);return e}).apply(this,arguments)};function n(){for(var e=0,n=0,t=arguments.length;n<t;n++)e+=arguments[n].length;var a=Array(e),i=0;for(n=0;n<t;n++)for(var o=arguments[n],r=0,l=o.length;r<l;r++,i++)a[i]=o[r];return a}var t=["onChange","onClose","onDayCreate","onDestroy","onKeyDown","onMonthChange","onOpen","onParseConfig","onReady","onValueUpdate","onYearChange","onPreCalendarPosition"],a={_disable:[],allowInput:!1,allowInvalidPreload:!1,altFormat:"F j, Y",altInput:!1,altInputClass:"form-control input",animate:"object"==typeof window&&-1===window.navigator.userAgent.indexOf("MSIE"),ariaDateFormat:"F j, Y",autoFillDefaultTime:!0,clickOpens:!0,closeOnSelect:!0,conjunction:", ",dateFormat:"Y-m-d",defaultHour:12,defaultMinute:0,defaultSeconds:0,disable:[],disableMobile:!1,enableSeconds:!1,enableTime:!1,errorHandler:function(e){return"undefined"!=typeof console&&console.warn(e)},getWeek:function(e){var n=new Date(e.getTime());n.setHours(0,0,0,0),n.setDate(n.getDate()+3-(n.getDay()+6)%7);var t=new Date(n.getFullYear(),0,4);return 1+Math.round(((n.getTime()-t.getTime())/864e5-3+(t.getDay()+6)%7)/7)},hourIncrement:1,ignoredFocusElements:[],inline:!1,locale:"default",minuteIncrement:5,mode:"single",monthSelectorType:"dropdown",nextArrow:"<svg version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' viewBox='0 0 17 17'><g></g><path d='M13.207 8.472l-7.854 7.854-0.707-0.707 7.146-7.146-7.146-7.148 0.707-0.707 7.854 7.854z' /></svg>",noCalendar:!1,now:new Date,onChange:[],onClose:[],onDayCreate:[],onDestroy:[],onKeyDown:[],onMonthChange:[],onOpen:[],onParseConfig:[],onReady:[],onValueUpdate:[],onYearChange:[],onPreCalendarPosition:[],plugins:[],position:"auto",positionElement:void 0,prevArrow:"<svg version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' viewBox='0 0 17 17'><g></g><path d='M5.207 8.471l7.146 7.147-0.707 0.707-7.853-7.854 7.854-7.853 0.707 0.707-7.147 7.146z' /></svg>",shorthandCurrentMonth:!1,showMonths:1,static:!1,time_24hr:!1,weekNumbers:!1,wrap:!1},i={weekdays:{shorthand:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],longhand:["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]},months:{shorthand:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],longhand:["January","February","March","April","May","June","July","August","September","October","November","December"]},daysInMonth:[31,28,31,30,31,30,31,31,30,31,30,31],firstDayOfWeek:0,ordinal:function(e){var n=e%100;if(n>3&&n<21)return"th";switch(n%10){case 1:return"st";case 2:return"nd";case 3:return"rd";default:return"th"}},rangeSeparator:" to ",weekAbbreviation:"Wk",scrollTitle:"Scroll to increment",toggleTitle:"Click to toggle",amPM:["AM","PM"],yearAriaLabel:"Year",monthAriaLabel:"Month",hourAriaLabel:"Hour",minuteAriaLabel:"Minute",time_24hr:!1},o=function(e,n){return void 0===n&&(n=2),("000"+e).slice(-1*n)},r=function(e){return!0===e?1:0};function l(e,n){var t;return function(){var a=this,i=arguments;clearTimeout(t),t=setTimeout((function(){return e.apply(a,i)}),n)}}var c=function(e){return e instanceof Array?e:[e]};function s(e,n,t){if(!0===t)return e.classList.add(n);e.classList.remove(n)}function d(e,n,t){var a=window.document.createElement(e);return n=n||"",t=t||"",a.className=n,void 0!==t&&(a.textContent=t),a}function u(e){for(;e.firstChild;)e.removeChild(e.firstChild)}function f(e,n){return n(e)?e:e.parentNode?f(e.parentNode,n):void 0}function m(e,n){var t=d("div","numInputWrapper"),a=d("input","numInput "+e),i=d("span","arrowUp"),o=d("span","arrowDown");if(-1===navigator.userAgent.indexOf("MSIE 9.0")?a.type="number":(a.type="text",a.pattern="\\d*"),void 0!==n)for(var r in n)a.setAttribute(r,n[r]);return t.appendChild(a),t.appendChild(i),t.appendChild(o),t}function g(e){try{return"function"==typeof e.composedPath?e.composedPath()[0]:e.target}catch(n){return e.target}}var p=function(){},h=function(e,n,t){return t.months[n?"shorthand":"longhand"][e]},v={D:p,F:function(e,n,t){e.setMonth(t.months.longhand.indexOf(n))},G:function(e,n){e.setHours((e.getHours()>=12?12:0)+parseFloat(n))},H:function(e,n){e.setHours(parseFloat(n))},J:function(e,n){e.setDate(parseFloat(n))},K:function(e,n,t){e.setHours(e.getHours()%12+12*r(new RegExp(t.amPM[1],"i").test(n)))},M:function(e,n,t){e.setMonth(t.months.shorthand.indexOf(n))},S:function(e,n){e.setSeconds(parseFloat(n))},U:function(e,n){return new Date(1e3*parseFloat(n))},W:function(e,n,t){var a=parseInt(n),i=new Date(e.getFullYear(),0,2+7*(a-1),0,0,0,0);return i.setDate(i.getDate()-i.getDay()+t.firstDayOfWeek),i},Y:function(e,n){e.setFullYear(parseFloat(n))},Z:function(e,n){return new Date(n)},d:function(e,n){e.setDate(parseFloat(n))},h:function(e,n){e.setHours((e.getHours()>=12?12:0)+parseFloat(n))},i:function(e,n){e.setMinutes(parseFloat(n))},j:function(e,n){e.setDate(parseFloat(n))},l:p,m:function(e,n){e.setMonth(parseFloat(n)-1)},n:function(e,n){e.setMonth(parseFloat(n)-1)},s:function(e,n){e.setSeconds(parseFloat(n))},u:function(e,n){return new Date(parseFloat(n))},w:p,y:function(e,n){e.setFullYear(2e3+parseFloat(n))}},D={D:"",F:"",G:"(\\d\\d|\\d)",H:"(\\d\\d|\\d)",J:"(\\d\\d|\\d)\\w+",K:"",M:"",S:"(\\d\\d|\\d)",U:"(.+)",W:"(\\d\\d|\\d)",Y:"(\\d{4})",Z:"(.+)",d:"(\\d\\d|\\d)",h:"(\\d\\d|\\d)",i:"(\\d\\d|\\d)",j:"(\\d\\d|\\d)",l:"",m:"(\\d\\d|\\d)",n:"(\\d\\d|\\d)",s:"(\\d\\d|\\d)",u:"(.+)",w:"(\\d\\d|\\d)",y:"(\\d{2})"},w={Z:function(e){return e.toISOString()},D:function(e,n,t){return n.weekdays.shorthand[w.w(e,n,t)]},F:function(e,n,t){return h(w.n(e,n,t)-1,!1,n)},G:function(e,n,t){return o(w.h(e,n,t))},H:function(e){return o(e.getHours())},J:function(e,n){return void 0!==n.ordinal?e.getDate()+n.ordinal(e.getDate()):e.getDate()},K:function(e,n){return n.amPM[r(e.getHours()>11)]},M:function(e,n){return h(e.getMonth(),!0,n)},S:function(e){return o(e.getSeconds())},U:function(e){return e.getTime()/1e3},W:function(e,n,t){return t.getWeek(e)},Y:function(e){return o(e.getFullYear(),4)},d:function(e){return o(e.getDate())},h:function(e){return e.getHours()%12?e.getHours()%12:12},i:function(e){return o(e.getMinutes())},j:function(e){return e.getDate()},l:function(e,n){return n.weekdays.longhand[e.getDay()]},m:function(e){return o(e.getMonth()+1)},n:function(e){return e.getMonth()+1},s:function(e){return e.getSeconds()},u:function(e){return e.getTime()},w:function(e){return e.getDay()},y:function(e){return String(e.getFullYear()).substring(2)}},b=function(e){var n=e.config,t=void 0===n?a:n,o=e.l10n,r=void 0===o?i:o,l=e.isMobile,c=void 0!==l&&l;return function(e,n,a){var i=a||r;return void 0===t.formatDate||c?n.split("").map((function(n,a,o){return w[n]&&"\\"!==o[a-1]?w[n](e,i,t):"\\"!==n?n:""})).join(""):t.formatDate(e,n,i)}},C=function(e){var n=e.config,t=void 0===n?a:n,o=e.l10n,r=void 0===o?i:o;return function(e,n,i,o){if(0===e||e){var l,c=o||r,s=e;if(e instanceof Date)l=new Date(e.getTime());else if("string"!=typeof e&&void 0!==e.toFixed)l=new Date(e);else if("string"==typeof e){var d=n||(t||a).dateFormat,u=String(e).trim();if("today"===u)l=new Date,i=!0;else if(t&&t.parseDate)l=t.parseDate(e,d);else if(/Z$/.test(u)||/GMT$/.test(u))l=new Date(e);else{for(var f=void 0,m=[],g=0,p=0,h="";g<d.length;g++){var w=d[g],b="\\"===w,C="\\"===d[g-1]||b;if(D[w]&&!C){h+=D[w];var M=new RegExp(h).exec(e);M&&(f=!0)&&m["Y"!==w?"push":"unshift"]({fn:v[w],val:M[++p]})}else b||(h+=".")}l=t&&t.noCalendar?new Date((new Date).setHours(0,0,0,0)):new Date((new Date).getFullYear(),0,1,0,0,0,0),m.forEach((function(e){var n=e.fn,t=e.val;return l=n(l,t,c)||l})),l=f?l:void 0}}if(l instanceof Date&&!isNaN(l.getTime()))return!0===i&&l.setHours(0,0,0,0),l;t.errorHandler(new Error("Invalid date provided: "+s))}}};function M(e,n,t){return void 0===t&&(t=!0),!1!==t?new Date(e.getTime()).setHours(0,0,0,0)-new Date(n.getTime()).setHours(0,0,0,0):e.getTime()-n.getTime()}var y=function(e,n,t){return 3600*e+60*n+t},x=864e5;function E(e){var n=e.defaultHour,t=e.defaultMinute,a=e.defaultSeconds;if(void 0!==e.minDate){var i=e.minDate.getHours(),o=e.minDate.getMinutes(),r=e.minDate.getSeconds();n<i&&(n=i),n===i&&t<o&&(t=o),n===i&&t===o&&a<r&&(a=e.minDate.getSeconds())}if(void 0!==e.maxDate){var l=e.maxDate.getHours(),c=e.maxDate.getMinutes();(n=Math.min(n,l))===l&&(t=Math.min(c,t)),n===l&&t===c&&(a=e.maxDate.getSeconds())}return{hours:n,minutes:t,seconds:a}}"function"!=typeof Object.assign&&(Object.assign=function(e){for(var n=[],t=1;t<arguments.length;t++)n[t-1]=arguments[t];if(!e)throw TypeError("Cannot convert undefined or null to object");for(var a=function(n){n&&Object.keys(n).forEach((function(t){return e[t]=n[t]}))},i=0,o=n;i<o.length;i++){var r=o[i];a(r)}return e});function k(p,v){var w={config:e(e({},a),I.defaultConfig),l10n:i};function k(){var e;return(null===(e=w.calendarContainer)||void 0===e?void 0:e.getRootNode()).activeElement||document.activeElement}function T(e){return e.bind(w)}function S(){var e=w.config;!1===e.weekNumbers&&1===e.showMonths||!0!==e.noCalendar&&window.requestAnimationFrame((function(){if(void 0!==w.calendarContainer&&(w.calendarContainer.style.visibility="hidden",w.calendarContainer.style.display="block"),void 0!==w.daysContainer){var n=(w.days.offsetWidth+1)*e.showMonths;w.daysContainer.style.width=n+"px",w.calendarContainer.style.width=n+(void 0!==w.weekWrapper?w.weekWrapper.offsetWidth:0)+"px",w.calendarContainer.style.removeProperty("visibility"),w.calendarContainer.style.removeProperty("display")}}))}function _(e){if(0===w.selectedDates.length){var n=void 0===w.config.minDate||M(new Date,w.config.minDate)>=0?new Date:new Date(w.config.minDate.getTime()),t=E(w.config);n.setHours(t.hours,t.minutes,t.seconds,n.getMilliseconds()),w.selectedDates=[n],w.latestSelectedDateObj=n}void 0!==e&&"blur"!==e.type&&function(e){e.preventDefault();var n="keydown"===e.type,t=g(e),a=t;void 0!==w.amPM&&t===w.amPM&&(w.amPM.textContent=w.l10n.amPM[r(w.amPM.textContent===w.l10n.amPM[0])]);var i=parseFloat(a.getAttribute("min")),l=parseFloat(a.getAttribute("max")),c=parseFloat(a.getAttribute("step")),s=parseInt(a.value,10),d=e.delta||(n?38===e.which?1:-1:0),u=s+c*d;if(void 0!==a.value&&2===a.value.length){var f=a===w.hourElement,m=a===w.minuteElement;u<i?(u=l+u+r(!f)+(r(f)&&r(!w.amPM)),m&&L(void 0,-1,w.hourElement)):u>l&&(u=a===w.hourElement?u-l-r(!w.amPM):i,m&&L(void 0,1,w.hourElement)),w.amPM&&f&&(1===c?u+s===23:Math.abs(u-s)>c)&&(w.amPM.textContent=w.l10n.amPM[r(w.amPM.textContent===w.l10n.amPM[0])]),a.value=o(u)}}(e);var a=w._input.value;O(),ye(),w._input.value!==a&&w._debouncedChange()}function O(){if(void 0!==w.hourElement&&void 0!==w.minuteElement){var e,n,t=(parseInt(w.hourElement.value.slice(-2),10)||0)%24,a=(parseInt(w.minuteElement.value,10)||0)%60,i=void 0!==w.secondElement?(parseInt(w.secondElement.value,10)||0)%60:0;void 0!==w.amPM&&(e=t,n=w.amPM.textContent,t=e%12+12*r(n===w.l10n.amPM[1]));var o=void 0!==w.config.minTime||w.config.minDate&&w.minDateHasTime&&w.latestSelectedDateObj&&0===M(w.latestSelectedDateObj,w.config.minDate,!0),l=void 0!==w.config.maxTime||w.config.maxDate&&w.maxDateHasTime&&w.latestSelectedDateObj&&0===M(w.latestSelectedDateObj,w.config.maxDate,!0);if(void 0!==w.config.maxTime&&void 0!==w.config.minTime&&w.config.minTime>w.config.maxTime){var c=y(w.config.minTime.getHours(),w.config.minTime.getMinutes(),w.config.minTime.getSeconds()),s=y(w.config.maxTime.getHours(),w.config.maxTime.getMinutes(),w.config.maxTime.getSeconds()),d=y(t,a,i);if(d>s&&d<c){var u=function(e){var n=Math.floor(e/3600),t=(e-3600*n)/60;return[n,t,e-3600*n-60*t]}(c);t=u[0],a=u[1],i=u[2]}}else{if(l){var f=void 0!==w.config.maxTime?w.config.maxTime:w.config.maxDate;(t=Math.min(t,f.getHours()))===f.getHours()&&(a=Math.min(a,f.getMinutes())),a===f.getMinutes()&&(i=Math.min(i,f.getSeconds()))}if(o){var m=void 0!==w.config.minTime?w.config.minTime:w.config.minDate;(t=Math.max(t,m.getHours()))===m.getHours()&&a<m.getMinutes()&&(a=m.getMinutes()),a===m.getMinutes()&&(i=Math.max(i,m.getSeconds()))}}A(t,a,i)}}function F(e){var n=e||w.latestSelectedDateObj;n&&n instanceof Date&&A(n.getHours(),n.getMinutes(),n.getSeconds())}function A(e,n,t){void 0!==w.latestSelectedDateObj&&w.latestSelectedDateObj.setHours(e%24,n,t||0,0),w.hourElement&&w.minuteElement&&!w.isMobile&&(w.hourElement.value=o(w.config.time_24hr?e:(12+e)%12+12*r(e%12==0)),w.minuteElement.value=o(n),void 0!==w.amPM&&(w.amPM.textContent=w.l10n.amPM[r(e>=12)]),void 0!==w.secondElement&&(w.secondElement.value=o(t)))}function N(e){var n=g(e),t=parseInt(n.value)+(e.delta||0);(t/1e3>1||"Enter"===e.key&&!/[^\d]/.test(t.toString()))&&ee(t)}function P(e,n,t,a){return n instanceof Array?n.forEach((function(n){return P(e,n,t,a)})):e instanceof Array?e.forEach((function(e){return P(e,n,t,a)})):(e.addEventListener(n,t,a),void w._handlers.push({remove:function(){return e.removeEventListener(n,t,a)}}))}function Y(){De("onChange")}function j(e,n){var t=void 0!==e?w.parseDate(e):w.latestSelectedDateObj||(w.config.minDate&&w.config.minDate>w.now?w.config.minDate:w.config.maxDate&&w.config.maxDate<w.now?w.config.maxDate:w.now),a=w.currentYear,i=w.currentMonth;try{void 0!==t&&(w.currentYear=t.getFullYear(),w.currentMonth=t.getMonth())}catch(e){e.message="Invalid date supplied: "+t,w.config.errorHandler(e)}n&&w.currentYear!==a&&(De("onYearChange"),q()),!n||w.currentYear===a&&w.currentMonth===i||De("onMonthChange"),w.redraw()}function H(e){var n=g(e);~n.className.indexOf("arrow")&&L(e,n.classList.contains("arrowUp")?1:-1)}function L(e,n,t){var a=e&&g(e),i=t||a&&a.parentNode&&a.parentNode.firstChild,o=we("increment");o.delta=n,i&&i.dispatchEvent(o)}function R(e,n,t,a){var i=ne(n,!0),o=d("span",e,n.getDate().toString());return o.dateObj=n,o.$i=a,o.setAttribute("aria-label",w.formatDate(n,w.config.ariaDateFormat)),-1===e.indexOf("hidden")&&0===M(n,w.now)&&(w.todayDateElem=o,o.classList.add("today"),o.setAttribute("aria-current","date")),i?(o.tabIndex=-1,be(n)&&(o.classList.add("selected"),w.selectedDateElem=o,"range"===w.config.mode&&(s(o,"startRange",w.selectedDates[0]&&0===M(n,w.selectedDates[0],!0)),s(o,"endRange",w.selectedDates[1]&&0===M(n,w.selectedDates[1],!0)),"nextMonthDay"===e&&o.classList.add("inRange")))):o.classList.add("flatpickr-disabled"),"range"===w.config.mode&&function(e){return!("range"!==w.config.mode||w.selectedDates.length<2)&&(M(e,w.selectedDates[0])>=0&&M(e,w.selectedDates[1])<=0)}(n)&&!be(n)&&o.classList.add("inRange"),w.weekNumbers&&1===w.config.showMonths&&"prevMonthDay"!==e&&a%7==6&&w.weekNumbers.insertAdjacentHTML("beforeend","<span class='flatpickr-day'>"+w.config.getWeek(n)+"</span>"),De("onDayCreate",o),o}function W(e){e.focus(),"range"===w.config.mode&&oe(e)}function B(e){for(var n=e>0?0:w.config.showMonths-1,t=e>0?w.config.showMonths:-1,a=n;a!=t;a+=e)for(var i=w.daysContainer.children[a],o=e>0?0:i.children.length-1,r=e>0?i.children.length:-1,l=o;l!=r;l+=e){var c=i.children[l];if(-1===c.className.indexOf("hidden")&&ne(c.dateObj))return c}}function J(e,n){var t=k(),a=te(t||document.body),i=void 0!==e?e:a?t:void 0!==w.selectedDateElem&&te(w.selectedDateElem)?w.selectedDateElem:void 0!==w.todayDateElem&&te(w.todayDateElem)?w.todayDateElem:B(n>0?1:-1);void 0===i?w._input.focus():a?function(e,n){for(var t=-1===e.className.indexOf("Month")?e.dateObj.getMonth():w.currentMonth,a=n>0?w.config.showMonths:-1,i=n>0?1:-1,o=t-w.currentMonth;o!=a;o+=i)for(var r=w.daysContainer.children[o],l=t-w.currentMonth===o?e.$i+n:n<0?r.children.length-1:0,c=r.children.length,s=l;s>=0&&s<c&&s!=(n>0?c:-1);s+=i){var d=r.children[s];if(-1===d.className.indexOf("hidden")&&ne(d.dateObj)&&Math.abs(e.$i-s)>=Math.abs(n))return W(d)}w.changeMonth(i),J(B(i),0)}(i,n):W(i)}function K(e,n){for(var t=(new Date(e,n,1).getDay()-w.l10n.firstDayOfWeek+7)%7,a=w.utils.getDaysInMonth((n-1+12)%12,e),i=w.utils.getDaysInMonth(n,e),o=window.document.createDocumentFragment(),r=w.config.showMonths>1,l=r?"prevMonthDay hidden":"prevMonthDay",c=r?"nextMonthDay hidden":"nextMonthDay",s=a+1-t,u=0;s<=a;s++,u++)o.appendChild(R("flatpickr-day "+l,new Date(e,n-1,s),0,u));for(s=1;s<=i;s++,u++)o.appendChild(R("flatpickr-day",new Date(e,n,s),0,u));for(var f=i+1;f<=42-t&&(1===w.config.showMonths||u%7!=0);f++,u++)o.appendChild(R("flatpickr-day "+c,new Date(e,n+1,f%i),0,u));var m=d("div","dayContainer");return m.appendChild(o),m}function U(){if(void 0!==w.daysContainer){u(w.daysContainer),w.weekNumbers&&u(w.weekNumbers);for(var e=document.createDocumentFragment(),n=0;n<w.config.showMonths;n++){var t=new Date(w.currentYear,w.currentMonth,1);t.setMonth(w.currentMonth+n),e.appendChild(K(t.getFullYear(),t.getMonth()))}w.daysContainer.appendChild(e),w.days=w.daysContainer.firstChild,"range"===w.config.mode&&1===w.selectedDates.length&&oe()}}function q(){if(!(w.config.showMonths>1||"dropdown"!==w.config.monthSelectorType)){var e=function(e){return!(void 0!==w.config.minDate&&w.currentYear===w.config.minDate.getFullYear()&&e<w.config.minDate.getMonth())&&!(void 0!==w.config.maxDate&&w.currentYear===w.config.maxDate.getFullYear()&&e>w.config.maxDate.getMonth())};w.monthsDropdownContainer.tabIndex=-1,w.monthsDropdownContainer.innerHTML="";for(var n=0;n<12;n++)if(e(n)){var t=d("option","flatpickr-monthDropdown-month");t.value=new Date(w.currentYear,n).getMonth().toString(),t.textContent=h(n,w.config.shorthandCurrentMonth,w.l10n),t.tabIndex=-1,w.currentMonth===n&&(t.selected=!0),w.monthsDropdownContainer.appendChild(t)}}}function $(){var e,n=d("div","flatpickr-month"),t=window.document.createDocumentFragment();w.config.showMonths>1||"static"===w.config.monthSelectorType?e=d("span","cur-month"):(w.monthsDropdownContainer=d("select","flatpickr-monthDropdown-months"),w.monthsDropdownContainer.setAttribute("aria-label",w.l10n.monthAriaLabel),P(w.monthsDropdownContainer,"change",(function(e){var n=g(e),t=parseInt(n.value,10);w.changeMonth(t-w.currentMonth),De("onMonthChange")})),q(),e=w.monthsDropdownContainer);var a=m("cur-year",{tabindex:"-1"}),i=a.getElementsByTagName("input")[0];i.setAttribute("aria-label",w.l10n.yearAriaLabel),w.config.minDate&&i.setAttribute("min",w.config.minDate.getFullYear().toString()),w.config.maxDate&&(i.setAttribute("max",w.config.maxDate.getFullYear().toString()),i.disabled=!!w.config.minDate&&w.config.minDate.getFullYear()===w.config.maxDate.getFullYear());var o=d("div","flatpickr-current-month");return o.appendChild(e),o.appendChild(a),t.appendChild(o),n.appendChild(t),{container:n,yearElement:i,monthElement:e}}function V(){u(w.monthNav),w.monthNav.appendChild(w.prevMonthNav),w.config.showMonths&&(w.yearElements=[],w.monthElements=[]);for(var e=w.config.showMonths;e--;){var n=$();w.yearElements.push(n.yearElement),w.monthElements.push(n.monthElement),w.monthNav.appendChild(n.container)}w.monthNav.appendChild(w.nextMonthNav)}function z(){w.weekdayContainer?u(w.weekdayContainer):w.weekdayContainer=d("div","flatpickr-weekdays");for(var e=w.config.showMonths;e--;){var n=d("div","flatpickr-weekdaycontainer");w.weekdayContainer.appendChild(n)}return G(),w.weekdayContainer}function G(){if(w.weekdayContainer){var e=w.l10n.firstDayOfWeek,t=n(w.l10n.weekdays.shorthand);e>0&&e<t.length&&(t=n(t.splice(e,t.length),t.splice(0,e)));for(var a=w.config.showMonths;a--;)w.weekdayContainer.children[a].innerHTML="\n      <span class='flatpickr-weekday'>\n        "+t.join("</span><span class='flatpickr-weekday'>")+"\n      </span>\n      "}}function Z(e,n){void 0===n&&(n=!0);var t=n?e:e-w.currentMonth;t<0&&!0===w._hidePrevMonthArrow||t>0&&!0===w._hideNextMonthArrow||(w.currentMonth+=t,(w.currentMonth<0||w.currentMonth>11)&&(w.currentYear+=w.currentMonth>11?1:-1,w.currentMonth=(w.currentMonth+12)%12,De("onYearChange"),q()),U(),De("onMonthChange"),Ce())}function Q(e){return w.calendarContainer.contains(e)}function X(e){if(w.isOpen&&!w.config.inline){var n=g(e),t=Q(n),a=!(n===w.input||n===w.altInput||w.element.contains(n)||e.path&&e.path.indexOf&&(~e.path.indexOf(w.input)||~e.path.indexOf(w.altInput)))&&!t&&!Q(e.relatedTarget),i=!w.config.ignoredFocusElements.some((function(e){return e.contains(n)}));a&&i&&(w.config.allowInput&&w.setDate(w._input.value,!1,w.config.altInput?w.config.altFormat:w.config.dateFormat),void 0!==w.timeContainer&&void 0!==w.minuteElement&&void 0!==w.hourElement&&""!==w.input.value&&void 0!==w.input.value&&_(),w.close(),w.config&&"range"===w.config.mode&&1===w.selectedDates.length&&w.clear(!1))}}function ee(e){if(!(!e||w.config.minDate&&e<w.config.minDate.getFullYear()||w.config.maxDate&&e>w.config.maxDate.getFullYear())){var n=e,t=w.currentYear!==n;w.currentYear=n||w.currentYear,w.config.maxDate&&w.currentYear===w.config.maxDate.getFullYear()?w.currentMonth=Math.min(w.config.maxDate.getMonth(),w.currentMonth):w.config.minDate&&w.currentYear===w.config.minDate.getFullYear()&&(w.currentMonth=Math.max(w.config.minDate.getMonth(),w.currentMonth)),t&&(w.redraw(),De("onYearChange"),q())}}function ne(e,n){var t;void 0===n&&(n=!0);var a=w.parseDate(e,void 0,n);if(w.config.minDate&&a&&M(a,w.config.minDate,void 0!==n?n:!w.minDateHasTime)<0||w.config.maxDate&&a&&M(a,w.config.maxDate,void 0!==n?n:!w.maxDateHasTime)>0)return!1;if(!w.config.enable&&0===w.config.disable.length)return!0;if(void 0===a)return!1;for(var i=!!w.config.enable,o=null!==(t=w.config.enable)&&void 0!==t?t:w.config.disable,r=0,l=void 0;r<o.length;r++){if("function"==typeof(l=o[r])&&l(a))return i;if(l instanceof Date&&void 0!==a&&l.getTime()===a.getTime())return i;if("string"==typeof l){var c=w.parseDate(l,void 0,!0);return c&&c.getTime()===a.getTime()?i:!i}if("object"==typeof l&&void 0!==a&&l.from&&l.to&&a.getTime()>=l.from.getTime()&&a.getTime()<=l.to.getTime())return i}return!i}function te(e){return void 0!==w.daysContainer&&(-1===e.className.indexOf("hidden")&&-1===e.className.indexOf("flatpickr-disabled")&&w.daysContainer.contains(e))}function ae(e){var n=e.target===w._input,t=w._input.value.trimEnd()!==Me();!n||!t||e.relatedTarget&&Q(e.relatedTarget)||w.setDate(w._input.value,!0,e.target===w.altInput?w.config.altFormat:w.config.dateFormat)}function ie(e){var n=g(e),t=w.config.wrap?p.contains(n):n===w._input,a=w.config.allowInput,i=w.isOpen&&(!a||!t),o=w.config.inline&&t&&!a;if(13===e.keyCode&&t){if(a)return w.setDate(w._input.value,!0,n===w.altInput?w.config.altFormat:w.config.dateFormat),w.close(),n.blur();w.open()}else if(Q(n)||i||o){var r=!!w.timeContainer&&w.timeContainer.contains(n);switch(e.keyCode){case 13:r?(e.preventDefault(),_(),fe()):me(e);break;case 27:e.preventDefault(),fe();break;case 8:case 46:t&&!w.config.allowInput&&(e.preventDefault(),w.clear());break;case 37:case 39:if(r||t)w.hourElement&&w.hourElement.focus();else{e.preventDefault();var l=k();if(void 0!==w.daysContainer&&(!1===a||l&&te(l))){var c=39===e.keyCode?1:-1;e.ctrlKey?(e.stopPropagation(),Z(c),J(B(1),0)):J(void 0,c)}}break;case 38:case 40:e.preventDefault();var s=40===e.keyCode?1:-1;w.daysContainer&&void 0!==n.$i||n===w.input||n===w.altInput?e.ctrlKey?(e.stopPropagation(),ee(w.currentYear-s),J(B(1),0)):r||J(void 0,7*s):n===w.currentYearElement?ee(w.currentYear-s):w.config.enableTime&&(!r&&w.hourElement&&w.hourElement.focus(),_(e),w._debouncedChange());break;case 9:if(r){var d=[w.hourElement,w.minuteElement,w.secondElement,w.amPM].concat(w.pluginElements).filter((function(e){return e})),u=d.indexOf(n);if(-1!==u){var f=d[u+(e.shiftKey?-1:1)];e.preventDefault(),(f||w._input).focus()}}else!w.config.noCalendar&&w.daysContainer&&w.daysContainer.contains(n)&&e.shiftKey&&(e.preventDefault(),w._input.focus())}}if(void 0!==w.amPM&&n===w.amPM)switch(e.key){case w.l10n.amPM[0].charAt(0):case w.l10n.amPM[0].charAt(0).toLowerCase():w.amPM.textContent=w.l10n.amPM[0],O(),ye();break;case w.l10n.amPM[1].charAt(0):case w.l10n.amPM[1].charAt(0).toLowerCase():w.amPM.textContent=w.l10n.amPM[1],O(),ye()}(t||Q(n))&&De("onKeyDown",e)}function oe(e,n){if(void 0===n&&(n="flatpickr-day"),1===w.selectedDates.length&&(!e||e.classList.contains(n)&&!e.classList.contains("flatpickr-disabled"))){for(var t=e?e.dateObj.getTime():w.days.firstElementChild.dateObj.getTime(),a=w.parseDate(w.selectedDates[0],void 0,!0).getTime(),i=Math.min(t,w.selectedDates[0].getTime()),o=Math.max(t,w.selectedDates[0].getTime()),r=!1,l=0,c=0,s=i;s<o;s+=x)ne(new Date(s),!0)||(r=r||s>i&&s<o,s<a&&(!l||s>l)?l=s:s>a&&(!c||s<c)&&(c=s));Array.from(w.rContainer.querySelectorAll("*:nth-child(-n+"+w.config.showMonths+") > ."+n)).forEach((function(n){var i,o,s,d=n.dateObj.getTime(),u=l>0&&d<l||c>0&&d>c;if(u)return n.classList.add("notAllowed"),void["inRange","startRange","endRange"].forEach((function(e){n.classList.remove(e)}));r&&!u||(["startRange","inRange","endRange","notAllowed"].forEach((function(e){n.classList.remove(e)})),void 0!==e&&(e.classList.add(t<=w.selectedDates[0].getTime()?"startRange":"endRange"),a<t&&d===a?n.classList.add("startRange"):a>t&&d===a&&n.classList.add("endRange"),d>=l&&(0===c||d<=c)&&(o=a,s=t,(i=d)>Math.min(o,s)&&i<Math.max(o,s))&&n.classList.add("inRange")))}))}}function re(){!w.isOpen||w.config.static||w.config.inline||de()}function le(e){return function(n){var t=w.config["_"+e+"Date"]=w.parseDate(n,w.config.dateFormat),a=w.config["_"+("min"===e?"max":"min")+"Date"];void 0!==t&&(w["min"===e?"minDateHasTime":"maxDateHasTime"]=t.getHours()>0||t.getMinutes()>0||t.getSeconds()>0),w.selectedDates&&(w.selectedDates=w.selectedDates.filter((function(e){return ne(e)})),w.selectedDates.length||"min"!==e||F(t),ye()),w.daysContainer&&(ue(),void 0!==t?w.currentYearElement[e]=t.getFullYear().toString():w.currentYearElement.removeAttribute(e),w.currentYearElement.disabled=!!a&&void 0!==t&&a.getFullYear()===t.getFullYear())}}function ce(){return w.config.wrap?p.querySelector("[data-input]"):p}function se(){"object"!=typeof w.config.locale&&void 0===I.l10ns[w.config.locale]&&w.config.errorHandler(new Error("flatpickr: invalid locale "+w.config.locale)),w.l10n=e(e({},I.l10ns.default),"object"==typeof w.config.locale?w.config.locale:"default"!==w.config.locale?I.l10ns[w.config.locale]:void 0),D.D="("+w.l10n.weekdays.shorthand.join("|")+")",D.l="("+w.l10n.weekdays.longhand.join("|")+")",D.M="("+w.l10n.months.shorthand.join("|")+")",D.F="("+w.l10n.months.longhand.join("|")+")",D.K="("+w.l10n.amPM[0]+"|"+w.l10n.amPM[1]+"|"+w.l10n.amPM[0].toLowerCase()+"|"+w.l10n.amPM[1].toLowerCase()+")",void 0===e(e({},v),JSON.parse(JSON.stringify(p.dataset||{}))).time_24hr&&void 0===I.defaultConfig.time_24hr&&(w.config.time_24hr=w.l10n.time_24hr),w.formatDate=b(w),w.parseDate=C({config:w.config,l10n:w.l10n})}function de(e){if("function"!=typeof w.config.position){if(void 0!==w.calendarContainer){De("onPreCalendarPosition");var n=e||w._positionElement,t=Array.prototype.reduce.call(w.calendarContainer.children,(function(e,n){return e+n.offsetHeight}),0),a=w.calendarContainer.offsetWidth,i=w.config.position.split(" "),o=i[0],r=i.length>1?i[1]:null,l=n.getBoundingClientRect(),c=window.innerHeight-l.bottom,d="above"===o||"below"!==o&&c<t&&l.top>t,u=window.pageYOffset+l.top+(d?-t-2:n.offsetHeight+2);if(s(w.calendarContainer,"arrowTop",!d),s(w.calendarContainer,"arrowBottom",d),!w.config.inline){var f=window.pageXOffset+l.left,m=!1,g=!1;"center"===r?(f-=(a-l.width)/2,m=!0):"right"===r&&(f-=a-l.width,g=!0),s(w.calendarContainer,"arrowLeft",!m&&!g),s(w.calendarContainer,"arrowCenter",m),s(w.calendarContainer,"arrowRight",g);var p=window.document.body.offsetWidth-(window.pageXOffset+l.right),h=f+a>window.document.body.offsetWidth,v=p+a>window.document.body.offsetWidth;if(s(w.calendarContainer,"rightMost",h),!w.config.static)if(w.calendarContainer.style.top=u+"px",h)if(v){var D=function(){for(var e=null,n=0;n<document.styleSheets.length;n++){var t=document.styleSheets[n];if(t.cssRules){try{t.cssRules}catch(e){continue}e=t;break}}return null!=e?e:(a=document.createElement("style"),document.head.appendChild(a),a.sheet);var a}();if(void 0===D)return;var b=window.document.body.offsetWidth,C=Math.max(0,b/2-a/2),M=D.cssRules.length,y="{left:"+l.left+"px;right:auto;}";s(w.calendarContainer,"rightMost",!1),s(w.calendarContainer,"centerMost",!0),D.insertRule(".flatpickr-calendar.centerMost:before,.flatpickr-calendar.centerMost:after"+y,M),w.calendarContainer.style.left=C+"px",w.calendarContainer.style.right="auto"}else w.calendarContainer.style.left="auto",w.calendarContainer.style.right=p+"px";else w.calendarContainer.style.left=f+"px",w.calendarContainer.style.right="auto"}}}else w.config.position(w,e)}function ue(){w.config.noCalendar||w.isMobile||(q(),Ce(),U())}function fe(){w._input.focus(),-1!==window.navigator.userAgent.indexOf("MSIE")||void 0!==navigator.msMaxTouchPoints?setTimeout(w.close,0):w.close()}function me(e){e.preventDefault(),e.stopPropagation();var n=f(g(e),(function(e){return e.classList&&e.classList.contains("flatpickr-day")&&!e.classList.contains("flatpickr-disabled")&&!e.classList.contains("notAllowed")}));if(void 0!==n){var t=n,a=w.latestSelectedDateObj=new Date(t.dateObj.getTime()),i=(a.getMonth()<w.currentMonth||a.getMonth()>w.currentMonth+w.config.showMonths-1)&&"range"!==w.config.mode;if(w.selectedDateElem=t,"single"===w.config.mode)w.selectedDates=[a];else if("multiple"===w.config.mode){var o=be(a);o?w.selectedDates.splice(parseInt(o),1):w.selectedDates.push(a)}else"range"===w.config.mode&&(2===w.selectedDates.length&&w.clear(!1,!1),w.latestSelectedDateObj=a,w.selectedDates.push(a),0!==M(a,w.selectedDates[0],!0)&&w.selectedDates.sort((function(e,n){return e.getTime()-n.getTime()})));if(O(),i){var r=w.currentYear!==a.getFullYear();w.currentYear=a.getFullYear(),w.currentMonth=a.getMonth(),r&&(De("onYearChange"),q()),De("onMonthChange")}if(Ce(),U(),ye(),i||"range"===w.config.mode||1!==w.config.showMonths?void 0!==w.selectedDateElem&&void 0===w.hourElement&&w.selectedDateElem&&w.selectedDateElem.focus():W(t),void 0!==w.hourElement&&void 0!==w.hourElement&&w.hourElement.focus(),w.config.closeOnSelect){var l="single"===w.config.mode&&!w.config.enableTime,c="range"===w.config.mode&&2===w.selectedDates.length&&!w.config.enableTime;(l||c)&&fe()}Y()}}w.parseDate=C({config:w.config,l10n:w.l10n}),w._handlers=[],w.pluginElements=[],w.loadedPlugins=[],w._bind=P,w._setHoursFromDate=F,w._positionCalendar=de,w.changeMonth=Z,w.changeYear=ee,w.clear=function(e,n){void 0===e&&(e=!0);void 0===n&&(n=!0);w.input.value="",void 0!==w.altInput&&(w.altInput.value="");void 0!==w.mobileInput&&(w.mobileInput.value="");w.selectedDates=[],w.latestSelectedDateObj=void 0,!0===n&&(w.currentYear=w._initialDate.getFullYear(),w.currentMonth=w._initialDate.getMonth());if(!0===w.config.enableTime){var t=E(w.config),a=t.hours,i=t.minutes,o=t.seconds;A(a,i,o)}w.redraw(),e&&De("onChange")},w.close=function(){w.isOpen=!1,w.isMobile||(void 0!==w.calendarContainer&&w.calendarContainer.classList.remove("open"),void 0!==w._input&&w._input.classList.remove("active"));De("onClose")},w.onMouseOver=oe,w._createElement=d,w.createDay=R,w.destroy=function(){void 0!==w.config&&De("onDestroy");for(var e=w._handlers.length;e--;)w._handlers[e].remove();if(w._handlers=[],w.mobileInput)w.mobileInput.parentNode&&w.mobileInput.parentNode.removeChild(w.mobileInput),w.mobileInput=void 0;else if(w.calendarContainer&&w.calendarContainer.parentNode)if(w.config.static&&w.calendarContainer.parentNode){var n=w.calendarContainer.parentNode;if(n.lastChild&&n.removeChild(n.lastChild),n.parentNode){for(;n.firstChild;)n.parentNode.insertBefore(n.firstChild,n);n.parentNode.removeChild(n)}}else w.calendarContainer.parentNode.removeChild(w.calendarContainer);w.altInput&&(w.input.type="text",w.altInput.parentNode&&w.altInput.parentNode.removeChild(w.altInput),delete w.altInput);w.input&&(w.input.type=w.input._type,w.input.classList.remove("flatpickr-input"),w.input.removeAttribute("readonly"));["_showTimeInput","latestSelectedDateObj","_hideNextMonthArrow","_hidePrevMonthArrow","__hideNextMonthArrow","__hidePrevMonthArrow","isMobile","isOpen","selectedDateElem","minDateHasTime","maxDateHasTime","days","daysContainer","_input","_positionElement","innerContainer","rContainer","monthNav","todayDateElem","calendarContainer","weekdayContainer","prevMonthNav","nextMonthNav","monthsDropdownContainer","currentMonthElement","currentYearElement","navigationCurrentMonth","selectedDateElem","config"].forEach((function(e){try{delete w[e]}catch(e){}}))},w.isEnabled=ne,w.jumpToDate=j,w.updateValue=ye,w.open=function(e,n){void 0===n&&(n=w._positionElement);if(!0===w.isMobile){if(e){e.preventDefault();var t=g(e);t&&t.blur()}return void 0!==w.mobileInput&&(w.mobileInput.focus(),w.mobileInput.click()),void De("onOpen")}if(w._input.disabled||w.config.inline)return;var a=w.isOpen;w.isOpen=!0,a||(w.calendarContainer.classList.add("open"),w._input.classList.add("active"),De("onOpen"),de(n));!0===w.config.enableTime&&!0===w.config.noCalendar&&(!1!==w.config.allowInput||void 0!==e&&w.timeContainer.contains(e.relatedTarget)||setTimeout((function(){return w.hourElement.select()}),50))},w.redraw=ue,w.set=function(e,n){if(null!==e&&"object"==typeof e)for(var a in Object.assign(w.config,e),e)void 0!==ge[a]&&ge[a].forEach((function(e){return e()}));else w.config[e]=n,void 0!==ge[e]?ge[e].forEach((function(e){return e()})):t.indexOf(e)>-1&&(w.config[e]=c(n));w.redraw(),ye(!0)},w.setDate=function(e,n,t){void 0===n&&(n=!1);void 0===t&&(t=w.config.dateFormat);if(0!==e&&!e||e instanceof Array&&0===e.length)return w.clear(n);pe(e,t),w.latestSelectedDateObj=w.selectedDates[w.selectedDates.length-1],w.redraw(),j(void 0,n),F(),0===w.selectedDates.length&&w.clear(!1);ye(n),n&&De("onChange")},w.toggle=function(e){if(!0===w.isOpen)return w.close();w.open(e)};var ge={locale:[se,G],showMonths:[V,S,z],minDate:[j],maxDate:[j],positionElement:[ve],clickOpens:[function(){!0===w.config.clickOpens?(P(w._input,"focus",w.open),P(w._input,"click",w.open)):(w._input.removeEventListener("focus",w.open),w._input.removeEventListener("click",w.open))}]};function pe(e,n){var t=[];if(e instanceof Array)t=e.map((function(e){return w.parseDate(e,n)}));else if(e instanceof Date||"number"==typeof e)t=[w.parseDate(e,n)];else if("string"==typeof e)switch(w.config.mode){case"single":case"time":t=[w.parseDate(e,n)];break;case"multiple":t=e.split(w.config.conjunction).map((function(e){return w.parseDate(e,n)}));break;case"range":t=e.split(w.l10n.rangeSeparator).map((function(e){return w.parseDate(e,n)}))}else w.config.errorHandler(new Error("Invalid date supplied: "+JSON.stringify(e)));w.selectedDates=w.config.allowInvalidPreload?t:t.filter((function(e){return e instanceof Date&&ne(e,!1)})),"range"===w.config.mode&&w.selectedDates.sort((function(e,n){return e.getTime()-n.getTime()}))}function he(e){return e.slice().map((function(e){return"string"==typeof e||"number"==typeof e||e instanceof Date?w.parseDate(e,void 0,!0):e&&"object"==typeof e&&e.from&&e.to?{from:w.parseDate(e.from,void 0),to:w.parseDate(e.to,void 0)}:e})).filter((function(e){return e}))}function ve(){w._positionElement=w.config.positionElement||w._input}function De(e,n){if(void 0!==w.config){var t=w.config[e];if(void 0!==t&&t.length>0)for(var a=0;t[a]&&a<t.length;a++)t[a](w.selectedDates,w.input.value,w,n);"onChange"===e&&(w.input.dispatchEvent(we("change")),w.input.dispatchEvent(we("input")))}}function we(e){var n=document.createEvent("Event");return n.initEvent(e,!0,!0),n}function be(e){for(var n=0;n<w.selectedDates.length;n++){var t=w.selectedDates[n];if(t instanceof Date&&0===M(t,e))return""+n}return!1}function Ce(){w.config.noCalendar||w.isMobile||!w.monthNav||(w.yearElements.forEach((function(e,n){var t=new Date(w.currentYear,w.currentMonth,1);t.setMonth(w.currentMonth+n),w.config.showMonths>1||"static"===w.config.monthSelectorType?w.monthElements[n].textContent=h(t.getMonth(),w.config.shorthandCurrentMonth,w.l10n)+" ":w.monthsDropdownContainer.value=t.getMonth().toString(),e.value=t.getFullYear().toString()})),w._hidePrevMonthArrow=void 0!==w.config.minDate&&(w.currentYear===w.config.minDate.getFullYear()?w.currentMonth<=w.config.minDate.getMonth():w.currentYear<w.config.minDate.getFullYear()),w._hideNextMonthArrow=void 0!==w.config.maxDate&&(w.currentYear===w.config.maxDate.getFullYear()?w.currentMonth+1>w.config.maxDate.getMonth():w.currentYear>w.config.maxDate.getFullYear()))}function Me(e){var n=e||(w.config.altInput?w.config.altFormat:w.config.dateFormat);return w.selectedDates.map((function(e){return w.formatDate(e,n)})).filter((function(e,n,t){return"range"!==w.config.mode||w.config.enableTime||t.indexOf(e)===n})).join("range"!==w.config.mode?w.config.conjunction:w.l10n.rangeSeparator)}function ye(e){void 0===e&&(e=!0),void 0!==w.mobileInput&&w.mobileFormatStr&&(w.mobileInput.value=void 0!==w.latestSelectedDateObj?w.formatDate(w.latestSelectedDateObj,w.mobileFormatStr):""),w.input.value=Me(w.config.dateFormat),void 0!==w.altInput&&(w.altInput.value=Me(w.config.altFormat)),!1!==e&&De("onValueUpdate")}function xe(e){var n=g(e),t=w.prevMonthNav.contains(n),a=w.nextMonthNav.contains(n);t||a?Z(t?-1:1):w.yearElements.indexOf(n)>=0?n.select():n.classList.contains("arrowUp")?w.changeYear(w.currentYear+1):n.classList.contains("arrowDown")&&w.changeYear(w.currentYear-1)}return function(){w.element=w.input=p,w.isOpen=!1,function(){var n=["wrap","weekNumbers","allowInput","allowInvalidPreload","clickOpens","time_24hr","enableTime","noCalendar","altInput","shorthandCurrentMonth","inline","static","enableSeconds","disableMobile"],i=e(e({},JSON.parse(JSON.stringify(p.dataset||{}))),v),o={};w.config.parseDate=i.parseDate,w.config.formatDate=i.formatDate,Object.defineProperty(w.config,"enable",{get:function(){return w.config._enable},set:function(e){w.config._enable=he(e)}}),Object.defineProperty(w.config,"disable",{get:function(){return w.config._disable},set:function(e){w.config._disable=he(e)}});var r="time"===i.mode;if(!i.dateFormat&&(i.enableTime||r)){var l=I.defaultConfig.dateFormat||a.dateFormat;o.dateFormat=i.noCalendar||r?"H:i"+(i.enableSeconds?":S":""):l+" H:i"+(i.enableSeconds?":S":"")}if(i.altInput&&(i.enableTime||r)&&!i.altFormat){var s=I.defaultConfig.altFormat||a.altFormat;o.altFormat=i.noCalendar||r?"h:i"+(i.enableSeconds?":S K":" K"):s+" h:i"+(i.enableSeconds?":S":"")+" K"}Object.defineProperty(w.config,"minDate",{get:function(){return w.config._minDate},set:le("min")}),Object.defineProperty(w.config,"maxDate",{get:function(){return w.config._maxDate},set:le("max")});var d=function(e){return function(n){w.config["min"===e?"_minTime":"_maxTime"]=w.parseDate(n,"H:i:S")}};Object.defineProperty(w.config,"minTime",{get:function(){return w.config._minTime},set:d("min")}),Object.defineProperty(w.config,"maxTime",{get:function(){return w.config._maxTime},set:d("max")}),"time"===i.mode&&(w.config.noCalendar=!0,w.config.enableTime=!0);Object.assign(w.config,o,i);for(var u=0;u<n.length;u++)w.config[n[u]]=!0===w.config[n[u]]||"true"===w.config[n[u]];t.filter((function(e){return void 0!==w.config[e]})).forEach((function(e){w.config[e]=c(w.config[e]||[]).map(T)})),w.isMobile=!w.config.disableMobile&&!w.config.inline&&"single"===w.config.mode&&!w.config.disable.length&&!w.config.enable&&!w.config.weekNumbers&&/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);for(u=0;u<w.config.plugins.length;u++){var f=w.config.plugins[u](w)||{};for(var m in f)t.indexOf(m)>-1?w.config[m]=c(f[m]).map(T).concat(w.config[m]):void 0===i[m]&&(w.config[m]=f[m])}i.altInputClass||(w.config.altInputClass=ce().className+" "+w.config.altInputClass);De("onParseConfig")}(),se(),function(){if(w.input=ce(),!w.input)return void w.config.errorHandler(new Error("Invalid input element specified"));w.input._type=w.input.type,w.input.type="text",w.input.classList.add("flatpickr-input"),w._input=w.input,w.config.altInput&&(w.altInput=d(w.input.nodeName,w.config.altInputClass),w._input=w.altInput,w.altInput.placeholder=w.input.placeholder,w.altInput.disabled=w.input.disabled,w.altInput.required=w.input.required,w.altInput.tabIndex=w.input.tabIndex,w.altInput.type="text",w.input.setAttribute("type","hidden"),!w.config.static&&w.input.parentNode&&w.input.parentNode.insertBefore(w.altInput,w.input.nextSibling));w.config.allowInput||w._input.setAttribute("readonly","readonly");ve()}(),function(){w.selectedDates=[],w.now=w.parseDate(w.config.now)||new Date;var e=w.config.defaultDate||("INPUT"!==w.input.nodeName&&"TEXTAREA"!==w.input.nodeName||!w.input.placeholder||w.input.value!==w.input.placeholder?w.input.value:null);e&&pe(e,w.config.dateFormat);w._initialDate=w.selectedDates.length>0?w.selectedDates[0]:w.config.minDate&&w.config.minDate.getTime()>w.now.getTime()?w.config.minDate:w.config.maxDate&&w.config.maxDate.getTime()<w.now.getTime()?w.config.maxDate:w.now,w.currentYear=w._initialDate.getFullYear(),w.currentMonth=w._initialDate.getMonth(),w.selectedDates.length>0&&(w.latestSelectedDateObj=w.selectedDates[0]);void 0!==w.config.minTime&&(w.config.minTime=w.parseDate(w.config.minTime,"H:i"));void 0!==w.config.maxTime&&(w.config.maxTime=w.parseDate(w.config.maxTime,"H:i"));w.minDateHasTime=!!w.config.minDate&&(w.config.minDate.getHours()>0||w.config.minDate.getMinutes()>0||w.config.minDate.getSeconds()>0),w.maxDateHasTime=!!w.config.maxDate&&(w.config.maxDate.getHours()>0||w.config.maxDate.getMinutes()>0||w.config.maxDate.getSeconds()>0)}(),w.utils={getDaysInMonth:function(e,n){return void 0===e&&(e=w.currentMonth),void 0===n&&(n=w.currentYear),1===e&&(n%4==0&&n%100!=0||n%400==0)?29:w.l10n.daysInMonth[e]}},w.isMobile||function(){var e=window.document.createDocumentFragment();if(w.calendarContainer=d("div","flatpickr-calendar"),w.calendarContainer.tabIndex=-1,!w.config.noCalendar){if(e.appendChild((w.monthNav=d("div","flatpickr-months"),w.yearElements=[],w.monthElements=[],w.prevMonthNav=d("span","flatpickr-prev-month"),w.prevMonthNav.innerHTML=w.config.prevArrow,w.nextMonthNav=d("span","flatpickr-next-month"),w.nextMonthNav.innerHTML=w.config.nextArrow,V(),Object.defineProperty(w,"_hidePrevMonthArrow",{get:function(){return w.__hidePrevMonthArrow},set:function(e){w.__hidePrevMonthArrow!==e&&(s(w.prevMonthNav,"flatpickr-disabled",e),w.__hidePrevMonthArrow=e)}}),Object.defineProperty(w,"_hideNextMonthArrow",{get:function(){return w.__hideNextMonthArrow},set:function(e){w.__hideNextMonthArrow!==e&&(s(w.nextMonthNav,"flatpickr-disabled",e),w.__hideNextMonthArrow=e)}}),w.currentYearElement=w.yearElements[0],Ce(),w.monthNav)),w.innerContainer=d("div","flatpickr-innerContainer"),w.config.weekNumbers){var n=function(){w.calendarContainer.classList.add("hasWeeks");var e=d("div","flatpickr-weekwrapper");e.appendChild(d("span","flatpickr-weekday",w.l10n.weekAbbreviation));var n=d("div","flatpickr-weeks");return e.appendChild(n),{weekWrapper:e,weekNumbers:n}}(),t=n.weekWrapper,a=n.weekNumbers;w.innerContainer.appendChild(t),w.weekNumbers=a,w.weekWrapper=t}w.rContainer=d("div","flatpickr-rContainer"),w.rContainer.appendChild(z()),w.daysContainer||(w.daysContainer=d("div","flatpickr-days"),w.daysContainer.tabIndex=-1),U(),w.rContainer.appendChild(w.daysContainer),w.innerContainer.appendChild(w.rContainer),e.appendChild(w.innerContainer)}w.config.enableTime&&e.appendChild(function(){w.calendarContainer.classList.add("hasTime"),w.config.noCalendar&&w.calendarContainer.classList.add("noCalendar");var e=E(w.config);w.timeContainer=d("div","flatpickr-time"),w.timeContainer.tabIndex=-1;var n=d("span","flatpickr-time-separator",":"),t=m("flatpickr-hour",{"aria-label":w.l10n.hourAriaLabel});w.hourElement=t.getElementsByTagName("input")[0];var a=m("flatpickr-minute",{"aria-label":w.l10n.minuteAriaLabel});w.minuteElement=a.getElementsByTagName("input")[0],w.hourElement.tabIndex=w.minuteElement.tabIndex=-1,w.hourElement.value=o(w.latestSelectedDateObj?w.latestSelectedDateObj.getHours():w.config.time_24hr?e.hours:function(e){switch(e%24){case 0:case 12:return 12;default:return e%12}}(e.hours)),w.minuteElement.value=o(w.latestSelectedDateObj?w.latestSelectedDateObj.getMinutes():e.minutes),w.hourElement.setAttribute("step",w.config.hourIncrement.toString()),w.minuteElement.setAttribute("step",w.config.minuteIncrement.toString()),w.hourElement.setAttribute("min",w.config.time_24hr?"0":"1"),w.hourElement.setAttribute("max",w.config.time_24hr?"23":"12"),w.hourElement.setAttribute("maxlength","2"),w.minuteElement.setAttribute("min","0"),w.minuteElement.setAttribute("max","59"),w.minuteElement.setAttribute("maxlength","2"),w.timeContainer.appendChild(t),w.timeContainer.appendChild(n),w.timeContainer.appendChild(a),w.config.time_24hr&&w.timeContainer.classList.add("time24hr");if(w.config.enableSeconds){w.timeContainer.classList.add("hasSeconds");var i=m("flatpickr-second");w.secondElement=i.getElementsByTagName("input")[0],w.secondElement.value=o(w.latestSelectedDateObj?w.latestSelectedDateObj.getSeconds():e.seconds),w.secondElement.setAttribute("step",w.minuteElement.getAttribute("step")),w.secondElement.setAttribute("min","0"),w.secondElement.setAttribute("max","59"),w.secondElement.setAttribute("maxlength","2"),w.timeContainer.appendChild(d("span","flatpickr-time-separator",":")),w.timeContainer.appendChild(i)}w.config.time_24hr||(w.amPM=d("span","flatpickr-am-pm",w.l10n.amPM[r((w.latestSelectedDateObj?w.hourElement.value:w.config.defaultHour)>11)]),w.amPM.title=w.l10n.toggleTitle,w.amPM.tabIndex=-1,w.timeContainer.appendChild(w.amPM));return w.timeContainer}());s(w.calendarContainer,"rangeMode","range"===w.config.mode),s(w.calendarContainer,"animate",!0===w.config.animate),s(w.calendarContainer,"multiMonth",w.config.showMonths>1),w.calendarContainer.appendChild(e);var i=void 0!==w.config.appendTo&&void 0!==w.config.appendTo.nodeType;if((w.config.inline||w.config.static)&&(w.calendarContainer.classList.add(w.config.inline?"inline":"static"),w.config.inline&&(!i&&w.element.parentNode?w.element.parentNode.insertBefore(w.calendarContainer,w._input.nextSibling):void 0!==w.config.appendTo&&w.config.appendTo.appendChild(w.calendarContainer)),w.config.static)){var l=d("div","flatpickr-wrapper");w.element.parentNode&&w.element.parentNode.insertBefore(l,w.element),l.appendChild(w.element),w.altInput&&l.appendChild(w.altInput),l.appendChild(w.calendarContainer)}w.config.static||w.config.inline||(void 0!==w.config.appendTo?w.config.appendTo:window.document.body).appendChild(w.calendarContainer)}(),function(){w.config.wrap&&["open","close","toggle","clear"].forEach((function(e){Array.prototype.forEach.call(w.element.querySelectorAll("[data-"+e+"]"),(function(n){return P(n,"click",w[e])}))}));if(w.isMobile)return void function(){var e=w.config.enableTime?w.config.noCalendar?"time":"datetime-local":"date";w.mobileInput=d("input",w.input.className+" flatpickr-mobile"),w.mobileInput.tabIndex=1,w.mobileInput.type=e,w.mobileInput.disabled=w.input.disabled,w.mobileInput.required=w.input.required,w.mobileInput.placeholder=w.input.placeholder,w.mobileFormatStr="datetime-local"===e?"Y-m-d\\TH:i:S":"date"===e?"Y-m-d":"H:i:S",w.selectedDates.length>0&&(w.mobileInput.defaultValue=w.mobileInput.value=w.formatDate(w.selectedDates[0],w.mobileFormatStr));w.config.minDate&&(w.mobileInput.min=w.formatDate(w.config.minDate,"Y-m-d"));w.config.maxDate&&(w.mobileInput.max=w.formatDate(w.config.maxDate,"Y-m-d"));w.input.getAttribute("step")&&(w.mobileInput.step=String(w.input.getAttribute("step")));w.input.type="hidden",void 0!==w.altInput&&(w.altInput.type="hidden");try{w.input.parentNode&&w.input.parentNode.insertBefore(w.mobileInput,w.input.nextSibling)}catch(e){}P(w.mobileInput,"change",(function(e){w.setDate(g(e).value,!1,w.mobileFormatStr),De("onChange"),De("onClose")}))}();var e=l(re,50);w._debouncedChange=l(Y,300),w.daysContainer&&!/iPhone|iPad|iPod/i.test(navigator.userAgent)&&P(w.daysContainer,"mouseover",(function(e){"range"===w.config.mode&&oe(g(e))}));P(w._input,"keydown",ie),void 0!==w.calendarContainer&&P(w.calendarContainer,"keydown",ie);w.config.inline||w.config.static||P(window,"resize",e);void 0!==window.ontouchstart?P(window.document,"touchstart",X):P(window.document,"mousedown",X);P(window.document,"focus",X,{capture:!0}),!0===w.config.clickOpens&&(P(w._input,"focus",w.open),P(w._input,"click",w.open));void 0!==w.daysContainer&&(P(w.monthNav,"click",xe),P(w.monthNav,["keyup","increment"],N),P(w.daysContainer,"click",me));if(void 0!==w.timeContainer&&void 0!==w.minuteElement&&void 0!==w.hourElement){var n=function(e){return g(e).select()};P(w.timeContainer,["increment"],_),P(w.timeContainer,"blur",_,{capture:!0}),P(w.timeContainer,"click",H),P([w.hourElement,w.minuteElement],["focus","click"],n),void 0!==w.secondElement&&P(w.secondElement,"focus",(function(){return w.secondElement&&w.secondElement.select()})),void 0!==w.amPM&&P(w.amPM,"click",(function(e){_(e)}))}w.config.allowInput&&P(w._input,"blur",ae)}(),(w.selectedDates.length||w.config.noCalendar)&&(w.config.enableTime&&F(w.config.noCalendar?w.latestSelectedDateObj:void 0),ye(!1)),S();var n=/^((?!chrome|android).)*safari/i.test(navigator.userAgent);!w.isMobile&&n&&de(),De("onReady")}(),w}function T(e,n){for(var t=Array.prototype.slice.call(e).filter((function(e){return e instanceof HTMLElement})),a=[],i=0;i<t.length;i++){var o=t[i];try{if(null!==o.getAttribute("data-fp-omit"))continue;void 0!==o._flatpickr&&(o._flatpickr.destroy(),o._flatpickr=void 0),o._flatpickr=k(o,n||{}),a.push(o._flatpickr)}catch(e){console.error(e)}}return 1===a.length?a[0]:a}"undefined"!=typeof HTMLElement&&"undefined"!=typeof HTMLCollection&&"undefined"!=typeof NodeList&&(HTMLCollection.prototype.flatpickr=NodeList.prototype.flatpickr=function(e){return T(this,e)},HTMLElement.prototype.flatpickr=function(e){return T([this],e)});var I=function(e,n){return"string"==typeof e?T(window.document.querySelectorAll(e),n):e instanceof Node?T([e],n):T(e,n)};return I.defaultConfig={},I.l10ns={en:e({},i),default:e({},i)},I.localize=function(n){I.l10ns.default=e(e({},I.l10ns.default),n)},I.setDefaults=function(n){I.defaultConfig=e(e({},I.defaultConfig),n)},I.parseDate=C({}),I.formatDate=b({}),I.compareDates=M,"undefined"!=typeof jQuery&&void 0!==jQuery.fn&&(jQuery.fn.flatpickr=function(e){return T(this,e)}),Date.prototype.fp_incr=function(e){return new Date(this.getFullYear(),this.getMonth(),this.getDate()+("string"==typeof e?parseInt(e,10):e))},"undefined"!=typeof window&&(window.flatpickr=I),I}));;return module.exports;})();
const thaiDateLocale=(()=>{if(typeof document==='undefined')return {};const module={exports:{}},exports=module.exports;(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined' ? factory(exports) :
  typeof define === 'function' && define.amd ? define(['exports'], factory) :
  (global = typeof globalThis !== 'undefined' ? globalThis : global || self, factory(global.th = {}));
}(this, (function (exports) { 'use strict';

  var fp = typeof window !== "undefined" && window.flatpickr !== undefined
      ? window.flatpickr
      : {
          l10ns: {},
      };
  var Thai = {
      weekdays: {
          shorthand: ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"],
          longhand: [
              "อาทิตย์",
              "จันทร์",
              "อังคาร",
              "พุธ",
              "พฤหัสบดี",
              "ศุกร์",
              "เสาร์",
          ],
      },
      months: {
          shorthand: [
              "ม.ค.",
              "ก.พ.",
              "มี.ค.",
              "เม.ย.",
              "พ.ค.",
              "มิ.ย.",
              "ก.ค.",
              "ส.ค.",
              "ก.ย.",
              "ต.ค.",
              "พ.ย.",
              "ธ.ค.",
          ],
          longhand: [
              "มกราคม",
              "กุมภาพันธ์",
              "มีนาคม",
              "เมษายน",
              "พฤษภาคม",
              "มิถุนายน",
              "กรกฎาคม",
              "สิงหาคม",
              "กันยายน",
              "ตุลาคม",
              "พฤศจิกายน",
              "ธันวาคม",
          ],
      },
      firstDayOfWeek: 1,
      rangeSeparator: " ถึง ",
      scrollTitle: "เลื่อนเพื่อเพิ่มหรือลด",
      toggleTitle: "คลิกเพื่อเปลี่ยน",
      time_24hr: true,
      ordinal: function () {
          return "";
      },
  };
  fp.l10ns.th = Thai;
  var th = fp.l10ns;

  exports.Thai = Thai;
  exports.default = th;

  Object.defineProperty(exports, '__esModule', { value: true });

})));
;return module.exports;})();
async function initializeUI(){
const escapeCsvReview = value => String(value).replace(/[&<>"']/g, ch => ({
 '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
const formatCsvReviewValue = value => value == null || value === '' ? 'ไม่ระบุ' :
 Array.isArray(value) ? value.map(formatCsvReviewValue).join(', ') :
 typeof value === 'object' ? JSON.stringify(value) : String(value);
const formatCell = value => escapeCsvReview(formatCsvReviewValue(value));

function renderCsvReviewPanel({ rows, excludedConflicts = [], omittedColumns = [], blankWidthCount = 0, manual = false, allowConfirm = false, stale = false, showUpdatedPopup = false }) {
 const groups = { new:[], changed:[], unchanged:[], conflict:[] };
 for (const row of rows) {
  if (!Object.hasOwn(groups,row.status)) throw Error('สถานะการตรวจไฟล์ไม่ถูกต้อง');
  groups[row.status].push(row);
 }
 groups.conflict.push(...excludedConflicts);
 const partial=allowConfirm&&excludedConflicts.length>0;
 const heading=manual?'ตรวจค่าที่แก้ในทะเบียน':'ตรวจข้อมูลก่อนนำเข้า CSV';
 const tableName=manual?'เปรียบเทียบค่าที่แก้':'รายการข้อมูลเดิมและข้อมูลจาก CSV';
 const ready = allowConfirm && !stale && !groups.conflict.length && !!(groups.new.length + groups.changed.length);
 const statuses = ['เพิ่มใหม่','เปลี่ยน','เหมือนเดิม (ข้าม)','ขัดกัน'];
 const diffRows = ['new','changed'].flatMap(status => groups[status].flatMap(row =>
  (row.changes?.length ? row.changes : [{label:'ข้อมูลใหม่',before:null,after:row.summary}]).map(change =>
   `<tr><td>${formatCell(row.label)}</td><td>${formatCell(change.label||change.field)}</td><td>${formatCell(change.before)}</td><td>${formatCell(change.after)}</td></tr>`
  )
 )).join('');
 const errors = groups.conflict.map(r => `<li>${formatCell(r.label)}: ${formatCell(r.reason)}</li>`).join('');
 return `<section class="hw-import-card" style="background:var(--bg-surface);color:var(--text-primary)" aria-label="${heading}">
  <h2>${heading}</h2>
  <p role="status">ยังไม่ได้บันทึกข้อมูล • ${Object.values(groups).map((group, i) => `${statuses[i]} ${group.length}`).join(' · ')}</p>
  ${stale ? '<p role="alert">กำลังตรวจข้อมูลล่าสุด ยังไม่ได้บันทึก</p>' : showUpdatedPopup ? (manual?'<p role="alert">ข้อมูลในทะเบียนเปลี่ยนตั้งแต่รอบก่อน ตรวจค่าล่าสุดเทียบกับค่าที่กรอก แล้วกดยืนยันอีกครั้ง</p>':'<p role="alert">ข้อมูลในทะเบียนเปลี่ยนตั้งแต่รอบก่อน ด้านล่างคือค่าล่าสุดเทียบกับ CSV หากต้องการใช้ค่าจาก CSV ให้กดยืนยันและบันทึก</p>') : ''}
  ${omittedColumns.length ? `<div role="note"><strong>คอลัมน์จากไฟล์ที่รอบนี้ไม่บันทึก</strong><p>ปุ่มยืนยันจะบันทึกเฉพาะค่าที่แสดงในตารางเปรียบเทียบด้านล่าง เก็บ CSV ต้นฉบับไว้สำหรับข้อมูลที่ยังไม่ลงทะเบียน</p><ul>${omittedColumns.map(c=>`<li><strong>${formatCell(c.header)}</strong> · แถวข้อมูล ${formatCell(c.rowNumbers.join(', '))} · ${formatCell(c.availability)}</li>`).join('')}</ul></div>` : ''}
  ${blankWidthCount ? `<p role="note">ช่วงผิวทางใหม่ ${formatCell(blankWidthCount)} แถวไม่มีความกว้างในไฟล์ ระบบจะไม่ใส่ค่าแทน</p>` : ''}
  ${errors ? `<details class="pn-csv-conflicts"${partial?'':' open'}><summary>${partial?'แถวที่ข้ามและจะไม่บันทึก':'พบช่วงที่ต้องตรวจ ไม่สามารถยืนยันชุดนี้'} (${groups.conflict.length} แถว)</summary><ul>${errors}</ul></details>` : ''}
  ${diffRows ? `<div class="hw-table-scroll pn-csv-review-scroll" tabindex="0" role="region" aria-label="${tableName}"><table aria-label="${tableName}"><thead><tr><th scope="col">รายการ</th><th scope="col">ช่องข้อมูล</th><th scope="col">ค่าเดิม</th><th scope="col">ค่าใหม่</th></tr></thead><tbody>${diffRows}</tbody></table></div>` : ''}
  ${!ready&&!stale&&!errors ? `<p class="hint" role="status">${groups.new.length+groups.changed.length?'ชุดตรวจนี้ยังยืนยันไม่ได้ กรุณาตรวจข้อมูลใหม่':'ไม่มีรายการใหม่หรือค่าที่เปลี่ยน จึงไม่ต้องบันทึก'}</p>` : ''}
  ${partial?`<label class="pn-csv-partial"><input type="checkbox" data-csv-accept-partial> บันทึกเฉพาะ ${groups.new.length+groups.changed.length} รายการที่ผ่าน ข้าม ${excludedConflicts.length} แถวที่ต้องแก้</label>`:''}
  <div class="dialog-actions pn-csv-confirm-actions"><button type="button" class="btn primary" data-hw-action="confirm-csv-review"${ready?'':' disabled'}>ยืนยันและบันทึก</button></div>
 </section>`;
}

const pendingOpenLedgerReviews=new Map();
async function sha256Hex(text){
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
}
function splitCsvLine(line){
 const out=[];let cur='',q=false;
 for(let i=0;i<line.length;i++){
  const ch=line[i];
  if(q){if(ch==='"'&&line[i+1]==='"'){cur+='"';i++;}else if(ch==='"')q=false;else cur+=ch;}
  else if(ch==='"')q=true;
  else if(ch===','){out.push(cur.trim());cur='';}
  else cur+=ch;
 }
 out.push(cur.trim());return out;
}
function toCamelKey(k){return k.replace(/_([a-z])/g,(_,c)=>c.toUpperCase());}
function readSegVal(seg,k){return seg?(seg[k]??seg[toCamelKey(k)]??null):null;}
async function planPnModernPavementCsv(payload, sec){
 if(!cloudMode||!navigator.onLine||highwayState.isSyntheticFallback||typeof cloud.loadHighwaySegmentsCloud!=='function')
  throw Error('เชื่อมต่อฐานข้อมูลบัญชีผิวทางก่อนนำเข้า CSV รูปแบบใหม่');
 const data=await cloud.loadHighwaySegmentsCloud({kind:'pavement',sectionId:String(sec.id)});
 if(data?.pavement_details_csv_v2!==true||!Array.isArray(data.segments))
  throw Error('ฐานข้อมูลยังไม่รองรับ CSV บัญชีผิวทางรูปแบบใหม่ ยังไม่มีการเขียนข้อมูล');
 const route=(highwayState.registryData?.routes??[]).find(r=>String(r.id)===String(sec.route_id??sec.routeId));
 return planPavementExchangeCsv(payload.csv,sec,route,data.segments,payload.surveyYear);
}
async function pnPublicCsvRequest(action,payload){
 const sections=highwayState.registryData?.sections??[];
 if(action==='review'){
  const dataset=payload?.dataset||(payload?.kind==='row'?'row':'pavement');
  if(payload?.kind==='csv'||(payload?.csv&&!payload?.action)){
   const sec=sections.find(s=>String(s.id)===String(payload.sectionId));
   if(!sec)throw Error('ไม่พบตอนควบคุมที่เลือก');
   if(dataset==='pavement'&&isPavementExchangeCsv(payload.csv)){
    const {rows,reviewRows}=await planPnModernPavementCsv(payload,sec);
    if(!rows.length)return {rows:reviewRows};
    const excludedConflicts=reviewRows.filter(row=>row.status==='conflict');
    const reviewToken='OPEN-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
    pendingOpenLedgerReviews.set(reviewToken,{mode:'csv',kind:'pavement_xml',modernPavement:true,
     fileName:payload.fileName||'import.csv',surveyYear:payload.surveyYear,sectionId:String(sec.id),csvRequest:{...payload},rows,excludedConflicts});
    return {reviewToken,rows:reviewRows.filter(row=>row.status!=='conflict'),excludedConflicts};
   }
   const lines=String(payload.csv||'').replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim());
   if(lines.length<2)throw Error('ไฟล์ CSV ไม่มีแถวข้อมูล');
   const headers=splitCsvLine(lines[0]).map(h=>h.toLowerCase());
   const parsedRows=[],reviewRows=[];
   for(let i=1;i<lines.length;i++){
    const cols=splitCsvLine(lines[i]);
    const rec=Object.fromEntries(headers.map((h,idx)=>[h,cols[idx]??'']));
    const kmStartM=parseKmMetresStrict(rec.km_start_m||rec.km_start||rec['เริ่ม']);
    const kmEndM=parseKmMetresStrict(rec.km_end_m||rec.km_end||rec['สิ้นสุด']);
    const side=String(rec.side||rec.direction||'both').trim()||'both';
    const norm=payload.kind==='row'
     ?{section_id:String(sec.id),side,km_start_m:kmStartM,km_end_m:kmEndM,row_width_left_m:rec.row_width_left_m||null,row_width_right_m:rec.row_width_right_m||null,row_width_m:rec.row_width_m||null,legal_reference:rec.legal_reference||null}
     :{section_id:String(sec.id),survey_year:Number(rec.survey_year||payload.surveyYear||new Date().getFullYear()+543),side,lane:rec.lane||'all',surface_type:rec.surface_type||rec.surface||'AC.',width_m:rec.width_m||null,km_start_m:kmStartM,km_end_m:kmEndM};
    parsedRows.push({row_no:i,raw:rec,normalized:norm,errors:[],warnings:[]});
    reviewRows.push({status:'new',label:'แถว '+i,changes:[{field:'km',label:'ช่วง กม.',before:null,after:(rec.km_start||kmStartM)+' – '+(rec.km_end||kmEndM)}]});
   }
   const reviewToken='OPEN-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
   pendingOpenLedgerReviews.set(reviewToken,{mode:'csv',kind:payload.kind==='row'?'row_csv':'pavement_xml',fileName:payload.fileName||'import.csv',surveyYear:payload.surveyYear,sectionId:String(sec.id),rows:parsedRows});
   return {reviewToken,rows:reviewRows};
  }
  const sec=sections.find(s=>String(s.id)===String(payload?.sectionId));
  if(!sec)throw Error('ไม่พบตอนควบคุมที่เลือก');
  const list=dataset==='row'?(highwayState.rowSegments??[]):(highwayState.pavementSegments??[]);
  const seg=payload?.segmentId?list.find(x=>String(x.id)===String(payload.segmentId)):null;
  const bounds={km_start_m:Number(sec.kmStartM??sec.km_start_m??0),km_end_m:Number(sec.kmEndM??sec.km_end_m??0)};
  if(payload?.action==='form-load'||payload?.action==='load'){
   const fields={};
   for(const [k] of PN_PAVEMENT_FORM_FIELDS)fields[k]=readSegVal(seg,k);
   if(!seg){
    fields.km_start_m=bounds.km_start_m;
    fields.km_end_m=bounds.km_end_m;
    fields.survey_year=new Date().getFullYear()+543;
    fields.province_name=sec.provinceName??sec.province_name??'ปัตตานี';
    fields.amphoe_name=sec.amphoeName??sec.amphoe_name??'';
    fields.tambon_name=sec.tambonName??sec.tambon_name??'';
   }
   fields.lane_details=readSegVal(seg,'lane_details')??[];
   const values=dataset==='row'?{
    km_start_m:{label:'กม. เริ่มต้น (ม.)',value:readSegVal(seg,'km_start_m'),kind:'int'},
    km_end_m:{label:'กม. สิ้นสุด (ม.)',value:readSegVal(seg,'km_end_m'),kind:'int'},
    side:{label:'ฝั่งทาง (both/left/right)',value:readSegVal(seg,'side')||'both',kind:'required'},
    row_width_left_m:{label:'เขตทางซ้าย (ม.)',value:readSegVal(seg,'row_width_left_m'),kind:'num'},
    row_width_right_m:{label:'เขตทางขวา (ม.)',value:readSegVal(seg,'row_width_right_m'),kind:'num'},
    row_width_m:{label:'เขตทางรวม (ม.)',value:readSegVal(seg,'row_width_m'),kind:'num'},
    legal_reference:{label:'เอกสารอ้างอิงกฎหมาย',value:readSegVal(seg,'legal_reference'),kind:'text'}
   }:{
    km_start_m:{label:'กม. เริ่มต้น (ม.)',value:fields.km_start_m,kind:'int'},
    km_end_m:{label:'กม. สิ้นสุด (ม.)',value:fields.km_end_m,kind:'int'},
    survey_year:{label:'ปีสำรวจ',value:fields.survey_year,kind:'int'},
    side:{label:'ฝั่งทาง (both/left/right)',value:readSegVal(seg,'side')||'both',kind:'required'},
    lane:{label:'ช่องจราจร',value:readSegVal(seg,'lane')||'all',kind:'text'},
    surface_type:{label:'ชนิดผิวทาง',value:fields.surface_type,kind:'required'},
    width_m:{label:'ความกว้างผิวทาง (ม.)',value:fields.width_m,kind:'num'},
    note:{label:'หมายเหตุ',value:fields.note,kind:'text'}
   };
   return {manualRecord:{segmentId:String(payload?.segmentId??''),sectionId:String(sec.id),preserveGeometry:Boolean(seg?.geometry||seg?.hasGeometry),expected:seg?String(seg.updatedAt??seg.updated_at??seg.id):'new',bounds,fields,values}};
  }
  if(payload?.action==='form-remove'){
   const reviewToken='OPEN-DEL-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
   pendingOpenLedgerReviews.set(reviewToken,{mode:'remove',dataset,sectionId:String(sec.id),segmentId:String(payload.segmentId)});
   return {reviewToken,rows:[{status:'changed',label:'ลบรายการ',changes:[{field:'is_active',label:'สถานะ',before:'ใช้งาน',after:'นำออกจากบัญชี'}]}]};
  }
  const nextVals=payload?.patch?.values??payload?.patch??{};
  const changes=[];
  for(const [k,v] of Object.entries(nextVals)){
   if(k==='lane_details')continue;
   const prev=readSegVal(seg,k);
   if(String(prev??'')!==String(v??''))changes.push({field:k,label:k,before:prev,after:v});
  }
  if(!changes.length)changes.push({field:'surface_type',label:'ข้อมูลช่วงทาง',before:null,after:nextVals.surface_type||nextVals.side||'บันทึกข้อมูล'});
  const reviewToken='OPEN-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  pendingOpenLedgerReviews.set(reviewToken,{mode:'manual',dataset,sectionId:String(sec.id),segmentId:String(payload?.segmentId??''),values:nextVals,seg});
  return {reviewToken,rows:[{status:seg?'changed':'new',label:seg?'แก้ไขช่วงทาง':'เพิ่มช่วงทางใหม่',changes}]};
 }
 if(action==='confirm'){
  const entry=pendingOpenLedgerReviews.get(payload?.reviewToken);
  if(!entry)throw Error('ไม่พบรายการตรวจข้อมูล กรุณากดตรวจข้อมูลใหม่อีกครั้ง');
  pendingOpenLedgerReviews.delete(payload.reviewToken);
  if(entry.modernPavement){
   const sec=sections.find(s=>String(s.id)===entry.sectionId);
   if(!sec)throw Error('ไม่พบตอนควบคุมที่เลือก');
   const latest=await planPnModernPavementCsv(entry.csvRequest,sec);
   if(JSON.stringify(latest.reviewRows.filter(row=>row.status==='conflict'))!==JSON.stringify(entry.excludedConflicts)||JSON.stringify(latest.rows)!==JSON.stringify(entry.rows))
    throw Error('ข้อมูลเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจใหม่ก่อนบันทึก');
   if(typeof cloud.stageHighwayImportCloud!=='function'||typeof cloud.commitHighwayImportCloud!=='function')
    throw Error('ไม่พบระบบบันทึกชุดนำเข้า');
  }
  if(entry.mode==='remove'){
   if(cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.toggleHighwayActiveCloud==='function'){
    await cloud.toggleHighwayActiveCloud(entry.dataset==='row'?'row':'pavement',entry.segmentId,false);
   }
   if(entry.dataset==='row')highwayState.rowSegments=(highwayState.rowSegments??[]).filter(x=>String(x.id)!==entry.segmentId);
   else highwayState.pavementSegments=(highwayState.pavementSegments??[]).filter(x=>String(x.id)!==entry.segmentId);
   render();
   return {status:'saved',committed:1};
  }
  const pick=(k,fallback=null)=>Object.hasOwn(entry.values??{},k)?entry.values[k]:(readSegVal(entry.seg,k)??fallback);
  const manualNorm=entry.dataset==='row'?{
   ...(entry.segmentId?{id:entry.segmentId}:{}),
   section_id:entry.sectionId,
   side:pick('side','both')||'both',
   km_start_m:Number(pick('km_start_m')),
   km_end_m:Number(pick('km_end_m')),
   row_width_left_m:pick('row_width_left_m'),
   row_width_right_m:pick('row_width_right_m'),
   row_width_m:pick('row_width_m'),
   legal_reference:pick('legal_reference')
  }:{
   ...(entry.segmentId?{id:entry.segmentId}:{}),
   section_id:entry.sectionId,
   survey_year:Number(pick('survey_year',new Date().getFullYear()+543)),
   side:pick('side','both')||'both',
   lane:pick('lane','all')||'all',
   surface_type:pick('surface_type','AC.')||'AC.',
   width_m:pick('width_m'),
   km_start_m:Number(pick('km_start_m')),
   km_end_m:Number(pick('km_end_m')),
   lanes_left:pick('lanes_left'),
   lanes_right:pick('lanes_right'),
   lane_details:pick('lane_details',[]),
   median_type:pick('median_type'),
   median_width_m:pick('median_width_m'),
   eq:pick('eq'),
   mission:pick('mission'),
   road_type:pick('road_type'),
   road_form:pick('road_form'),
   province_name:pick('province_name'),
   amphoe_name:pick('amphoe_name'),
   tambon_name:pick('tambon_name'),
   note:pick('note')
  };
  const rows=entry.mode==='csv'?entry.rows:[{row_no:1,raw:entry.values,normalized:manualNorm,errors:[],warnings:[]}];
  const kind=entry.mode==='csv'?entry.kind:(entry.dataset==='row'?'row_csv':'pavement_xml');
  if(cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback){
   if(entry.mode==='manual'&&entry.dataset==='row'&&typeof cloud.upsertHighwayRowCloud==='function'){
    await cloud.upsertHighwayRowCloud(manualNorm);
   }else if(entry.mode==='manual'&&entry.dataset!=='row'&&typeof cloud.upsertHighwayPavementCloud==='function'){
    await cloud.upsertHighwayPavementCloud(manualNorm);
   }else if(typeof cloud.stageHighwayImportCloud==='function'){
    const fileName=entry.fileName||('open-'+kind+'-'+Date.now()+'.json');
    const fileSha256=await sha256Hex(JSON.stringify({kind,fileName,rows,ts:Date.now()}));
    const staged=await cloud.stageHighwayImportCloud({kind,file_name:fileName,file_sha256:fileSha256,survey_year:entry.surveyYear||null,rows});
    const batchId=staged?.batch?.id||staged?.batch_id||staged?.id;
    if(!batchId)throw Error('ไม่สามารถสร้างชุดนำเข้าข้อมูลได้');
    const committed=await cloud.commitHighwayImportCloud(batchId);
    if(entry.mode==='csv'){
     const count=Number(committed?.committed),skipped=Number(committed?.skipped);
     if(!Number.isInteger(count)||count<0||!Number.isInteger(skipped)||skipped<0)
      throw Error('ตรวจสอบจำนวนรายการที่บันทึกไม่ได้ กรุณาโหลดทะเบียนใหม่ก่อนดำเนินการอีกครั้ง');
     if(count===0){
      const batch=typeof cloud.loadHighwayImportBatchCloud==='function'?await cloud.loadHighwayImportBatchCloud(batchId):null;
      const reason=batch?.rows?.find(r=>Array.isArray(r.errors)&&r.errors.length)?.errors?.[0];
      throw Error(reason||'ไม่มีรายการจาก CSV ที่บันทึกสำเร็จ กรุณาตรวจข้อมูลล่าสุด');
     }
     return {status:'saved',committed:count,skipped:skipped+(entry.excludedConflicts?.length||0)};
    }
    if(committed&&Number(committed.committed||0)===0&&Number(committed.skipped||0)>0){
     const detail=typeof cloud.loadHighwayImportBatchCloud==='function'?await cloud.loadHighwayImportBatchCloud(batchId):null;
     const firstErr=detail?.rows?.find(r=>Array.isArray(r.errors)&&r.errors.length)?.errors?.[0];
     throw Error(firstErr||'ไม่สามารถบันทึกข้อมูลลงฐานข้อมูลได้ (พบข้อมูลซ้ำซ้อนหรือไม่ถูกต้อง)');
    }
   }
  }else{
   if(entry.mode==='csv')throw Error('ยังไม่เชื่อมต่อฐานข้อมูล จึงยังไม่ได้บันทึกข้อมูลนำเข้า');
   const list=entry.dataset==='row'?(highwayState.rowSegments??=[]):(highwayState.pavementSegments??=[]);
   for(const r of rows){
    const n=r.normalized;
    if(entry.seg)Object.assign(entry.seg,n,{kmStartM:n.km_start_m,kmEndM:n.km_end_m,surveyYear:n.survey_year,surfaceType:n.surface_type,widthM:n.width_m});
    else list.unshift({id:'LOCAL-SEG-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),...n,kmStartM:n.km_start_m,kmEndM:n.km_end_m,surveyYear:n.survey_year,surfaceType:n.surface_type,widthM:n.width_m,isActive:true});
   }
  }
  if(entry.mode==='csv')throw Error('ไม่พบระบบบันทึกชุดนำเข้า');
  return {status:'saved',committed:rows.length};
 }
 throw Error('ไม่รองรับคำสั่ง '+action);
}
const renderLedgerEditRemove=()=>`<button type="button" class="btn danger" data-ledger-edit-remove disabled>${miniIcon("delete")}ลบ</button>`;
async function removeLedgerFromEdit(opener,scope,record){
 const dialog=opener.closest('dialog'),pavement=scope.dataset==='pavement',noun=pavement?'บัญชีผิวทาง':'บัญชีเขตทาง';
 if(!record?.expected||!scope.sectionId||!scope.segmentId||!dialog?.open)return;
 const isOpen=()=>dialog.open&&opener.isConnected;
 const session=makeLedgerSaveSession(pnPublicCsvRequest);
 try{
  const result=await session.preview({...scope,action:'form-remove',patch:{expected:record.expected}});
  if(!isOpen())return;
  if(!result?.canConfirm)throw Error('ไม่สามารถลบได้ กรุณาเปิดรายการล่าสุดแล้วลองใหม่');
  const start=record.fields?.km_start_m??record.values?.km_start_m?.value,end=record.fields?.km_end_m??record.values?.km_end_m?.value;
  const label=start!=null&&end!=null?'ช่วง กม. '+formatKmPlusFromMetres(start)+' – '+formatKmPlusFromMetres(end):'ช่วงทางที่เปิดแก้ไข';
  const confirmed=await askActionConfirmation(dialog,{kind:'ledger-delete',title:'ยืนยันลบออกจาก'+noun,message:'<p>'+esc(label)+' จะไม่แสดงใน'+noun+'หรือแผนที่ แต่ยังเก็บข้อมูลและประวัติไว้</p>',confirmText:'ยืนยันลบ',danger:true,opener});
  if(!confirmed||!isOpen())return;
  const saved=await session.confirm(result.id);
  if(saved?.status!=='saved')throw Error('ข้อมูลเปลี่ยนระหว่างตรวจ กรุณาเปิดรายการล่าสุดแล้วลองใหม่');
  if(isOpen())dialog.close();
  toast('นำช่วงออกจาก'+noun+'แล้ว');
  await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
 }finally{session.clear();}
}
function pnPavementDialogs(){
 return createPnPavementDialogs({getView:()=>view,getHighwayState:()=>highwayState,loadHighwayRegistry,modal,esc,$,toast,
  pnPublicCsvRequest,makeLedgerSaveSession,renderCsvReviewPanel,withButtonLock,renderLedgerEditRemove,removeLedgerFromEdit});
}
function openPnRowArchiveDialog(row){
 if(highwayState.isSyntheticFallback||row?.isReadOnlySample||!row?.id||!row?.sectionId)return;
 const scope={kind:'manual',dataset:'row',sectionId:String(row.sectionId),segmentId:String(row.id)};
 const title=[row.routeCode&&`ทล. ${row.routeCode}`,row.sectionCode&&`ตอน ${row.sectionCode}`,`กม. ${row.kmStartLabel}–${row.kmEndLabel}`].filter(Boolean).join(' · ');
 modal('ลบรายการเขตทาง',`<section id="pn-row-archive">
  <p><strong>${esc(title)}</strong></p><p>ช่วงนี้จะถูกนำออกจากตารางและแผนที่ แต่ยังเก็บข้อมูลกับประวัติไว้</p>
  <p role="alert" data-row-archive-error></p><div data-row-archive-panel></div>
  <div class="dialog-actions record-actions"><button type="button" class="btn" data-row-archive-cancel>ยกเลิก</button></div>
 </section>`);
 const host=$('#pn-row-archive');if(!host)return;
 const panel=host.querySelector('[data-row-archive-panel]'),error=host.querySelector('[data-row-archive-error]'),dialog=host.closest('dialog');
 const session=makeLedgerSaveSession(pnPublicCsvRequest);
 host.querySelector('[data-row-archive-cancel]').onclick=()=>{session.clear();dialog.close();};
 void (async()=>{
  try{
   const source=await pnPublicCsvRequest('review',{...scope,action:'form-load'});
   if(!host.isConnected||!dialog.open)return;
   const current=source.manualRecord;
   if(!current?.expected||current.segmentId!==scope.segmentId||current.sectionId!==scope.sectionId)
    throw Error(source.rows?.[0]?.reason||'ไม่พบช่วงเขตทางที่เลือก');
   const state=await session.preview({...scope,action:'form-remove',patch:{expected:current.expected}});
   if(!host.isConnected||!dialog.open||!state)return;
   panel.innerHTML=renderCsvReviewPanel({rows:state.review.rows,manual:true,allowConfirm:state.canConfirm});
   const confirm=panel.querySelector('[data-hw-action="confirm-csv-review"]');
   if(confirm){confirm.textContent='ยืนยันลบออกจากบัญชี';confirm.classList.add('danger');
    confirm.onclick=()=>withButtonLock(confirm,async()=>{
     const outcome=await session.confirm(state.id);
     if(outcome?.status!=='saved'){panel.replaceChildren();throw Error('ข้อมูลเปลี่ยนหลังตรวจ กรุณาเปิดช่วงล่าสุดแล้วตรวจใหม่');}
     dialog.close();toast('นำช่วงออกจากบัญชีเขตทางแล้ว ประวัติยังอยู่');
     await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
    },e=>{if(host.isConnected&&dialog.open)error.textContent=e.message;});
   }
  }catch(err){if(host.isConnected&&dialog.open)error.textContent=err.message;}
 })();
}
// Open-access manual entry on /highways.
async function openPnPublicManualDialog(selectedSegment=null, selectedDataset=null){
  const state=highwayState;
 if(state.loading)await loadHighwayRegistry({silent:true});
 if(view!=='highways')return;
 if(state.isSyntheticFallback){toast('ยังไม่สามารถโหลดช่วงทางจากทะเบียนจริงได้',true);return;}
 const sections=(state.registryData?.sections??[]).filter(s=>s.is_active!==false&&s.isActive!==false);
 const routes=state.registryData?.routes??[];
 const activeTab=selectedDataset??(state.tab==='row'?'row':'pavement');
 const startSection=String(selectedSegment?.sectionId ?? (activeTab==='row'?state.rowFilters:state.pavementFilters)?.sectionId ?? '');
 const rowEdit=activeTab==='row'&&Boolean(selectedSegment?.id)&&sections.some(s=>String(s.id)===startSection);
 const sectionChoices=sections.map(s=>{
  const r=routes.find(x=>String(x.id)===String(s.routeId??s.route_id));
  return '<option value="'+esc(s.id)+'">'+esc(formatControlSectionOption(s,r?.routeCode??r?.route_code))+'</option>';
 }).join('');
 modal(rowEdit?'แก้ไขบัญชีเขตทาง':'กรอกข้อมูลช่วงทาง',`<form id="pn-manual-form">
 <fieldset class="pn-manual-card"><legend>${rowEdit?'ตอนควบคุมและช่วง กม.':'เลือกช่วงทาง'}</legend><div class="${rowEdit?'pn-manual-single':'form-grid'}">
  <label class="field" ${rowEdit?'hidden':''}>ชุดข้อมูล<select name="dataset"><option value="pavement">บัญชีผิวทาง</option><option value="row">บัญชีเขตทาง</option></select></label>
  <label class="field">ตอนควบคุม<select name="sectionId" ${rowEdit?'disabled':''}><option value="">เลือกตอนควบคุม</option>${sectionChoices}</select></label>
  <label class="field" ${rowEdit?'hidden':''}>ช่วงทาง<select name="segmentId"><option value="">เลือกช่วงทาง</option></select></label>
 </div>${rowEdit?'<div class="form-grid pn-manual-stations" data-manual-stations></div>':''}</fieldset>
 <p class="hint">เว้นช่องว่างเพื่อคงค่าเดิม ตรวจค่าก่อนยืนยันบันทึก</p>
 <p role="status" data-manual-status></p>
 <p role="alert" data-manual-error></p>
 <div class="pn-manual-groups" data-manual-fields></div>
 <div data-manual-review></div>
 <div class="actions ledger-edit-actions">${rowEdit?renderLedgerEditRemove():''}<button type="button" class="btn" data-close>ปิด</button><button type="button" class="btn primary" data-manual-prepare disabled>${rowEdit?'บันทึก':'ตรวจค่าที่แก้'}</button></div>
 </form>`);
 const form=$('#pn-manual-form');if(!form)return;
 form.querySelector('[data-close]').onclick=()=>{if(form.getAttribute('aria-busy')!=='true')form.closest('dialog')?.close();};
 const els=form.elements,status=form.querySelector('[data-manual-status]'),error=form.querySelector('[data-manual-error]');
 const fields=form.querySelector('[data-manual-fields]'),stations=form.querySelector('[data-manual-stations]'),panel=form.querySelector('[data-manual-review]'),prepare=form.querySelector('[data-manual-prepare]');
 const remove=form.querySelector('[data-ledger-edit-remove]');
 const session=makeLedgerSaveSession(pnPublicCsvRequest);
 let seq=0,loaded=null,busy=false;
 if(remove)remove.onclick=()=>withButtonLock(remove,async()=>{if(busy||!loaded)return;setBusy(true);try{await removeLedgerFromEdit(remove,ownScope(),loaded);}finally{if(form.isConnected){setBusy(false);remove.focus({preventScroll:true});}}},e=>{error.textContent=e.message;});
 const ownScope=()=>({kind:'manual',dataset:els.dataset.value,sectionId:els.sectionId.value,segmentId:els.segmentId.value});
 const noValue=v=>v==null?'':String(v);
 function resetReview(){session.clear();panel.replaceChildren();error.textContent='';}
 function syncSegment(){
  const {dataset,sectionId}=ownScope(),list=dataset==='row'?state.rowSegments:state.pavementSegments;
  const matches=(list??[]).filter(x=>String(x.sectionId??x.section_id)===sectionId&&x.is_active!==false&&x.isActive!==false);
  const km=x=>Number.isSafeInteger(Number(x))?Math.floor(Number(x)/1000)+'+'+String(Number(x)%1000).padStart(3,'0'):'–';
  els.segmentId.innerHTML='<option value="">เลือกช่วงทาง</option>'+matches.map(x=>'<option value="'+esc(x.id)+'">'+
   esc(km(x.kmStartM??x.km_start_m)+' – '+km(x.kmEndM??x.km_end_m)+' · '+({left:'ซ้าย',right:'ขวา',both:'ทั้งสองฝั่ง'}[x.side]??'')+
   (dataset==='pavement'?' · '+noValue(x.surveyYear??x.survey_year):''))+'</option>').join('');
  els.segmentId.disabled=!sectionId||!matches.length;
  return matches.length;
 }
 const stationField=key=>key==='km_start_m'||key==='km_end_m';
 const stationMetres=value=>parseKmMetresStrict(typeof value==='string'&&/^\d+$/.test(value)?Number(value):value);
 function renderFields(record){
  const data=record.values;
  const field=key=>{
   const row=data[key];
   const label=stationField(key)?row.label.replace(/\s*\(ม\.\)$/,''):key==='side'?'ฝั่งทาง':row.label;
   const attr=' data-manual-field="'+esc(key)+'"'+(key==='row_width_m'?' readonly aria-describedby="pn-row-width-note"':'');
   const value=stationField(key)&&row.value!=null?formatKmPlusFromMetres(row.value):noValue(row.value);
   const control=key==='side'
    ? '<select'+attr+'><option value="">ไม่เปลี่ยนฝั่งทาง</option>'+Object.entries({both:'ทั้งสองฝั่ง',left:'ซ้ายทาง',right:'ขวาทาง'}).map(([v,title])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+title+'</option>').join('')+'</select>'
    : '<input'+attr+' value="'+esc(value)+'" '+(stationField(key)?'placeholder="เช่น 69+759"':['num','int','positive'].includes(row.kind)?'inputmode="decimal"':'')+'>';
   return '<label class="field">'+esc(label)+control+'</label>';
  };
  const used=new Set();
  const group=(legend,keys,columns='')=>{
   const present=keys.filter(key=>Object.hasOwn(data,key));
   present.forEach(key=>used.add(key));
   return present.length?'<fieldset class="pn-manual-card"><legend>'+esc(legend)+'</legend><div class="form-grid '+columns+'">'+present.map(field).join('')+'</div></fieldset>':'';
  };
  if(stations){
   const keys=['km_start_m','km_end_m'].filter(key=>Object.hasOwn(data,key));
   stations.innerHTML=keys.map(field).join('');
   keys.forEach(key=>used.add(key));
   used.add('side');
   used.add('legal_reference');
  }
  fields.innerHTML=(stations?'':group('ช่วง กม. และฝั่งทาง',['km_start_m','km_end_m','side']))
   +group('ความกว้างเขตทาง',['row_width_left_m','row_width_right_m','row_width_m'],'pn-manual-widths') + (data.row_width_m?'<p id="pn-row-width-note" class="hint">เขตทางรวมคำนวณจากซ้ายและขวาเมื่อมีค่าครบ</p>':'')
   +(stations?'':group('เอกสารอ้างอิง',['legal_reference']))
   +group('รายละเอียดเพิ่มเติม',Object.keys(data).filter(key=>!used.has(key)));
 }
 const rowWidths=()=>{
  const total=form.querySelector('[data-manual-field=row_width_m]');
  if(!loaded||!total)return null;
  const keys=['row_width_left_m','row_width_right_m'];
  const before=keys.map(key=>noValue(loaded.values[key]?.value));
  const entered=keys.map(key=>form.querySelector('[data-manual-field='+key+']')?.value.trim()||'');
  const number=value=>/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)&&Number.isFinite(Number(value))?Number(value):null;
  const widths=entered.map((value,i)=>number(value||before[i]));
  const changed=entered.some((value,i)=>value!==''&&number(value)!==number(before[i]));
  const combined=widths.every(value=>value!==null)?widths[0]+widths[1]:NaN;
  const sum=Number.isFinite(combined)?String(Number(combined.toFixed(8))):'';
  const stored=noValue(loaded.values.row_width_m.value);
  total.value=changed&&sum?sum:stored||sum;
  return changed&&sum&&number(stored)!==number(sum)?sum:null;
 };
 async function load(display=''){
  const id=++seq,scope=ownScope();
  loaded=null;resetReview();fields.replaceChildren();stations?.replaceChildren();prepare.disabled=true;if(remove)remove.disabled=true;
  status.textContent=scope.segmentId?'กำลังโหลดค่าจากทะเบียน…':'เลือกช่วงทางที่ต้องการกรอก';
  if(!scope.segmentId)return;
  try{
   const response=await pnPublicCsvRequest('review',{...scope,action:'load'});
   if(id!==seq||!form.isConnected)return;
   const record=response.manualRecord;
   if(!record||record.segmentId!==scope.segmentId||!record.values)throw Error(response.rows?.[0]?.reason||'ไม่พบช่วงทางที่เลือก');
   loaded=record;renderFields(record);rowWidths();prepare.disabled=false;if(remove)remove.disabled=!record.expected;
   status.textContent=display?display+' · เปิดจากทะเบียนอีกครั้งแล้ว':'แสดงค่าที่บันทึกอยู่ในทะเบียน';
  }catch(e){
   if(id===seq&&form.isConnected){status.textContent=display||'';error.textContent=e.message;}
  }
 }
 function setBusy(value){
  busy=value;els.dataset.disabled=value||rowEdit;els.sectionId.disabled=value||rowEdit;
  if(value)els.segmentId.disabled=true;
  else els.segmentId.disabled=rowEdit||!els.sectionId.value||els.segmentId.options.length<2;
  form.querySelectorAll('[data-manual-field]').forEach(el=>{el.disabled=value;});
  if(remove)remove.disabled=value||!loaded?.expected;
 }
 function show(state){
  if(!state||!form.isConnected)return;
  const displayStation=value=>{
   const metres=stationMetres(value);
   return metres===null?value:formatKmPlusFromMetres(metres);
  };
  const rows=state.review.rows.map(row=>({...row,changes:(row.changes||[]).map(change=>stationField(change.field)
   ? {...change,label:change.field==='km_start_m'?'กม. เริ่มต้น':'กม. สิ้นสุด',before:displayStation(change.before),after:displayStation(change.after)} : change)}));
  panel.innerHTML=renderCsvReviewPanel({rows,manual:true,allowConfirm:state.canConfirm,showUpdatedPopup:state.showUpdatedPopup});
  panel.querySelector('[data-hw-action="confirm-csv-review"]')?.addEventListener('click',e=>withButtonLock(e.currentTarget,async()=>{
   setBusy(true);
   try{
    const reply=await session.confirm(state.id);
    if(!reply||!form.isConnected)return;
    if(reply.status==='needs_confirmation'){show(reply);return;}
    if(reply.status!=='saved')throw Error('ยังไม่ได้บันทึก กรุณาตรวจค่าล่าสุดก่อนยืนยัน');
    await load('บันทึกข้อมูลช่วงทางแล้ว');
    // Refresh the underlying canonical list, never inject supplement into public reads.
    await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
   }finally{if(form.isConnected)setBusy(false);}
  },e=>{error.textContent=e.message;}));
 }
 prepare.onclick=()=>withButtonLock(prepare,async()=>{
  if(!loaded||busy)return;
  resetReview();
  const patch={};
  for(const input of form.querySelectorAll('[data-manual-field]')){
   const key=input.dataset.manualField,previous=loaded.values[key]?.value;
   const value=input.value.trim();
   if(key==='row_width_m'||!value)continue;
   if(stationField(key)){
    const metres=stationMetres(value);
    if(metres===null)throw Error('กรุณากรอก กม. เป็นรูปแบบ 69+759 หรือจำนวนเมตร');
    if(metres!==stationMetres(previous))patch[key]=String(metres);
   }else if(value!==noValue(previous))patch[key]=value;
  }
  const total=rowWidths();
  if(total!==null)patch.row_width_m=total;
  if(!Object.keys(patch).length){status.textContent='ยังไม่มีค่าที่เปลี่ยน';return;}
  setBusy(true);
  try{show(await session.preview({...ownScope(),action:'review',patch}));}
  finally{if(form.isConnected)setBusy(false);}
 },e=>{error.textContent=e.message;});
 form.addEventListener('submit',e=>e.preventDefault());
 els.dataset.onchange=els.sectionId.onchange=()=>{syncSegment();void load();};
 els.segmentId.onchange=()=>void load();
 form.addEventListener('input',e=>{if(!busy&&e.target.matches('[data-manual-field]')){rowWidths();resetReview();}});

 els.dataset.value=activeTab;
 if(Array.from(els.sectionId.options).some(x=>x.value===startSection))els.sectionId.value=startSection;
 syncSegment();
 if(selectedSegment && Array.from(els.segmentId.options).some(x=>x.value===selectedSegment.id)){
  els.segmentId.value=selectedSegment.id;
  void load();
 }

}


function drawRowGeometryComparison(oldGeometry,newGeometry){
 const parts=geom=>geom?.type==='LineString'?[geom.coordinates]:geom?.type==='MultiLineString'?geom.coordinates:[];
 const before=parts(oldGeometry),after=parts(newGeometry),points=[...before,...after].flat();
 if(!points.length)return '<p class="sub">ไม่มีแนวเส้นให้เปรียบเทียบ</p>';
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const left=xs.reduce((a,b)=>Math.min(a,b),Infinity),right=xs.reduce((a,b)=>Math.max(a,b),-Infinity);
 const bottom=ys.reduce((a,b)=>Math.min(a,b),Infinity),top=ys.reduce((a,b)=>Math.max(a,b),-Infinity);
 const factor=Math.min(300/Math.max(right-left,1e-9),76/Math.max(top-bottom,1e-9));
 const x0=160-(right-left)*factor/2,y0=50-(top-bottom)*factor/2;
 const draw=(lines,kind)=>lines.map(coords=>'<polyline data-line="'+kind+'" points="'+coords.map(([x,y])=>[(x0+(x-left)*factor).toFixed(2),(y0+(top-y)*factor).toFixed(2)].join(',')).join(' ')+'"/>').join('');
 return '<figure class="pn-row-geometry-figure"><svg viewBox="0 0 320 100" role="img" aria-label="เปรียบเทียบแนวเส้นเดิมและใหม่">'+draw(before,'old')+draw(after,'new')+'</svg><figcaption>เส้นประ: แนวเดิม · เส้นทึบ: แนวใหม่</figcaption></figure>';
}
function renderRowGeometryPreview(items){
 const labels={'insert':'เพิ่มช่วง','replace':'แทนแนวเส้น','update-fields':'เปลี่ยนเฉพาะค่าที่ระบุ','unchanged':'คงเดิม','conflict':'ต้องตรวจเพิ่มเติม'};
 const reasons={
  'wrong-import-scope':'สายทางหรือตอนควบคุมไม่ตรงกับที่เลือก','invalid-segment-range':'ช่วง กม. ไม่ถูกต้องหรืออยู่นอกตอนควบคุม',
  'invalid-previous-range':'ต้องระบุ กม. ต้นและปลายเดิมให้ครบ','previous-side-mismatch':'ไม่สามารถย้ายข้อมูลข้ามฝั่งทางผ่านการจับคู่ช่วงเดิม','ambiguous-existing-match':'พบข้อมูลเดิมมากกว่าหนึ่งรายการ',
  'overlapping-csv-rows':'ช่วงในไฟล์ซ้ำหรือทับกัน','duplicate-previous-match':'หลายแถวอ้างถึงข้อมูลเดิมเดียวกัน',
  'missing-explicit-match':'ไม่พบช่วงเดิมที่ระบุ','overlapping-existing-range':'ทับช่วงเดิมที่ไม่ได้จับคู่',
  'invalid-supplied-geometry':'แนวเส้น GeoJSON ในไฟล์ไม่ถูกต้อง','invalid-existing-geometry':'แนวเส้นเดิมต้องตรวจเพิ่มเติม',
  'verified-reference-required':'ต้องมีแนวเส้นจากไฟล์หรือแนวอ้างอิงที่ยืนยันแล้ว','station-calibration-required':'ยังไม่มีพิกัดหลัก กม. ยืนยันทั้งสองจุด',
  'missing-existing-revision':'ข้อมูลเดิมไม่มีรุ่นสำหรับตรวจการแก้ไข','row-column-count-mismatch':'จำนวนคอลัมน์ไม่ตรงกับหัวไฟล์',
  'invalid-row-width':'ความกว้างเขตทางไม่ถูกต้อง','row-total-width-mismatch':'ความกว้างรวมไม่ตรงกับค่าซ้ายและขวา','row-field-too-long':'ข้อความยาวเกินกำหนด'
 };
 const fieldName={widthLeftM:'กว้างซ้าย (ม.)',widthRightM:'กว้างขวา (ม.)',legalReference:'เอกสารอ้างอิง'};
 const counts=Object.entries(labels).map(([key,label])=>label+' '+items.filter(x=>x.status===key).length).join(' · ');
 const fmt=x=>esc(x??'ไม่ระบุ');
 return '<section data-row-geometry-preview aria-label="ผลตรวจช่วงและแนวเส้น"><p role="status">ยังไม่ได้บันทึกข้อมูล · '+counts+'</p>'
  +items.slice(0,50).map(r=>'<details><summary>แถว '+r.rowNumber+' · '+labels[r.status]+'</summary>'
    +(r.reason?'<p>'+esc(reasons[r.reason]||'โปรดตรวจสอบข้อมูลแถวนี้')+'</p>':'')
    +(r.status==='insert'||r.status==='replace'?drawRowGeometryComparison(r.oldGeometry,r.newGeometry):'')
    +((r.changes||[]).length?'<ul>'+r.changes.map(c=>'<li>'+esc(fieldName[c.field]||c.field)+': '+fmt(c.before)+' → '+fmt(c.after)+'</li>').join('')+'</ul>':'')
    +'</details>').join('')
  +(items.length>50?'<p>แสดง 50 แถวแรกจาก '+items.length+' แถว กรุณาแยกไฟล์เพื่อตรวจทุกแถว</p>':'')
  +'</section>';
}

function openPnPublicCsvDialog({rowEntry=false,rowGeometryPreview=false,sectionId:initialSectionId=''}={}){
 if((rowEntry&&highwayState.isSyntheticFallback))return;
 const activeKind=rowEntry||rowGeometryPreview?'row':highwayState.tab==='pavement'?'pavement':highwayState.tab==='row'?'row':'';
 const sections=(highwayState.registryData?.sections??[]).filter(s=>s.is_active!==false&&s.isActive!==false);
 const routes=(highwayState.registryData?.routes??[]).filter(r=>r.is_active!==false&&r.isActive!==false&&sections.some(s=>String(s.routeId??s.route_id)===String(r.id)));
 const options=routes.map(r=>`<option value="${esc(r.id)}">ทล.${esc(r.routeCode??r.route_code)} · ${esc(r.officialName??r.official_name??'')}</option>`).join('');
 const preselected=sections.find(s=>String(s.id)===String(initialSectionId||((activeKind==='pavement'?highwayState.pavementFilters:activeKind==='row'?highwayState.rowFilters:null)?.sectionId??'')));
 modal(rowGeometryPreview?'ตรวจช่วงและแนวเส้นบัญชีเขตทาง':rowEntry?'เพิ่มรายการเขตทาง':activeKind==='pavement'?'นำเข้าบัญชีผิวทาง':'นำเข้า CSV ผิวทางและเขตทาง',`<form id="pn-csv-form">
  <div class="form-grid">
   <label class="field">ชุดข้อมูล<select name="kind" ${activeKind?'disabled':''}><option value="pavement">บัญชีผิวทาง</option><option value="row" ${activeKind==='row'?'selected':''}>บัญชีเขตทาง</option></select></label>
   <label class="field">ทางหลวง<select name="routeId"><option value="">เลือกหมายเลขทางหลวง</option>${options}</select></label>
   <label class="field" data-csv-section>ตอนควบคุม<select name="sectionId" disabled><option value="">เลือกทางหลวงก่อน</option></select></label>
   ${rowEntry?`<label class="field">กม. เริ่มต้น<input name="kmStart" placeholder="70+000" required></label>
   <label class="field">กม. สิ้นสุด<input name="kmEnd" placeholder="70+100" required></label>
   <label class="field">ฝั่งทาง<select name="side"><option value="both">ทั้งสองฝั่ง</option><option value="left">ซ้าย</option><option value="right">ขวา</option></select></label>
   <label class="field">เขตทางซ้าย (ม.)<input name="leftWidth" type="number" min="0" step="any"></label>
   <label class="field">เขตทางขวา (ม.)<input name="rightWidth" type="number" min="0" step="any"></label>
   <label class="field">เอกสารอ้างอิงกฎหมาย<input name="legalReference"></label>`:'<label class="field">ไฟล์ CSV<input name="file" type="file" accept=".csv,text/csv" required></label>'}
  </div>
  ${rowGeometryPreview?'<p class="sub">ตรวจเทียบเท่านั้น ยังไม่มีการบันทึกหรือแทนแนวเส้นจริง</p>':''}
  <p role="status" data-csv-target></p>
  <p role="alert" data-csv-message></p>
  <div data-csv-review></div>
  <div class="dialog-actions pn-csv-form-actions"><button type="button" class="btn" data-close>ปิด</button><button type="button" class="btn primary" data-csv-prepare>${rowEntry?'ตรวจรายการก่อนบันทึก':'ตรวจข้อมูลก่อนนำเข้า'}</button></div>
 </form>`);
 const form=$('#pn-csv-form');if(!form)return;
 const note=form.querySelector('[data-csv-message]'),panel=form.querySelector('[data-csv-review]'),prepare=form.querySelector('[data-csv-prepare]');

 const session=makeLedgerSaveSession(pnPublicCsvRequest);
 let geometryPreviewEpoch=0;
 const clear=()=>{geometryPreviewEpoch++;session.clear();panel.replaceChildren();note.textContent='';};
 const describeScope=()=>{
  const selected=sections.find(s=>String(s.id)===form.elements.sectionId.value);
  const route=routes.find(r=>String(r.id)===form.elements.routeId.value);
  if(!selected||!route||String(selected.routeId??selected.route_id)!==String(route.id))return '';
  return `ปลายทาง: ทล.${route.routeCode??route.route_code} ตอน ${selected.sectionCode??selected.section_code} · ${selected.sectionName??selected.section_name??''} (${selected.kmStartLabel??formatKmPlusFromMetres(selected.kmStartM??selected.km_start_m)}–${selected.kmEndLabel??formatKmPlusFromMetres(selected.kmEndM??selected.km_end_m)})`;
 };
 const filterSections=()=>{
  const next=sections.filter(s=>String(s.routeId??s.route_id)===form.elements.routeId.value);
  const control=form.elements.sectionId;
  control.replaceChildren(new Option(next.length?'เลือกตอนควบคุม':'เลือกทางหลวงก่อน',''));
  for(const s of next){
   const route=routes.find(r=>String(r.id)===form.elements.routeId.value);
   control.add(new Option(formatControlSectionOption(s,route?.routeCode??route?.route_code),String(s.id)));
  }
  control.disabled=!next.length;
 };
 const toggle=()=>{
  const scope=describeScope();
  form.querySelector('[data-csv-target]').textContent=scope;
  prepare.disabled=!scope||(rowEntry?(!form.elements.kmStart.value.trim()||!form.elements.kmEnd.value.trim()):!form.elements.file.files?.length);
 };
 form.addEventListener('submit',e=>e.preventDefault());
 form.addEventListener('change',e=>{if(e.target.matches('[data-csv-accept-partial]'))return;clear();if(e.target===form.elements.routeId)filterSections();toggle();});
 if(rowEntry)form.addEventListener('input',e=>{if(e.target.matches('input')&&form.getAttribute('aria-busy')!=='true'){clear();toggle();}});
 if(preselected)form.elements.routeId.value=String(preselected.routeId??preselected.route_id);
 filterSections();
 if(preselected)form.elements.sectionId.value=String(preselected.id);
 form.querySelector('[data-close]').onclick=()=>{if(form.getAttribute('aria-busy')!=='true')form.closest('dialog')?.close();};
 const show=state=>{
  if(!state||!form.isConnected)return;
  if(rowEntry&&state.review.rows.some(r=>r.status==='changed'||r.status==='unchanged')){
   clear();note.textContent='ช่วงเขตทางนี้มีอยู่แล้ว กรุณาใช้ปุ่มแก้ไขในรายการเดิม';return;
  }
  const bindReview=host=>{
   const button=host.querySelector('[data-hw-action="confirm-csv-review"]');
   const skip=host.querySelector('[data-csv-accept-partial]');
   if(skip)skip.onchange=()=>{button.disabled=!skip.checked;};
   button?.addEventListener('click',()=>{if(!skip||skip.checked)confirm(state.id,host);});
  };
  if(state.showUpdatedPopup){
   let dialog=form.querySelector('dialog[data-csv-refreshed]');
   if(!dialog){
    dialog=document.createElement('dialog');
    dialog.dataset.csvRefreshed='';
    dialog.setAttribute('aria-label','ข้อมูลอัปเดตก่อนบันทึก');
    Object.assign(dialog.style,{background:'var(--bg-surface)',color:'var(--text-primary)',border:'1px solid var(--border)',borderRadius:'12px'});
    form.append(dialog);
   }
   dialog.innerHTML=renderCsvReviewPanel({rows:state.review.rows,excludedConflicts:state.review.excludedConflicts,omittedColumns:state.review.omittedColumns,blankWidthCount:state.review.blankWidthCount,allowConfirm:state.canConfirm,showUpdatedPopup:true})+
    '<button type="button" class="btn" data-csv-review-close>กลับไปตรวจ</button>';
   if(!dialog.open)dialog.showModal();
   dialog.querySelector('[data-csv-review-close]').onclick=()=>dialog.close();
   bindReview(dialog);
  }else{
   panel.innerHTML=renderCsvReviewPanel({rows:state.review.rows,excludedConflicts:state.review.excludedConflicts,omittedColumns:state.review.omittedColumns,blankWidthCount:state.review.blankWidthCount,allowConfirm:state.canConfirm});
   bindReview(panel);
  }
 };
 async function confirm(id,host){
  const button=host.querySelector('[data-hw-action="confirm-csv-review"]');
  let retryReview=false;
  await withButtonLock(button,async()=>{
   const response=await session.confirm(id);
   if(!response||!form.isConnected)return;
   if(response.status==='needs_confirmation'){
    if(host instanceof HTMLDialogElement)host.close();
    show(response);return;
   }
   if(response.status!=='saved')throw Error('ยังไม่ได้บันทึก กรุณาตรวจใหม่อีกครั้ง');
   if(host instanceof HTMLDialogElement)host.close();
   const kind=form.elements.kind.value,sectionId=form.elements.sectionId.value;
   const summary='บันทึกลงทะเบียนแล้ว '+response.committed+' รายการ'+(response.skipped?' · ไม่บันทึก '+response.skipped+' รายการ':'');
   if(view==='highways'&&(kind==='pavement'||kind==='row')&&highwayState.tab===kind){
    const filters=kind==='pavement'?highwayState.pavementFilters:highwayState.rowFilters;
    if(filters)filters.sectionId=sectionId;
    if(kind==='pavement')highwayState.pavementPage=1;else highwayState.rowPage=1;
   }
   form.closest('dialog')?.close();
   operationFeedback('success',{title:'บันทึกสำเร็จ',detail:summary});
   const refreshed=await loadHighwayRegistry({force:true,silent:true,renderAfter:true});
   if(!refreshed?.[kind])operationFeedback('success',{title:'บันทึกสำเร็จ',detail:summary+' · ตารางยังโหลดข้อมูลล่าสุดไม่สำเร็จ กรุณาโหลดหน้าใหม่ ไม่ต้องนำเข้าซ้ำ'});
  },e=>{retryReview=true;if(host instanceof HTMLDialogElement)host.close();note.textContent=e.message+' · กดตรวจข้อมูลอีกครั้งก่อนยืนยัน';});
  if(retryReview){for(const action of form.querySelectorAll('[data-hw-action="confirm-csv-review"],[data-csv-accept-partial]'))action.disabled=true;note.scrollIntoView({block:'nearest'});}
 }
 prepare.onclick=()=>withButtonLock(prepare,async()=>{
  clear();
  const previewEpoch=geometryPreviewEpoch;
  const els=form.elements,kind=els.kind.value,sectionId=els.sectionId.value;
  if(!sectionId||!describeScope())throw Error('กรุณาเลือกทางหลวงและตอนควบคุมในทะเบียน');
  let csv,fileName;
  if(rowEntry){
   if(!form.reportValidity())return;
   const route=routes.find(r=>String(r.id)===els.routeId.value), section=sections.find(s=>String(s.id)===sectionId);
   const cols=[route.routeCode??route.route_code,section.sectionCode??section.section_code,els.kmStart.value.trim(),els.kmEnd.value.trim(),els.side.value,els.leftWidth.value,els.rightWidth.value,els.legalReference.value];
   csv='route_code,section_code,km_start,km_end,side,row_width_left_m,row_width_right_m,legal_reference\r\n'+cols.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',');
   fileName='เขตทาง-เพิ่มหนึ่งรายการ.csv';
  }else{
   const file=els.file.files[0];if(!file)throw Error('กรุณาเลือกไฟล์ CSV');
   if(file.size>400000)throw Error('ไฟล์ใหญ่เกินไป กรุณาแบ่งเป็นไฟล์ย่อย');
   csv=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());fileName=file.name;
  }
  if(rowGeometryPreview){
   const route=routes.find(r=>String(r.id)===els.routeId.value), section=sections.find(s=>String(s.id)===sectionId);
   const routeCode=route?.routeCode??route?.route_code,sectionCode=section?.sectionCode??section?.section_code;
   if(!route||!section||String(section.routeId??section.route_id)!==String(route.id)||!cloudMode||!navigator.onLine||highwayState.isSyntheticFallback)
    throw Error('ต้องเลือกตอนควบคุมและเชื่อมต่อทะเบียนบัญชีเขตทางก่อนตรวจ');
   const scope={routeId:String(route.id),sectionId:String(section.id),kind:'row',roadPart:'section-ledger',
    startM:parseKmMetresStrict(section.kmStartM??section.km_start_m),endM:parseKmMetresStrict(section.kmEndM??section.km_end_m)};
   const source=await cloud.loadHighwaySegmentsCloud({kind:'row',sectionId});
   if(!Array.isArray(source?.segments)||source.segments.some(x=>String(x.section_id??x.sectionId)!==sectionId))
    throw Error('ยังดึงข้อมูลเดิมของตอนควบคุมนี้ไม่ได้ กรุณาลองใหม่');
   const existing=source.segments.map(x=>({...scope,id:String(x.id??''),side:x.side,
    startM:parseKmMetresStrict(x.km_start_m??x.kmStartM),endM:parseKmMetresStrict(x.km_end_m??x.kmEndM),
    active:(x.is_active??x.isActive)!==false,geometry:x.geometry,
    updatedAt:x.updated_at??x.updatedAt,geometryRevision:x.geometry_revision??x.geometryRevision,
    widthLeftM:x.row_width_left_m??x.rowWidthLeftM,widthRightM:x.row_width_right_m??x.rowWidthRightM,
    legalReference:x.legal_reference??x.legalReference}));
   let result;
   try{result=planRightOfWayCsvGeometryPreview(csv,{scope,routeCode,sectionCode,existing});}
   catch{throw Error('ตรวจไฟล์ไม่ได้ กรุณาใช้คอลัมน์ CSV เขตทางจากทะเบียนและตรวจขอบเขตตอนควบคุม');}
   if(form.isConnected&&previewEpoch===geometryPreviewEpoch&&els.sectionId.value===sectionId)panel.innerHTML=renderRowGeometryPreview(result);
   return;
  }
  show(await session.preview({kind,sectionId,surveyYear:year||new Date().getFullYear()+543,fileName,csv}));
 },e=>{note.textContent=e.message;});
 toggle();
}

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];let archiveQuery='',archivePage=1;const filterDisclosures=new Map();const remembered=(()=>{try{return JSON.parse(localStorage.getItem('pn-weekly-filters')||'{}');}catch{return {};}})();let funding=remembered.funding||'DOH',catalogTab='contractors',catalogQuery='';let state,view=pathToView(),year=Number(remembered.year)||0,selected,filter='all',query='',category='',page=1,busy=false,cloudMode=false,connectionError='',filterUnconfirmed=false,registryFilter='',auditQuery='',auditFilter='all';const names={assetHistory:'ประวัติทรัพย์สิน',highways:'ทะเบียนทางหลวง',p301:'ทะเบียนคุมทรัพย์สิน',dashboard:'ภาพรวมโครงการ',weekly:'อัปเดตรายสัปดาห์',projects:'ทะเบียนสัญญา',reports:'คลังรายงาน',catalog:'ข้อมูลพื้นฐาน',audit:'ประวัติการเปลี่ยนแปลง',settings:'ตั้งค่าระบบ',quality:'ตรวจข้อมูล'};
function requestedStartupFiscalYear(value){
 const n=Number(value);
 return Number.isInteger(n)&&n>=1900&&n<=2700?n:undefined;
}
let storageWarning=false;async function cacheWorkspace(data,revision){const result=await writeStore(data,revision);storageWarning=result?.durable===false;return result;}
try{const stored=await readStore({deferHistory:true});state=stored||clone(BOOTSTRAP);if(stored?.loadedScope){funding=stored.loadedScope.funding;year=stored.loadedScope.year;}if(cloud.config()&&navigator.onLine&&!(await readOutbox()).some(j=>j.kind!=='activity')){try{const remote=await loadWorkspace({funding:remembered.funding,year:requestedStartupFiscalYear(remembered.year)},{revalidate:view==='weekly'&&document.querySelector('meta[name="pn-weekly-revalidate"]')?.content===WEEKLY_REVALIDATION});if(remote){state=remote;funding=remote.loadedScope?.funding||funding;year=remote.loadedScope?.year||year;const cache=await cacheWorkspace(state);if(cache?.durable===false)storageWarning=true;}else state.revision=0;cloudMode=true;}catch(e){connectionError=e.message;cloudMode=false;}}}catch(e){$('#app').innerHTML='<div class="notice">เปิดข้อมูลไม่สำเร็จ กรุณาเปิดผ่าน HTTP server และตรวจสอบไฟล์ seed.json</div>';throw e;}
normalizeState(state);if(!cloudMode)year=latestRegistryYear(state,funding);
selected=state.loadedScope?.reportId||state.reports.find(r=>r.end)?.id||state.reports[0]?.id;
const report=()=>state.reports.find(r=>r.id===selected)||{id:'EMPTY',year,funding,title:'ยังไม่มีรายงาน',entries:{},snapshots:{},locked:true};
const latestScopeReport=()=>state.reports.filter(r=>reportMatchesScope(state,r,year,funding)).sort((a,b)=>(b.end||b.reference||'').localeCompare(a.end||a.reference||''))[0];
const toast=(text,error=false)=>{const t=$('#toast');t.textContent=text;if(error)operationFeedback('error',{problem:Error(text)});else if(/บันทึก|ยืนยัน.*แล้ว|ตรวจ.*แล้ว|นำเข้า.*แล้ว/.test(text))operationFeedback('success',{title:/รอส่ง|บนเครื่อง/.test(text)?'บันทึกบนเครื่องแล้ว · รอส่งฐานข้อมูล':'บันทึกสำเร็จ',detail:text});t.style.background=error?'#a74d43':'#173f34';t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',5000);};
function singleModalCloseTarget(dialog){
 const close=dialog.querySelector('[data-close]');if(!close||close.disabled||!close.getClientRects().length)return null;
 const potential='a[href],area[href],button,input,select,textarea,summary,iframe,object,embed,audio[controls],video[controls],[tabindex],[contenteditable]:not([contenteditable="false"])';
 const hasOther=[...dialog.querySelectorAll(potential)].some(el=>el!==close&&(el.tabIndex>=0||!el.hasAttribute('tabindex')&&el.isContentEditable&&!el.parentElement?.isContentEditable)&&!el.matches(':disabled')&&!el.closest('[inert],[hidden]')&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
 return hasOther?null:close;
}
function keepSingleCloseTabStop(event){
 const dialog=event.currentTarget;
 if(event.key!=='Tab'||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||!dialog.open||!event.target.matches('[data-close]'))return;
 // A one-control native dialog sends Tab to browser chrome before wrapping.
 if(singleModalCloseTarget(dialog)===event.target)event.preventDefault();
}
const KEEP_PAID_EDIT_FORM_OPEN=Symbol('paid-edit-first-confirmation');
function modal(title,html,submit){$('#modal').addEventListener('keydown',keepSingleCloseTabStop);$('#modal').style.width='';html=html.replace(/<form(?![^>]*novalidate)/g,'<form novalidate');$('#modal-content').innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button type="button" data-close aria-label="ปิด">×</button></div><div class="dialog-body">${html}</div>`;$('#modal').showModal();$('#modal').scrollTop=0;$('#modal-content').scrollTop=0;$('#modal .dialog-body').scrollTop=0;bindThaiDates($('#modal-content'));mountMobileInputs();mountContractFooter();bindClearSearches($('#modal-content'));mountReadTables($('#modal-content'));mountResponsiveRows();if(!$('#modal').contains(document.activeElement))$('#modal [data-close]')?.focus({preventScroll:true});$('[data-close]').onclick=()=>{if($('#modal form')?.getAttribute('aria-busy')!=='true')$('#modal').close();};const f=$('#modal form');let submitting=false;if(f&&submit)f.onsubmit=async e=>{e.preventDefault();if(submitting)return;const invalid=[...f.querySelectorAll('input,select,textarea')].find(x=>(x.required&&!x.value.trim())||(x.type==='number'&&x.value!==''&&(!Number.isFinite(+x.value)||(x.min!==''&&+x.value<+x.min)||(x.max!==''&&+x.value>+x.max))));if(invalid){showFormError(f,'กรุณากรอกข้อมูลให้ครบและอยู่ในช่วงที่กำหนด',invalid);return;}const b=[...f.elements].find(x=>x.type==='submit');submitting=true;f.setAttribute('aria-busy','true');if(b)b.disabled=true;const cancel=$('#modal [data-cancel-contract]')||f.querySelector('[type=button]');if(cancel)cancel.disabled=true;let status=f.querySelector('.form-status');if(!status){status=document.createElement('p');status.className='form-status hint';status.setAttribute('role','status');f.append(status);}status.textContent='กำลังบันทึก กรุณารอสักครู่…';const values=new FormData(f);await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));try{if(f.hasAttribute('data-confirm-save')&&!await askActionConfirmation($('#modal'),{title:'ยืนยันการบันทึก',message:'<p>ตรวจข้อมูลในฟอร์มแล้วกดยืนยันเพื่อบันทึกการแก้ไข</p>',confirmText:'ยืนยันการบันทึก',opener:b}))return;if((await submit(values))!==KEEP_PAID_EDIT_FORM_OPEN)$('#modal').close();}catch(err){showFormError(f,err.message);}finally{submitting=false;f.removeAttribute('aria-busy');status.textContent='';if(b)b.disabled=false;if(cancel)cancel.disabled=false;}};}
let thaiCalendar;
function bindThaiDates(root=document){root.querySelectorAll('input[type=date]').forEach(input=>{if(input.dataset.thaiDate)return;input.dataset.thaiDate='true';const wrap=document.createElement('span');wrap.className='thai-date-field';input.replaceWith(wrap);wrap.append(input);const display=document.createElement('span');display.className='thai-date-text';display.setAttribute('aria-hidden','true');wrap.append(display);const refresh=()=>{display.textContent=input.value?new Date(input.value+'T00:00:00Z').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'เลือกวันที่ (พ.ศ.)';};input.addEventListener('input',refresh);input.addEventListener('change',refresh);input.addEventListener('click',e=>{e.preventDefault();openThaiCalendar(input);});input.addEventListener('keydown',e=>{if(e.key==='Tab')return;e.preventDefault();openThaiCalendar(input);});refresh();});}
function openThaiCalendar(input){thaiCalendar?.destroy();const dummy=document.createElement('input');dummy.type='hidden';dummy.hidden=true;dummy.tabIndex=-1;dummy.dataset.pnCalendarAnchor='';dummy.setAttribute('aria-hidden','true');const host=input.closest('dialog')?.querySelector('#modal-content')||document.body;host.append(dummy);const place=fp=>{const r=input.getBoundingClientRect(),el=fp.calendarContainer;el.style.position='fixed';el.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-el.offsetHeight-8))+'px';el.style.left=Math.max(8,Math.min(r.left,innerWidth-el.offsetWidth-8))+'px';},onResize=()=>{if(thaiCalendar?.isOpen)place(thaiCalendar);},cleanup=()=>{window.removeEventListener('resize',onResize);dummy.remove();},restore=()=>{cleanup();input.focus();},thaiYear=(_,__,fp)=>{fp.currentYearElement.value=String(fp.currentYear+543);fp.currentYearElement.setAttribute('aria-label','ปี พ.ศ.');},fp=datePickerFactory(dummy,{locale:{...thaiDateLocale.Thai,scrollTitle:'เลื่อนเพื่อเปลี่ยนค่า',toggleTitle:'คลิกเพื่อเปลี่ยนค่า',yearAriaLabel:'ปี พ.ศ.',monthAriaLabel:'เดือน'},ariaDateFormat:'j F Y',formatDate:(date,format,locale)=>format==='j F Y'?date.toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric'}):datePickerFactory.formatDate(date,format,locale),disableMobile:true,clickOpens:false,positionElement:input,appendTo:host,position:place,defaultDate:input.value||today(),dateFormat:'Y-m-d',minDate:input.min||undefined,maxDate:input.max||undefined,onReady:[thaiYear,(_,__,fp)=>{fp.calendarContainer.classList.add('thai-owned-calendar');fp.calendarContainer.setAttribute('role','dialog');fp.calendarContainer.setAttribute('aria-label','เลือกวันที่ พ.ศ.');for(const [cls,label]of [['flatpickr-prev-month','เดือนก่อน'],['flatpickr-next-month','เดือนถัดไป']]){const b=fp.calendarContainer.querySelector('.'+cls);b.setAttribute('role','button');b.setAttribute('tabindex','0');b.setAttribute('aria-label',label);b.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();b.dispatchEvent(new MouseEvent('click',{bubbles:true}));}};}const footer=document.createElement('div');footer.className='calendar-footer';footer.innerHTML='<button type="button" class="btn" data-calendar-clear>ล้างวันที่</button><button type="button" class="btn" data-calendar-close>ปิด</button>';fp.calendarContainer.append(footer);footer.querySelector('[data-calendar-clear]').onclick=()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));fp.close();};footer.querySelector('[data-calendar-close]').onclick=()=>fp.close();const year=fp.currentYearElement;year.addEventListener('increment',e=>{e.stopImmediatePropagation();fp.changeYear(fp.currentYear+(e.delta||0));thaiYear(null,null,fp);},true);year.addEventListener('keyup',e=>e.stopPropagation());year.addEventListener('change',e=>{e.stopImmediatePropagation();const y=+year.value;if(y>=2443&&y<=2743)fp.changeYear(y-543);thaiYear(null,null,fp);},true);year.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','Enter'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();if(e.key==='Enter'){const y=+year.value;if(y>=2443&&y<=2743)fp.changeYear(y-543);}else fp.changeYear(fp.currentYear+(e.key==='ArrowUp'?1:-1));thaiYear(null,null,fp);}},true);fp.calendarContainer.querySelector('.numInputWrapper').setAttribute('aria-label','ปี พ.ศ.');fp.calendarContainer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fp.close();}});}],onOpen:[thaiYear,(_,__,fp)=>{place(fp);window.addEventListener('resize',onResize);fp.selectedDateElem?.focus();}],onYearChange:thaiYear,onMonthChange:thaiYear,onChange:dates=>{if(dates[0]){const d=dates[0];input.value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}},onClose:restore,onDestroy:cleanup});thaiCalendar=fp;fp.open();}

const buttons=label=>`<div class="dialog-actions"><button type="button" class="btn" onclick="document.querySelector('#modal').close()">ยกเลิก</button><button type="submit" class="btn primary">${label||'บันทึกข้อมูล'}</button></div>`;
const field=(label,name,value='',type='text',extra='')=>`<label class="field ${type==='textarea'?'wide':''}">${label}${type==='textarea'?`<textarea class="resize-none" name="${name}" ${extra}>${esc(value)}</textarea>`:`<input type="${type}" name="${name}" value="${esc(value)}" ${type==='number'?'inputmode="'+(['year','duration','days','usefulLifeYears'].includes(name)?'numeric':'decimal')+'" enterkeyhint="next"':type==='search'?'inputmode="search" enterkeyhint="search" autocomplete="off"':''} ${extra}>`}</label>`;
const selectField=(label,name,options,value)=>`<label class="field">${label}<select name="${name}">${options.map(o=>`<option value="${esc(o.value??o)}" ${String(o.value??o)===String(value)?'selected':''}>${esc(o.label??o)}</option>`).join('')}</select></label>`;
let searchTimer;
let mutationTail=Promise.resolve(),pendingWrites=0,lastSavedAt,scopeLoading=false,scopeRequest=0;const editDrafts=(()=>{try{return new Map(JSON.parse(localStorage.getItem('pn-weekly-pending-edits')||'[]').map(([key,x])=>[key,{...x,error:'มีค่าค้างจากครั้งก่อน กรุณาตรวจสอบแล้วลองบันทึกอีกครั้ง'}]));}catch{return new Map();}})();
const tableSelections=new Map();
function tableModel(key){if(!tableSelections.has(key))tableSelections.set(key,{mode:'all',excluded:[],active:false});return tableSelections.get(key);}
function selectionFor(key,ids){const m=tableModel(key);return !m.active?ids.map(String):selectedIds(m,ids.map(String));}
function requiredRegistryExport(){const rows=registryExportRecords();if(!rows.length)throw Error('กรุณาเลือกรายการที่จะส่งออก');return rows;}
function registryExportRecords(){const rows=registryVisibleRecords().filter(r=>(!budgetFilter||(r.budgetAccount||'ยังไม่ระบุ')===budgetFilter)&&(!query||[r.sourceId,r.contract,r.title,r.workCode,r.budgetAccount,r.contractorRaw,r.contractorName,...personnelNames(state,r)].join(' ').toLowerCase().includes(query.toLowerCase()))),ids=new Set(selectionFor('registry:'+funding+':'+year,rows.map(r=>r.id)));return rows.filter(r=>ids.has(r.id));}
function reportRowsMatching(rows,{omitStatus=false}={}){if(view==='weekly'){const current=report(),idx=sharedIndex(current.reference||current.end||today()),filters=sharedContractFilters();if(omitStatus)filters.status='all';const paid=filterUnconfirmed?activePaidCarryIds():noPaidCarry;return rows.filter(row=>idx.matches(row,filters)&&(!filterUnconfirmed||!row.e?.confirmed&&!paid.has(row.p.id)));}return rows.filter(({p,e})=>{const workTypeId=p.workTypeId||state.projects.find(x=>x.id===p.id)?.workTypeId||'';return(view!=='weekly'||advancedFilterMatch(p))&&(!filterUnconfirmed||!e.confirmed)&&(filter==='all'||(filter==='expired'?weeklyExpired(p,e,report().reference||report().end):filter===statusKey(e)))&&(!budgetFilter||(state.contractRegistry.find(r=>r.projectId===p.id)?.budgetAccount||'ยังไม่ระบุ')===budgetFilter)&&(!category||(category==='__none__'?!workTypeId:workTypeId===category))&&(!query||[p.title,p.contract,p.contractor,p.id].join(' ').toLowerCase().includes(query.toLowerCase()));});}
document.addEventListener('click',event=>{const button=event.target.closest('[data-dashboard-work-type]');if(!button)return;category=category===button.dataset.dashboardWorkType?'':button.dataset.dashboardWorkType;filter='all';page=1;render();requestAnimationFrame(()=>$('#app .table-card')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}));});
function selectedReport(){const r=clone(report()),ids=new Set(selectionFor('weekly:'+selected,rowsFor({...state,activeFunding:funding},r,year).map(x=>x.p.id)));r.entries=Object.fromEntries(Object.entries(r.entries).filter(([id])=>ids.has(id)));return r;}
const selectionAdapters=new Map();
function mountSelections(){for(const table of $$('table[data-selection-key]')){if(table.dataset.selectionMounted)continue;table.dataset.selectionMounted='true';const key=table.dataset.selectionKey,ids=JSON.parse(table.dataset.selectionIds||'[]').map(String),head=document.createElement('th'),all=document.createElement('input');all.type='checkbox';all.setAttribute('aria-label','เลือกทั้งหมดทุกหน้าตามตัวกรอง');const allTarget=document.createElement('label');allTarget.className='row-select-target';allTarget.append(all);head.append(allTarget);table.tHead?.rows[0]?.prepend(head);const toolbar=document.createElement('div');toolbar.className='selection-toolbar';toolbar.dataset.selectionFor=key;toolbar.innerHTML=selectionToolbarMarkup(key,key.startsWith('weekly:')&&report().locked);const owner=key.startsWith('registry:')?$('#registry-control-tools'):key.startsWith('weekly:')?$('#weekly-control-tools'):null;if(owner)owner.append(toolbar);else table.closest('.table-scroll').before(toolbar);const toolbarAll=toolbar.querySelector('[data-select-all]');const paint=()=>{const model=tableModel(key),active=!!model.active,chosen=active?selectedIds(model,ids):[],complete=ids.length>0&&chosen.length===ids.length;table.classList.toggle('selection-active',active);requestAnimationFrame(pinIdentityColumns);if(key.startsWith('weekly:'))requestAnimationFrame(syncWeeklyArchivedCards);if(key.startsWith('p301:'))requestAnimationFrame(syncAssetPreviewCards);toolbar.classList.toggle('is-selecting',active);toolbar.querySelector('[data-selection-mode] [data-management-label]').textContent=active?'ยกเลิกการเลือก':'จัดการ';for(const box of [all,toolbarAll]){box.checked=complete;box.indeterminate=chosen.length>0&&!complete;}toolbar.querySelector('[role=status]').textContent=active?`เลือก ${chosen.length} / ${ids.length} รายการ · ทุกหน้าตามตัวกรอง`:'';for(const row of table.tBodies[0]?.rows||[]){const box=row.querySelector('[data-row-selector]');if(box)box.checked=chosen.includes(String(row.dataset.selectId||row.dataset.registryRow||row.dataset.id));}toolbar.querySelectorAll('button:not([data-selection-mode])').forEach(b=>b.disabled=active&&!chosen.length);if(key==='import-registry'&&$('#commit-registry-import'))$('#commit-registry-import').disabled=active&&!chosen.length;if(key==='import-master'&&$('#master-commit'))$('#master-commit').disabled=active&&!chosen.length;if(key==='import-personnel'&&$('#commit-personnel'))$('#commit-personnel').disabled=active&&!chosen.length;};const toggleAll=checked=>{tableSelections.set(key,checked?{mode:'all',excluded:[],active:true}:{mode:'only',ids:[],active:true});paint();};all.onchange=()=>toggleAll(all.checked);toolbarAll.onchange=()=>toggleAll(toolbarAll.checked);for(const row of table.tBodies[0]?.rows||[]){const id=row.dataset.selectId||row.dataset.registryRow||row.dataset.id;if(!id)continue;const label=[...row.cells].slice(0,2).map(c=>c.textContent.trim()).join(' · '),td=document.createElement('td'),box=document.createElement('input');box.type='checkbox';box.dataset.rowSelector='';box.setAttribute('aria-label','เลือกรายการ '+label.slice(0,200));box.onclick=e=>e.stopPropagation();box.onchange=()=>{tableSelections.set(key,{...selectOne(tableModel(key),String(id),box.checked),active:true});paint();};const target=document.createElement('label');target.className='row-select-target';target.append(box);td.append(target);row.prepend(td);}toolbar.querySelector('[data-selection-mode]').onclick=()=>{const active=!!tableModel(key).active;tableSelections.set(key,{mode:active?'all':'only',ids:[],excluded:[],active:!active});paint();};const chosen=()=>selectionFor(key,ids);if(key.startsWith('catalog:')){const main=$('[data-master-csv-export]');if(main)main.onclick=()=>exportSelection(key,chosen());}toolbar.querySelector('[data-selection-export]')?.addEventListener('click',event=>withButtonLock(event.currentTarget,()=>exportSelection(key,chosen()),e=>toast(e.message,true)));toolbar.querySelector('[data-selection-review]')?.addEventListener('click',event=>withButtonLock(event.currentTarget,()=>reviewSelection(key,chosen()),e=>toast(e.message,true)));toolbar.querySelector('[data-selection-delete]')?.addEventListener('click',event=>withButtonLock(event.currentTarget,()=>deleteSelection(key,chosen()),e=>toast(e.message,true)));toolbar.querySelector('[data-selection-confirm]')?.addEventListener('click',event=>withButtonLock(event.currentTarget,()=>confirmWeeklySelection(chosen()),e=>toast(e.message,true)));toolbar.querySelector('[data-selection-edit]')?.addEventListener('click',()=>{const values=chosen();if(values.length!==1)return toast('เลือกรายการเดียวเพื่อแก้ไข',true);amendDialog(values[0]);});paint();}mountReadTables($('#modal-content'));mountResponsiveRows();}
async function exportSelection(key,ids){if(!ids.length)return toast('กรุณาเลือกรายการก่อน',true);if(selectionAdapters.has(key)){await selectionAdapters.get(key)(ids);await logActivity('ส่งออกตัวอย่างนำเข้าที่เลือก',[],{count:ids.length});return;}if(key.startsWith('registry:')||key.startsWith('expired:')){const records=registryVisibleRecords().filter(r=>ids.includes(r.id));download(await registryWorkbook(state,records,'registry',year),'ทะเบียนที่เลือก.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}else if(key.startsWith('weekly:')){download(xlsxBlob(state,selectedReport(),year),'รายงานที่เลือก.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}else if(key.startsWith('catalog:')){const kind=key.split(':')[1];if(kind==='roadSections'){exportRoads(selectSyncedRoadCatalogRows(highwayState.registryData).filter(r=>ids.includes(String(r.id))));return;}const copy={...state,[kind]:kind==='years'?state.years.filter(y=>ids.includes(String(y))):state[kind].filter(x=>ids.includes(x.id))};download(masterCSV(copy,kind),'ฐานข้อมูล'+masterLabels[kind]+'.csv','text/csv;charset=utf-8');}else if(key==='quality'){download(JSON.stringify(qualityIssues(state,year,funding).filter(x=>ids.includes(qualityReviewKey(x))),null,2),'รายการตรวจที่เลือก.json','application/json');}else{let source=state;if(source.reports.some(r=>ids.includes(r.id)&&(r._unloaded||(r._storedSnapshot&&Object.keys(r.entries||{}).length&&!Object.keys(r.snapshots||{}).length)))){if(!navigator.onLine)throw Error('รายงานบางสัปดาห์ยังไม่ได้เก็บสำหรับออฟไลน์');source=await cloud.loadFullCloud();}download(JSON.stringify(fileDates(reportSelectionBackup(source,ids)),null,2),'รายงานที่เลือก.json','application/json');}await logActivity('ส่งออกรายการที่เลือก',[],{table:key,count:ids.length,ids});toast('ส่งออก '+ids.length+' รายการแล้ว');}
async function reviewSelection(key,ids){if(!ids.length)return toast('กรุณาเลือกรายการก่อน',true);if(key==='quality'){await mutate('ยืนยันตรวจประเด็น '+ids.length+' รายการ',s=>{s.settings.qualityReviews||={};for(const id of ids)s.settings.qualityReviews[id]={at:new Date().toISOString()};});return;}const kind=key.startsWith('registry:')?'contractRegistry':key.split(':')[1];await mutate('ยืนยันตรวจข้อมูล '+ids.length+' รายการ',s=>recordReview(s,kind,ids));toast('ยืนยันตรวจแล้ว '+ids.length+' รายการ');}
async function deleteSelection(key,ids){if(!ids.length)return toast('กรุณาเลือกรายการก่อน',true);const revision=state.revision,weeklyId=key.startsWith('weekly:')?key.slice(7):null,whole=key.startsWith('reports:'),master=key.startsWith('catalog:')?key.split(':')[1]:null,registry=/^(registry:|expired:)/.test(key),label=master?(masterLabels[master]||'ทางหลวงและตอนควบคุม'):whole?'รายงาน':registry?'สัญญา':'รายการในรายงาน';if(master==='roadSections'){if(ids.length===1){toggleHighwayActiveRecord('section',ids[0],false);tableSelections.delete(key);return;}confirmAction('ปิดใช้งาน '+ids.length+' ตอนควบคุมทางหลวง','ซ่อนรายการที่เลือกจากการใช้งานปกติโดยเก็บประวัติและการอ้างอิงทั้งหมดไว้ (Soft Deactivate)',async()=>{if(cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.toggleHighwayActiveCloud==='function'){for(const id of ids)await cloud.toggleHighwayActiveCloud('section',id,false);await loadHighwayRegistry(true);}else{ensureHighwayRegistrySeed();const now=new Date().toISOString(),chosen=new Set(ids.map(String)),audits=[];highwayState.registryData.sections=(highwayState.registryData.sections||[]).map(item=>{if(!chosen.has(String(item.id)))return item;const beforeDoc=clone(item),updated={...item,isActive:false,updatedAt:now};audits.push({id:'LOCAL-AUDIT-'+uid(),entityKind:'section',entityId:item.id,action:'deactivate',beforeDoc,afterDoc:updated,changedAt:now});return updated;});highwayState.registryData.audit=[...audits,...(highwayState.registryData.audit||[])];}tableSelections.delete(key);render();toast('ปิดใช้งาน '+ids.length+' ตอนควบคุมแล้ว');});return;}confirmAction('ลบ '+ids.length+' '+label,weeklyId?'ลบเฉพาะข้อมูลของรายการที่เลือกในรายงานสัปดาห์นี้ ไม่ลบสัญญาต้นทางหรือรายงานย้อนหลัง':'ลบเฉพาะรายการที่เลือก · รายการที่ยังถูกอ้างอิงจะไม่ถูกลบ · รายงานเดิมเก็บตามกติกา',async()=>{if(navigator.onLine&&!outbox.some(j=>j.kind!=='activity')){const fresh=await cloud.loadActiveCloud();if(fresh.revision!==revision)throw Error('ข้อมูลเปลี่ยนแปลงแล้ว กรุณาโหลดล่าสุดและตรวจรายการก่อนลบ');state=fresh;state.importHistoryDeferred=true;cloudMode=true;}await mutate('ลบ '+label+' '+ids.length+' รายการ',s=>{if(master)removeBasicRecords(s,master,ids);else if(whole)removeReports(s,ids);else if(registry)for(const id of ids)deleteRegistryRecord(s,id);else if(weeklyId){const r=s.reports.find(x=>x.id===weeklyId);if(!r||r.locked||r._unloaded||view!=='weekly'||selected!==weeklyId||s.revision!==revision||ids.some(id=>!r.entries?.[id]||weeklyInlinePaidLocked(r,r.entries[id])))throw Error('รายการเปลี่ยนไปหรือเบิกจ่ายแล้ว กรุณาโหลดข้อมูลล่าสุด');removeReportRows(s,weeklyId,ids);}else removeReportRows(s,selected,ids);},{fileName:'ลบ '+label,format:'CSV'});tableSelections.delete(key);render();});}
function editReportName(pid,supervisor=false){const r=report(),p=projectAt(state,r,pid);if(!p)return;const label=supervisor?'ชื่อผู้ควบคุมงานที่แสดง':'ชื่องานที่แสดง';modal(label+'ในรายงาน · '+p.contract,`<p class="hint">ใช้ในตัวอย่าง PDF, Excel และรูปภาพ ตั้งแต่สัปดาห์นี้เป็นต้นไปจนกว่าจะเปลี่ยนใหม่ ไม่เปลี่ยนชื่อจริงในทะเบียน</p><form>${field(label,'displayTitle',supervisor?p.supervisor:p.title,'text','required maxlength="1000"')}${buttons('บันทึกชื่อในรายงาน')}</form>`,f=>mutate('แก้ชื่อที่แสดงในรายงาน '+p.contract,s=>{setReportDisplayName(s,r,pid,String(f.get('displayTitle')).trim(),supervisor);}));}
function reviewLastImport(){const result=state.settings.lastImportResult;if(!result)return;const key=result.key,pending=pendingImportReviewIds(state,key);if(!pending.length)return;const rows=key==='years'?state.years.map(y=>({id:String(y),name:String(y),dataChange:state.settings.yearChanges?.[y]})):state[key]||[];modal('ตรวจผลนำเข้า · '+result.fileName,`<form id="import-review-form">${pending.map(id=>{const r=rows.find(x=>String(x.id)===id);return r?`<section class="review-result-row"><label><input type="checkbox" name="reviewId" value="${esc(id)}" checked> ${esc(r.contract||r.name)}</label>${r.dataChange?.changes?.length?csvChangeHTML(r.dataChange.changes,state):'<p class="sub">ดูรายละเอียดการเปลี่ยนแปลงเพิ่มเติมได้จากประวัติ</p>'}</section>`:'';}).join('')}${buttons('ยืนยันรายการที่ตรวจแล้ว')}</form>`,f=>{const ids=f.getAll('reviewId');if(!ids.length)throw Error('กรุณาเลือกรายการที่ตรวจแล้ว');return mutate('ยืนยันผลนำเข้า '+ids.length+' รายการ',s=>recordReview(s,key,ids));});}
function changeReviewDialog(id){let kind='contractRegistry',r=state.contractRegistry.find(x=>x.id===id);if(!r)for(const key of Object.keys(masterLabels).filter(x=>x!=='years')){r=state[key]?.find(x=>x.id===id);if(r){kind=key;break;}}if(!r&&state.years.includes(+id)){kind='years';r={id,name:String(id),dataChange:state.settings.yearChanges?.[id]};}if(!r)return;const change=r.dataChange;modal('ตรวจการเปลี่ยนแปลง · '+(r.contract||r.name),`${change?.changes?.length?csvChangeHTML(change.changes,state):'<p>รายการนี้ถูกเพิ่มหรือเปลี่ยนแปลงก่อนเริ่มเก็บรายละเอียดรายช่อง สามารถดูประวัติการนำเข้าเดิมได้จากประวัติการเปลี่ยนแปลง</p>'}<p class="sub">${esc(change?.source||'')}</p><form>${buttons('ยืนยันตรวจแล้ว')}</form>`,()=>mutate('ยืนยันตรวจ '+(r.contract||r.name),s=>recordReview(s,kind,[id])));$('#modal .csv-diff')?.setAttribute('open','');}

let outbox=await readOutbox(),syncing=false,syncError='',outboxConflict=null;
async function saveLocalJob(before,next,delta,action,source,edit,kind='mutation',extra={}){const job={id:uid(),at:new Date().toISOString(),kind,base:deltaBase(before,delta),delta,action,source,edit,scope:{funding,year},...extra};const jobs=[...outbox,job];await writeOfflineBundle(next,jobs,outbox);outbox=jobs;return job;}
async function logActivity(action,changes=[],details={}){try{changes=changes.filter(c=>!c.path.split(' / ').includes('dataChange')&&c.path.split(' / ').at(-1)!=='fingerprint');const event={id:uid(),at:new Date().toISOString(),action,changes,details};const job={id:event.id,kind:'activity',event},previous=outbox;outbox=[...outbox,job];await writeOfflineBundle(state,outbox,previous);updateSaveStatus();if(navigator.onLine&&!syncing)void flushOutbox();}catch(e){syncError='เก็บประวัติรอส่งบนเครื่องไม่สำเร็จ: '+e.message;updateSaveStatus();}}
async function flushOutbox(){if(syncing||!navigator.onLine||!outbox.length)return;syncing=true;syncError='';outboxConflict=null;updateSaveStatus();try{let remote;while(outbox.length){const job=outbox[0];if(job.kind==='activity'){const recorded=await cloud.activityCloud(job.event);if(Array.isArray(state.importHistory)&&recorded.changes&&!state.importHistory.some(r=>r.id===recorded.id))state.importHistory=[recorded,...state.importHistory];const previous=outbox;outbox=outbox.slice(1);await writeOfflineBundle(state,outbox,previous);continue;}if(!remote){remote=await (job.source?.format==='JSON'?cloud.loadFullCloud():cloud.loadActiveCloud());normalizeState(remote);}const rebased=rebaseOfflineDelta(job.base,remote,job.delta),conflicts=rebased.conflicts;if(job.edit&&!job.lifecycleConfirmed&&remote.reports.find(r=>r.id===job.edit.reportId)?.locked){const old=job.base.reports?.find(r=>r.id===job.edit.reportId)?.entries?.[job.edit.id]||{},local=job.delta.collections.reports?.upsert?.find(r=>r.id===job.edit.reportId)?.entries?.[job.edit.id]||{},patch=Object.fromEntries(['plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate'].filter(k=>canonicalData(old[k])!==canonicalData(local[k])).map(k=>[k,local[k]]));if(Object.keys(patch).length){job.amendOnReview={reportId:job.edit.reportId,patch:{[job.edit.id]:patch}};conflicts.push('รายงานถูกปิดแล้ว ต้องยืนยันแก้ไขย้อนหลัง');}}if(conflicts.length){outboxConflict={job,remote,rebased};syncError='ข้อมูลขัดแย้ง '+conflicts.length+' ช่อง — โปรดตรวจงานรอส่ง';break;}const target=applyDeltaToState(remote,rebased.changes),delta=workspaceChanges(remote,target);let receipt;if(!Object.keys(delta.collections).length&&!Object.keys(delta.values).length){receipt={revision:remote.revision};}else if(job.kind==='amendment'){const same=Object.entries(job.patch).every(([id,patch])=>Object.entries(patch).every(([k,v])=>canonicalData(remote.reports.find(r=>r.id===job.reportId)?.entries?.[id]?.[k])===canonicalData(v)));receipt=same?{revision:remote.revision}:await cloud.amendCloud(job.reportId,job.patch,remote.revision);remote=await cloud.loadActiveCloud();}else if(job.source){receipt=job.source.format==='JSON'?await cloud.importCloud(target,remote.revision,job.source):await cloud.importChangesCloud(delta,remote.revision,job.source);}else if(job.edit){const {reportId,id}=job.edit,rest={...delta,collections:{...delta.collections}};delete rest.collections.reports;receipt=await cloud.saveEntryCloud(reportId,id,target.reports.find(r=>r.id===reportId).entries[id],rest,remote.revision,job.action);}else receipt=await cloud.patchCloud(delta,remote.revision,job.action);if(job.kind!=='amendment')remote={...target,revision:receipt.revision};if(!job.source)await cloud.activityCloud({id:job.id,at:job.at,action:job.action,changes:importChanges(job.base,deltaBase(job.kind==='amendment'?remote:target,job.delta)),details:{offline:true}});const previous=outbox;outbox=outbox.slice(1);await writeOfflineBundle(state,outbox,previous);}if(!outbox.length&&remote){state=await cloud.loadCloud({funding,year,reportId:selected});normalizeState(state);selected=state.loadedScope?.reportId||selected;cloudMode=true;lastSavedAt=new Date();await cacheWorkspace(state);render();}else if(!outbox.length)cloudMode=true;}catch(e){syncError=e.message;}finally{syncing=false;updateSaveStatus();}}
/** @param {Event} event Dismiss read-only dialogs without discarding form edits. @returns {void} */
function handleOperationalModalCancel(event){
 event.preventDefault();
 const dialog=event.currentTarget;
 if(dialog.querySelector('form,button[aria-busy="true"]'))return;
 const closeOnEscape=dialog.querySelector('[data-outbox-panel],.pn-weekly-detail-actions,.report-preview--document,[data-archive-row-detail],.dialog-body > .contract-dossier');
 if(closeOnEscape||singleModalCloseTarget(dialog)){
  // Use the same close button so native dialog focus restoration is retained.
  dialog.querySelector('[data-close]')?.click();
 }
}
function outboxDialog(){modal('งานรอส่งฐานข้อมูล',`<p role="status" data-outbox-panel>${esc(syncError||'ข้อมูลที่บันทึกบนอุปกรณ์นี้')}</p>${outboxConflict?`<h3>ค่าบนฐานข้อมูลที่เปลี่ยนไป</h3>${csvChangeHTML(importChanges(outboxConflict.job.base,deltaBase(outboxConflict.remote,outboxConflict.job.delta)))}<h3>ค่าที่รอส่งจากเครื่องนี้</h3>${csvChangeHTML(importChanges(outboxConflict.job.base,deltaBase(applyDeltaToState(outboxConflict.remote,outboxConflict.rebased.changes),outboxConflict.job.delta)))}`:''}<ul>${outbox.map(j=>`<li>${esc(j.action||j.event?.action||'บันทึกข้อมูล')} · ${esc(new Date(j.at||j.event?.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}))}</li>`).join('')}</ul><p class="hint">ข้อมูลขัดแย้งจะไม่ถูกเขียนทับอัตโนมัติ ดาวน์โหลดสำเนารวมก่อนทบทวนกับข้อมูลล่าสุด</p><div class="dialog-actions"><button class="btn" id="outbox-backup">สำรองงานในเครื่อง</button><button class="btn" id="outbox-restore">กู้คิวจากไฟล์</button><button class="btn primary" id="outbox-retry">ลองส่งอีกครั้ง</button>${outboxConflict?'<button class="btn" id="outbox-use-local">ยืนยันใช้ค่าที่รอส่งในช่องขัดแย้ง</button>':''}${syncError?'<button class="btn danger" id="outbox-use-server">ใช้ข้อมูลฐานข้อมูลแทนงานรอส่ง</button>':''}</div>`);$$('#modal .csv-diff').forEach(d=>d.open=true);$('#outbox-backup').onclick=()=>download(JSON.stringify({format:'PN-OFFLINE-RECOVERY-V1',workspace:fileDates(state),outbox:fileDates(outbox)},null,2),'PN-offline-'+today()+'.json','application/json');$('#outbox-restore').onclick=()=>{const input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=async()=>{try{if(outbox.length)throw Error('มีงานรอส่งเดิม กรุณาส่งหรือสำรองและจัดการให้เสร็จก่อนกู้คิวอื่น');const file=input.files[0];if(!file||file.size>30000000)throw Error('ไฟล์กู้คิวต้องไม่เกิน 30 MB');const data=JSON.parse(await file.text());if(data.format!=='PN-OFFLINE-RECOVERY-V1'||!Array.isArray(data.outbox)||!data.workspace)throw Error('ไม่ใช่ไฟล์กู้คิวออฟไลน์');const workspace=fileDates(data.workspace,true),jobs=fileDates(data.outbox,true);validateLoadedWorkspace(workspace);if(jobs.some(j=>!j.id||!['activity','mutation','amendment'].includes(j.kind)))throw Error('ชนิดงานรอส่งไม่ถูกต้อง');confirmAction('กู้คิวออฟไลน์ '+jobs.length+' รายการ','แทนสำเนาในเครื่องด้วยไฟล์นี้ และเตรียมส่งฐานข้อมูลเมื่อมีอินเทอร์เน็ต ระบบจะตรวจความขัดแย้งก่อนส่ง',async()=>{await writeOfflineBundle(workspace,jobs,[]);state=workspace;outbox=jobs;cloudMode=false;render();if(navigator.onLine)void flushOutbox();});}catch(e){toast(e.message,true);}};input.click();};$('#outbox-use-local')?.addEventListener('click',()=>confirmAction('ยืนยันค่าจากเครื่องนี้','แทนเฉพาะช่องขัดแย้งด้วยค่าที่ตรวจแล้ว ข้อมูลช่องอื่นจากฐานข้อมูลยังคงอยู่',async()=>{const {job,remote,rebased}=outboxConflict;job.delta=rebased.changes;job.base=deltaBase(remote,job.delta);if(job.amendOnReview){job.kind='amendment';job.reportId=job.amendOnReview.reportId;job.patch=job.amendOnReview.patch;job.lifecycleConfirmed=true;delete job.amendOnReview;}await writeOfflineBundle(state,outbox);await flushOutbox();render();}));$('#outbox-use-server')?.addEventListener('click',()=>confirmAction('ยืนยันแทนงานรอส่งด้วยฐานข้อมูล','งานรอส่งในเครื่องจะถูกนำออก ควรดาวน์โหลดสำเนาก่อน ข้อมูลบนฐานข้อมูลจะไม่เปลี่ยน',async()=>{const remote=await cloud.loadFullCloud();await writeOfflineBundle(remote,[],outbox);outbox=[];state=remote;cloudMode=true;syncError='';render();}));$('#outbox-retry').onclick=event=>withButtonLock(event.currentTarget,async()=>{await flushOutbox();$('#modal').close();render();},e=>toast(e.message,true));}
let networkEpoch=0;
async function reconnectWorkspace(){
 const idle=()=>!cloudMode&&navigator.onLine&&!!cloud.config()&&!busy&&!scopePending&&pendingWrites===1
  &&!editDrafts.size&&!outbox.some(j=>j.kind!=='activity')&&!$('#modal[open]');
 if(!idle())return;
 const before=state,startView=view,reportId=selected,epoch=networkEpoch;
 const scope={funding,year,reportId:state.reports.some(r=>r.id===reportId&&reportMatchesScope(state,r,year,funding))?reportId:null};
 const current=()=>idle()&&epoch===networkEpoch&&state===before&&startView===view&&scope.funding===funding
  &&scope.year===year&&reportId===selected;
 try{
  const fresh=await loadWorkspace(scope,{allowRepair:false});
  if(!current())return;
  validateLoadedWorkspace(fresh);
  if(!fresh.loadedScope||fresh.loadedScope.funding!==scope.funding||Number(fresh.loadedScope.year)!==Number(scope.year)
   ||(scope.reportId&&fresh.loadedScope.reportId!==scope.reportId)||Number(fresh.revision)<Number(before.revision)){
   throw Error('ข้อมูลล่าสุดไม่ตรงกับชุดที่เปิดอยู่');
  }
  normalizeState(fresh);
  state=fresh;selected=fresh.loadedScope.reportId||selected;activeRowsCache=undefined;historyCache.clear();
  cloudMode=true;connectionError='';syncError='';
  try{await cacheWorkspace(fresh);}catch{storageWarning=true;}
  if(epoch!==networkEpoch||state!==fresh||view!==startView||editDrafts.size||$('#modal[open]'))return;
  render();
  if(view==='highways'||view==='catalog')void loadHighwayRegistry({force:true,silent:true,renderAfter:true});
  else if(view==='assetHistory')void loadAssetHistory();
 }catch(e){
  if(current()){connectionError=e.message;syncError='ยังโหลดข้อมูลล่าสุดไม่ได้ ข้อมูลบนเครื่องยังอยู่';}
 }finally{updateSaveStatus();}
}
window.addEventListener('online',()=>{void enqueueSave(async()=>{
 if(outbox.some(j=>j.kind!=='activity'))return flushOutbox();
 await reconnectWorkspace();
 if(outbox.length&&cloudMode)await flushOutbox();
});});window.addEventListener('offline',()=>{
 networkEpoch++;cloudMode=false;archiveRowDeleteProbe=null;
 $$('#modal [data-archive-row-delete],#modal [data-archive-delete-submit]').forEach(button=>{button.disabled=true;});
 updateSaveStatus();
});
if('serviceWorker'in navigator)navigator.serviceWorker.register(new URL('app.js?v=27.3.5',appBaseHref()),{type:'module',scope:new URL('./',appBaseHref()).pathname}).then(reg=>{
 const show=()=>{if(reg.waiting&&navigator.serviceWorker.controller)toast('เว็บรุ่นใหม่พร้อมแล้ว บันทึกงานก่อน แล้วปิดแท็บ PN Weekly ทั้งหมดและเปิดใหม่');};
 show();reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',show));
}).catch(e=>{syncError='ติดตั้งการเปิดเว็บออฟไลน์ไม่สำเร็จ: '+e.message;updateSaveStatus();});

function enqueueSave(task){pendingWrites++;updateSaveStatus();const job=mutationTail.then(task);mutationTail=job.catch(()=>{});return job.finally(()=>{pendingWrites--;updateSaveStatus();});}
function mutate(action,fn,importSource,afterSave,edit){return enqueueSave(()=>runMutation(action,fn,importSource,afterSave,edit));}
async function runMutation(action,fn,importSource,afterSave,edit){busy=true;try{if(importSource?.format==='JSON'&&cloudMode&&state.loadedScope){state=await cloud.loadActiveCloud();state.importHistoryDeferred=true;}const before=state;const next=edit?{...state,audit:[...state.audit],reports:state.reports.map(r=>r.id===edit.reportId?{...r,entries:{...r.entries,[edit.id]:{...r.entries[edit.id]}}}:r),projects:state.projects.map(p=>p.id===edit.id?{...p}:p),contractRegistry:state.contractRegistry.map(r=>r.projectId===edit.id?{...r}:r)}:cloneForMutation(state);fn(next);if(next.projects.some(p=>p.category==='UNCATEGORIZED')&&!next.categories.some(c=>c.id==='UNCATEGORIZED'))next.categories.push({id:'UNCATEGORIZED',name:'ยังไม่ระบุหมวดเดิม'});if(!edit)normalizeState(next);validateRegistryRelations(next);validateWorkCodeCatalog(next);if(importSource&&importSource.format!=='JSON'){const delta=workspaceChanges(before,next);if(!Object.keys(delta.collections).length&&!Object.keys(delta.values).length){state=before;afterSave?.();render();return;}}next.audit.unshift({id:uid(),at:new Date().toISOString(),action});next.audit=next.audit.slice(0,2000);if(importSource&&!cloudMode)recordImport(state,next,importSource);if(!cloudMode||!navigator.onLine||outbox.some(j=>j.kind!=='activity')){const delta=workspaceChanges(before,next);if(Object.keys(delta.collections).length||Object.keys(delta.values).length)await saveLocalJob(before,next,delta,action,importSource,edit);state=next;afterSave?.();render();toast('บันทึกบนเครื่องแล้ว — รอส่งฐานข้อมูล');if(navigator.onLine)void flushOutbox();return;}if(cloudMode){const delta=workspaceChanges(before,next);if(!importSource&&!Object.keys(delta.collections).length&&!Object.keys(delta.values).length){afterSave?.();return;}let entryDelta;if(edit){entryDelta={...delta,collections:{...delta.collections}};delete entryDelta.collections.reports;}const result=await (async()=>edit?await cloud.saveEntryCloud(edit.reportId,edit.id,next.reports.find(r=>r.id===edit.reportId).entries[edit.id],entryDelta,state.revision||0,action):importSource?(importSource.format==='JSON'?await cloud.importCloud(next,state.revision||0,importSource):await cloud.importChangesCloud(delta,state.revision||0,importSource)):await cloud.patchCloud(delta,state.revision||0,action))().catch(async e=>{if(!['TypeError','AbortError','TimeoutError'].includes(e.name))throw e;await saveLocalJob(before,next,delta,action,importSource,edit);cloudMode=false;syncError='ยังยืนยันการเชื่อมต่อไม่ได้ งานถูกเก็บรอส่งแล้ว';return {revision:state.revision};});if(result.auditEntry)next.audit=[result.auditEntry,...state.audit].slice(0,2000);if(result.importRun&&Array.isArray(state.importHistory))next.importHistory=[result.importRun,...state.importHistory];if(result.document)Object.assign(next,result.document);next.revision=result.revision;}if(!cloudMode)next.revision=(state.revision||0)+1;if(importSource?.format==='JSON'){delete next.importHistory;next.importHistoryDeferred=true;}try{const cache=await cacheWorkspace(next,cloudMode?undefined:(state.revision||0));storageWarning=cache?.durable===false;}catch(e){if(!cloudMode)throw Error('พื้นที่จัดเก็บเต็ม กรุณาสำรองข้อมูลหรือต่อ Supabase');toast('บันทึกบน Supabase แล้ว แต่สำรองบนอุปกรณ์ไม่สำเร็จ',true);}state=next;lastSavedAt=new Date();if(!importSource&&cloudMode)void logActivity(action,importChanges(before,next));if(importSource)importHistoryPage=1;afterSave?.();if(edit&&view==='weekly'&&selected===edit.reportId)updateWeeklyRowDOM(edit.id);else render();toast(storageWarning&&!cloudMode?'ข้อมูลอยู่ชั่วคราว กรุณาสำรองก่อนปิดหน้านี้':outbox.some(j=>j.kind!=='activity')?'บันทึกบนเครื่องแล้ว — รอส่ง':'บันทึกเรียบร้อย',storageWarning&&!cloudMode);}finally{busy=false;}}
function persistEdits(){try{localStorage.setItem('pn-weekly-pending-edits',JSON.stringify([...editDrafts]));}catch{storageWarning=true;}}
function updateSaveStatus(){const banner=$('#sync-status');if(banner){banner.hidden=!syncError&&!syncing&&!outbox.length&&navigator.onLine;banner.textContent=syncError|| (syncing?'กำลังส่งงานรอคิว…':outbox.length?'บันทึกบนเครื่องแล้ว · รอส่ง '+outbox.length+' รายการ':!navigator.onLine?'ออฟไลน์ · บันทึกงานไว้บนเครื่องได้':'');banner.classList.toggle('warn',!!syncError||!!outbox.length);}const el=$('#save-status');if(!el)return;const failed=[...editDrafts.values()].filter(x=>x.error).length,unsent=[...editDrafts.values()].filter(x=>!x.token).length;el.textContent=failed?`บันทึกไม่สำเร็จ ${failed} ช่อง — ค่าที่กรอกยังอยู่`:scopeLoading?'กำลังโหลดรายงาน…':pendingWrites?`กำลังบันทึก ${pendingWrites} รายการ…`:unsent?'มีค่าที่กำลังแก้ไข ยังไม่ได้บันทึก':!cloudMode&&cloud.config()?'ออฟไลน์ — ค่าที่แก้จะค้างรอส่ง':lastSavedAt&&view!=='projects'?'บันทึกแล้ว '+lastSavedAt.toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok'}):'';el.closest('.save-status-bar')?.toggleAttribute('hidden',!el.textContent&&!failed);$('#retry-edits')?.toggleAttribute('hidden',!failed);$('#discard-edits')?.toggleAttribute('hidden',!failed);if($('#discard-edits'))$('#discard-edits').disabled=pendingWrites>0;const saveBtn=$('#save-weekly-drafts');if(saveBtn){const pendingCount=[...editDrafts.keys()].filter(k=>k.startsWith(selected+'|')).length;saveBtn.disabled=!pendingCount||saveBtn.dataset.loading==='true';const countSpan=saveBtn.querySelector('#draft-count');if(countSpan)countSpan.textContent=pendingCount;}}
function restoreEdits(){for(const tr of $$('tr[data-id]')){const id=tr.dataset.id;let hasDraft=false;const r=report(),e={...(r?.entries?.[id]||{})};for(const input of tr.querySelectorAll('[data-entry]')){const key=selected+'|'+id+'|'+input.dataset.entry,draft=editDrafts.get(key);if(draft){hasDraft=true;if(input.type==='checkbox')input.checked=draft.value;else input.value=draft.value;e[input.dataset.entry]=draft.value;if(draft.error)input.setAttribute('aria-invalid','true');}}if(hasDraft){const st=statusKey(e);tr.className=st==='paid'?'paid':st==='deliver'?'waiting-delivery':st==='pay'?'waiting-payment':'';}}updateSaveStatus();}

let registrySyncRunning=false,registrySyncFailure='';
async function synchronizeReport(id=selected){
 const r=state.reports.find(r=>r.id===id);if(registrySyncRunning||!r||r.id==='EMPTY'||r._unloaded||!reportMatchesScope(state,r,year,funding))return;
 if(state.loadedScope&&(state.loadedScope.year!==year||state.loadedScope.funding!==funding))return;
 const a=reportLinkAudit(state,r,year,funding);if(!a.missing.length){registrySyncFailure='';return;}
 if(a.duplicates.length||a.unresolved.length||a.outside.length){registrySyncFailure='เชื่อมโยงไม่สำเร็จ: พบรายการซ้ำหรืออ้างอิงไม่ครบ กรุณาเปิดไอคอนลิงก์เพื่อตรวจสอบ';return;}
 registrySyncRunning=true;
 try{await mutate('เชื่อมโยงสัญญาเข้ารายงานอัตโนมัติ',s=>{fillMissingReportContracts(s,id,{automatic:true});},{format:'CSV',fileName:'เชื่อมโยงทะเบียนสัญญาอัตโนมัติ'});registrySyncFailure='';}
 catch(e){registrySyncFailure='เชื่อมโยงสัญญาไม่สำเร็จ: '+e.message;}
 finally{registrySyncRunning=false;}
}

async function runEnsureScope(reportId,syncReport){await mutationTail;if(!navigator.onLine&&state.loadedScope&&(state.loadedScope.funding!==funding||state.loadedScope.year!==year)){funding=state.loadedScope.funding;year=state.loadedScope.year;selected=state.loadedScope.reportId;throw Error('ชุดข้อมูลนี้ยังไม่ได้เก็บสำหรับออฟไลน์ กรุณาเปิดขณะมีอินเทอร์เน็ตก่อน');}if(outbox.some(j=>j.kind!=='activity')){if(state.loadedScope&&(state.loadedScope.funding!==funding||state.loadedScope.year!==year)){funding=state.loadedScope.funding;year=state.loadedScope.year;selected=state.loadedScope.reportId;throw Error('มีงานรอส่งในพื้นที่เดิม โปรดส่งหรือสำรองงานก่อนเปลี่ยนชุดข้อมูล');}cloudMode=false;}const target=reportId||(view==='dashboard'?latestScopeReport()?.id:null)||(state.reports.find(r=>r.id===selected&&reportMatchesScope(state,r,year,funding))?.id)||state.reports.find(r=>reportMatchesScope(state,r,year,funding))?.id;const candidate=state.reports.find(r=>r.id===target),needed=candidate?._unloaded||!!(candidate?._storedSnapshot&&Object.keys(candidate.entries||{}).length&&!Object.keys(candidate.snapshots||{}).length);if(needed&&!navigator.onLine){selected=state.loadedScope?.reportId||selected;throw Error('รายงานนี้ยังไม่ได้เก็บข้อมูลครบสำหรับออฟไลน์ กรุณาเปิดขณะมีอินเทอร์เน็ตก่อน');}const different=state.loadedScope&&(state.loadedScope.year!==year||state.loadedScope.funding!==funding);if(cloudMode&&(needed||different||view==='weekly')){const token=++scopeRequest,requestedFunding=funding,requestedYear=year;scopeLoading=true;updateSaveStatus();try{let data;if(needed&&!different&&state.loadedScope){const detail=await (candidate?.locked?loadArchiveRowDeleteDetail(target,state.revision):cloud.loadDetailCloud(target));if(detail?.revision===state.revision&&detail.report)data={...state,reports:state.reports.map(r=>r.id===target?detail.report:r),loadedScope:{...state.loadedScope,reportId:target,previousEntries:detail.previousEntries||{}}};}data||=await loadWorkspace({funding,year,reportId:target});if(token!==scopeRequest||funding!==requestedFunding||year!==requestedYear)return;validateLoadedWorkspace(data);state=data;activeRowsCache=undefined;selected=data.loadedScope?.reportId||target;const cache=await cacheWorkspace(state);storageWarning=cache?.durable===false;}catch(e){if(token===scopeRequest&&state.loadedScope){funding=state.loadedScope.funding;year=state.loadedScope.year;selected=state.loadedScope.reportId;}throw e;}finally{if(token===scopeRequest){scopeLoading=false;updateSaveStatus();}}}if(syncReport&&(['weekly','dashboard'].includes(view)||reportId))await synchronizeReport(target);}

let scopePending;
/** Hydrate the requested scope; read-only consumers can skip automatic membership writes. */
async function ensureScope(reportId,{syncReport=true}={}){
 const key=[funding,year,reportId||'',syncReport].join('|');if(scopePending?.key===key)return scopePending.promise;
 const job={key,promise:runEnsureScope(reportId,syncReport)};scopePending=job;
 try{return await job.promise;}finally{if(scopePending===job)scopePending=undefined;}
}
const previousCache=new WeakMap();
function previousEntry(r,id){let cache=previousCache.get(state);if(!cache){cache=new Map();previousCache.set(state,cache);}if(!cache.has(r.id)){const entries={};for(const x of state.reports.filter(x=>x.id!==r.id&&x.end&&r.start&&x.end<r.start&&(x.funding||'DOH')===(r.funding||'DOH')&&(!x.year||x.year===r.year)).sort((a,b)=>b.end.localeCompare(a.end)))for(const [pid,e]of Object.entries(x.entries))entries[pid]??=e;cache.set(r.id,{...(state.settings.reportBaselines?.[r.id]||{}),...((r.id===state.loadedScope?.reportId?state.loadedScope.previousEntries:state.loadedScope?.latestEntries)||{}),...entries});}const e=cache.get(r.id)[id];return e?{...e,paymentDate:e.paymentDate||parsePaymentDate(e.note)}:undefined;}
let activeRowsCache;const activeRows=()=>activeRowsCache??=rowsFor({...state,activeFunding:funding},report(),year);
function bindCatalogScroll(){const tabs=$('.catalog-tabs');if(!tabs)return;const arrows=$$('[data-catalog-scroll]');const update=()=>{const overflow=tabs.scrollWidth>tabs.clientWidth+2;for(const b of arrows){b.hidden=!overflow;b.disabled=+b.dataset.catalogScroll<0?tabs.scrollLeft<=1:tabs.scrollLeft+tabs.clientWidth>=tabs.scrollWidth-2;}};for(const b of arrows)b.onclick=()=>tabs.scrollBy({left:+b.dataset.catalogScroll*Math.max(160,tabs.clientWidth*.7),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});tabs.addEventListener('scroll',update,{passive:true});tabs.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});requestAnimationFrame(update);}
function exportRoads(rows){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';download('\ufeff'+[['หมายเลขทางหลวง','ตอนควบคุม','ชื่อตอน/โครงการ'],...rows.map(r=>[r.routeNumber,r.controlSection,r.sectionName])].map(r=>r.map(q).join(',')).join('\r\n'),datasetExportStem('ฐานข้อมูลทางหลวง',rows)+'.csv','text/csv;charset=utf-8');}
// Shared search affordance. Dispatch through the existing input/change owners.
function bindClearSearches(root=document){for(const input of root.querySelectorAll('input.search,input[type=search],input[id*="search"],input[list]')){if(input.closest('.search-field,.datalist-field')||input.type==='hidden'||input.disabled||input.readOnly)continue;const isSearch=input.classList.contains('search')||input.type==='search'||/search/i.test(input.id);const wrap=document.createElement('span');wrap.className=isSearch?('search-box search-field'+(input.classList.contains('search')?' search':'')):'datalist-field';input.before(wrap);let kbd=null;if(isSearch){const icon=document.createElement('span');icon.className='search-icon';icon.setAttribute('aria-hidden','true');icon.textContent='⌕';wrap.append(icon);wrap.append(input);kbd=document.createElement('kbd');kbd.className='search-shortcut';kbd.setAttribute('aria-hidden','true');kbd.textContent='/';wrap.append(kbd);}else{wrap.append(input);}const clear=document.createElement('button');clear.type='button';clear.className='search-clear';clear.title=isSearch?'ล้างคำค้น':'ล้างข้อความ';clear.setAttribute('aria-label',clear.title);clear.dataset.clearSearch='true';clear.textContent='×';wrap.append(clear);const update=()=>{const hasVal=Boolean(input.value);clear.hidden=!hasVal;if(kbd)kbd.hidden=hasVal;};input.addEventListener('input',update);input.addEventListener('change',update);input.addEventListener('compositionend',()=>input.dispatchEvent(new Event('input',{bubbles:true})));clear.onpointerdown=e=>e.preventDefault();clear.onclick=()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));if(input.isConnected){input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();update();}else if(input.id)document.getElementById(input.id)?.focus();};update();}}
function mountContractFooter(){const form=$('#contract-form');if(!form)return;const actions=form.querySelector('.dialog-actions');if(!actions)return;const footer=document.createElement('div');footer.className='dialog-footer';for(const button of actions.querySelectorAll('button'))button.setAttribute('form',form.id);const error=form.querySelector(':scope > .form-error');if(error)footer.append(error);footer.append(actions);$('#modal-content').append(footer);}


function alignEditorManagement(root){
 for(const table of root.querySelectorAll('.personnel-edit-table,.segment-edit-table')){
  const head=table.tHead?.rows[0],body=table.tBodies[0];if(!head||!body||table.dataset.managementMounted)continue;table.dataset.managementMounted='true';table.classList.add('operational-table');const h=[...head.cells].find(x=>x.textContent.trim()==='จัดการ');if(h){h.classList.add('management-column');head.append(h);}
  const align=()=>{for(const button of body.querySelectorAll('.row-actions button')){const remove=/ลบ|นำ.*ออก/.test(button.textContent+' '+(button.getAttribute('aria-label')||''))||button.hasAttribute('data-remove-segment')||button.hasAttribute('data-remove-person');const label=button.getAttribute('aria-label')||button.textContent.trim()||(remove?'ลบ':'แก้ไข');button.className='pencil-action'+(remove?' danger-text':'');button.setAttribute('aria-label',label);button.title=label;button.innerHTML=miniIcon(remove?'delete':'edit');}for(const row of body.rows){if(row.cells.length!==head.cells.length)continue;const cell=row.querySelector('.row-actions')?.closest('td');if(cell&&cell!==row.cells[row.cells.length-1]){cell.classList.add('management-column');row.append(cell);}}};align();new MutationObserver(align).observe(body,{childList:true});
 }
}
function mountReadTables(root){alignEditorManagement(root);
 for(const table of root.querySelectorAll('.table-scroll > table')){
  if(table.dataset.tableOwner||table.closest('.report-preview')||table.dataset.readMounted||table.matches('.personnel-edit-table,.segment-edit-table,.ah-ledger-edit-table')||table.classList.contains('import-history-table'))continue;
  table.dataset.readMounted='true';table.classList.add('operational-table');
  const head=table.tHead?.rows[0],body=table.tBodies[0];if(!head||!body)continue;
  const manage=[...head.cells].find(h=>/^(จัดการ|ดำเนินการ)$/.test(h.textContent.trim()));
  if(manage){const index=manage.cellIndex,count=head.cells.length;for(const row of [head,...body.rows])if(row.cells.length===count){const cell=row.cells[index];cell.classList.add('management-column');row.append(cell);}}
  const rows=[...body.rows].filter(r=>r.cells.length===head.cells.length&&!r.querySelector('.empty'));
  const inline=!!table.closest('.contract-dossier')&&table.matches('.record-routes,.personnel-read-table[data-pn-personnel-group="supervision"]');
  const bar=inline?null:document.createElement('div');let pageNo=1,sortIndex=-1,dir=1;if(bar){bar.className='table-density tw-table-toolbar';bar.innerHTML='<label>แสดง <select aria-label="จำนวนแถวต่อหน้า">'+[10,25,50,100].map(n=>'<option>'+n+'</option>').join('')+'</select> แถว</label><button type="button" class="btn" data-read-prev aria-label="หน้าก่อนหน้า">‹</button><span></span><button type="button" class="btn" data-read-next aria-label="หน้าถัดไป">›</button>';table.closest('.table-scroll').before(bar);}
  const paint=()=>{if(inline){for(const row of rows)body.append(row);return;}const size=+bar.querySelector('select').value,max=Math.max(1,Math.ceil(rows.length/size));pageNo=Math.max(1,Math.min(max,pageNo));rows.forEach((row,i)=>{row.style.display=i>=(pageNo-1)*size&&i<pageNo*size?'':'none';body.append(row);});bar.querySelector('span').textContent='หน้า '+pageNo+' / '+max;bar.querySelector('[data-read-prev]').disabled=pageNo===1;bar.querySelector('[data-read-next]').disabled=pageNo===max;};
  if(bar){bar.querySelector('select').onchange=()=>{pageNo=1;paint();};bar.querySelector('[data-read-prev]').onclick=()=>{pageNo--;paint();};bar.querySelector('[data-read-next]').onclick=()=>{pageNo++;paint();};}
  for(const h of head.cells){if(h===manage||h.querySelector('input')||h.colSpan>1||!h.textContent.trim())continue;const index=h.cellIndex,label=h.textContent;h.innerHTML='<button type="button" class="sort-head" aria-label="เรียงตาม'+esc(label)+'">'+esc(label)+svgIcon('sort')+'</button>';h.querySelector('button').onclick=()=>{dir=sortIndex===index?-dir:1;sortIndex=index;rows.sort((a,b)=>compareTableValues(a.cells[index]?.textContent,b.cells[index]?.textContent)*dir);for(const th of head.cells)th.removeAttribute('aria-sort');h.setAttribute('aria-sort',dir===1?'ascending':'descending');pageNo=1;paint();};}paint();
 }
 sizeOperationalColumns(root);
}

function arrangeOperationalControls(){
 if(['dashboard','weekly'].includes(view)){const period=$('#app .period-bar'),actions=$('#app .page-heading > .actions');if(period&&actions){period.classList.add('period-actions-frame');if(view==='dashboard')period.classList.add('dashboard-scope-frame');if(view==='weekly'){actions.querySelector('[data-action=restore]')?.remove();period.querySelector(':scope > .sub')?.remove();}period.append(actions);}if(view==='weekly'){$$('#app .notice').filter(x=>!x.textContent.trim()).forEach(x=>x.remove());}}
 if(view==='catalog'){const top=$('#app .basic-data .table-top');if(top){top.classList.add('catalog-control-stack');const actions=top.querySelector(':scope > .actions');if(actions)top.prepend(actions);}}
}
async function confirmWeeklySelection(ids){
 if(!ids.length)throw Error('เลือกรายการก่อนยืนยัน');
 const id=selected;if(report().locked)throw Error('รายงานนี้ปิดแล้ว');
 const verified=await refreshWeeklyPaidCarry({force:true,paint:true});if(view!=='weekly'||selected!==id)throw Error('รายงานเปลี่ยนไป กรุณาเลือกใหม่');
 const checkedRevision=state.revision,weeklyReport=report();ids=ids.filter(pid=>!verified.has(pid)&&!weeklyInlinePaidLocked(weeklyReport,weeklyReport.entries?.[pid]));if(!ids.length){toast('รายการที่เลือกไม่ต้องยืนยันซ้ำ');return;}
 await mutate('ยืนยันรายการที่เลือก '+ids.length+' รายการ',s=>{const r=s.reports.find(x=>x.id===id);if(!r||r.locked||s.revision!==checkedRevision)throw Error('ข้อมูลรายงานเปลี่ยนไป กรุณาเลือกใหม่');for(const pid of ids){if(!r.entries[pid])throw Error('ไม่พบสัญญาที่เลือก');validateEntry(r.entries[pid]);r.entries[pid].confirmed=true;}});
 if(!outbox.some(job=>job.kind!=='activity')){const current=state.reports.find(r=>r.id===id),count=Object.values(current.entries).filter(e=>e.confirmed).length,total=Object.keys(current.entries).length;modal('ยืนยันรายการสำเร็จ',`<p>ยืนยันแล้ว <strong>${count} / ${total} รายการ</strong></p><p class="notice">รายงานยังเป็นฉบับร่าง กดตรวจสอบและเก็บรายงานเพื่อบันทึกเข้าคลังรายงาน</p><div class="actions"><button type="button" class="btn" data-confirmed-close>กลับไปตรวจรายการ</button><button type="button" class="btn primary" data-confirmed-archive>ตรวจสอบและเก็บรายงาน</button></div>`);$('[data-confirmed-close]').onclick=()=>$('#modal').close();$('[data-confirmed-archive]').onclick=()=>withButtonLock($('[data-confirmed-archive]'),weeklyArchiveDialog,e=>toast(e.message,true));}
}

function finishCommandLayout(){
 const frame=$('#app .weekly-controls'),period=frame?.querySelector('.period-bar'),controls=period?.querySelector('.period-control');
 if(frame&&controls){const week=frame.querySelector('.weekly-period');if(week)controls.append(week);const primary=period.querySelector(':scope>.actions'),menu=frame.querySelector('.weekly-secondary');if(primary&&menu){menu.className='command-menu';menu.querySelector('summary').textContent='จัดการ';const panel=document.createElement('div');panel.className='command-menu-panel';[...menu.children].filter(n=>n.tagName!=='SUMMARY').forEach(n=>panel.append(n));menu.append(panel);primary.append(menu);}}
 for(const menu of $$('#app .command-menu')){menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}});menu.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>menu.open=false));}
}
// Read interaction belongs to the row; editing/selection controls keep their own gestures.
function operationalTable(table){return !!table.tHead&&!!table.tBodies[0]&&!table.closest('.report-preview,.print-report,.p301-paper,.history-paper')&&!table.matches('.main-report,.p301-accessible,.dash-v25-clean-table,.ah-ledger-edit-table');}
function tableLabels(table){const grid=[];for(const [y,row]of [...table.tHead.rows].entries()){grid[y]||=[];let x=0;for(const cell of row.cells){while(grid[y][x]!==undefined)x++;const label=cell.querySelector('input')?'จัดการรายการ':cell.textContent.trim();for(let dy=0;dy<cell.rowSpan;dy++){grid[y+dy]||=[];for(let dx=0;dx<cell.colSpan;dx++)grid[y+dy][x+dx]=label;}x+=cell.colSpan;}}return grid.at(-1)||[];}
function cellReadValue(cell){const copy=cell.cloneNode(true);copy.querySelectorAll('[data-row-details],.row-actions,.actions').forEach(el=>el.remove());copy.querySelectorAll('button').forEach(button=>{const span=document.createElement('span');span.textContent=button.textContent.trim();button.replaceWith(span);});const controls=[...copy.querySelectorAll('input,textarea,select')];for(const input of controls){const original=cell.querySelectorAll('input,textarea,select')[controls.indexOf(input)],span=document.createElement('span');span.textContent=original.type==='checkbox'?(original.checked?'เลือกแล้ว':'ยังไม่เลือก'):original.tagName==='SELECT'?original.selectedOptions[0]?.textContent||'':original.value;input.replaceWith(span);}return copy.textContent.trim()||'ยังไม่ระบุ';}
function rowIdentityCell(table,row){const cells=[...row.cells].filter(c=>!c.querySelector('[data-row-selector]')&&!c.classList.contains('management-column')),labels=tableLabels(table),owner=table.dataset.tableOwner;const preferred=owner==='assetHistory'?/^รายการ$/:owner==='registry'||owner==='p301'?/เลขสัญญา/:table.matches('.personnel-edit-table,.personnel-read-table')?/ชื่อ[–-]สกุล/:table.matches('.segment-edit-table,.record-routes')?/^ทางหลวง$/:null;return (preferred&&cells.find(c=>preferred.test(labels[c.cellIndex])))||cells[0];}
function rowReadFacts(table,row){const labels=tableLabels(table);return [...row.cells].filter(c=>!c.querySelector('[data-row-selector]')&&!c.matches('.management-column,.archive-open')&&!/^(จัดการ|ดำเนินการ)$/.test(labels[c.cellIndex])).map(c=>[labels[c.cellIndex]||'ข้อมูล',cellReadValue(c)]);}
function rowFactsHTML(facts){return '<dl class="record-facts">'+facts.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value===null||value===undefined||value===''?'ยังไม่ระบุ':value)+'</dd></div>').join('')+'</dl>';}
let archiveRowDeleteProbe;
/**
 * Reuse report hydration for the same configuration, report and revision.
 * @param {string} reportId Selected archive report.
 * @param {number} revision Current workspace revision.
 * @returns {Promise<unknown>} Detail response from the existing read RPC.
 */
function loadArchiveRowDeleteDetail(reportId,revision){
 const config=cloud.config(),current=archiveRowDeleteProbe;
 if(current?.reportId===reportId&&current.revision===revision&&current.config===config)return current.promise;
 const promise=cloud.loadDetailCloud(reportId).catch(error=>{
  if(archiveRowDeleteProbe?.promise===promise)archiveRowDeleteProbe=undefined;
  throw error;
 });
 archiveRowDeleteProbe={reportId,revision,config,promise};
 return promise;
}
/**
 * Check the selected UI scope and refuse to race local writes or pending edits.
 * @param {string} reportId Selected archive report.
 * @param {string} entryId Existing row identifier.
 * @param {number} revision Expected workspace revision.
 * @returns {boolean} Whether the current UI can still submit that exact command.
 */
function archiveRowDeleteContext(reportId,entryId,revision){
 const r=report();
 return navigator.onLine&&cloudMode&&view==='weekly'&&selected===reportId&&r.id===reportId&&r.locked===true
    &&state.revision===revision&&Object.hasOwn(r.entries||{},entryId)&&!busy&&!pendingWrites&&!scopePending&&!editDrafts.size
    &&!outbox.some(job=>job.kind!=='activity');
}
/**
 * Reread the same archive after an attempt and verify persisted removal before reporting success.
 * @param {object} target Reviewed archive row and revision.
 * @param {object|null} receipt Versioned RPC response, if obtained.
 * @param {Error|null} error Failed or ambiguous attempt, if any.
 * @param {HTMLDialogElement} dialog Originating detail dialog.
 * @param {HTMLTableRowElement} row Originating table row.
 * @returns {Promise<void>} Refreshes authorized scope and restores focus without replaying the mutation.
 */
async function finishArchiveRowDelete(target,receipt,error,dialog,row){
 if(view!=='weekly'||selected!==target.reportId)return;
 const next=row.nextElementSibling?.dataset.id||row.previousElementSibling?.dataset.id;
 const acknowledged=archiveRowDeletionAcknowledged(receipt,target);
 let verified=false;
 try{
  if(!navigator.onLine||!cloudMode)throw Error('ไม่สามารถโหลดผลการลบ กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วโหลดรายงานใหม่');
  archiveRowDeleteProbe=null;
  await ensureScope(target.reportId,{syncReport:false});
  if(view!=='weekly'||selected!==target.reportId)return;
  const updated=report();
  verified=acknowledged&&state.revision>=receipt.archiveRowDeletion.revision&&updated.id===target.reportId
    &&updated.locked===true&&!updated._unloaded&&!Object.hasOwn(updated.entries||{},target.entryId)
    &&Array.isArray(updated._archiveRemovedEntryIds)&&updated._archiveRemovedEntryIds.includes(target.entryId);
 }catch(e){error||=e;}
 if(view!=='weekly'||selected!==target.reportId)return;
 if(dialog.open)dialog.close();
 render();
 requestAnimationFrame(()=>{
  const tableRows=$$('#app .weekly-table tr[data-id]'),id=verified?next:target.entryId;
  const candidate=tableRows.find(x=>x.dataset.id===id&&x.getClientRects().length)
    ||$$('#app .pn-archived-open').find(x=>x.getClientRects().length)||$('#report-select');
  candidate?.focus({preventScroll:true});
 });
 if(verified)toast('ลบรายการออกจากรายงานนี้แล้ว');
 else toast(error?.message||'ยังยืนยันผลการลบไม่ได้ ตรวจรายงานล่าสุดก่อนลองใหม่',true);
}
/**
 * Bind a permanent single-row action only on a verified current locked detail.
 * @param {HTMLDialogElement} dialog Active detail dialog.
 * @param {HTMLTableRowElement} row Originating archived row.
 * @param {HTMLButtonElement} disabledDelete Initially unavailable action.
 * @param {string} reportId Current archived report.
 * @param {string} entryId Frozen entry id.
 * @param {number} revision Current workspace revision.
 * @returns {Promise<void>} Leaves the action inactive if scope, capability or receipt checks fail.
 */
async function bindArchiveRowDelete(dialog,row,disabledDelete,reportId,entryId,revision){
 if(!disabledDelete?.disabled||!archiveRowDeleteContext(reportId,entryId,revision))return;
 let detail;
 try{detail=await loadArchiveRowDeleteDetail(reportId,revision);}catch{return;}
 const target=verifiedArchiveRowDeletion(detail,reportId,entryId,revision);
 if(!target||!dialog.open||!disabledDelete.isConnected||!archiveRowDeleteContext(reportId,entryId,revision))return;
 const launch=document.createElement('button');
 launch.type='button';launch.className='btn pn-icon-action danger';launch.dataset.archiveRowDelete='';launch.dataset.pnIconAction='delete';
 launch.setAttribute('aria-label','ลบออกจากรายงานนี้');launch.title='ลบออกจากรายงานนี้';launch.innerHTML=miniIcon('delete');
 disabledDelete.replaceWith(launch);
 const limits=dialog.querySelector('#row-detail-limits');
 if(limits)limits.textContent='ลบได้เฉพาะรายการในรายงานนี้ ไม่ลบสัญญาจากทะเบียน';
 let waiting=false;
 launch.onclick=async()=>{
  if(waiting)return;
  if(!archiveRowDeleteContext(reportId,entryId,revision))return toast('รายงานเปลี่ยนแล้ว กรุณาเปิดรายละเอียดจากข้อมูลล่าสุด',true);
  const headerClose=dialog.querySelector('[data-close]');waiting=true;
  try{
   const message='<p>รายงาน <strong>'+esc(target.title)+'</strong> · เลขสัญญา <strong>'+esc(target.contract)+'</strong> · ช่วงรายงาน '+esc(archiveDateRange(target.start,target.end))+'</p><p>ลบเฉพาะรายการนี้จากรายงานที่เลือก ไม่ลบสัญญาจากทะเบียนหรือแก้ไขสัปดาห์อื่น</p>';
   if(!await askActionConfirmation(dialog,{kind:'archive-delete',title:'ยืนยันการลบรายการ',message,confirmText:'ยืนยันลบ',danger:true,opener:launch}))return;
   if(!dialog.open||!archiveRowDeleteContext(reportId,entryId,revision))return toast('รายงานเปลี่ยนแล้ว กรุณาเปิดรายละเอียดจากข้อมูลล่าสุด',true);
   launch.disabled=true;launch.setAttribute('aria-busy','true');if(headerClose)headerClose.disabled=true;
   let receipt,error;try{receipt=await cloud.amendCloud(reportId,{'$archive-row-delete-v1':{entryId}},revision);}catch(e){error=e;}
   await finishArchiveRowDelete(target,receipt,error,dialog,row);
  }finally{waiting=false;if(headerClose)headerClose.disabled=false;}
 };
}
function rowDetailDialog(table,row){
 const owner=table.dataset.tableOwner,id=row.dataset.registryRow||row.dataset.selectId||row.dataset.id,dialog=$('#modal'),parent=dialog.open?{nodes:[...$('#modal-content').childNodes],width:dialog.style.width,focus:document.activeElement,scroll:$('#modal .dialog-body')?.scrollTop||0}:null;
 if(owner==='registry'){registryDetailDialog(id);return;}
 const highwayLedger=['highways-routes','highways-sections','highways-row'].includes(owner);
 const addHighwayRow=owner==='highways-row'?(!highwayState.isSyntheticFallback?()=>{
  const target=(highwayState.rowSegments??[]).find(r=>String(r.id)===row.dataset.hwSelectRow);
  openPnPublicCsvDialog({rowEntry:true,sectionId:target?.sectionId??target?.section_id});
 }:null):highwayLedger
  ? (owner==='highways-routes'?openHighwayRouteDialog:openHighwaySectionDialog):null;
 const contractDates=owner==='weekly'?row.querySelector('[data-contract-dates]:not(:disabled)'):null;
 const assetActions=owner==='p301'?[
  ['preview',row.querySelector('[data-p301-preview]')],['export',row.querySelector('[data-p301-export]')],['rule',row.querySelector('[data-p301-rule]')]
 ].filter(([,button])=>button):[];
 const assetDetailCommands=assetActions.length?'<section class="record-section"><h3>เอกสารและรหัสงาน พ.3-01</h3><div class="actions">'+assetActions.map(([key,button])=>'<button type="button" class="btn pn-management-action" data-asset-detail-action="'+key+'" '+(button.disabled?'disabled':'')+'>'+miniIcon({preview:'eye',export:'export',rule:'open'}[key])+'<span>'+esc(key==='rule'?'ดูข้อมูลรหัสงาน':button.textContent.trim())+'</span></button>').join('')+'</div></section>':'';

 const facts=rowReadFacts(table,row),title=table.caption?.textContent.trim()||table.closest('section')?.querySelector('h2,h3')?.textContent.trim()||names[view]||'รายการ',buttons=[...row.querySelectorAll('button:not([data-row-details])')];
 let edit=buttons.find(b=>b.matches('[data-catalog-edit],[data-registry-edit],[data-road-edit],[data-edit-road-master],[data-edit-segment],[data-edit-person],[data-open-route-editor],[data-p301-edit],[data-edit]')),
 remove=buttons.find(b=>b.matches('[data-catalog-delete],[data-registry-delete],[data-road-delete],[data-delete-road-master],[data-remove-segment],[data-remove-person],[data-request-route-delete],[data-hw-remove-row],[data-hw-toggle-active$=":false"]')),
 open=buttons.find(b=>b.matches('[data-open-report],[data-history-contract]')),extra='',editAction=edit?()=>edit.click():null,deleteAction=remove?()=>remove.click():null,editReason='รายการอ้างอิงนี้แก้ไขผ่านข้อมูลต้นทาง',deleteReason='รายการอ้างอิงและประวัติไม่สามารถลบจากหน้ารายละเอียดนี้';
 if(highwayLedger){editReason='คำสั่งแก้ไขยังใช้ไม่ได้สำหรับรายการนี้';deleteReason='คำสั่งลบหรือปิดใช้งานยังใช้ไม่ได้สำหรับรายการนี้';}
 const reg=['weekly','projects','expired','p301'].includes(owner)?findRegistryRecord(id):owner==='assetHistory'?historyPayload?.contractRegistry?.find(r=>r.id===id):null;
 if(reg){
  extra=(owner==='projects'?'<section class="record-section"><h3>ทะเบียนสัญญาปัจจุบัน</h3><p class="hint">ข้อมูลด้านบนอ้างอิงรายงานที่เลือก ส่วนนี้แสดงข้อมูลทะเบียนล่าสุด</p>':'')+registryDetailHTML(state,reg)+(owner==='projects'?'</section>':'');
  if(owner==='weekly') {extra='';editAction=()=>amendDialog(id);deleteAction=null;deleteReason='สัญญาเชื่อมจากทะเบียนอัตโนมัติ หากต้องการนำออกให้ลบที่ทะเบียนสัญญา ประวัติรายงานเดิมยังคงอยู่';}
  else {editAction=()=>registryRowAction(reg,owner==='p301'?'p301':'edit').catch(e=>toast(e.message,true));deleteAction=()=>registryRowAction(reg,'delete').catch(e=>toast(e.message,true));}
 }
 if(owner==='weekly'){
  const r=report(),project=projectAt(state,r,id),entry=r.entries?.[id];editAction=()=>amendDialog(id);deleteAction=null;deleteReason='สัญญาเชื่อมจากทะเบียนอัตโนมัติ หากต้องการนำออกให้ลบที่ทะเบียนสัญญา ประวัติรายงานเดิมยังคงอยู่';
  extra='<section class="record-section"><h3>ข้อมูลของสัปดาห์ที่เลือก</h3>'+rowFactsHTML([['รายงาน',weekLabel(r)],['ช่วงวันที่',archiveDateRange(r.start,r.end)],['เลขสัญญา',project?.contract],['ชื่องาน',project?.title],['ผู้รับจ้าง',project?.contractor],['ผู้ควบคุมงาน',project?.supervisor],['แผนสะสม (%)',entry?.plan],['ผลงานรายสัปดาห์ (%)',entry?.weekly],['ผลงานสะสม (%)',entry?.actual],['วันส่งมอบงาน',entry?.deliveryDate?fmt(entry.deliveryDate):'ยังไม่ระบุ'],['วันตรวจรับงาน',entry?.acceptanceDate?fmt(entry.acceptanceDate):'ยังไม่ระบุ'],['วันที่เบิกจ่าย',entry?.paymentDate?fmt(entry.paymentDate):'ยังไม่ระบุ'],['การยืนยัน',entry?.confirmed?'ยืนยันแล้ว':'ยังไม่ยืนยัน'],['หมายเหตุ',entry?.note]])+'</section>';
 }
 if(owner==='catalog'){
  const tab=$('[data-catalog-tab].active')?.dataset.catalogTab,item=tab==='roadSections'?selectSyncedRoadCatalogRows(highwayState.registryData).find(x=>String(x.id)===id):state[tab]?.find?.(x=>String(x.id)===id);
  if(item){const extraFacts=[...(item.aliases?.length?[['ชื่อที่ใช้แทนกัน',item.aliases.join('\n')]]:[]),...(item.personRoles?.length?[['กลุ่มบุคลากร',item.personRoles.map(r=>r==='inspection'?'คณะกรรมการตรวจรับพัสดุ':'ผู้ควบคุมงาน').join(' / ')]]:[]),...(tab==='roadSections'?[['เจ้าของโครงข่าย',item.networkOwnerCode],['ช่วง กม.',item.kmRangeLabel],['จังหวัด',item.provinceName],['รหัสแขวง',item.districtCode],['ทิศอ้างอิง กม.',item.kmDirectionStatus]].filter(([,v])=>v):[]),...(item.note?[['หมายเหตุ',item.note]]:[])];if(extraFacts.length)extra='<section class="record-section"><h3>ข้อมูลเพิ่มเติม</h3>'+rowFactsHTML(extraFacts)+'</section>';}
 }
 if(owner==='archive'){editAction=()=>{if(open)open.click();};deleteAction=()=>deleteSelection(table.dataset.selectionKey,[id]);extra='<p class="hint">เปิดรายงานเพื่อแก้ไขข้อมูลด้วยขั้นตอนเดิม ประวัติสัญญาและการแก้ไขยังคงอยู่</p>';}
 if(owner==='quality'){editAction=()=>buttons.find(b=>!b.hasAttribute('data-quality-review'))?.click();editReason='เปิดรายการที่เกี่ยวข้องเพื่อตรวจแก้ข้อมูล';}
 if(!editAction){const button=buttons.find(b=>/แก้ไข|ผูกบัญชี/.test(b.textContent+' '+(b.getAttribute('aria-label')||'')));if(button){editAction=()=>button.click();if(/ผูกบัญชี/.test(button.textContent))extra+='<p class="hint">ปุ่มแก้ไขใช้ปรับความสัมพันธ์บัญชีงบประมาณ ไม่เปลี่ยนรหัสและชื่องานต้นทาง</p>';}}
 // Detach rather than serialize the parent: unsaved values, handlers and child editor state survive.
 if(parent)for(const node of parent.nodes)node.remove();
 /** @returns {string} Weekly action markup using the existing action handlers and permissions below. */
 const archiveIcons=owner==='weekly'&&report().locked;
 const weeklyActionBar=()=>{
  const reportIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 3v4m6-4v4M8 11h8m-8 4h5"/></svg>';
  /**
   * @param {string} key Existing handler suffix.
   * @param {string} label Visible and accessible action name.
   * @param {string} d Trusted inline icon markup.
   * @param {string} [tone] Design variant.
   * @param {boolean} [enabled] Whether the existing action is allowed.
   * @returns {string}
   */
  const btn=(key,label,d,tone='',enabled=true)=>`<button type="button" class="btn ${archiveIcons?'pn-icon-action':'pn-dialog-action'} ${tone}" ${archiveIcons?'data-pn-icon-action="'+key+'"':''} data-row-detail-${key} aria-label="${label}" title="${label}" ${enabled?'':'disabled aria-describedby="row-detail-limits"'}>${d||(archiveIcons?miniIcon('close'):'')}${archiveIcons?'':'<span>'+label+'</span>'}</button>`;
  return `<div class="dialog-actions record-actions pn-weekly-detail-actions" role="group" aria-label="คำสั่งรายละเอียดรายสัปดาห์">${btn('close','ปิดหน้าต่าง','','pn-weekly-close-text')}<div class="pn-dialog-main-actions">${open?btn('open','เปิดรายงาน',reportIcon):''}${btn('delete','ลบ',miniIcon('delete'),'danger',!!deleteAction)}${btn('edit','แก้ไข',miniIcon('edit'),'primary',!!editAction)}</div></div>`;
 };
 modal('รายละเอียด · '+title,`<article class="row-detail"${owner==='archive'?' data-archive-row-detail':''}><header class="record-overview"><h3 class="record-title">${esc(facts[0]?.[1]||'รายละเอียดรายการ')}</h3></header><section class="record-section">${rowFactsHTML(facts)}</section>${extra}${assetDetailCommands}${contractDates?'<section class="record-section"><button type="button" class="btn" data-row-detail-dates>'+esc(contractDates.getAttribute('aria-label')||'บันทึกวันที่ส่งมอบ ตรวจรับ และเบิกจ่าย')+'</button></section>':''}<p class="hint" id="row-detail-limits">${!editAction?esc(editReason)+' · ':''}${!deleteAction?esc(deleteReason):''}</p>${owner==='weekly'?weeklyActionBar():`<div class="dialog-actions record-actions">${addHighwayRow?'<button type="button" class="btn" data-hw-popup-add>เพิ่มรายการ</button>':highwayLedger?'<button type="button" class="btn" disabled aria-describedby="row-detail-limits">เพิ่มรายการ</button>':''}<button type="button" class="btn danger" ${'data-row-detail-delete'} ${deleteAction?'':'disabled aria-describedby="row-detail-limits"'}>${['highways-routes','highways-sections','highways-search'].includes(owner)?'ปิดใช้งาน':'ลบ'}</button><button type="button" class="btn" data-row-detail-close>ปิด</button>${open?'<button type="button" class="btn" data-row-detail-open>เปิดรายงาน</button>':''}<button type="button" class="btn primary" ${'data-row-detail-edit'} ${editAction?'':'disabled aria-describedby="row-detail-limits"'}>แก้ไข</button></div>`}</article>`);
 dialog.style.width='1040px';$('#modal .row-detail').querySelectorAll('[data-toggle-detail-tools],[data-manage-people],[data-detail-tools]').forEach(el=>el.remove());
 const back=()=>{if(parent){$('#modal-content').replaceChildren(...parent.nodes);dialog.style.width=parent.width;const body=$('#modal .dialog-body');if(body)body.scrollTop=parent.scroll;parent.focus?.focus({preventScroll:true});}else dialog.close();};
 const topClose=$('#modal [data-close]');
 if(owner==='weekly'){
  if(archiveIcons){topClose.innerHTML=miniIcon('close');topClose.classList.add('btn','pn-icon-action');topClose.dataset.pnIconAction='close';}
  else{topClose.textContent='ปิดหน้าต่าง';topClose.classList.add('pn-weekly-head-close');}
  topClose.setAttribute('aria-label','ปิดหน้าต่าง');
 }
 $('[data-row-detail-close]').onclick=back;topClose.onclick=back;
 const editBtn=$('[data-row-detail-edit]'),deleteBtn=$('[data-row-detail-delete]'),addBtn=$('[data-hw-popup-add]');
 if(editBtn)editBtn.onclick=()=>{back();editAction?.();};
 if(deleteBtn)deleteBtn.onclick=()=>{back();deleteAction?.();};
 if(owner==='weekly'&&report().locked&&deleteBtn?.disabled){
  void bindArchiveRowDelete(dialog,row,deleteBtn,report().id,id,state.revision);
 }
 if(addBtn)addBtn.onclick=()=>{back();addHighwayRow?.();};
 const detailsDates=$('[data-row-detail-dates]');if(detailsDates)detailsDates.onclick=()=>{back();contractDates?.click();};
 for(const [key,button] of assetActions){
  const action=$(`[data-asset-detail-action="${key}"]`);
  if(action&&!button.disabled)action.onclick=()=>{back();button.click();};
 }

 if(open)$('[data-row-detail-open]').onclick=()=>{back();open.click();};
}
async function registryRowAction(record,action){if(record.funding!==funding||record.year!==year||!findRegistryRecord(record.id)){funding=record.funding;year=record.year;await ensureScope();view='projects';render();}if(action==='delete')registryDelete(record.id);else if(action==='p301')p301EditDialog(record.id);else registryEditDialog(record.id);}
function mountRowDetails(root=document){
 for(const table of root.querySelectorAll('#app table,#modal table')){if(!operationalTable(table)||table.hasAttribute('data-own-row-details'))continue;for(const row of table.tBodies[0].rows){
  if((row.dataset.rowDetailMounted&&row.querySelector('[data-row-details]'))||row.cells.length<2||[...row.cells].some(c=>c.colSpan>1)||row.querySelector('.empty')||row.matches('.source-group,[data-person-editor],[data-segment-editor-for]'))continue;
  row.dataset.rowDetailMounted='true';row.tabIndex=0;row.title='ดับเบิลคลิกเพื่อดูรายละเอียด';
  const show=()=>rowDetailDialog(table,row);row.ondblclick=e=>{if(e.target.closest('button,a,input,textarea,select,label,[contenteditable=true],[data-inline-name]'))return;e.preventDefault();show();};row.onkeydown=e=>{if(e.target===row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();show();}};
  const identity=rowIdentityCell(table,row);if(!identity)continue;
  const button=document.createElement('button');button.type='button';button.className='btn row-details-button pn-management-action';button.dataset.rowDetails='';button.textContent='ดูรายละเอียด';button.insertAdjacentHTML('afterbegin',miniIcon('eye'));button.setAttribute('aria-label','ดูรายละเอียด '+cellReadValue(identity).slice(0,150));button.onclick=e=>{e.stopPropagation();show();};
  const weeklyActions=row.querySelector('[data-weekly-row-actions]');
  if(weeklyActions){
   const r=report(),entry=r.entries?.[row.dataset.id],paid=weeklyInlinePaidLocked(r,entry);
   button.className='btn pn-icon-action';button.dataset.pnIconAction='detail';
   button.title=button.getAttribute('aria-label');button.innerHTML=miniIcon('eye');
   weeklyActions.replaceChildren(button);
   weeklyActions.insertAdjacentHTML('beforeend',renderIconAction('edit','data-weekly-manage-edit',row.dataset.id,{label:paid?'รายการเบิกจ่ายแล้วไม่แก้จากหน้านี้':'แก้ไขผลงานรายสัปดาห์',disabled:paid})+
    renderIconAction('delete','data-weekly-manage-delete',row.dataset.id,{label:paid?'รายการเบิกจ่ายแล้วไม่ลบจากหน้านี้':'ลบรายการออกจากรายงานสัปดาห์นี้'}));
   const edit=weeklyActions.querySelector('[data-weekly-manage-edit]');
   const remove=weeklyActions.querySelector('[data-weekly-manage-delete]');edit.disabled=remove.disabled=paid;
   edit.onclick=()=>{const current=report();if(current.id===r.id&&!current.locked&&current.entries?.[row.dataset.id]&&!weeklyInlinePaidLocked(current,current.entries[row.dataset.id]))amendDialog(row.dataset.id);};
   remove.onclick=()=>{const current=report();if(current.id===r.id&&!current.locked&&current.entries?.[row.dataset.id]&&!weeklyInlinePaidLocked(current,current.entries[row.dataset.id]))void deleteSelection(table.dataset.selectionKey,[row.dataset.id]);};
   continue;
  }
  const owner=table.dataset.tableOwner,actions=['highways-routes','highways-sections','highways-row'].includes(owner)?row.querySelector('.row-actions'):null;
  if(actions){button.className='btn pn-icon-action';button.dataset.pnIconAction='detail';button.title=button.getAttribute('aria-label');button.innerHTML=miniIcon('eye');actions.classList.add('hw-pav-actions');const mapButton=actions.querySelector('[data-hw-map-row],[data-hw-map-section]');if(mapButton)mapButton.after(button);else actions.prepend(button);}
  else (identity.querySelector(':scope>.mobile-cell-value')||identity).append(button);
 }}
}

const archivedCardViewport=matchMedia('(max-width:640px)'),archivedCardSource=new WeakMap();
/* Presentation only: use the rendered real row and its existing detail action. */
function syncWeeklyArchivedCards(){
 const table=$('#app .weekly-table'),wrap=table?.closest('.table-scroll');
 if(!wrap)return;
 const [old,...duplicates]=wrap.parentElement.querySelectorAll(':scope > .pn-archived-cards');
 duplicates.forEach(list=>list.remove());
 const eligible=view==='weekly'&&archivedCardViewport.matches&&report().locked&&!weeklyBatchModeActive()&&!table.classList.contains('selection-active');
 const rows=eligible?[...table.tBodies[0]?.rows||[]].filter(row=>row.querySelector('[data-row-details]')):[];
 if(!rows.length){
  old?.remove();wrap.classList.remove('pn-archived-original');return;
 }
 const key=rows.map(row=>row.dataset.id).join('|');
 if(old&&archivedCardSource.get(old)===table&&old.dataset.rows===key)return;
 const make=(tag,name,text)=>{
  const e=document.createElement(tag);if(name)e.className=name;if(text!==undefined)e.textContent=text;return e;
 };
 const value=(row,selector)=>row.querySelector(selector)?.textContent.trim()||'';
 const number=new Intl.NumberFormat('th-TH',{maximumFractionDigits:2});
 const list=make('section','pn-archived-cards');list.setAttribute('aria-label','รายการรายงานสัปดาห์');
 archivedCardSource.set(list,table);list.dataset.rows=key;
 for(const row of rows){
  const show=row.querySelector('[data-row-details]');
  const card=make('article','pn-archived-card'),head=make('div','pn-archived-card-head'),identity=make('div','pn-archived-identity');
  const contract=value(row,'.record-card-identity .contract-link,.record-card-identity .code')||(row.querySelector('.record-card-identity')?cellReadValue(row.querySelector('.record-card-identity')):'')||'';
  const contractAction=row.querySelector('[data-linked-contract]');
  const badge=make(contractAction?'button':'span','pn-archived-contract',contract);
  if(contractAction){badge.type='button';badge.onclick=()=>contractAction.click();badge.setAttribute('aria-label','เปิดรายละเอียดสัญญา '+contract);}
  identity.append(badge);
  const expired=value(row,'.weekly-name-line .pill.warn,.pill.warn');
  if(expired)identity.append(make('span','pill warn pn-weekly-contract-expired',expired));
  const details=make('button','btn pn-archived-open pn-management-action','ดูรายละเอียด');details.insertAdjacentHTML('afterbegin',miniIcon('eye'));
  details.type='button';details.setAttribute('aria-label','ดูรายละเอียด '+contract);details.onclick=()=>{details.focus({preventScroll:true});show.click();};
  head.append(identity,details);
  const names=make('div','pn-archived-people');
  for(const [kind,label] of [['contractor','ผู้รับจ้าง'],['supervisor','ผู้ควบคุมงาน']]){
   const line=make('div','pn-archived-person');
   line.innerHTML=renderWeeklyPersonPrefix(kind,label);
   line.append(make('span','',value(row,'[data-name-kind="'+kind+'"]')||'ไม่ระบุ'));
   names.append(line);
  }
  const metrics=make('dl','pn-archived-metrics');
  for(const [key,label] of [['plan','แผนสะสม %'],['weekly','ผลสัปดาห์ %'],['actual','ผลสะสม']]){
   const metric=make('div','pn-archived-metric');
   const control=row.querySelector('[data-entry="'+key+'"]');
   const raw=control?.value||control?.textContent.trim()||'';
   const n=Number(raw.replace(/[% ,]/g,''));
   metric.append(make('dt','',label),make('dd','',raw&&Number.isFinite(n)?number.format(n)+'%':'—'));
   metrics.append(metric);
  }
  card.append(head,make('h3','pn-archived-title',value(row,'[data-name-kind="title"]')||'ไม่ระบุชื่องาน'),names,metrics);
  list.append(card);
 }
 if(old)old.replaceWith(list);else wrap.after(list);
 wrap.classList.add('pn-archived-original');
}
archivedCardViewport.addEventListener('change',syncWeeklyArchivedCards);
const assetCardSource=new WeakMap();
function syncAssetPreviewCards(){
 const table=$('#app .p301-table'),wrap=table?.closest('.table-scroll');
 if(!wrap)return;
 const [old,...duplicates]=wrap.parentElement.querySelectorAll(':scope > .pn-asset-preview-cards');
 duplicates.forEach(list=>list.remove());
 const rows=view==='p301'&&archivedCardViewport.matches&&!table.classList.contains('selection-active')
  ?[...table.tBodies[0]?.rows||[]].filter(row=>row.querySelector('[data-row-details]')):[];
 if(!rows.length){old?.remove();wrap.classList.remove('pn-archived-original');return;}
 const key=rows.map(row=>row.dataset.selectId).join('|');
 if(old&&assetCardSource.get(old)===table&&old.dataset.rows===key)return;
 const make=(tag,name,text)=>{const e=document.createElement(tag);if(name)e.className=name;if(text!==undefined)e.textContent=text;return e;};
 const lookup=(row,label)=>[...row.cells].find(c=>c.dataset.label===label);
 const read=e=>e?.textContent.trim()||'';
 const list=make('section','pn-archived-cards pn-asset-preview-cards');
 list.setAttribute('aria-label','รายการทรัพย์สิน');assetCardSource.set(list,table);list.dataset.rows=key;
 for(const row of rows){
  const original=row.querySelector('[data-row-details]');
  const id=read(row.querySelector('.contract-link')),job=read(row.querySelector('.p301-job strong'));
  const status=lookup(row,'สถานะ พ.3-01'),value=lookup(row,'มูลค่าทรัพย์สิน')?.querySelector('.mobile-cell-value');
  const cost=read(value?.querySelector('.p301-no-cost'))||[...value?.childNodes||[]].filter(node=>node.nodeType===3).map(read).join(' ').trim()||'ยังไม่ระบุ';
  const warning=read(status?.querySelector('small'));
  const card=make('article','pn-archived-card'),head=make('div','pn-archived-card-head');
  const details=make('button','btn pn-archived-open pn-management-action','ดูรายละเอียด');details.insertAdjacentHTML('afterbegin',miniIcon('eye'));details.type='button';
  details.setAttribute('aria-label','ดูรายละเอียด '+id);details.onclick=()=>original.click();
  head.append(make('span','pn-archived-contract',id),details);
  const name=make('h3','pn-archived-title',job),caption=make('span','pn-archived-status',read(status?.querySelector('.pill')));
  const metrics=make('dl','pn-archived-metrics pn-asset-preview-metrics'),metric=make('div','pn-archived-metric');
  metric.append(make('dt','','มูลค่าทรัพย์สิน'),make('dd','',cost));metrics.append(metric);
  card.append(head,name,caption,metrics);
  if(warning){const more=make('details','pn-asset-preview-reason');more.append(make('summary','','เหตุที่ยังไม่พร้อม'),make('p','',warning));card.append(more);}
  list.append(card);
 }
 if(old)old.replaceWith(list);else wrap.after(list);
 wrap.classList.add('pn-archived-original');
}
archivedCardViewport.addEventListener('change',syncAssetPreviewCards);


function mountResponsiveRows(root=document){
 for(const table of root.querySelectorAll('#app table,#modal table')){
  if(!operationalTable(table)||table.classList.contains('dash-v25-clean-table'))continue;const labels=tableLabels(table);if(labels.length<=3)continue;table.classList.add('mobile-records');
  for(const row of table.tBodies[0].rows){if([...row.cells].some(c=>c.colSpan>1))continue;const identity=rowIdentityCell(table,row);
   for(const cell of row.cells){cell.dataset.label=labels[cell.cellIndex]||'ข้อมูล';if(cell.querySelector('[data-row-selector]'))cell.classList.add('record-card-selection');else if(cell.classList.contains('management-column'))cell.classList.add('record-card-actions');else if(cell===identity)cell.classList.add('record-card-identity');if(/สถานะ/.test(cell.dataset.label))cell.classList.add('record-card-status');
    if(!cell.querySelector(':scope>.mobile-cell-value')){const value=document.createElement('div');value.className='mobile-cell-value';while(cell.firstChild)value.append(cell.firstChild);cell.append(value);}
   }
  }
 }
 mountMobileInputs();mountRowDetails();syncWeeklyArchivedCards();syncAssetPreviewCards();
}

function mountMobileInputs(){for(const input of $$('#app input,#modal input,#app select,#modal select,#app textarea,#modal textarea')){
 if(['hidden','file','checkbox','radio','color','button','submit','reset'].includes(input.type))continue;
 const key=input.name||input.id||'',search=input.type==='search'||input.classList.contains('search')||/search/i.test(input.id),integer=/^(year|duration|days|usefulLifeYears|unitCount|historyYear|ordinal)$/.test(key)||/_(ordinal|routeNumber|controlSection)$/.test(key)||/^(routeNumber|controlSection)$/.test(key)||input.classList.contains('cur-year'),decimal=input.type==='number'||/^(plan|weekly|actual|contractValue|actualCost|quantity|depreciationRate)$/.test(key);
 input.setAttribute('inputmode',search?'search':input.type==='tel'||/phone/i.test(key)?'tel':input.type==='email'?'email':integer?'numeric':decimal?'decimal':'text');
 input.setAttribute('enterkeyhint',search?'search':input.tagName==='TEXTAREA'?'done':'next');
 if(!input.hasAttribute('autocomplete'))input.setAttribute('autocomplete',search?'off':input.type==='tel'||/phone/i.test(key)?'tel':input.type==='email'?'email':key==='address'?'street-address':'off');
}}
let resizeFrame;window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{sizeOperationalColumns();pinIdentityColumns();});});
function labelOperationalCards(){mountResponsiveRows();}
let operationalTableScrollObserver;
function mountOperationalTableScroll(){
 operationalTableScrollObserver?.disconnect();
 operationalTableScrollObserver=null;
 const weekly=$('#app[data-screen="weekly"] .weekly-table-panel .weekly-table');
 const browse=$('#app[data-screen="highways"] [data-hw-browse-layout] .hw-table');
 const table=weekly||browse;
 const scroll=table?.closest('.table-scroll');
 if(!scroll)return;
 const hintId=weekly?'weekly-table-scroll-guide':'highway-browse-table-scroll-guide';
 let hint=scroll.parentElement?.querySelector(':scope > #'+hintId);
 if(!hint){
  hint=document.createElement('p');
  hint.id=hintId;
  hint.className='mobile-scroll-hint '+(weekly?'weekly-table-scroll-hint':'hw-browse-scroll-hint');
  hint.textContent='เลื่อนซ้าย–ขวาเพื่อดูคอลัมน์ที่เหลือ หรือเลือกกรอบตารางแล้วกดปุ่มลูกศร';
  hint.hidden=true;
  const density=scroll.previousElementSibling;
  if(density?.classList.contains('table-density'))density.before(hint);
  else scroll.after(hint);
 }
 const update=()=>{
  const overflow=scroll.clientWidth>0&&scroll.scrollWidth>scroll.clientWidth+1;
  hint.hidden=!overflow;
  if(overflow){
   scroll.tabIndex=0;
   scroll.setAttribute('role','region');
   scroll.setAttribute('aria-label',weekly?'ตารางรายสัปดาห์':table.dataset.tableOwner==='highways-sections'?'ตารางตอนควบคุม':'ตารางทะเบียนสายทาง');
   scroll.setAttribute('aria-describedby',hintId);
  }else{
   for(const attr of ['tabindex','role','aria-label','aria-describedby'])scroll.removeAttribute(attr);
  }
 };
 update();
 operationalTableScrollObserver=new ResizeObserver(update);
 operationalTableScrollObserver.observe(scroll);
 operationalTableScrollObserver.observe(table);
}
function mountHighwayManagementToolbar(table,bar,owner){
 if(!/^highways-(search|routes|sections|pavement|row)$/.test(owner)||!table.querySelector('thead .management-column'))return;
 const existing=owner==='highways-search'?table.closest('.hw-table-pane')?.querySelector('[data-hw-manage-search]'):null;
 const button=existing||document.createElement('button');
 table.dataset.highwayManagement='';
 bar.classList.add('hw-table-management-toolbar');
 if(existing){
  table.classList.toggle('is-highway-managing',highwayState.searchManageRows===true);
 }else{
  const setOpen=active=>{
   (highwayState.manageTableModes??={})[owner]=active;
   table.classList.toggle('is-highway-managing',active);
   button.setAttribute('aria-pressed',String(active));
  };
  button.type='button';button.className='btn pn-management-action';
  button.textContent='จัดการ';
  button.onclick=()=>setOpen(!table.classList.contains('is-highway-managing'));
  setOpen(highwayState.manageTableModes?.[owner]===true);
 }
 button.dataset.highwayTableManage='';
 bar.append(button);
}
function mountTablePresentation(){
 for(const table of $$('#app table')){
  if(table.closest('.report-preview')||table.matches('.dash-v25-clean-table,.import-history-table')||!table.tHead||table.dataset.presentationMounted)continue;
  table.dataset.presentationMounted='true';table.classList.add('operational-table');
  const headers=[...table.tHead.rows[0].cells];const manage=headers.find(h=>/^(จัดการ|ดำเนินการ)$/.test(h.textContent.trim()));
  if(manage){const index=manage.cellIndex;for(const row of [table.tHead.rows[0],...table.tBodies[0].rows]){if(row.cells.length!==headers.length)continue;const cell=row.cells[index];cell.classList.add('management-column');row.append(cell);}manage.classList.add('management-column');}
  // Sort the complete loaded master dataset before its owner slices pages.
  if(table.classList.contains('catalog-table')){let index=0;for(const h of table.tHead.rows[0].cells){if(h===manage||h.querySelector('input'))continue;const column=index++,tab=$('[data-catalog-tab].active')?.dataset.catalogTab,sort=tableSorts.get('catalog:'+tab);const label=h.textContent;h.setAttribute('aria-sort',sort?.index===column?(sort.dir===1?'ascending':'descending'):'none');h.innerHTML='<button type="button" class="sort-head" aria-label="เรียงตาม'+esc(label)+'">'+esc(label)+svgIcon('sort')+'</button>';h.querySelector('button').onclick=()=>{tableSorts.set('catalog:'+tab,{index:column,dir:sort?.index===column?-sort.dir:1});$('#catalog-search').dispatchEvent(new Event('input',{bubbles:true}));};}}
  const range=table.closest('.card')?.querySelector('.table-foot > span');if(range&&/^แสดง /.test(range.textContent))range.remove();const owner=table.dataset.tableOwner;if(['archive','quality','projects','expired','pending'].includes(owner)){let i=0;for(const h of table.tHead.rows[0].cells){if(h.querySelector('input')||h.matches('.management-column,[data-table-action-header]')||!h.textContent.trim())continue;const column=i++,label=h.textContent,sort=tableSorts.get(owner);h.setAttribute('aria-sort',sort?.index===column?(sort.dir===1?'ascending':'descending'):'none');h.innerHTML='<button type="button" class="sort-head" aria-label="เรียงตาม'+esc(label)+'">'+esc(label)+svgIcon('sort')+'</button>';h.querySelector('button').onclick=()=>{tableSorts.set(owner,{index:column,dir:sort?.index===column?-sort.dir:1});archivePage=qualityPage=1;render();};}}const scroll=table.closest('.table-scroll');if(owner&&scroll&&!table.classList.contains('dash-v25-clean-table')){const bar=document.createElement('div');bar.className='table-density'+(owner==='registry'?' registry-density':'');bar.innerHTML='<label>แสดง <select aria-label="จำนวนแถวต่อหน้า" data-table-size="'+owner+'">'+[10,25,50,100].map(n=>'<option '+(tableSize(owner)===n?'selected':'')+'>'+n+'</option>').join('')+'</select> แถว</label>';scroll.before(bar);mountHighwayManagementToolbar(table,bar,owner);bar.querySelector('select').onchange=e=>{setTableSize(owner,e.target.value);page=1;archivePage=1;qualityPage=1;expiredPage=1;if(owner==='catalog')$('#catalog-search').dispatchEvent(new Event('input',{bubbles:true}));else render();};}
 }
 // One density/selection owner, right aligned, independent of page filtering.
 for(const table of $$('#app table[data-selection-key]')){
  const key=table.dataset.selectionKey,toolbar=[...$$('#app .selection-toolbar')].find(t=>t.dataset.selectionFor===key);
  const density=table.closest('.table-scroll')?.previousElementSibling;
  if(toolbar&&density?.classList.contains('table-density')){const size=density.querySelector(':scope > label');const owner=table.dataset.tableOwner;if(owner==='registry')density.append(toolbar);else density.insertBefore(toolbar,size);const search=owner==='registry'?$('#registry-search'):owner==='weekly'||owner==='projects'?$('#search'):owner==='catalog'?$('#catalog-search'):owner==='archive'?$('#archive-search'):owner==='p301'?$('#p301-search'):owner==='assetHistory'?$('#history-search'):null;const field=search?(search.closest('.search-field')||search):null;if(field)density.prepend(field);if(owner==='weekly'){const toggle=$('#app .filter-toggle');if(toggle&&field)field.after(toggle);else if(toggle)density.prepend(toggle);const tools=$('#app .command-search-row');if(tools&&!tools.querySelector('input,button,select'))tools.remove();}toolbar.classList.remove('beside-search');}
 }
 $$('#app .period-bar').forEach(p=>{p.classList.add('scope-command-bar','tw-scope-command-bar');const control=p.querySelector('.period-control');control?.classList.add('tw-period-control');p.querySelectorAll('.period-control > label').forEach(l=>l.classList.add('inline-period-field','tw-inline-period-field'));});sizeOperationalColumns();pinIdentityColumns();document.fonts?.ready.then(()=>{sizeOperationalColumns();pinIdentityColumns();});finishCommandLayout();labelOperationalCards();mountOperationalTableScroll();

}


function weeklyBatchModeActive(){return view==='weekly'&&localStorage.getItem('pn-weekly-batch-mode')==='true';}
function bindInlineEntries(){const isBatch=weeklyBatchModeActive();for(const input of $$('[data-inline-entry]')){
 const pid=input.closest('tr')?.dataset.id,r=report();
 if(weeklyInlinePaidLocked(r,r.entries?.[pid])){
  input.readOnly=true;
  input.setAttribute('title','เปิดแก้ไขรายการที่เบิกจ่ายแล้ว');
  const deliberate=()=>amendDialog(pid);
  input.ondblclick=deliberate;input.onclick=()=>{if(matchMedia('(pointer:coarse)').matches)deliberate();};
  input.onkeydown=e=>{if(e.key==='F2'||e.key==='Enter'){e.preventDefault();deliberate();}};
  input.onblur=null;
  continue;
 }
 if(isBatch)input.readOnly=false;const unlock=()=>{if(!input.readOnly)return;input.readOnly=false;input.dataset.originalValue=input.value;input.focus();input.select();};input.ondblclick=unlock;input.onclick=()=>{if(matchMedia('(pointer:coarse)').matches&&input.readOnly)unlock();};input.onkeydown=e=>{if(e.key==='F2'||(e.key==='Enter'&&input.readOnly)){e.preventDefault();unlock();}else if(e.key==='Escape'&&!input.readOnly){e.preventDefault();input.value=input.dataset.originalValue;editDrafts.delete(selected+'|'+input.closest('tr').dataset.id+'|'+input.dataset.entry);persistEdits();if(!isBatch)input.readOnly=true;input.blur();void refreshWeeklyPaidCarry({paint:true});}else if(e.key==='Enter'){e.preventDefault();if(!isBatch)input.blur();else{const all=[...$$('.weekly-table [data-entry]:not([type=checkbox])')],idx=all.indexOf(input);if(idx>=0&&idx<all.length-1){all[idx+1].focus();if(all[idx+1].select)all[idx+1].select();}else input.blur();}}};input.onblur=()=>{if(!weeklyBatchModeActive())input.readOnly=true;};}}

function sizeOperationalColumns(root=$('#app')){if(matchMedia('(max-width: 640px)').matches){for(const cell of root.querySelectorAll('.mobile-records th,.mobile-records td')){cell.style.removeProperty('min-width');cell.style.removeProperty('width');}return;}
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 for(const table of root.querySelectorAll('table.operational-table:not(.personnel-edit-table):not(.segment-edit-table):not(.p301-table):not(.asset-history-table):not(.archive-table):not(.catalog-table):not([data-table-owner="quality"])')){
 const heads=[...table.tHead?.rows[0]?.cells||[]];if(!heads.length)continue;
 const data=table.dataset.columnValues?JSON.parse(table.dataset.columnValues):null;let column=0;
 for(const head of heads){if(head.querySelector('input')||head.classList.contains('management-column'))continue;
 const colIndex=column++;
 if(head.hidden){head.style.removeProperty('width');head.style.removeProperty('min-width');continue;}
 ctx.font=getComputedStyle(head).font;let width=ctx.measureText(head.textContent.trim()).width+48;
 const index=head.cellIndex,values=data?data.map(row=>row[colIndex]):[...table.tBodies[0]?.rows||[]].map(row=>row.cells[index]?.textContent);
 ctx.font=getComputedStyle(table.tBodies[0]?.rows[0]?.cells[index]||head).font;
 for(const value of values)for(const line of String(value??'').split(/\n/))width=Math.max(width,ctx.measureText(line).width+48);
 if(table.dataset.tableOwner==='registry'){const limits=[[88,116],[132,176],[280,420],[180,260],[220,300],[220,300]][colIndex];if(limits)width=Math.max(limits[0],Math.min(width,limits[1]));head.style.setProperty('width',Math.ceil(width)+'px','important');}head.style.minWidth=Math.ceil(width)+'px';
 }
 }
}

function pinIdentityColumns(){
 for(const table of $$('#app table[data-table-owner]')){
 const owner=table.dataset.tableOwner;if(!['weekly','registry'].includes(owner))continue;
 for(const cell of table.querySelectorAll('.identity-column')){cell.classList.remove('identity-column');cell.style.removeProperty('left');}
 if(matchMedia('(max-width: 640px)').matches)continue;
 const count=owner==='registry'?2:1,headers=[...table.tHead.rows[0].cells].filter(c=>!c.hidden&&!c.querySelector('input')&&!c.classList.contains('management-column'));let left=table.classList.contains('selection-active')?44:0;
 headers.slice(0,count).forEach(h=>{const index=h.cellIndex;for(const row of [table.tHead.rows[0],...table.tBodies[0].rows]){if(row.cells.length!==table.tHead.rows[0].cells.length)continue;row.cells[index].classList.add('identity-column');row.cells[index].style.left=Math.round(left)+'px';}left+=h.getBoundingClientRect().width;});
 }
}
function disclosureFilters(host,nodes,key){nodes=nodes.filter(Boolean);if(!host||!nodes.length)return;const box=document.createElement('div');box.className='filter-disclosure';box.id='filters-'+key;nodes.forEach(n=>box.append(n));host.after(box);const toggle=document.createElement('button');toggle.type='button';toggle.className='btn icon-action filter-toggle';toggle.setAttribute('aria-label','เปิดหรือซ่อนตัวกรอง');toggle.setAttribute('title','ตัวกรอง');toggle.setAttribute('aria-controls',box.id);toggle.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 5h18M6 12h12M9 19h6"/><circle cx="8" cy="5" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/></svg>';host.querySelector('.search-field')?.after(toggle);if(!toggle.parentElement)host.prepend(toggle);const paint=()=>{box.hidden=!filterDisclosures.get(key);toggle.setAttribute('aria-expanded',String(!box.hidden));};toggle.onclick=()=>{filterDisclosures.set(key,!filterDisclosures.get(key));paint();};paint();}
function arrangeNextControls(){
 if(view==='dashboard'&&$('#app .dash-reference-dashboard')){bindReferenceDashboardControls();return;}
 if(view==='dashboard'){
  const period=$('#app .period-bar'),controls=period?.querySelector('.period-control'),headingActions=$('#app .page-heading>.actions');
  if(period&&controls){
   period.classList.add('dashboard-command-bar','dash-v25-filter');document.querySelector('#app .page-heading')?.classList.add('dash-v25-header-bar');
   const type=document.createElement('label');type.className='field dashboard-work-type';type.innerHTML=`ประเภทงาน<select id="category-filter"><option value="">ทุกประเภทงาน</option><option value="__none__" ${category==='__none__'?'selected':''}>ยังไม่ระบุประเภทงาน</option>${state.workTypes.filter(c=>!c.deletedAt).map(c=>`<option value="${c.id}" ${category===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>`;controls.append(type);
   type.querySelector('select').onchange=event=>{category=event.target.value;page=1;render();};
   const search=document.createElement('label');search.className='field dashboard-search-field';search.innerHTML=`ค้นหา<input id="search" class="search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="ค้นหาโครงการหรือเลขสัญญา" value="${esc(query)}">`;controls.append(search);
   if(headingActions?.children.length){const slot=document.createElement('div');slot.className='dashboard-primary-slot';for(const child of [...headingActions.children])slot.append(child);period.append(slot);headingActions.remove();}
   for(const duplicate of [...$$('#app #search')].slice(1))duplicate.remove();
   for(const duplicate of [...$$('#app #category-filter')].slice(1))duplicate.remove();
   const choices=[['dashboard-route','สายทาง',dashboardRoute,[...new Set(registryVisibleRecords().flatMap(r=>(r.segments||[]).map(s=>s.routeNumber)).filter(Boolean))].map(value=>({value,label:'ทล. '+value}))],['dashboard-supervisor','ผู้ควบคุมงาน',dashboardSupervisor,[...new Set(activeRows().map(x=>x.p.supervisor).filter(Boolean))].map(value=>({value,label:value}))],['dashboard-stage','สถานะสัญญา',dashboardStage,DASHBOARD_STAGES.map(x=>({value:x.key,label:x.label}))]];
   for(const [id,label,current,options]of choices){const field=document.createElement('label');field.className='field';field.innerHTML=`${esc(label)}<select id="${id}"><option value="${id==='dashboard-stage'?'all':''}">ทั้งหมด</option>${options.map(x=>`<option value="${esc(x.value)}" ${current===x.value?'selected':''}>${esc(x.label)}</option>`).join('')}</select>`;controls.append(field);field.querySelector('select').onchange=e=>{if(id==='dashboard-route')dashboardRoute=e.target.value;if(id==='dashboard-supervisor')dashboardSupervisor=e.target.value;if(id==='dashboard-stage')dashboardStage=e.target.value;page=1;render();};}
   const clear=document.createElement('button');clear.type='button';clear.className='btn';clear.textContent='ล้างตัวกรอง';clear.onclick=()=>{dashboardRoute='';dashboardSupervisor='';dashboardStage='all';query='';category='';filter='all';budgetFilter='';page=1;render();};controls.append(clear);
   const tools=document.createElement('details');tools.className='dashboard-export-tools';tools.innerHTML='<summary class="btn" aria-label="เครื่องมือภาพรวม">เครื่องมือเพิ่มเติม</summary><div class="dashboard-export-menu"></div>';for(const [label,task]of [['รีเฟรชข้อมูล',()=>actions['refresh-cloud']()],['ส่งออก CSV',()=>{const rows=filterDashboardRows(activeRows(),{query,category,budget:budgetFilter,route:dashboardRoute,supervisor:dashboardSupervisor,status:dashboardStage},state.contractRegistry);const cell=value=>'"'+String(value??'').replaceAll('"','""')+'"';download('\ufeff'+[['เลขสัญญา','โครงการ','แผนสะสม %','ผลงานสะสม %','สถานะ'],...rows.map(row=>[row.p.contract,row.p.title,row.e.plan,row.e.actual,DASHBOARD_STAGES.find(x=>x.key===deriveContractStage(row))?.label])].map(row=>row.map(cell).join(',')).join('\r\n'),'ภาพรวมโครงการ-'+today()+'.csv','text/csv;charset=utf-8');}],['พิมพ์สรุป',()=>{const rows=filterDashboardRows(activeRows(),{query,category,budget:budgetFilter,route:dashboardRoute,supervisor:dashboardSupervisor,status:dashboardStage},state.contractRegistry);modal('พิมพ์สรุปภาพรวมโครงการ',`<button type="button" class="btn primary" id="dashboard-print" disabled>พิมพ์ / บันทึก PDF</button><iframe id="dashboard-print-frame" title="สรุปภาพรวมโครงการ" style="width:100%;height:65vh;border:0"></iframe>`);const frame=$('#dashboard-print-frame');frame.srcdoc='<!doctype html><html lang="th"><meta charset="utf-8"><style>body{font:16px Tahoma,sans-serif;color:#111}table{border-collapse:collapse;width:100%}td,th{padding:8px;border:1px solid #777}</style><h1>ภาพรวมโครงการ</h1><p>'+esc(fundingName(state,funding))+' · ปีงบประมาณ '+year+'</p>'+renderContractStatusSection(computeStatusDistribution(rows))+renderPendingActionsTable(selectPendingActionRows(rows),true)+'</html>';frame.onload=()=>{$('#dashboard-print').disabled=false;};$('#dashboard-print').onclick=()=>withButtonLock($('#dashboard-print'),async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.print();},error=>toast(error.message,true));}]]){const button=document.createElement('button');button.type='button';button.className='btn';button.textContent=label;button.onclick=()=>withButtonLock(button,task,error=>toast(error.message,true));tools.querySelector('.dashboard-export-menu').append(button);}period.append(tools);
   bindClearSearches(period);
  }
 }
 if(view==='p301'){const period=$('#app .p301-scope .period-bar'),actions=$('#app .page-heading > .actions');if(period&&actions){period.classList.add('period-actions-frame');period.append(actions);}}
 if(view==='projects'){const period=$('#app .registry-controls .period-bar'),actions=$('#app .page-heading > .actions');if(period&&actions)period.append(actions);}
 if(view==='weekly'){const tools=$('#search')?.closest('.filters'),period=$('#app .period-bar'),actions=period?.querySelector(':scope > .actions');if(tools){tools.classList.add('command-search-row');const row=document.createElement('div');row.className='actions';const batchBox=document.createElement('div');batchBox.className='weekly-batch-tools';const isBatch=weeklyBatchModeActive();batchBox.innerHTML=`<label class="batch-mode-label" title="แก้ไขหลายช่องแล้วบันทึกพร้อมกัน ระบบเก็บค่าที่ค้างไว้บนอุปกรณ์"><input type="checkbox" id="weekly-batch-toggle" ${isBatch?'checked':''}><span>โหมดกรอกต่อเนื่อง</span></label><button type="button" class="btn primary highlight-pulse" id="save-weekly-drafts" disabled><span class="pn-draft-label">บันทึกค่าที่แก้ไข</span> <span class="pn-draft-total">(<span id="draft-count">0</span>)</span></button>`;row.append(batchBox);batchBox.querySelector('#weekly-batch-toggle').onchange=e=>{const on=e.target.checked;localStorage.setItem('pn-weekly-batch-mode',String(on));bindInlineEntries();syncWeeklyArchivedCards();toast(on?'แก้ไขหลายช่องได้ แล้วกดบันทึกเมื่อพร้อม':'ระบบจะบันทึกเมื่อเปลี่ยนช่อง');};const saveBtn=batchBox.querySelector('#save-weekly-drafts');saveBtn.onclick=()=>{if(!saveBtn.disabled)void withButtonLock(saveBtn,()=>saveAllWeeklyDrafts(selected),e=>toast(e.message,true)).finally(updateSaveStatus);};for(const action of ['preview','new-report']){let b=$('#app [data-action="'+action+'"]');if(!b&&action==='new-report'){b=document.createElement('button');b.className='btn';b.type='button';b.dataset.action=action;b.textContent='สร้างสัปดาห์รายงาน';b.onclick=newReport;}if(b)row.append(b);}const formButton=document.createElement('button');formButton.type='button';formButton.className='btn';formButton.id='weekly-form-settings';formButton.textContent='ตั้งค่าแบบฟอร์ม';formButton.onclick=()=>withButtonLock(formButton,weeklyFormDialog,e=>toast(e.message,true));row.insertBefore(formButton,row.querySelector('[data-action=new-report]'));const audit=document.createElement('button');audit.className='btn pn-management-action registry-link';audit.type='button';audit.id='weekly-registry-sync';audit.title='ดึงสัญญาที่ขาดจากทะเบียน โดยคงผลงานเดิม';audit.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="m10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M16 8l2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(1 0) scale(.9)"/></svg><span>ซิงก์จากทะเบียนสัญญา</span>';audit.onclick=()=>withButtonLock(audit,checkReportLinks,e=>toast(e.message,true));$('#app .page-heading h1')?.append(audit);tools.append(row);const controls=period?.querySelector('.period-control');const week=controls?.querySelector('.week-control');if(week){week.classList.add('weekly-period');period.after(week);}disclosureFilters(tools,[$('#weekly-status'),$('#category-filter')],'weekly');const frame=$('.weekly-controls');if(frame&&row){if(actions?.children.length){const extra=document.createElement('details');extra.className='weekly-secondary';extra.innerHTML='<summary class="btn">จัดการสัปดาห์</summary>';extra.append(actions);const manage=frame.querySelector('.week-management');if(manage)extra.append(manage);frame.querySelector('.weekly-summary')?.before(extra);}period?.append(row);frame.prepend(period);}}}
 if(view==='reports'){$('#app .period-bar')?.classList.add('archive-period');}
 for(const table of $$('#app table[data-table-owner="expired"]')){const h=[...table.tHead.rows[0].cells].find(c=>c.textContent.trim()==='จัดการ');if(h){const index=h.cellIndex,count=table.tHead.rows[0].cells.length;for(const row of [table.tHead.rows[0],...table.tBodies[0].rows])if(row.cells.length===count)row.cells[index]?.remove();}for(const row of table.tBodies[0].rows){if(!row.dataset.selectId)continue;row.tabIndex=0;row.title='ดับเบิลคลิกเพื่อดูรายละเอียดสัญญา';row.ondblclick=()=>registryDetailDialog(row.dataset.selectId);row.onkeydown=e=>{if(e.target===row&&e.key==='Enter')registryDetailDialog(row.dataset.selectId);};}}
 for(const row of $$('.archive-table tbody tr[data-select-id]')){row.tabIndex=0;row.ondblclick=e=>{if(!e.target.closest('button,a,input,select,label'))row.querySelector('[data-preview-archive-report]')?.click();};row.onkeydown=e=>{if(e.target===row&&['Enter',' '].includes(e.key)){e.preventDefault();row.querySelector('[data-preview-archive-report]')?.click();}};}
}
async function checkReportLinks(){try{
 await mutationTail;if(cloudMode&&navigator.onLine&&!outbox.some(j=>j.kind!=='activity')){if(editDrafts.size)throw Error('กรุณาบันทึกหรือยกเลิกค่าที่ค้างก่อนตรวจข้อมูลล่าสุด');const fresh=await loadWorkspace({funding,year,reportId:selected});if(fresh){state=fresh;normalizeState(state);activeRowsCache=undefined;await cacheWorkspace(state);render();}}
 await synchronizeReport();const r=report();if(r.id==='EMPTY')return toast('กรุณาสร้างรายงานก่อน',true);const a=reportLinkAudit(state,r,year,funding),visible=reportRowsMatching(activeRows()).length,hidden=a.visibleCount-visible;
 modal('ตรวจสอบการเชื่อมโยงทะเบียนสัญญา',`<p>${esc(fundingName(state,funding))} · ${year} · ${esc(weekLabel(r))}</p><div class="link-audit-summary">ทะเบียน ${a.registryCount} · ในรายงาน ${a.entryCount} · แสดงตามตัวกรอง ${visible} · ถูกกรองซ่อน ${hidden}</div><p>เชื่อมโยงตามทะเบียนสัญญาอัตโนมัติ โดยคงผลงานและหมายเหตุที่บันทึกไว้</p>${a.missing.length?'<h3>ยังไม่มีในรายงาน</h3><ul>'+a.missing.map(x=>'<li>'+esc(x.contract)+' · '+esc(x.title)+'</li>').join('')+'</ul>':'<p>สัญญาจากทะเบียนครบแล้ว</p>'}<p>เชื่อมซ้ำ ${a.duplicates.length} · ไม่พบข้อมูลสัญญา ${a.unresolved.length} · ผิดกลุ่มงบหรือปี ${a.outside.length}</p><div class="actions"><button class="btn" id="clear-report-filters">แสดงทุกรายการในรายงาน</button>${a.missing.length?'<button class="btn primary" id="fill-report-links">ลองเชื่อมโยงอีกครั้ง</button>':''}</div>`);
 $('#clear-report-filters').onclick=()=>{filter='all';budgetFilter='';category='';query='';page=1;tableSelections.delete('weekly:'+selected);$('#modal').close();render();};
 $('#fill-report-links')?.addEventListener('click',async e=>{const button=e.currentTarget;button.disabled=true;try{let added=0;await mutate('เติมสัญญาที่ขาดในรายงาน',s=>{added=fillMissingReportContracts(s,r.id,{automatic:true});},{format:'CSV',fileName:'เชื่อมโยงทะเบียนสัญญาอัตโนมัติ'});$('#modal').close();toast('เพิ่ม '+added+' สัญญาแล้ว');}catch(error){button.disabled=false;let el=$('#modal .link-audit-error');if(!el){el=document.createElement('p');el.className='link-audit-error form-error';el.setAttribute('role','alert');$('#modal .dialog-body').append(el);}el.textContent=error.message;}});
 }catch(e){toast(e.message,true);}}

function arrangeWeeklyControls(){if(view!=='weekly')return;const table=$('#app .table-card'),period=$('#app .period-bar');if(!table||!period)return;const frame=document.createElement('section');frame.className='card registry-controls weekly-controls';frame.setAttribute('aria-label','ตัวกรองและสรุปรายสัปดาห์');period.before(frame);frame.append(period);const manage=$('#app .week-management')||document.createElement('div');manage.classList.add('week-management');table.querySelector('.review-count')?.remove();if(manage.childNodes.length)frame.append(manage);const summary=$('#app .weekly-summary');if(summary){summary.querySelector('.summary-title')?.remove();frame.append(summary);}const filters=table.querySelector('.filters');if(filters){filters.querySelector('.sub')?.remove();filters.classList.add('weekly-control-tools');const select=document.createElement('div');select.id='weekly-control-tools';filters.append(select);frame.append(filters);}table.querySelector('.table-top')?.remove();table.classList.add('weekly-table-panel');}
function searchableContractorField(){return `<div class="field contractor-choice"><label for="contractor-choice-search">ผู้รับจ้างปลายทาง</label><input id="contractor-choice-search" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="contractor-choice-options" autocomplete="off" placeholder="พิมพ์ชื่อผู้รับจ้างหรือชื่อเรียกอื่น" required><input type="hidden" name="targetId"><div id="contractor-choice-options" role="listbox" aria-label="ผู้รับจ้างที่พบ" hidden></div><span class="choice-status" role="status"></span></div>`;}
function bindContractorChoice(options){const input=$('#contractor-choice-search'),list=$('#contractor-choice-options'),id=$('#modal [name=targetId]'),status=$('#modal .choice-status');let matches=[],active=-1,chosen='';const close=()=>{list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');};const select=index=>{const item=matches[index];if(!item)return;chosen=item.name;input.value=item.name;id.value=item.id;input.removeAttribute('aria-invalid');status.textContent='เลือก: '+item.name;const error=$('#modal .form-error');if(error)error.textContent='';input.dispatchEvent(new Event('change',{bubbles:true}));close();input.focus();};const paint=()=>{input.setAttribute('aria-expanded','true');list.hidden=false;list.innerHTML=matches.length?matches.map((item,i)=>`<button type="button" role="option" tabindex="-1" id="contractor-option-${i}" aria-selected="${i===active}" data-choice-index="${i}">${esc(item.name)}</button>`).join(''):'<p class="empty">ไม่พบผู้รับจ้าง ลองค้นหาชื่อส่วนอื่น</p>';if(active>=0){input.setAttribute('aria-activedescendant','contractor-option-'+active);list.children[active]?.scrollIntoView({block:'nearest'});}else input.removeAttribute('aria-activedescendant');};const search=()=>{if(input.value!==chosen){id.value='';status.textContent='';}const q=contractorNameKey(input.value),direct=options.filter(x=>[x.name,...(x.aliases||[])].some(n=>contractorNameKey(n).includes(q))),suggested=q?contractorCandidates({contractors:options},input.value).suggestions:[];matches=[...direct,...suggested.map(x=>options.find(o=>o.id===x.id)).filter(x=>x&&!direct.some(o=>o.id===x.id))];active=-1;paint();};input.addEventListener('input',e=>{if(!e.isComposing)search();});input.addEventListener('compositionend',search);input.addEventListener('focus',search);input.addEventListener('keydown',e=>{if(e.isComposing)return;if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(list.hidden)search();active=matches.length?Math.max(0,Math.min(matches.length-1,active+(e.key==='ArrowDown'?1:-1))):-1;paint();}else if(e.key==='Enter'&&!list.hidden){e.preventDefault();if(active>=0)select(active);}else if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close();}else if(e.key==='Tab')close();});list.onpointerdown=e=>e.preventDefault();list.onclick=e=>{const button=e.target.closest('[data-choice-index]');if(button)select(+button.dataset.choiceIndex);};input.onblur=()=>{setTimeout(()=>{if(!input.closest('.contractor-choice')?.contains(document.activeElement))close();},0);};}

async function contractorTransferDialog(id){try{await mutationTail;if(!navigator.onLine||!cloudMode||outbox.some(j=>j.kind!=='activity'))throw Error('การย้ายหลายสัญญาต้องเชื่อมต่อและส่งงานค้างให้ครบก่อน');const fresh=await cloud.loadActiveCloud();if(fresh.revision!==state.revision)throw Error('ข้อมูลเปลี่ยนแปลงแล้ว กรุณาโหลดล่าสุดก่อนย้าย');state={...fresh,importHistoryDeferred:true};const from=state.contractors.find(c=>c.id===id);if(!from)return;const refs=state.contractRegistry.filter(r=>r.contractorId===id);modal('ย้ายไปใช้ผู้รับจ้างที่ถูกต้อง',`<p><strong>${esc(from.name)}</strong> · ${refs.length} สัญญาในทุกปี</p><form>${searchableContractorField()}<details><summary>สัญญาที่จะย้าย</summary>${refs.map(r=>`<p>${esc(r.contract)} · ${r.year} · ${esc(fundingName(state,r.funding))}</p>`).join('')||'<p>ไม่มีสัญญาอ้างอิง</p>'}</details><p class="hint">ย้ายการอ้างอิงแล้วลบชื่อเก่าจากข้อมูลพื้นฐาน ชื่อต้นฉบับและรายงานที่ปิดแล้วคงเดิม</p>${buttons('ยืนยันย้ายการอ้างอิง')}</form>`,f=>mutate('ย้ายผู้รับจ้าง '+from.name,s=>{if(!f.get('targetId'))throw Error('เลือกผู้รับจ้างปลายทางจากรายการค้นหาก่อนยืนยัน');reassignContractor(s,id,String(f.get('targetId')));},{format:'CSV',fileName:'ย้ายการอ้างอิงผู้รับจ้าง'}));bindContractorChoice(state.contractors.filter(c=>c.id!==id));}catch(e){toast(e.message,true);}}
function bindInlineReportNames(){for(const el of $$('[data-inline-name]')){el.ondblclick=()=>startInlineReportName(el.dataset.inlineName,el.dataset.nameKind);el.onclick=()=>{if(matchMedia('(pointer:coarse)').matches)startInlineReportName(el.dataset.inlineName,el.dataset.nameKind);};el.onkeydown=e=>{if(e.key==='Enter'||e.key==='F2'){e.preventDefault();startInlineReportName(el.dataset.inlineName,el.dataset.nameKind);}};}$$('[data-transfer-contractor]').forEach(b=>b.onclick=()=>contractorTransferDialog(b.dataset.transferContractor));}
function startInlineReportName(pid,kind='title'){const reportId=selected,r=report(),p=projectAt(state,r,pid),host=$$('[data-inline-name]').find(x=>x.dataset.inlineName===pid&&x.dataset.nameKind===kind);if(!p||!host||host.querySelector('input'))return;const value=p[kind]||'',original=host.innerHTML,input=document.createElement('input'),label=kind==='title'?'ชื่องาน':kind==='contractor'?'ผู้รับจ้าง':'ผู้ควบคุมงาน',options=kind==='title'?state.workNames:kind==='contractor'?state.contractors:state.supervisors,list=document.createElement('datalist'),openedAt=Date.now();input.className='inline-name-input';input.value=value;input.maxLength=1000;input.setAttribute('aria-label','แก้'+label+'ในรายงาน');list.id='inline-report-options';list.innerHTML=[...new Set(options.map(x=>x.name))].map(n=>`<option value="${esc(n)}"></option>`).join('');input.setAttribute('list',list.id);host.replaceChildren(input,list);bindClearSearches(host);input.focus();input.select();let saving=false,cancelled=false;const commit=async()=>{if(saving||cancelled)return;let text=input.value.trim();if(!text){input.setAttribute('aria-invalid','true');toast('กรุณาระบุ'+label+' หรือกด Escape เพื่อยกเลิก',true);return;}if(kind==='supervisor'&&state.supervisors.some(x=>x.name===text))text=shortSupervisor(text);if(text===value){cancelled=true;host.innerHTML=original;return;}saving=true;input.disabled=true;try{await mutate('แก้'+label+'ที่แสดงในรายงาน '+p.contract,s=>{const rr=s.reports.find(x=>x.id===reportId);if(!rr)throw Error('ไม่พบรายงาน กรุณาโหลดข้อมูลล่าสุด');setReportDisplayName(s,rr,pid,text,kind==='contractor'?'contractor':kind==='supervisor');});}catch(e){saving=false;input.disabled=false;input.setAttribute('aria-invalid','true');const info=saveFailureInfo(e),message=document.createElement('span');message.className='inline-save-error';message.setAttribute('role','alert');message.textContent=info.reason+' · '+info.fix;host.querySelector('.inline-save-error')?.remove();host.append(message);input.focus();}};input.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter'){e.preventDefault();void commit();}if(e.key==='Escape'){e.preventDefault();cancelled=true;host.innerHTML=original;host.focus();}};input.onblur=()=>{if(!cancelled&&!saving&&input.value.trim()){if(Date.now()-openedAt<180&&input.value.trim()===value){requestAnimationFrame(()=>{if(input.isConnected)input.focus({preventScroll:true});});return;}void commit();}};}

let p301Filter='all',p301Query='';
const p301StatusLabel={all:'สัญญาทั้งหมด',ready:'พร้อมจัดทำ',done:'จัดทำแล้ว',pending:'รอคิดค่าเสื่อม',exempt:'รับรู้เป็นค่าใช้จ่าย'};
/** Render p301 from the current validated scope. @returns {string} HTML; does not save business records. */
const getP301Bindings=() => ({ esc, fmt, p301Record, p301WorkflowStatus, registryRecords, renderReferenceMetrics, selectP301ReferenceMetrics });
function p301(){
 if(!PN_PAGES.p301){
  loadP301Page(getP301Bindings,()=>{if(view==='p301')render();});
  return p301PageFailed
   ? '<div class="notice" role="alert">โหลดหน้าทะเบียนคุมทรัพย์สินไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าทะเบียนคุมทรัพย์สิน…</div>';
 }
 return PN_PAGES.p301(getPageContext());
}
function p301EditDialog(id){
 const r=findRegistryRecord(id),d=p301Record(state,r),before=canonicalData(r.p301||{}),options=[{value:'',label:'กำหนดเอง / คงค่าปัจจุบัน'},...d.variants.map((v,i)=>({value:String(i),label:(v.label||v.feature)+' · '+v.usefulLifeYears+' ปี / '+v.rate+'%'}))];
 modal('ตั้งค่า พ.3-01 · '+r.contract,`<form id="p301-form" novalidate><section class="p301-source"><strong>${esc(r.title)}</strong><p>${esc(d.contractorName)} · ${esc(d.contractorAddress||'ยังไม่มีที่อยู่ในข้อมูลพื้นฐาน')} · ${esc(d.contractorPhone||'ยังไม่มีโทรศัพท์')}</p><p>รหัสทะเบียน ${esc(d.registryWorkCode)}${d.workCode!==d.registryWorkCode?' → รหัสค่าเสื่อม '+esc(d.workCode):''}</p><p>ลงนาม ${r.signedAt?fmt(r.signedAt):'–'} · ส่งมอบ ${r.deliveryDate?fmt(r.deliveryDate):'–'} · ตรวจรับ ${r.acceptanceDate?fmt(r.acceptanceDate):'–'}</p><p>${esc(d.costSource)} ${d.totalCost.toLocaleString('th-TH',{minimumFractionDigits:2})} บาท</p></section><div class="form-grid">${selectField('ลักษณะย่อยตามรหัสงาน','variant',options,'')}${selectField('การรับรู้','recognitionOverride',[{value:'asset',label:'สินทรัพย์ — จัดทำ พ.3-01'},{value:'expense',label:'ค่าใช้จ่าย — ไม่คิดค่าเสื่อม'}],d.recognitionType)}${selectField('ประเภทสินทรัพย์','assetCategory',P301_CATEGORIES,d.assetCategory)}${field('ลักษณะ / คุณสมบัติ','featureLabel',d.featureLabel)}${field('รุ่น / แบบ / รายละเอียด','modelSpec',d.modelSpec)}${selectField('วิธีนับวันคำนวณค่าเสื่อมราคา','dayCountMethod',P301_DAY_METHODS,d.dayCountMethod)}${field('วันที่เริ่มคิดค่าเสื่อม (ปรับเองได้)','acquisitionDate',d.acquisitionDate,'date')}${field('อายุใช้งาน (ปี)','usefulLifeYears',d.usefulLifeYears,'number','min="0" max="100" step="1"')}${field('อัตราค่าเสื่อมต่อปี (%)','depreciationRate',d.depreciationRate,'number','min="0" max="100" step="0.01" readonly')}${selectField('ประเภทเงิน','fundType',P301_FUNDS,d.fundType||d.defaultFundType)}${selectField('วิธีการได้มา','procurementMethod',P301_METHODS,d.procurementMethod||d.defaultProcurementMethod)}${selectField('ชื่อในแบบฟอร์ม','partyRole',P301_PARTY_ROLES,d.partyRole||'contractor')}${field('จำนวนหน่วย','unitCount',d.unitCount,'number','min="0.001" step="any"')}<label class="field">หน่วยนับ<input name="unitLabel" list="p301-unit-options" value="${esc(d.unitLabel||'')}" autocomplete="off" placeholder="เลือกหรือพิมพ์หน่วยนับ"><datalist id="p301-unit-options">${quantityUnits(state,d.unitLabel).map(x=>`<option value="${esc(x.value||x)}">`).join('')}</datalist></label>${field('ปริมาณงานใต้รายการ','subQuantityText',d.subQuantityText)}${field('ข้อความรายการ (เว้นว่างเพื่อดึงจากสัญญา)','customDescription',r.p301?.customDescription||'','textarea')}${field('ชื่อหัวหน้างาน','preparedBy',d.preparedBy)}${field('ตำแหน่งหัวหน้างาน','preparedPosition',d.preparedPosition)}${field('ชื่อผู้อำนวยการ','approvedBy',d.approvedBy)}${field('ตำแหน่งผู้อำนวยการ','approvedPosition',d.approvedPosition)}${field('หมายเหตุ','note',d.note||'','textarea')}</div><label><input type="checkbox" name="confirmed" ${d.confirmed?'checked':''}> ตรวจสอบข้อมูล พ.3-01 แล้ว</label><div class="dialog-actions"><button type="submit" class="btn primary">บันทึก พ.3-01</button></div></form>`,async values=>withButtonLock($('#p301-form [type=submit]'),async()=>{
 const next=Object.fromEntries([...values.entries()].filter(([k])=>k!=='variant'));for(const key of ['unitCount','usefulLifeYears','depreciationRate'])next[key]=Number(next[key]);next.confirmed=values.has('confirmed');if(next.recognitionOverride==='asset'){const check=p301Record(state,{...r,p301:next});if(next.confirmed){calculateP301Schedule(check);if(check.issues.length)throw Error(check.issues.join(' · '));}else if(check.acquisitionDate&&check.usefulLifeYears&&check.depreciationRate&&check.totalCost>=1)calculateP301Schedule(check);}await mutate('ตั้งค่า พ.3-01 '+r.contract,s=>{const target=s.contractRegistry.find(x=>x.id===id);if(canonicalData(target.p301||{})!==before)throw Error('ข้อมูล พ.3-01 เปลี่ยนแล้ว กรุณาเปิดใหม่ก่อนบันทึก');const base=p301Record(s,{...target,p301:{}});target.p301=Object.fromEntries(Object.entries(next).filter(([key,value])=>key==='dayCountMethod'?true:key==='confirmed'?value===true:key==='customDescription'?Boolean(value):key==='recognitionOverride'?value!==base.recognitionType:key==='fundType'?value!==base.defaultFundType:key==='procurementMethod'?value!==base.defaultProcurementMethod:value!==(base[key]??'')));});
 }));
 const featureInput=$('#p301-form [name=featureLabel]'),lifeInput=$('#p301-form [name=usefulLifeYears]'),rateInput=$('#p301-form [name=depreciationRate]');lifeInput.readOnly=Boolean(depreciationSourceRule(d.workCode));featureInput.oninput=()=>{const rule=depreciationSourceRule(d.workCode,featureInput.value);if(rule){lifeInput.value=rule.usefulLifeYears;rateInput.value=rule.depreciationRate;}};lifeInput.oninput=()=>{rateInput.value=Number(lifeInput.value)>0?+(100/Number(lifeInput.value)).toFixed(2):0;};$('#p301-form [name=variant]').onchange=e=>{const v=d.variants[Number(e.target.value)];if(e.target.value===''||!v)return;for(const [key,value]of Object.entries({featureLabel:v.label&&v.feature==='-'?v.label:v.feature,assetCategory:v.assetCategory||'',usefulLifeYears:v.usefulLifeYears,depreciationRate:v.rate,recognitionOverride:v.recognitionType||'asset'}))$('#p301-form [name='+key+']').value=value;};
}
function p301CurrentLayout(){return p301LayoutConfig(state.settings.p301.layouts?.[funding]||{});}
function p301ReadyRecords(allYear=false){let rows=registryRecords(state,year,funding).map(r=>p301Record(state,r));if(!allYear)rows=rows.filter(d=>(p301Filter==='all'||d.status===p301Filter)&&(!p301Query||[d.contractNo,d.description,d.workCode,d.contractorName].join(' ').toLowerCase().includes(p301Query.toLowerCase())));const key='p301:'+funding+':'+year;if(tableModel(key).active){const ids=selectionFor(key,rows.map(r=>r.id));if(!ids.length)throw Error('กรุณาเลือกรายการที่จะออกรายงาน');rows=rows.filter(r=>ids.includes(r.id));if(rows.some(r=>r.status!=='ready'||r.issues.length))throw Error('รายการที่เลือกยังมีข้อมูลไม่ครบ กรุณาตรวจ พ.3-01 ก่อนออกรายงาน');}const ready=rows.filter(d=>d.status==='ready'&&!d.issues.length);if(!ready.length)throw Error('ยังไม่มีรายการพร้อมจัดทำ กรุณาระบุวันตรวจรับ ยอดเบิกจ่าย และกฎค่าเสื่อมก่อน');return ready;}
async function p301AllYearsPDF(){await mutationTail;if(!navigator.onLine||!cloudMode)throw Error('PDF รวมทุกปีต้องอ่านข้อมูลครบจากฐานข้อมูล กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วโหลดข้อมูลล่าสุด');if(outbox.some(j=>j.kind!=='activity'))throw Error('มีข้อมูลรอส่ง กรุณาส่งข้อมูลให้สำเร็จก่อนสร้าง PDF รวมทุกปี');const data=await cloud.loadP301ExportCloud(funding);const all=(data.contractRegistry||[]).filter(r=>!r.deletedAt&&(r.funding||'DOH')===funding).sort((a,b)=>Number(a.year)-Number(b.year)||String(a.contract).localeCompare(String(b.contract),'th',{numeric:true})).map(r=>({...p301Record(data,r),fiscalYear:r.year})),records=all.filter(r=>r.status==='ready'&&!r.issues.length),pending=all.filter(r=>r.recognitionType!=='expense'&&(r.status!=='ready'||r.issues.length));if(!records.length)throw Error('ยังไม่มีสัญญาพร้อมส่งออกในทุกปีของกลุ่มงบนี้ กรุณาตรวจวันตรวจรับ ยอดเบิกจ่าย และกฎค่าเสื่อม');await document.fonts.load('16px "TH SarabunPSK"');const paper=records.map(r=>p301ReportHTML(r,p301CurrentLayout())).join('');modal('PDF ทะเบียนคุมทรัพย์สิน · รวมทุกปี',`<p class="hint">${esc(fundingName(state,funding))} · ${records.length} สัญญา · ปี ${[...new Set(records.map(r=>r.fiscalYear))].join(', ')} · รวมเป็น PDF ไฟล์เดียว · ไม่ต้องจัดทำ ${all.filter(r=>r.recognitionType==='expense').length} สัญญา</p>${pending.length?'<details class="notice"><summary>ยังส่งออกไม่ได้ '+pending.length+' สัญญา — ดูข้อมูลที่ต้องเติม</summary>'+pending.map(r=>'<p>'+esc(r.contractNo)+' · '+esc(r.issues.join(' · '))+'</p>').join('')+'</details>':''}<button type="button" class="btn primary" id="p301-all-print" disabled>พิมพ์ / บันทึก PDF ไฟล์เดียว</button><iframe class="p301-preview" title="ทะเบียนคุมทรัพย์สินทุกปี"></iframe>`);$('#modal').style.width='1320px';const frame=$('.p301-preview');frame.onload=()=>{$('#p301-all-print').disabled=false;};frame.srcdoc=p301PreviewHTML(paper).replace('<head>','<head><title>'+esc(p301PdfStem(records,{allYears:true}))+'</title>');$('#p301-all-print').onclick=()=>withButtonLock($('#p301-all-print'),async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.print();},e=>toast(e.message,true));}
async function p301DownloadImages(records,layout){const files={};let count=0;for(const record of records){const images=await p301ImageBlobs(record,layout);for(const [i,blob]of images.entries()){count++;files[(record.contractNo||'พ.3-01').replace(/[\\/:*?"<>|]/g,'-')+'-หน้า-'+(i+1)+'.png']=new Uint8Array(await blob.arrayBuffer());}}if(count===1){const [name,bytes]=Object.entries(files)[0];download(bytes,name,'image/png');}else download(zip(files),'พ.3-01-รูปภาพ.zip','application/zip');}
async function p301PreviewDialog(ids){await ensureScope();await document.fonts.load('16px "TH SarabunPSK"');const records=ids?(Array.isArray(ids)?ids:[ids]).map(id=>p301Record(state,findRegistryRecord(id))):p301ReadyRecords();if(records.some(r=>r.issues.length||r.status!=='ready'))throw Error('รายการนี้ยังไม่พร้อมจัดทำ กรุณาตรวจข้อมูลก่อน');const layout=p301CurrentLayout();modal('ตัวอย่างทะเบียนคุมทรัพย์สิน พ.3-01',`<div class="p301-preview-actions"><span class="hint">${records.length} สัญญา · หน้าต่อซ้ำข้อมูลตั้งต้น · ลงนามหน้าสุดท้าย</span><button class="btn" id="p301-layout">ตั้งค่าแบบฟอร์ม</button><button class="btn primary" id="p301-print" disabled>พิมพ์ / บันทึก PDF</button><button class="btn" id="p301-preview-image">ดาวน์โหลดภาพ</button><button class="btn" id="p301-preview-xlsx">ดาวน์โหลด Excel</button></div><iframe class="p301-preview" title="ตัวอย่างทะเบียนคุมทรัพย์สิน พ.3-01"></iframe>`);$('#modal').style.width='1320px';const frame=$('.p301-preview');frame.onload=()=>{$('#p301-print').disabled=false;};frame.srcdoc=p301PreviewHTML(records.map(r=>p301ReportHTML(r,layout)).join('')).replace('<head>','<head><title>'+esc(p301PdfStem(records))+'</title>');const safe=(selector,task)=>{$(selector).onclick=()=>withButtonLock($(selector),task,e=>toast(e.message,true));};safe('#p301-print',async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.focus();frame.contentWindow.print();});safe('#p301-preview-image',()=>p301DownloadImages(records,layout));safe('#p301-preview-xlsx',async()=>download(p301XlsxBlob(records,layout),'พ.3-01.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));safe('#p301-layout',async()=>p301LayoutDialog(records,true));}
function p301PreviewHTML(body){return `<!doctype html><html lang="th"><head><meta charset="utf-8"><base href="${esc(appBaseHref())}"><link rel="stylesheet" href="styles.css?v=27.3.5"></head><body class="p301-print-body">${body}</body></html>`;}
function p301LayoutDialog(records=[],formSettings=false){const group=funding,baseline=p301CurrentLayout(),formConfig={...state.settings.p301,...state.settings.p301.forms?.[group]},formFields=[['ส่วนราชการ','department'],['หน่วยงาน','division'],['ชื่อหัวหน้างาน','preparedBy'],['ตำแหน่งหัวหน้างาน','preparedPosition'],['ชื่อผู้อำนวยการ','approvedBy'],['ตำแหน่งผู้อำนวยการ','approvedPosition']];modal((formSettings?'ตั้งค่าแบบฟอร์ม พ.3-01 · ':'ปรับรูปแบบตาราง พ.3-01 · ')+fundingName(state,group),`<form id="p301-layout-form" novalidate><p class="hint">บันทึกแยกตามกลุ่มงบ ใช้กับ PDF ภาพ และ Excel โดยไม่เปลี่ยนข้อมูลสัญญาหรือสูตรค่าเสื่อม</p><div class="p301-layout-workspace"><section class="p301-layout-controls">${formSettings?'<section class="p301-form-config">'+formFields.map(([label,key])=>field(label,key,formConfig[key])).join('')+selectField('ประเภทเงินเริ่มต้น','defaultFundType',P301_FUNDS,formConfig.defaultFundType)+selectField('วิธีการได้มาเริ่มต้น','defaultProcurementMethod',P301_METHODS,formConfig.defaultProcurementMethod)+'</section>':''}${P301_COLUMNS.map((label,i)=>field(label.replace(/\n/g,' '),'width'+i,baseline.widths[i],'number','min="24" max="1000" step="1"')).join('')}${field('ขนาดตัวอักษร','fontSize',baseline.fontSize,'number','min="10" max="20" step="0.5"')}${field('ความสูงแถวค่าเสื่อม','rowHeight',baseline.rowHeight,'number','min="16" max="40"')}${field('ความสูงช่องรายการตั้งต้น','descriptionHeight',baseline.descriptionHeight,'number','min="80" max="300"')}${field('ระยะห่างก่อนลงนาม','signatureGap',baseline.signatureGap,'number','min="32" max="180"')}${field('ระยะขอบซ้าย / ขวา','margin',baseline.margin,'number','min="20" max="55"')}${field('จำนวนแถวสูงสุดต่อหน้า','maxRows',baseline.maxRows,'number','min="4" max="30"')}<button type="button" class="btn" id="p301-layout-reset">คืนค่าเริ่มต้น</button></section><section class="p301-layout-output"><div class="p301-preview-actions"><button type="button" class="btn" id="p301-layout-preview">แสดงตัวอย่าง</button><button type="button" class="btn" id="p301-layout-print" disabled>ทดสอบพิมพ์ / PDF</button><button type="button" class="btn" id="p301-layout-image" ${records.length?'':'disabled'}>ดาวน์โหลดภาพตัวอย่าง</button><button type="button" class="btn" id="p301-layout-excel" ${records.length?'':'disabled'}>ดาวน์โหลด Excel ตัวอย่าง</button></div><p class="hint" id="p301-layout-status" role="status">รูปแบบที่ใช้อยู่</p><iframe class="p301-preview" title="ตัวอย่างรูปแบบตาราง พ.3-01"></iframe></section></div><div class="dialog-actions"><button class="btn primary" type="submit">บันทึกและนำไปใช้</button></div></form>`,async values=>withButtonLock($('#p301-layout-form [type=submit]'),async()=>{const cfg=read(values);if(records[0]?.status==='ready'&&!records[0].issues.length)p301Document(records[0],cfg);await mutate('ปรับรูปแบบ พ.3-01 '+fundingName(state,group),s=>{s.settings.p301.layouts={...s.settings.p301.layouts,[group]:cfg};if(formSettings){s.settings.p301.dateSource='acceptanceDate';s.settings.p301.forms={...s.settings.p301.forms,[group]:Object.fromEntries([...values].filter(([k])=>formFields.some(([,field])=>field===k)||['defaultFundType','defaultProcurementMethod'].includes(k)))};}});}));$('#modal').style.width='1380px';const controlHost=$('#modal .p301-layout-controls');if(controlHost){const groups=[['หน่วยงานและผู้ลงนาม',['department','division','preparedBy','preparedPosition','approvedBy','approvedPosition','defaultFundType','defaultProcurementMethod']],['คอลัมน์ในเอกสาร',Array.from({length:12},(_,i)=>'width'+i)],['ขนาดและระยะห่าง',['fontSize','rowHeight','descriptionHeight','signatureGap','margin','maxRows']]];for(const [title,keys]of groups){const nodes=keys.map(key=>controlHost.querySelector('[name='+key+']')?.closest('label')).filter(Boolean);if(!nodes.length)continue;const section=document.createElement('details');section.className='p301-settings-group';section.open=true;const summary=document.createElement('summary');summary.textContent=title;section.append(summary,...nodes);controlHost.insertBefore(section,controlHost.querySelector('#p301-layout-reset'));}controlHost.querySelector('.p301-form-config')?.remove();}const read=values=>p301LayoutConfig({widths:Array.from({length:12},(_,i)=>Number(values.get('width'+i))),...Object.fromEntries(['fontSize','rowHeight','descriptionHeight','signatureGap','margin','maxRows'].map(k=>[k,Number(values.get(k))]))}),current=()=>read(new FormData($('#p301-layout-form'))),frame=$('.p301-preview');let previewConfig;
 const sampleRecords=()=>{if(!formSettings)return records;const values=new FormData($('#p301-layout-form')),draft=Object.fromEntries([...values].filter(([k])=>formFields.some(([,field])=>field===k)||['defaultFundType','defaultProcurementMethod'].includes(k)));return records.map(r=>({...r,...draft}));};const refresh=()=>{const cfg=current(),previewReady=!!records[0]&&records[0].status==='ready'&&!records[0].issues.length;previewConfig=cfg;frame.onload=()=>{$('#p301-layout-print').disabled=!previewReady;};for(const id of ['#p301-layout-image','#p301-layout-excel'])$(id).disabled=!previewReady;frame.srcdoc=p301PreviewHTML(records.length?p301StudioHTML(sampleRecords()[0],cfg):'<p>ยังไม่มีสัญญาพร้อมคำนวณในกลุ่มงบนี้ สามารถบันทึกรูปแบบไว้ก่อนได้</p>');$('#p301-layout-status').textContent=records.length?(previewReady?p301Document(sampleRecords()[0],cfg).pages.length+' หน้า · ตัวอย่างยังไม่บันทึก':'ตัวอย่างข้อมูลล่าสุด · ยังไม่ส่งออก: '+records[0].issues.join(' · ')):'ยังไม่มีข้อมูลพร้อมแสดงตัวอย่าง';};const safe=(selector,fn)=>{$(selector).onclick=()=>withButtonLock($(selector),fn,e=>toast(e.message,true));};safe('#p301-layout-preview',async()=>refresh());safe('#p301-layout-print',async()=>{if(canonicalData(current())!==canonicalData(previewConfig))await new Promise(resolve=>{frame.addEventListener('load',resolve,{once:true});refresh();});await frame.contentDocument.fonts.ready;frame.contentWindow.print();});safe('#p301-layout-image',()=>p301DownloadImages(sampleRecords().slice(0,1),current()));safe('#p301-layout-excel',async()=>download(p301XlsxBlob(sampleRecords().slice(0,1),current()),'ตัวอย่างรูปแบบ-พ.3-01.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));safe('#p301-layout-reset',async()=>{const cfg=p301LayoutConfig();for(const [i,w]of cfg.widths.entries())$('#p301-layout-form [name=width'+i+']').value=w;for(const key of ['fontSize','rowHeight','descriptionHeight','signatureGap','margin','maxRows'])$('#p301-layout-form [name='+key+']').value=cfg[key];refresh();});let formPreviewTimer;$('#p301-layout-form').oninput=e=>{if(formSettings){clearTimeout(formPreviewTimer);if(!e.isComposing)formPreviewTimer=setTimeout(()=>{if($('#p301-layout-form'))try{refresh();}catch(error){$('#p301-layout-status').textContent=error.message;}},180);}$('#p301-layout-status').textContent='มีการปรับค่า ยังไม่ได้บันทึก กดแสดงตัวอย่างเพื่อตรวจทุกประเภทไฟล์';};refresh();}
let historyPayload=null,historyLoading=false,historyError='',historyYear='all',historyFunding='all',historyRoute='',historyControl='',historySide='all',historyZoom=1,historyScrollLeft=0,historyShowSegments=false,historyShowAllKm=false,historyQuery='',historyToken=0;const historyCache=new Map();
function mergedAssetCatalog(payload=historyPayload){
 const local={contractRegistry:(state?.contractRegistry||[]).filter(r=>(historyYear==='all'||Number(r.year)===Number(historyYear))&&(historyFunding==='all'||(r.funding||'DOH')===historyFunding))};
 const assets=payload?.assets ?? assetRouteCatalog(local).map(a=>({...a,contractCount:a.contractIds.length}));
 return currentAssetHistoryCatalog(selectSyncedRoadCatalogRows(highwayState.registryData),assets,canonicalSectionName);
}
function chooseHistoryAsset(list,route=historyRoute,control=historyControl){return list.find(a=>a.routeNumber===route&&a.controlSection===control)||list[0]||null;}
function activeHistoryAsset(){return chooseHistoryAsset(mergedAssetCatalog());}
async function loadAssetHistory(){
 const token=++historyToken,route=historyRoute,control=historyControl;
 const year=historyYear==='all'?null:Number(historyYear),funding=historyFunding==='all'?null:historyFunding;
 const key=JSON.stringify([route,control,year,funding]);
 historyLoading=true;historyError='';render();
 try{
  let data;
  if(cloudMode&&navigator.onLine){
   const read=(route,control)=>cloud.loadAssetHistoryCloud({route,control,year,funding});
   const [initial]=await Promise.all([read(route,control),highwayState.loaded?null:loadHighwayRegistry({silent:true})]);
   if(token!==historyToken)return;
   if(!highwayState.loaded&&highwayState.error)throw Error(highwayState.error);
   const chosen=chooseHistoryAsset(mergedAssetCatalog(initial),route,control);
   const batches=chosen?await Promise.all(chosen.aliases.map(a=>a.routeNumber===initial.asset?.routeNumber&&a.controlSection===initial.asset?.controlSection
    ? initial : read(a.routeNumber,a.controlSection))):[];
   if(token!==historyToken)return;
   const records=new Map(batches.flatMap(b=>(b.contractRegistry||[]).map(r=>[r.id,r])));
   data={...initial,asset:chosen,contractRegistry:[...records.values()]};
   historyCache.set(key,data);
   if(chosen)historyCache.set(JSON.stringify([chosen.routeNumber,chosen.controlSection,year,funding]),data);
  }else{
   if(!highwayState.loaded&&!highwayState.loading)await loadHighwayRegistry({silent:true});
   if(token!==historyToken)return;
   const cached=historyCache.get(key);
   data=cached?{...cached,offline:true}:{asset:chooseHistoryAsset(mergedAssetCatalog(null),route,control),contractRegistry:state.contractRegistry,years:state.years,fundingSources:state.fundingSources,offline:true,unlinkedContracts:state.contractRegistry.filter(r=>!(r.segments||[]).some(x=>x.routeNumber&&x.controlSection)).length};
  }
  historyPayload=data;
  historyRoute=data.asset?.routeNumber||'';historyControl=data.asset?.controlSection||'';
 }catch(e){if(token===historyToken){historyPayload=null;historyError=e.message;}}
 finally{if(token===historyToken){historyLoading=false;if(view==='assetHistory')render();}}
}
function historyRows(){const active=activeHistoryAsset();return active?assetHistoryRows(historyPayload||state,{routeNumber:active.routeNumber,controlSection:active.controlSection,aliases:active.aliases,sectionId:active.id,year:historyYear==='all'?null:Number(historyYear),funding:historyFunding==='all'?null:historyFunding}):[];}
/** Render assetHistory from the current validated scope. @returns {string} HTML; does not save business records. */
const getAssetHistoryBindings=()=> ({ ASSET_HISTORY_COLUMNS, assetRouteKey, esc, fmt, fmtKmPlus, formatControlSectionOption, inferSegmentDirectionSide, kmMetres, p301Money, selectAssetDiagramPavement, selectAssetHighwayContext });
function assetHistory(){
 if(!PN_PAGES.assetHistory){
  loadAssetHistoryPage(getAssetHistoryBindings,()=>{if(view==='assetHistory')render();});
  return assetHistoryPageFailed
   ? '<div class="notice" role="alert">โหลดหน้าประวัติทรัพย์สินไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าประวัติทรัพย์สิน…</div>';
 }
 return PN_PAGES.assetHistory(getPageContext());
}
function historySelectedRows(){const table=$('.asset-history-table'),rows=historyRows();if(!table)return rows;const ids=selectionFor(table.dataset.selectionKey,JSON.parse(table.dataset.selectionIds));if(!ids.length)throw Error('กรุณาเลือกรายการที่จะออกรายงาน');return rows.filter(r=>ids.includes(r.id));}
function historyPreviewDialog(){const asset=activeHistoryAsset(),rows=historySelectedRows(),scope={...state.settings.p301,layout:state.settings.p301.historyLayouts?.[historyFunding]||{},year:historyYear==='all'?null:Number(historyYear)};if(!asset)throw Error('กรุณาเลือกสายทางก่อนดูตัวอย่างรายงาน');modal('ตัวอย่างประวัติการซ่อมบำรุงรักษาทรัพย์สิน',`<div class="p301-preview-actions"><button class="btn primary" id="history-print" disabled>พิมพ์ / บันทึก PDF</button><button class="btn" id="history-image">ดาวน์โหลดภาพ</button><button class="btn" id="history-excel">ดาวน์โหลด Excel</button><button class="btn" id="history-layout">ปรับรูปแบบตาราง</button></div><iframe class="p301-preview" title="ตัวอย่างประวัติทรัพย์สิน"></iframe>`);$('#modal').style.width='1320px';const frame=$('.p301-preview');frame.onload=()=>{$('#history-print').disabled=false;};frame.srcdoc=p301PreviewHTML(assetHistoryReportHTML(asset,rows,scope));const safe=(id,fn)=>{$(id).onclick=()=>withButtonLock($(id),fn,e=>toast(e.message,true));};safe('#history-layout',async()=>historyLayoutDialog());safe('#history-print',async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.print();});safe('#history-excel',async()=>{await document.fonts.load('16px "TH SarabunPSK"');download(assetHistoryXlsxBlob(asset,rows,scope),'ประวัติ-ทล.'+asset.routeNumber+'-'+asset.controlSection+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');});safe('#history-image',async()=>{const images=await assetHistoryImageBlobs(asset,rows,scope);if(images.length===1)return download(images[0],'ประวัติทรัพย์สิน.png','image/png');const files={};for(const [i,b]of images.entries())files['ประวัติทรัพย์สิน-หน้า-'+(i+1)+'.png']=new Uint8Array(await b.arrayBuffer());download(zip(files),'ประวัติทรัพย์สิน.zip','application/zip');});}
function historyLayoutDialog(){const asset=activeHistoryAsset(),preset=state.settings.p301.historyLayouts?.[historyFunding]?.widths||[52,104,485,130,271];modal('ปรับรูปแบบประวัติทรัพย์สิน',`<form id="history-layout-form" novalidate><p class="hint">ปรับสัดส่วนทั้ง 5 คอลัมน์ ระบบคงความกว้างรวมให้พอดีกระดาษ A4 แนวนอน ใช้ร่วมกับ PDF ภาพ และ Excel ในกลุ่มงบที่เลือก</p><div class="form-grid">${ASSET_HISTORY_COLUMNS.map((c,i)=>field(c,'historyWidth'+i,preset[i],'number','min="35" max="1000"')).join('')}</div><div class="actions"><button class="btn" type="button" id="history-layout-test">แสดงตัวอย่าง</button><button class="btn primary" type="submit">บันทึกและใช้รูปแบบ</button></div><iframe class="p301-preview" title="ตัวอย่างสัดส่วนประวัติทรัพย์สิน"></iframe></form>`,async values=>withButtonLock($('#history-layout-form [type=submit]'),async()=>{const layout={widths:ASSET_HISTORY_COLUMNS.map((_,i)=>Number(values.get('historyWidth'+i)))};assetHistoryDocument(asset,historySelectedRows(),{layout});await mutate('ปรับรูปแบบประวัติทรัพย์สิน',s=>{s.settings.p301.historyLayouts={...s.settings.p301.historyLayouts,[historyFunding]:layout};});}));$('#modal').style.width='1200px';const form=$('#history-layout-form'),read=()=>({widths:ASSET_HISTORY_COLUMNS.map((_,i)=>Number(form.elements['historyWidth'+i].value))}),preview=()=>{const scope={...state.settings.p301,year:historyYear==='all'?null:Number(historyYear),layout:read()};$('.p301-preview').srcdoc=p301PreviewHTML(assetHistoryReportHTML(asset,historySelectedRows(),scope));};$('#history-layout-test').onclick=()=>withButtonLock($('#history-layout-test'),async()=>preview(),e=>toast(e.message,true));preview();}
function bindAssetHistory(){
 if(view!=='assetHistory')return;
 const safe=(id,fn)=>{if($(id))$(id).onclick=()=>withButtonLock($(id),fn,e=>toast(e.message,true));};
 safe('#history-back',async()=>{view='p301';page=1;render();});
 safe('#history-refresh',loadAssetHistory);
 safe('#history-preview',async()=>{await document.fonts.load('16px "TH SarabunPSK"');historyPreviewDialog();});
 const disclosure=(selector,toggle)=>$(selector)?.addEventListener('click',event=>{
  const focused=document.activeElement===event.currentTarget;
  toggle();render();
  if(focused)$(selector)?.focus({preventScroll:true});
 });
 disclosure('#toggle-ah-segments',()=>{historyShowSegments=!historyShowSegments;});
 disclosure('#toggle-ah-all-km',()=>{historyShowAllKm=!historyShowAllKm;});
 for(const key of ['historyYear','historyFunding','historyAsset','historySide']){const input=$('[name='+key+']');if(input)input.onchange=()=>{if(key==='historyYear')historyYear=input.value;if(key==='historyFunding')historyFunding=input.value;if(key==='historySide'){historySide=input.value;page=1;render();return;}if(key==='historyAsset')[historyRoute,historyControl]=JSON.parse(input.value);page=1;historyScrollLeft=0;void loadAssetHistory();};}
 const setZoom=(next)=>{const vp=$('#roadViewport'),ratio=vp&&vp.scrollWidth>vp.clientWidth?(vp.scrollLeft+vp.clientWidth/2)/vp.scrollWidth:0.5;historyZoom=Math.max(1,Math.min(5,Number(next)||1));render();const vpAfter=$('#roadViewport');if(vpAfter&&historyZoom>1){historyScrollLeft=Math.max(0,ratio*vpAfter.scrollWidth-vpAfter.clientWidth/2);vpAfter.scrollLeft=historyScrollLeft;}};
 $('#ah-zoom-slider')?.addEventListener('change',e=>setZoom(e.target.value));
 $('#ah-zoom-out')?.addEventListener('click',()=>setZoom(historyZoom-0.5));
 $('#ah-zoom-in')?.addEventListener('click',()=>setZoom(historyZoom+0.5));
 $$('[data-ah-zoom]').forEach(b=>b.onclick=()=>setZoom(b.dataset.ahZoom));
 $$('[data-ah-pan]').forEach(b=>b.onclick=()=>{const vp=$('#roadViewport');if(!vp)return;vp.scrollBy({left:Number(b.dataset.ahPan),behavior:'smooth'});historyScrollLeft=vp.scrollLeft;});
 const vp=$('#roadViewport');
 if(vp){
  if(historyScrollLeft>0&&historyZoom>1)vp.scrollLeft=historyScrollLeft;
  vp.addEventListener('scroll',()=>{historyScrollLeft=vp.scrollLeft;},{passive:true});
  let dragging=false,startX=0,startScroll=0;
  vp.addEventListener('mousedown',e=>{if(e.target.closest('[data-history-contract],button,a,input,select'))return;dragging=true;startX=e.clientX;startScroll=vp.scrollLeft;vp.classList.add('is-panning');});
  const endPan=()=>{dragging=false;vp.classList.remove('is-panning');};
  vp.addEventListener('mousemove',e=>{if(!dragging)return;e.preventDefault();vp.scrollLeft=startScroll-(e.clientX-startX);historyScrollLeft=vp.scrollLeft;});
  vp.addEventListener('mouseup',endPan);vp.addEventListener('mouseleave',endPan);
  vp.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();setZoom(historyZoom+(e.deltaY<0?0.5:-0.5));},{passive:false});
 }
 $('#history-search')?.addEventListener('input',e=>{const pos=e.target.selectionStart;historyQuery=e.target.value;page=1;render();$('#history-search')?.focus();$('#history-search')?.setSelectionRange(pos,pos);});
 const openContractModal=id=>{const r=(historyPayload?.contractRegistry||state.contractRegistry||[]).find(x=>x.id===id)||findRegistryRecord(id);if(!r)return toast('ไม่พบรายละเอียดสัญญา',true);modal('รายละเอียดสัญญา · '+r.contract,registryDetailHTML(state,r));$('#modal').style.width='1040px';$$('#modal [data-toggle-detail-tools],#modal [data-manage-people],#modal [data-detail-tools]').forEach(x=>x.remove());};
 $$('[data-history-contract]').forEach(el=>{el.addEventListener('click',()=>openContractModal(el.dataset.historyContract));el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openContractModal(el.dataset.historyContract);}});});
 const table=$('.asset-history-table');
 if(table)selectionAdapters.set(table.dataset.selectionKey,async ids=>{const asset=activeHistoryAsset(),rows=historyRows().filter(r=>ids.includes(r.id));await document.fonts.load('16px "TH SarabunPSK"');download(assetHistoryXlsxBlob(asset,rows,{...state.settings.p301,layout:state.settings.p301.historyLayouts?.[historyFunding]||{},year:historyYear==='all'?null:Number(historyYear)}),'ประวัติทรัพย์สิน-ที่เลือก.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');});
 $$('[data-jump-highways]').forEach(btn=>btn.onclick=()=>{
  const sectionId=String(btn.dataset.jumpHighways||'').trim();
  const routeCode=String(btn.dataset.jumpRoute||'').trim();
  const sectionCode=String(btn.dataset.jumpSection||'').trim();
  highwayState.tab='search';
  highwayState.selectedSectionId=sectionId;
  highwayState.filters={...highwayState.filters,query:sectionId?'':(sectionCode||routeCode),statusFilter:'all',routeId:''};
  highwayState.searchPage=1;
  view='highways';
  page=1;
  render();
 });
 if(!highwayState.loaded&&!highwayState.loading){
  const wasLoaded=highwayState.loaded;
  void loadHighwayRegistry({silent:true}).then(()=>{
   if(view==='assetHistory'&&!wasLoaded&&highwayState.loaded)render();
  });
 }
 if(!historyPayload&&!historyLoading&&!historyError)void loadAssetHistory();
}
const highwayState={
 tab:'search',
 mobilePane:'table',
 loading:false,
 loaded:false,
 error:'',
 isSyntheticFallback:false,
 registryData:null,
 pavementSegments:null,
 rowSegments:null,
 filters:{
  query:'',
  province:DEFAULT_HIGHWAY_CONFIG.defaultProvince,
  bureauCode:'',
  kmFrom:'',
  kmTo:'',
  statusFilter:'active',
  routeId:''
 },
 pavementFilters:{
  sectionId:'',
  surveyYear:'',
  surfaceType:'',
  side:'',
  query:''
 },
 rowFilters:{
  sectionId:'',
  side:'',
  widthMin:'',
  widthMax:'',
  query:''
 },
 selectedSectionId:'',
 selectedRouteId:'',
 selectedPavementId:'',
 selectedRowId:'',
 searchPage:1,
 routesPage:1,
 sectionsPage:1,
 pavementPage:1,
 rowPage:1,
 importState:{
  kind:'pavement_xml',
  surveyYear:2569,
  defaultSide:'both',
  defaultSectionId:'',
  sourceDatasetVersion:'',
  fileName:'',
  fileSha256:'',
  rawText:'',
  mappingOverrides:{},
  parsed:null,
  normalizedRows:[],
  summary:null,
  previewFilter:'all',
  activeBatch:null,
  activeBatchRows:[],
  batches:[],
  bundleCsvFileName:'',
  bundleCsvText:'',
  bundleCsvParsed:null,
  bundleZipFileName:'',
  bundleZipBuffer:null,
  bundleZipParsed:null,
  bundleMerged:null,
  bundleCommitResult:null,
  busy:false,
  error:''
 },
 auditDrawer:{open:false,entityKind:'all',entityId:'',title:''}
};
let highwayMapHandle=null,highwayLoadToken=0,highwayLoadPromise=null,highwayHasRegistrySnapshot=false;
function ensureHighwayRegistrySeed(){
 if(!highwayState.registryData||highwayState.isSyntheticFallback){
  highwayState.registryData={routes:[],sections:[],audit:[]};
  highwayState.excludedSampleIds=undefined;
  highwayState.pavementSegments=[];
  highwayState.rowSegments=[];
  highwayState.isSyntheticFallback=false;
 }
}
async function loadHighwayPhase2Cloud(){
 if(!(cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback))return;
 const token=highwayLoadToken,excluded=highwayState.excludedSampleIds;
 const stripSynthetic=rows=>filterRoadnetSampleSegments(rows,excluded);
 highwayState.pavementSegments=stripSynthetic(highwayState.pavementSegments);
 highwayState.rowSegments=stripSynthetic(highwayState.rowSegments);
 const [pavRes,rowRes,batchRes]=await Promise.allSettled([
  typeof cloud.loadHighwaySegmentsCloud==='function'?cloud.loadHighwaySegmentsCloud({kind:'pavement'}):Promise.resolve(null),
  typeof cloud.loadHighwaySegmentsCloud==='function'?cloud.loadHighwaySegmentsCloud({kind:'row'}):Promise.resolve(null),
  typeof cloud.loadHighwayImportBatchCloud==='function'?cloud.loadHighwayImportBatchCloud(null):Promise.resolve(null)
 ]);
 if(token!==highwayLoadToken||excluded!==highwayState.excludedSampleIds)return;
 if(pavRes.status==='fulfilled'&&Array.isArray(pavRes.value?.segments))highwayState.pavementSegments=stripSynthetic(pavRes.value.segments);
 if(rowRes.status==='fulfilled'&&Array.isArray(rowRes.value?.segments))highwayState.rowSegments=stripSynthetic(rowRes.value.segments);
 if(batchRes.status==='fulfilled'&&Array.isArray(batchRes.value?.batches))highwayState.importState.batches=batchRes.value.batches;
 return {pavement:pavRes.status==='fulfilled'&&Array.isArray(pavRes.value?.segments),row:rowRes.status==='fulfilled'&&Array.isArray(rowRes.value?.segments)};
}
async function loadHighwayRegistry(optionsOrForce=false){
 const opts=(optionsOrForce&&typeof optionsOrForce==='object')?optionsOrForce:{force:Boolean(optionsOrForce),silent:false};
 const force=Boolean(opts.force);
 const silent=Boolean(opts.silent);
 const renderAfter=Boolean(opts.renderAfter);
 if(highwayState.loading&&!force&&highwayLoadPromise)return highwayLoadPromise;
 const token=++highwayLoadToken;
 highwayState.loading=true;
 highwayState.error='';
 if(!silent&&view==='highways')render();
 highwayLoadPromise=(async()=>{
  try{
   if(cloudMode&&navigator.onLine&&typeof cloud.loadHighwayRegistryCloud==='function'){
    const data=await cloud.loadHighwayRegistryCloud({province:null,query:null,includeInactive:true});
    if(token!==highwayLoadToken)return;
    if(data&&Array.isArray(data.routes)&&Array.isArray(data.sections)){
     const {registry,excluded}=filterRoadnetSampleRegistry(data);
     highwayState.registryData=registry;
     highwayState.excludedSampleIds=excluded;
     highwayState.isSyntheticFallback=false;
     highwayHasRegistrySnapshot=true;
     const refreshed=await loadHighwayPhase2Cloud();
     if(token!==highwayLoadToken)return;
     highwayState.loaded=true;
     return refreshed;
    }else{
     throw Error('ฐานข้อมูลส่งข้อมูลทะเบียนไม่สมบูรณ์');
    }
   }else{
    throw Error('ยังไม่สามารถเชื่อมต่อทะเบียนทางหลวง');
   }
   highwayState.loaded=true;
  }catch(e){
   if(token!==highwayLoadToken)return;
   highwayState.error=e.message||'โหลดทะเบียนทางหลวงไม่สำเร็จ';
   if(!highwayHasRegistrySnapshot){
    ensureHighwayRegistrySeed();
   }
   highwayState.loaded=true;
  }finally{
   if(token===highwayLoadToken){
    highwayState.loading=false;
    highwayLoadPromise=null;
    if((!silent||renderAfter)&&(view==='highways'||view==='catalog'))render();
   }
  }
 })();
 return highwayLoadPromise;
}
/** Render highways from the current registry state. @returns {string} HTML; does not save business records. */
function highways(){
 if(!PN_PAGES.highways){
  loadHighwayPage(()=>{if(view==='highways')render();});
  return highwayPageError
   ? '<div class="notice" role="alert">โหลดหน้าทะเบียนทางหลวงไม่สำเร็จ <button type="button" class="btn" data-retry-highway-page>โหลดหน้าใหม่</button></div>'
   : '<div class="notice" role="status">กำลังโหลดทะเบียนทางหลวง…</div>';
 }
 ensureHighwayRegistrySeed();
 return PN_PAGES.highways({...getPageContext()});
}
function hwViewModel(){
 ensureHighwayRegistrySeed();
 return selectHighwayWorkspaceViewModel({
  state,
  registryData:highwayState.registryData,
  filters:highwayState.filters,
  selectedSectionId:highwayState.selectedSectionId,
  selectedRouteId:highwayState.selectedRouteId,
  config:state?.settings?.highwayConfig,
  isSyntheticFallback:highwayState.isSyntheticFallback
 });
}
function hwPavementViewModel(){
 ensureHighwayRegistrySeed();
 return selectPavementViewModel({
  registryData:highwayState.registryData,
  pavementSegments:highwayState.pavementSegments||[],
  filters:highwayState.pavementFilters,
  selectedSegmentId:highwayState.selectedPavementId,
  config:state?.settings?.highwayConfig
 });
}
function hwRowViewModel(){
 ensureHighwayRegistrySeed();
 return selectRowViewModel({
  registryData:highwayState.registryData,
  rowSegments:highwayState.rowSegments||[],
  filters:highwayState.rowFilters,
  selectedSegmentId:highwayState.selectedRowId,
  config:state?.settings?.highwayConfig
 });
}
function openHighwayRouteDialog(routeId=''){
 ensureHighwayRegistrySeed();
 const routes=highwayState.registryData.routes||[];
 const existing=routeId?routes.find(r=>r.id===routeId):null;
 const ownerVal=existing?(existing.networkOwnerCode??existing.network_owner_code??'DOH'):'DOH';
 const codeVal=existing?(existing.routeCode??existing.route_code??''):'';
 const nameVal=existing?(existing.officialName??existing.official_name??''):'';
 const classVal=existing?(existing.highwayClass??existing.highway_class??'ทางหลวงแผ่นดิน'):'ทางหลวงแผ่นดิน';
 const aliasesVal=existing&&Array.isArray(existing.aliases)?existing.aliases.join(', '):'';
 const validFromVal=existing?(existing.validFrom??existing.valid_from??''):'';
 const validToVal=existing?(existing.validTo??existing.valid_to??''):'';
 const classOpts=['ทางหลวงแผ่นดิน','ทางหลวงพิเศษ','ทางหลวงสัมปทาน','ทางหลวงท้องถิ่น'];
 if(classVal&&!classOpts.includes(classVal))classOpts.push(classVal);
 modal(existing?`แก้ไขสายทาง · ทล. ${codeVal}`:'เพิ่มสายทางหลวง',`<form id="hw-route-form"><p class="hint">รหัสสายทางคงเลขศูนย์นำหน้า (เช่น 0043) และแยกไม่ซ้ำตามเจ้าของโครงข่าย</p><div class="form-grid">${field('เจ้าของโครงข่าย','networkOwnerCode',ownerVal,'text','required maxlength="30"')}${field('หมายเลขทางหลวง (คงเลขศูนย์นำหน้า)','routeCode',codeVal,'text','required maxlength="30"')}${field('ชื่อสายทางทางการ','officialName',nameVal,'text','required maxlength="300"')}${selectField('ประเภททางหลวง','highwayClass',classOpts,classVal)}${field('ชื่อเรียกอื่น (คั่นด้วยจุลภาค)','aliases',aliasesVal,'text','maxlength="400"')}${field('วันเริ่มมีผล','validFrom',validFromVal||'','date')}${field('วันสิ้นสุดผลบังคับ','validTo',validToVal||'','date')}</div><p class="form-error" role="alert"></p>${buttons(existing?'บันทึกการแก้ไขสายทาง':'เพิ่มสายทาง')}</form>`,async f=>{
  const networkOwnerCode=normalizeHighwayCodeInput(f.get('networkOwnerCode'))||'DOH';
  const routeCode=normalizeHighwayCodeInput(f.get('routeCode'));
  const officialName=normalizeHighwayCodeInput(f.get('officialName'));
  const highwayClass=normalizeHighwayCodeInput(f.get('highwayClass'))||'ทางหลวงแผ่นดิน';
  const aliases=String(f.get('aliases')||'').split(',').map(x=>normalizeHighwayCodeInput(x)).filter(Boolean);
  const validFrom=String(f.get('validFrom')||'').trim()||null;
  const validTo=String(f.get('validTo')||'').trim()||null;
  if(!routeCode)throw Error('กรุณาระบุหมายเลขทางหลวง');
  if(!officialName)throw Error('กรุณาระบุชื่อสายทางทางการ');
  if(validFrom&&validTo&&validTo<validFrom)throw Error('วันสิ้นสุดผลบังคับต้องไม่น้อยกว่าวันเริ่มมีผล');
  const candidate={networkOwnerCode,routeCode};
  if(routes.some(r=>r.id!==existing?.id&&isSameNetworkRoute(r,candidate)))throw Error(`พบรหัสสายทาง ${routeCode} ซ้ำในเจ้าของโครงข่าย ${networkOwnerCode}`);
  const payload={...(existing?{id:existing.id}:{}),networkOwnerCode,routeCode,officialName,highwayClass,aliases,validFrom,validTo,isActive:existing?(existing.isActive??existing.is_active??true)!==false:true,sourceSystem:existing?(existing.sourceSystem??existing.source_system??'manual'):'manual'};
  if(cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.upsertHighwayRouteCloud==='function'){
   await cloud.upsertHighwayRouteCloud(payload);
   await loadHighwayRegistry(true);
  }else{
   const now=new Date().toISOString();
   const nextId=existing?.id||'HWY-R-LOCAL-'+uid();
   const beforeDoc=existing?clone(existing):null;
   const saved={...(existing||{}),...payload,id:nextId,updatedAt:now,createdAt:existing?.createdAt||existing?.created_at||now};
   if(existing){
    highwayState.registryData.routes=routes.map(r=>r.id===existing.id?saved:r);
   }else{
    highwayState.registryData.routes=[saved,...routes];
   }
   highwayState.registryData.audit=[{id:'LOCAL-AUDIT-'+uid(),entityKind:'route',entityId:nextId,action:existing?'update':'create',beforeDoc,afterDoc:saved,changedAt:now},...(highwayState.registryData.audit||[])];
   render();
  }
  toast(existing?'บันทึกการแก้ไขสายทางแล้ว':'เพิ่มสายทางหลวงแล้ว');
 });
}
function openHighwaySectionDialog(sectionId=''){
 ensureHighwayRegistrySeed();
 const routes=highwayState.registryData.routes||[];
 const sections=highwayState.registryData.sections||[];
 if(!routes.length)return toast('กรุณาเพิ่มสายทางหลวงก่อนเพิ่มตอนควบคุม',true);
 const existing=sectionId?sections.find(s=>s.id===sectionId):null;
 const routeOpts=routes.map(r=>({value:r.id,label:`${r.networkOwnerCode??r.network_owner_code??'DOH'} · ทล.${r.routeCode??r.route_code??''} · ${r.officialName??r.official_name??''}`}));
 const curRouteId=existing?(existing.routeId??existing.route_id??routes[0].id):(highwayState.filters.routeId||routes[0].id);
 const curKmStart=existing?formatKmPlusFromMetres(existing.kmStartM??existing.km_start_m):'0+000';
 const curKmEnd=existing?formatKmPlusFromMetres(existing.kmEndM??existing.km_end_m):'';
 const curGeom=existing?(existing.referenceGeom??existing.reference_geom??null):null;
 modal(existing?`แก้ไขตอนควบคุม · ${existing.sectionCode??existing.section_code??''}`:'เพิ่มตอนควบคุมทางหลวง',`<form id="hw-section-form"><p class="hint">กม. ใช้รูปแบบเช่น 0+000 หรือ 94+952 (ต้องมี กม.สิ้นสุด มากกว่า กม.เริ่มต้น) · พิกัด GeoJSON ใช้ [lon, lat]</p><div class="form-grid">${selectField('สายทางอ้างอิง','routeId',routeOpts,curRouteId)}${field('รหัสตอนควบคุม (คงเลขศูนย์นำหน้า)','sectionCode',existing?(existing.sectionCode??existing.section_code??''):'','text','required maxlength="30"')}${field('ชื่อตอนควบคุม','sectionName',existing?(existing.sectionName??existing.section_name??''):'','text','required maxlength="300"')}${field('ต้นทาง','originName',existing?(existing.originName??existing.origin_name??''):'','text','maxlength="200"')}${field('ปลายทาง','destinationName',existing?(existing.destinationName??existing.destination_name??''):'','text','maxlength="200"')}${field('กม. เริ่มต้น','kmStartText',curKmStart==='–'?'':curKmStart,'text','required placeholder="เช่น 0+000 หรือ 94+952"')}${field('กม. สิ้นสุด','kmEndText',curKmEnd==='–'?'':curKmEnd,'text','required placeholder="เช่น 98+427"')}${selectField('ทิศอ้างอิง กม.','kmDirectionStatus',[{value:'ascending',label:'กม. เพิ่มขึ้นตามแนว (ascending)'},{value:'reversed',label:'กม. ย้อนทิศ (reversed)'},{value:'unconfirmed',label:'รอยืนยัน (unconfirmed)'}],existing?(existing.kmDirectionStatus??existing.km_direction_status??'unconfirmed'):'unconfirmed')}${field('รหัสสำนัก (สทล.)','bureauCode',existing?(existing.bureauCode??existing.bureau_code??''):'','text','maxlength="60"')}${field('รหัสแขวงทางหลวง','districtCode',existing?(existing.districtCode??existing.district_code??''):'','text','maxlength="60"')}${field('รหัสหมวดทางหลวง','subdistrictCode',existing?(existing.subdistrictCode??existing.subdistrict_code??''):'','text','maxlength="60"')}${field('จังหวัด','provinceName',existing?(existing.provinceName??existing.province_name??DEFAULT_HIGHWAY_CONFIG.defaultProvince):DEFAULT_HIGHWAY_CONFIG.defaultProvince,'text','required maxlength="100"')}${field('อำเภอ','amphoeName',existing?(existing.amphoeName??existing.amphoe_name??''):'','text','maxlength="120"')}${field('ตำบล','tambonName',existing?(existing.tambonName??existing.tambon_name??''):'','text','maxlength="120"')}${field('แนวเส้น GeoJSON (LineString / MultiLineString — เว้นว่างได้)','referenceGeomText',curGeom?JSON.stringify(curGeom):'','textarea','rows="3" placeholder=\'{"type":"LineString","coordinates":[[101.1824,6.8421],[101.2112,6.8519]]}\'')}</div><p class="form-error" role="alert"></p>${buttons(existing?'บันทึกการแก้ไขตอนควบคุม':'เพิ่มตอนควบคุม')}</form>`,async f=>{
  const candidate={
   ...(existing?{id:existing.id}:{}),
   routeId:f.get('routeId'),
   sectionCode:f.get('sectionCode'),
   sectionName:f.get('sectionName'),
   originName:f.get('originName'),
   destinationName:f.get('destinationName'),
   kmStartM:f.get('kmStartText'),
   kmEndM:f.get('kmEndText'),
   kmDirectionStatus:f.get('kmDirectionStatus'),
   bureauCode:f.get('bureauCode'),
   districtCode:f.get('districtCode'),
   subdistrictCode:f.get('subdistrictCode'),
   provinceName:f.get('provinceName'),
   amphoeName:f.get('amphoeName'),
   tambonName:f.get('tambonName'),
   referenceGeom:String(f.get('referenceGeomText')||'').trim()||null,
   isActive:existing?(existing.isActive??existing.is_active??true)!==false:true
  };
  const check=validateControlSectionInput(candidate,routes,sections);
  if(!check.valid)throw Error(check.error);
  if(check.warnings?.length)toast(check.warnings[0],false);
  const payload={...check.normalized,sourceSystem:existing?(existing.sourceSystem??existing.source_system??'manual'):'manual'};
  if(cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.upsertHighwaySectionCloud==='function'){
   await cloud.upsertHighwaySectionCloud(payload);
   await loadHighwayRegistry(true);
  }else{
   const now=new Date().toISOString();
   const nextId=existing?.id||'HWY-S-LOCAL-'+uid();
   const beforeDoc=existing?clone(existing):null;
   const prevGeom=existing?(existing.referenceGeom??existing.reference_geom??null):null;
   const prevRev=Number(existing?(existing.geometryRevision??existing.geometry_revision):1)||1;
   const geomChanged=JSON.stringify(prevGeom)!==JSON.stringify(payload.referenceGeom);
   const saved={...(existing||{}),...payload,id:nextId,geometryRevision:existing?(geomChanged?prevRev+1:prevRev):1,updatedAt:now,createdAt:existing?.createdAt||existing?.created_at||now};
   if(existing){
    highwayState.registryData.sections=sections.map(s=>s.id===existing.id?saved:s);
   }else{
    highwayState.registryData.sections=[saved,...sections];
   }
   highwayState.registryData.audit=[{id:'LOCAL-AUDIT-'+uid(),entityKind:'section',entityId:nextId,action:existing?'update':'create',beforeDoc,afterDoc:saved,changedAt:now},...(highwayState.registryData.audit||[])];
   highwayState.selectedSectionId=nextId;
   render();
  }
  toast(existing?'บันทึกการแก้ไขตอนควบคุมแล้ว':'เพิ่มตอนควบคุมทางหลวงแล้ว');
 });
 $('#modal').style.width='920px';
}
function toggleHighwayActiveRecord(entityKind,targetId,nextActive){
 ensureHighwayRegistrySeed();
 const isRoute=entityKind==='route';
 const list=isRoute?(highwayState.registryData.routes||[]):(highwayState.registryData.sections||[]);
 const item=list.find(x=>x.id===targetId);
 if(!item)return;
 const label=isRoute?`ทล. ${item.routeCode??item.route_code??''}`:`ตอน ${item.sectionCode??item.section_code??''} (${item.sectionName??item.section_name??''})`;
 confirmAction(`${nextActive?'เปิดใช้งาน':'ปิดใช้งาน'}${isRoute?'สายทาง':'ตอนควบคุม'} ${label}`,nextActive?'นำรายการนี้กลับมาแสดงในทะเบียนใช้งานปกติ':'ซ่อนรายการนี้จากการใช้งานปกติโดยเก็บประวัติและการอ้างอิงทั้งหมดไว้ (Soft Deactivate)',async()=>{
  if(cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.toggleHighwayActiveCloud==='function'){
   await cloud.toggleHighwayActiveCloud(entityKind,targetId,nextActive);
   await loadHighwayRegistry(true);
  }else{
   const now=new Date().toISOString();
   const beforeDoc=clone(item);
   const updated={...item,isActive:nextActive,updatedAt:now};
   if(isRoute)highwayState.registryData.routes=list.map(x=>x.id===targetId?updated:x);
   else highwayState.registryData.sections=list.map(x=>x.id===targetId?updated:x);
   highwayState.registryData.audit=[{id:'LOCAL-AUDIT-'+uid(),entityKind,entityId:targetId,action:nextActive?'reactivate':'deactivate',beforeDoc,afterDoc:updated,changedAt:now},...(highwayState.registryData.audit||[])];
   render();
  }
  toast(`${nextActive?'เปิดใช้งาน':'ปิดใช้งาน'} ${label} แล้ว`);
 });
}
function openHighwayAuditDrawer(entityKind,entityId){
 ensureHighwayRegistrySeed();
 const vm=hwViewModel();
 let title='ประวัติการแก้ไขทะเบียนทางหลวง';
 if(entityKind==='route'){
  const r=vm.filteredRoutes.find(x=>x.id===entityId)||highwayState.registryData.routes.find(x=>x.id===entityId);
  if(r)title=`ประวัติสายทาง · ทล. ${r.routeCode??r.route_code??''}`;
 }else if(entityKind==='section'){
  const s=vm.filteredSections.find(x=>x.id===entityId)||highwayState.registryData.sections.find(x=>x.id===entityId);
  if(s)title=`ประวัติตอนควบคุม · ${s.sectionCode??s.section_code??''} ${s.sectionName??s.section_name??''}`;
 }
 highwayState.auditDrawer={open:true,entityKind,entityId,title};
 render();
}
function syncHighwayLineStylePanel(section){
 const panel = $('[data-hw-line-style-panel]');
 const form = panel?.querySelector('form');
 if (!form) return;
 const routeId = section?.routeId == null ? '' : String(section.routeId);
 const style = section?.hasGeometry && !highwayState.isSyntheticFallback
  ? highwayStylePreviewForRegistry(highwayState).get(routeId) : null;
 panel.hidden = !style;
 if (!style) {
  panel.open = false;
  form.dataset.hwLineStylePreview = '';
  return;
 }
 if (form.dataset.hwLineStylePreview === routeId) return;
 panel.querySelector('summary').textContent = 'ปรับรูปแบบเส้นของสาย ทล. ' + section.routeCode;
 form.dataset.hwLineStylePreview = routeId;
 for (const key of ['color','width','borderColor','borderWidth']) form.elements.namedItem(key).value = style[key];
 form.querySelector('output').textContent = '';
}

function setHighwayMapCollapsed(collapsed){
 const isPav=highwayState.tab==='pavement',isRow=highwayState.tab==='row';
 const isBrowse = highwayState.tab === 'routes' || highwayState.tab === 'sections';
 const layout=$(isBrowse?'[data-hw-browse-layout]':isPav?'[data-hw-pavement-layout]':isRow?'[data-hw-row-layout]':'[data-hw-search-layout]');
 if(!layout)return;
 highwayState[isBrowse?highwayState.tab+'MapCollapsed':isPav?'pavementMapCollapsed':isRow?'rowMapCollapsed':'searchMapCollapsed']=collapsed;
 if(window.matchMedia('(max-width:640px)').matches){
  highwayState.mobilePane=collapsed?'table':'map';render();
  $('[data-hw-map-collapse]')?.focus();return;
 }
 if(collapsed&&layout.classList.contains('is-map-expanded-layout'))layout.querySelector('[data-hw-map-expand]')?.click();
 layout.classList.toggle('is-map-collapsed',collapsed);
 const button=isBrowse?$('[data-hw-map-collapse]'):layout.querySelector('[data-hw-map-collapse]');
 if(button){
  const label=collapsed?'แสดงแผนที่':'ซ่อนแผนที่';
  button.setAttribute('aria-label',label);button.title=label;
  button.setAttribute('aria-expanded',String(!collapsed));
 }
 if(!collapsed)requestAnimationFrame(()=>{
  try{highwayMapHandle?.map?.resize?.();}catch{}
 });
}
function refreshHighwayRouteColors(){
 const styles=visibleHighwayLineStyles(highwayState);
 updateHighwayMap(highwayMapHandle,{routeLineStyles:styles});
 for(const swatch of $$('[data-hw-route-swatch]')){
  const color=styles?.get(swatch.dataset.hwRouteSwatch)?.color;
  swatch.hidden=!color;
  if(color)swatch.style.setProperty('--hw-route-color',color);
  else swatch.style.removeProperty('--hw-route-color');
 }
}

function bindHighwayRoadManager(){
 const launcher=$('[data-hw-open-road-manager]');
 if(!launcher)return;
 const dialog=$('#hw-road-manager');
 if(!dialog){
  launcher.onclick=()=>{
   highwayState.roadManagerReturnTab=highwayState.tab;
   highwayState.roadManagerOpen=true;
   highwayState.tab='search';
   render();
  };
  return;
 }
 const panel=dialog.querySelector('[data-hw-manager-tools]'), host=dialog.querySelector('[data-hw-manager-map]');
 const select=dialog.querySelector('#hw-manager-section'), hint=dialog.querySelector('[data-hw-manager-selection]');
 const mapPane=$('#hw-longdo-map')?.closest('.hw-map-pane');
 const moved=[];
 const resize=()=>requestAnimationFrame(()=>{
  if(!mapPane?.isConnected)return;
  try{highwayMapHandle?.map?.resize?.();}catch{}
 });
 const place=(node,destination)=>{
  const placeholder=document.createComment('highway manager');
  node.before(placeholder);destination.append(node);moved.push([node,placeholder]);
 };
 const section=()=>hwViewModel().filteredSections.find(row=>row.id===highwayState.selectedSectionId);
 const sync=()=>{
  const current=section();
  select.value=current?.id??'';
  hint.textContent=current ? (current.hasGeometry ? current.kmStartLabel+' – '+current.kmEndLabel : 'ตอนนี้ยังไม่มีแนวเส้นให้แก้') : (select.disabled ? 'ไม่พบตอนควบคุมจากตัวกรองปัจจุบัน' : 'เลือกตอนควบคุมเพื่อดูบนแผนที่');
  for(const button of dialog.querySelectorAll('[data-hw-manager-existing]')){
   const action=button.dataset.hwManagerExisting;
   if(action==='add')continue;
   button.disabled=!current;
   if(action==='active')button.textContent=current?.isActive===false?'เปิดใช้งานตอนควบคุม':'ปิดใช้งานตอนควบคุม';
  }
 };
 dialog.syncRoadManager=sync;
 select.onchange=()=>{
  if(select.value)focusHighwaySectionOnMap(select.value,false);
  else sync();
 };
 const show=()=>{
  if(dialog.open||!mapPane||!panel||!host)return;
  highwayState.roadManagerOpen=true;
  place(mapPane,host);
  sync();
  dialog.showModal();
  resize();
 };
 launcher.onclick=show;
 let openExisting=null;
 dialog.addEventListener('close',()=>{
  highwayState.roadManagerOpen=false;
  for(const tool of panel.querySelectorAll('#hw-reference-preview, #hw-reference-editor'))tool.open=false;
  for(const [node,placeholder] of moved.splice(0).reverse()) if(placeholder.isConnected)placeholder.replaceWith(node);
  resize();
  const prior=highwayState.roadManagerReturnTab;
  highwayState.roadManagerReturnTab=null;
  if(prior && prior!=='search'){
   highwayState.tab=prior;
   render();
  }
  if(openExisting){const next=openExisting;openExisting=null;next();}
  else $('[data-hw-open-road-manager]')?.focus({preventScroll:true});
 });
 dialog.querySelector('[data-hw-manager-close]').onclick=()=>dialog.close();
 for(const button of dialog.querySelectorAll('[data-hw-manager-existing]'))button.onclick=()=>{
  if(!canManageHighwayRoadManager({synthetic:highwayState.isSyntheticFallback})){
   toast('ยังไม่สามารถโหลดตอนควบคุมจากทะเบียนจริงได้',true);
   return;
  }
  const action=button.dataset.hwManagerExisting,current=section();
  if(action!=='add'&&!current)return;
  openExisting=action==='add'?()=>openHighwaySectionDialog()
   :action==='edit'?()=>openHighwaySectionDialog(current.id)
   :()=>toggleHighwayActiveRecord('section',current.id,current.isActive===false);
  dialog.close();
 };
 if(highwayState.roadManagerOpen)show();
}
function focusHighwaySectionOnMap(sectionId,switchMobile=false){
 highwayState.selectedSectionId=sectionId;
 if(switchMobile)highwayState.mobilePane='map';
 const vm=hwViewModel();
 const sec=vm.filteredSections.find(s=>s.id===sectionId)||vm.selectedSection;
 if(!['search','routes','sections'].includes(highwayState.tab)){
  highwayState.tab='search';
  render();
  return;
 }
 if(['routes','sections'].includes(highwayState.tab))highwayState.browseMapFocusSectionId=sectionId;
 if(switchMobile){
  const split=$('#app .hw-split-layout');
  split?.classList.toggle('is-mobile-map',true);
  split?.classList.toggle('is-mobile-table',false);
  $$('[data-hw-mobile-pane]').forEach(b=>{
   const on=b.dataset.hwMobilePane==='map';
   b.classList.toggle('primary',on);
   b.setAttribute('aria-pressed',String(on));
  });
  try{highwayMapHandle?.map?.resize?.();}catch{}
 }
 $$('[data-hw-select-section]').forEach(row=>{
  const on=row.dataset.hwSelectSection===sectionId;
  row.classList.toggle('is-selected',on);
  row.setAttribute('aria-selected',String(on));
 });
 const sub=$('#app .hw-map-pane .hw-pane-head .sub:not([data-hw-construction-scope])');
 if(sub&&sec){
  sub.textContent=`ทล. ${sec.routeCode} ตอน ${sec.sectionCode} · ${sec.sectionName} (${sec.kmStartLabel} – ${sec.kmEndLabel})`;
 }
 const focusBtn=$('#app .hw-map-pane [data-hw-action="focus-map"]');
 if(focusBtn)focusBtn.disabled=!sec;
 syncHighwayLineStylePanel(sec);
 $('#hw-road-manager')?.syncRoadManager?.();
 if(highwayMapHandle){
  updateHighwayMap(highwayMapHandle,{layerMode:'sections',features:vm.mapFeatures,selectedSectionId:sectionId});
  if(sec){
   const zoomed=zoomToHighwaySection(highwayMapHandle,sec);
   if(!sec.hasGeometry||!zoomed){
    if(!sec.hasGeometry)toast('ตอนที่เลือกยังไม่มีแนวเส้น GeoJSON — แสดงตารางข้อมูลต่อเนื่อง');
   }
  }
 }
}
function focusHighwayPhase2FeatureOnMap(tabKind,featureId,switchMobile=false){
 const isPav=tabKind==='pavement';
 if(isPav)highwayState.selectedPavementId=featureId;
 else highwayState.selectedRowId=featureId;
 if(switchMobile)highwayState.mobilePane='map';
 const vm=isPav?hwPavementViewModel():hwRowViewModel();
 const item=vm.filteredSegments.find(s=>s.id===featureId)||vm.selectedSegment;
 if(highwayState.tab!==tabKind){
  highwayState.tab=tabKind;
  render();
  return;
 }
 if(switchMobile){
  const split=$('#app .hw-split-layout');
  split?.classList.toggle('is-mobile-map',true);
  split?.classList.toggle('is-mobile-table',false);
  $$('[data-hw-mobile-pane]').forEach(b=>{
   const on=b.dataset.hwMobilePane==='map';
   b.classList.toggle('primary',on);
   b.setAttribute('aria-pressed',String(on));
  });
  try{highwayMapHandle?.map?.resize?.();}catch{}
 }
 const selAttr=isPav?'data-hw-select-pavement':'data-hw-select-row';
 $$(`[${selAttr}]`).forEach(row=>{
  const on=row.getAttribute(selAttr)===featureId;
  row.classList.toggle('is-selected',on);
  row.setAttribute('aria-selected',String(on));
 });
 const sub=$('#app .hw-map-pane .hw-pane-head .sub');
 if(sub&&item){
  sub.textContent=isPav
   ?`ทล. ${item.routeCode} ตอน ${item.sectionCode} · ${item.surfaceType} (${item.kmStartLabel} – ${item.kmEndLabel})`
   :`ทล. ${item.routeCode} ตอน ${item.sectionCode} · ${item.sideLabel} (ซ้าย ${item.rowWidthLeftM??'–'} / ขวา ${item.rowWidthRightM??'–'} ม.)`;
 }
 const focusBtn=$('#app .hw-map-pane [data-hw-action^="focus-"]');
 const mapItem=isPav?vm.mapFeatures.find(s=>s.id===item?.id):item;
 if(focusBtn)focusBtn.disabled=!mapItem?.hasGeometry;
 if(highwayMapHandle){
  updateHighwayMap(highwayMapHandle,{layerMode:tabKind,features:vm.mapFeatures,selectedSectionId:featureId});
  if(item){
   const zoomed=mapItem&&zoomToHighwaySection(highwayMapHandle,mapItem);
   if(!item.hasGeometry||!zoomed){
    if(!item.hasGeometry)toast('ช่วงที่เลือกยังไม่มีแนวเส้น GeoJSON — แสดงตารางข้อมูลต่อเนื่อง');
   }
  }
 }
}
function hwBuildImportMappingArg(){
 const ov=highwayState.importState.mappingOverrides||{};
 const entries=Object.entries(ov).filter(([,v])=>String(v||'').trim()!=='');
 if(!entries.length)return undefined;
 return {fields:Object.fromEntries(entries.map(([k,v])=>[k,{source:String(v).trim()}]))};
}
async function hwComputeSha256(text){
 if(typeof sha256Hex==='function'){
  try{return await sha256Hex(text);}catch{}
 }
 if(globalThis.crypto?.subtle){
  const buf=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(text??'')));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
 }
 let h1=0x811c9dc5,h2=0x9e3779b9;
 const str=String(text??'');
 for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,0x01000193);h2=Math.imul(h2^c,0x85ebca6b);}
 return ((h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0')).repeat(4);
}
function hwRecomputeRegistryBundle(){
 const imp=highwayState.importState;
 if(!imp.bundleCsvParsed&&!imp.bundleZipParsed){
  imp.bundleMerged=null;
  imp.bundleCommitResult=null;
  return;
 }
 imp.bundleMerged=mergeRegistrySources(imp.bundleCsvParsed,imp.bundleZipParsed);
 imp.bundleCommitResult=null;
 imp.error='';
}
let hwRegistryFileRequest=0;
function hwInvalidateRegistryFileRead(imp){
 hwRegistryFileRequest++;
 imp.bundleReading=false;
}
function hwClearCurrentImport({renderAfter=true}={}){
 const imp=highwayState.importState;
 if(imp.busy)return;
 hwInvalidateRegistryFileRead(imp);
 Object.assign(imp,{fileName:'',fileSha256:'',rawText:'',parsed:null,normalizedRows:[],summary:null,activeBatch:null,activeBatchRows:[],defaultSectionId:'',bundleCsvFileName:'',bundleCsvText:'',bundleCsvParsed:null,bundleZipFileName:'',bundleZipBuffer:null,bundleZipParsed:null,bundleMerged:null,bundleCommitResult:null,error:''});
 if(renderAfter)render();
}
async function hwReadRegistryImportFile(kind,file){
 const imp=highwayState.importState;
 if(imp.busy)return;
 const request=++hwRegistryFileRequest;
 const current=()=>request===hwRegistryFileRequest&&highwayState.importState===imp;
 imp.bundleReading=true;
 // A new file replaces the previous preview; a ZIP never rides along with a CSV.
 Object.assign(imp,{bundleCsvFileName:'',bundleCsvText:'',bundleCsvParsed:null,
  bundleZipFileName:'',bundleZipBuffer:null,bundleZipParsed:null,error:''});
 hwRecomputeRegistryBundle();
 render();
 try{
  if(kind==='csv'){
   const text=await file.text();
   if(!current())return;
   const parsed=parseRegistryCsv(text);
   Object.assign(imp,{bundleCsvFileName:file.name,bundleCsvText:text,bundleCsvParsed:parsed});
  }else{
   const buffer=await file.arrayBuffer();
   const parsed=await parseShapefileZip(buffer);
   if(!current())return;
   Object.assign(imp,{bundleZipFileName:file.name,bundleZipBuffer:buffer,bundleZipParsed:parsed});
  }
  hwRecomputeRegistryBundle();
 }catch(err){
  if(!current())return;
  imp.error=err.message||(kind==='csv'?'ไม่สามารถอ่านไฟล์ Roadnet CSV ได้':'ไม่สามารถอ่านไฟล์ Shapefile .zip ได้');
 }
 if(current()){
  imp.bundleReading=false;
  render();
 }
}
function hwReparseCurrentImport(){
 const imp=highwayState.importState;
 if(imp.kind==='registry_bundle'){
  hwRecomputeRegistryBundle();
  return;
 }
 if(!imp.rawText){
  imp.parsed=null;imp.normalizedRows=[];imp.summary=null;
  return;
 }
 ensureHighwayRegistrySeed();
 const mapping=hwBuildImportMappingArg();
 const sections=highwayState.registryData.sections||[];
 const routes=highwayState.registryData.routes||[];
 const defaultSecId=String(imp.defaultSectionId||'').trim();
 const defaultSec=defaultSecId?sections.find(s=>String(s.id)===defaultSecId):null;
 const defaultRoute=defaultSec?routes.find(r=>String(r.id)===String(defaultSec.routeId??defaultSec.route_id)):null;
 const defaultRouteCode=defaultSec?String(defaultRoute?.routeCode??defaultRoute?.route_code??defaultSec.routeCode??defaultSec.route_code??''):'';
 const defaultSectionCode=defaultSec?String(defaultSec.sectionCode??defaultSec.section_code??''):'';
 const parseOpts=defaultSecId?{defaultSectionId:defaultSecId,defaultRouteCode,defaultSectionCode}:undefined;
 const isXml=/^\s*</.test(imp.rawText)||/\.(xml|gml)$/i.test(imp.fileName||'');
 const parsed=isXml?parsePavementGml(imp.rawText,mapping):parseRowCsv(imp.rawText,mapping,parseOpts);
 const normalizedRows=normalizeImportBatch(parsed,{
  sections,
  routes,
  surveyYear:imp.surveyYear||2569,
  defaultSurveyYear:imp.surveyYear||2569,
  defaultSide:imp.defaultSide||'both',
  defaultSectionId:defaultSecId,
  defaultRouteCode,
  defaultSectionCode
 });
 const summary=summarizeImportBatch(normalizedRows,parsed);
 imp.parsed=parsed;
 imp.normalizedRows=normalizedRows;
 imp.summary=summary;
 imp.activeBatch=null;
 imp.activeBatchRows=[];
 imp.error='';
}
function hwLocalStageBatch(payload){
 const imp=highwayState.importState;
 const dup=(imp.batches||[]).find(b=>b.file_sha256===payload.file_sha256&&(b.status==='staged'||b.status==='committed'));
 if(dup)throw Error(`ไฟล์นี้ถูกพักหรือยืนยันนำเข้าแล้ว (SHA-256 ซ้ำกับชุด ${dup.id})`);
 const seenKeys=new Map();
 const rows=(payload.rows||[]).map(r=>{
  const errs=[...(r.errors||[])];
  const warns=[...(r.warnings||[])];
  const n=r.normalized?clone(r.normalized):null;
  if(n&&!errs.length){
   const yearVal=n.survey_year??payload.survey_year??2568;
   if(payload.kind==='pavement_xml')n.survey_year=yearVal;
   const sideVal=n.side||'both';
   const laneVal=n.lane||'all';
   const key=payload.kind==='pavement_xml'
    ?`${n.section_id}|${yearVal}|${sideVal}|${laneVal}`
    :`${n.section_id}|${sideVal}`;
   const prevList=seenKeys.get(key)||[];
   if(prevList.some(p=>kmIntervalsOverlap(p.km_start_m,p.km_end_m,n.km_start_m,n.km_end_m))){
    errs.push('intra_batch_overlap');
   }else{
    prevList.push({km_start_m:n.km_start_m,km_end_m:n.km_end_m});
    seenKeys.set(key,prevList);
   }
  }
  return {id:'LOCAL-ROW-'+uid(),row_no:r.row_no,raw:r.raw||{},normalized:n,errors:errs,warnings:warns,target_id:null};
 });
 const batch={
  id:'LOCAL-BATCH-'+uid(),
  kind:payload.kind,
  file_name:payload.file_name,
  file_sha256:payload.file_sha256,
  source_dataset_version:payload.source_dataset_version||null,
  status:'staged',
  row_count:rows.length,
  error_count:rows.filter(r=>r.errors.length>0).length,
  warning_count:rows.filter(r=>r.warnings.length>0).length,
  committed_count:0,
  skipped_count:0,
  created_at:new Date().toISOString(),
  committed_at:null,
  discarded_at:null,
  _localRows:rows
 };
 imp.batches=[batch,...(imp.batches||[])];
 return {batch,rows};
}
function hwLocalCommitBatch(batchId){
 const imp=highwayState.importState;
 const batch=(imp.batches||[]).find(b=>b.id===batchId);
 if(!batch)throw Error('ไม่พบชุดนำเข้าที่ต้องการ');
 if(batch.status==='committed')return {batch,committed:batch.committed_count,skipped:batch.skipped_count,already_committed:true};
 if(batch.status!=='staged')throw Error('ไม่สามารถยืนยันชุดนำเข้าที่ถูกยกเลิกแล้ว');
 ensureHighwayRegistrySeed();
 const isPav=batch.kind==='pavement_xml';
 const targetList=isPav?(highwayState.pavementSegments||[]):(highwayState.rowSegments||[]);
 const rows=batch._localRows||[];
 let committed=0,skipped=0;
 for(const row of rows){
  if(row.errors.length||!row.normalized){skipped++;continue;}
  const n=row.normalized;
  const matchKey=seg=>isPav
   ?(String(seg.section_id??seg.sectionId)===String(n.section_id)&&Number(seg.survey_year??seg.surveyYear)===Number(n.survey_year)&&String(seg.side||'both')===String(n.side||'both')&&String(seg.lane||'all')===String(n.lane||'all'))
   :(String(seg.section_id??seg.sectionId)===String(n.section_id)&&String(seg.side||'both')===String(n.side||'both'));
  const activeSameKey=targetList.filter(s=>(s.is_active??s.isActive??true)!==false&&matchKey(s));
  const exact=activeSameKey.find(s=>Number(s.km_start_m??s.kmStartM)===Number(n.km_start_m)&&Number(s.km_end_m??s.kmEndM)===Number(n.km_end_m));
  const partial=activeSameKey.find(s=>!(Number(s.km_start_m??s.kmStartM)===Number(n.km_start_m)&&Number(s.km_end_m??s.kmEndM)===Number(n.km_end_m))&&kmIntervalsOverlap(Number(s.km_start_m??s.kmStartM),Number(s.km_end_m??s.kmEndM),n.km_start_m,n.km_end_m));
  if(partial){
   row.errors=[...row.errors,'existing_overlap'];
   skipped++;
   continue;
  }
  if(exact){
   const geomChanged=JSON.stringify(exact.geometry??null)!==JSON.stringify(n.geometry??null);
   Object.assign(exact,{...n,id:exact.id,geometry_revision:(Number(exact.geometry_revision)||1)+(geomChanged?1:0),source_batch_id:batch.id,is_active:true,source_system:'local_import'});
   row.target_id=exact.id;
  }else{
   const newSeg={...n,id:(isPav?'HWY-PAV-LOC-':'HWY-ROW-LOC-')+uid(),geometry_revision:1,source_batch_id:batch.id,is_active:true,source_system:'local_import'};
   targetList.push(newSeg);
   row.target_id=newSeg.id;
  }
  committed++;
 }
 if(isPav)highwayState.pavementSegments=targetList;
 else highwayState.rowSegments=targetList;
 batch.status='committed';
 batch.committed_count=committed;
 batch.skipped_count=skipped;
 batch.error_count=rows.filter(r=>r.errors.length>0).length;
 batch.committed_at=new Date().toISOString();
 return {batch,committed,skipped,already_committed:false};
}
function hwLocalDiscardBatch(batchId){
 const imp=highwayState.importState;
 const batch=(imp.batches||[]).find(b=>b.id===batchId);
 if(!batch)throw Error('ไม่พบชุดนำเข้าที่ต้องการ');
 if(batch.status!=='staged')throw Error('ยกเลิกได้เฉพาะชุดนำเข้าที่อยู่ในสถานะ staged เท่านั้น');
 batch.status='discarded';
 batch.discarded_at=new Date().toISOString();
 return {batch};
}
async function stageCurrentHighwayImport(){
 
 const imp=highwayState.importState;
 if(!imp.summary?.canStage)throw Error('กรุณาเลือกไฟล์ที่ผ่านการตรวจโครงสร้างก่อนพักข้อมูล');
 const payload={
  kind:imp.kind||'pavement_xml',
  file_name:imp.fileName||'import.csv',
  file_sha256:imp.fileSha256,
  source_dataset_version:imp.sourceDatasetVersion||null,
  survey_year:imp.surveyYear?Number(imp.surveyYear):null,
  default_section_id:imp.defaultSectionId||null,
  rows:(imp.normalizedRows||[]).map(r=>({
   row_no:r.sourceIndex,
   raw:r.raw||{},
   normalized:r.normalized||null,
   errors:r.errors||[],
   warnings:r.warnings||[]
  }))
 };
 imp.busy=true;imp.error='';render();
 try{
  const useCloud=cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.stageHighwayImportCloud==='function';
  const res=useCloud?await cloud.stageHighwayImportCloud(payload):hwLocalStageBatch(payload);
  imp.activeBatch=res.batch||null;
  imp.activeBatchRows=Array.isArray(res.rows)?res.rows:[];
  if(useCloud)await loadHighwayPhase2Cloud();
  toast(`พักข้อมูลชุดนำเข้าเรียบร้อย (${imp.activeBatch?.row_count??0} แถว)`);
 }catch(e){
  imp.error=e.message||'พักข้อมูลชุดนำเข้าไม่สำเร็จ';
  toast(imp.error,true);
 }finally{
  imp.busy=false;
  render();
 }
}
async function commitRegistryBundleImport(){
 
 const imp=highwayState.importState;
 if(imp.busy||imp.bundleReading)return;
 const merged=imp.bundleMerged;
 const sourceDatasetVersion=imp.sourceDatasetVersion||null;
 if(imp.bundleCsvParsed&&imp.bundleZipParsed)throw Error('กรุณานำเข้าทะเบียน CSV และแนวเส้น ZIP แยกกัน');
 if(!merged)throw Error('กรุณาเลือกไฟล์ทะเบียน CSV หรือไฟล์แนวเส้น ZIP ก่อนนำเข้า');
 const allowGeometry=Boolean(imp.bundleZipParsed);
 if(merged.errors?.length)throw Error('กรุณาแก้ไขข้อผิดพลาดระดับไฟล์ก่อนนำเข้าทะเบียนทางหลวง');
 if(!merged.routes?.length&&!merged.sections?.length)throw Error('ไม่พบข้อมูลสายทางหรือตอนควบคุมสำหรับนำเข้า');
 ensureHighwayRegistrySeed();
 imp.busy=true;imp.error='';render();
 try{
  const useCloud=cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.upsertHighwayRouteCloud==='function'&&typeof cloud.upsertHighwaySectionCloud==='function';
  const existingRoutes=[...(highwayState.registryData?.routes||[])];
  const existingSections=[...(highwayState.registryData?.sections||[])];
  if(imp.bundleCsvParsed&&!allowGeometry){
   // Validate the whole CSV before upserting any route. Shared boundaries and exact updates are valid.
   for(const sec of merged.sections){
    const route=existingRoutes.find(r=>isSameNetworkRoute(r,{networkOwnerCode:'DOH',routeCode:String(sec.route_code||'')}));
    if(!route?.id)continue;
    const start=Number(sec.km_start_m),end=Number(sec.km_end_m);
    const overlaps=existingSections.some(s=>{
     if((s.isActive??s.is_active)===false||String(s.routeId??s.route_id)!==String(route.id)||
        String(s.sectionCode??s.section_code)!==String(sec.section_code))return false;
     const priorStart=Number(s.kmStartM??s.km_start_m),priorEnd=Number(s.kmEndM??s.km_end_m);
     return priorStart<end&&start<priorEnd&&(priorStart!==start||priorEnd!==end);
    });
    if(overlaps)throw Error(`ช่วง กม. ของ ทล.${sec.route_code} ตอน ${sec.section_code} ทับข้อมูลเดิม จึงยังไม่ได้บันทึก`);
   }
  }
  const routeIdByKey=new Map();
  let routeSavedCount=0,sectionSavedCount=0;
  for(const rt of merged.routes){
   const owner=String(rt.network_owner_code||'DOH').toUpperCase();
   const rCode=String(rt.route_code||'');
   const existing=existingRoutes.find(x=>isSameNetworkRoute(x,{networkOwnerCode:owner,routeCode:rCode}));
   const payload={
    ...(existing?.id?{id:existing.id}:{}),
    network_owner_code:owner,
    route_code:rCode,
    official_name:rt.official_name,
    highway_class:rt.highway_class||'ทางหลวงแผ่นดิน',
    aliases:Array.isArray(rt.aliases)?rt.aliases:[],
    is_active:rt.is_active!==false,
    source_system:rt.source_system||'doh_roadnet',
    source_dataset_version:sourceDatasetVersion,
    source_record_id:rt.source_record_id||null
   };
   if(useCloud){
    const res=await cloud.upsertHighwayRouteCloud(payload);
    const saved=res?.route||null;
    const savedId=saved?.id||existing?.id;
    if(!savedId)throw Error(`ไม่สามารถบันทึกรหัสสายทาง ${rCode}`);
    routeIdByKey.set(`${owner}|${rCode}`,savedId);
   }else{
    const now=new Date().toISOString();
    const nextId=existing?.id||'HWY-R-LOCAL-'+uid();
    const saved={...(existing||{}),...payload,id:nextId,updatedAt:now,createdAt:existing?.createdAt||existing?.created_at||now};
    if(existing){
     const idx=existingRoutes.findIndex(x=>x.id===existing.id);
     if(idx>=0)existingRoutes[idx]=saved;
    }else{
     existingRoutes.unshift(saved);
    }
    routeIdByKey.set(`${owner}|${rCode}`,nextId);
   }
   routeSavedCount++;
  }
  for(const sec of merged.sections){
   const owner='DOH';
   const rCode=String(sec.route_code||'');
   const routeId=routeIdByKey.get(`${owner}|${rCode}`);
   if(!routeId)throw Error(`ไม่พบรหัสสายทางอ้างอิงสำหรับ ทล.${rCode} ตอน ${sec.section_code}`);
   // Match discontinuous sections by (route_id, section_code, km_start_m, km_end_m) so pieces like 4157 0101 stay distinct.
   const existing=existingSections.find(s=>
    String(s.routeId??s.route_id)===String(routeId)&&
    String(s.sectionCode??s.section_code)===String(sec.section_code)&&
    Number(s.kmStartM??s.km_start_m)===Number(sec.km_start_m)&&
    Number(s.kmEndM??s.km_end_m)===Number(sec.km_end_m)
   );
   const payload={
    ...(existing?.id?{id:existing.id}:{}),
    route_id:routeId,
    section_code:sec.section_code,
    section_name:sec.section_name,
    origin_name:sec.origin_name||null,
    destination_name:sec.destination_name||null,
    km_start_m:sec.km_start_m,
    km_end_m:sec.km_end_m,
    district_code:sec.district_code??existing?.districtCode??existing?.district_code??null,
    subdistrict_code:sec.subdistrict_code??existing?.subdistrictCode??existing?.subdistrict_code??null,
    province_name:sec.province_name||DEFAULT_HIGHWAY_CONFIG.defaultProvince,
    ...(allowGeometry&&sec.referenceGeom?{reference_geom:sec.referenceGeom}:{}),
    km_direction_status:allowGeometry&&sec.referenceGeom?(sec.km_direction_status||'unconfirmed'):(existing?.kmDirectionStatus??existing?.km_direction_status??'unconfirmed'),
    valid_from:sec.valid_from||null,
    is_active:sec.is_active!==false,
    source_system:sec.source_system||'doh_roadnet',
    source_dataset_version:sourceDatasetVersion,
    source_record_id:sec.source_record_id??existing?.sourceRecordId??existing?.source_record_id??null
   };
   if(useCloud){
    await cloud.upsertHighwaySectionCloud(payload);
   }else{
    const now=new Date().toISOString();
    const nextId=existing?.id||'HWY-S-LOCAL-'+uid();
    const previousGeometry=existing?.referenceGeom??existing?.reference_geom??null;
    const hasNewGeometry=Object.hasOwn(payload,'reference_geom');
    const geometryChanged=hasNewGeometry&&JSON.stringify(payload.reference_geom)!==JSON.stringify(previousGeometry);
    const nextGeometryRevision=existing?(Number(existing.geometryRevision??existing.geometry_revision)||1)+Number(geometryChanged):1;
    const saved={...(existing||{}),...payload,id:nextId,...(hasNewGeometry?{referenceGeom:payload.reference_geom}:{}),geometryRevision:nextGeometryRevision,updatedAt:now,createdAt:existing?.createdAt||existing?.created_at||now};
    if(existing){
     const idx=existingSections.findIndex(x=>x.id===existing.id);
     if(idx>=0)existingSections[idx]=saved;
    }else{
     existingSections.unshift(saved);
    }
   }
   sectionSavedCount++;
  }
  if(useCloud){
   await loadHighwayRegistry(true);
  }else{
   highwayState.registryData={...(highwayState.registryData||{}),routes:existingRoutes,sections:existingSections};
  }
  const withGeomCount=allowGeometry?merged.sections.filter(s=>s.hasGeometry).length:0;
  imp.bundleCommitResult={routesCount:routeSavedCount,sectionsCount:sectionSavedCount,withGeomCount};
  toast(`นำเข้าทะเบียนทางหลวงสำเร็จ ${routeSavedCount} สายทาง · ${sectionSavedCount} ตอนควบคุม`);
 }catch(e){
  imp.error=e.message||'นำเข้าทะเบียนสายทางและตอนควบคุมไม่สำเร็จ';
  toast(imp.error,true);
 }finally{
  imp.busy=false;
  render();
 }
}
async function commitHighwayImportBatch(batchId){
 
 const imp=highwayState.importState;
 imp.busy=true;imp.error='';render();
 try{
  const useCloud=cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.commitHighwayImportCloud==='function';
  const res=useCloud?await cloud.commitHighwayImportCloud(batchId):hwLocalCommitBatch(batchId);
  imp.activeBatch=res.batch||null;
  if(useCloud){
   const detail=await cloud.loadHighwayImportBatchCloud(batchId);
   imp.activeBatchRows=Array.isArray(detail?.rows)?detail.rows:[];
   await loadHighwayPhase2Cloud();
  }else{
   imp.activeBatchRows=imp.activeBatch?._localRows||[];
  }
  toast(`ยืนยันนำเข้าสำเร็จ ${res.committed??0} แถว (ข้าม ${res.skipped??0} แถว)`);
 }catch(e){
  imp.error=e.message||'ยืนยันนำเข้าไม่สำเร็จ';
  toast(imp.error,true);
 }finally{
  imp.busy=false;
  render();
 }
}
async function discardHighwayImportBatch(batchId){
 
 const imp=highwayState.importState;
 imp.busy=true;imp.error='';render();
 try{
  const useCloud=cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.discardHighwayImportCloud==='function';
  const res=useCloud?await cloud.discardHighwayImportCloud(batchId):hwLocalDiscardBatch(batchId);
  imp.activeBatch=res.batch||null;
  if(useCloud)await loadHighwayPhase2Cloud();
  toast('ยกเลิกชุดนำเข้าแล้ว (สามารถอัปโหลดไฟล์เดิมใหม่ได้)');
 }catch(e){
  imp.error=e.message||'ยกเลิกชุดนำเข้าไม่สำเร็จ';
  toast(imp.error,true);
 }finally{
  imp.busy=false;
  render();
 }
}
async function openHighwayImportBatch(batchId){
 
 const imp=highwayState.importState;
 imp.busy=true;imp.error='';render();
 try{
  const useCloud=cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.loadHighwayImportBatchCloud==='function';
  if(useCloud){
   const res=await cloud.loadHighwayImportBatchCloud(batchId);
   imp.activeBatch=res?.batch||null;
   imp.activeBatchRows=Array.isArray(res?.rows)?res.rows:[];
  }else{
   const b=(imp.batches||[]).find(x=>x.id===batchId)||null;
   imp.activeBatch=b;
   imp.activeBatchRows=b?._localRows||[];
  }
  imp.summary=imp.activeBatch?{
   total:imp.activeBatch.row_count??imp.activeBatchRows.length,
   valid:imp.activeBatchRows.filter(r=>r.normalized&&!(r.errors||[]).length).length,
   invalid:imp.activeBatchRows.filter(r=>(r.errors||[]).length>0).length,
   withGeometry:imp.activeBatchRows.filter(r=>r.normalized?.geometry).length,
   totalLengthM:imp.activeBatchRows.reduce((s,r)=>s+(Number(r.normalized?.length_m)||0),0),
   fileErrors:[],fileWarnings:[],canStage:false
  }:null;
 }catch(e){
  imp.error=e.message||'โหลดรายละเอียดชุดนำเข้าไม่สำเร็จ';
  toast(imp.error,true);
 }finally{
  imp.busy=false;
  render();
 }
}
function exportHighwaySegments(target){
 if(target==='registry-csv'){
  if(highwayState.isSyntheticFallback)return toast('ไม่มีข้อมูลทะเบียนจริงสำหรับส่งออก',true);
  const model=hwViewModel();
  const {csv,count}=buildVisibleHighwayRegistryCsv(model.filteredRoutes,model.filteredSections);
  if(!count)return toast('ไม่มีตอนควบคุมตามตัวกรองสำหรับส่งออก',true);
  download(csv,datasetExportStem('ฐานข้อมูลทางหลวง',model.filteredSections)+'.csv','text/csv;charset=utf-8');
  toast(`ส่งออกทะเบียนสายทาง.csv แล้ว (${count} ตอนควบคุม)`);
  return;
 }
  let rows=[];
 let baseName='highway-segments';
 if(target.startsWith('pavement-')){
  rows=hwPavementViewModel().filteredSegments||[];
  baseName='ชุดข้อมูลบัญชีผิวทาง';
 }else if(target.startsWith('row-')){
  rows=hwRowViewModel().filteredSegments||[];
  baseName='ชุดข้อมูลเขตทาง';
 }else if(target.startsWith('import-')){
  const imp=highwayState.importState;
  const srcRows=imp.activeBatch&&imp.activeBatchRows.length?imp.activeBatchRows:(imp.normalizedRows||[]);
  rows=srcRows.filter(r=>r.normalized&&!(r.errors||[]).length).map(r=>r.normalized);
  baseName='ข้อมูลนำเข้าที่ผ่านเกณฑ์';
 }
  if(!rows.length)return toast('ไม่มีข้อมูลสำหรับส่งออก',true);
 // Preserve the existing CSV filename contract.
 baseName=datasetExportStem(baseName,rows);
 if(target.endsWith('-csv')){
  if(target==='pavement-csv') {
   const raw=new Map((highwayState.pavementSegments??[]).map(segment=>[String(segment.id),segment]));
   rows=rows.filter(row=>!row.isReadOnlySample&&row.sourceSystem!=='synthetic_phase2_sample').map(row=>{
    const source=raw.get(String(row.id))??{};
    return {...row,laneDetails:source.lane_details??source.laneDetails??[],mission:source.mission??null,
     eq:source.eq??null,roadType:source.road_type??source.roadType??null,pavement_csv_note:source.pavement_csv_note??null};
   });
   if(!rows.length)return toast('ไม่มีข้อมูลจริงสำหรับส่งออก',true);
  }
  const csv=target==='pavement-csv'?buildPavementPublicExportCsv(rows):target==='row-csv'?buildVisibleHighwaySegmentsCsv(rows,'row'):buildSegmentsCsv(rows);
  download(csv,`${baseName}.csv`,'text/csv;charset=utf-8');
  toast(`ส่งออก ${baseName}.csv แล้ว (${rows.length} รายการ)`);
 }else if(target.endsWith('-geojson')){
  const fc=buildSegmentsGeoJson(rows.map(row=>Object.hasOwn(row,'recordedGeometry')
   ? {...row,geometry:row.recordedGeometry,referenceGeom:row.recordedGeometry} : row));
  download(JSON.stringify(fc,null,2),`${baseName}.geojson`,'application/geo+json;charset=utf-8');
  toast(`ส่งออก ${baseName}.geojson แล้ว (${rows.length} ฟีเจอร์)`);
 }
}
function bindHighways(){
 if(view==='highways'&&!PN_PAGES.highways){
  const retry=$('[data-retry-highway-page]');
  if(retry)retry.onclick=()=>location.reload();
  return;
 }
 $$('[data-hw-remove-row]').forEach(button=>button.onclick=e=>{
  e.stopPropagation();
  const match=(hwRowViewModel().filteredSegments??[]).find(row=>String(row.id)===button.dataset.hwRemoveRow);
  if(match)openPnRowArchiveDialog(match);
 });
 const importPavementCsv=$('[data-hw-import-csv]');if(importPavementCsv)importPavementCsv.onclick=()=>{const menu=importPavementCsv.closest('.hw-transfer-menu');if(menu)menu.open=false;openPnPublicCsvDialog();};
 const rowGeometryPreview=$('[data-hw-row-geometry-preview]');
 if(rowGeometryPreview)rowGeometryPreview.onclick=()=>{
  const menu=rowGeometryPreview.closest('.hw-transfer-menu');if(menu)menu.open=false;
  openPnPublicCsvDialog({rowGeometryPreview:true});
 };
 const addPavement=$('[data-hw-add-pavement-entry]');if(addPavement)addPavement.onclick=()=>void pnPavementDialogs().openPnPavementForm();
 const addRow=$('[data-hw-add-row-entry]');if(addRow)addRow.onclick=()=>openPnPublicCsvDialog({rowEntry:true});
 const mapTabs=new Set(['search','routes','sections','pavement','row']);
 if(view!=='highways'||!mapTabs.has(highwayState.tab)){
  destroyHighwayMap(highwayMapHandle);
  highwayMapHandle=null;
 }
 if(view!=='highways'){
  highwayState.roadManagerOpen=false;
  highwayState.roadManagerReturnTab=null;
  return;
 }
 ensureHighwayRegistrySeed();
 if(!highwayState.loaded&&!highwayState.loading&&cloudMode&&navigator.onLine)void loadHighwayRegistry();

 const tabRail=$('.hw-tabs');
 const currentTab=tabRail?.querySelector('[aria-selected="true"]');
 if(currentTab && tabRail.scrollWidth>tabRail.clientWidth){
  const offset=currentTab.getBoundingClientRect().left-tabRail.getBoundingClientRect().left;
  tabRail.scrollLeft+=offset-(tabRail.clientWidth-currentTab.offsetWidth)/2;
 }
 $$('[data-hw-tab]').forEach(btn=>btn.onclick=()=>{
  if(btn.disabled||false)return;
  highwayState.tab=btn.dataset.hwTab;
  highwayState.browseMapFocusSectionId=null;
  render();
 });
 $$('[data-hw-page]').forEach(btn=>btn.onclick=()=>{
  const [tabName,p]=btn.dataset.hwPage.split(':');
  const nextPage=Math.max(1,Number(p)||1);
  if(tabName==='search')highwayState.searchPage=nextPage;
  if(tabName==='routes')highwayState.routesPage=nextPage;
  if(tabName==='sections')highwayState.sectionsPage=nextPage;
  if(tabName==='pavement')highwayState.pavementPage=nextPage;
  if(tabName==='row')highwayState.rowPage=nextPage;
  render();
 });
 const mapCollapse=$('[data-hw-map-collapse]');
 if(mapCollapse)mapCollapse.onclick=()=>setHighwayMapCollapsed(mapCollapse.getAttribute('aria-expanded')==='true');
 const streetView=$('[data-hw-street-view]');
 if(streetView)streetView.onclick=()=>{
  const point=highwayMapHandle?.map?.location?.();
  if(!Number.isFinite(point?.lat)||!Number.isFinite(point?.lon))return toast('แผนที่ยังไม่พร้อมระบุตำแหน่ง',true);
  const url=new URL('https://www.google.com/maps/@');
  url.search=new URLSearchParams({api:'1',map_action:'pano',viewpoint:`${point.lat},${point.lon}`}).toString();
  window.open(url.toString(),'_blank','noopener,noreferrer');
 };
 const expand=$('[data-hw-map-expand]');
 if(expand){
  const pane=expand.closest('.hw-map-pane');
  const setExpanded=on=>{
   pane.classList.toggle('is-map-expanded',on);
   pane.closest('.hw-split-layout')?.classList.toggle('is-map-expanded-layout',on);
   const label=on?'คืนขนาดแผนที่':'ขยายแผนที่';
   expand.setAttribute('aria-pressed',String(on));expand.setAttribute('aria-label',label);expand.title=label;
   requestAnimationFrame(()=>highwayMapHandle?.map?.resize?.());
  };
  expand.onclick=()=>setExpanded(!pane.classList.contains('is-map-expanded'));
  pane.addEventListener('keydown',e=>{if(e.key==='Escape'&&pane.classList.contains('is-map-expanded')){setExpanded(false);expand.focus();}});
 }
 $$('[data-hw-mobile-pane]').forEach(btn=>btn.onclick=()=>{
  highwayState.mobilePane=btn.dataset.hwMobilePane==='map'?'map':'table';
  if(highwayState.mobilePane==='map' && ['routes','sections'].includes(highwayState.tab))highwayState[highwayState.tab+'MapCollapsed']=false;
  render();
 });
 const closeTransfer=button=>{const menu=button.closest('.hw-transfer-menu');if(menu){menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}};
 for(const menu of $$('.hw-transfer-menu')){
  menu.onkeydown=e=>{if(e.key==='Escape'&&menu.open){e.stopPropagation();menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}};
  menu.ontoggle=()=>{if(menu.open)for(const other of $$('.hw-transfer-menu[open]'))if(other!==menu)other.open=false;};
 }
 $$('[data-hw-export]').forEach(btn=>btn.onclick=()=>{closeTransfer(btn);exportHighwaySegments(btn.dataset.hwExport);});
 $$('[data-hw-go-import]').forEach(btn=>btn.onclick=()=>{
  const kind=btn.dataset.hwGoImport||'registry_bundle',imp=highwayState.importState;
  if(imp.busy)return;
  closeTransfer(btn);
  if(imp.kind!==kind)hwClearCurrentImport({renderAfter:false});
  imp.kind=kind;
  imp.defaultSectionId=kind==='pavement_xml'?(highwayState.pavementFilters?.sectionId||''):'';
  highwayState.importDialogOpen=true;
  render();
 });
 const review=$('[data-hw-import-dialog]');
 if(review){
  const close=()=>{
   if(highwayState.importState.busy)return;
   const kind=highwayState.importState.kind;
   highwayState.importDialogOpen=false;
   review.close();render();
   const opener=$$('[data-hw-go-import]').find(btn=>btn.dataset.hwGoImport===kind);
   (opener?.closest('details')?.querySelector('summary')||opener)?.focus({preventScroll:true});
  };
  review.oncancel=e=>{e.preventDefault();close();};
  review.querySelector('[data-hw-close-import-dialog]').onclick=close;
  if(!review.open)review.showModal();
 }
 $$('[data-hw-action]').forEach(btn=>btn.onclick=()=>{
  const act=btn.dataset.hwAction;
  if(act==='add-route')openHighwayRouteDialog();
  else if(act==='add-section')openHighwaySectionDialog();
  else if(act==='refresh')void withButtonLock(btn,()=>loadHighwayRegistry(true),e=>toast(e.message,true));
  else if(act==='apply-search'){
   highwayState.filters.query=$('#hw-search-query')?.value??'';
   highwayState.filters.province=$('#hw-filter-province')?.value??DEFAULT_HIGHWAY_CONFIG.defaultProvince;
   highwayState.filters.bureauCode=$('#hw-filter-bureau')?.value??'';
   highwayState.filters.kmFrom=$('#hw-filter-km-from')?.value??'';
   highwayState.filters.kmTo=$('#hw-filter-km-to')?.value??'';
   highwayState.filters.statusFilter=$('#hw-filter-status')?.value??'active';
   highwayState.searchPage=1;
   render();
  }else if(act==='reset-search'){
   highwayState.filters={query:'',province:DEFAULT_HIGHWAY_CONFIG.defaultProvince,bureauCode:'',kmFrom:'',kmTo:'',statusFilter:'active',routeId:''};
   highwayState.selectedSectionId='';
   highwayState.searchPage=1;
   render();
  }else if(act==='focus-map'){
   if(highwayState.searchMapCollapsed)setHighwayMapCollapsed(false);
   const vm=hwViewModel();
   const target=vm.selectedSection||vm.filteredSections[0];
   if(!target)return toast('ไม่มีตอนควบคุมในรายการ',true);
   focusHighwaySectionOnMap(target.id,window.innerWidth<=900);
  }else if(act==='reset-pavement'){
   highwayState.pavementFilters={sectionId:'',surveyYear:'',surfaceType:'',side:'',query:''};
   highwayState.selectedPavementId='';
   highwayState.pavementPage=1;
   render();
  }else if(act==='focus-pavement-map'){
   if(highwayState.pavementMapCollapsed)setHighwayMapCollapsed(false);
   const pavVm=hwPavementViewModel();
   const target=pavVm.mapFeatures.find(s=>s.id===pavVm.selectedSegment?.id)||pavVm.mapFeatures[0];
   if(!target)return toast('ไม่มีแนวเส้นทางหลักตามตัวกรอง',true);
   focusHighwayPhase2FeatureOnMap('pavement',target.id,window.innerWidth<=900);
  }else if(act==='reset-row'){
   highwayState.rowFilters={sectionId:'',side:'',widthMin:'',widthMax:'',query:''};
   highwayState.selectedRowId='';
   highwayState.rowPage=1;
   render();
  }else if(act==='focus-row-map'){
   if(highwayState.rowMapCollapsed)setHighwayMapCollapsed(false);
   const rowVm=hwRowViewModel();
   const target=rowVm.selectedSegment||rowVm.mapFeatures[0]||rowVm.filteredSegments[0];
   if(!target)return toast('ไม่มีช่วงเขตทางในรายการ',true);
   focusHighwayPhase2FeatureOnMap('row',target.id,window.innerWidth<=900);
  }else if(act==='apply-mapping'){
   hwReparseCurrentImport();
   render();
  }else if(act==='reset-mapping'){
   highwayState.importState.mappingOverrides={};
   hwReparseCurrentImport();
   render();
  }else if(act==='clear-import'){
   hwClearCurrentImport();
  }else if(act==='refresh-batches'){
   void withButtonLock(btn,()=>loadHighwayPhase2Cloud().then(()=>render()),e=>toast(e.message,true));
  }else if(act==='stage-import'){
   void withButtonLock(btn,()=>stageCurrentHighwayImport());
  }else if(act==='commit-import'){
   const id=highwayState.importState.activeBatch?.id;
   if(id)void withButtonLock(btn,()=>commitHighwayImportBatch(id));
  }else if(act==='discard-import'){
   const id=highwayState.importState.activeBatch?.id;
   if(id)void withButtonLock(btn,()=>discardHighwayImportBatch(id));
  }else if(act==='commit-bundle'){
   void withButtonLock(btn,()=>commitRegistryBundleImport());
  }
 });

 const syncSearchInputs=(id,targetObj,key,pageKey,liveText=false)=>{
  const el=$(id);
  if(!el)return;
  const eventName=el.tagName==='SELECT'?'change':'input';
  el.addEventListener(eventName,e=>{
   const pos=e.target.selectionStart;
   targetObj[key]=e.target.value;
   if(pageKey)highwayState[pageKey]=1;
   if(el.tagName==='SELECT'||(liveText&&!e.isComposing)){
    render();
    if(liveText){
     const next=$(id);
     next?.focus();
     if(typeof pos==='number'&&next?.type!=='number')next?.setSelectionRange?.(pos,pos);
    }
   }
  });
  if(el.tagName==='INPUT'){
   el.addEventListener('keydown',e=>{
    if(e.key==='Enter'){
     e.preventDefault();
     const pos=el.selectionStart;
     targetObj[key]=el.value;
     if(pageKey)highwayState[pageKey]=1;
     render();
     const next=$(id);
     next?.focus();
     if(typeof pos==='number'&&next?.type!=='number')next?.setSelectionRange?.(pos,pos);
    }
   });
  }
 };
 syncSearchInputs('#hw-filter-province',highwayState.filters,'province','searchPage');
 syncSearchInputs('#hw-filter-bureau',highwayState.filters,'bureauCode','searchPage');
 syncSearchInputs('#hw-filter-status',highwayState.filters,'statusFilter','searchPage');
 syncSearchInputs('#hw-search-query',highwayState.filters,'query','searchPage');
 syncSearchInputs('#hw-filter-km-from',highwayState.filters,'kmFrom','searchPage');
 syncSearchInputs('#hw-filter-km-to',highwayState.filters,'kmTo','searchPage');
 syncSearchInputs('#hw-routes-search',highwayState.filters,'query','routesPage');
 syncSearchInputs('#hw-routes-status',highwayState.filters,'statusFilter','routesPage');
 syncSearchInputs('#hw-sections-search',highwayState.filters,'query','sectionsPage');
 syncSearchInputs('#hw-sections-route',highwayState.filters,'routeId','sectionsPage');
 syncSearchInputs('#hw-sections-status',highwayState.filters,'statusFilter','sectionsPage');

 syncSearchInputs('#hw-pav-query',highwayState.pavementFilters,'query','pavementPage',true);
 syncSearchInputs('#hw-pav-section',highwayState.pavementFilters,'sectionId','pavementPage');
 syncSearchInputs('#hw-pav-year',highwayState.pavementFilters,'surveyYear','pavementPage');
 syncSearchInputs('#hw-pav-surface',highwayState.pavementFilters,'surfaceType','pavementPage');
 syncSearchInputs('#hw-pav-side',highwayState.pavementFilters,'side','pavementPage');

 syncSearchInputs('#hw-row-query',highwayState.rowFilters,'query','rowPage',true);
 syncSearchInputs('#hw-row-section',highwayState.rowFilters,'sectionId','rowPage');
 syncSearchInputs('#hw-row-side',highwayState.rowFilters,'side','rowPage');
 syncSearchInputs('#hw-row-width-min',highwayState.rowFilters,'widthMin','rowPage',true);
 syncSearchInputs('#hw-row-width-max',highwayState.rowFilters,'widthMax','rowPage',true);

 const impKindEl=$('#hw-imp-kind');
 const impNow=highwayState.importState;
 if(impNow.kind==='registry_bundle'&&impNow.busy){
  for(const selector of ['#hw-imp-kind','#hw-imp-dataset-ver','#hw-imp-bundle-csv','#hw-imp-bundle-zip','[data-hw-action="clear-import"]']){
   const control=$(selector);if(control)control.disabled=true;
  }
 }else if(impNow.kind==='registry_bundle'&&impNow.bundleReading){
  const clear=$('[data-hw-action="clear-import"]');if(clear)clear.disabled=false;
 }
 if(impKindEl)impKindEl.onchange=()=>{
  const imp=highwayState.importState;if(imp.busy)return;
  if(imp.kind==='registry_bundle'&&impKindEl.value!==imp.kind)hwInvalidateRegistryFileRead(imp);
  imp.kind=impKindEl.value;imp.error='';if(imp.rawText||imp.kind==='registry_bundle')hwReparseCurrentImport();render();
 };
 const impDefaultSecEl=$('#hw-imp-default-section');
 if(impDefaultSecEl)impDefaultSecEl.onchange=()=>{highwayState.importState.defaultSectionId=impDefaultSecEl.value||'';if(highwayState.importState.rawText)hwReparseCurrentImport();render();};
 const impYearEl=$('#hw-imp-year');
 if(impYearEl)impYearEl.onchange=()=>{highwayState.importState.surveyYear=Number(impYearEl.value)||2569;if(highwayState.importState.rawText)hwReparseCurrentImport();render();};
 const impSideEl=$('#hw-imp-default-side');
 if(impSideEl)impSideEl.onchange=()=>{highwayState.importState.defaultSide=impSideEl.value||'both';if(highwayState.importState.rawText){hwReparseCurrentImport();render();}};
 const impVerEl=$('#hw-imp-dataset-ver');
 if(impVerEl)impVerEl.oninput=()=>{if(!highwayState.importState.busy)highwayState.importState.sourceDatasetVersion=impVerEl.value;};
 $$('[data-hw-map-source]').forEach(input=>{
  input.oninput=()=>{highwayState.importState.mappingOverrides[input.dataset.hwMapSource]=input.value;};
 });
 const impFileEl=$('#hw-import-file');
 if(impFileEl)impFileEl.onchange=async e=>{
  const file=e.target.files?.[0];
  if(!file)return;
  try{
   const text=await file.text();
   if(isPavementExchangeCsv(text))throw Error('ใช้ปุ่มนำเข้า CSV ในหน้าบัญชีผิวทางสำหรับไฟล์รูปแบบใหม่');
   const sha=await hwComputeSha256(text);
   const imp=highwayState.importState;
   imp.fileName=file.name;
   imp.fileSha256=sha;
   imp.rawText=text;
   if(/\.(xml|gml)$/i.test(file.name)||/^\s*</.test(text))imp.kind='pavement_xml';
   else if(/\.csv$/i.test(file.name)&&(!imp.kind||imp.kind==='registry_bundle'))imp.kind='row_csv';
   hwReparseCurrentImport();
   render();
  }catch(err){
   highwayState.importState.error=err.message||'ไม่สามารถอ่านไฟล์ได้';
   render();
  }
 };
 for(const [kind,selector] of [['csv','#hw-imp-bundle-csv'],['zip','#hw-imp-bundle-zip']]){
  const input=$(selector);
  if(input)input.onchange=e=>{
   const file=e.target.files?.[0];
   if(file)void hwReadRegistryImportFile(kind,file);
  };
 }
 $$('[data-hw-imp-filter]').forEach(btn=>btn.onclick=()=>{
  highwayState.importState.previewFilter=btn.dataset.hwImpFilter||'all';
  render();
 });
 $$('[data-hw-open-batch]').forEach(btn=>btn.onclick=()=>void withButtonLock(btn,()=>openHighwayImportBatch(btn.dataset.hwOpenBatch)));
 $$('[data-hw-commit-batch]').forEach(btn=>btn.onclick=()=>void withButtonLock(btn,()=>commitHighwayImportBatch(btn.dataset.hwCommitBatch)));
 $$('[data-hw-discard-batch]').forEach(btn=>btn.onclick=()=>void withButtonLock(btn,()=>discardHighwayImportBatch(btn.dataset.hwDiscardBatch)));

 $$('[data-hw-select-section]').forEach(row=>{
  row.onclick=e=>{
   if(e.target.closest('button'))return;
   focusHighwaySectionOnMap(row.dataset.hwSelectSection,false);
  };
  row.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){
    if(e.target.closest('button'))return;
    e.preventDefault();
    focusHighwaySectionOnMap(row.dataset.hwSelectSection,false);
   }
  };
 });
 $$('[data-hw-map-section]').forEach(btn=>btn.onclick=e=>{
  if(highwayState.searchMapCollapsed)setHighwayMapCollapsed(false);
  e.stopPropagation();
  focusHighwaySectionOnMap(btn.dataset.hwMapSection,window.innerWidth<=900);
 });
 $$('[data-hw-select-pavement]').forEach(row=>{
  row.onclick=e=>{
   if(e.target.closest('button'))return;
   focusHighwayPhase2FeatureOnMap('pavement',row.dataset.hwSelectPavement,false);
  };
  row.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){
    if(e.target.closest('button'))return;
    e.preventDefault();
    focusHighwayPhase2FeatureOnMap('pavement',row.dataset.hwSelectPavement,false);
   }
  };
 });
 for(const [dataset, selector, readView, dataKey] of [
  ['pavement','[data-hw-edit-pavement]',()=>hwPavementViewModel(),'hwEditPavement'],
  ['row','[data-hw-edit-row]',()=>hwRowViewModel(),'hwEditRow']
 ]){
  $$(selector).forEach(btn=>btn.onclick=e=>{
   e.stopPropagation();
   if(highwayState.isSyntheticFallback)return;
   const match=readView().filteredSegments.find(item=>item.id===btn.dataset[dataKey]&&!item.isReadOnlySample);
   if(match)void (PN_PAVEMENT_FORM_ENABLED&&dataset==='pavement'?pnPavementDialogs().openPnPavementForm(match):openPnPublicManualDialog(match,dataset));
  });
 }
 $$('[data-hw-remove-pavement]').forEach(btn=>btn.onclick=e=>{
  e.stopPropagation();
  if(highwayState.isSyntheticFallback)return;
  const match=hwPavementViewModel().filteredSegments.find(item=>item.id===btn.dataset.hwRemovePavement&&!item.isReadOnlySample);
  if(match)pnPavementDialogs().openPnPavementDetail(match.id,{confirmRemoval:true});
 });
 $$('[data-hw-detail-pavement]').forEach(btn=>btn.onclick=e=>{
  e.stopPropagation();pnPavementDialogs().openPnPavementDetail(btn.dataset.hwDetailPavement);
 });
 $$('[data-hw-map-pavement]').forEach(btn=>btn.onclick=e=>{
  if(highwayState.pavementMapCollapsed)setHighwayMapCollapsed(false);
  e.stopPropagation();
  focusHighwayPhase2FeatureOnMap('pavement',btn.dataset.hwMapPavement,window.innerWidth<=900);
 });
 $$('[data-hw-select-row]').forEach(row=>{
  row.onclick=e=>{
   if(e.target.closest('button'))return;
   focusHighwayPhase2FeatureOnMap('row',row.dataset.hwSelectRow,false);
  };
  row.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){
    if(e.target.closest('button'))return;
    e.preventDefault();
    focusHighwayPhase2FeatureOnMap('row',row.dataset.hwSelectRow,false);
   }
  };
 });
 $$('[data-hw-map-row]').forEach(btn=>btn.onclick=e=>{
  if(highwayState.rowMapCollapsed)setHighwayMapCollapsed(false);
  e.stopPropagation();
  focusHighwayPhase2FeatureOnMap('row',btn.dataset.hwMapRow,window.innerWidth<=900);
 });
 $$('[data-hw-show-section-map]').forEach(btn=>btn.onclick=()=>{
  if(highwayState.sectionsMapCollapsed)setHighwayMapCollapsed(false);
  focusHighwaySectionOnMap(btn.dataset.hwShowSectionMap,window.innerWidth<=900);
 });
 const searchManage=$('[data-hw-manage-search]');
 if(searchManage)searchManage.onclick=()=>{highwayState.searchManageRows=!highwayState.searchManageRows;render();$('[data-hw-manage-search]')?.focus({preventScroll:true});};
 $$('[data-hw-search-view]').forEach(button=>button.onclick=e=>{e.stopPropagation();const row=button.closest('tr'),table=button.closest('table');if(row&&table)rowDetailDialog(table,row);});
 $$('[data-hw-edit-route]').forEach(btn=>btn.onclick=()=>openHighwayRouteDialog(btn.dataset.hwEditRoute));
 $$('[data-hw-edit-section]').forEach(btn=>btn.onclick=()=>openHighwaySectionDialog(btn.dataset.hwEditSection));
 $$('[data-hw-toggle-active]').forEach(btn=>btn.onclick=()=>{
  const [kind,id,nextStr]=btn.dataset.hwToggleActive.split(':');
  toggleHighwayActiveRecord(kind,id,nextStr==='true');
 });
 $$('[data-hw-audit-entity]').forEach(btn=>btn.onclick=e=>{
  e.stopPropagation();
  const [kind,id]=btn.dataset.hwAuditEntity.split(':');
  openHighwayAuditDrawer(kind,id);
 });
 $$('[data-hw-close-audit]').forEach(el=>el.onclick=()=>{
  highwayState.auditDrawer.open=false;
  render();
 });
 if(highwayState.auditDrawer.open){
  const onEsc=e=>{
   if(e.key==='Escape'&&highwayState.auditDrawer.open&&!$('#modal')?.open&&!$('#hw-road-manager')?.open){
    e.preventDefault();
    highwayState.auditDrawer.open=false;
    document.removeEventListener('keydown',onEsc);
    render();
   }
  };
  document.addEventListener('keydown',onEsc);
 }

 const styleForm = $('form[data-hw-line-style-preview]');
 if (styleForm) styleForm.onsubmit = event => {
  event.preventDefault();
  const routeId = styleForm.dataset.hwLineStylePreview;
  const form = new FormData(styleForm);
  const style = parseHighwayLineStyle(form.get('color'), form.get('width'), form.get('borderColor'), form.get('borderWidth'));
  const output = styleForm.querySelector('output');
  const styles = highwayStylePreviewForRegistry(highwayState);
  if (!style || !styles.has(routeId)) { output.textContent = 'ข้อมูลรูปแบบเส้นไม่ถูกต้อง'; return; }
  if ([...styles].some(([id, other]) => id !== routeId && other.color === style.color)) {
   output.textContent = 'สีนี้ใช้กับสายทางอื่นแล้ว'; return;
  }
  (highwayState.previewLineStyles ??= new Map()).set(routeId, style);
  refreshHighwayRouteColors();
  output.textContent = 'เปลี่ยนรูปแบบเฉพาะในแผนที่หน้านี้แล้ว';
 };

 const colorsButton = styleForm?.querySelector('[data-hw-line-colors]');
 if (colorsButton) colorsButton.onclick = () => {
  highwayState.previewAutoLineColors = highwayState.previewAutoLineColors === false;
  colorsButton.setAttribute('aria-pressed', String(highwayState.previewAutoLineColors));
  refreshHighwayRouteColors();
  styleForm.querySelector('output').textContent = highwayState.previewAutoLineColors
   ? 'แสดงสีแยกแต่ละสายแล้ว' : 'ปิดสีแยกอัตโนมัติแล้ว';
 };

 const mapEl=$('#hw-longdo-map');
 if(mapTabs.has(highwayState.tab)&&mapEl){
  let mapCfg,features,selectedId,layerMode,onSelect;
  if(highwayState.tab==='pavement'){
   const pavVm=hwPavementViewModel();
   if(!highwayState.selectedPavementId&&pavVm.filteredSegments.length)highwayState.selectedPavementId=pavVm.filteredSegments[0].id;
   mapCfg=pavVm.config;features=pavVm.mapFeatures;selectedId=highwayState.selectedPavementId;layerMode='pavement';
   onSelect=id=>{highwayState.selectedPavementId=id;render();};
  }else if(highwayState.tab==='row'){
   const rowVm=hwRowViewModel();
   if(!highwayState.selectedRowId&&rowVm.filteredSegments.length)highwayState.selectedRowId=rowVm.filteredSegments[0].id;
   mapCfg=rowVm.config;features=rowVm.mapFeatures;selectedId=highwayState.selectedRowId;layerMode='row';
   onSelect=id=>{highwayState.selectedRowId=id;render();};
  }else{
   const vm=hwViewModel();
   if(!highwayState.selectedSectionId&&vm.filteredSections.length)highwayState.selectedSectionId=vm.filteredSections[0].id;
   syncHighwayLineStylePanel(vm.filteredSections.find(s => s.id === highwayState.selectedSectionId));
   mapCfg=vm.config;features=vm.mapFeatures;layerMode='sections';
   selectedId=highwayState.tab==='search'?highwayState.selectedSectionId:highwayState.browseMapFocusSectionId??null;
   onSelect=id=>focusHighwaySectionOnMap(id,false);
  }
  const scopeNotice = $('[data-hw-construction-scope]');
  const switcher = $('[data-hw-construction-enabled]');
  const buildConstructionLayer = () => {
   if (layerMode !== 'sections' || !switcher?.checked || highwayState.isSyntheticFallback) {
    if (scopeNotice) scopeNotice.textContent = 'พื้นที่ก่อสร้างตามปีและแหล่งงบที่เลือก';
    return [];
   }
   const layer = selectConstructionMapOverlays({
    records: state.contractRegistry || [], year, funding, registry: highwayState.registryData, projectKm: kmMetres
   });
   const fundingLabel = fundingName(state, funding);
   scopeNotice.textContent =
    `พื้นที่ก่อสร้าง · ปี ${year} · ${fundingLabel}: ${layer.overlays.length} ช่วงตรงตามแนวอ้างอิง · ${layer.unresolved.length} ช่วงยังไม่วาด`;
   return layer.overlays.map(work => ({...work, fundingLabel}));
  };
  destroyHighwayMap(highwayMapHandle);
  highwayMapHandle=mountHighwayMap(mapEl,{
   apiKey:mapCfg.features?.longdoMap===false?'':mapCfg.longdoApiKey,
   center:mapCfg.mapCenter,
   zoom:mapCfg.mapZoom,
   layerMode,
   features,
   selectedSectionId:selectedId,
   referencePanel:layerMode==='sections'&&cloudMode&&navigator.onLine&&highwayState.loaded&&!highwayState.isSyntheticFallback?$('#hw-reference-preview'):null,
   editorPanel:layerMode==='sections'&&cloudMode&&navigator.onLine&&highwayState.loaded&&!highwayState.isSyntheticFallback?$('#hw-reference-editor'):null,
   fallbackContainer:$('#hw-longdo-fallback'),
   constructionOverlays: buildConstructionLayer(),
   registryMapView: highwayState.tab,
   sectionColors: highwayState.tab==='sections' ? highwaySectionDisplayColors(highwayState) : null,
   routeLineStyles: highwayState.tab==='routes' ? highwayRouteDisplayStyles(highwayState) : visibleHighwayLineStyles(highwayState),
   pavementSegmentColors: layerMode==='pavement' ? highwayPavementDisplayColors(highwayState) : null,
   onSelectSection:onSelect
  });
  if (switcher) switcher.onchange = () => {
   highwayState.showConstructionOverlays = switcher.checked;
   updateHighwayMap(highwayMapHandle, {constructionOverlays: buildConstructionLayer()});
  };
  const outline = $('[data-hw-construction-outline]');
  const color = $('[data-hw-construction-color]');
  const label = $('[data-hw-construction-color-label]');
  if (outline && color && label) {
   outline.value = highwayState.constructionOutlinePreset || '#111111';
   color.value = highwayState.constructionOutlineCustom ?? '#111111';
   const paint = () => {
    highwayState.constructionOutlinePreset = outline.value;
    highwayState.constructionOutlineCustom = color.value;
    label.hidden = outline.value !== 'custom';
    updateHighwayMap(highwayMapHandle, {constructionOutlineColor: label.hidden ? outline.value : color.value});
   };
   outline.onchange = color.onchange = paint;
   if (outline.value !== '#111111') paint();
  }
 }
 bindHighwayRoadManager();
}
async function p301DefaultsDialog(){await ensureScope();await document.fonts.load('16px "TH SarabunPSK"');const records=registryRecords(state,year,funding).map(r=>p301Record(state,r)).filter(r=>r.recognitionType!=='expense').sort((a,b)=>String(b.signedAt||b.acquisitionDate).localeCompare(String(a.signedAt||a.acquisitionDate)));p301LayoutDialog(records.slice(0,1),true);}

function depreciationCatalogDialog(code=''){
 let query=String(code),group='',pageNo=1;const source=state.settings.depreciationCatalog||P301_DEPRECIATION_SOURCE,rows=source.rows.filter(r=>r.life||r.asset||r.expense),groups=source.groups||[];
 modal('ตารางค่าเสื่อมราคาตามรหัสงาน',`<p class="hint">อ้างอิงชีตค่าเสื่อมราคา · แยกกลุ่มตามช่วงตารางต้นทาง · รหัสตรงกันเชื่อมกับข้อมูลพื้นฐานและ พ.3-01 อัตโนมัติ · อัตรา = 100 ÷ อายุใช้งาน</p><div class="form-grid"><label class="field">ค้นหารหัสงาน / ประเภทงาน<input type="search" id="depreciation-search" class="search" value="${esc(query)}"></label>${selectField('กลุ่มตามชีต','depreciationGroup',[{value:'',label:'ทุกกลุ่ม'},...groups.map(g=>({value:g.rows,label:g.title}))],'')}</div><div class="table-scroll"><table class="depreciation-reference-table"><thead><tr><th>รหัสงาน / ชื่องาน</th><th>ประเภทสินทรัพย์ / บัญชี</th><th>อายุใช้งาน</th><th>อัตราต่อปี</th><th>การรับรู้</th></tr></thead><tbody></tbody></table></div><div class="table-foot"><span id="depreciation-count" role="status"></span><div class="actions"><button class="btn" id="depreciation-prev">ก่อนหน้า</button><button class="btn" id="depreciation-next">ถัดไป</button></div></div>`);$('#modal').style.width='1200px';
 const paint=()=>{const bounds=group?group.split(':').map(Number):null,list=rows.filter(r=>(!bounds||r.row>=bounds[0]&&r.row<=bounds[1])&&(!query||[r.code,r.name,r.account,r.description].join(' ').toLowerCase().includes(query.toLowerCase()))),max=Math.max(1,Math.ceil(list.length/25));pageNo=Math.min(max,pageNo);let previous='';$('.depreciation-reference-table tbody').innerHTML=list.slice((pageNo-1)*25,pageNo*25).map(r=>{const g=groups.find(g=>{const [a,b]=g.rows.split(':').map(Number);return r.row>=a&&r.row<=b;}),label=g?.title||(r.row<11?'แถว 2–10':'แถว 73–85'),heading=label!==previous?'<tr class="source-group"><th colspan="5">'+esc(label)+'</th></tr>':'';previous=label;return heading+'<tr><td><strong>'+esc(r.code)+' · '+esc(r.name||'ตามรหัสงานเดียวกัน')+'</strong><details><summary>รายละเอียดงานต้นทาง</summary>'+esc(r.description||source.rows.find(x=>x.code===r.code&&x.description)?.description||'')+'</details></td><td>'+esc(r.account||source.rows.find(x=>x.code===r.code&&x.account)?.account||'–')+'</td><td>'+(r.life?r.life+' ปี':'–')+'</td><td>'+(r.life?(100/r.life).toFixed(2)+'%':'–')+'</td><td>'+(r.life?'สินทรัพย์':r.expense?'ค่าใช้จ่าย':'ยังไม่กำหนด')+'</td></tr>';}).join('')||'<tr><td colspan="5">ไม่พบรหัสงาน ลองล้างคำค้นหรือเปลี่ยนกลุ่ม</td></tr>';$('#depreciation-count').textContent=list.length+' รายการ · หน้า '+pageNo+' / '+max;$('#depreciation-prev').disabled=pageNo===1;$('#depreciation-next').disabled=pageNo===max;};
 $('#depreciation-search').oninput=e=>{query=e.target.value;pageNo=1;paint();};$('[name=depreciationGroup]').onchange=e=>{group=e.target.value;pageNo=1;paint();};$('#depreciation-prev').onclick=()=>{pageNo--;paint();};$('#depreciation-next').onclick=()=>{pageNo++;paint();};paint();
}

function p301RuleDialog(id){const master=state.workCodes.find(x=>x.id===id);if(!master)throw Error('กรุณาระบุรหัสงานในทะเบียนสัญญาก่อน');if(depreciationSourceRule(master.name))return depreciationCatalogDialog(master.name);const rule={...p301WorkRule(master.name),...master};modal('กฎสินทรัพย์ · รหัสงาน '+master.name,`<form id="p301-rule-form" novalidate><p class="hint">ใช้ร่วมกับข้อมูลพื้นฐาน ทุกสัญญาที่อ้างรหัสนี้และไม่ได้กำหนดเองจะใช้กฎเดียวกัน</p><div class="form-grid">${selectField('การรับรู้','recognitionType',[{value:'asset',label:'สินทรัพย์'},{value:'expense',label:'ค่าใช้จ่าย'}],rule.recognitionType)}${selectField('ประเภทสินทรัพย์','assetCategory',P301_CATEGORIES,rule.assetCategory)}${field('รหัสบัญชีแยกประเภท','glAccount',rule.glAccount)}${field('อายุใช้งาน (ปี)','usefulLifeYears',rule.usefulLifeYears,'number','min="0" max="100" step="1"')}${field('อัตราค่าเสื่อม (%)','depreciationRate',rule.depreciationRate,'number','min="0" max="100" step="0.01"')}${field('ลักษณะเริ่มต้น','defaultFeature',rule.defaultFeature)}</div><div class="dialog-actions"><button type="submit" class="btn primary">บันทึกกฎรหัสงาน</button></div></form>`,async values=>withButtonLock($('#p301-rule-form [type=submit]'),async()=>mutate('ตั้งค่ากฎสินทรัพย์ '+master.name,s=>{const target=s.workCodes.find(x=>x.id===id),next=Object.fromEntries(values);next.usefulLifeYears=Number(next.usefulLifeYears);next.depreciationRate=Number(next.depreciationRate);Object.assign(target,next);})));}
function bindP301(){if(view!=='p301'||!PN_PAGES.p301)return;$('#p301-preview-all').onclick=()=>withButtonLock($('#p301-preview-all'),()=>p301PreviewDialog(),e=>toast(e.message,true));$('#p301-routes').onclick=()=>{view='assetHistory';page=1;historyPayload=null;historyError='';render();};selectionAdapters.set('p301:'+funding+':'+year,async ids=>{const records=registryRecords(state,year,funding).filter(r=>ids.includes(r.id)).map(r=>p301Record(state,r));if(records.some(r=>r.status!=='ready'||r.issues.length))throw Error('รายการที่เลือกมีข้อมูลไม่พร้อม กรุณาตรวจตั้งค่า พ.3-01 ก่อนส่งออก');await document.fonts.load('16px "TH SarabunPSK"');download(p301XlsxBlob(records,p301CurrentLayout()),'พ.3-01-ที่เลือก.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');});const safe=(button,fn)=>{button.onclick=()=>withButtonLock(button,fn,e=>operationFeedback('error',{title:'ดำเนินการไม่สำเร็จ',problem:e}));};$$('[data-p301-filter]').forEach(b=>b.onclick=()=>{p301Filter=b.dataset.p301Filter;page=1;render();});$('#p301-search').oninput=e=>{const pos=e.target.selectionStart;p301Query=e.target.value;page=1;render();$('#p301-search').focus();$('#p301-search').setSelectionRange(pos,pos);};$$('[data-p301-edit]').forEach(b=>safe(b,async()=>p301EditDialog(b.dataset.p301Edit)));$$('[data-p301-preview]').forEach(b=>safe(b,async()=>p301PreviewDialog(b.dataset.p301Preview)));$$('[data-p301-rule]').forEach(b=>safe(b,async()=>p301RuleDialog(b.dataset.p301Rule)));$$('[data-p301-export]').forEach(b=>safe(b,async()=>{const d=p301Record(state,findRegistryRecord(b.dataset.p301Export));if(d.issues.length)throw Error(d.issues.join(' · '));await document.fonts.load('16px "TH SarabunPSK"');download(p301XlsxBlob(d,p301CurrentLayout()),'พ.3-01-'+d.contractNo.replace(/[/\\]/g,'-')+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}));safe($('#p301-defaults'),async()=>p301DefaultsDialog());safe($('#p301-year-export'),p301AllYearsPDF);}
function header(title,sub,actions=''){return `<div class="page-heading ${actions?'has-actions':'no-actions'}"><div class="duplicate-page-intro"><h1>${esc(title)}</h1><p class="page-description">${esc(sub)}</p></div>${actions?`<div class="actions page-actions-only">${actions}</div>`:''}</div>`;}
function periodBar(showWeek=true){return `<div class="period-bar"><div class="period-control"><label class="field">กลุ่มงบ<select id="funding-select">${state.fundingSources.map(x=>`<option value="${x.id}" ${x.id===funding?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><label class="field">ปีงบประมาณ<select id="year">${[...state.years].sort((a,b)=>b-a).map(y=>`<option value="${y}" ${y===year?'selected':''}>ปีงบฯ ${y}</option>`).join('')}</select></label>${showWeek?`<label class="field week-control">สัปดาห์รายงาน<select id="report-select">${state.reports.filter(r=>reportMatchesScope(state,r,year,funding)).map(r=>`<option value="${r.id}" ${r.id===selected?'selected':''}>${esc(weekLabel(r)+' · '+(r.end?archiveDateRange(r.start,r.end):'ต้นฉบับ'))}</option>`).join('')}</select></label>`:''}</div>${showWeek?`<div class="sub"><span class="live-dot"></span>${report().locked?'รายงานเก็บประวัติแล้ว':'ฉบับร่าง · กำลังอัปเดต'}</div>`:''}</div>`;}
function stat(label,n,foot,icon,cls=''){return `<div class="stat ${cls}"><div class="stat-label">${label}</div><span class="stat-icon">${icon}</span><div class="stat-number">${n}<small>โครงการ</small></div><div class="stat-foot">${foot}</div></div>`;}
function miniSparklineSVG(values,stroke='#10b981',fill=null){if(!values||values.length<2)return '';const min=Math.min(...values),max=Math.max(...values),range=max-min||1;const pts=values.map((v,i)=>(i*(60/(values.length-1))).toFixed(1)+','+(20-((v-min)/range)*16+2).toFixed(1)).join(' ');const fillPath=fill?`<polygon fill="${fill}" points="0,24 ${pts} 60,24"/>`:'';return `<svg class="mini-sparkline" viewBox="0 0 60 24" aria-hidden="true">${fillPath}<polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;}
function deltaBadge(delta,invert=false){if(delta===0)return '<span class="delta-badge neutral">0</span>';const isPos=delta>0;const cls=(isPos!==invert)?'pos':'neg';const sign=isPos?'+':'';return `<span class="delta-badge ${cls}">${sign}${delta.toFixed(delta%1===0?0:1)}</span>`;}
function ovSpark(values,color){const v=(values||[]).map(Number).filter(Number.isFinite),a=v.length>1?v:[v[0]??0,v[0]??0],min=Math.min(...a),max=Math.max(...a),range=max-min||1,w=120,h=36,line=a.map((n,i)=>(i*w/(a.length-1)).toFixed(1)+','+(h-4-((n-min)/range)*(h-10)).toFixed(1)).join(' ');return `<svg class="ov-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${h} ${line} ${w},${h}" fill="${color}" opacity=".12"/><polyline points="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;}
function ovBadge(delta,invert=false){const d=Math.round(delta*10)/10;if(!d)return '<span class="ov-badge">0</span>';return `<span class="ov-badge ${(d>0)!==invert?'pos':'neg'}">${d>0?'+':''}${d}</span>`;}
function ovMillions(v){return (v/1e6).toLocaleString('th-TH',{minimumFractionDigits:v?2:0,maximumFractionDigits:2})+' ลบ.';}
function ovPercent(n,total){return total?(n/total*100).toFixed(1).replace(/\.0$/,''):'0';}
const OV_COLORS=['var(--sidebar)','var(--green)','var(--gold)','#a9b8b0','var(--payment-ink)','var(--orange)'];
let dashboardRoute='',dashboardSupervisor='',dashboardStage='all',dashboardPendingPage=1,dashboardPendingQuery='',dashboardPendingMode='all',dashboardCompletion='',dashboardToolsOpen=false;
let sharedPlan='',sharedWorkCode='',sharedContractor='',sharedPeopleOpen=false;
const usesSharedContracts=(name=view)=>CONTRACT_VIEWS.includes(name);
function sharedContractFilters(){return {...contractFilterDefaults(),query,category,budget:budgetFilter,route:dashboardRoute,supervisor:dashboardSupervisor,status:dashboardStage,plan:sharedPlan,workCode:sharedWorkCode,contractor:sharedContractor};}
function resetSharedContracts(){dashboardRoute=dashboardSupervisor=sharedPlan=sharedWorkCode=sharedContractor='';dashboardStage='all';dashboardCompletion='';dashboardPendingPage=1;}
function sharedIndex(date=today()){return createContractFilterIndex({registry:state.contractRegistry,workCodes:state.workCodes,supervisors:state.supervisors,contractors:state.contractors,stage:row=>{if(row.p)return deriveContractStage(row,date);const r=row.r,latest=latestContractEntry(state,r);return deriveContractStage({p:r,e:latest?.entry||{actual:r.sourceActual??r.actual,payment:r.payment,deliveryDate:r.deliveryDate,acceptanceDate:r.acceptanceDate}},date);}});}
function sharedRegistryRows(rows){const index=sharedIndex(),filters=sharedContractFilters();return rows.filter(r=>index.matches({r},filters));}
function sharedFilterSection(){return `<section class="pn-shared-contract-filter pn-contract-controls card" aria-label="ตัวกรองร่วมของสัญญา">${renderReferenceDashboardTools()}</section>`;}

/** Render a precomputed exclusive status model. Escapes all labels; no state writes. */

/** Render a precomputed exclusive status model. Escapes all labels; no state writes. */
function renderContractStatusSection(distribution){return `<section class="card dash-v25-card pipe dash-pipeline-card"><div class="dash-pipeline-header"><h2>สถานะสัญญา</h2><span>สัดส่วนสถานะสัญญา ${distribution.some(x=>x.count)?'100':'0'}%</span></div><div class="pipeline-bar-track">${distribution.map(x=>`<button type="button" class="bar-seg ${x.key}" data-dashboard-status="${x.key}" style="width:${x.percent}%;background:${x.color}" aria-label="${esc(x.label)}: ${x.count} สัญญา (${x.percent.toFixed(2)}%)" title="${esc(x.label)}: ${x.count} สัญญา (${x.percent.toFixed(2)}%)"></button>`).join('')}</div><div class="pipeline-stages">${distribution.map(x=>`<button type="button" class="pipeline-stage ${x.key}" data-dashboard-status="${x.key}"><span class="stage-label">${esc(x.label)}</span><span class="stage-val"><strong style="color:#172b24!important">${x.count}</strong> สัญญา</span><span class="stage-badge">${x.percent.toFixed(2)}%</span><span class="stage-mini-track"><span style="display:block;height:100%;width:${x.percent}%;background:${x.color}"></span></span></button>`).join('')}</div></section>`;}
/** Render pending projections; paginated by the shared read-table owner. No writes. */
function renderPendingActionsTable(rows,printing=false){const size=printing?Math.max(1,rows.length):DASHBOARD_VIEW_CONFIG.pendingPageSize,pages=Math.max(1,Math.ceil(rows.length/size)),current=printing?1:Math.min(dashboardPendingPage,pages);rows=sortTableRecords(rows,'pending',x=>[x.p.contract,x.p.title,x.stage,x.diffPct,x.remainingDays]);const total=rows.length;rows=rows.slice((current-1)*size,current*size);return `<section class="card dash-pending"><h2>งานค้างดำเนินการ <span class="pill">${total}</span></h2><p class="sub">รวมงานยังไม่แล้วเสร็จ รอส่งมอบ และรอเบิกจ่าย · เรียงตามความเร่งด่วน</p><div class="table-scroll"><table class="tbl dash-v25-clean-table" data-table-owner="pending"><thead><tr><th>เลขสัญญา</th><th>โครงการ</th><th>สถานะ</th><th>ผลต่างแผน/ผล</th><th>วันคงเหลือ</th><th>ดำเนินการ</th></tr></thead><tbody>${rows.map(({p,e,stage,diffPct,remainingDays})=>`<tr><td>${esc(p.contract)}</td><td>${esc(p.title)}</td><td>${esc(DASHBOARD_STAGES.find(x=>x.key===stage)?.label)}</td><td>${diffPct.toFixed(2)}%</td><td>${remainingDays===null?'ยังไม่ระบุ':remainingDays}</td><td><button type="button" class="btn" data-edit="${esc(p.id)}">ดูรายละเอียด</button></td></tr>`).join('')||'<tr><td colspan="6">ไม่มีงานค้างดำเนินการตามตัวกรอง</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${current} / ${pages}</span><div class="actions"><button type="button" class="btn" data-pending-page="${current-1}" ${current<=1?'disabled':''}>ก่อนหน้า</button><button type="button" class="btn" data-pending-page="${current+1}" ${current>=pages?'disabled':''}>ถัดไป</button></div></div></section>`;}
/** @param {Array} rows Filtered rows. @returns {string} Escaped, bounded main table. No state writes. */
function renderDashboardProjectsTable(rows){
 rows=sortTableRecords(rows,'projects',x=>[x.p.contract,x.p.title,x.record?.contractValue,x.e.actual,x.stage?.key]);
 const size=DASHBOARD_VIEW_CONFIG.recentPageSize,pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(page,pages);
 return `<section class="card table-card"><div class="table-top"><h2>ตารางโครงการทั้งหมด</h2><span>${rows.length} สัญญา</span></div><div class="table-scroll"><table class="tbl dash-v25-clean-table" data-table-owner="projects" data-selection-key="weekly:${selected}" data-selection-ids="${esc(JSON.stringify(rows.map(x=>x.p.id)))}"><thead><tr><th>เลขสัญญา / สายทาง</th><th>โครงการ / ผู้รับจ้าง</th><th>ความก้าวหน้า</th><th>สถานะ / รายละเอียด</th></tr></thead><tbody>${rows.slice((current-1)*size,current*size).map(({p,e,record:r,stage,actualPct})=>`<tr data-id="${esc(p.id)}"><td>${esc(p.contract)}<div class="sub">${(r.segments||[]).map(segment=>esc(['ทล. '+segment.routeNumber,segment.controlSection].filter(Boolean).join(' / '))).join('<br>')}</div></td><td>${esc(p.title)}<div class="sub">${esc(p.contractor)} · ${r.contractValue==null||r.contractValue===''?'ยังไม่ระบุวงเงิน':money(r.contractValue)}</div></td><td><div class="dash-table-progress"><span style="width:${actualPct}%"></span></div><strong>${Number(e.actual).toFixed(1)}%</strong><div class="sub">แผน ${Number(e.plan).toFixed(1)}%</div></td><td><span class="pill">${esc(stage?.label||'ยังไม่ระบุ')}</span><button class="btn" data-edit="${esc(p.id)}">ดูรายละเอียด</button></td></tr>`).join('')||'<tr><td colspan="4">ไม่พบโครงการตามตัวกรอง</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${current} / ${pages}</span><div class="actions"><button type="button" class="btn" data-page="${current-1}" ${current<=1?'disabled':''}>ก่อนหน้า</button><button type="button" class="btn" data-page="${current+1}" ${current>=pages?'disabled':''}>ถัดไป</button></div></div></section>`;
}
/** @param {Array} groups Computed account metrics. @param {string} insightHeadline Trusted numeric insight markup. @returns {string} Escaped chart; no state writes. */
function renderBudgetAccountChart(groups,insightHeadline){return `  <section class="card dash-v25-card dash-budget-progress">
   <div class="card-header"><div><h2>ความคืบหน้าตามบัญชีงบประมาณ</h2><div class="sub">${insightHeadline}</div></div></div>
   <div class="budget-chart-container">
    ${groups.map(bg=>`
     <div class="budget-chart-row">
      <button type="button" class="budget-row-label" data-filter-budget="${esc(bg.name)}" title="กรองตาม ${esc(bg.name)}">${esc(bg.name)}</button>
      <div class="budget-row-chart">
       <div class="budget-grid-lines"><span style="left:0%"></span><span style="left:20%"></span><span style="left:40%"></span><span style="left:60%"></span><span style="left:80%"></span><span style="left:100%"></span></div>
       <div class="budget-bar" style="width:${Math.min(100,Math.max(0,bg.actual))}%"></div>
       <div class="budget-plan-marker" style="left:${Math.min(100,Math.max(0,bg.plan))}%" title="แผน ${bg.plan.toFixed(1)}%"></div>
      </div>
      <div class="budget-row-val">${bg.actual.toFixed(1)}%<small>${bg.count} สัญญา</small></div>
     </div>
    `).join('')||'<p class="empty">ยังไม่มีข้อมูลบัญชีงบประมาณในรายงานที่เลือก</p>'}
    <div class="budget-axis-labels"><span>0</span><span>20</span><span>40</span><span>60</span><span>80</span><span>100</span></div>
   </div>
  </section>
`;}
/** Render secondary dashboard controls without crowding the reference filter row.
 * @param {object} model Resolved dashboard view model. @returns {string} Escaped disclosure HTML.
 */
function renderReferenceDashboardTools(){
 const f=sharedContractFilters(),rows=view==='projects'?registryVisibleRecords().map(r=>({r})):activeRows();
 const opts=sharedIndex().options(rows,f.plan),stages=DASHBOARD_STAGES.map(x=>({value:x.key,label:x.label}));
 const field=(key,label,options,value='',empty='',extra='')=>{
  const fallback=value&&value!==empty&&!options.some(o=>o.value===value)?[{value,label:'ค่าที่เลือกไว้ · ไม่พบในหน้านี้'}]:[];
  return `<label ${extra}><select id="dashboard-${key}" aria-label="${esc(label)}"><option value="${empty}">${esc(label)} (ทั้งหมด)</option>${[...options,...fallback].map(o=>`<option value="${esc(o.value)}" ${o.value===value?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`;
 };
 const optional=[f.contractor,f.supervisor].some(Boolean);
 const activeType=f.category==='__none__'?'ยังไม่ระบุประเภทงาน':state.workTypes.find(x=>x.id===f.category&&!x.deletedAt)?.name||'ค่าที่เลือกไว้';
 const activeTypeControl=view!=='weekly'&&f.category?`<button type="button" class="btn pn-active-work-type" id="dashboard-clear-category" aria-label="ล้างประเภทงาน: ${esc(activeType)}"><span>ประเภทงาน: ${esc(activeType)}</span><span aria-hidden="true">×</span></button>`:'';
 return `<button type="button" class="btn pn-review-filter-toggle" id="dashboard-tools-toggle" aria-expanded="${dashboardToolsOpen}" aria-controls="dashboard-tools-panel"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true"><path d="M4 7h16M7 12h10m-7 5h4" stroke-linecap="round"/></svg><span>ตัวกรอง</span></button>
 ${activeTypeControl}
 <div id="dashboard-tools-panel" class="dash-reference-tools-panel pn-facet-panel" ${dashboardToolsOpen?'':'hidden'}>
 ${field('budget','บัญชีงบประมาณ',opts.budget,f.budget)}
 ${field('plan','หมวดแผนงาน',opts.plan,f.plan)}
 ${view==='weekly'?field('category','ประเภทงาน',[{value:'__none__',label:'ยังไม่ระบุประเภทงาน'},...state.workTypes.filter(x=>!x.deletedAt).map(x=>({value:x.id,label:x.name}))],f.category):''}
 ${field('stage','สถานะสัญญา',stages,f.status,'all')}
 ${field('route','ทางหลวง / ตอนควบคุม',opts.route,f.route)}
 ${(f.plan||f.workCode)?field('work-code','รหัสงาน',opts.workCode,f.workCode,'','class="pn-filter-wide"'):''}
 <div id="dashboard-people-panel" class="pn-filter-people" ${sharedPeopleOpen||optional?'':'hidden'}>
 ${field('contractor','ผู้รับจ้าง',opts.contractor,f.contractor)}
 ${field('supervisor','ผู้ควบคุมงาน',opts.supervisor,f.supervisor)}
 </div>
 <div class="pn-review-filter-actions">
 <button type="button" class="btn" id="dashboard-clear">ล้างตัวกรอง</button>
 <button type="button" class="btn pn-facet-disclosure" id="dashboard-people-toggle" aria-expanded="${sharedPeopleOpen||optional}" aria-controls="dashboard-people-panel">ผู้เกี่ยวข้อง</button>
 </div></div>`;
}
function bindSharedContractTools(){
 const toggle=$('#dashboard-tools-toggle'),panel=$('#dashboard-tools-panel');
 if(!toggle||!panel)return;
 const people=$('#dashboard-people-toggle'),peoplePanel=$('#dashboard-people-panel');
 const setPeople=open=>{sharedPeopleOpen=open;peoplePanel.hidden=!open;people.setAttribute('aria-expanded',String(open));};
 const setOpen=open=>{dashboardToolsOpen=open;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));};
 toggle.onclick=()=>setOpen(!dashboardToolsOpen);
 people.onclick=()=>setPeople(peoplePanel.hidden);
 panel.onkeydown=event=>{
  if(event.key!=='Escape'||event.defaultPrevented)return;
  event.preventDefault();
  setOpen(false);toggle.focus({preventScroll:true});
 };
 const rerenderFilter=id=>{const focused=document.activeElement?.id===id;page=dashboardPendingPage=1;render();if(focused)$('#'+id)?.focus({preventScroll:true});};
 const controls={'category':v=>category=v,'budget':v=>budgetFilter=v,'plan':v=>{sharedPlan=v;sharedWorkCode='';},'work-code':v=>sharedWorkCode=v,'stage':v=>dashboardStage=v,'route':v=>dashboardRoute=v,'contractor':v=>sharedContractor=v,'supervisor':v=>dashboardSupervisor=v};
 for(const [key,set] of Object.entries(controls)){const id='dashboard-'+key,control=$('#'+id);if(control)control.onchange=()=>{set(control.value);rerenderFilter(id);};}
 const clearCategory=$('#dashboard-clear-category');
 if(clearCategory)clearCategory.onclick=()=>{category='';rerenderFilter('dashboard-clear-category');$('#dashboard-tools-toggle')?.focus({preventScroll:true});};
 $('#dashboard-clear').onclick=()=>{query=category=budgetFilter=dashboardPendingQuery='';dashboardPendingMode='all';filter='all';filterUnconfirmed=false;registryFilter='';sharedPeopleOpen=false;resetSharedContracts();rerenderFilter('dashboard-clear');};
}
/** Bind reference dashboard filters to the existing read state and export owners.
 * @returns {void} Attaches idempotent handlers; no automatic persistence writes.
 */
function bindReferenceDashboardControls(){
 $$('[data-dashboard-completion]').forEach(button=>button.onclick=()=>{
  dashboardCompletion=button.dataset.dashboardCompletion===dashboardCompletion?'':button.dataset.dashboardCompletion;
  page=1;render();const table=$('#dashboard-project-table');table?.focus({preventScroll:true});
  table?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
 });
 bindSharedContractTools();
 const pending=$('#dashboard-pending-search');if(pending)pending.oninput=()=>{dashboardPendingQuery=pending.value;dashboardPendingPage=1;render();const next=$('#dashboard-pending-search');next?.focus();next?.setSelectionRange?.(next.value.length,next.value.length);};
 $$('[data-dashboard-pending-mode]').forEach(button=>button.onclick=()=>{dashboardPendingMode=button.dataset.dashboardPendingMode;dashboardPendingPage=1;render();});
 $$('[data-go-pending]').forEach(button=>button.onclick=()=>{dashboardPendingMode='incomplete';dashboardPendingPage=1;render();document.querySelector('.dash-pending')?.scrollIntoView({behavior:'smooth',block:'nearest'});});
 $('#dashboard-table-type')?.addEventListener('change',event=>{category=event.target.value;page=1;render();});
 $('#dashboard-csv').onclick=()=>{const m=selectDashboardViewModel({state,rows:activeRows(),filters:sharedContractFilters(),year,funding,asOfDate:today()}),cell=value=>'"'+String(value??'').replaceAll('"','""')+'"';download('\ufeff'+[['เลขสัญญา','โครงการ','แผนสะสม %','ผลงานสะสม %','สถานะ'],...dashboardVisibleProjects(m.projectRows).map(item=>[item.p.contract,item.p.title,item.e.plan,item.e.actual,item.stage.label])].map(row=>row.map(cell).join(',')).join('\r\n'),'ภาพรวมโครงการ-'+today()+'.csv','text/csv;charset=utf-8');};
 $('#dashboard-print-summary').onclick=()=>{const m=selectDashboardViewModel({state,rows:activeRows(),filters:sharedContractFilters(),year,funding,asOfDate:today()});modal('พิมพ์สรุปภาพรวมโครงการ','<button type="button" class="btn primary" id="dashboard-print" disabled>พิมพ์ / บันทึก PDF</button><iframe id="dashboard-print-frame" title="สรุปภาพรวมโครงการ" style="width:100%;height:65vh;border:0"></iframe>');const frame=$('#dashboard-print-frame');frame.srcdoc='<!doctype html><html lang="th"><meta charset="utf-8"><style>body{font:16px Tahoma,sans-serif;color:#111}table{border-collapse:collapse;width:100%}td,th{padding:8px;border:1px solid #777}</style><h1>ภาพรวมโครงการ</h1><p>'+esc(fundingName(state,funding))+' · ปีงบประมาณ '+year+'</p>'+renderContractStatusSection(m.statusDistribution)+renderPendingActionsTable(m.pendingRows,true)+'</html>';frame.onload=()=>{$('#dashboard-print').disabled=false;};$('#dashboard-print').onclick=()=>withButtonLock($('#dashboard-print'),async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.print();},error=>toast(error.message,true));};
}
/** Render the approved reference dashboard from resolved live view models. No writes. */
function dashboard(){return PN_PAGES.dashboard(getPageContext());}
/** Render reference trend SVG area chart matching plannet_doh_(2).html. */
function renderDashboardTrendPanel(history){
 const list=Array.isArray(history)?history:[];
 if(!list.length){
  return '<section class="dash-v25-card card premium-panel trend-card"><h3><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>แนวโน้มความก้าวหน้า (สะสม)</h3><p class="empty">ยังไม่มีประวัติรายงานเพียงพอสำหรับแสดงแนวโน้ม</p><p class="premium-note">อ้างอิงคลังรายงานเดิม · ไม่แยกตามตัวกรองโครงการ</p></section>';
 }
 const pts=list.length===1?[list[0],list[0]]:list;
 const w=580,h=190,padL=44,padR=22,padT=14,padB=28,innerW=w-padL-padR,innerH=h-padT-padB;
 const x=i=>padL+(i/(pts.length-1))*innerW;
 const y=v=>padT+innerH-(Math.min(100,Math.max(0,Number(v)||0))/100)*innerH;
 const actualLine=pts.map((item,i)=>x(i).toFixed(1)+','+y(item.actual).toFixed(1)).join(' ');
 const area=`${padL},${padT+innerH} ${actualLine} ${w-padR},${padT+innerH}`;
 const grid=[0,20,40,60,80,100].map(val=>{
  const py=y(val).toFixed(1);
  return `<line x1="${padL}" y1="${py}" x2="${w-padR}" y2="${py}" stroke="currentColor" stroke-opacity=".09"/><text x="${padL-8}" y="${Number(py)+3.5}" text-anchor="end" font-size="11" fill="currentColor" opacity=".62">${val}%</text>`;
 }).join('');
 const dots=pts.map((item,i)=>`<g><circle cx="${x(i).toFixed(1)}" cy="${y(item.actual).toFixed(1)}" r="4.8" fill="#eec15e" stroke="#ffffff" stroke-width="1.6"><title>${esc(weekLabel(item.report))}: ผลงาน ${item.actual.toFixed(2)}% / แผน ${item.plan.toFixed(2)}%</title></circle><text x="${x(i).toFixed(1)}" y="${h-6}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".72">${esc(String(item.report?.title||weekLabel(item.report)).slice(0,14))}</text></g>`).join('');
 return `<section class="dash-v25-card card premium-panel trend-card"><h3><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>แนวโน้มความก้าวหน้า (สะสม)</h3><div class="premium-chart"><svg class="trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="กราฟแนวโน้มความก้าวหน้าสะสม"><defs><linearGradient id="pnTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#eec15e" stop-opacity=".38"/><stop offset="100%" stop-color="#eec15e" stop-opacity=".02"/></linearGradient></defs>${grid}<polygon points="${area}" fill="url(#pnTrendFill)"/><polyline points="${actualLine}" fill="none" stroke="#eec15e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg></div><p class="premium-note">อ้างอิงคลังรายงานเดิม · ไม่แยกตามตัวกรองโครงการ</p></section>`;
}
function renderDashboardVisualPanels(layout,{stages,m,omitStatusCard=false}){
 const stageColors={ongoing:'#2499dc',deliver:'#eeb64f',pay:'#a783e2',paid:'#13b59d',expired:'#e75a66'};
 let donutOff=0;
 const donutStops=stages.map(s=>{const from=donutOff;donutOff+=Number(s.percent)||0;return `${stageColors[s.key]||s.color} ${from.toFixed(2)}% ${donutOff.toFixed(2)}%`;}).join(',');
 const workPalette=['#159c6c','#d97706','#2499dc','#8b5cf6','#ef4444','#0891b2','#b45309','#6366f1'];
 const renderWorkDonut=()=>{
  if(!m.workTypes.length)return '';
  const r=60,circ=2*Math.PI*r;
  let cum=0;
  const segs=m.workTypes.map((item,idx)=>{
   const len=circ*(item.percent/100),dash=`${len.toFixed(2)} ${(circ-len).toFixed(2)}`,offset=-(circ*(cum/100));
   cum+=item.percent;
   return `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${workPalette[idx%workPalette.length]}" stroke-width="34" stroke-dasharray="${dash}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 90 90)"><title>${esc(item.name)}: ${item.count} สัญญา (${item.percent.toFixed(1)}%)</title></circle>`;
  }).join('');
  return `<svg class="work-type-donut-svg" viewBox="0 0 180 180" role="img" aria-label="กราฟสัดส่วนสัญญาตามประเภทงาน">${segs}</svg>`;
 };
 const pipelineCard=layout.showStatusDonut&&!omitStatusCard?`<section class="dash-v25-card card premium-panel pipe dash-pipeline-card v283-enter"><h3><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 16V11M12 16V7M16 16v-3"/></svg>สถานะสัญญา (${m.rows.length} สัญญา)</h3><div class="premium-status"><div class="premium-donut" style="background:${m.rows.length?`conic-gradient(${donutStops})`:'var(--border-subtle)'}"><div><strong>${m.rows.length}</strong><span>สัญญา</span></div></div><div class="pills pipeline-stages">${stages.map(item=>`<button type="button" class="pill-box premium-status-row pipeline-stage ${dashboardStage===item.key?'active':''}" data-dashboard-status="${item.key}" title="${esc(item.label)}"><span class="swatch" style="background:${stageColors[item.key]||item.color}"></span><span>${esc(item.label)}</span><b>${item.count}</b><em class="pill-tag">${item.percent.toFixed(2)}%</em></button>`).join('')}</div></div><div class="pipeline-bar-track" aria-hidden="true">${stages.map(item=>`<span style="width:${item.percent}%;background:${stageColors[item.key]||item.color}"></span>`).join('')}</div><p class="premium-note">สถานะรวมของปีและกลุ่มงบที่เลือก · คลิกสถานะเพื่อกรอง</p></section>`:'';
 const budgetCard=layout.showBudgetChart?`<section class="dash-v25-card card premium-panel route dash-budget-progress v283-enter"><h3>ผลงานเทียบแผนตามบัญชีงบประมาณ</h3><p class="chart-description">แท่งเข้ม: ผลงานจริง · แท่งอ่อน: แผนสะสม (%)</p><div class="vbar-legend"><span><i class="act"></i>ผลงานจริง (%)</span><span><i class="plan"></i>แผนสะสม (%)</span></div><div class="budget-chart-container v282-vertical-bars">${m.budgetGroups.length?`<div class="vbar-grid">${[100,90,80,70,60,50,40,30,20,10,0].map(t=>`<div class="vbar-tick" style="top:${100-t}%"><span>${t}</span><i></i></div>`).join('')}</div><div class="vbar-cols">${m.budgetGroups.map(item=>`<button type="button" class="vbar-group budget-chart-row ${budgetFilter===item.name?'selected':''}" data-filter-budget="${esc(item.name)}" title="${esc(item.name)} · ผลงาน ${item.actual.toFixed(1)}% · แผน ${item.plan.toFixed(1)}% (${item.count} สัญญา)"><div class="vbar-pair"><span class="vbar-actual budget-bar" style="height:${Math.min(100,Math.max(0,item.actual)).toFixed(1)}%"></span><span class="vbar-plan budget-plan-marker" style="height:${Math.min(100,Math.max(0,item.plan)).toFixed(1)}%"></span></div><span class="vbar-label">${esc(item.name)}</span></button>`).join('')}</div>`:'<p class="empty">ยังไม่มีข้อมูลบัญชีงบประมาณ</p>'}</div></section>`:'';
 const distCard=layout.showStatusDonut?`<section class="dash-v25-card card premium-panel donut-card work-type-panel v283-enter"><h3>สัดส่วนสัญญาตามประเภทงาน</h3><p class="chart-description">จาก ${m.rows.length} สัญญาตามตัวกรองปัจจุบัน</p><div class="work-type-split">${renderWorkDonut()}<ul class="work-type-bars">${m.workTypes.map((item,index)=>`<li><button type="button" class="${category===item.id?'active':''}" data-dashboard-work-type="${esc(item.id)}" aria-label="${esc(item.name)} ${item.count} สัญญา ${item.percent.toFixed(1)} เปอร์เซ็นต์ เลือกเพื่อกรองรายการ"><span class="work-type-swatch" style="background:${workPalette[index%workPalette.length]}"></span><span class="work-type-label">${esc(item.name)}</span><span class="work-type-percent">${item.count} (${item.percent.toFixed(0)}%)</span></button></li>`).join('')||'<li class="empty">ไม่พบประเภทงานตามตัวกรอง</li>'}</ul></div></section>`:'';
 const topRow=(pipelineCard||layout.showStatusDonut)?`<section class="premium-analytics">${pipelineCard}${renderDashboardTrendPanel(m.history)}</section>`:'';
 const bottomRow=`<div class="dash-visual-grid">${budgetCard}${distCard}</div>`;
 return topRow+bottomRow;
}
/** @param {Array} rows Dashboard's already scoped rows. @returns {Array} Projects shown by the ring selection. */
function dashboardVisibleProjects(rows){
 return dashboardCompletion?rows.filter(({e})=>complete(e)===(dashboardCompletion==='complete')):rows;
}
/** Render the reference table variant matching plannet_doh_(2).html. */
function renderReferenceDashboardTable(rows,model,pending,chip){
 if(!pending)rows=dashboardVisibleProjects(rows);
 const scopeIndex=sharedIndex();
 const size=DASHBOARD_VIEW_CONFIG.pageSize,current=Math.max(1,Math.min(pending?dashboardPendingPage:page,Math.max(1,Math.ceil(rows.length/size)))),pages=Math.max(1,Math.ceil(rows.length/size)),shown=rows.slice((current-1)*size,current*size);
 const footer=`<div class="table-foot"><span>หน้า ${current} / ${pages}</span><div class="actions"><button type="button" class="btn" ${pending?'data-pending-page':'data-page'}="${current-1}" ${current<=1?'disabled':''}>&lsaquo; ก่อนหน้า</button><button type="button" class="btn" ${pending?'data-pending-page':'data-page'}="${current+1}" ${current>=pages?'disabled':''}>ถัดไป &rsaquo;</button></div></div>`;
 return `<section class="dash-v25-card card ${pending?'mini dash-pending':'tcard table-card'}" ${pending?'':'id="dashboard-project-table" tabindex="-1" aria-labelledby="dashboard-project-heading"'}>${pending?`<div class="mtop mtop-head"><h3 class="mtitle">งานค้างดำเนินการ</h3><div class="mtop-actions"><button type="button" class="btn-primary mbtn" data-action="new-project">＋ เพิ่มสัญญา</button><button type="button" class="btn-ghost mfull" data-view="projects">เปิดทะเบียนเต็ม ↗</button></div></div><div class="mtop mtop-filter"><input type="search" id="dashboard-pending-search" class="msearch input-ctrl" aria-label="ค้นหางานค้างดำเนินการ" placeholder="ค้นหางานค้าง..." value="${esc(dashboardPendingQuery)}"><div class="chips">${[['all','ทั้งหมด',model.pendingCounts.all],['incomplete','ยังไม่แล้วเสร็จ',model.pendingCounts.incomplete],['expired','หมดอายุสัญญา',model.pendingCounts.expired],['followup','ต้องตามต่อ/รอเบิก',model.pendingCounts.followup]].map(([key,label,count])=>`<button type="button" class="chip ${dashboardPendingMode===key?'on':''}" data-dashboard-pending-mode="${key}">${label}</button>`).join('')}</div></div>`:`<div class="pn-project-table-heading"><h3 id="dashboard-project-heading">ทะเบียนโครงการ</h3><details class="dashboard-export-tools pn-project-table-export"><summary class="btn">ส่งออก / พิมพ์</summary><div class="pn-project-export-panel"><button type="button" class="btn" id="dashboard-csv">ส่งออก CSV</button><button type="button" class="btn" id="dashboard-print-summary">พิมพ์สรุป</button><button type="button" class="btn" data-action="refresh-cloud">รีเฟรชข้อมูล</button></div></details></div><div class="chips">${chip('all','ทั้งหมด',model.metrics.total)}${model.statusDistribution.filter(item=>item.key!=='expired').map(item=>chip(item.key,item.label,item.count)).join('')}</div>${dashboardCompletion?`<div class="pn-project-table-heading"><span>${dashboardCompletion==='complete'?'โครงการที่แล้วเสร็จ':'โครงการที่ยังไม่แล้วเสร็จ'}</span><button class="btn" type="button" data-dashboard-completion="${dashboardCompletion}">ล้างตัวกรองสถานะนี้</button></div>`:''}`}<div class="table-scroll"><table class="tbl dash-v25-clean-table" data-table-owner="${pending?'pending':'projects'}"><thead><tr>${pending?'<th>✓</th>':''}<th>เลขสัญญา</th><th>${pending?'ชื่อสัญญา / งาน':'ชื่องาน'}</th>${pending?'<th>ผู้รับจ้าง</th>':'<th>ความคืบหน้า</th><th>สถานะ</th>'}</tr></thead><tbody>${shown.map(item=>`<tr data-id="${esc(item.p.id)}" data-route="${esc((item.record.segments||[]).map(segment=>segment.routeNumber).join('|'))}" data-route-sections="${esc(scopeIndex.profile(item).routes.map(segment=>segment.key).join('|'))}">${pending?`<td><button type="button" class="ck ${item.e.confirmed?'confirmed':''}" data-edit="${esc(item.p.id)}" aria-label="รายละเอียด ${esc(item.p.contract)}">${item.e.confirmed?'✓':''}</button></td>`:''}<td><button type="button" class="contract-link" data-edit="${esc(item.p.id)}">${esc(item.p.contract)}</button></td><td><button type="button" class="contract-open" data-edit="${esc(item.p.id)}">${esc(item.p.title)}</button></td>${pending?`<td class="sub-cell">${esc(item.p.contractor||'ยังไม่ระบุ')}<small class="pending-status-sub"> · ${esc(item.statusLabel)}</small></td>`:`<td><div class="tbar-wrap"><span class="tbar"><i class="a v283-progress" style="width:${item.actualPct}%"></i></span><span class="tpct">${item.actualPct.toFixed(1)}%</span></div></td><td><span class="st ${item.statusTone}">${esc(item.statusLabel)}</span></td>`}</tr>`).join('')||`<tr><td colspan="4" class="empty">ไม่พบโครงการตามตัวกรอง</td></tr>`}</tbody></table></div>${footer}</section>`;
}
let expiredPage=1;function expiredContractsPanel(){const rows=sortTableRecords(registryVisibleRecords().filter(r=>registryExpired(state,r)).sort((a,b)=>effectiveEnd(a).localeCompare(effectiveEnd(b))),'expired',r=>[r.contract,r.title,effectiveEnd(r),days(today(),effectiveEnd(r))]),max=Math.max(1,Math.ceil(rows.length/tableSize('expired')));expiredPage=Math.min(expiredPage,max);return `<section class="card" id="expired-contracts"><h2>งานที่หมดอายุสัญญาและยังไม่แล้วเสร็จ <span class="pill warn">${rows.length}</span></h2><div class="table-scroll"><table data-table-owner="expired" data-selection-key="expired:${funding}:${year}" data-selection-ids="${esc(JSON.stringify(rows.map(x=>x.id)))}"><thead><tr><th>เลขสัญญา</th><th>ชื่องาน</th><th>วันสิ้นสุด</th><th>เกินกำหนด (วัน)</th><th>จัดการ</th></tr></thead><tbody>${rows.slice((expiredPage-1)*tableSize('expired'),expiredPage*tableSize('expired')).map(r=>`<tr data-select-id="${r.id}"><td>${esc(r.contract)}</td><td>${esc(r.title)}</td><td>${fmt(effectiveEnd(r))}</td><td>${days(today(),effectiveEnd(r))}</td><td><button class="btn" data-registry-view="${r.id}">ดูรายละเอียด</button></td></tr>`).join('')||'<tr><td colspan="5">ไม่มีสัญญาที่หมดอายุในกลุ่มงบและปีนี้</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${expiredPage} / ${max}</span><button class="btn" data-expired-page="${expiredPage-1}" ${expiredPage===1?'disabled':''}>ก่อนหน้า</button><button class="btn" data-expired-page="${expiredPage+1}" ${expiredPage===max?'disabled':''}>ถัดไป</button></div></section>`;}
/** Decorative role marker; retain the original editable name node and label. */
function renderWeeklyPersonPrefix(kind,label){
 const path=kind==='contractor'?'M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 7h.01M15 7h.01M9 11h.01M15 11h.01M9 21v-6h6v6':'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z';
 return `<span class="pn-weekly-person-prefix"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg><span>${label}:</span></span>`;
}
/** @param {object} entry Weekly entry. @returns {string} Escaped lifecycle badge markup. */
function weeklyLifecycleBadge(entry){
 const {stage,label}=openWeeklyLifecycle(entry);
 return `<span class="pill pn-weekly-lifecycle pn-weekly-lifecycle-${stage}">${esc(label)}</span>`;
}
/** @param {string} id Project ID. @param {object} entry Weekly entry. @returns {string} Current stage action or no control. */
function weeklyLifecycleAction(id,entry){
 if(weeklyInlinePaidLocked(report(),entry))return `<button type="button" class="btn pn-weekly-date-step" data-amend-entry="${esc(id)}" aria-label="แก้ไขรายการที่เบิกจ่ายแล้ว">${miniIcon('edit')}<span>แก้ไขรายการ</span></button>`;
 const {action}=openWeeklyLifecycle(entry);
 return action?`<button type="button" class="btn weekly-dates-action pn-weekly-date-step" data-contract-dates="${esc(id)}" aria-label="${esc(action)}"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18m-13 5 2.5 2.5L16 13"/></svg><span>${esc(action)}</span></button>`:'<span aria-hidden="true">–</span>';
}
function projectTable(rows,weekly=false){return weeklyPageRenderers?.table(rows,weekly)??'';}
let weeklyPaidCarry,weeklyPaidShowAllReport;
const noPaidCarry=new Set();
let renderedWeeklyPaidIds=noPaidCarry;
/**
 * Build a proof key only for a hydrated, clean, online weekly workspace.
 * @param {object} [s] Active workspace and revision.
 * @returns {{r: object, scope: {reportId:string,funding:string,year:number,revision:number}, key:string}|null} Exact scope or no eligible context.
 */
function weeklyPaidCarryContext(s=state){
 // No additional proof request before the matching server capability is released.
 if(typeof document==='undefined'||!document.querySelector('meta[name="pn-weekly-paid-carry"][content="enabled"]'))return null;
 if(view!=='weekly'||!cloudMode||!navigator.onLine||editDrafts.size||outbox.some(j=>j.kind!=='activity'))return null;
 const r=s.reports.find(item=>item.id===selected),scope=s.loadedScope;
 if(!r||r.locked||r.imported||r._unloaded||scope?.reportId!==r.id||scope?.funding!==funding||scope?.year!==year||!Number.isSafeInteger(s.revision)||!Object.values(r.entries||{}).some(e=>weeklyPaidCarryCandidate(e,r.end)))return null;
 return {r,scope:{reportId:r.id,funding,year,revision:s.revision},key:JSON.stringify([r.id,funding,year,s.revision])};
}
/**
 * Read verified paid ids without mutating state or using a receipt from a different scope.
 * @param {object} [s] Active workspace.
 * @returns {Set<string>} Verified ids or an empty set when the receipt is unavailable.
 */
function activePaidCarryIds(s=state){
 const ctx=weeklyPaidCarryContext(s);return ctx&&weeklyPaidCarry?.key===ctx.key?weeklyVerifiedPaidCarryIds(weeklyPaidCarry.response,ctx.scope,ctx.r):noPaidCarry;
}
/**
 * Update proof labels and inline controls after a weekly table is rendered.
 * @returns {void} Does not change entries or write to storage.
 */
function paintWeeklyPaidCarry(){
 const notice=$('#app [data-paid-carry-count]');if(view!=='weekly'||!notice)return;
 const ids=activePaidCarryIds(),r=report(),entries=Object.entries(r.entries||{}),exempt=entries.filter(([id,e])=>ids.has(id)&&!e.confirmed).length,pending=entries.filter(([id,e])=>!e.confirmed&&!ids.has(id)).length;
 notice.hidden=!ids.size;notice.textContent=ids.size?'เบิกจ่ายครบ '+ids.size+' รายการ · ไม่ต้องยืนยันซ้ำ '+exempt+' รายการ · ยังต้องยืนยัน '+pending+' รายการ ':'';
 const toggle=$('#app [data-paid-saved-show-all]');
 if(toggle){const showing=weeklyPaidShowAllReport===r.id;toggle.hidden=!ids.size;toggle.textContent=showing?'เฉพาะงานที่ต้องอัปเดต':'ดูทั้งหมด รวมงานเบิกจ่ายแล้ว';toggle.setAttribute('aria-pressed',String(showing));}
 // Verified rows exposed by Show All are read-only in the inline grid. Their deliberate detail/edit action stays available.
 if(ids.size)for(const row of $$('#app .weekly-table tr[data-id]'))if(ids.has(row.dataset.id)){
  for(const field of row.querySelectorAll('[data-entry],[data-inline-name]')){
   const text=document.createElement('span');if(field.classList.contains('name'))text.className='name';
   text.textContent=field.matches('input,select,textarea')?field.value:field.textContent;field.replaceWith(text);
  }
 }
 $$('#app [data-paid-carry-row]').forEach(b=>{b.hidden=!ids.has(b.dataset.paidCarryRow);});
 const unconfirmed=$('#app [data-filter-unconfirmed]');if(unconfirmed){const count=activeRows().filter(row=>!row.e.confirmed&&!ids.has(row.p.id)).length;unconfirmed.textContent='⚠ ยังไม่ยืนยัน ('+count+')';unconfirmed.hidden=!filterUnconfirmed&&count===0;}
}
/**
 * Rebuild the active queue when the verified ids differ from what the table used.
 * @returns {void} Preserves pending form edits through the normal render/restore flow.
 */
/** @returns {void} Reconcile the rendered rows with the current paid proof, without fetching. */
function reconcileWeeklyPaidQueue(){
 if(view!=='weekly')return;
 const ids=activePaidCarryIds();
 if(ids.size!==renderedWeeklyPaidIds.size||[...ids].some(id=>!renderedWeeklyPaidIds.has(id))){
  const input=document.activeElement;
  // A number input exposes no caret API. Leave its native editor in place until focusout.
  if(input?.matches('#app input[type=number][data-entry]')&&editDrafts.has(selected+'|'+input.closest('tr').dataset.id+'|'+input.dataset.entry)){
   paintWeeklyPaidCarry();return;
  }
  render();return;
 }
 paintWeeklyPaidCarry();
}
/**
 * Refresh the scoped proof receipt, using no exemptions for failed or invalid responses.
 * @param {{force?:boolean,paint?:boolean}} [options] Force a fresh request when idle; optionally reconcile the displayed queue.
 * @returns {Promise<Set<string>>} Ids still verified for the current scope.
 */
async function refreshWeeklyPaidCarry({force=false,paint=false}={}){
 const ctx=weeklyPaidCarryContext();if(!ctx){if(paint)reconcileWeeklyPaidQueue();return noPaidCarry;}
 let job=weeklyPaidCarry;
 if(job?.key!==ctx.key||force&&!job.promise){
  job={key:ctx.key,response:null,promise:null};weeklyPaidCarry=job;
  job.promise=cloud.loadPaidCarryProofCloud(ctx.scope).then(response=>{job.response=response;},()=>{}).finally(()=>{job.promise=null;});
 }
 await job.promise;
 if(paint&&weeklyPaidCarry===job)reconcileWeeklyPaidQueue();
 return activePaidCarryIds();
}
if(typeof window!=='undefined'){
 window.addEventListener('offline',reconcileWeeklyPaidQueue);
 window.addEventListener('online',()=>{void refreshWeeklyPaidCarry({force:true,paint:true});});
 document.addEventListener('input',e=>{
  if(view==='weekly'&&renderedWeeklyPaidIds.size&&e.target.matches?.('#app [data-entry]')&&!e.isComposing)reconcileWeeklyPaidQueue();
 });
 document.addEventListener('compositionend',e=>{
  if(view==='weekly'&&e.target.matches?.('#app [data-entry]'))reconcileWeeklyPaidQueue();
 });
 document.addEventListener('focusout',e=>{
  if(view==='weekly'&&e.target.matches?.('#app input[type=number][data-entry]')&&renderedWeeklyPaidIds.size)requestAnimationFrame(reconcileWeeklyPaidQueue);
 });
}
async function weeklyArchiveDialog(){
 await mutationTail;await new Promise(resolve=>requestAnimationFrame(resolve));if(editDrafts.size)throw Error('มีค่าที่ยังบันทึกไม่สำเร็จ กรุณาแก้ไขหรือลองบันทึกค่าที่ค้างก่อนเก็บรายงาน');const requested=selected;await ensureScope();if(view!=='weekly'||requested!==selected)throw Error('รายงานเปลี่ยนไป กรุณาเปิดรายการที่ต้องการใหม่');const id=selected,r=state.reports.find(x=>x.id===id);if(!r||r.locked)throw Error('รายงานถูกเก็บแล้วหรือไม่พบรายงาน กรุณาโหลดล่าสุด');if(outbox.some(job=>job.kind!=='activity'))throw Error('ข้อมูลยังรอส่ง กรุณาส่งข้อมูลให้สำเร็จก่อนเก็บรายงาน');const verified=await refreshWeeklyPaidCarry({force:true,paint:true});if(view!=='weekly'||selected!==id||state.reports.find(x=>x.id===id)!==r)throw Error('รายงานเปลี่ยนไป กรุณาตรวจข้อมูลล่าสุดอีกครั้ง');const previous=Object.fromEntries(Object.keys(r.entries).map(pid=>[pid,previousEntry(r,pid)||{actual:0}])),issues=weeklyArchiveIssues(state,r,previous,verified),grouped=new Map();for(const issue of issues){const list=grouped.get(issue.projectId)||[];list.push(issue);grouped.set(issue.projectId,list);}
 const rScopeRevision=state.revision;
 modal(issues.length?'ตรวจข้อมูลก่อนเก็บรายงาน':'เก็บรายงานเข้าคลัง',issues.length?`<p role="alert">ยังเก็บรายงานไม่ได้ พบข้อมูลที่ต้องเติม ${grouped.size} รายการ</p><div class="archive-issues">${[...grouped].map(([pid,list])=>`<div class="notice"><strong>${esc(list[0].contract)}</strong><ul>${list.map(x=>'<li>'+esc(x.message)+'</li>').join('')}</ul>${pid&&list.some(x=>x.kind!=='confirmation')?`<button type="button" class="btn" data-archive-fix="${esc(pid)}" data-archive-kind="${list.some(x=>x.kind!=='dates')?'entry':'dates'}">แก้ไขข้อมูลรายการนี้</button>`:''}</div>`).join('')}</div><div class="actions"><button type="button" class="btn" data-archive-back>กลับไปตรวจรายการ</button>${issues.every(x=>x.kind==='confirmation')?'<button type="button" class="btn primary" data-archive-confirm>ยืนยันรายการที่ตรวจแล้ว</button>':''}</div>`:`<form id="archive-weekly-form"><p>ยืนยันครบ ${Object.keys(r.entries).length} รายการแล้ว พร้อมเก็บรายงานสัปดาห์ ${esc(fmt(r.start))} – ${esc(fmt(r.end))} เข้าคลัง</p><p class="hint">เก็บข้อมูลสัญญาและผลงาน ณ สัปดาห์นี้ไว้ สามารถแก้ย้อนหลังได้จากคลังรายงาน</p><div class="actions"><button type="button" class="btn" data-archive-back>กลับไปตรวจรายการ</button><button type="submit" class="btn primary">เก็บรายงานเข้าคลัง</button></div></form>`,issues.length?undefined:()=>withButtonLock($('#archive-weekly-form [type=submit]'),()=>mutate('เก็บรายงาน '+id,s=>{if(view!=='weekly'||selected!==id||s.revision!==rScopeRevision)throw Error('ข้อมูลรายงานเปลี่ยนไป กรุณาตรวจข้อมูลล่าสุดอีกครั้ง');const next=archivedWeeklyReport(s,id,previous,activePaidCarryIds(s));s.reports[s.reports.findIndex(x=>x.id===id)]=next;})));
 $('[data-archive-back]').onclick=()=>$('#modal').close();if($('[data-archive-confirm]'))$('[data-archive-confirm]').onclick=()=>withButtonLock($('[data-archive-confirm]'),()=>confirmWeeklySelection([...grouped.keys()].filter(Boolean)),e=>toast(e.message,true));$$('[data-archive-fix]').forEach(button=>button.onclick=()=>button.dataset.archiveKind==='dates'?archiveWeeklyDatesDialog(r,button.dataset.archiveFix):amendDialog(button.dataset.archiveFix));
}
/** Render weekly from the current validated scope. @returns {string} HTML; does not save business records. */
const getWeeklyRenderBindings=()=>({activePaidCarryIds,noPaidCarry,weeklyPaidShowAllReport,selected,complete,statusKey,sortTableRecords,weeklyUpdateQueueRows,reportRowsMatching,weeklySort,compareData,sortRows,effectiveEnd,tableSize,getPage:()=>page,setPage:value=>{page=value;},esc,query,filterUnconfirmed,state,budgetFilter,category,filter,weeklyExpired,report,fmt,sortHead,weeklyLifecycleBadge,renderWeeklyPersonPrefix,weeklyLifecycleAction,effectiveDays,elapsed,expired,computeStatusDistribution,today,dashboardStage,renderPnStatusIcon});
function weekly(){
 if(!PN_PAGES.weekly){
  loadWeeklyPage(getWeeklyRenderBindings,()=>{if(view==='weekly')render();});
  return weeklyPageFailed
   ? '<div class="notice" role="alert">โหลดหน้าอัปเดตรายสัปดาห์ไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าอัปเดตรายสัปดาห์…</div>';
 }
 return PN_PAGES.weekly(getPageContext());
}
/** Render projects from the current validated scope. @returns {string} HTML; does not save business records. */
const getProjectsRenderBindings=()=>({registryVisibleRecords,financialSummary,budgetFilter,esc,money,state,assignmentDetails,registryCurrent,fmt,effectiveEnd,dataChangeBadge,registryExpired,latestContractEntry,view,sharedRegistryRows,advancedFilterMatch,registryFilter,query,personnelNames,registryColumnDefinitions,registrySort,compareTableValues,tableSize,getPage:()=>page,setPage:value=>{page=value;},sortHead,funding,year,iconButton});
function registryTable(rows){return projectsPageRenderers?.table(rows)??'';}
function registrySummary(rows){return projectsPageRenderers?.summary(rows)??'';}
function projects(){
 if(!PN_PAGES.projects){
  loadProjectsPage(getProjectsRenderBindings,()=>{if(view==='projects')render();});
  return projectsPageFailed
   ? '<div class="notice" role="alert">โหลดหน้าทะเบียนสัญญาไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าทะเบียนสัญญา…</div>';
 }
 return PN_PAGES.projects(getPageContext());
}

function archiveDateRange(start,end){if(!start||!end)return 'ยังไม่ระบุ';const a=new Date(start+'T00:00:00Z'),b=new Date(end+'T00:00:00Z');return a.getUTCFullYear()===b.getUTCFullYear()&&a.getUTCMonth()===b.getUTCMonth()?a.getUTCDate()+'–'+b.toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):fmt(start)+' – '+fmt(end);}
/** Render reports from the current validated scope. @returns {string} HTML; does not save business records. */
const getReportsBindings=() => ({ esc, fmt, reportMatchesScope, rowsFor, sortTableRecords, miniIcon });
function reports(){
 if(!PN_PAGES.reports){
  loadReportsPage(getReportsBindings,()=>{if(view==='reports')render();});
  return reportsPageFailed
   ? '<div class="notice" role="alert">โหลดหน้าคลังรายงานไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าคลังรายงาน…</div>';
 }
 return PN_PAGES.reports(getPageContext());
}
function archiveFilters(){return `<div class="period-bar unified-toolbar filter-bar-inline archive-period"><div class="period-control"><label class="field">กลุ่มงบ<select name="archiveFunding">${state.fundingSources.map(x=>`<option value="${x.id}" ${x.id===funding?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><label class="field">ปีงบประมาณ<select name="archiveYear">${[...state.years].sort((a,b)=>b-a).map(y=>`<option value="${y}" ${y===year?'selected':''}>${y}</option>`).join('')}</select></label></div><div class="search-box search-field"><span class="search-icon">⌕</span><input id="archive-search" class="search" aria-label="ค้นหารายงาน" placeholder="ค้นหาสัปดาห์หรือช่วงวันที่ (กด / เพื่อค้นหา)" value="${esc(archiveQuery)}"><kbd class="search-shortcut">/</kbd>${archiveQuery?'<button class="search-clear" id="clear-archive" aria-label="ล้างคำค้น">×</button>':''}</div></div>`;}
function bindArchive(){const f=$('[name=archiveFunding]'),y=$('[name=archiveYear]');if(f){f.value=funding;f.onchange=async()=>{funding=f.value;archivePage=1;try{await ensureScope();}catch(e){toast(e.message,true);}render();};}if(y){y.value=String(year);y.onchange=async()=>{year=+y.value;archivePage=1;try{await ensureScope();}catch(e){toast(e.message,true);}render();};}$('#clear-archive')?.addEventListener('click',()=>{archiveQuery='';archivePage=1;render();$('#archive-search').focus();});$$('[data-archive-page]').forEach(b=>b.onclick=()=>{archivePage=+b.dataset.archivePage;render();});$$('[data-amend-info]').forEach(b=>b.onclick=()=>{const r=state.reports.find(r=>r.id===b.dataset.amendInfo);modal('แก้ไขรายงานแล้ว',`<p>แก้ไขล่าสุด ${esc(new Date(r.modifiedAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}))}</p><p class="sub">แก้ไขแล้ว ${r.amendedVersion||1} ครั้ง</p>`);});}

let importHistoryPage=1,historyPageData,historyRequest=0;
async function loadHistoryPage(page=1){if(!cloudMode){historyPageData=null;importHistoryPage=page;return;}const token=++historyRequest;const result=await cloud.loadHistoryPageCloud(page,auditQuery,auditFilter);if(!Array.isArray(result?.rows)||!Number.isInteger(result.page))throw Error('รูปแบบประวัติไม่ถูกต้อง กรุณาอัปเดตฐานข้อมูลและโหลดหน้าใหม่');if(token!==historyRequest)return;historyPageData=result;importHistoryPage=result.page;}
async function openAuditHistoryDetail(trigger){
 const id=trigger.dataset.historyDetail,index=Number(trigger.dataset.historyIndex);
 if(trigger.getAttribute('aria-busy')==='true')return;
 const scoped=historyPageData?.rows.find(row=>row.run.id===id&&row.changeIndex===index);
 const run=scoped?.run||(state.importHistory||[]).find(item=>item.id===id);
 let change=scoped?.change||run?.changes?.[index];
 if(!run||!change)throw Error('ไม่พบรายการประวัติ กรุณาโหลดหน้าใหม่');
 if(change.before?._historyPreview||change.after?._historyPreview){
  trigger.setAttribute('aria-busy','true');
  try{change=(await cloud.loadHistoryChangeCloud(id,index))?.change;}
  finally{trigger.removeAttribute('aria-busy');}
  if(!change)throw Error('ไม่พบรายละเอียดของรายการนี้');
 }
 if(!trigger.isConnected||view!=='audit'||$('#modal').open)return;
 trigger.focus({preventScroll:true});
 modal('รายละเอียดการเปลี่ยนแปลง',importHistoryDetailHTML(run,change));
}
/** Render audit from the current validated scope. @returns {string} HTML; does not save business records. */
function audit(){return PN_PAGES.audit(getPageContext());}


let qualityPage=1;
let qualityMode='open';
/** Render quality from the current validated scope. @returns {string} HTML; does not save business records. */
function quality(){return PN_PAGES.quality(getPageContext());}
// Theme state controller lives in central module src/theme-system.js (UI_THEME_KEY, readUiTheme, applyUiTheme, saveUiTheme).
function mountDisplayPreferences(){const host=$('.theme-settings-controls');if(!host||$('#ui-font-size'))return;const current=readUiTheme();host.insertAdjacentHTML('beforeend',`<label class="field">ขนาดตัวอักษร<select id="ui-font-size">${[[14,'เล็ก'],[16,'ปกติ'],[18,'ใหญ่']].map(([v,l])=>`<option value="${v}" ${v===current.fontSize?'selected':''}>${l}</option>`).join('')}</select></label><label class="field">การเคลื่อนไหว<select id="ui-motion"><option value="on" ${current.motion?'selected':''}>เปิด</option><option value="off" ${!current.motion?'selected':''}>ลดการเคลื่อนไหว</option></select></label>`);$('#ui-font-size').onchange=e=>saveUiTheme({fontSize:+e.target.value});$('#ui-motion').onchange=e=>saveUiTheme({motion:e.target.value==='on'});}
function themeSettingsCard(){const current=readUiTheme(),isDark=resolveUiMode(current.mode)==='dark';return `<section class="card settings-section theme-settings" aria-labelledby="theme-settings-title"><div class="settings-card-heading"><div><h2 id="theme-settings-title">ธีมหน้าเว็บ</h2><p class="sub">เลือกชุดสีและดูตัวอย่างก่อนกดยืนยัน ใช้กับทุกหน้าบนอุปกรณ์นี้ เอกสารราชการใช้รูปแบบเดิม</p></div><button type="button" class="btn" id="theme-reset">คืนค่าเริ่มต้น</button></div><div class="theme-swatch-grid" role="group" aria-label="เลือกชุดสีแบบเห็นเฉดสี">${Object.entries(uiThemeOptions).map(([value,label])=>{const s=uiThemeSwatches[value];return `<button type="button" class="theme-swatch-card ${current.theme===value?'active':''}" data-theme-swatch="${value}" aria-pressed="${current.theme===value}"><span class="swatch-bar" aria-hidden="true">${s.colors.map(c=>`<i style="background:${c}"></i>`).join('')}</span><strong>${esc(label)}</strong><small>${esc(s.desc)}</small></button>`;}).join('')}</div><div class="form-grid theme-settings-controls"><label class="field">ชุดสี<select id="ui-theme" aria-describedby="theme-preview-note">${Object.entries(uiThemeOptions).map(([value,label])=>`<option value="${value}" ${current.theme===value?'selected':''}>${label}</option>`).join('')}</select></label><div class="field"><span>โหมดสี</span><button type="button" class="btn theme-mode-toggle" id="ui-theme-mode" aria-pressed="${isDark}" aria-label="${isDark?'ปิดโหมดมืด':'เปิดโหมดมืด'}" title="สลับโหมดสว่างและมืด"><span aria-hidden="true">${isDark?'☀':'☾'}</span><span>${isDark?'โหมดมืด':'โหมดสว่าง'}</span></button></div></div><div class="theme-live-preview" id="theme-preview-note" aria-live="polite"><span class="theme-preview-sidebar" aria-hidden="true"></span><span><strong>ตัวอย่างธีม</strong><small id="theme-preview-status">เลือกชุดสีเพื่อดูตัวอย่าง ยังไม่บันทึก</small></span><div class="theme-preview-actions"><button type="button" class="btn primary" id="theme-confirm">ยืนยันใช้ธีม</button><button type="button" class="btn" id="theme-cancel">ยกเลิก</button></div></div></section>`;}
/** Render settings from the current validated scope. @returns {string} HTML; does not save business records. */
function settings(){return PN_PAGES.settings(getPageContext());}
// Operational preference state belongs to this device; exports retain all business fields.
const registryColumnDefinitions=[['sourceId','ID Code'],['contract','เลขสัญญา'],['title','รหัสงาน / ชื่องาน'],['contractorName','ผู้รับจ้าง'],['committee','คณะกรรมการตรวจรับพัสดุ'],['supervisor','ผู้ควบคุมงาน']];
function registryHiddenColumns(){try{const stored=localStorage.getItem('pn-registry-hidden-columns-v1');const defaults=registryColumnDefinitions.map(([key])=>key).filter(key=>!['sourceId','contract','title','budgetAccount','contractorName','progress'].includes(key));return new Set((stored===null?defaults:JSON.parse(stored)).filter(k=>registryColumnDefinitions.some(([id])=>id===k)&&k!=='contract'));}catch{return new Set();}}
function mountRegistryColumns(){
 const table=$('#app .registry-table');if(!table)return;
 const hidden=registryHiddenColumns();for(const [key]of registryColumnDefinitions){const head=table.querySelector(`[data-sort-key="${key}"]`)?.closest('th');if(!head)continue;const index=head.cellIndex;for(const row of [table.tHead.rows[0],...table.tBodies[0].rows]){if(row.cells.length!==table.tHead.rows[0].cells.length)continue;row.cells[index].hidden=hidden.has(key);row.cells[index].dataset.columnKey=key;}}
 sizeOperationalColumns();pinIdentityColumns();requestAnimationFrame(pinIdentityColumns);
 const density=table.closest('.table-scroll')?.previousElementSibling;
 const host=density?.classList.contains('registry-density')?density:$('#registry-control-tools');
 const management=host?.querySelector(':scope > .selection-toolbar'),existing=$('#registry-column-settings');
 if(host&&existing&&existing.parentElement!==host)host.insertBefore(existing,management||null);
 if(host&&!existing){const button=document.createElement('button');button.type='button';button.className='btn icon-action registry-column-settings';button.id='registry-column-settings';button.setAttribute('aria-label','เลือกคอลัมน์ที่แสดง');button.title='เลือกคอลัมน์ที่แสดง';button.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M3 10h18"/></svg><span class="registry-column-label">คอลัมน์</span>';button.onclick=()=>{const selected=registryHiddenColumns();modal('ตั้งค่าคอลัมน์ทะเบียนสัญญา',`<form id="registry-columns-form"><p class="hint">บันทึกเฉพาะอุปกรณ์นี้ ไม่เปลี่ยนข้อมูลและคอลัมน์ในไฟล์ส่งออก เลขสัญญาและปุ่มจัดการแสดงเสมอ</p><div class="column-choices">${registryColumnDefinitions.map(([key,label])=>`<label><input type="checkbox" name="column" value="${key}" ${selected.has(key)?'':'checked'} ${key==='contract'?'disabled':''}>${label}</label>`).join('')}</div>${buttons('นำไปใช้')}</form>`,f=>{const visible=new Set(f.getAll('column')),next=registryColumnDefinitions.filter(([key])=>key!=='contract'&&!visible.has(key)).map(([key])=>key);localStorage.setItem('pn-registry-hidden-columns-v1',JSON.stringify(next));render();});};host.insertBefore(button,management||null);}
}
let listSearchTimer,searchGeneration=0;
function bindWeeklyEntryInputs(){$$('[data-entry]').forEach(input=>{const reportId=selected,tr=input.closest('tr'),id=tr?.dataset.id,k=input.dataset.entry,key=reportId+'|'+id+'|'+k;if(!id)return;input.oninput=()=>{const rawVal=input.type==='checkbox'?input.checked:['plan','weekly','actual'].includes(k)?+input.value:input.value;editDrafts.set(key,{reportId,id,k,value:rawVal});const r=report(),e={...(r.entries?.[id]||{})};for(const field of ['plan','weekly','actual','payment','paymentDate','note']){const draft=editDrafts.get(reportId+'|'+id+'|'+field);if(draft)e[field]=draft.value;}const prev=previousEntry(r,id)||{actual:0};if(k==='weekly'){const act=+(Number(prev.actual||0)+Number(input.value||0)).toFixed(2);e.actual=act;const actInput=tr.querySelector('[data-entry="actual"]');if(actInput&&document.activeElement!==actInput)actInput.value=act;editDrafts.set(reportId+'|'+id+'|actual',{reportId,id,k:'actual',value:act});}else if(k==='actual'){const w=+(Number(input.value||0)-Number(prev.actual||0)).toFixed(2);e.weekly=w;const wInput=tr.querySelector('[data-entry="weekly"]');if(wInput&&document.activeElement!==wInput)wInput.value=w;editDrafts.set(reportId+'|'+id+'|weekly',{reportId,id,k:'weekly',value:w});}applyWeeklyAutoRules(e,k,rawVal,r,prev);const paySelect=tr.querySelector('[data-entry="payment"]');if(paySelect&&paySelect.value!==e.payment){paySelect.value=e.payment;editDrafts.set(reportId+'|'+id+'|payment',{reportId,id,k:'payment',value:e.payment});}const noteInput=tr.querySelector('[data-entry="note"]');if(noteInput&&document.activeElement!==noteInput&&noteInput.value!==(e.note||'')){noteInput.value=e.note||'';editDrafts.set(reportId+'|'+id+'|note',{reportId,id,k:'note',value:e.note||''});}const st=statusKey(e);tr.className=st==='paid'?'paid':st==='deliver'?'waiting-delivery':st==='pay'?'waiting-payment':'';persistEdits();updateSaveStatus();};input.onchange=()=>{const isBatch=weeklyBatchModeActive(),val=input.type==='checkbox'?input.checked:['plan','weekly','actual'].includes(k)?+input.value:input.value;if(isBatch)input.oninput?.();else submitWeeklyEdit(reportId,id,k,val);};});}
function bindListSearches(){
 for(const id of ['search','registry-search','archive-search','p301-search','audit-search']){const input=document.getElementById(id);if(!input)continue;
 const run=async()=>{const token=++searchGeneration;if(!input.isConnected)return;if(id==='audit-search'){auditQuery=input.value;await loadHistoryPage(1);if(token!==searchGeneration||!input.isConnected)return;}else if(id==='archive-search'){archiveQuery=input.value;archivePage=1;}else if(id==='p301-search'){p301Query=input.value;page=1;}else{query=input.value;page=1;}refreshListResults(id);};
 const schedule=e=>{if(e.isComposing)return;clearTimeout(listSearchTimer);clearTimeout(searchTimer);if(!input.value){void run().catch(e=>toast(e.message,true));return;}listSearchTimer=setTimeout(()=>void run().catch(e=>toast(e.message,true)),id==='audit-search'?300:120);};input.oninput=schedule;input.oncompositionend=schedule;
 }
}
function refreshListResults(id){
 const focused=document.getElementById(id),caret=focused?.selectionStart,end=focused?.selectionEnd;
 if(view==='dashboard'){const markup=document.createElement('template');markup.innerHTML=dashboard();const current=$('#app .dashboard-shell'),fresh=markup.content.querySelector('.dashboard-shell');if(current&&fresh){if($('#institutional-scope #funding-select'))fresh.querySelector('#funding-select')?.remove();if($('#institutional-scope #year'))fresh.querySelector('#year')?.remove();const tools=fresh.querySelector('.dash-reference-tools'),bar=fresh.querySelector('.dash-v25-filter');if(tools&&bar)bar.append(tools);const retainedSearch=current.querySelector('#search'),freshSearch=fresh.querySelector('#search');if(retainedSearch&&freshSearch)freshSearch.replaceWith(retainedSearch.closest('.search-field')||retainedSearch);current.replaceWith(fresh);bind();bindReferenceDashboardControls();mountSelections();mountTablePresentation();mountPNCompactFilters($('#app'),view);bindListSearches();if(focused?.isConnected){focused.focus({preventScroll:true});focused.setSelectionRange(caret,end);}scheduleOperationalLayout();}return;}
 const template=document.createElement('template');template.innerHTML=id==='audit-search'?audit():view==='projects'?registryTable():view==='reports'?reports():view==='p301'?p301():projectTable(activeRows(),view==='weekly',view==='dashboard');
 const current=id==='audit-search'?$('#app .import-history-table')?.closest('.table-scroll'):$('#app table[data-table-owner="'+(view==='projects'?'registry':view==='weekly'?'weekly':view==='reports'?'archive':view==='p301'?'p301':'projects')+'"]')?.closest('.table-scroll');
 const fresh=template.content.querySelector('.table-scroll');
 if(id==='audit-search'){const panel=$('#app .audit-panel'),toolbar=panel.querySelector('.audit-toolbar');for(const child of [...panel.children])if(child!==toolbar)child.remove();const source=template.content.querySelector('.audit-panel');for(const child of [...source.children])if(!child.matches('.audit-toolbar'))panel.append(child);}
 else if(current&&fresh){const key=current.querySelector('table')?.dataset.selectionKey;for(const bar of $$('#app .selection-toolbar'))if(bar.dataset.selectionFor===key)bar.remove();const density=current.previousElementSibling;let weeklyTools;if(density?.classList.contains('table-density')){weeklyTools=view==='weekly'?density.querySelector('.weekly-control-tools'):null;const field=density.querySelector('.search-field');if(weeklyTools)current.closest('.weekly-table-panel')?.insertBefore(weeklyTools,density);if(field&&!weeklyTools?.contains(field))density.before(field);density.remove();}const oldFoot=current.parentElement.querySelector(':scope>.table-foot'),newFoot=template.content.querySelector('.table-foot');current.replaceWith(fresh);if(oldFoot&&newFoot)oldFoot.replaceWith(newFoot);const total=JSON.parse(fresh.querySelector('table').dataset.selectionIds||'[]').length;const count=$('#registry-control-tools .selection-summary,#weekly-control-tools .selection-summary');if(count)count.textContent=total+' รายการ';}
 if(view==='weekly'){
  const target=$('#app .weekly-summary');if(target){target.outerHTML=weeklySummary(activeRows());
   $$('#app .weekly-summary [data-filter]').forEach(button=>button.onclick=()=>{dashboardStage=button.dataset.filter;filter='all';page=1;render();});}
 }else if(view==='projects'){
  const target=$('#app .registry-summary');if(target)target.outerHTML=registrySummary(sharedRegistryRows(registryVisibleRecords()));
 }
 if(view==='projects'){const metrics=$('[data-reference-metrics=projects]');if(metrics)metrics.outerHTML=renderReferenceMetrics(selectRegistryReferenceMetrics(state,sharedRegistryRows(registryVisibleRecords())),'projects');}
 bindSortHeaders();bindRegistry();for(const b of $$('[data-page]'))b.onclick=()=>{page=+b.dataset.page;render();};for(const b of $$('[data-import-history-page]'))b.onclick=()=>withButtonLock(b,async()=>{await loadHistoryPage(+b.dataset.importHistoryPage);render();},e=>toast(e.message,true));for(const b of $$('[data-edit]'))b.onclick=()=>projectDialog(b.dataset.edit);for(const b of $$('[data-linked-contract]'))b.onclick=()=>{const reg=findRegistryRecord(b.dataset.linkedContract);if(reg)registryDetailDialog(reg.id);};for(const b of $$('[data-contract-dates]'))b.onclick=()=>contractDatesDialog(b.dataset.contractDates);
 bindPaidEditButtons();
 bindArchive();bindP301();bindListSearches();bindResultReportButtons();mountSelections();mountTablePresentation();mountPNCompactFilters($('#app'),view);if(view==='weekly'){const tools=$('#app .weekly-control-tools'),density=$('#app .weekly-table-panel .table-density');if(tools&&density)density.append(tools);}mountRegistryColumns();bindInlineReportNames();bindWeeklyEntryInputs();bindInlineEntries();restoreEdits();if(view==='weekly')paintWeeklyPaidCarry();if(focused?.isConnected){focused.focus({preventScroll:true});if(caret!==null&&caret!==undefined)focused.setSelectionRange(caret,end);}scheduleOperationalLayout();
}
function bindResultReportButtons(){for(const b of $$('[data-preview-archive-report]'))b.onclick=()=>withButtonLock(b,()=>previewArchiveReport(b.dataset.previewArchiveReport),e=>toast(e.message,true));for(const b of $$('[data-open-report]'))b.onclick=()=>withButtonLock(b,async()=>{const r=state.reports.find(r=>r.id===b.dataset.openReport);if(!r)throw Error('ไม่พบรายงาน กรุณาโหลดล่าสุด');funding=r.funding||'DOH';year=r.year||year;const editArchive=r.locked&&b.hasAttribute('data-edit-week-from-archive');await ensureScope(r.id,{syncReport:!r.locked});selected=r.id;view='weekly';filter='all';page=1;render();if(editArchive)amendDialog();},e=>{toast(e.message,true);render();});}
function refreshCatalogResults(markup){
 const input=$('#catalog-search'),caret=input?.selectionStart,end=input?.selectionEnd;
 const template=document.createElement('template');template.innerHTML=markup;const fresh=template.content.querySelector('.table-scroll'),current=$('#app .catalog-table')?.closest('.table-scroll');if(!current||!fresh)return;
 const key=current.querySelector('table').dataset.selectionKey;for(const bar of $$('#app .selection-toolbar'))if(bar.dataset.selectionFor===key)bar.remove();const density=current.previousElementSibling;if(density?.classList.contains('table-density')){const field=density.querySelector('.search-field');if(field)density.before(field);density.remove();}
 const oldFoot=current.parentElement.querySelector('.table-foot'),foot=template.content.querySelector('.table-foot');current.replaceWith(fresh);if(oldFoot&&foot)oldFoot.replaceWith(foot);catalogManager.bind(fresh);if(foot)catalogManager.bind(foot);mountSelections();mountTablePresentation();if(input?.isConnected){input.focus({preventScroll:true});input.setSelectionRange(caret,end);}scheduleOperationalLayout();
}
const operationalMenuState=new Map();
let operationalDock,headerMirror,layoutFrame,operationalResizeObserver;
function scheduleOperationalLayout(){if(layoutFrame)return;layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;layoutOperationalChrome();});}
function mountOperationalDock(){
 document.querySelector('.topbar .page-primary-actions')?.remove();
 headerMirror?.remove();headerMirror=null;operationalResizeObserver?.disconnect();
 const app=$('#app'),sources=[...app.querySelectorAll('.period-bar>.actions,.page-heading>.actions,.basic-data .table-top>.actions')].filter(el=>el.children.length),batch=app.querySelector('.weekly-batch-tools');
 const dock=document.createElement('div');dock.className='operational-dock';dock.setAttribute('aria-label','คำสั่งหลัก');
 for(const source of sources)for(const child of [...source.children])dock.append(child);
 if(batch)dock.prepend(batch);
 // Move secondary commands into one disclosure; the existing button nodes/handlers survive.
 const secondary=document.createElement('details');secondary.className='command-menu operational-more';secondary.innerHTML='<summary class="btn">เครื่องมือเพิ่มเติม</summary><div class="command-menu-panel"></div>';const menuView=view;secondary.open=operationalMenuState.get(menuView)||false;secondary.ontoggle=()=>operationalMenuState.set(menuView,secondary.open);
 for(const child of [...dock.children])if(!child.matches('.primary,.weekly-batch-tools,details,[data-ref-visible]')&&!child.querySelector('.primary'))secondary.lastElementChild.append(child);
 // A preview opens its own dialog. Close its disclosure before rendering to
 // avoid leaving an invisible-to-keyboard, pointer-blocking menu after close.
 if(menuView==='weekly')secondary.addEventListener('click',event=>{
  const trigger=event.target instanceof Element?event.target.closest('button[data-action="preview"]:not(:disabled)'):null;
  if(trigger&&secondary.contains(trigger)){
   secondary.open=false;
   operationalMenuState.set(menuView,false);
  }
 },{capture:true});
 secondary.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||!secondary.open||$('#modal').open)return;
  event.preventDefault();
  secondary.open=false;
  operationalMenuState.set(menuView,false);
  secondary.querySelector('summary').focus();
 });
 if(secondary.lastElementChild.children.length)dock.append(secondary);
 const settingsSave=app.querySelector('#settings-form [type=submit]');if(settingsSave){const shortcut=settingsSave.cloneNode(true);shortcut.setAttribute('form','settings-form');dock.append(shortcut);}if(dock.children.length){app.querySelector('.page-heading')?.after(dock);operationalDock=dock;}else operationalDock=null;
 for(const source of sources)if(!source.children.length)source.remove();
 // Put the weekly archival CTA beside Save, not inside a hidden menu.
 if(view==='weekly'){const primary=app.querySelector('[data-action=lock]');if(primary&&operationalDock)operationalDock.append(primary);}
 const EXECUTIVE_META={dashboard:['PLANNET DOH / EXECUTIVE DASHBOARD','สรุปผลการดำเนินงานก่อสร้างและบำรุงรักษาทางหลวง'],weekly:['PLANNET DOH / WEEKLY PROGRESS','อัปเดตผลงานรายสัปดาห์และตรวจยืนยันความถูกต้อง'],projects:['PLANNET DOH / CONTRACT REGISTRY','บริหารจัดการสัญญา ก่อสร้างและบำรุงรักษาทางหลวง'],p301:['PLANNET DOH / ASSET CONTROL (P.3-01)','ทะเบียนคุมทรัพย์สินและคำนวณค่าเสื่อมราคา'],assetHistory:['PLANNET DOH / HIGHWAY ASSET HISTORY','ประวัติการซ่อมบำรุงรักษาตามทางหลวงและตอนควบคุม'],highways:['PLANNET DOH / HIGHWAY REGISTRY','ค้นหาสายทาง ตอนควบคุม และแผนที่แนวเส้นทางหลวง (ระยะที่ 1)'],reports:['PLANNET DOH / REPORT ARCHIVE','คลังรายงานประจำสัปดาห์และการส่งออกเอกสาร'],catalog:['PLANNET DOH / MASTER DATA','ข้อมูลพื้นฐาน ผู้รับจ้าง บุคลากร รหัสงาน และสายทาง'],audit:['PLANNET DOH / AUDIT & CHANGELOG','ประวัติการนำเข้าและแก้ไขข้อมูลทุกขั้นตอน'],quality:['PLANNET DOH / DATA QUALITY','ตรวจสอบความครบถ้วนและความเชื่อมโยงของข้อมูล'],settings:['PLANNET DOH / SYSTEM PREFERENCES','ตั้งค่าธีม หน่วยงาน การเชื่อมต่อและสำรองข้อมูล']};
 let eyebrow=$('.executive-eyebrow');if(!eyebrow){eyebrow=document.createElement('small');eyebrow.className='executive-eyebrow';eyebrow.textContent=EXECUTIVE_META.dashboard[0];$('#crumb').before(eyebrow);}eyebrow.hidden=false;const kicker=$('#executive-kicker');if(kicker)kicker.textContent=(EXECUTIVE_META[view]||EXECUTIVE_META.dashboard)[0];
 if(view==='dashboard'){const target=app.querySelector('.dashboard-search-field'),input=app.querySelector('#search');if(target&&input)target.append(input.closest('.search-field')||input);}
 operationalResizeObserver=new ResizeObserver(scheduleOperationalLayout);for(const el of [operationalDock,$('.topbar'),...app.querySelectorAll('.table-scroll')])if(el)operationalResizeObserver.observe(el);
 scheduleOperationalLayout();
}
const weeklyCompactCommands=window.matchMedia('(max-width:700px)');
function layoutOperationalChrome(){
 // Match the reviewed left/right positions in DOM order so Tab follows the visible buttons.
 const weeklyDock=view==='weekly'&&operationalDock?.isConnected?operationalDock:null;
 const createWeek=weeklyDock?.querySelector(':scope > [data-action="new-report"]');
 const more=weeklyDock?.querySelector(':scope > .operational-more');
 if(createWeek&&more){
  const [first,second]=weeklyCompactCommands.matches?[more,createWeek]:[createWeek,more];
  if(first.compareDocumentPosition(second)&Node.DOCUMENT_POSITION_PRECEDING){
   if(weeklyDock.moveBefore)weeklyDock.moveBefore(first,second);else weeklyDock.insertBefore(first,second);
  }
 }
 const topbar=$('.institutional-header')||$('.topbar'),shell=Math.max(0,topbar?.getBoundingClientRect().bottom||0);document.documentElement.style.setProperty('--operational-shell-top',shell+'px');
 const dock=operationalDock?.isConnected&&getComputedStyle(operationalDock).position==='sticky'?operationalDock:null,dockBottom=dock?Math.max(shell,dock.getBoundingClientRect().bottom):shell;
 document.documentElement.style.setProperty('--operational-header-top',dockBottom+'px');
 const scrolled=window.scrollY>4||$('#app').scrollTop>4;const candidates=innerWidth>640&&scrolled?[...$('#app').querySelectorAll('table')].filter(t=>operationalTable(t)&&!t.closest('[hidden]')&&t.getBoundingClientRect().top<dockBottom+(t.tHead?.getBoundingClientRect().height||0)&&t.getBoundingClientRect().bottom>dockBottom+(t.tHead?.getBoundingClientRect().height||0)):[];
 const table=candidates[0];if(!table){headerMirror?.source?.classList.remove('sticky-head-docked');headerMirror?.remove();headerMirror=null;return;}
 const scroll=table.closest('.table-scroll')||table.parentElement,clip=scroll.getBoundingClientRect(),rect=table.getBoundingClientRect();
 if(headerMirror?.source!==table){headerMirror?.source?.classList.remove('sticky-head-docked');headerMirror?.remove();headerMirror=document.createElement('div');headerMirror.className='operational-table-head';headerMirror.source=table;table.classList.add('sticky-head-docked');headerMirror.setAttribute('aria-label','หัวตารางตรึง');document.body.append(headerMirror);}
 const signature=table.tHead.innerHTML+'|'+[...table.tHead.rows].flatMap(r=>[...r.cells]).map(c=>c.getBoundingClientRect().width).join(',');if(headerMirror.signature!==signature){headerMirror.signature=signature;const head=table.tHead.cloneNode(true);head.querySelectorAll('[id],[data-column-key]').forEach(el=>{el.removeAttribute('id');el.removeAttribute('data-column-key');});const orig=[...table.tHead.rows].flatMap(r=>[...r.cells]),copy=[...head.rows].flatMap(r=>[...r.cells]);copy.forEach((cell,i)=>{const width=orig[i].getBoundingClientRect().width;cell.style.width=width+'px';cell.style.minWidth=width+'px';cell.style.maxWidth=width+'px';cell.style.position='static';const originalInputs=[...orig[i].querySelectorAll('button,input')];[...cell.querySelectorAll('button,input')].forEach((el,j)=>{el.onclick=e=>{e.preventDefault();originalInputs[j]?.click();};if(el.type==='checkbox')el.checked=originalInputs[j]?.checked;});});
 const mirror=document.createElement('table');mirror.className='operational-table sticky-head-docked';mirror.style.cssText='width:'+rect.width+'px;table-layout:fixed;transform:translateX('+(rect.left-Math.max(clip.left,0))+'px)';mirror.append(head);headerMirror.replaceChildren(mirror);}headerMirror.firstElementChild.style.width=rect.width+'px';headerMirror.firstElementChild.style.transform='translateX('+(rect.left-Math.max(clip.left,0))+'px)';headerMirror.style.cssText='top:'+dockBottom+'px;left:'+Math.max(clip.left,0)+'px;width:'+Math.min(clip.width,innerWidth-Math.max(clip.left,0))+'px';
}
$('#app').addEventListener('scroll',scheduleOperationalLayout,{capture:true,passive:true});window.addEventListener('scroll',scheduleOperationalLayout,{passive:true});window.addEventListener('resize',scheduleOperationalLayout,{passive:true});

function mountGlobalScope(){
 // The previous render's scope lives outside #app. Discard it before resolving IDs.
 $('#institutional-scope')?.replaceChildren();
 $('.topbar .page-context')?.replaceChildren();
 const app=$('#app'),bar=document.createElement('section');bar.className='global-scope-bar period-bar';bar.setAttribute('aria-label','ขอบเขตข้อมูลทุกหน้า');
 const controls=document.createElement('div');controls.className='period-control';
 for(const id of ['funding-select','year']){const node=document.getElementById(id);if(!node)continue;let label=node.closest('label');if(!label){label=document.createElement('label');label.className='field';label.append(id==='year'?'ปีงบประมาณ':'กลุ่มงบ',node);}controls.append(label);}
 if(controls.children.length!==2){const template=document.createElement('template');template.innerHTML=periodBar(false);for(const label of template.content.querySelectorAll('label'))if(!controls.querySelector('#'+label.querySelector('select').id))controls.append(label);}
 bar.append(controls);const hint=document.createElement('span');hint.className='hint';hint.textContent='ใช้ขอบเขตนี้ร่วมกันทุกหน้า';bar.append(hint);app.prepend(bar);
}
// Read status is per open session; no notification, account or report data is written.
const executiveNoticeSeen=new Map();
let executiveNoticeSnapshot;
function paintExecutiveNoticeBadge(){
 const badge=$('#executiveCount');if(!badge||!executiveNoticeSnapshot)return;
 const {scope,signature,total}=executiveNoticeSnapshot;
 badge.textContent=total>99?'99+':String(total);
 badge.hidden=!total||executiveNoticeSeen.get(scope)===signature;
}
function positionExecutiveNotices(){
 const panel=$('#notificationPanel'),bell=$('#notifications');if(!panel||panel.hidden||!bell)return;
 const rect=bell.getBoundingClientRect(),width=document.documentElement.clientWidth;
 const right=Math.max(10,width-rect.right);
 panel.style.setProperty('--pn-notice-top',Math.max(10,Math.round(rect.bottom+7))+'px');
 panel.style.setProperty('--pn-notice-right',Math.round(right)+'px');
 panel.style.setProperty('--pn-notice-anchor',Math.round(Math.max(10,width-right-rect.left-rect.width/2))+'px');
}
window.addEventListener('resize',positionExecutiveNotices,{passive:true});
window.addEventListener('scroll',positionExecutiveNotices,{passive:true,capture:true});
function updateExecutiveNotifications(){
 const rows=activeRows(),expiredList=rows.filter(x=>!complete(x.e)&&expired(x.p)),laggingList=rows.filter(x=>!complete(x.e)&&!expired(x.p)&&x.e.plan>x.e.actual);
 const issuesList=(state.issues||[]).filter(i=>!i['กลุ่มงบ']||i['กลุ่มงบ']===funding),unconfirmedCount=rows.filter(x=>!x.e.confirmed).length;
 const totalCount=expiredList.length+laggingList.length+issuesList.length+(outbox.length?1:0);
 const scope=JSON.stringify([year,funding]);
 const byId=list=>list.map(({p,e})=>[p.id,e.actual,e.plan]).sort();
 executiveNoticeSnapshot={scope,total:totalCount,signature:JSON.stringify([byId(expiredList),byId(laggingList),issuesList,outbox.length])};
 paintExecutiveNoticeBadge();
 const body=$('#notificationBody');if(!body)return;
 body.innerHTML=`<div class="notice-system"><span>${cloudMode?'🟢 เชื่อมต่อ Supabase':'⚪ โหมดบนเครื่อง'}${outbox.length?' · รอส่ง '+outbox.length:''}</span><button type="button" class="btn-ghost notice-all-btn" id="notice-open-alerts">ดูศูนย์ตรวจสอบทั้งหมด</button></div>${expiredList.map(({p,e})=>`<button type="button" class="notice-detail" data-notice-contract="${esc(p.id)}"><strong>⚠ หมดอายุสัญญา · ${esc(p.contract)}</strong><small>${esc(p.title)} · หมดอายุ ${fmt(p.end)} · ผลงาน ${Number(e.actual||0).toFixed(2)}%</small></button>`).join('')}${laggingList.slice(0,8).map(({p,e})=>`<button type="button" class="notice-detail" data-notice-contract="${esc(p.id)}"><strong>⏱ ต่ำกว่าแผน · ${esc(p.contract)}</strong><small>${esc(p.title)} · ช้ากว่าแผน ${(Number(e.plan)-Number(e.actual)).toFixed(2)}%</small></button>`).join('')}${unconfirmedCount?`<button type="button" class="notice-row" id="notice-go-weekly"><div><strong>📋 รอตรวจยืนยันรายสัปดาห์ (${unconfirmedCount} งาน)</strong><small>เปิดหน้าอัปเดตรายสัปดาห์เพื่อยืนยันข้อมูล</small></div></button>`:''}${issuesList.slice(0,5).map(i=>`<div class="notice-detail"><strong>📌 ${esc(i.project||i['แผ่นงาน']||'ข้อมูลนำเข้า')}</strong><small>${esc(i.message||i['ประเด็น']||i.raw||'')}</small></div>`).join('')}${!totalCount&&!unconfirmedCount?'<p class="empty" style="padding:18px 0">ไม่มีรายการแจ้งเตือนค้างในขอบเขตนี้</p>':''}`;
 $('#notice-open-alerts')?.addEventListener('click',()=>{closeNotifications();alerts();});
 $('#notice-go-weekly')?.addEventListener('click',()=>{closeNotifications();view='weekly';page=1;render();});
 body.querySelectorAll('[data-notice-contract]').forEach(b=>b.onclick=()=>{closeNotifications();projectDialog(b.dataset.noticeContract);});
}
function closeNotifications(){const p=$('#notificationPanel'),b=$('#notificationBackdrop'),btn=$('#notifications');if(p)p.hidden=true;if(b)b.hidden=true;if(btn)btn.setAttribute('aria-expanded','false');}
function toggleNotificationPanel(){const p=$('#notificationPanel'),b=$('#notificationBackdrop'),btn=$('#notifications');if(!p)return alerts();const nextOpen=p.hidden;p.hidden=!nextOpen;if(b)b.hidden=!nextOpen;if(btn)btn.setAttribute('aria-expanded',String(nextOpen));if(nextOpen){positionExecutiveNotices();if(executiveNoticeSnapshot){executiveNoticeSeen.set(executiveNoticeSnapshot.scope,executiveNoticeSnapshot.signature);paintExecutiveNoticeBadge();}}}
/** Arrange existing controls in the owner's institutional reference shell.
 * @returns {void} Moves bound DOM nodes only; business state and handlers are preserved.
 */
function compactOperationalLayout(){
 const app=$('#app'),scope=app.querySelector('.global-scope-bar');app.classList.add('highways-ui');if(!scope)return;
 const topbar=$('.topbar'),context=topbar.querySelector('.page-context'),headerScope=$('#institutional-scope'),institutionalHeader=$('.institutional-header'),mobileMenu=$('#mobile-menu');
 if(institutionalHeader&&mobileMenu&&mobileMenu.parentElement!==institutionalHeader)institutionalHeader.insertBefore(mobileMenu,headerScope||null);
 context.replaceChildren();
 const controls=scope.querySelector('.period-control');
 if(headerScope&&controls){headerScope.replaceChildren(controls);controls.prepend(controls.querySelector('#year')?.closest('label'));scope.remove();}
 topbar.querySelector('.pn-week-under-reference')?.remove();
 for(const select of controls?.querySelectorAll('#year,#funding-select')||[]){
  const title=select.id==='year'?'ปีงบประมาณ':'กลุ่มงบ';select.setAttribute('aria-label',title);
  const label=select.closest('label');if(!label)continue;
  const token=document.createElement('span');token.className='pn-scope-label';token.setAttribute('aria-hidden','true');
  const sync=()=>{token.textContent=select.selectedOptions[0]?.textContent.trim()||'';};
  sync();select.addEventListener('change',sync);label.append(token);
 }
 if(view==='weekly'){const week=app.querySelector('#report-select')?.closest('label'),description=$('#page-description');if(week&&description){week.classList.add('pn-week-under-reference');description.after(week);}else if(week)context.append(week);}
 const EXECUTIVE_DESC={dashboard:'สรุปผลการดำเนินงานก่อสร้างและบำรุงรักษาทางหลวง',weekly:'อัปเดตผลงานรายสัปดาห์และตรวจยืนยันความถูกต้อง',projects:'บริหารจัดการสัญญา ก่อสร้างและบำรุงรักษาทางหลวง',p301:'ทะเบียนคุมทรัพย์สินและคำนวณค่าเสื่อมราคา',assetHistory:'ประวัติการซ่อมบำรุงรักษาตามทางหลวงและตอนควบคุม',highways:'ค้นหาสายทาง ตอนควบคุม และแผนที่แนวเส้นทางหลวง (ระยะที่ 1)',reports:'คลังรายงานประจำสัปดาห์และการส่งออกเอกสาร',catalog:'ข้อมูลพื้นฐาน ผู้รับจ้าง บุคลากร รหัสงาน และสายทาง',audit:'ประวัติการนำเข้าและแก้ไขข้อมูลทุกขั้นตอน',quality:'ตรวจสอบความครบถ้วนและความเชื่อมโยงของข้อมูล',settings:'ตั้งค่าธีม หน่วยงาน การเชื่อมต่อและสำรองข้อมูล'};
 const description=$('#page-description');if(description)description.textContent=app.querySelector('.page-description')?.textContent?.trim()||EXECUTIVE_DESC[view]||'';
 const dock=app.querySelector('.operational-dock');
 const primary=topbar.querySelector('.page-primary-actions');
 topbar.dataset.screen=view;context.hidden=!context.children.length;
 const help=$('#header-help');if(help)help.onclick=()=>$('#sidebar-help')?.click();
 const linkAudit=app.querySelector('.page-heading .registry-link');if(linkAudit){const menu=dock?.querySelector('.command-menu-panel');if(menu)menu.append(linkAudit);else if(dock)dock.prepend(linkAudit);else primary?.prepend(linkAudit);}
 const agency=$('#agency-name');if(agency)agency.textContent=state.settings.p301?.division||P301_DEFAULTS.division;
 for(const bar of app.querySelectorAll('.period-bar:not(.global-scope-bar)'))if(!bar.querySelector('input,select,button,details'))bar.remove();
 for(const wrapper of app.querySelectorAll('.period-control,.weekly-period,.week-management,.p301-scope,.registry-control-tools,.weekly-control-tools'))if(!wrapper.querySelector('input,select,button,details')&&!wrapper.textContent.trim())wrapper.remove();
 for(const field of app.querySelectorAll('[name=archiveFunding],[name=archiveYear]'))field.closest('label')?.setAttribute('hidden','');
 for(const bar of app.querySelectorAll('.archive-period:not(.global-scope-bar)'))if(!bar.querySelector('input,button,details'))bar.hidden=true;
 const unconfirmed=app.querySelector('[data-filter-unconfirmed]');if(unconfirmed&&/\(0\)/.test(unconfirmed.textContent))unconfirmed.hidden=true;
 updateExecutiveNotifications();
 mountReferenceLayout({$,view,state,report,weeklyRows:()=>reportRowsMatching(activeRows()),sharedRegistryRows:()=>sharedRegistryRows(registryVisibleRecords())});
 mountPNCompactFilters(app,view);
 scheduleOperationalLayout();
}
let lastNormalizedState,navigatingPopstate=false,routeInitialized=false;

/** @returns {object|null} Snapshot the focused weekly editor before replacing the rendered table. */
function weeklyEditorFocus(){
 const input=document.activeElement;
 if(!input?.matches('#app [data-entry]'))return null;
 return {input,id:input.closest('tr').dataset.id,key:input.dataset.entry,reportId:selected,originalValue:input.dataset.originalValue,
  start:input.selectionStart,end:input.selectionEnd,direction:input.selectionDirection,editing:input.matches('[data-inline-entry]:not([readonly])')};
}

/**
 * Restore an active inline edit after the paid queue paints its authoritative fallback.
 * @param {object|null} focused Previous editor focus and caret.
 * @returns {void}
 */
function restoreWeeklyEditorFocus(focused){
 if(view!=='weekly'||!focused||focused.reportId!==selected)return;
 const input=$$('#app [data-entry]').find(x=>x.closest('tr').dataset.id===focused.id&&x.dataset.entry===focused.key);
 if(!input)return;
 const r=report(),draftKey=selected+'|'+focused.id+'|'+focused.key;
 if(focused.editing&&!weeklyInlinePaidLocked(r,r.entries?.[focused.id])){
  input.readOnly=false;
  if(focused.originalValue!==undefined)input.dataset.originalValue=focused.originalValue;
  if(editDrafts.has(draftKey)&&input.onchange){
   // An unchanged replacement DOM input may not dispatch the native change on blur.
   const change=input.onchange,blur=input.onblur;let awaitingChange=true;
   input.onchange=event=>{awaitingChange=false;return change.call(input,event);};
   input.onblur=event=>{blur?.call(input,event);queueMicrotask(()=>{
    if(awaitingChange&&input.isConnected&&editDrafts.has(draftKey)&&selected===focused.reportId)input.onchange();
   });};
  }
 }
 input.focus({preventScroll:true});
 if(focused.start!=null&&input.selectionStart!=null)input.setSelectionRange(focused.start,focused.end,focused.direction);
}

function getPageContext(){return {sharedContractFilters,sharedFilterSection,sharedRegistryRows,reportRowsMatching,state,year,funding,selected,filter,query,category,budgetFilter,dashboardRoute,dashboardSupervisor,dashboardStage,dashboardCompletion,dashboardPendingQuery,dashboardPendingMode,p301Filter,p301Query,p301StatusLabel,historyPayload,historyLoading,historyError,historyYear,historyFunding,historyRoute,historyControl,historySide,historyZoom,historyShowSegments,historyShowAllKm,historyQuery,historyRows,mergedAssetCatalog,highwayState,uiMode:resolveUiMode(),archiveQuery,importHistoryPage,historyPageData,auditQuery,auditFilter,qualityMode,cloudMode,cloud,outbox,catalogManager,getPage:()=>page,setPage:v=>{page=v;},getArchivePage:()=>archivePage,setArchivePage:v=>{archivePage=v;},getQualityPage:()=>qualityPage,setQualityPage:v=>{qualityPage=v;},header,periodBar,activeRows,latestScopeReport,report,weeklySummary,projectTable,registryVisibleRecords,registrySummary,registryTable,fileOperationsMenu,importResultCard,renderReferenceDashboardTools,renderDashboardVisualPanels,renderReferenceDashboardTable,archiveFilters,themeSettingsCard,field,selectField,miniIcon,missingPaymentDates,advancedFilterMatch,tableSize,weekLabel,archiveDateRange};}
function render(){const currentMenu=$('#app .operational-more');if(currentMenu)operationalMenuState.set($('#app').dataset.screen,currentMenu.open);document.querySelector('.topbar .page-primary-actions')?.remove();const focused=weeklyEditorFocus();activeRowsCache=undefined;if(lastNormalizedState!==state){normalizeState(state);lastNormalizedState=state;}try{localStorage.setItem('pn-weekly-filters',JSON.stringify({year,funding}));}catch{}applyUiTheme();applyBrand();const sidebarConnection=$('#sidebar-connection-state');if(sidebarConnection)sidebarConnection.textContent=(cloudMode?'เชื่อมต่อฐานข้อมูลแล้ว':'ข้อมูลบนอุปกรณ์')+(outbox.length?' · รอส่ง '+outbox.length+' รายการ':'');if(!state.years.includes(year))year=state.years[0];if(report().id==='EMPTY'||(!report().year&&!reportMatchesScope(state,report(),year,funding))||(report().year&&report().year!==year)||((report().funding||'DOH')!==funding))selected=state.reports.find(r=>reportMatchesScope(state,r,year,funding))?.id;if(view==='dashboard'){const latest=latestScopeReport();if(latest)selected=latest.id;}const r=report();$('#app').dataset.screen=view;if(!navigatingPopstate){syncBrowserRoute(view,{replace:!routeInitialized});routeInitialized=true;}document.title=names[view]+' · '+state.settings.systemName;$('#crumb').textContent=names[view];$('#pending-count').textContent=activeRows().filter(x=>!complete(x.e)).length;if($('#storage-status'))$('#storage-status').textContent='';$('#mode-tag').textContent='';$$('[data-view]').forEach(b=>{const active=b.dataset.view===view;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});if(focused?.editing){focused.input.onchange=null;focused.input.onblur=null;}$('#app').innerHTML=(registrySyncFailure?'<div class="notice" role="alert">'+esc(registrySyncFailure)+'</div>':'')+(storageWarning?'<div class="notice" role="alert">บันทึกสำรองบนอุปกรณ์ไม่ได้ ข้อมูลชั่วคราวอาจหายเมื่อปิดหน้า '+(cloudMode?'ข้อมูลที่ส่งสำเร็จยังอยู่บนฐานข้อมูล':'กรุณาสำรอง JSON ก่อนปิดหน้า')+'</div>':'')+`<button class="sync-status" id="sync-status" type="button" aria-live="polite">สถานะการส่งข้อมูล</button>`+(view==='highways'?highways():view==='weekly'?weekly():view==='projects'?projects():view==='assetHistory'?assetHistory():view==='p301'?p301():view==='reports'?reports():PN_PAGES[view](getPageContext()));$('#sync-status').onclick=outboxDialog;arrangeWeeklyControls();arrangeOperationalControls();mountGlobalScope();bind();bindP301();bindAssetHistory();bindInlineReportNames();bindInlineEntries();bindClearSearches();bindCatalogScroll();arrangeNextControls();mountSelections();mountTablePresentation();mountRegistryColumns();mountOperationalDock();mountAdvancedFilters();compactOperationalLayout();bindHighways();const qualityBadge=$('#quality-alert-count');if(qualityBadge){const count=qualityIssues(state,year,funding).filter(x=>!state.settings.qualityReviews?.[qualityReviewKey(x)]).length;qualityBadge.textContent=count;qualityBadge.hidden=!count;}bindListSearches();restoreEdits();if(view==='weekly'){renderedWeeklyPaidIds=activePaidCarryIds();paintWeeklyPaidCarry();requestAnimationFrame(()=>{void refreshWeeklyPaidCarry({paint:true});});}if(!workCatalogSyncing&&!workCatalogFailure&&state.settings.workCodeCatalog?.version!==DOH_WORK_CATALOG.version)void synchronizeWorkCatalog();restoreWeeklyEditorFocus(focused);}
function confirmAction(title,message,fn,{opener}={}){
 const parent=$('#modal'),danger=title.includes('ลบ'),confirmText=danger?'ยืนยันลบ':'ยืนยัน';
 if(!parent?.open){modal(title,`<p class="sub">${esc(message)}</p><form>${buttons(confirmText)}</form>`,fn);return;}
 const content=parent.querySelector('.dialog-body');
 void (async()=>{
  if(!await askActionConfirmation(parent,{kind:danger?'delete':'action',title,message:'<p>'+esc(message)+'</p>',confirmText,danger,opener}))return;
  if(!parent.open||parent.querySelector('.dialog-body')!==content)return;
  const controls=[...parent.querySelectorAll('button:not(:disabled)')];controls.forEach(b=>{b.disabled=true;});
  try{await fn();if(parent.open&&parent.querySelector('.dialog-body')===content)parent.close();}
  catch(e){toast(e.message,true);}
  finally{controls.forEach(b=>{b.disabled=false;});}
 })();
}
function editWeek(){const r=report();modal('แก้ไขช่วงสัปดาห์รายงาน',`<form><div class="form-grid">${field('วันเริ่มรอบ (อังคาร)','start',r.start,'date','required')}${field('วันสิ้นสุด (จันทร์)','end',r.end,'date','required')}</div><p class="hint">แก้ได้เฉพาะฉบับร่างล่าสุด เปอร์เซ็นต์สะสมคงเดิมและตรวจยืนยันใหม่</p>${buttons('บันทึกช่วงวันที่')}</form>`,f=>mutate('แก้ไขสัปดาห์รายงาน',s=>changeDraftWeek(s,r.id,{start:f.get('start'),end:f.get('end')})));$('#modal [name=start]').oninput=e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value))$('#modal [name=end]').value=addDays(e.target.value,6);};}
function cancelWeek(){const r=report();if(r.locked)return toast('ยกเลิกได้เฉพาะฉบับร่าง รายงานที่ปิดแล้วเก็บประวัติไว้',true);confirmAction('ยืนยันยกเลิกสัปดาห์รายงาน','ลบฉบับร่างนี้และผลงานที่กรอกในสัปดาห์นี้ รายงานเดิมอื่นๆคงอยู่',async()=>{await mutate('ยกเลิกสัปดาห์รายงาน',s=>{if(s.reports.some(x=>x.id!==r.id&&x.end&&x.end>r.end&&x.year===r.year&&(x.funding||'DOH')===funding))throw Error('มีสัปดาห์ถัดไปแล้ว ยกเลิกได้เฉพาะฉบับร่างล่าสุด');s.reports=s.reports.filter(x=>x.id!==r.id);if(!s.reports.length)s.reports.push(clone(BOOTSTRAP.reports[0]));});selected=state.reports.find(x=>x.end)?.id;render();});}
function newReport(){const last=state.reports.filter(r=>r.end&&reportMatchesScope(state,r,year,funding)).sort((a,b)=>b.end.localeCompare(a.end))[0];const range=last?{start:addDays(last.start,7),end:addDays(last.end,7)}:rangeFor(today());modal('สร้างสัปดาห์รายงาน',`<p class="sub">ระบบดึงข้อมูลล่าสุดที่เกิดก่อนสัปดาห์นี้ให้ทุกสัญญาในปี ${year}</p><form><div class="form-grid">${field('วันเริ่มรอบ (อังคาร)','start',range.start,'date','required')}${field('วันสิ้นสุด / วันอ้างอิง (จันทร์)','end',range.end,'date','required')}</div><p class="hint">ผลงานรายสัปดาห์เริ่มที่ 0 และรอยืนยันทุกแถว</p>${buttons('สร้างและเปิดสัปดาห์รายงาน')}</form>`,async f=>{if(cloudMode&&last&&f.get('start')<=last.end)state=await cloud.loadFullCloud();let id;await mutate('สร้างสัปดาห์รายงาน',s=>{const r=createReport(s,{start:f.get('start'),end:f.get('end'),reference:f.get('end')},year,funding);id=r.id;s.reports.unshift(r);},undefined,()=>{selected=id;view='weekly';filter='all';page=1;});});$('#modal [name=start]').oninput=e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value))$('#modal [name=end]').value=addDays(e.target.value,6);};}
function projectDialog(id){const r=findRegistryRecord(id);if(r)registryEditDialog(r.id);}
async function weeklyFormDialog(){if(scopePending)await scopePending.promise;const latest=state.reports.filter(x=>reportMatchesScope(state,x,year,funding)&&x.start&&x.end).sort((a,b)=>b.end.localeCompare(a.end))[0];if(!latest)throw Error('ยังไม่มีสัปดาห์รายงาน กรุณาสร้างสัปดาห์ก่อน');await ensureScope(latest.id);await document.fonts.load('18px "TH SarabunPSK"');reportLayoutEditor(clone(state.reports.find(x=>x.id===latest.id)),{formSettings:true});}
function reportLayoutEditor(initial,{formSettings=false}={}){let r=clone(initial);
 const group=r.funding||funding,key=reportLayoutKey(group),source={...state,activeFunding:group};
 const defaults=reportLayout({...source,settings:{...state.settings,[key]:null}},r,year).pixels.map(Math.ceil),suggested=fittedReportWidths(source,r,year);
 let useDefault=!reportLayout(source,r,year).custom,values=reportLayout(source,r,year).pixels.map(Math.ceil),format='pdf',generation=0,urls=[],imageBlobs=[],previewState=null,saving=false,baseline='';
 let draftTitle=state.settings.reportForms?.[group]?.title||state.settings.reportTitles[group],previewTimer;const fingerprint=()=>JSON.stringify([useDefault?null:values,formSettings?draftTitle:null]);
 baseline=fingerprint();
 const cleanup=()=>{urls.forEach(u=>URL.revokeObjectURL(u));urls=[];};
 const widthFields=reportColumnLabels.map((label,i)=>'<label class="layout-width-field"><span>'+esc(label)+'</span><input type="number" name="width'+i+'" data-layout-width="'+i+'" aria-describedby="layout-width-help" min="40" max="3000" step="1" required value="'+values[i]+'"></label>').join('');
 modal(formSettings?'ตั้งค่าแบบฟอร์ม รายงานประจำสัปดาห์':'ปรับรูปแบบตารางรายงาน',
 '<div class="layout-intro"><strong>'+esc(fundingName(state,group))+'</strong><span>'+esc(fmt(r.start))+' – '+esc(fmt(r.end))+' · '+Object.keys(r.entries).length+' สัญญา</span></div>'+
 '<p class="sub">กำหนดความกว้างแยกตามกลุ่มงบ ใช้ร่วมกันในตัวอย่างรายงาน Excel, PDF และรูปภาพ รวมรายงานย้อนหลัง โดยไม่เปลี่ยนข้อมูลสัญญา</p>'+
 '<form id="report-layout-form" novalidate><div class="layout-workspace"><section class="layout-controls" aria-label="ความกว้างคอลัมน์"><div class="layout-tools"><button type="button" class="btn" id="layout-fit">ปรับให้พอดีข้อความ</button><button type="button" class="btn" id="layout-default">คืนค่าเริ่มต้น</button></div><p class="hint">ความกว้าง (พิกเซล) · 40–3,000 ต่อช่อง<br>ปรับพอดีข้อความอ้างอิงข้อมูลในรายงานนี้</p>'+(formSettings?field('ชื่อรายงาน','reportFormTitle',draftTitle,'text','required maxlength="300"')+selectField('สัปดาห์รายงาน','reportFormWeek',state.reports.filter(x=>reportMatchesScope(state,x,year,group)&&x.end).sort((a,b)=>b.end.localeCompare(a.end)).map(x=>({value:x.id,label:weekLabel(x)+' · '+archiveDateRange(x.start,x.end)})),r.id):'')+widthFields+
 '<p class="hint" id="layout-width-help">ช่องที่แคบกว่าข้อความอาจขึ้นบรรทัดใหม่ ใช้ “ปรับให้พอดีข้อความ” เพื่อแสดงข้อมูลเต็มบรรทัด</p></section>'+
 '<section class="layout-output" aria-label="ตัวอย่างไฟล์"><div class="layout-output-tools"><label class="field">ประเภทตัวอย่าง<select id="layout-format"><option value="pdf">PDF / พิมพ์</option><option value="image">รูปภาพ JPG</option><option value="excel">Excel</option></select></label><button type="button" class="btn" id="layout-preview">แสดงตัวอย่าง</button><button type="button" class="btn" id="layout-download" disabled>ทดสอบพิมพ์ / PDF</button></div><p id="layout-status" role="status" aria-live="polite"></p><p class="hint" id="layout-format-hint"></p><div id="layout-preview-area" class="layout-preview-area"></div></section></div>'+
 '<p class="form-error" role="alert" id="layout-error"></p><div class="layout-save-bar"><span id="layout-save-status" role="status">ยังไม่มีการเปลี่ยนแปลง</span><button type="button" class="btn" id="layout-back">กลับไปดูรายงาน</button><button type="submit" class="btn primary" id="layout-save">บันทึกและใช้รูปแบบ</button></div><div id="layout-leave" class="notice" hidden>มีรูปแบบที่ยังไม่ได้บันทึก<div class="actions"><button type="button" class="btn" id="layout-stay">ปรับต่อ</button><button type="button" class="btn" id="layout-discard">ออกโดยไม่บันทึก</button></div></div></form>');
 $('#modal').style.width='1440px';
 const form=$('#report-layout-form'),area=$('#layout-preview-area'),status=$('#layout-status'),error=$('#layout-error'),action=$('#layout-download');
 const active=()=>form.isConnected;
 const draft=()=>({...source,settings:{...source.settings,reportForms:{...source.settings.reportForms,[group]:{...source.settings.reportForms?.[group],title:draftTitle}},[key]:useDefault?null:{pixels:validateReportWidths([...values])}}});
 const read=()=>{values=[...form.querySelectorAll('[data-layout-width]')].map(el=>el.value.trim()===''?NaN:Number(el.value));validateReportWidths(values);return values;};
 const feedback=()=>{const dirty=fingerprint()!==baseline;$('#layout-save-status').textContent=dirty?'ยังไม่ได้บันทึกรูปแบบ':'รูปแบบตรงกับที่ใช้งานอยู่';$('#layout-save').disabled=!dirty||saving;$('#layout-leave').hidden=true;};
 const changed=()=>{generation++;previewState=null;action.disabled=true;imageBlobs=[];area.replaceChildren();cleanup();status.textContent='ปรับค่าแล้ว กด “แสดงตัวอย่าง” เพื่อตรวจรูปแบบล่าสุด';error.textContent='';feedback();};
 const setValues=next=>{values=next;form.querySelectorAll('[data-layout-width]').forEach((el,i)=>{el.value=values[i];el.removeAttribute('aria-invalid');});changed();};
 form.querySelectorAll('[data-layout-width]').forEach(el=>el.oninput=()=>{useDefault=false;el.removeAttribute('aria-invalid');values[+el.dataset.layoutWidth]=el.value.trim()===''?NaN:Number(el.value);changed();});
 $('#layout-fit').onclick=()=>{useDefault=false;setValues([...suggested]);};
 $('#layout-default').onclick=()=>{useDefault=true;setValues([...defaults]);};
 const showPreview=async()=>{
  const token=++generation;previewState=null;action.disabled=true;error.textContent='';status.textContent='กำลังสร้างตัวอย่าง…';area.setAttribute('aria-busy','true');
  const button=$('#layout-preview');button.disabled=true;cleanup();area.replaceChildren();
  try{
   read();const copy=draft(),layout=reportLayout(copy,r,year),narrow=values.filter((w,i)=>w+1<suggested[i]).length;
   if(format==='image'){
    const blobs=await exportImages(copy,r,year,{collect:true});if(!active()||token!==generation)return;imageBlobs=blobs;
    blobs.forEach((blob,i)=>{const url=URL.createObjectURL(blob);urls.push(url);const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption');img.src=url;img.alt='ตัวอย่างภาพรายงาน หน้า '+(i+1);caption.textContent='หน้า '+(i+1)+' / '+blobs.length;figure.append(img,caption);area.append(figure);});
   }else if(format==='pdf'){
    const frame=document.createElement('iframe');frame.title='ตัวอย่างหน้าพิมพ์รายงาน';frame.className='layout-print-frame';
    let printRules='';for(const sheet of document.styleSheets){try{for(const rule of sheet.cssRules)if(rule.type===CSSRule.MEDIA_RULE&&rule.conditionText==='print')printRules+=[...rule.cssRules].map(x=>x.cssText).join('\n');}catch{/* Only application styles participate. */}}
    const cssURL=new URL('styles.css?v=27.3.5',appBaseHref()).href;
    const loaded=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('โหลดตัวอย่างพิมพ์ไม่สำเร็จ กรุณาลองใหม่')),15000);frame.onload=async()=>{try{await frame.contentDocument.fonts.load('18px "TH SarabunPSK"');await frame.contentDocument.fonts.ready;clearTimeout(timeout);resolve();}catch(e){clearTimeout(timeout);reject(e);}};});
    frame.srcdoc='<!doctype html><html lang="th"><head><meta charset="utf-8"><title>'+esc(weeklyExportStem(r))+'</title><link rel="stylesheet" href="'+esc(cssURL)+'"><style>'+printRules+' body{margin:0!important;display:block!important;min-width:0!important}.print-report{box-sizing:border-box;width:1122px;min-height:794px;padding:38px;background:white}@media print{.print-report{width:100%;min-height:0;padding:0}}</style></head><body><div class="print-report">'+reportHTML(copy,r,year,{includeDraftMark:false})+'</div></body></html>';
    area.append(frame);await loaded;
   }else area.innerHTML='<div class="report-preview">'+reportHTML(copy,r,year)+'</div>';
   if(!active()||token!==generation)return;
   previewState=copy;status.textContent='ตัวอย่างล่าสุด · ความกว้างรวม '+Math.ceil(layout.total).toLocaleString('th-TH')+' พิกเซล'+(narrow?' · '+narrow+' ช่องอาจขึ้นบรรทัดใหม่':' · ความกว้างรองรับข้อมูลทุกช่องในรายงานนี้');action.disabled=false;
  }catch(e){if(active()&&token===generation){error.textContent=e.message;status.textContent='สร้างตัวอย่างไม่สำเร็จ';}}
  finally{if(active()){button.disabled=false;area.removeAttribute('aria-busy');}}
 };
 const setFormat=()=>{format=$('#layout-format').value;changed();action.textContent={pdf:'ทดสอบพิมพ์ / PDF',image:'ดาวน์โหลดภาพ JPG',excel:'ดาวน์โหลด Excel ทดสอบ'}[format];$('#layout-format-hint').textContent={pdf:'ตัวอย่างกระดาษ A4 แนวนอน เลื่อนดูด้านข้างได้ · ตรวจการแบ่งหน้าจริงที่ “ทดสอบพิมพ์ / PDF” แล้วเลือกบันทึกเป็น PDF ได้',image:'ภาพตัวอย่างสร้างจากไฟล์ JPG จริง ดาวน์โหลดได้ทุกหน้า',excel:'ตัวอย่างสัดส่วนตาราง Excel · ตรวจรูปแบบจริงด้วยไฟล์ทดสอบ เนื่องจากฟอนต์และการพิมพ์ขึ้นกับโปรแกรมที่เปิด'}[format];void showPreview();};
 $('#layout-format').onchange=setFormat;$('#layout-preview').onclick=()=>void showPreview();
 action.onclick=async()=>{
  if(!previewState)return;action.disabled=true;
  try{if(format==='pdf'){const frame=area.querySelector('iframe');frame.contentWindow.focus();frame.contentWindow.print();}
   else if(format==='image'){imageBlobs.forEach((blob,i)=>download(blob,weeklyImageFilename(r,i+1,imageBlobs.length),'image/jpeg',{timestamp:false}));status.textContent='ดาวน์โหลดภาพ '+imageBlobs.length+' หน้า · หากไม่ครบ ให้เบราว์เซอร์อนุญาตการดาวน์โหลดหลายไฟล์';}
   else download(xlsxBlob(previewState,r,year),'ตัวอย่างรายงาน-'+group+'-'+r.end+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }catch(e){error.textContent=e.message;}finally{if(active())action.disabled=!previewState;}
 };
 const leave=()=>{generation++;cleanup();$('#modal').close();if(!formSettings)void preview();else render();};
 const requestLeave=()=>{if(saving)return;if(fingerprint()!==baseline){$('#layout-leave').hidden=false;$('#layout-stay').focus();}else leave();};
 $('#layout-back').onclick=requestLeave;$('#modal [data-close]').onclick=requestLeave;
 $('#layout-stay').onclick=()=>{$('#layout-leave').hidden=true;$('#layout-back').focus();};$('#layout-discard').onclick=leave;
 $('#modal').addEventListener('close',()=>{generation++;cleanup();},{once:true});
 form.onsubmit=async event=>{
  event.preventDefault();if(saving)return;error.textContent='';
  try{read();}catch(e){error.textContent=e.message;const invalid=[...form.querySelectorAll('[data-layout-width]')].find(el=>!el.value.trim()||!Number.isFinite(+el.value)||+el.value<40||+el.value>3000);if(invalid){invalid.setAttribute('aria-invalid','true');invalid.focus();}return;}
  const preset=useDefault?null:{pixels:[...values]},before=clone(state.settings[key]||null);saving=true;
  await commitCSVForm($('#layout-save'),async()=>{
   await mutate('ปรับความกว้างรายงาน '+fundingName(state,group),s=>{if(canonicalData(s.settings[key]||null)!==canonicalData(before))throw Error('รูปแบบถูกเปลี่ยนแล้ว กรุณาเปิดหน้าปรับรูปแบบใหม่');s.settings[key]=preset;if(formSettings){if(!draftTitle.trim())throw Error('กรุณากรอกชื่อรายงาน');s.settings.reportForms={...s.settings.reportForms,[group]:{...s.settings.reportForms?.[group],title:draftTitle.trim()}};s.settings.reportTitles={...s.settings.reportTitles,[group]:draftTitle.trim()};}});
   if(active()){baseline=fingerprint();$('#layout-save-status').textContent=outbox.some(j=>j.kind!=='activity')?'บันทึกบนเครื่องแล้ว — รอส่งฐานข้อมูล':'บันทึกและใช้รูปแบบแล้ว';}
  });
  saving=false;if(active())$('#layout-save').disabled=fingerprint()===baseline;
 };
 if(formSettings){const title=$('#report-layout-form [name=reportFormTitle]'),week=$('#report-layout-form [name=reportFormWeek]');title.oninput=e=>{draftTitle=e.target.value;changed();clearTimeout(previewTimer);if(!e.isComposing)previewTimer=setTimeout(()=>void showPreview(),180);};title.addEventListener('compositionend',()=>{draftTitle=title.value;clearTimeout(previewTimer);previewTimer=setTimeout(()=>void showPreview(),180);});week.onchange=()=>withButtonLock(week,async()=>{await ensureScope(week.value);r=clone(state.reports.find(x=>x.id===week.value));await showPreview();},e=>{error.textContent=e.message;});}
 feedback();setFormat();
}

let archivePreviewRequest=0;
/** Read the exact archived week and reuse the official preview without backfilling it. */
async function previewArchiveReport(id){
 const archiveReport=state.reports.find(r=>r.id===id&&reportMatchesScope(state,r,year,funding));
 if(!archiveReport)throw Error('ไม่พบรายงานในปีและกลุ่มงบที่เลือก กรุณาโหลดล่าสุด');
 const request=++archivePreviewRequest,archiveYear=year,archiveFunding=funding;
 await ensureScope(id,{syncReport:false});
 if(request!==archivePreviewRequest||view!=='reports'||year!==archiveYear||funding!==archiveFunding)return;
 const loaded=state.reports.find(r=>r.id===id&&!r._unloaded);
 if(!loaded)throw Error('ยังโหลดรายงานฉบับนี้ไม่ครบ กรุณาลองใหม่');
 await preview(false,{archiveSnapshot:loaded});
 const dialog=$('#modal');
 if(dialog.open&&dialog.querySelector('.report-preview--document')){
  dialog.addEventListener('close',()=>{
   if(view!=='reports'||archiveYear!==year||archiveFunding!==funding)return;
   const opener=$$('[data-preview-archive-report]').find(button=>button.dataset.previewArchiveReport===id&&button.getClientRects().length&&!button.disabled);
   opener?.focus({preventScroll:true});
  },{once:true});
 }
}
/** Open the official report preview; weekly selection applies only outside the archive. */
async function preview(editLayout=false,{archiveSnapshot=null}={}){
 if(!archiveSnapshot){if(scopePending)await scopePending.promise;activeRowsCache=undefined;await synchronizeReport();if(report().id!=='EMPTY'&&reportLinkAudit(state,report(),year,funding).missing.length){render();return toast('ยังเชื่อมโยงสัญญาไม่ครบ กรุณากดไอคอนลิงก์เพื่อตรวจสอบก่อนออกรายงาน',true);}}
 const r=archiveSnapshot?clone(archiveSnapshot):selectedReport();if(!Object.keys(r.entries).length)return toast('กรุณาเลือกรายการที่จะส่งออก',true);if((r.funding||'DOH')!==funding||(r.year&&r.year!==year))return toast('ยังไม่มีรายงานสำหรับกลุ่มงบและปีที่เลือก',true);if(!r.start||!r.end||!r.reference)return toast('รายงานต้นฉบับนี้ยังไม่มีช่วงวันที่ที่ตรวจสอบแล้ว กรุณาสร้างสัปดาห์ใหม่',true);await document.fonts.load('18px "TH SarabunPSK"');if(editLayout===true)return reportLayoutEditor(r);modal('ตัวอย่างรายงานผู้บริหาร',`<div class="actions" style="margin-bottom:15px">${archiveSnapshot?'':'<button class="btn" id="edit-report-layout">ปรับรูปแบบตาราง</button>'}<button class="btn primary" id="print-report">↓ PDF / พิมพ์</button><button class="btn" id="xlsx-report">↓ Excel .xlsx</button><button class="btn" id="jpg-report">↓ รูปภาพ JPG</button></div>${!r.locked?'<div class="notice">ฉบับร่าง — ยังไม่ปิดรายงาน โปรดตรวจสอบก่อนนำเสนอ</div>':''}<div class="report-scope-note" role="status">${Object.keys(r.entries).length} สัญญา${!archiveSnapshot&&tableModel('weekly:'+selected).active?' · ตามรายการที่เลือก':' · ทั้งรายงาน'}</div><p id="report-preview-pan-hint" class="hint report-preview-pan-hint">เลื่อนซ้าย–ขวาเพื่ออ่านตารางเต็ม</p><div class="report-preview report-preview--document" role="region" tabindex="0" aria-label="ตารางรายงาน" aria-describedby="report-preview-pan-hint">${reportHTML({...state,activeFunding:funding},r,year)}</div>`);$('#modal').style.width='1150px';$('#edit-report-layout')?.addEventListener('click',()=>reportLayoutEditor(r));$('#amend-preview')?.addEventListener('click',()=>{$('#modal').close();amendDialog();});$('#print-report').onclick=()=>{void logActivity('เปิดพิมพ์รายงาน PDF',[],{reportId:r.id,count:Object.keys(r.entries).length});let el=$('.print-report');if(!el){el=document.createElement('div');el.className='print-report';document.body.append(el);}el.innerHTML=reportHTML({...state,activeFunding:funding},r,year,{includeDraftMark:false});$('#modal').close();printWeeklyReport(window,r);};$('#jpg-report').onclick=async()=>{void logActivity('ส่งออกรายงานรูปภาพ',[],{reportId:r.id,count:Object.keys(r.entries).length});try{const n=await exportImages({...state,activeFunding:funding},r,year);toast('สร้างภาพแล้ว '+n+' หน้า หากดาวน์โหลดไม่ครบให้อนุญาตการดาวน์โหลดหลายไฟล์');}catch(e){toast(e.message,true);}};$('#xlsx-report').onclick=()=>{void logActivity('ส่งออกรายงาน Excel',[],{reportId:r.id,count:Object.keys(r.entries).length});download(xlsxBlob({...state,activeFunding:funding},r,year),'PN-weekly-'+year+'-'+funding+'-'+r.end+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');};}
function alerts(){const rows=activeRows();modal('รายการที่ควรตรวจสอบ',`<div class="notice">อายุสัญญาเทียบวันปัจจุบัน ${fmt(today())} ส่วนจำนวนวันดำเนินการเทียบจันทร์ท้ายสัปดาห์รายงาน</div>${rows.filter(x=>!complete(x.e)&&(expired(x.p)||x.e.plan>x.e.actual)).map(({p,e})=>`<div class="audit-item"><div><b>${esc(p.contract)} · ${esc(p.title)}</b><div class="sub">${expired(p)?'หมดอายุสัญญา '+fmt(p.end):''} · ผลงานต่ำกว่าแผน ${(e.plan-e.actual).toFixed(2)}%</div></div><button class="text-link" data-alert-edit="${p.id}">ดูสัญญา</button></div>`).join('')||'<div class="empty">ไม่พบรายการที่ต้องติดตาม</div>'}<h3 style="margin-top:20px">ข้อมูลนำเข้าที่ต้องทบทวน</h3>${(state.issues||[]).filter(i=>!i['กลุ่มงบ']||i['กลุ่มงบ']===funding).map(i=>`<div class="audit-item"><div><b>${esc(i.project||[i['กลุ่มงบ']?fundingName(state,i['กลุ่มงบ']):'',i['แผ่นงาน'],i['แถว']?'แถว '+i['แถว']:''].filter(Boolean).join(' · '))}</b><div class="sub">${esc(i.message||i['ประเด็น']||'')}<br>${esc(i.raw||i['รายละเอียด']||'')}</div></div></div>`).join('')}<p class="sub">หัวรายงานเดิมระบุ พรบ.69 แต่เลขสัญญาเป็นปี 2568 • อ่านช่วงวันที่ได้ 56 จาก 57 รายงาน ส่วนรอบที่ 46 ต้องตรวจหัววันที่ในต้นฉบับ • หนังสือขยายสัญญาที่นำเข้ายังไม่มีเลขอ้างอิง</p>`);$$('[data-alert-edit]').forEach(b=>b.onclick=()=>{$('#modal').close();projectDialog(b.dataset.alertEdit);});}
const actions={'export-personnel-xlsx':async()=>{const records=requiredRegistryExport();if(records)download(await registryWorkbook(state,records,'personnel',year),'บุคลากรตามสัญญา-ก4.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');},'personnel-template':()=>download(personnelExportXLSX(state,[]),'แม่แบบบุคลากร-ก4.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),'export-import-history':async()=>{const history=cloudMode?await cloud.loadHistoryCloud():{importHistory:state.importHistory||[]};download(importHistoryCSV(history.importHistory),'ประวัติการดำเนินการ.csv','text/csv;charset=utf-8');},'export-registry-xlsx':async()=>{const records=requiredRegistryExport();download(await registryWorkbook(state,records,'registry',year),`ทะเบียนสัญญา-${funding}-${year}.xlsx`,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');void logActivity('ส่งออกทะเบียน Excel',[],{count:records.length,funding,year});},'registry-template':()=>download(registryXLSX([]),'แม่แบบทะเบียนสัญญา.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),'convert-g3':()=>registryImportDialog(true),'convert-emergency':()=>registryImportDialog('emergency'),'import-registry-csv':()=>registryImportDialog(false),'import-personnel':()=>personnelImportDialog(),'export-registry-csv':()=>download(registryCSV(registryExportRows(state,requiredRegistryExport())),`ทะเบียนสัญญา-${funding}-${year}.csv`,'text/csv;charset=utf-8'),'amend-report':()=>amendDialog(),'confirm-unchanged':()=>confirmAction('ยืนยันรายการที่ไม่เปลี่ยนแปลง','ยืนยันเฉพาะรายการที่แผน ผลงานสะสม หมายเหตุ และสถานะเบิกจ่ายตรงกับสัปดาห์ก่อน และผลงานรายสัปดาห์เป็น 0 กรุณาทบทวนก่อนยืนยัน',async()=>{const requested=selected,verified=await refreshWeeklyPaidCarry({force:true,paint:true});if(view!=='weekly'||selected!==requested)throw Error('รายงานเปลี่ยนไป กรุณาเลือกใหม่');const rev=state.revision;return mutate('ยืนยันผลงานที่ไม่เปลี่ยนแปลง',s=>{const r=s.reports.find(r=>r.id===selected);if(!r||r.locked||s.revision!==rev)throw Error('รายงานถูกปิดแล้ว');let count=0;for(const [id,e]of Object.entries(r.entries)){const prev=previousEntry(r,id);if(!verified.has(id)&&prev&&e.weekly===0&&['plan','actual','note','payment','paymentDate','deliveryDate','acceptanceDate'].every(k=>e[k]===prev[k])){validateEntry(e,prev);e.confirmed=true;count++;}}if(!count)throw Error('ไม่มีรายการที่ตรงกับสัปดาห์ก่อนทุกช่อง');});}),'new-report':newReport,'edit-week':editWeek,'cancel-week':cancelWeek,'new-project':()=>registryEditDialog(),preview,alerts,backup:async()=>{if(!cloudMode&&(state.reports.some(r=>r._unloaded)||state.importHistoryDeferred))throw Error('ข้อมูลบนอุปกรณ์ยังไม่มีประวัตินำเข้า กรุณาเชื่อมต่อฐานข้อมูลก่อนสำรองข้อมูลครบชุด');if((state.loadedScope||state.importHistoryDeferred)&&(!cloudMode||outbox.some(j=>j.kind!=='activity')))throw Error('สำรองทั้งระบบต้องเชื่อมต่อฐานข้อมูลและส่งงานค้างให้ครบก่อน ใช้ส่งออกรายงานที่เลือกสำหรับข้อมูลที่เปิดไว้บนเครื่องได้');const data=cloudMode&&!outbox.some(j=>j.kind!=='activity')?await cloud.loadFullCloud():state.importHistoryDeferred?{...state,importHistory:(await readStore())?.importHistory||[]}:state;void logActivity('ส่งออกสำรอง JSON');download(JSON.stringify(fileDates(data),null,2),'สำรองฐานข้อมูล PN Weekly.json','application/json');},restore:()=>{const i=document.createElement('input');i.type='file';i.accept='.json';i.onchange=async()=>{try{const file=i.files[0];if(!file)return;if(file.size>30000000)throw Error('ไฟล์ JSON ต้องไม่เกิน30MB');const incoming=fileDates(JSON.parse(await file.text()),true);if(incoming.format==='PN-OFFLINE-RECOVERY-V1')throw Error('ไฟล์นี้เป็นคิวออฟไลน์ ให้ใช้เมนูสถานะการส่งข้อมูล > กู้คิวจากไฟล์');delete incoming.sourceArchive;validateBackup(incoming);const summary=summarizeWorkspaceImport(incoming),fundings=[...new Set(summary.map(x=>x.funding))],hasDupWeeks=summary.some(x=>x.duplicateWeeksCount>0);modal('นำเข้าทับข้อมูลจาก JSON',`<form><p class="sub">ตรวจพบข้อมูลแยกตามกลุ่มงบ ปีงบประมาณ และช่วงสัปดาห์ที่รายงานในไฟล์ <strong>${esc(file.name)}</strong> ดังนี้ (แทนชุดข้อมูลในกลุ่มงบและปีที่นำเข้า รวมรายงานที่ปิดแล้ว รายการที่ไม่มีในไฟล์จะออกจากชุดปัจจุบัน โดยเก็บค่าเดิมและข้อมูลที่เอาออกไว้ในประวัติ)</p><div class="table-scroll" style="margin:12px 0"><table><thead><tr><th>กลุ่มงบ</th><th>ปีงบประมาณ</th><th>สัญญา</th><th>สัปดาห์รายงาน</th><th>ช่วงสัปดาห์ที่รายงาน</th></tr></thead><tbody>${summary.map(g=>`<tr><td><strong>${esc(fundingName(state,g.funding))}</strong></td><td>${g.year}</td><td>${g.contractsCount} สัญญา</td><td>${g.reportsCount} รอบ${g.duplicateWeeksCount?` <span class="sub">(${g.uniqueWeeksCount} ช่วงวันที่)</span>`:''}</td><td>${g.minStart&&g.maxEnd?`${fmt(g.minStart)} – ${fmt(g.maxEnd)}`:'ตามต้นฉบับ'}</td></tr>`).join('')}</tbody></table></div><div class="form-grid">${selectField('กลุ่มงบที่ต้องการนำเข้า','targetFunding',[{value:'all',label:'ทุกกลุ่มงบตามข้อมูลในไฟล์อัตโนมัติ ('+fundings.map(f=>fundingName(state,f)).join(' + ')+')'},...fundings.map(f=>({value:f,label:'เฉพาะ'+fundingName(state,f)+' ('+f+')'}))],fundings.length>1?'all':(fundings[0]||'all'))}${selectField('การสร้างและอ้างอิงสัปดาห์รายงาน','mergeMode',[{value:'keep',label:'สร้างสัปดาห์ตามรอบรายงานและช่วงวันที่ในไฟล์ครบทุกรอบ ('+summary.reduce((n,x)=>n+x.reportsCount,0)+' รอบ)'},{value:'merge',label:'อ้างอิงตามช่วงสัปดาห์ที่รายงาน 1 ต่อ 1 ('+summary.reduce((n,x)=>n+x.uniqueWeeksCount,0)+' ช่วงสัปดาห์ · ยุบรอบที่ช่วงวันที่ซ้ำกันให้ใช้รอบล่าสุด)'}],hasDupWeeks?'keep':'keep')}</div>${buttons('ยืนยัน')}</form>`,async f=>{const tf=f?.get('targetFunding')||'all',mergeByDateRange=f?.get('mergeMode')==='merge',fromSettings=view==='settings';await mutate('นำเข้าทับ JSON '+file.name,s=>Object.assign(s,prepareWorkspaceImport(state,incoming,{targetFunding:tf,mergeByDateRange})),{fileName:file.name,format:'JSON'});const importedYears=[...new Set(summary.filter(g=>tf==='all'||g.funding===tf).map(g=>g.year))];if(importedYears.length&&!importedYears.includes(year))year=importedYears[0];if(tf!=='all')funding=tf;else if(fundings.length&&!fundings.includes(funding))funding=fundings[0];const matchingReports=state.reports.filter(r=>r.id!=='EMPTY'&&(r.funding||'DOH')===funding&&r.year===year).sort((a,b)=>(b.end||'').localeCompare(a.end||''));selected=matchingReports[0]?.id||state.reports[0]?.id;if(fromSettings)view='audit';render();});}catch(e){toast(e.message,true);}};i.click();},carry:()=>confirmAction('ดึงข้อมูลสัปดาห์ก่อน','ค่าฉบับร่างที่กรอกไว้จะถูกแทนที่ และต้องตรวจยืนยันใหม่ทุกแถว',()=>mutate('ดึงข้อมูลจากสัปดาห์ก่อน',s=>{const r=s.reports.find(x=>x.id===selected);if(r.locked)throw Error('รายงานถูกปิดแล้ว');for(const id of Object.keys(r.entries)){const prev=previousEntry(r,id);r.entries[id]={...clone(prev||entryFor({entries:{}},id)),paymentDate:prev?.paymentDate||parsePaymentDate(prev?.note),weekly:0,confirmed:false};}})),lock:()=>weeklyArchiveDialog(),'new-year':()=>modal('เพิ่มปีงบประมาณ',`<form>${field('ปี พ.ศ.','year',Math.max(...state.years)+1,'number','required min="2500" max="2700" step="1"')}${buttons('เพิ่มปี')}</form>`,f=>mutate('เพิ่มปีงบประมาณ',s=>{const y=+f.get('year');if(s.years.includes(y))throw Error('มีปีงบประมาณนี้แล้ว');s.years.push(y);s.years.sort();})),'refresh-cloud':async()=>{await mutationTail;const data=await loadWorkspace();if(data){validateLoadedWorkspace(data);normalizeState(data);state=data;cloudMode=true;connectionError='';historyCache.clear();historyPayload=null;selected=state.loadedScope?.reportId||state.reports[0].id;await cacheWorkspace(state);render();toast('โหลดข้อมูลล่าสุดแล้ว');}},disconnect:async()=>{cloud.disconnect();cloudMode=false;render();toast('เปลี่ยนเป็นโหมดบนอุปกรณ์แล้ว');}};

// Bind the newly rendered scope controls before relocating them to the header.
function bind(){bindSettings();const paidToggle=$('[data-paid-saved-show-all]');if(paidToggle)paidToggle.onclick=()=>{weeklyPaidShowAllReport=weeklyPaidShowAllReport===selected?undefined:selected;filterUnconfirmed=false;page=1;render();};$$('[data-pending-page]').forEach(button=>button.onclick=()=>{dashboardPendingPage=+button.dataset.pendingPage;render();});$$('[data-filter-unconfirmed]').forEach(b=>b.onclick=()=>{filterUnconfirmed=!filterUnconfirmed;page=1;render();});$$('[data-audit-filter]').forEach(b=>b.onclick=()=>withButtonLock(b,async()=>{auditFilter=b.dataset.auditFilter;await loadHistoryPage(1);render();},e=>toast(e.message,true)));$$('[data-table-size]').forEach(el=>{if(el.dataset.tableSize==='catalog')return;el.onchange=()=>{setTableSize(el.dataset.tableSize,el.value);page=1;archivePage=1;qualityPage=1;render();};});$$('[data-linked-contract]').forEach(b=>b.onclick=async()=>{const reg=state.contractRegistry.find(r=>r.projectId===b.dataset.linkedContract||r.id===projectAt(state,report(),b.dataset.linkedContract)?.registryId);if(!reg)return toast('ไม่พบทะเบียนสัญญาที่เชื่อมกับรายการนี้',true);weeklyReturn={selected,funding,year,query,filter,category,budgetFilter,page};view='projects';funding=reg.funding||'DOH';year=reg.year;query='';filter='all';budgetFilter='';page=1;try{await ensureScope();render();registryDetailDialog(reg.id);}catch(e){toast(e.message,true);}});$('#weekly-status')?.addEventListener('change',e=>{budgetFilter=e.target.value;page=1;render();});$$('[data-dashboard-status]').forEach(b=>b.onclick=async()=>{try{if(view==='dashboard'){const rail=b.closest('.tcard.table-card > .chips');const offset=rail&&rail.scrollWidth>rail.clientWidth?rail.scrollLeft:null;dashboardStage=b.dataset.dashboardStatus;page=1;dashboardPendingPage=1;render();if(offset!==null){const nextRail=$('#app .tcard.table-card > .chips');if(nextRail){nextRail.scrollLeft=offset;nextRail.querySelector('.chip.on')?.focus({preventScroll:true});}}$('#app .dash-table-grid')?.scrollIntoView({block:'start'});return;}await ensureScope();view='weekly';filter=b.dataset.dashboardStatus;page=1;query='';category='';render();window.scrollTo({top:0,behavior:'smooth'});}catch(e){toast(e.message,true);}});$$('[data-filter-budget]').forEach(b=>b.onclick=()=>{budgetFilter=b.dataset.filterBudget;page=1;render();$('#search')?.scrollIntoView({behavior:'smooth'});});$('#discard-edits')?.addEventListener('click',()=>confirmAction('ยกเลิกค่าที่ค้างบันทึก','ค่าที่ค้างบนอุปกรณ์จะถูกล้าง กรุณาตรวจให้แน่ใจว่าไม่ต้องการส่งค่าเหล่านี้',()=>{editDrafts.clear();persistEdits();render();}));$$('[data-import-history-page]').forEach(b=>b.onclick=async()=>{try{await loadHistoryPage(+b.dataset.importHistoryPage);render();}catch(e){toast(e.message,true);}});bindRegistry();bindArchive();bindPaidEditButtons();if($('#app #year'))$('#app #year').value=String(year);if($('#app #funding-select'))$('#app #funding-select').value=funding;bindCatalog();$$('[data-view]').forEach(b=>b.onclick=async()=>{if(b.dataset.view==='weekly'&&view==='weekly'&&$('#app .weekly-table-panel')&&!weeklyReturn&&!scopeLoading){$('.sidebar').classList.remove('open');return;}if(b.dataset.view==='weekly'&&weeklyReturn){({selected,funding,year,query,filter,category,budgetFilter,page}=weeklyReturn);weeklyReturn=null;view='weekly';$('.sidebar').classList.remove('open');try{await ensureScope(selected);render();}catch(e){toast(e.message,true);}return;}const keepShared=usesSharedContracts(view)&&usesSharedContracts(b.dataset.view);view=b.dataset.view;filter='all';page=1;if(!keepShared){query='';category='';budgetFilter='';resetSharedContracts();}$('.sidebar').classList.remove('open');const quick=!scopePending&&!pendingWrites&&view!=='weekly'&&view!=='audit'&&(!cloudMode||!state.loadedScope||(state.loadedScope.year===year&&state.loadedScope.funding===funding)),preRev=state.revision;if(quick)render();try{await ensureScope();if(view==='audit')await loadHistoryPage(1);await ensureFirstWeekly();if(!quick||state.revision!==preRev||view==='audit')render();}catch(e){toast(e.message,true);render();}});$$('[data-action]').forEach(b=>b.onclick=()=>withButtonLock(b,async()=>{if(['export-registry-xlsx','export-personnel-xlsx'].includes(b.dataset.action))toast('กำลังสร้างไฟล์…');await actions[b.dataset.action]?.();if((b.dataset.action.startsWith('export-')&&b.dataset.action!=='export-registry-xlsx')||b.dataset.action==='registry-template')void logActivity('ส่งออก '+b.textContent.trim(),[],{funding,year});},e=>toast(e.message,true)));$('#app #funding-select')?.addEventListener('change',async e=>{funding=e.target.value;budgetFilter='';filter='all';query='';category='';resetSharedContracts();page=1;try{await ensureScope();await ensureFirstWeekly();render();}catch(err){toast(err.message,true);render();}});$('#app #year')?.addEventListener('change',async e=>{year=+e.target.value;budgetFilter='';filter='all';query='';category='';resetSharedContracts();page=1;try{await ensureScope();await ensureFirstWeekly();render();}catch(err){toast(err.message,true);render();}});$('#app #report-select')?.addEventListener('change',async e=>{selected=e.target.value;filter='all';page=1;try{await ensureScope(selected);render();}catch(err){toast(err.message,true);}});$$('[data-filter]').forEach(b=>b.onclick=()=>{if(view==='weekly'){dashboardStage=b.dataset.filter;filter='all';}else filter=b.dataset.filter;page=1;render();});$('#category-filter')?.addEventListener('change',e=>{category=e.target.value;page=1;render();});$$('[data-page]').forEach(b=>b.onclick=()=>{page=+b.dataset.page;render();});$$('[data-edit]').forEach(b=>b.onclick=()=>projectDialog(b.dataset.edit));bindResultReportButtons();bindWeeklyEntryInputs();if(typeof window!=='undefined'&&!window.__pnWeeklySearchShortcut){window.__pnWeeklySearchShortcut=true;window.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const activeTag=document.activeElement?.tagName;if(!['INPUT','TEXTAREA','SELECT'].includes(activeTag)&&!document.activeElement?.isContentEditable&&!document.querySelector('#modal')?.open){const s=document.querySelector('#search')||document.querySelector('#registry-search')||document.querySelector('#archive-search')||document.querySelector('#catalog-search')||document.querySelector('#audit-search')||document.querySelector('#p301-search')||document.querySelector('#hw-search-query')||document.querySelector('#hw-routes-search')||document.querySelector('#hw-sections-search');if(s){e.preventDefault();s.focus();s.select?.();}}}});}
if(typeof window!=='undefined'&&!window.__pnWeeklyKeybound){window.__pnWeeklyKeybound=true;window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){if(view==='weekly'){const saveBtn=$('#save-weekly-drafts');if(saveBtn&&!saveBtn.disabled){e.preventDefault();saveBtn.click();}}}});window.addEventListener('popstate',async()=>{const nextView=pathToView();if(nextView===view)return;navigatingPopstate=true;const keepShared=usesSharedContracts(view)&&usesSharedContracts(nextView);view=nextView;filter='all';page=1;if(!keepShared){query='';category='';budgetFilter='';resetSharedContracts();}$('.sidebar')?.classList.remove('open');try{await ensureScope();if(view==='audit')await loadHistoryPage(1);await ensureFirstWeekly();}catch(e){toast(e.message,true);}finally{render();navigatingPopstate=false;}});}$$('[data-quality-page]').forEach(b=>b.onclick=()=>{qualityPage=+b.dataset.qualityPage;render();});$('#retry-edits')?.addEventListener('click',async()=>{const failed=[...editDrafts.values()].filter(x=>x.error),first=failed[0];if(!first)return;const r=state.reports.find(x=>x.id===first.reportId);funding=r?.funding||funding;year=r?.year||year;try{await ensureScope(first.reportId);}catch(e){toast(e.message,true);render();return;}selected=first.reportId;view='weekly';filter='all';render();for(const x of failed.filter(x=>x.reportId===first.reportId))submitWeeklyEdit(x.reportId,x.id,x.k,['plan','weekly','actual'].includes(x.k)?+x.value:x.value);});}
function updateWeeklyRowDOM(id){const r=report(),e=r.entries[id];if(dashboardStage!=='all'){render();return;}if(filter!=='all'&&(filter==='expired'||statusKey(e)!==filter)){render();return;}const row=[...document.querySelectorAll('tr[data-id]')].find(x=>x.dataset.id===id);if(!row){render();return;}row.className=statusKey(e)==='paid'?'paid':statusKey(e)==='deliver'?'waiting-delivery':statusKey(e)==='pay'?'waiting-payment':'';row.querySelectorAll('[data-entry]').forEach(input=>{const key=r.id+'|'+id+'|'+input.dataset.entry;if(document.activeElement===input||editDrafts.has(key))return;if(input.type==='checkbox')input.checked=!!e[input.dataset.entry];else input.value=e[input.dataset.entry]??'';});const allRows=rowsFor(state,r,year);const reviewed=document.querySelector('.review-count');if(reviewed)reviewed.textContent='ยืนยันแล้ว '+allRows.filter(x=>x.e.confirmed).length+'/'+allRows.length;const pending=document.querySelector('#pending-count');if(pending)pending.textContent=allRows.filter(x=>!x.e.confirmed).length||'';const summary=document.querySelector('.register-summary');if(summary){const template=document.createElement('template');template.innerHTML=weeklySummary(allRows);summary.replaceWith(template.content.firstElementChild);document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{dashboardStage=b.dataset.filter;filter='all';page=1;render();});}updateSaveStatus();restoreEdits();}
/**
 * @param {object} state Draft workspace. @param {object} report Open report.
 * @param {string} pid Project ID. @param {object} patch Accepted field changes.
 * @param {object} previous Entry used for cumulative progress.
 * @returns {void} Update entry and matching registry fields in one mutation.
 */
function persistOpenWeeklyEntry(state,report,pid,patch,previous,options){
 if(!report||report.locked)throw Error('รายงานถูกปิดแล้ว');
 const entry=report.entries[pid];
 if(!entry)throw Error('ไม่พบรายการในรายงานล่าสุด ค่าที่กรอกยังอยู่ กรุณาตรวจรายการก่อนบันทึกอีกครั้ง');
 const next=applyOpenWeeklyEntryPatch(entry,patch,previous,options);
 if(!Object.hasOwn(patch,'confirmed'))next.confirmed=false;
 if(Object.hasOwn(patch,'confirmed'))validateEntry(next,previous??{actual:0});
 const latest=!state.reports.some(later=>later.end>report.end&&later.entries?.[pid]);
 const synced=['note','payment','paymentDate','deliveryDate','acceptanceDate']
  .filter(key=>next[key]!==entry[key]&&(latest||!['note','payment'].includes(key)));
 Object.assign(entry,next);
 if(synced.length)syncContractDates(state,pid,entry,synced);
}
async function saveAllWeeklyDrafts(reportId=selected){
 const prefix=reportId+'|';
 const draftsToSave=[...editDrafts.entries()].filter(([k])=>k.startsWith(prefix));
 if(!draftsToSave.length)return;
 const r=state.reports.find(x=>x.id===reportId);
 if(!r)throw Error('ไม่พบรายงานที่เลือก');
 const paid=draftsToSave.find(([,draft])=>weeklyInlinePaidLocked(r,r.entries?.[draft.id]));
 if(paid){
  if(r.id!==selected)throw Error('กรุณาเปิดรายงานเดิมเพื่อแก้ไขรายการที่เบิกจ่ายแล้วแยกทีละรายการ');
  amendDialog(paid[1].id);return;
 }
 const patches={};
 for(const [key,draft] of draftsToSave){
  patches[draft.id]??={};
  patches[draft.id][draft.k]=draft.value;
 }
 if(r.locked){
  for(const [pid,patch] of Object.entries(patches)){
   const prev=previousEntry(r,pid)||{actual:0};
   const current={...(r.entries[pid]||{}),...patch};
   for(const [k,v] of Object.entries(patch)){
    applyWeeklyAutoRules(current,k,v,r,prev);
   }
   if(patch.weekly!==undefined&&patch.actual===undefined)patch.actual=current.actual;
   else if(patch.actual!==undefined&&patch.weekly===undefined)patch.weekly=current.weekly;
   if(current.payment!==undefined)patch.payment=current.payment;
   if(current.paymentDate!==undefined)patch.paymentDate=current.paymentDate;
   if(current.note!==undefined)patch.note=current.note;
  }
  await saveAmendment(reportId,patches);
 }else{
  await mutate('บันทึกผลงานรายสัปดาห์ '+Object.keys(patches).length+' รายการ',s=>{
   const rep=s.reports.find(x=>x.id===reportId);
   if(!rep||rep.locked)throw Error('รายงานถูกปิดแล้ว');
   for(const [pid,patch] of Object.entries(patches))
    persistOpenWeeklyEntry(s,rep,pid,patch,previousEntry(rep,pid));
  });
 }
 for(const [key,draft] of draftsToSave)if(editDrafts.get(key)===draft)editDrafts.delete(key);
 persistEdits();
 if(view==='weekly'&&selected===reportId)render();
 else restoreEdits();
 updateSaveStatus();
}
async function submitWeeklyEdit(reportId,id,k,value){
 const source=state.reports.find(r=>r.id===reportId);
 if(weeklyInlinePaidLocked(source,source?.entries?.[id]))throw Error('กรุณาใช้ปุ่มแก้ไขรายการที่เบิกจ่ายแล้ว และยืนยันเฉพาะรายการนั้น');
 const key=reportId+'|'+id+'|'+k,token=uid();editDrafts.set(key,{reportId,id,k,value,token});persistEdits();try{if(state.reports.find(r=>r.id===reportId)?.locked){const patch={[k]:value},r=state.reports.find(r=>r.id===reportId),prev=previousEntry(r,id)||{actual:0};const e={...(r.entries[id]||{}),[k]:value};applyWeeklyAutoRules(e,k,value,r,prev);if(k==='weekly')patch.actual=e.actual;if(k==='actual')patch.weekly=e.weekly;if(e.payment!==r.entries[id]?.payment)patch.payment=e.payment;if(e.paymentDate!==r.entries[id]?.paymentDate)patch.paymentDate=e.paymentDate;if(e.note!==r.entries[id]?.note)patch.note=e.note;await saveAmendment(reportId,{[id]:patch},{inlineId:id});}else await mutate('อัปเดตผลงาน '+id,s=>{const r=s.reports.find(x=>x.id===reportId);persistOpenWeeklyEntry(s,r,id,{[k]:value},r?previousEntry(r,id):undefined);},undefined,undefined,{reportId,id});if(editDrafts.get(key)?.token===token)editDrafts.delete(key);['payment','paymentDate','note','actual','weekly'].forEach(f=>{const compKey=reportId+'|'+id+'|'+f;if(editDrafts.get(compKey)?.token===token)editDrafts.delete(compKey);});persistEdits();if(view==='weekly'&&selected===reportId){if(['actual','weekly','paymentDate','deliveryDate','acceptanceDate'].includes(k)&&!report().locked)render();else{updateWeeklyRowDOM(id);void refreshWeeklyPaidCarry({paint:true});}}else restoreEdits();}catch(e){if(editDrafts.get(key)?.token===token)editDrafts.get(key).error=e.message;persistEdits();toast(e.message,true);restoreEdits();}}
function bindSettings(){mountDisplayPreferences();const theme=$('#ui-theme'),mode=$('#ui-theme-mode'),status=$('#theme-preview-status'),swatches=$$('[data-theme-swatch]');let draft={...readUiTheme()};const syncSwatches=()=>swatches.forEach(b=>{const on=b.dataset.themeSwatch===draft.theme;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});const preview=()=>{applyUiTheme(draft);syncSwatches();if(status)status.textContent='กำลังแสดงตัวอย่าง · กดยืนยันเพื่อบันทึก';};theme?.addEventListener('change',()=>{draft.theme=theme.value;preview();});swatches.forEach(b=>b.addEventListener('click',()=>{draft.theme=b.dataset.themeSwatch;if(theme)theme.value=draft.theme;preview();}));mode?.addEventListener('click',()=>{draft.mode=resolveUiMode(draft.mode)==='dark'?'light':'dark';mode.setAttribute('aria-pressed',String(draft.mode==='dark'));mode.setAttribute('aria-label',draft.mode==='dark'?'ปิดโหมดมืด':'เปิดโหมดมืด');mode.querySelector('[aria-hidden]').textContent=draft.mode==='dark'?'☀':'☾';mode.querySelector('span:last-child').textContent=draft.mode==='dark'?'โหมดมืด':'โหมดสว่าง';preview();});$('#theme-confirm')?.addEventListener('click',()=>{saveUiTheme(draft);if(status)status.textContent='บันทึกธีม '+uiThemeOptions[draft.theme]+' แล้ว';toast('ใช้ธีม '+uiThemeOptions[draft.theme]+' แล้ว');});$('#theme-cancel')?.addEventListener('click',()=>{applyUiTheme();render();});$('#theme-reset')?.addEventListener('click',()=>{saveUiTheme({theme:'emerald',mode:'light'});render();toast('คืนค่าธีมมรกต–ทองแล้ว');});$('#settings-form')?.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);try{let logo='';const file=$('#logo-file').files?.[0];if(file){if(file.type!=='image/png'||file.size>500000)throw Error('เลือก PNG ขนาดไม่เกิน 500 KB');logo=await readPNG(file);}const saveSettings=()=>mutate('ตั้งค่าข้อมูลระบบ',s=>{s.settings.organization=f.get('organization');s.settings.systemName=String(f.get('systemName')).trim();if(f.get('removeLogo'))s.settings.logo='';if(logo)s.settings.logo=logo;});if(f.get('removeLogo'))confirmAction('ยืนยันลบโลโก้','ลบโลโก้ปัจจุบันออกจากระบบและบันทึกการตั้งค่านี้',saveSettings);else await saveSettings();}catch(err){toast(err.message,true);}});$('#cloud-form')?.addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;const f=new FormData(e.target);try{cloud.setConfig(f.get('url'),f.get('key'));const data=await loadWorkspace();if(data){validateLoadedWorkspace(data);state=data;selected=state.reports[0].id;year=state.years[0];await cacheWorkspace(state);cloudMode=true;render();toast('โหลดข้อมูลจาก Supabase แล้ว ไม่ต้องเข้าสู่ระบบ');}else{state.revision=0;cloudMode=true;render();toast('เชื่อมต่อแล้ว ฐานข้อมูลยังว่าง กดนำเข้าข้อมูล JSON เพื่อเริ่มใช้งาน');}}catch(err){toast(err.message,true);}finally{b.disabled=false;}});}
const catalogManager=catalogUI({getState:()=>state,getRoadCatalog:()=>{ensureHighwayRegistrySeed();return selectSyncedRoadCatalogRows(highwayState.registryData);},refreshCatalog:markup=>refreshCatalogResults(markup),editAssetRule:p301RuleDialog,editRoad:id=>openHighwaySectionDialog(id||null),deleteRoad:id=>toggleHighwayActiveRecord('section',id,false),importRoads:()=>{highwayState.tab='routes';highwayState.importState.kind='registry_bundle';highwayState.importDialogOpen=true;view='highways';page=1;render();if(!highwayState.loaded&&!highwayState.loading)void loadHighwayRegistry();},exportRoads:()=>exportRoads(selectSyncedRoadCatalogRows(highwayState.registryData)),selectedImportRows:ids=>selectionFor('import-master',ids),mountImportSelection:(preview,text)=>{tableSelections.delete('import-master');selectionAdapters.set('import-master',ids=>{const rows=parseCSVTable(text),q=v=>'\"'+String(v??'').replace(/\"/g,'\"\"')+'\"';download([rows[0],...rows.slice(1).filter((_,i)=>ids.includes(String(i)))].map(r=>r.map(q).join(',')).join('\r\n'),'ตัวอย่างข้อมูลพื้นฐานที่เลือก.csv','text/csv;charset=utf-8');});mountSelections();},esc,mutate,modal,field,buttons,selectField,render,toast,confirmAction,addYear:()=>actions['new-year']()});
let workCatalogSyncing=false,workCatalogFailure='';
async function synchronizeWorkCatalog(){if(workCatalogSyncing||workCatalogFailure||state.settings.workCodeCatalog?.version===DOH_WORK_CATALOG.version||!cloudMode||!navigator.onLine||outbox.length)return;workCatalogSyncing=true;try{await mutate('เพิ่มหมวดรหัสงานกรมทางหลวงจากเอกสารปี 2565',s=>{const next=applyWorkCodeCatalog(s);s.workCodes=next.workCodes;s.workNames=next.workNames;s.settings=next.settings;},{format:'CSV',fileName:DOH_WORK_CATALOG.title});}catch(error){workCatalogFailure=error.message;toast('เพิ่มรหัสงานไม่สำเร็จ: '+error.message+' · เปิดหมวดรหัสงานแล้วกดลองอีกครั้ง',true);}finally{workCatalogSyncing=false;}}
function workCatalogDialog(){
 let query='',project='',activity='',account='',pageNo=1;modal('หมวดรหัสงานกรมทางหลวง',`<p class="hint">เอกสารรหัสงานปี 2565 และภาคผนวกแก้ไข 6 ส.ค. 2567 · ${DOH_WORK_CATALOG.nodes.length} หมวด/รายการ · ชื่อและหน่วยนับจากตารางต้นทาง</p><p class="notice">โครงการและกิจกรรมใช้หมวดตาม PDF บัญชีงบประมาณเชื่อมจากสัญญาที่มีรหัสตรงกัน หรือการผูกที่คุณบันทึกเอง รหัสที่ยังไม่มีความสัมพันธ์จะแสดงรอผูกบัญชี</p>${workCatalogFailure?'<p class="notice" role="alert">'+esc(workCatalogFailure)+'</p>':''}<div class="form-grid">${selectField('สำนัก / บัญชีงบประมาณ','catalogBudget',[{value:'',label:'ทุกบัญชี'},{value:'unlinked',label:'รอผูกบัญชีงบประมาณ'},...state.budgetAccounts.map(b=>({value:b.id,label:b.name}))],'')}${selectField('โครงการ','catalogProject',[{value:'',label:'ทุกโครงการ'},...DOH_WORK_CATALOG.nodes.filter(n=>n.kind==='project').map(n=>({value:n.id,label:n.name}))],'')}${selectField('กิจกรรม','catalogActivity',[{value:'',label:'ทุกกิจกรรม'}],'')}<label class="field">ค้นหารหัสงาน / ชื่องาน<input type="search" id="work-catalog-search"></label></div><div class="table-scroll"><table class="work-code-reference"><thead><tr><th>รหัสงาน / ชื่องาน</th><th>โครงการ / กิจกรรม</th><th>หน่วยนับ</th><th>รหัสค่าเสื่อม พ.3-01</th><th>บัญชีงบประมาณ / จัดการ</th></tr></thead><tbody></tbody></table></div><div class="table-foot"><span id="work-catalog-count" role="status"></span><div class="actions"><button type="button" class="btn" id="work-catalog-prev">ก่อนหน้า</button><button type="button" class="btn" id="work-catalog-next">ถัดไป</button><button type="button" class="btn" id="work-catalog-install">โหลด / ตรวจข้อมูลพื้นฐาน</button></div></div>`);$('#modal').style.width='1280px';
 const paint=()=>{const links=workCodeBudgetLinks(state),nodes=DOH_WORK_CATALOG.nodes.filter(n=>!n.id.endsWith('-admin')),list=nodes.filter(n=>{const p=workCodePath(n.code),linked=links.filter(l=>l.code===n.code);return(!query||[n.code,n.name].join(' ').includes(query))&&(!project||p.project?.id===project)&&(!activity||p.activity?.id===activity)&&(!account||(account==='unlinked'?!linked.length:linked.some(l=>l.budgetAccountId===account)));}),max=Math.max(1,Math.ceil(list.length/25));pageNo=Math.min(max,pageNo);$('.work-code-reference tbody').innerHTML=list.slice((pageNo-1)*25,pageNo*25).map(n=>{const path=workCodePath(n.code),dep=depreciationWorkCode(n.code),linked=links.filter(l=>l.code===n.code);return `<tr><td><strong>${esc(n.code)}</strong><br>${esc(n.name)}</td><td>${esc(path.project?.name||'–')}<br><small>${esc(path.activity?.name||'–')}</small></td><td>${esc(n.units.join(' / ')||'ไม่ได้ระบุในตาราง')}${n.unitSourceId?'<small>ตามกลุ่มรหัสงาน</small>':''}</td><td>${esc(dep)}${dep!==n.code?'<small>เชื่อมจากรหัสงานรอง</small>':''}${!depreciationSourceRule(dep)?'<small>ยังไม่พบในชีตค่าเสื่อม</small>':''}</td><td>${esc(linked.map(l=>state.budgetAccounts.find(b=>b.id===l.budgetAccountId)?.name).join(' / ')||'รอผูกบัญชี')}<br><button type="button" class="text-link" data-work-budget="${esc(n.code)}">ผูกบัญชีงบประมาณ</button></td></tr>`;}).join('')||'<tr><td colspan="5" class="empty">ไม่พบข้อมูล ลองเปลี่ยนตัวกรอง</td></tr>';$('#work-catalog-count').textContent=list.length+' รายการ · หน้า '+pageNo+' / '+max;$('#work-catalog-prev').disabled=pageNo===1;$('#work-catalog-next').disabled=pageNo===max;$$('[data-work-budget]').forEach(b=>b.onclick=()=>workBudgetDialog(b.dataset.workBudget));};
 $('#work-catalog-search').oninput=e=>{query=e.target.value.trim();pageNo=1;paint();};$('[name=catalogBudget]').onchange=e=>{account=e.target.value;pageNo=1;paint();};$('[name=catalogProject]').onchange=e=>{project=e.target.value;activity='';const select=$('[name=catalogActivity]');select.innerHTML='<option value="">ทุกกิจกรรม</option>'+DOH_WORK_CATALOG.nodes.filter(n=>n.kind==='activity'&&(!project||workCodePath(n.code==='20000'?'20100':n.code).project?.id===project)).map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join('');pageNo=1;paint();};$('[name=catalogActivity]').onchange=e=>{activity=e.target.value;pageNo=1;paint();};$('#work-catalog-prev').onclick=()=>{pageNo--;paint();};$('#work-catalog-next').onclick=()=>{pageNo++;paint();};$('#work-catalog-install').onclick=()=>withButtonLock($('#work-catalog-install'),async()=>{workCatalogFailure='';await mutate('ตรวจหมวดรหัสงานกรมทางหลวง',s=>{const next=applyWorkCodeCatalog(s);s.workCodes=next.workCodes;s.workNames=next.workNames;s.settings=next.settings;},{format:'CSV',fileName:DOH_WORK_CATALOG.title});paint();},e=>toast(e.message,true));$('[name=catalogProject]').dispatchEvent(new Event('change'));paint();
}
function workBudgetDialog(code){const node=workCodePath(code).node,links=workCodeBudgetLinks(state).filter(l=>l.code===code),registered=new Set(links.filter(l=>l.source==='registry').map(l=>l.budgetAccountId));modal('ผูกบัญชีงบประมาณ · '+code,`<form id="work-budget-form"><p>${esc(node.name)}</p><p class="hint">ความสัมพันธ์จากทะเบียนสัญญายังคงอยู่ เลือกเพิ่มบัญชีที่ใช้กับรหัสงานนี้ได้</p><div class="form-grid">${state.budgetAccounts.map(b=>`<label class="field"><span><input type="checkbox" name="budgetIds" value="${esc(b.id)}" ${links.some(l=>l.budgetAccountId===b.id)?'checked':''} ${registered.has(b.id)?'disabled':''}> ${esc(b.name)}${registered.has(b.id)?' · จากทะเบียนสัญญา':''}</span></label>`).join('')}</div><div class="actions"><button type="button" class="btn" id="work-budget-back">กลับ</button><button class="btn primary" type="submit">บันทึกความสัมพันธ์</button></div></form>`,f=>withButtonLock($('#work-budget-form [type=submit]'),()=>mutate('ผูกบัญชีงบประมาณกับรหัสงาน '+code,s=>{const next=applyWorkCodeCatalog(s),path=workCodePath(code),ids=new Set([...f.getAll('budgetIds'),...registered]);next.settings.workCodeBudgetLinks=workCodeBudgetLinks(next).filter(l=>l.code!==code||l.source==='registry');for(const id of ids)if(!next.settings.workCodeBudgetLinks.some(l=>l.code===code&&l.budgetAccountId===id))next.settings.workCodeBudgetLinks.push({code,budgetAccountId:id,projectId:path.project?.id||'',activityId:path.activity?.id||'',source:'manual'});s.workCodes=next.workCodes;s.workNames=next.workNames;s.settings=next.settings;})));$('#work-budget-back').onclick=workCatalogDialog;}
function registryClassificationHTML(r){const path=workCodePath(r.workCode),account=state.budgetAccounts.find(b=>b.id===r.budgetAccountId)||state.budgetAccounts.find(b=>b.name===r.budgetAccount);return `<section class="registry-classification"><h3>หมวดงานกรมทางหลวง</h3><div class="form-grid">${selectField('สำนัก / บัญชีงบประมาณ','classificationBudget',[{value:'',label:'ทุกบัญชี / ยังไม่ผูกบัญชี'},...state.budgetAccounts.map(b=>({value:b.id,label:b.name}))],account?.id||'')}${selectField('โครงการ','classificationProject',[{value:'',label:'เลือกโครงการ'}],path.project?.id||'')}${selectField('กิจกรรม','classificationActivity',[{value:'',label:'เลือกกิจกรรม'}],path.activity?.id||'')}${selectField('รหัสงานตามหมวด','classificationCode',[{value:'',label:'เลือกรหัสงาน'}],r.workCode||'')}</div><p class="hint" id="classification-hint">เลือกตามลำดับเพื่อช่วยกรอกรหัสงานและหน่วยนับ ข้อมูลเดิมที่ยังไม่ตรงหมวดยังคงอยู่</p></section>`;}
function bindRegistryClassification(){
 const form=$('#contract-form'),budget=form.elements.classificationBudget,project=form.elements.classificationProject,activity=form.elements.classificationActivity,code=form.elements.classificationCode,work=form.elements.workCode,account=form.elements.budgetAccount,unit=form.elements.unit;
 const options=(input,rows,value,empty)=>{input.innerHTML='<option value="">'+empty+'</option>'+rows.map(n=>'<option value="'+esc(n.value)+'">'+esc(n.label)+'</option>').join('');input.value=rows.some(n=>n.value===value)?value:'';};
 const refresh=(keep=true)=>{const path=workCodePath(work.value),nodes=workCodeOptions(state,{budgetAccountId:budget.value}),projects=[...new Map(nodes.map(n=>{const p=workCodePath(n.code).project;return p?[p.id,{value:p.id,label:p.name}]:[];}).filter(x=>x.length)).values()];options(project,projects,keep?(project.value||path.project?.id):project.value,'เลือกโครงการ');const activities=[...new Map(nodes.filter(n=>!project.value||workCodePath(n.code).project?.id===project.value).map(n=>{const a=workCodePath(n.code).activity;return a?[a.id,{value:a.id,label:a.name}]:[];}).filter(x=>x.length)).values()];options(activity,activities,keep?(activity.value||path.activity?.id):activity.value,'เลือกกิจกรรม');const codes=nodes.filter(n=>{const p=workCodePath(n.code);return(!project.value||p.project?.id===project.value)&&(!activity.value||p.activity?.id===activity.value);});options(code,codes.map(n=>({value:n.code,label:n.code+' · '+n.name})),keep?work.value:'','เลือกรหัสงาน');$('#classification-hint').textContent=nodes.length?'เลือกตามลำดับเพื่อกรอกรหัสงาน ชื่องาน และหน่วยนับ · ความสัมพันธ์บัญชีจากทะเบียนสัญญา / การผูกที่บันทึกไว้':'ยังไม่มีรหัสงานผูกกับบัญชีนี้ เลือกทุกบัญชีเพื่อค้นจาก PDF หรือผูกบัญชีในข้อมูลพื้นฐาน';};
 budget.onchange=()=>{if(budget.value){account.value=state.budgetAccounts.find(b=>b.id===budget.value)?.name||'';account.dispatchEvent(new Event('input'));}project.value='';activity.value='';refresh(false);};project.onchange=()=>{activity.value='';refresh(false);};activity.onchange=()=>refresh(false);code.onchange=()=>{if(!code.value)return;work.value=code.value;work.dispatchEvent(new Event('change'));};const setUnits=initial=>{const node=workCodePath(work.value).node,current=unit.value,units=node?.units.length?[...new Set([...node.units,...(initial&&current?[current]:[])])]:quantityUnits(state,current);options(unit,units.map(v=>({value:v,label:v})),node?.units.length===1&&!initial?node.units[0]:current,'เลือกหน่วยนับ');};work.addEventListener('change',()=>{refresh(true);setUnits(false);});refresh(true);setUnits(true);
}

/** Render catalog from the current validated scope. @returns {string} HTML; does not save business records. */
function catalog(){return PN_PAGES.catalog(getPageContext());}
function bindCatalog(){catalogManager.bind();$('#depreciation-reference')?.addEventListener('click',()=>depreciationCatalogDialog());$('#work-catalog-reference')?.addEventListener('click',workCatalogDialog);if(view==='catalog'&&!highwayState.loaded&&!highwayState.loading)void loadHighwayRegistry({silent:false});}
async function loadWorkspace(scope,{revalidate=false,allowRepair=true}={}){
 const cachedState=state;
 const requestScope={...scope||{funding,year},screen:true};
 const ordinary=()=>cloud.loadCloud(requestScope);
 const data=revalidate?await readWeeklyRevalidated({scope:requestScope,config:cloud.config,ordinary,request:cloud.revalidateWeeklyScreen,cache:weeklyRawScreenCache(),clean:async()=>!(await readOutbox()).some(j=>j.kind!=='activity')}):await ordinary();if(!data)return data;
 const jobs=[];
 if(data.referenceDeferred)jobs.push((async()=>{let cached;try{cached=JSON.parse(localStorage.getItem('pn-weekly-branding')||'null');}catch{}const branding=await cloud.loadBrandingCloud(cached?.hash),asset=branding?.notModified?cached:branding;if(asset&&typeof asset.logo==='string'){data.settings.logo=asset.logo;try{localStorage.setItem('pn-weekly-branding',JSON.stringify(asset));}catch{}}})());
 const r=data.loadedScope&&data.reports.find(r=>r.id===data.loadedScope.reportId);
 if(r?.locked&&Object.keys(r.entries||{}).length&&!Object.keys(r.snapshots||{}).length)jobs.push((async()=>{const detail=reusableReportDetail(data,cachedState)||await cloud.loadDetailCloud(r.id);if(!detail?.report||detail.revision!==data.revision)throw Error('ข้อมูลเปลี่ยนระหว่างโหลดรายงาน กรุณาโหลดล่าสุดอีกครั้ง');data.reports=data.reports.map(x=>x.id===r.id?detail.report:x);data.loadedScope={...data.loadedScope,previousEntries:detail.previousEntries||data.loadedScope.previousEntries||{}};})());
 const results=await Promise.allSettled(jobs);const failed=results.find(result=>result.status==='rejected');if(failed)throw failed.reason;
 data.importHistoryDeferred=true;if(!data.contractors){if(!allowRepair)throw Error('ข้อมูลจากฐานไม่ครบ กรุณาลองโหลดใหม่');normalizeState(data);const result=await cloud.saveCloud(data,data.revision||0);data.revision=result.revision;}return data;
}

function weekLabel(r){if(/^สัปดาห์ที่/.test(r.title))return r.title;const n=r.title.match(/(?:รอบที่|สัปดาห์ที่)\s*(\d+)/);return 'สัปดาห์ที่ '+(n?.[1]||state.reports.filter(x=>(!x.year||x.year===year)&&(!x.funding||x.funding===funding)).slice().sort((a,b)=>(a.end||'').localeCompare(b.end||'')).findIndex(x=>x.id===r.id)+1);}
function applyBrand(){document.title=state.settings.systemName;$('#system-name').textContent=state.settings.systemName;const profileOrg=$('#profile-org');if(profileOrg)profileOrg.textContent=state.settings.organization||state.settings.p301?.division||P301_DEFAULTS.division;const logo=$('.brand .logo');logo.classList.toggle('uploaded-logo',!!state.settings.logo);logo.innerHTML=state.settings.logo?'<img alt="โลโก้" src="'+state.settings.logo+'">':'P<span>n</span>';let icon=document.querySelector('link[rel=icon]');if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.append(icon);}icon.href=state.settings.logo||'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#145744"/><text x="13" y="44" font-size="36" fill="white">P</text></svg>');document.querySelector('footer').textContent=state.settings.systemName;}
function readPNG(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');const scale=Math.min(1,256/img.width,256/img.height);c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d').drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL('image/png'));};img.onerror=()=>reject(Error('อ่านภาพ PNG ไม่สำเร็จ'));img.src=reader.result;};reader.onerror=()=>reject(Error('อ่านไฟล์ไม่ได้'));reader.readAsDataURL(file);});}
const WEEKLY_AMEND_KEYS=['plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate'];
const PAID_OPEN_EDIT_KEYS=['plan','note','paymentDate','deliveryDate','acceptanceDate'];
const PAID_AMEND_FIELD_LABELS={plan:'แผนงานสะสม (%)',weekly:'ผลงานรายสัปดาห์ (%)',actual:'ผลงานสะสม (%)',note:'หมายเหตุ',payment:'สถานะเบิกจ่าย',paymentDate:'วันที่เบิกจ่าย',deliveryDate:'วันที่ส่งมอบงาน',acceptanceDate:'วันที่ตรวจรับงาน'};
const amendmentValue=(key,value)=>['plan','weekly','actual'].includes(key)?Number(value??0):String(value??'');
/**
 * Keep settled rows out of inline editing; the dedicated correction form remains available.
 * @param {object|null} report Report owning the entry.
 * @param {object|null} entry Saved entry with progress and lifecycle dates.
 * @returns {boolean} True for a paid entry with valid delivery, acceptance, and payment dates.
 */
function weeklyInlinePaidLocked(report,entry){
 return !!report&&!!entry&&openWeeklyLifecycle(entry).stage==='paid'&&!needsArchivePaymentDateRepair(entry)
  && isValidISODate(entry.deliveryDate)&&isValidISODate(entry.acceptanceDate)&&entry.deliveryDate<=entry.acceptanceDate;
}
/**
 * Bind the current table buttons to the dedicated form, without changing records.
 * @returns {void}
 */
function bindPaidEditButtons(){$$('[data-amend-entry]').forEach(button=>button.onclick=()=>amendDialog(button.dataset.amendEntry));}
/**
 * Check whether the submitted fields would change a settled entry after note normalization.
 * @param {object} entry Saved entry.
 * @param {object} patch Candidate changed fields.
 * @returns {boolean} True if at least one submitted field would change.
 */
function effectivePaidAmendment(entry,patch){
 const next={...entry,...patch};
 if(next.payment==='เบิกจ่ายแล้ว'&&next.paymentDate)next.note=paymentNote(next);
 return Object.keys(patch).some(key=>amendmentValue(key,next[key])!==amendmentValue(key,entry[key]));
}
/**
 * Prepare a per-entry preview and a guard against saving after the source changes.
 * @param {{id: string, locked?: boolean}} report Owning report.
 * @param {string} pid Project id to show and guard.
 * @param {object} entry Entry as it existed when the form opened.
 * @returns {{markup: string, bind: (form: HTMLFormElement) => void, accept: (patch: object, currentEntry?: object) => boolean, assertUnchanged: () => void}} Render markup, bind once, then call accept on submit. The first distinct patch shows its preview and returns false; a second identical submit may proceed. Run assertUnchanged again before persistence.
 */
function createPaidEditConfirmation(report,pid,entry){
 if(!weeklyInlinePaidLocked(report,entry))return {markup:'',bind(){},assertUnchanged(){},accept:()=>true};
 const fingerprint=item=>JSON.stringify(WEEKLY_AMEND_KEYS.map(key=>amendmentValue(key,item?.[key])));
 const initial=fingerprint(entry);
 const detail=projectAt(state,report,pid);
 let form,stamp='',review,button,originalLabel;
 const reset=()=>{
  stamp='';review.hidden=true;button.textContent=originalLabel;
 };
 const assertUnchanged=()=>{
  const saved=state.reports.find(r=>r.id===report.id)?.entries?.[pid];
  if(!saved||fingerprint(saved)!==initial){
   reset();throw Error('รายการนี้เปลี่ยนจากที่เปิดไว้ กรุณาเปิดข้อมูลล่าสุดก่อนบันทึก');
  }
 };
 const cell=(key,value)=>value==null||value===''?'ยังไม่ระบุ':key.endsWith('Date')&&isValidISODate(value)?fmt(value):String(value);
 return {
  markup:`<section class="notice paid-edit-confirmation" data-paid-edit-review role="region" aria-label="ตรวจการเปลี่ยนแปลงรายการที่เบิกจ่ายแล้ว" tabindex="-1" hidden>
   <strong>ยืนยันการแก้ไขเฉพาะสัญญา ${esc(detail?.contract||pid)}</strong>
   <p>รายการนี้เบิกจ่ายแล้ว ตรวจค่าก่อนบันทึก การยืนยันนี้ไม่รวมสัญญาอื่น</p>
   <div data-paid-edit-diff></div>
  </section>`,
  bind(element){
   form=element;review=form.querySelector('[data-paid-edit-review]');button=form.querySelector('button[type=submit]');originalLabel=button.textContent;
   for(const event of ['input','change']) form.addEventListener(event,()=>{if(stamp)reset();});
  },
  assertUnchanged,
  accept(patch,currentEntry=entry){
   assertUnchanged();
   const key=JSON.stringify(WEEKLY_AMEND_KEYS.filter(field=>Object.hasOwn(patch,field)).map(field=>[field,patch[field]]));
   if(stamp===key)return true;
   stamp=key;
   review.querySelector('[data-paid-edit-diff]').innerHTML=rowFactsHTML(Object.entries(patch).map(([field,value])=>[
    PAID_AMEND_FIELD_LABELS[field],cell(field,currentEntry[field])+' → '+cell(field,value)
   ]));
   review.hidden=false;button.textContent='ยืนยันและบันทึกรายการนี้';review.focus({preventScroll:true});review.scrollIntoView({block:'nearest'});
   return false;
  }
 };
}
/**
 * Validate and apply one settled-entry correction to the mutation draft.
 * @param {object} workspace Mutation draft; applicable contract dates are synchronized here.
 * @param {object} report Open report in that draft.
 * @param {string} pid Entry to update.
 * @param {object} patch Allowed correction fields only.
 * @returns {void} Mutates only the addressed entry and applicable contract date fields.
 * @throws {Error} If the entry is no longer eligible, a field is unsupported, or dates fail validation.
 */
function persistOpenPaidCorrection(workspace,report,pid,patch){
 const entry=report?.entries?.[pid];
 if(report?.locked||!weeklyInlinePaidLocked(report,entry)||Object.keys(patch).some(k=>!PAID_OPEN_EDIT_KEYS.includes(k)))
  throw Error('รายการนี้เปลี่ยนจากที่เปิดไว้ กรุณาเปิดข้อมูลล่าสุดก่อนบันทึก');
 const next={...entry,...patch};
 if(['deliveryDate','acceptanceDate','paymentDate'].some(key=>!isValidISODate(next[key])))throw Error('กรุณาระบุวันส่งมอบ ตรวจรับ และเบิกจ่ายให้ครบ');
 validateDates(next);validateEntry(next);
 // Preserve imported note text when the confirmed correction changes other fields only.
 if(Object.hasOwn(patch,'note')||Object.hasOwn(patch,'paymentDate'))next.note=paymentNote(next);
 const latest=!workspace.reports.some(other=>other.end>report.end&&other.entries?.[pid]);
 const synced=['note','paymentDate','deliveryDate','acceptanceDate'].filter(key=>next[key]!==entry[key]&&(latest||key!=='note'));
 Object.assign(entry,next);
 if(synced.length)syncContractDates(workspace,pid,entry,synced);
}
/**
 * Open the amendment form, keeping a settled-entry correction bound to its reviewed project.
 * @param {string} [pid] Project to amend; defaults to the first active row.
 * @returns {void} Renders the form; cancellation and unconfirmed changes make no writes.
 */
function amendDialog(pid){
 const r=report(),rows=activeRows(),openedRevision=state.revision;
 if(r.locked&&(!navigator.onLine||!cloudMode))return toast('รายงานในคลังเปิดดูได้ กรุณาเชื่อมต่ออินเทอร์เน็ตเพื่อแก้ไข',true);
 if(!rows.length)return toast('ไม่มีรายการให้แก้ไข',true);
 pid||=rows[0].p.id;
 const e=entryFor(r,pid),prev=previousEntry(r,pid)||{actual:0},paid=weeklyInlinePaidLocked(r,e),openPaid=paid&&!r.locked;
 const review=createPaidEditConfirmation(r,pid,e);
 const keys=openPaid?PAID_OPEN_EDIT_KEYS:WEEKLY_AMEND_KEYS;
 const loadedDrafts=new Map(paid?keys.map(key=>[key,editDrafts.get(r.id+'|'+pid+'|'+key)]).filter(([,draft])=>draft):[]);
 const draft=(key,fallback)=>loadedDrafts.get(key)?.value??fallback;
 const patchValues=key=>key==='paymentDate'?e.paymentDate||parsePaymentDate(e.note):e[key];
 modal((openPaid?'แก้ไขรายการที่เบิกจ่ายแล้ว':'แก้ไขรายงานย้อนหลัง · '+weekLabel(r)),`<form id="amend-form">
  <div class="notice">${paid?'รายการที่เบิกจ่ายแล้วจะขอให้ยืนยันเฉพาะเมื่อแก้ค่าจริง':'แก้ข้อมูลแล้วกดบันทึกได้ทันที ประวัติจะเก็บให้อัตโนมัติ'}</div>
  ${selectField('สัญญาที่ต้องการแก้ไข','contractId',(openPaid?rows.filter(x=>x.p.id===pid):rows).map(x=>({value:x.p.id,label:x.p.contract+' · '+x.p.title})),pid)}
  ${openPaid?'<p class="sub">ผลงานสะสม 100% · เบิกจ่ายแล้ว</p>':''}
  <div class="form-grid">${field('แผนงานสะสม (%)','plan',draft('plan',e.plan),'number','min="0" max="100" step="0.01" required')}
  ${openPaid?'':field('ผลงานรายสัปดาห์ (%)','weekly',draft('weekly',e.weekly),'number','min="0" max="100" step="0.01" required')+
   field('ผลงานสะสม (%)','actual',draft('actual',e.actual),'number','min="0" max="100" step="0.01" required')+
   selectField('สถานะเบิกจ่าย','payment',['รอส่งมอบงาน','รอเบิกจ่าย','เบิกจ่ายแล้ว'],draft('payment',e.payment))}
  ${field('วันที่ส่งมอบงาน','deliveryDate',draft('deliveryDate',e.deliveryDate||''),'date',openPaid?'required':'')}
  ${field('วันที่ตรวจรับงาน','acceptanceDate',draft('acceptanceDate',e.acceptanceDate||''),'date',openPaid?'required':'')}
  ${field('วันที่เบิกจ่าย','paymentDate',draft('paymentDate',e.paymentDate||parsePaymentDate(e.note)),'date',openPaid?'required':'')}
  ${field('หมายเหตุ','note',draft('note',e.note),'textarea',paid&&r.locked?'readonly':'')}</div>
  ${paid&&r.locked?'<p class="hint" data-payment-note-rule>หมายเหตุเบิกจ่ายในรายงานที่เก็บแล้วจะสร้างตามวันเบิกจ่าย</p>':''}
  ${review.markup}<p class="form-error" role="alert"></p>${buttons('บันทึกการแก้ไข')}</form>`,async f=>{
   const patch={};
   for(const key of keys){
    const value=amendmentValue(key,f.get(key));
    if(value!==amendmentValue(key,patchValues(key)))patch[key]=value;
   }
   if(!Object.keys(patch).length||(paid&&!effectivePaidAmendment(e,patch)))throw Error('ยังไม่มีข้อมูลเปลี่ยนแปลง');
   if(paid){
    const next={...e,...patch};
    if(openPaid&&['deliveryDate','acceptanceDate','paymentDate'].some(k=>!isValidISODate(next[k])))throw Error('กรุณาระบุวันส่งมอบ ตรวจรับ และเบิกจ่ายให้ครบ');
    validateDates(next);validateEntry(next);
    if(!r.locked&&!review.accept(patch))return KEEP_PAID_EDIT_FORM_OPEN;
   }
   if(r.locked){
    const show=value=>value==null||value===''?'ยังไม่ระบุ':String(value);
    const message='<p>บันทึกเฉพาะรายการนี้ใน '+esc(weekLabel(r))+'</p>'+rowFactsHTML(Object.entries(patch).map(([key,value])=>[PAID_AMEND_FIELD_LABELS[key],show(e[key])+' → '+show(value)]));
    if(!await askActionConfirmation($('#modal'),{kind:'archive-save',title:'ยืนยันการบันทึก',message,confirmText:'ยืนยันการบันทึก',opener:$('#amend-form [type=submit]')}))return KEEP_PAID_EDIT_FORM_OPEN;
   }
   if(openPaid){
    await mutate('แก้ไขรายการที่เบิกจ่ายแล้ว '+pid,workspace=>{
     review.assertUnchanged();
     persistOpenPaidCorrection(workspace,workspace.reports.find(item=>item.id===r.id),pid,patch);
    },undefined,undefined,{reportId:r.id,id:pid});
   }else await saveAmendment(r.id,{[pid]:patch},{beforeSave:()=>{
    if(r.locked&&(!navigator.onLine||!cloudMode||view!=='weekly'||selected!==r.id||state.revision!==openedRevision||outbox.some(j=>j.kind!=='activity')))throw Error('ยังบันทึกฉบับนี้ไม่ได้ กรุณาเชื่อมต่อและเปิดรายงานล่าสุดอีกครั้ง');
    review.assertUnchanged();
   }});
   if(paid){
    // Accepted form values supersede its captured drafts, even fields restored to the saved value.
    for(const [key,draft] of loadedDrafts){
     const id=r.id+'|'+pid+'|'+key;
     if(editDrafts.get(id)===draft)editDrafts.delete(id);
    }
    persistEdits();updateSaveStatus();
   }
   if(openPaid){activeRowsCache=undefined;render();}
  });
 const form=$('#amend-form');
 review.bind(form);
 form.addEventListener('input',ev=>{if(ev.target!==form.elements.contractId)form.elements.contractId.disabled=true;});
 form.elements.contractId.value=pid;
 form.elements.contractId.onchange=()=>amendDialog(form.elements.contractId.value);
 if(!openPaid){
  form.elements.payment.value=draft('payment',e.payment);
  form.elements.weekly.oninput=()=>{form.elements.actual.value=+(Number(prev.actual)+Number(form.elements.weekly.value)).toFixed(2);};
  form.elements.actual.oninput=()=>{form.elements.weekly.value=+(Number(form.elements.actual.value)-Number(prev.actual)).toFixed(2);};
  form.elements.payment.onchange=()=>{
   const settled=form.elements.payment.value==='เบิกจ่ายแล้ว';
   if(paid&&r.locked){form.elements.note.readOnly=settled;form.querySelector('[data-payment-note-rule]').hidden=!settled;}
   if(settled&&!form.elements.paymentDate.value)form.elements.paymentDate.value=r.reference||today();updateNote();
  };
 }
 const updateNote=()=>{
  if((openPaid||form.elements.payment.value==='เบิกจ่ายแล้ว')&&form.elements.paymentDate.value)
   form.elements.note.value=paymentNote({payment:'เบิกจ่ายแล้ว',paymentDate:form.elements.paymentDate.value,note:paid?form.elements.note.value:''});
 };
 form.elements.paymentDate.onchange=updateNote;
}
function showFormError(form,message,input){const info=saveFailureInfo(message);operationFeedback('error',{problem:message instanceof Error?message:Error(String(message))});let el=(form.id==='contract-form'?$('#modal .dialog-footer > .form-error'):null)||form.querySelector(':scope > .form-error');if(!el){el=document.createElement('p');el.className='form-error';el.setAttribute('role','alert');form.append(el);}el.id='active-form-error';el.textContent=info.reason+' · วิธีแก้: '+info.fix;const target=input||(info.field&&form.elements?.namedItem(info.field))||form.querySelector('input:not([type=hidden]),select,textarea');target?.setAttribute('aria-describedby',el.id);if(input||info.field)target?.setAttribute('aria-invalid','true');target?.focus();target?.scrollIntoView({block:'nearest'});}
function saveAmendment(id,patch,options){return enqueueSave(()=>{options?.beforeSave?.();return runAmendment(id,patch,options);});}
async function runAmendment(id,patch,options){const refresh=()=>{if(options?.inlineId&&view==='weekly'&&selected===id)updateWeeklyRowDOM(options.inlineId);else render();};busy=true;try{if(!navigator.onLine||!cloudMode||outbox.some(j=>j.kind!=='activity')){const before=state,next=amendReport(state,id,patch),delta=workspaceChanges(before,next);await saveLocalJob(before,next,delta,'แก้ไขรายงานย้อนหลัง',undefined,undefined,'amendment',{reportId:id,patch});state=next;activeRowsCache=undefined;refresh();toast('บันทึกการแก้ไขบนเครื่องแล้ว — รอส่ง');return;}if(!cloudMode&&cloud.config())throw Error('ยังไม่เชื่อมต่อฐานข้อมูล กรุณาโหลดข้อมูลล่าสุดก่อนบันทึก');let next;if(cloudMode){const result=await cloud.amendCloud(id,patch,state.revision||0);next=result.document||{...state,revision:result.revision,reports:state.reports.map(r=>{const changed=result.reports.find(x=>x.id===r.id);return changed?{...r,...changed.metadata,entries:{...r.entries,...changed.entries}}:r;}),contractRegistry:state.contractRegistry.map(r=>result.registry.find(x=>x.id===r.id)||r),amendments:[result.amendment,...(state.amendments||[])].slice(0,100),audit:[result.auditEntry,...state.audit].slice(0,2000)};}else{next=amendReport(state,id,patch);next.revision=(state.revision||0)+1;}normalizeState(next);try{await cacheWorkspace(next);}catch(e){if(!cloudMode)throw e;toast('บันทึกบน Supabase แล้ว แต่สำรองบนอุปกรณ์ไม่สำเร็จ',true);}state=next;activeRowsCache=undefined;refresh();toast('บันทึกการแก้ไขย้อนหลังแล้ว');}finally{busy=false;}}
