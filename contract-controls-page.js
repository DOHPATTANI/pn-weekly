export const smartChoiceSearchIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
export function smartChoiceField(label,id,name,value,extra='',attrs=''){
 return `<div class="field pn-smart-choice ${extra}"><label id="${id}-label" for="${id}-trigger">${label}</label><button id="${id}-trigger" type="button" class="pn-smart-choice-trigger" aria-labelledby="${id}-label ${id}-selection" aria-haspopup="dialog" aria-controls="${id}-popup" aria-expanded="false"><span id="${id}-selection"></span><span aria-hidden="true">⌄</span></button><input type="hidden" name="${name}" ${attrs} value="${String(value||'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')}"><div id="${id}-popup" class="pn-smart-choice-popup" role="dialog" aria-labelledby="${id}-label" tabindex="-1" popover="manual" hidden><div class="pn-smart-choice-sheet-head" hidden><div><strong>${label}</strong><span class="pn-smart-choice-sheet-selection"></span></div><button type="button" aria-label="ปิดรายการ">ปิด</button></div><div class="pn-smart-choice-input"><span class="pn-smart-choice-search-icon" aria-hidden="true">${smartChoiceSearchIcon}</span><input id="${id}-search" type="search" aria-label="ค้นหา${label}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" autocomplete="off" placeholder="ค้นหา"><button type="button" aria-label="ล้างคำค้น" disabled>×</button></div><div id="${id}-list" role="listbox" aria-label="${label}"></div><span id="${id}-status" role="status"></span></div></div>`;
}
export function bindSmartChoice(form,id,value,{nativeOptions=false,commitOnClick=false,allowCustom=false}={}){
 const input=form.querySelector('#'+id+'-search'),picker=input.closest('.pn-smart-choice'),trigger=form.querySelector('#'+id+'-trigger'),summary=form.querySelector('#'+id+'-selection'),clear=picker.querySelector('.pn-smart-choice-input button'),popup=form.querySelector('#'+id+'-popup'),list=form.querySelector('#'+id+'-list'),status=form.querySelector('#'+id+'-status'),head=popup.querySelector('.pn-smart-choice-sheet-head'),closeButton=head.querySelector('button'),sheetSelection=head.querySelector('.pn-smart-choice-sheet-selection'),isPhone=matchMedia('(max-width: 600px)');
 let rows=[],matches=[],active=-1,open=false,sheetHeight=0,disposed=false,ownerDialog;
 // Removed popovers do not reliably dispatch a close or focus event. Keep the binding reusable on reattach.
 const detachObserver=new MutationObserver(()=>{if(!picker.isConnected)close();});
 const selected=()=>(value.value||nativeOptions)&&(rows.find(row=>row.value===value.value)?.label||value.value);
 const syncLayout=()=>{const sheet=isPhone.matches;popup.toggleAttribute('data-sheet',sheet);head.hidden=!sheet;};
 const place=()=>{
  if(!picker.isConnected||!open)return;
  const r=trigger.getBoundingClientRect(),v=window.visualViewport,dialog=picker.closest('dialog')?.getBoundingClientRect(),top=v?.offsetTop||0,left=v?.offsetLeft||0,bottom=top+(v?.height||innerHeight),right=left+(v?.width||innerWidth),minX=Math.max(left+8,(dialog?.left??left)+8),maxX=Math.min(right-8,(dialog?.right??right)-8),below=bottom-r.bottom-10,above=r.top-top-10;
  syncLayout();
  if(isPhone.matches){Object.assign(popup.style,{top:'auto',bottom:Math.max(0,innerHeight-bottom)+'px',left:left+'px',width:(right-left)+'px',height:sheetHeight?sheetHeight+'px':'auto',maxHeight:Math.max(0,bottom-top-56)+'px'});return;}
  const flip=below<Math.min(input.parentElement.offsetHeight+list.scrollHeight,168)&&above>below,width=Math.min(Math.max(r.width,245),maxX-minX);
  Object.assign(popup.style,{height:'auto',top:flip?'auto':Math.max(top+4,r.bottom+4)+'px',bottom:flip?innerHeight-r.top+4+'px':'auto',left:Math.max(minX,Math.min(r.left+(r.width-width)/2,maxX-width))+'px',width:width+'px',maxHeight:Math.max(44,Math.min(276,flip?above:below))+'px'});
 };
 const close=(restore=false)=>{
  if(open){detachObserver.disconnect();ownerDialog?.removeEventListener('close',onOwnerClose);ownerDialog=null;popup.hidePopover?.();popup.hidden=true;open=false;picker.removeEventListener('focusout',blur);document.removeEventListener('pointerdown',dismiss,true);window.removeEventListener('scroll',place,true);window.removeEventListener('resize',place);window.visualViewport?.removeEventListener('resize',place);window.visualViewport?.removeEventListener('scroll',place);}
  trigger.setAttribute('aria-expanded','false');input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');input.value='';summary.textContent=selected()||'เลือกรายการ';clear.disabled=true;active=-1;sheetHeight=0;if(restore===true)trigger.focus({preventScroll:true});
 };
 const onOwnerClose=()=>{if(!ownerDialog?.open)close();};
 const dismiss=event=>{if(!isPhone.matches&&!picker.contains(event.target))close();};
 const blur=event=>{if(event.relatedTarget&&!picker.contains(event.relatedTarget))close();};
 const update=()=>{
  const query=input.value.trim().normalize('NFC').toLocaleLowerCase('th');
  clear.disabled=!query;active=-1;input.removeAttribute('aria-activedescendant');
  matches=rows.filter(row=>[row.value,row.label,...(row.aliases||[])].some(x=>x.normalize('NFC').toLocaleLowerCase('th').includes(query)));
  const typed=input.value.trim();if(allowCustom&&typed&&!rows.some(row=>row.value.normalize('NFC').toLocaleLowerCase('th')===query))matches.push({value:typed,label:'ใช้ข้อความ “'+typed+'”',custom:true});
  list.replaceChildren(...matches.map((row,i)=>{
   const b=document.createElement('div');b.id=id+'-option-'+i;b.dataset.choiceIndex=String(i);b.setAttribute('role','option');b.setAttribute('aria-selected',String(row.value===value.value));b.textContent=row.label;return b;
  }));
  status.textContent=matches.length?'':'ไม่พบรายการ';place();
 };
 const show=(query='',fromPointer=false)=>{
  if(open||disposed||!picker.isConnected)return;syncLayout();sheetSelection.textContent=selected();input.value=query;popup.hidden=false;popup.showPopover?.();open=true;ownerDialog=picker.closest('dialog');ownerDialog?.addEventListener('close',onOwnerClose);detachObserver.observe(document,{childList:true,subtree:true});trigger.setAttribute('aria-expanded','true');input.setAttribute('aria-expanded','true');picker.addEventListener('focusout',blur);document.addEventListener('pointerdown',dismiss,true);window.addEventListener('scroll',place,true);window.addEventListener('resize',place);window.visualViewport?.addEventListener('resize',place);window.visualViewport?.addEventListener('scroll',place);update();
  if(isPhone.matches){
   const style=getComputedStyle(popup);
   sheetHeight=head.offsetHeight+input.parentElement.offsetHeight+list.scrollHeight+status.offsetHeight+Number.parseFloat(style.paddingBottom)+2;
   place();
  }
  if(isPhone.matches&&!query){const current=list.querySelector('[aria-selected=true]');if(current)list.scrollTop=Math.max(0,current.offsetTop-list.clientHeight/3);}
  (fromPointer&&isPhone.matches?popup:input).focus({preventScroll:true});
 };
 const choose=row=>{close(true);if(value.value!==row.value){value.value=row.value;value.dispatchEvent(new Event('change',{bubbles:true}));}close();};
 trigger.addEventListener('click',event=>{if(open)close(true);else show('',event.detail>0);});
 trigger.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();show();}
  else if(event.key.length===1&&event.key!==' '&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.isComposing){event.preventDefault();show(event.key);}
 });
 input.addEventListener('input',update);
 input.addEventListener('keydown',event=>{
  if(event.key==='Enter'){event.preventDefault();if(!open)show();else if(matches[active])choose(matches[active]);else if(allowCustom){const exact=matches.find(row=>row.value===input.value.trim())||matches.find(row=>row.custom);if(exact)choose(exact);}return;}
  if(!['ArrowDown','ArrowUp'].includes(event.key))return;
  event.preventDefault();show();if(!matches.length)return;
  active=active<0?(event.key==='ArrowDown'?0:matches.length-1):(active+(event.key==='ArrowDown'?1:matches.length-1))%matches.length;
  for(const el of list.children)el.toggleAttribute('data-active',el===list.children[active]);
  const target=list.children[active];input.setAttribute('aria-activedescendant',target.id);
  if(target.offsetTop<list.scrollTop)list.scrollTop=target.offsetTop;
  else if(target.offsetTop+target.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=target.offsetTop+target.offsetHeight-list.clientHeight;
 });
 popup.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close(true);return;}
  if(event.key!=='Tab')return;
  if(!isPhone.matches){
   const next=!event.shiftKey&&document.activeElement===input&&!clear.disabled?clear:event.shiftKey&&document.activeElement===clear?input:null;
   if(next){event.preventDefault();next.focus({preventScroll:true});}else close(true);
   return;
  }
  event.preventDefault();
  const controls=[closeButton,input,...(clear.disabled?[]:[clear])],i=controls.indexOf(document.activeElement);
  controls[i<0?(event.shiftKey?controls.length-1:0):(i+(event.shiftKey?controls.length-1:1))%controls.length].focus({preventScroll:true});
 });
 closeButton.addEventListener('click',()=>close(true));
 const rowFor=target=>matches[Number(target.closest('[data-choice-index]')?.dataset.choiceIndex)];
 let tap;
 popup.addEventListener('pointerdown',event=>{const row=rowFor(event.target);if(!row)return;if(event.pointerType==='mouse')event.preventDefault();else tap={row,id:event.pointerId,x:event.clientX,y:event.clientY};});
 popup.addEventListener('pointercancel',()=>{tap=null;});
 popup.addEventListener('pointerup',event=>{const start=tap;tap=null;if(commitOnClick)return;if(start?.id===event.pointerId&&start.row===rowFor(event.target)&&Math.hypot(event.clientX-start.x,event.clientY-start.y)<8)choose(start.row);});
 popup.addEventListener('click',event=>{
  const r=popup.getBoundingClientRect();
  if(isPhone.matches&&event.target===popup&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)){event.preventDefault();event.stopPropagation();close(true);return;}
  const row=rowFor(event.target);if(open&&row){if(commitOnClick)event.preventDefault();choose(row);}
 });
 clear.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse')event.preventDefault();});clear.addEventListener('click',()=>{input.focus({preventScroll:true});input.value='';update();});
 value.addEventListener('change',close);
 return {setOptions(options,selection=value.value,preserveOpen=false){
  rows=options;if(!nativeOptions)value.value=selection;
  if(preserveOpen!==true){close();return;}
  const text=selected()||'เลือกรายการ';
  if(summary.textContent!==text){
   if(summary.firstChild?.nodeType===Node.TEXT_NODE)summary.firstChild.nodeValue=text;
   else summary.textContent=text;
  }
  if(open){sheetSelection.textContent=selected();update();}
 },
  dispose(){disposed=true;close();value.removeEventListener('change',close);}};
}
export function bindRegistryWorkCode(form,state,nodes){
 const rows=new Map(nodes.map(n=>[n.code,{code:n.code,name:n.name,names:[]}]));
 for(const code of state.workCodes.filter(x=>!x.archived&&!x.deletedAt&&x.name)){
  const linked=state.workNames.filter(x=>!x.archived&&!x.deletedAt&&x.codeIds?.includes(code.id)).map(x=>x.name).filter(Boolean);
  const option=rows.get(code.name)||{code:code.name,name:linked[0]||'',names:[]};
  option.names.push(...linked);rows.set(code.name,option);
 }
 bindSmartChoice(form,'registry-work-code',form.elements.workCode).setOptions([{value:'',label:'ไม่ระบุรหัสงาน'},...[...rows.values()].map(row=>({value:row.code,label:row.name?row.code+' · '+row.name:row.code,aliases:row.names}))]);
}
const contractNativeOwners={
 parent:[
  ['[name=funding]','funding','กลุ่มงบ'],['[name=year]','year','ปีงบประมาณ'],['[name=payment]','payment','สถานะเบิกจ่าย'],
  ['[name=classificationBudget]','class-budget','สำนัก / บัญชีงบประมาณ'],['[name=classificationProject]','class-project','โครงการ'],['[name=classificationActivity]','class-activity','กิจกรรม']
 ],
 span:[
  ['[data-reg-route]','route','สายทางจากทะเบียน'],['[data-reg-section]','section','ตอนควบคุมจากทะเบียน'],
  ['select[name$=_direction]','side','ฝั่งที่ทำงาน'],['select[name$=_workExtent]','extent','ลักษณะช่วงงาน']
 ],
 person:[['[name=group]','person-group','ประเภทบุคลากร'],['[name=duty]','person-duty','บทบาท']],
 extension:[['[name=type]','extension-type','ประเภทการปรับ']]
};
export function mountNativeSmartChoice(select,id,label){
 const field=select?.closest('label');
 if(!field||field.hidden)return;
 const template=field.ownerDocument.createElement('template');
 template.innerHTML=smartChoiceField(label,id,'',select.value);
 const widget=template.content.firstElementChild,trigger=widget.querySelector('.pn-smart-choice-trigger');
 widget.querySelector('input[type=hidden]').remove();field.after(widget);
 const hadFocus=select===select.ownerDocument.activeElement;
 const binding=bindSmartChoice(widget,id,select,{nativeOptions:true,commitOnClick:true});
 const sync=(preserveOpen=false)=>{
  const options=[...select.options].filter(o=>!o.disabled&&!o.parentElement.matches('optgroup:disabled')).map(o=>({value:o.value,label:o.textContent.trim()}));
  binding.setOptions(options,select.value,preserveOpen===true&&!select.disabled);
  trigger.disabled=select.disabled||!options.length;
 };
 select.dataset.smartTextTrigger=id+'-trigger';field.hidden=true;sync();
 if(hadFocus&&!trigger.disabled)trigger.focus({preventScroll:true});
 return Object.assign(sync,{dispose:binding.dispose});
}
export function mountContractNativeChoices(form,owner){
 const choices=contractNativeOwners[owner].map(([selector,key,label])=>mountNativeSmartChoice(form.querySelector(selector),'contract-native-'+key,label));
 return ()=>choices.forEach(sync=>sync?.());
}

/** Shared searchable free-text adapter. Real input remains the form value owner. */
export function mountSmartTextChoice(input,id,label){
 const field=input?.closest('label');if(!input||!field||field.dataset.smartTextSource)return;
 const source=input.getAttribute('list');input.removeAttribute('list');input.setAttribute('autocomplete','off');input.dataset.smartTextTrigger=id+'-trigger';
 const template=field.ownerDocument.createElement('template');
 template.innerHTML=smartChoiceField(label,id,'',input.value);
 const widget=template.content.firstElementChild;widget.classList.add('pn-smart-text-choice');
 widget.querySelector('input[type=hidden]').remove();field.after(widget);
 const add=field.querySelector('[data-registry-add-master]');if(add)widget.append(add);
 const binding=bindSmartChoice(widget,id,input,{nativeOptions:true,commitOnClick:true,allowCustom:true});
 field.dataset.smartTextSource='';field.hidden=true;
 let supplied=null;
 const sync=(values=null)=>{
  if(values!==null)supplied=values;
  const raw=supplied??[...(source?field.ownerDocument.getElementById(source)?.options||[]:[])].map(o=>o.value);
  const options=[...new Set(raw.map(x=>String(x?.value??x??'')).filter(Boolean))].map(value=>({value,label:value}));
  if(!input.required)options.unshift({value:'',label:'ไม่ระบุ'});
  binding.setOptions(options,input.value,true);
 };
 input.addEventListener('input',()=>sync());input.addEventListener('change',()=>sync());sync();
 return Object.assign(sync,{widget,focus:()=>widget.querySelector('.pn-smart-choice-trigger')?.focus(),dispose:binding.dispose});
}
// The scoped export DTO has no full work-code registry; use the same bundled code catalogue in every P.3-01 view.
export function p301ProvinceCode(value,workCodePath){
 if(typeof value!=='string'||!/^\d{5}$/.test(value))return '';
 const {node}=workCodePath(value);
 return node&&node.kind!=='project'&&!node.id.endsWith('-admin')?value:'';
}
export function bindP301ProvinceCode(form,rows,refresh){
 const input=form.elements.workCodeOverride;if(!input)return;
 bindSmartChoice(form,'p301-work-code',input).setOptions([{value:'',label:'ยังไม่ได้เลือกรหัส'},...rows.map(row=>({value:row.code,label:row.code+' · '+row.name}))]);
 input.addEventListener('change',refresh);
}

export function refreshP301ManualCode(form,previous,next){
 for(const key of ['featureLabel','assetCategory','recognitionOverride','usefulLifeYears','depreciationRate']){
  const field=form.elements[key],from=key==='recognitionOverride'?previous.recognitionType:previous[key],to=key==='recognitionOverride'?next.recognitionType:next[key];
  if(String(from??'')===field.value)field.value=String(to??'');
 }
 form.elements.variant.replaceChildren(new Option(next.variantSelectionRequired?'เลือกลักษณะย่อยก่อนยืนยัน':'กำหนดเอง / คงค่าปัจจุบัน',''),...next.variants.map((v,i)=>new Option((v.label||v.feature)+' · '+v.usefulLifeYears+' ปี / '+v.rate+'%',String(i))));if(next.variantSelectionRequired&&next.depreciationCode!==previous.depreciationCode){form.elements.featureLabel.value='';form.elements.usefulLifeYears.value='0';form.elements.depreciationRate.value='0';form.elements.variant.value='';}else if(next.selectedVariantIndex>=0)form.elements.variant.value=String(next.selectedVariantIndex);
 form.elements.confirmed.checked=false;
}

export function p301MatchesFilteredRecord({r,data},{p301Filter,p301Query,advancedFilterMatch,p301WorkflowStatus}){
 return advancedFilterMatch({r,data})&&(p301Filter==='all'||p301WorkflowStatus(data)===p301Filter)
  &&(!p301Query||[r.contract,r.title,r.workCode,r.funding==='PROVINCE'?data.workCode:'',data.contractorName].join(' ').toLowerCase().includes(p301Query.toLowerCase()));
}
