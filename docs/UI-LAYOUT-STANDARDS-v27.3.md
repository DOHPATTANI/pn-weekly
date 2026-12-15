# PLANNET DOH — Global UI Layout Standards (v27.4)

สถานะ: มาตรฐานกลางสำหรับหน้าปฏิบัติการและ Dashboard (อัปเดตให้ตรงตาม `DESIGN.md` v27.4 และ `src/theme-tokens.css` / `src/ui-surfaces.css`)

## ขอบเขตและเจ้าของ

มาตรฐานนี้ใช้กับหน้า Dashboard, อัปเดตรายสัปดาห์, ทะเบียนสัญญา, ทะเบียนคุมทรัพย์สิน, ข้อมูลพื้นฐาน, คลังรายงาน, ตรวจสอบ, ประวัติ และตั้งค่าระบบ โดยใช้ Vanilla JS และ **CSS Design Tokens ใน `src/theme-tokens.css` + Surface Ladder ใน `src/ui-surfaces.css` / `src/reference-shell.css`** เป็นแหล่งความจริงเดียว (ห้ามใช้สี literal หรือ spacing นอก token เพื่อให้ `sloplint` อยู่ที่ `0 FAIL / 0 REFLEX`)

Surface hierarchy ใช้ลำดับ `--bg-page` → `--bg-surface` → `--bg-elevated` ขอบ hairline (`--border` / `--border-control`) รัศมี `--radius-sm` / `--radius-md` (`8px` / `12px`) และ **ห้ามซ้อน `.card .card`** (ตารางภายใน card/panel เดี่ยวต้องถอดกรอบนอกซ้ำซ้อนออก)

ห้ามใช้มาตรฐานนี้เปลี่ยน `.main-report` หรือ `.p301-accessible` และห้ามให้ UI renderer คำนวณข้อมูลธุรกิจเอง ตัวเลขและรายการต้องมาจาก View Model ที่สร้างใน `src/dashboard-selectors.js` หรือ selector/service canonical ของหน้านั้น

## Layout blueprint

```html
<main class="page-shell" data-page="..."><header class="page-header">
  <div class="page-heading"><nav class="breadcrumb">...</nav><h1 class="ptitle">ชื่อหน้า</h1></div>
  <div class="page-actions"><div class="toolbar-secondary">...</div>
    <button class="btn primary" data-action="primary-action">ปุ่มหลัก</button>
  </div>
</header><section class="page-filter-bar">...
</section><section class="page-summary">...</section><section class="page-content">...</section></main>
```

หน้าที่มี shell เดิมสามารถใช้ `operational-dock`, `page-primary-actions`, `period-bar`, `advanced-filter-menu` และ `table-density` เป็น canonical owners ได้ ไม่สร้าง toolbar หน้าจอใหม่ซ้ำ

## Action toolbar

- Primary action อยู่ด้านขวาบนและมีชื่อกริยาที่ชัดเจน
- Secondary actions อยู่ในแถบเดียวกันหรือเมนู “เครื่องมือเพิ่มเติม”
- ระหว่าง async action ให้คงขนาดปุ่มเดิมและตั้ง `data-loading="true"` กับ `aria-busy="true"`
- ปุ่ม icon-only ต้องมี `aria-label`, focus state และ target อย่างน้อย 44px
- การจัดการแถวและการลบจะแสดงเมื่อเข้าโหมดจัดการ ไม่แสดงตลอดเวลา

## Filter and search

- Filter หลักเรียงตามขอบเขตข้อมูล: กลุ่มงบ → ปี → สัปดาห์/ประเภท → สถานะ
- Search อยู่ใน toolbar เดียวกันหรือเหนือหัวตาราง พร้อมปุ่มล้างค่า
- Filter รองอยู่ใน `details.advanced-filter-menu` และแสดงค่าที่ใช้งานเป็น chips
- Search เป็น local View Model filtering; ไม่เขียนฐานข้อมูล และ reset/clamp pagination เมื่อเงื่อนไขเปลี่ยน
- บนมือถือให้เรียงเป็นสองแถวหรือ disclosure โดยไม่สร้างแผงแนวตั้งยาวด้านข้าง

## Overlay and z-index

ใช้ CSS custom properties ใน `src/theme-tokens.css` ทั้งระบบ ห้ามใช้ตัวเลขสุ่ม:

| Layer | Token | Value |
|---|---|---:|
| Base | `--z-base` | 0 |
| Pinned table cells | `--z-table-pin` | 2 |
| Pinned table headers | `--z-table-head-pin` | 3 |
| Tooltip | `--z-tooltip` | 30 |
| Scope bar | `--z-scope` | 60 |
| Topbar | `--z-topbar` | 75 |
| Sticky toolbar | `--z-sticky` | 80 |
| Sidebar / Dropdown | `--z-sidebar`, `--z-dropdown` | 100 |
| Submenu | `--z-dropdown-submenu` | 120 |
| Popover/tooltip | `--z-popover` | 130 |
| Navigation | `--z-navigation` | 300 |
| Modal backdrop | `--z-modal-backdrop` | 1490 |
| Modal | `--z-modal` | 1500 |
| Toast | `--z-toast` | 1600 |
| Guided tour | `--z-tour` | 1700 |
| Mobile drawer | `--z-drawer-mobile` | 9999 |
| Flatpickr calendar | `--z-flatpickr` | 10000 |
| Operation feedback | `--z-feedback` | 2147483647 |

Dropdown/popover ต้องปิดด้วย click-outside และ Escape ไม่ถูก clip โดย `overflow:hidden` และต้องรักษา focus ที่คาดเดาได้

## Responsive rules

- ≤640px: ตารางปฏิบัติการทั่วไปใช้ labeled cards; `#mobile-bottom-nav` ใช้ `--text-dock` (`11px`) ที่ `≤374px` และหลบปุ่ม `#executiveTheme` ที่ `≤360px`; `.table-density` ของ `quality` และ `assetHistory` คงแถวเดียว (`flex-wrap: nowrap`) ไม่ตกบรรทัดที่ `320px`; `.pn-scope-label` พอดี `clientWidth` ไม่ถูกตัด
- Split-view (เช่น `/highways`): แบ่งสัดส่วนตารางและแผงรายละเอียด/แผนที่ให้คอลัมน์พื้นที่และปุ่มจัดการ (`20px` SVG, Add `#166534`, Delete `#D71920`) อ่านชัดโดยไม่บีบกัน
- Dashboard `.dash-v25-clean-table` และตารางรายงานราชการคง multi-column table พร้อม scroll เฉพาะ table
- ห้ามใช้ `transform: scale()` กับทั้งหน้า
- ต้องตรวจ 320, 375, 390, 430, 640, 768, 1024, 1280 และ 1440px (ทั้งโหมด Light และ Dark ตาม `.agents/skills/pn-impeccable-review/SKILL.md`)

## View Model mapping

| UI | Source |
|---|---|
| Dashboard KPI/hero | `selectDashboardViewModel` และ `latestScopeReport()` |
| Status pipeline | dashboard selector จาก live report entries |
| Budget progress | selector จัดกลุ่ม `budgetAccount` |
| Work-type donut | selector จัดกลุ่ม `workTypeId` |
| ตาราง/จำนวน filter | selector ของหน้านั้น หลัง local filter |

ห้ามใส่ fallback ตัวเลขธุรกิจ, multiplier, mock rows หรือคำนวณยอดเงินใน template

## Migration checklist

- [ ] ทุกหน้ามี page title และ primary action ในตำแหน่งเดียวกัน
- [ ] ปุ่มรองรวมใน toolbar/disclosure เดียว
- [ ] ตัวกรองหลักแนวนอนและ filter รองพับได้
- [ ] Search มี label, clear button และรองรับ IME/keyboard
- [ ] Dropdown ใช้ z-index token และปิดด้วย Escape/click-outside
- [ ] Loading ใช้ `aria-busy`/`data-loading` โดยไม่ทำให้ layout กระโดด
- [ ] ตารางมี loading, empty, no-results, error และ pagination state
- [ ] ตรวจ reduced motion, focus, contrast, touch target และ zero nested `.card .card` / `sloplint` 0 FAIL / 0 REFLEX
- [ ] ตรวจว่า `.main-report` และ `.p301-accessible` ไม่เปลี่ยน
- [ ] รัน source consistency, unit, visual specs, QA, audit, schema และ build

## Tailwind coexistence policy

Tailwind is permitted only as a **build-time** utility compiler for operational screen layout.

- `tailwind.config.cjs` uses prefix `tw-` and disables Preflight, so global reset rules and existing component classes remain untouched.
- `src/tailwind.css` is compiled into `src/tailwind.generated.css` before source bundling. The generated file is ordered before `src/cascade-06.css`, allowing the canonical component variants to remain the final presentation owner.
- Do not load Tailwind CDN, add a Tailwind runtime, or use unprefixed utility classes.
- Do not use Tailwind selectors in `.main-report`, `.p301-accessible`, print-only output, or dashboard live-data calculation code.
- The existing `:root` tokens remain the canonical source for Forest Green, Highway Gold, spacing, radii and control height. Tailwind theme values only mirror these values for isolated screen utilities.

## Requirement-to-Acceptance Matrix

| Requirement | Implementation area | Acceptance criteria | Validation |
|---|---|---|---|
| Scope/period labels stay with controls | `periodBar`, `mountTablePresentation`, `.scope-command-bar` | label and select are a single inline field on desktop | UI layout contract + browser QA |
| Search/filter/table controls have fixed order | `mountTablePresentation`, `.table-density` | search → filter disclosure → selection → page size | UI layout contract + browser QA |
| Form and weekly entry ergonomics | `cascade-06.css`, weekly renderer | two-column form, sticky footer, descriptive `aria-label`, numeric focus ring | UI layout contract + browser QA |
| Mobile operational tables remain readable | `mountResponsiveRows`, mobile CSS | label/value cards at ≤640px with no page overflow | browser QA |
| Dashboard/report isolation | CSS scope and responsive exception | dashboard tables remain scrollable; official reports unchanged | source check + browser QA |
| Tailwind coexists safely | Tailwind config/build input | build-time only, `tw-` prefix, no Preflight | UI layout contract + build |
