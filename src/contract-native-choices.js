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
 field.hidden=true;sync();
 if(hadFocus&&!trigger.disabled)trigger.focus({preventScroll:true});
 return Object.assign(sync,{dispose:binding.dispose});
}
export function mountContractNativeChoices(form,owner){
 const choices=contractNativeOwners[owner].map(([selector,key,label])=>mountNativeSmartChoice(form.querySelector(selector),'contract-native-'+key,label));
 return ()=>choices.forEach(sync=>sync?.());
}
