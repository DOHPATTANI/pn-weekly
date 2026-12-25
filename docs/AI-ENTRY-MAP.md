# PLANNET DOH — AI Entry Map (v27.4)

> **กฎประหยัด Token:** ก่อนเปิดอ่านโค้ดทั้งโปรเจกต์ ให้ตรวจตารางนี้เพื่อระบุเฉพาะไฟล์หน้า, โมดูลกลาง, CSS และคำสั่งทดสอบที่ตรงจุดเท่านั้น  
> แก้ไขเฉพาะไฟล์ใน `src/` (หรือ PWA/routing root files) แล้วรัน `node tools.mjs source` เพื่อสร้าง `app.js` และ `styles.css` เสมอ

---

## 1. แผนที่ URL Path → หน้า → โมดูล → Test

| เมนู | View Key | URL Path (GitHub Pages / Local) | Page Module (`src/pages/`) | Shared Core & CSS ที่เกี่ยวข้อง | Targeted Tests |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ภาพรวมโครงการ** | `dashboard` | `/pn-weekly/dashboard`<br>`/dashboard` หรือ `/` | `src/pages/dashboard.js` | `src/dashboard-selectors.js`, `src/reference-layout.js`, `src/operations.js`, `src/reference-shell.css` | `node --test tests/dashboard-contract.mjs` |
| **อัปเดตรายสัปดาห์** | `weekly` | `/pn-weekly/weekly`<br>`/weekly` | `src/pages/weekly.js` | `src/operations.js` (`saveAllWeeklyDrafts`, `bindArchiveRowDelete`), `src/data-rules.js`, `src/weekly-revalidation.js` (conditional screen read), `src/registry-dialogs.js`, `src/reference-layout.js`, `src/reference-shell.css` | `node --test tests/weekly-batch-preserve-drafts.test.mjs tests/weekly-revalidation.test.mjs tests/archive-row-removal-postgres.mjs` + `npm test` + `node tests/ui-layout-contract.mjs` |
| **ทะเบียนสัญญา** | `projects` | `/pn-weekly/projects`<br>`/projects` | `src/pages/projects.js` | `src/registry-dialogs.js`, `src/local-storage.js`, `src/highway-rules.js`, `src/highway-selectors.js`, `src/registry-import.js`, `src/dashboard-selectors.js`, `src/reference-shell.css` | `npm test` + `node --test tests/highway-rules.test.mjs tests/dashboard-contract.mjs` |
| **ทะเบียนคุมทรัพย์สิน (พ.3-01)** | `p301` | `/pn-weekly/p301`<br>`/p301` | `src/pages/p301.js` | `src/data-rules.js`, `src/dashboard-selectors.js`, `src/reference-layout.js`, `src/reference-shell.css` | `node tests/p301-export-dto.mjs` |
| **ประวัติทรัพย์สินสายทาง** | `assetHistory` | `/pn-weekly/asset-history`<br>`/asset-history` | `src/pages/asset-history.js` | `src/dashboard-selectors.js`, `src/highway-selectors.js` (`selectAssetHighwayContext`), `src/data-rules.js` (Surface Ledger / `parseRoadNetCSV`), `src/operations.js` (`openSurfaceLedgerModal`, `[data-jump-highways]`), `src/reference-shell.css` | `npm test && node --test tests/highway-rules.test.mjs tests/dashboard-contract.mjs && npm run qa` |
| **ทะเบียนทางหลวง (ระยะที่ 1–3 & นำเข้าไฟล์จริง)** | `highways` | `/pn-weekly/highways`<br>`/highways` | `src/pages/highways.js` | `src/highway-rules.js`, `src/highway-import.js` (`parseRegistryCsv`, `parseShapefileZip`, `mergeRegistrySources`), `src/highway-selectors.js`, `src/highway-map.js`, `src/pavement-report-model.js`, `src/pavement-roadnet-workbook.js`, `src/pavement-general-workbook.js`, `src/pavement-report-renderer.js`, `src/highway-controller.js`, `src/cloud-client.js` (`pn2_highway_*`), `src/operations.js`, `src/reference-shell.css`, `src/highways-ui.css` | `node --test tests/highway-rules.test.mjs tests/highway-import.test.mjs tests/pavement-report.test.mjs && node tools.mjs verify-schema` + `tests/visual/highway-browse-table-scroll.spec.ts` (layout) |
| **คลังรายงาน** | `reports` | `/pn-weekly/reports`<br>`/reports` | `src/pages/reports.js` | `src/executive-reports.js`, `src/image-export.js`, `src/dashboard-selectors.js` | `npm test` + `npm run qa:audit` |
| **ข้อมูลพื้นฐาน** | `catalog` | `/pn-weekly/catalog`<br>`/catalog` | `src/pages/catalog.js` | `src/master-data.js`, `src/linked-masters.js`, `src/highway-selectors.js` (`selectSyncedRoadCatalogRows`), `src/highway-rules.js`, `src/dashboard-selectors.js` | `npm test` + `node --test tests/highway-rules.test.mjs tests/dashboard-contract.mjs` + `npm run qa:audit` |
| **ประวัติการเปลี่ยนแปลง** | `audit` | `/pn-weekly/audit`<br>`/audit` | `src/pages/audit.js` | `src/cloud-client.js`, `src/registry-import.js`, `src/dashboard-selectors.js` | `npm run qa:audit` |
| **ตั้งค่าระบบ** | `settings` | `/pn-weekly/settings`<br>`/settings` | `src/pages/settings.js` | `src/local-storage.js`, `src/cloud-client.js`, `src/reference-shell.css` | `npm run qa:audit` (Theme check) |
| **ตรวจข้อมูล** | `quality` | `/pn-weekly/quality`<br>`/quality` | `src/pages/quality.js` | `src/data-rules.js`, `src/linked-masters.js`, `src/dashboard-selectors.js` | `npm run qa:audit` |

---

## 2. โมดูลกลาง, PWA & Mobile-First App Shell

| ส่วนงาน | ไฟล์เจ้าของ (Owner Files) | หน้าที่หลัก | คำสั่งตรวจสอบ |
| :--- | :--- | :--- | :--- |
| **Path URL Router & 404** | `src/router.js`, `404.html`, `index.html`, `tools.mjs` | `pushState`/`popstate`, Base Path (`/pn-weekly` vs `/`), SPA 404 Fallback | `node --test tests/dashboard-contract.mjs` |
| **Installable PWA Manifest & Icons** | `manifest.webmanifest`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png`, `index.html` | `display: "standalone"`, `start_url: "./dashboard"`, iOS meta tags | `npm run build && npm run qa` |
| **Offline App Shell & Outbox Sync** | `src/registry-dialogs.js` (Service Worker block), `src/local-storage.js` | Cache App Shell + Subpath navigation fallback + IndexedDB outbox sync | `npm run qa` (Offline check) |
| **Mobile Bottom Dock (`<= 640px`)** | `index.html` (`#mobile-bottom-nav`), `src/reference-shell.css`, `src/operations.js` | เมนูล่าง 5 ปุ่ม (`48px+`, `safe-area-inset-bottom`), mobile input `16px+` | `npm run qa` (640px & 375px touch check) |
| **Pure Business & View Selectors** | `src/dashboard-selectors.js`, `src/data-rules.js` | คำนวณ KPI, สถานะ 5 ขั้น, Surface Ledger (`resolveAssetSurfaceSegments`, `parseRoadNetCSV`) จากข้อมูลจริง 100% | `npm test && node --test tests/dashboard-contract.mjs` |
| **Design Tokens, Themes & Surfaces** | `src/theme-tokens.css`, `src/ui-surfaces.css`, `src/theme-system.js`, `src/reference-shell.css` | CSS Tokens (`:root`), 3 ธีม × light/dark/system, unified surface ladder, 4px spacing & z-index tokens | `npm run qa:audit` / `node tests/sidebar-interactions.mjs` |
| **เอกสารพิมพ์ราชการ (ห้ามแตะ)** | `.main-report`, `.p301-accessible` (`src/cascade-00..05.css`) | รูปแบบเอกสารทางการ P.3-01 และ Executive PDF/Excel | `node tests/p301-export-dto.mjs` |

---

## 3. Workflow เร็วสำหรับ AI

1. เปิด `docs/AI-ENTRY-MAP.md` นี้เพื่อหาไฟล์เป้าหมายของงาน
2. ใช้ [pn-source-locator](../.agents/skills/pn-source-locator/SKILL.md) กับ View Key และคำค้นจริง หรืออ่านเฉพาะช่วงบรรทัดที่ต้องแก้ (ไม่โหลดไฟล์ที่ไม่เกี่ยวข้องหรือข้อมูลพิมพ์ราชการเดิม)
3. หลังแก้ `src/*` รัน `node tools.mjs source` แล้วรัน targeted test ก่อนจบด้วย `npm test && npm run qa:audit && npm run qa && npm run build`

Shared contract filter scope (overview, weekly, contract register): `src/contract-filters.js`, `src/dashboard-selectors.js`, `src/contract-filters.css`. Tests: `node tests/contract-filters.test.mjs` and `npm run qa:audit`. No SQL migrations.
