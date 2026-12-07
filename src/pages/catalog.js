// Page module: /catalog (/pn-weekly/catalog)
PN_PAGES.catalog = ctx => {
 const { state, header, catalogManager } = ctx;
 const summaryMetrics = renderReferenceMetrics(selectCatalogReferenceMetrics(state), 'catalog');
 return header('ข้อมูลพื้นฐาน', '') + summaryMetrics + catalogManager.html();
};
