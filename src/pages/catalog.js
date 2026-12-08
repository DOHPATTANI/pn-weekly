// Page module: /catalog (/pn-weekly/catalog)
PN_PAGES.catalog = ctx => {
 const { header, catalogManager } = ctx;
 return header('ข้อมูลพื้นฐานและมาตรฐานอ้างอิง', 'จัดการข้อมูลพื้นฐานและมาตรฐานอ้างอิง', '') + catalogManager.html();
};
