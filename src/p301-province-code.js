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
