// Page module: /catalog (/pn-weekly/catalog)
export const createCatalogPage = () => ctx => {
 const { header, catalogManager } = ctx;
 return header('ข้อมูลพื้นฐานและมาตรฐานอ้างอิง', 'จัดการข้อมูลพื้นฐานและมาตรฐานอ้างอิง', '') + catalogManager.html();
};

/** Catalog-specific structured facet policy; intentionally outside app entry. */
export function catalogFacetOptions(s,tab,roads=[]){
  const opts=(values)=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th')).map(value=>({value,label:value}));
  const pair=[{value:'linked',label:'จับคู่แล้ว'},{value:'unlinked',label:'ยังไม่จับคู่'}];
  if(tab==='contractors')return [['review','สถานะตรวจชื่อ',[{value:'review',label:'รอตรวจชื่อ'},{value:'verified',label:'ตรวจชื่อแล้ว'}]],['contact','ข้อมูลติดต่อ',[{value:'has',label:'มีข้อมูลติดต่อ'},{value:'missing',label:'ไม่มีข้อมูลติดต่อ'}]]];
  if(tab==='supervisors')return [['position','ตำแหน่งปัจจุบัน',[...opts(s.supervisors.map(x=>x.position)),{value:'__none',label:'ยังไม่ระบุตำแหน่ง'}]]];
  if(tab==='workTypes')return [['linked','การเชื่อมชื่องาน',pair]];
  if(tab==='workNames')return [['type','ประเภทงาน',[...s.workTypes.map(x=>({value:x.id,label:x.name})),{value:'__none',label:'ยังไม่ระบุประเภทงาน'}]],['linked','การจับคู่รหัสงาน',pair]];
  if(tab==='budgetAccounts')return [['linked','การเชื่อมรหัสงาน',pair]];
  if(tab==='roadSections')return [['route','ทางหลวง',opts(roads.map(x=>x.routeNumber))]];
  return [];
 };
export function catalogFacetMatch(s,x,tab,facet,linkedBudgets){
  if(tab==='contractors'){if(facet.review&&Boolean(x.needsNameReview)!==(facet.review==='review'))return false;if(facet.contact&&Boolean(x.address||x.phone)!==(facet.contact==='has'))return false;}
  if(tab==='supervisors'&&facet.position&&(x.position||'__none')!==facet.position)return false;
  if(tab==='workNames'&&facet.type&&(x.typeId||'__none')!==facet.type)return false;
  if(tab==='roadSections'&&facet.route&&x.routeNumber!==facet.route)return false;
  if(facet.linked){const linked=tab==='workTypes'?s.workNames.some(w=>w.typeId===x.id):tab==='workNames'?(x.codeIds||[]).some(id=>s.workCodes.some(c=>c.id===id)):tab==='budgetAccounts'?linkedBudgets?.has(x.id):false;if(linked!==(facet.linked==='linked'))return false;}
  return true;
 };
