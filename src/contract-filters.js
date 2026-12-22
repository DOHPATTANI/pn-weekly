/** Shared read-only contract facets for overview, weekly reports and registry. */
export const CONTRACT_VIEWS=Object.freeze(['dashboard','weekly','projects']);
export const contractFilterDefaults=()=>({budget:'',plan:'',workCode:'',route:'',contractor:'',supervisor:'',category:'',status:'all',query:'',endFrom:'',endTo:'',nearDue:''});
const contractFacet_clean=value=>String(value??'').trim();
const contractFacet_lower=value=>contractFacet_clean(value).toLocaleLowerCase('th');
// Route numbers are identifiers, not quantities; keep their registered leading zeros.
const contractFacet_normRoute=contractFacet_clean;
const contractFacet_normSection=value=>/^\d+$/.test(contractFacet_clean(value))?contractFacet_clean(value).padStart(4,'0'):contractFacet_clean(value);
const contractFacet_NO_VALUE='__not_recorded__';
const contractFacet_pair=(id,label=id)=>({value:id,label});
const contractFacet_distinct=list=>[...new Map(list.filter(x=>x.value).map(x=>[x.value,x])).values()].sort((a,b)=>a.label.localeCompare(b.label,'th',{numeric:true}));
/** All entry/status timestamps are supplied by the view; the mapping remains identical. */
export function createContractFilterIndex({registry=[],workCodes=[],supervisors=[],contractors=[],stage=()=>'',deadline=()=>'',daysUntil=()=>NaN}={}){
 const byId=new Map();
 for(const r of registry){if(r.id)byId.set(r.id,r);if(r.projectId)byId.set(r.projectId,r);}
 const codesById=new Map(workCodes.map(c=>[c.id,c]));
 const codes=new Map(workCodes.map(c=>[contractFacet_clean(c.codeNumber||c.name),c]));
 const people=new Map(supervisors.map(p=>[p.id,p.name]));
 const firms=new Map(contractors.map(p=>[p.id,p.name]));
 function profile(row){
  const p=row.p||row.r||row,r=row.r||byId.get(p.registryId)||byId.get(p.id)||p;
  const registered=contractFacet_clean(r.workCode||p.workCode), master=codesById.get(r.workCodeId||p.workCodeId)||(registered?codes.get(registered):null);
  const code=contractFacet_clean(master?.codeNumber||master?.name||registered);
  let plan='', planLabel='';
  if(master){
   let node=master;const seen=new Set();
   while(node?.parentCode&&!seen.has(node)){seen.add(node);node=codes.get(contractFacet_clean(node.parentCode));}
   if(node){plan=contractFacet_clean(node.codeNumber||node.name);planLabel=contractFacet_clean(node.officialName||node.label||plan);}
  }
  const routes=(r.segments||p.segments||[]).map(s=>{const route=contractFacet_normRoute(s.routeNumber),section=contractFacet_normSection(s.controlSection);return {route,section,key:route?route+(section?'/'+section:''):'',title:s.sectionName};}).filter(x=>x.key);
  const firm=contractFacet_clean(r.contractorId||p.contractorId||r.contractorName||r.contractorRaw||p.contractor);
  const firmLabel=contractFacet_clean(firms.get(firm)||r.contractorName||r.contractorRaw||p.contractor||firm);
  const ids=r.supervisorIds?.length?r.supervisorIds:[r.supervisorId||p.supervisorId].filter(Boolean);
  const personnel=ids.map(id=>contractFacet_pair(id,people.get(id)||(id===(r.supervisorId||p.supervisorId)?r.supervisor||p.supervisor:'')||id));
  if(!personnel.length&&(p.supervisor||r.supervisor)){const name=contractFacet_clean(p.supervisor||r.supervisor);personnel.push(contractFacet_pair(name));}
  return {budget:contractFacet_clean(r.budgetAccount||p.budgetAccount),plan,planLabel,code,codeRef:r.workCodeId||p.workCodeId,masterCode:master?.code,codeLabel:contractFacet_clean(master?.officialName||''),routes,firm,firmLabel,personnel,category:contractFacet_clean(p.workTypeId||r.workTypeId),p,r};
 }
 function matches(row,f={}){
  const x=profile(row),{p,r}=x;
  if(f.budget&&(x.budget||contractFacet_NO_VALUE)!==f.budget)return false;
  if(f.plan&&(x.plan||contractFacet_NO_VALUE)!==f.plan)return false;
  if(f.workCode&&x.code!==f.workCode)return false;
  if(f.route&&!x.routes.some(y=>f.route.includes('/')?y.key===f.route:y.route===contractFacet_normRoute(f.route)))return false;
  if(f.contractor&&x.firm!==f.contractor)return false;
  if(f.supervisor&&!x.personnel.some(y=>y.value===f.supervisor||y.label===f.supervisor))return false;
  if(f.category&&(f.category==='__none__'?Boolean(x.category):x.category!==f.category))return false;
  if(f.status&&f.status!=='all'&&stage(row)!==f.status)return false;
  if(f.endFrom||f.endTo||f.nearDue){const end=deadline(row);if(!end||(f.endFrom&&end<f.endFrom)||(f.endTo&&end>f.endTo))return false;if(f.nearDue){const remaining=daysUntil(end),limit=Number(f.nearDue);if(!(stage(row)==='ongoing'&&remaining>=0&&remaining<=limit))return false;}}
  const q=contractFacet_lower(f.query);
  return !q||contractFacet_lower([p.contract,p.title,p.id,r.sourceId,x.firmLabel,x.budget,x.planLabel,x.code,x.codeRef,x.masterCode,x.codeLabel,...x.personnel.map(y=>y.label),...x.routes.flatMap(y=>[y.route,y.section,y.title])].join(' ')).includes(q);
 }
 function options(rows,plan=''){
  const profiles=rows.map(profile);
  return {
   budget:contractFacet_distinct(profiles.map(x=>contractFacet_pair(x.budget||contractFacet_NO_VALUE,x.budget||'ยังไม่ระบุบัญชีงบประมาณ'))),
   plan:contractFacet_distinct(profiles.map(x=>contractFacet_pair(x.plan||contractFacet_NO_VALUE,x.plan?x.plan+' · '+x.planLabel:'ยังไม่ระบุหมวดแผนงาน'))),
   workCode:contractFacet_distinct(profiles.filter(x=>!plan||(x.plan||contractFacet_NO_VALUE)===plan).map(x=>contractFacet_pair(x.code,[x.code,x.codeLabel].filter(Boolean).join(' · ')))),
   route:contractFacet_distinct(profiles.flatMap(x=>x.routes.map(y=>contractFacet_pair(y.key,'ทล. '+y.route+(y.section?' · ตอน '+y.section:''))))),
   contractor:contractFacet_distinct(profiles.map(x=>contractFacet_pair(x.firm,x.firmLabel))),
   supervisor:contractFacet_distinct(profiles.flatMap(x=>x.personnel))
  };
 }
 return Object.freeze({matches,options,profile});
}
