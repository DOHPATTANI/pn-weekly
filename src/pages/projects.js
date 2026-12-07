// Page module: /projects (/pn-weekly/projects)
PN_PAGES.projects = ctx => {
 const {
  state, query, header, periodBar, registryVisibleRecords,
  registrySummary, registryTable, fileOperationsMenu, importResultCard
 } = ctx;
 const rows = registryVisibleRecords();
 const budgetStrip = renderScopeBudgetStrip(selectScopeBudgetSummary(state, rows, []));
 return header('ทะเบียนสัญญา', 'ข้อมูลสัญญากลางสำหรับรายงานของแต่ละกลุ่มงบและปีงบประมาณ', `${fileOperationsMenu('registry')}<button class="btn primary" data-action="new-project">＋ เพิ่มสัญญา</button>`)
  + importResultCard(state, 'contractRegistry')
  + budgetStrip
  + `<div class="card registry-controls">${periodBar(false)}${registrySummary(rows)}<div class="registry-control-tools"><input id="registry-search" class="search" aria-label="ค้นหาทะเบียน" placeholder="ค้นหา ID Code เลขสัญญา ชื่องาน ผู้รับจ้าง" value="${esc(query)}"><div id="registry-control-tools"></div></div></div>`
  + registryTable(rows);
};
