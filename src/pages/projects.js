// Page module: /projects (/pn-weekly/projects)
export const createProjectsPage = getBindings => ctx => {
 const { esc } = getBindings();
 const {
  state, query, header, periodBar, registryVisibleRecords,
  registrySummary, registryTable, fileOperationsMenu, importResultCard, sharedFilterSection, sharedRegistryRows
 } = ctx;
 const rows = registryVisibleRecords();
 return header('ทะเบียนสัญญา', 'บริหารทะเบียนสัญญา วงเงิน และสถานะการดำเนินงาน', `${fileOperationsMenu('registry')}<button class="btn primary" data-action="new-project" data-ref-visible="true">＋ เพิ่มสัญญา</button>`)
  + importResultCard(state, 'contractRegistry')
  + `<div class="registry-ribbon-host">${periodBar(false)}${registrySummary(sharedRegistryRows(rows))}</div>`
  + sharedFilterSection()
  + `<div class="card registry-panel-shell"><div class="registry-control-tools"><input id="registry-search" class="search" aria-label="ค้นหาทะเบียน" placeholder="ค้นหา ID Code เลขสัญญา ชื่องาน ผู้รับจ้าง (กด /)" value="${esc(query)}"><div id="registry-control-tools"></div></div>${registryTable(rows)}</div>`;
};
