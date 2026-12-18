export function bindRegistryWorkCode(form,state,nodes){
 const input=form.querySelector('#registry-work-code-search'),value=form.elements.workCode,list=form.querySelector('#registry-work-code-list'),clear=form.querySelector('#registry-work-code-clear'),status=form.querySelector('#registry-work-code-status');
 const rows=new Map(nodes.map(n=>[n.code,{code:n.code,name:n.name,names:[]}]));
 for(const code of state.workCodes.filter(x=>!x.archived&&!x.deletedAt&&x.name)){
  const linked=state.workNames.filter(x=>!x.archived&&!x.deletedAt&&x.codeIds?.includes(code.id)).map(x=>x.name).filter(Boolean);
  const option=rows.get(code.name)||{code:code.name,name:linked[0]||'',names:[]};
  option.names.push(...linked);rows.set(code.name,option);
 }
 let matches=[],active=-1;
 const label=code=>{const name=rows.get(code)?.name;return name?code+' · '+name:code;};
 const close=()=>{list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1;input.value=label(value.value);};
 const show=()=>{
  const query=(input.value===label(value.value)?'':input.value.trim()).toLocaleLowerCase('th');
  matches=[...rows.values()].filter(x=>[x.code,x.name,...x.names].some(s=>s.toLocaleLowerCase('th').includes(query)));
  active=-1;list.replaceChildren(...matches.map((row,i)=>{
   const b=document.createElement('button');b.type='button';b.tabIndex=-1;b.id='registry-work-code-option-'+i;b.dataset.workCodeIndex=String(i);
   b.setAttribute('role','option');b.setAttribute('aria-selected',String(row.code===value.value));b.textContent=label(row.code);return b;
  }));
  list.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
  status.textContent=matches.length?matches.length+' รายการ':'ไม่พบรหัสงานหรือชื่องาน';
 };
 const select=code=>{
  if(value.value!==code){value.value=code;value.dispatchEvent(new Event('change',{bubbles:true}));}
  input.focus();close();status.textContent=code?'เลือก '+label(code):'ล้างรหัสงานแล้ว';
 };
 input.addEventListener('focus',()=>{input.select();show();});
 input.addEventListener('click',()=>{if(list.hidden)show();});
 input.addEventListener('input',show);
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!list.hidden){event.preventDefault();event.stopPropagation();close();return;}
  if(event.key==='Tab'){close();return;}
  if(event.key==='Enter'&&!list.hidden){event.preventDefault();if(matches[active])select(matches[active].code);return;}
  if(!['ArrowDown','ArrowUp'].includes(event.key))return;
  event.preventDefault();if(list.hidden)show();if(!matches.length)return;
  active=active<0?(event.key==='ArrowDown'?0:matches.length-1):(active+(event.key==='ArrowDown'?1:matches.length-1))%matches.length;
  for(const [i,b] of Array.from(list.children).entries())b.setAttribute('aria-selected',String(i===active));
  input.setAttribute('aria-activedescendant',list.children[active].id);list.children[active].scrollIntoView({block:'nearest'});
 });
 const picker=input.closest('.contractor-choice');
 list.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse')event.preventDefault();});
 list.addEventListener('click',event=>{const row=matches[Number(event.target.closest('[data-work-code-index]')?.dataset.workCodeIndex)];if(row)select(row.code);});
 picker.addEventListener('focusout',event=>{if(event.relatedTarget&&!picker.contains(event.relatedTarget))close();});
 form.addEventListener('click',event=>{if(!picker.contains(event.target)&&!list.hidden)close();});
 clear.addEventListener('click',()=>select(''));
 value.addEventListener('change',close);
 close();
}
