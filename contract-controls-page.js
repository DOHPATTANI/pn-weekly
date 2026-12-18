export function smartChoiceField(label,id,name,value,extra='',attrs=''){
 return `<div class="field pn-smart-choice ${extra}"><label for="${id}-search">${label}</label><div class="pn-smart-choice-input"><input id="${id}-search" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" autocomplete="off" placeholder="ค้นหา"><button type="button" aria-label="ล้างคำค้น" hidden>×</button></div><input type="hidden" name="${name}" ${attrs} value="${String(value||'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')}"><div id="${id}-popup" class="pn-smart-choice-popup" popover="manual" hidden><div id="${id}-list" role="listbox" aria-label="${label}"></div><span id="${id}-status" role="status"></span></div></div>`;
}
export function bindSmartChoice(form,id,value){
 const input=form.querySelector('#'+id+'-search'),picker=input.closest('.pn-smart-choice'),clear=picker.querySelector('button'),popup=form.querySelector('#'+id+'-popup'),list=form.querySelector('#'+id+'-list'),status=form.querySelector('#'+id+'-status');
 let rows=[],matches=[],active=-1,open=false;
 const selected=()=>value.value&&(rows.find(row=>row.value===value.value)?.label||value.value);
 const place=()=>{
  if(!picker.isConnected||!open)return;
  const r=input.parentElement.getBoundingClientRect(),v=window.visualViewport,dialog=picker.closest('dialog')?.getBoundingClientRect(),top=v?.offsetTop||0,left=v?.offsetLeft||0,bottom=top+(v?.height||innerHeight),right=left+(v?.width||innerWidth),minX=Math.max(left+8,(dialog?.left??left)+8),maxX=Math.min(right-8,(dialog?.right??right)-8),below=bottom-r.bottom-10,above=r.top-top-10;
  const flip=below<Math.min(popup.scrollHeight,168)&&above>below,width=Math.min(Math.max(r.width,245),maxX-minX);
  Object.assign(popup.style,{top:flip?'auto':Math.max(top+4,r.bottom+4)+'px',bottom:flip?innerHeight-r.top+4+'px':'auto',left:Math.max(minX,Math.min(r.left,maxX-width))+'px',width:width+'px',maxHeight:Math.max(44,Math.min(276,flip?above:below))+'px'});
 };
 const close=()=>{
  if(open){popup.hidePopover?.();popup.hidden=true;open=false;picker.removeEventListener('focusout',blur);document.removeEventListener('pointerdown',dismiss,true);window.removeEventListener('scroll',place,true);window.removeEventListener('resize',place);window.visualViewport?.removeEventListener('resize',place);window.visualViewport?.removeEventListener('scroll',place);}
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');input.value=selected();clear.hidden=true;active=-1;
 };
 const dismiss=event=>{if(!picker.contains(event.target))close();};
 const blur=event=>{if(event.relatedTarget&&!picker.contains(event.relatedTarget))close();};
 const update=()=>{
  const query=input.value.trim().normalize('NFC').toLocaleLowerCase('th');
  clear.hidden=!query;active=-1;input.removeAttribute('aria-activedescendant');
  matches=rows.filter(row=>[row.value,row.label,...(row.aliases||[])].some(x=>x.normalize('NFC').toLocaleLowerCase('th').includes(query)));
  list.replaceChildren(...matches.map((row,i)=>{
   const b=document.createElement('div');b.id=id+'-option-'+i;b.dataset.choiceIndex=String(i);b.setAttribute('role','option');b.setAttribute('aria-selected',String(row.value===value.value));b.textContent=row.label;return b;
  }));
  status.textContent=matches.length?'':'ไม่พบรายการ';place();
 };
 const show=(reset=true)=>{
  if(open)return;if(reset)input.value='';popup.hidden=false;popup.showPopover?.();open=true;input.setAttribute('aria-expanded','true');picker.addEventListener('focusout',blur);document.addEventListener('pointerdown',dismiss,true);window.addEventListener('scroll',place,true);window.addEventListener('resize',place);window.visualViewport?.addEventListener('resize',place);window.visualViewport?.addEventListener('scroll',place);update();
 };
 const choose=row=>{input.focus({preventScroll:true});if(value.value!==row.value){value.value=row.value;value.dispatchEvent(new Event('change',{bubbles:true}));}close();};
 input.addEventListener('focus',()=>input.select());
 input.addEventListener('click',()=>show());
 input.addEventListener('input',()=>{if(open)update();else show(false);});
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close();return;}
  if(event.key==='Tab'){close();return;}
  if(event.key==='Enter'){event.preventDefault();if(!open)show();else if(matches[active])choose(matches[active]);return;}
  if(!['ArrowDown','ArrowUp'].includes(event.key))return;
  event.preventDefault();show();if(!matches.length)return;
  active=active<0?(event.key==='ArrowDown'?0:matches.length-1):(active+(event.key==='ArrowDown'?1:matches.length-1))%matches.length;
  for(const el of list.children)el.toggleAttribute('data-active',el===list.children[active]);
  const target=list.children[active];input.setAttribute('aria-activedescendant',target.id);
  if(target.offsetTop<popup.scrollTop)popup.scrollTop=target.offsetTop;
  else if(target.offsetTop+target.offsetHeight>popup.scrollTop+popup.clientHeight)popup.scrollTop=target.offsetTop+target.offsetHeight-popup.clientHeight;
 });
 const rowFor=target=>matches[Number(target.closest('[data-choice-index]')?.dataset.choiceIndex)];
 let tap;
 popup.addEventListener('pointerdown',event=>{const row=rowFor(event.target);if(!row)return;if(event.pointerType==='mouse')event.preventDefault();else tap={row,id:event.pointerId,x:event.clientX,y:event.clientY};});
 popup.addEventListener('pointercancel',()=>{tap=null;});
 popup.addEventListener('pointerup',event=>{const start=tap;tap=null;if(start?.id===event.pointerId&&start.row===rowFor(event.target)&&Math.hypot(event.clientX-start.x,event.clientY-start.y)<8)choose(start.row);});
 popup.addEventListener('click',event=>{const row=rowFor(event.target);if(open&&row)choose(row);});
 clear.tabIndex=-1;clear.addEventListener('pointerdown',event=>event.preventDefault());clear.addEventListener('click',()=>{input.focus({preventScroll:true});input.value='';update();});
 value.addEventListener('change',close);form.closest('dialog')?.addEventListener('close',close,{once:true});
 return {setOptions(options,selection=value.value){rows=options;value.value=selection;close();}};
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
