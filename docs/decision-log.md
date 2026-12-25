# Decision log

## 2026-12-23 - Noona pavement and shared table controls (local review)

- Owner requested responsive desktop pavement columns: lane count with left/right, separate recorded surface details, subdistrict → district → province. Mobile retains the existing card with one count, unchanged area order, and no duplicate total. Unknown lane counts/material remain unknown; CSV and database untouched.
- Source: `src/highway-pavement-table.js`, `src/pages/highways.js`, `src/reference-shell.css`. Shared column sizing `src/table-management.js`, `src/ui-surfaces.css`, `src/master-data.js`: icon-only prior to Manage, stable owner/key storage; search gets width-only headers without fake sort. User widths retained.
- Verify Chrome desktop/mobile: recorded zero vs unknown, lane details, summary and mobile geometry, exact CSV, resize/reset by all five owners. Rollback isolated source changes and regenerate bundles; never change persisted widths or database records.
- Superseding UI direction: reusable `renderPnMetricCard` in `src/reference-layout.js` reorders heading/value/visual/detail across Dashboard, Weekly, Contract Registry budget/overview, P.3-01, Asset History and Highway Registry. `src/dashboard-polish.css` is dedicated style owner: bright semantic gradients, role-specific 20px glyphs, number-first rail, right-aligned full-width single-line title, independent progress/ring. Keep original values, descriptions, filtering actions, and reports. Local Chromium real-data read-only inspection: all 26 primary summary cards in six pages passed current structure, gradient, text fit, single-line titles and alignment at 1440/390; no write requests. User supplied ANVA reference and is reviewing latest layout. Do not treat visual approval or local build as public deploy.


## 2026-12-22 - Preserve official disjoint control-section ranges in ROW reports

- One official route/control code and name can own more than one non-overlapping district interval. Keep each row's original owned stable section ID, use one logical General group and one Roadnet sheet, and list each official interval separately in the Roadnet header. Do not fill gaps, combine conflicting identities, or change selected scope or any source records.
- Group only matching canonical route/name/depot and verified disjoint intervals. Reject inconsistent or out-of-scope inputs rather than grouping by guessed names or station. Roll back the change independently via the source commit and regenerate.

## 2026-12-22 - Add General ROW reports and bounded Highway report tools

- The ROW report defaults to General. Use only the current filtered dataset and official control-section IDs. One selected section names the file and sheet; with all sections and an explicit depot the report uses the depot name and one ทั้งหมด sheet. Excel follows the corresponding General reference; print/PDF and PNG share the same A4 renderer. Single-section PDF and PNG follow the common renderer, not a separate supplied reference. Roadnet remains the original workbook.
- Under 640px the four additional report toolbars wrap transfer menus rather than clipping them. ROW keeps its anchored Transfer and Add on a stable line; Report is above on mobile. This retains genuine pointer and keyboard behaviour and does not change import/export actions.
- Supply the shared ZIP encoder through the existing controller host. This preserves direct source imports used by read-path guards, without adding a new runtime asset or changing report output.
- Other Highway data tabs share the same button/dialog but cannot print or export until their templates are provided. Reuse the existing local server URL allowlist and report runtime modules; no data write or database migration. Roll back the source change and rebuild bundles.

## 2026-12-22 - Add the ROW Roadnet Excel report

- The ROW report dialog reuses the current verified ledger and its filters for a local XLSX. Roadnet uses the supplied A:H structure, one sheet per official control section, with no extra selection UI or writes. General is not implemented without a supplied template.
- A connection, ledger, or filter change invalidates the opened export snapshot. The exact Roadnet naming opt-in preserves intentional spaces without affecting other downloads. Roll back by reverting the report slice and regenerating bundles.


## 2026-12-22 - Restore the app entry line budget

- Build the existing Weekly screen revalidation source as a separate release-pinned module. Keep all existing app exports, callers and cache/storage behavior; move no business logic and add no dependency. This addresses physical entry size, not a claimed startup speedup.
- Validate the named exports, app line guard, and the same scoped A/B offline cache proof with exact old/new Weekly module bytes. Revert the manifest/import split and rebuild to roll back.


## 2026-12-21 - Unify pavement editor, derived lanes_total, and CSV column order (28.36)

- Combine the six-group pavement Add/Edit editor (ช่วงทาง → ช่องจราจร → เกาะกลาง → ประเภททาง → ตำแหน่ง → หมายเหตุ, with EQ1/EQ2 at the end of road type), the derived `lanes_total` display/export, and consistent area ordering on top of 28.35 (#376).
- Modern pavement exchange CSV now has 35 fixed columns (A–AI): A–F (`route_code`, `section_code`, `km_start`, `km_end`, `distance_km`, `two_lane_distance_km`), G–I (`lanes_total`, `lanes_left`, `lanes_right`), J–O (`median_type`, `median_width_m`, `eq`, `mission`, `road_type`, `road_form`), P–S (`tambon_name`, `amphoe_name`, `province_name`, `note`), and T–AI (`l1`–`l4` and `r1`–`r4` surface/shoulder). Older CSVs continue to be read by header name, never position. `lanes_total` is computed from `lanes_left + lanes_right` when both are known (0 allowed; unknown left blank) and is never normalized as a writable DB field.
- Table and form display areas in Province → Amphoe → Tambon order, while CSV keeps `tambon_name,amphoe_name,province_name,note` before per-lane details.
- Web-only release; no database migration or production data rewrite is required. Database retirement of `side` and optional DB-computed `lanes_total` remain separate reviewed migrations. Roll back by reverting this commit and rebuilding generated bundles.

## 2026-12-21 - Retire pavement side from CSV and Browse (28.34)

- A pavement row represents both sides. Keep shoulder and lane details keyed by L/R and exact section/year/lane/station matching. New pavement CSV omits side; explicitly split legacy rows require review, not silent aggregation. Leave the physical column and shared RPCs unchanged in this web release. ROW, traced contract direction, and official stationing remain unchanged. A web rollback restores the prior bundle and requires no database rollback; later physical retirement is a separate checked migration.

## 2026-12-19 - Isolate Contract Registry parent save progress (28.27)

- Keep existing Add/Edit confirmation and shared Access Profile C. Place pending progress in the original Contract form footer from submit through verified receipt and repaint; 100% only follows the exact sent revision advancing by one and successful repaint. Retain the uncertain draft for reconciliation without automatic retry; a durable local queue is not a database success. Keep terminal feedback bound to the original scope, including Dashboard, and prevent older transport callbacks from updating or dismissing a newer result. Preserve the quiet startup branding path. Roll back only this source change and rebuild; no database migration.

## 2026-12-19 - Search the Asset History scope and Excel preview choices

- The editable layout dialog delegates its header close to the original shared modal handler and restores focus only after that handler closes the dialog. Preserve the existing pending-save and Escape guards; verify mock rejection before closing.

- Keep the native owners for funding, year, section and side; commit existing scope/load behavior from the shared picker only on a changed choice. Retain focus through its own load redraw, defer completed screens while a Browse search is open, and dispose those bindings on route replacement. Return focus on closing the preview. The Excel extent is a local draft until the existing Download Excel action; dispose it when replaced by layout. No change to report output, writes, map, details or contract data. Roll back the page binder and regenerate app pins; no data rollback.

## 2026-12-19 - Search Highway Registry Browse filters without changing selection ownership

- Opt only Route status and Section route/status into the existing native-choice adapter. Preserve status tokens, route IDs and zero-padded display labels. Only a committed choice resets the current list page; restore focus to the remounted trigger. Search/Clear/Escape do not change the filter or cause reads/writes. Summary/Search, editing, CSV, maps and data stay unchanged. Revert the scoped binder and rebuild its pinned assets; no data rollback.

## 2026-12-19 - Search linked pavement locations without changing their catalogue

- Mount the same picker for province, district and subdistrict together, keeping the existing native option owner, named custom Other input, static Pattani catalogue, active scoped fallback elsewhere, and incumbent label hydration. Search, clear and cancel do not change a selection; real parent change retains valid descendants and clears incompatible ones. Ignore identical descendant refreshes and keep child focus/query during a genuine late Other commit without replacing the trigger text node. Save and access remain unchanged. Revert the location allowlist and regenerate its pins to roll back; no data rollback is needed.

## 2026-12-19 - Keep paved surface and shoulder choices attached to their lane

- Use stable lane-and-field picker IDs, leaving native selects and named material values in charge. Copy surface to that lane’s shoulder until a direct shoulder choice overrides it; do not change legacy stored values or unrelated lanes. Close and dispose dynamic bindings before replacement so a detached search cannot affect another lane or section. Preserve lock during Save. Roll back these owner/opt-in adapter changes and rebuild pinned assets; no data rollback.

## 2026-12-19 - Share searchable lane counts in pavement Add and Edit

- Retain the two named native counts and drive preview invalidation and recalculation from one explicit committed count change. Keep blank distinct from zero, Add defaults, accepted incumbent legacy options, lane materials and shoulder cache. Ignore transient picker search and avoid double input/change handling. Mirror hydrated options and save lock. Do not change per-lane choices, geography, rules, payloads, map or CSV. Roll back the form adapter sites, tests and regenerated bundles together.

## 2026-12-19 - Use the existing section identity in pavement Add

- Mount the native-choice adapter only for the Add section input after its existing Browse prefill. Its value remains the canonical registry ID. The form may read the ledger while the user chooses or clears another section; changing the query is not choosing. Synchronize the picker only when its native disabled state changes during a save. Ignore late loads for closed forms or superseded choices. Edit keeps its visible disabled native section; do not rework ledger caching, pavement rules, map or CSV. Revert the scoped picker, lifecycle guard, pins and tests together.

## 2026-12-19 - Search the three fixed pavement form choices

- In pavement Add and Edit, opt only median type, mission and road type into the existing adaptive native-choice adapter. Keep the existing select-to-named-field event: labels, including incumbent noncatalog values, are saved rather than option indexes. Ignore only these pickers' search input/change events when invalidating an error/review, and mirror the original controls' busy state. Preserve the disabled Edit section, explicit Save, lanes, geography with Other, main/parallel rules, CSV, map and stored data. Do not move pavement-specific payload ownership into the shared picker. Roll back this commit and regenerate its pinned assets, without reversing Browse or changing records.

## 2026-12-18 - Choose the P.3-01 work code separately for Province

- Province starts without a P.3-01 code and stores an explicitly selected official catalogue code in the existing P.3-01 override object, not the contract registry code or funding. Use the same bundled catalogue for live, preview, and scoped export; an unclassified asset remains pending while other ready records still export. Compare a save against the defaults for the selected code to avoid freezing derived categories; preserve deliberate overrides. Filter current-page preview and its exports with the same predicate as the register; the all-years PDF remains unfiltered. DOH derivation and revision rules stay unchanged. Revert the projection, picker, validation, and generated files together; do not rewrite stored contracts.

## 2026-12-18 - Search native choices in the Contract editor

- Give the parent and child editors the shared split trigger and search for genuine select fields, retaining native values, authority, and one change event. Mirror dependent options after their existing rebuild. Keep an existing child only while its parent still admits it; clear an incompatible classification choice without silently changing the authoritative work code. Do not change datalists, import, filter, or date workflows. Commit native-adapter touch options on click so closing the picker cannot expose controls to a retargeted touch. Revert the binder, owner registrations, generated files, and their tests together.

### จุดแก้และเกณฑ์ตรวจทะเบียนสัญญา

- **แผงค้นหา:** `src/contract-work-code-picker.js:2` (`smartChoiceField`) และ :5 (`bindSmartChoice`) คงค่าที่ช่องเปิด; แว่นขยาย–ช่องพิมพ์–× อยู่แถวแรกในแผง × เห็นแม้คำค้นว่างและไม่ล้างค่าที่เลือก มือถือไม่เปิดคีย์บอร์ดเองเมื่อเปิดแผง
- **ฟอร์มหลักและป๊อปอัพย่อย:** `src/contract-native-choices.js:13` (`mountNativeSmartChoice`) และ :31 (`mountContractNativeChoices`) คงค่าและเหตุการณ์ของช่องเดิม ลูกแสดงเฉพาะรายการภายใต้แม่ที่เลือก เก็บค่าลูกถ้ายังใช้ได้ และไม่เลือกแทนผู้ใช้เมื่อค่าเดิมหลุดเงื่อนไข
- **ตัวกรองหน้าและกลุ่มงบ:** `src/operations.js:1226` (ค้นหา `mountRegistry` หรือ `dashboard-`) และ :1639 (ค้นหา `registry-scope-funding`) เปลี่ยนวิธีแสดงเฉพาะทะเบียนสัญญา หน้าอื่นคงเดิม
- **หน้าต่างนำเข้า:** `src/registry-dialogs.js:222` (`registryImportDialog`) ใช้โมดูลกลางกับตัวเลือกข้อมูลเท่านั้น ไฟล์และขั้นตอนตรวจตัวอย่าง–ยืนยันคงเดิม
- **ตรวจซ้ำก่อนส่งมอบ:** ลองงบทั้งสอง ตัวเลือกสัมพันธ์กัน/อิสระ ค้นหา–ล้าง–ปิด และการแตะ/คืนโฟกัสในจอคอม แท็บเล็ต และมือถือโดยไม่บันทึกข้อมูลจริง ตรวจหน้าเว็บจริงหลังปล่อย แยกผลจำลองออกจาก Android เครื่องจริง

## 2026-12-18 - Hide the obsolete close-all update notice

- Hide only the notice for an older controlling worker that cannot refresh one tab independently. Keep the ordinary refresh notice and the fallback message when a new release is incomplete. Do not change worker registration, update, cache, or data handling. Revert the notice condition, generated bundles and regression together.

## 2026-12-18 - Separate explicit paid browsing from the weekly update queue

- Use the same status selection for Weekly cards and filters. An explicit paid status displays verified paid rows rather than pruning them from the table, while the default update queue still omits them. Preserve search and other facets; clear the incompatible unconfirmed flag when selecting paid. The paid verification, confirmation and save rules stay unchanged. Revert the renderer, status binding, generated bundles and regression together.

## 2026-12-18 - Put weekly payment actions in Manage

- Keep the payment lifecycle badge next to the contract number, remove the redundant payment table column and show the single labeled date or paid-correction action inside Manage. Use the existing shared semantic calendar/edit palette, with visible text rather than a tooltip-only action. No changes to saved dates, payment state, confirmation, or report exports. Revert the table, renderer, shared action styling and focused tests together.

## 2026-12-18 - Use stage buttons in all weekly tables

- The archived table used a disabled payment selector and calendar icon while a draft used a labeled stage action. Use the same button and stage badge across years, including the compact archived card. Keep the existing archived date correction, validation and confirmation path intact. No schedule, schema or stored status changes. Revert the table, shared renderer, styles, generated files and focused test together.

## 2026-12-18 - Keep 28.0 source and Refresh checks portable

- When an embedded browser or Playwright blocks service workers, registration can return no handle. Leave ordinary navigation running without a refresh-notice listener; keep real registration and rejection handling unchanged. Commit LF rules for all hashed generated modules so a Windows checkout cannot turn their bytes into CRLF. Preserve the exact-byte build gate. Revert the scoped guard, generated app and parity check together to roll back.

## 2026-12-18 - Preserve System-format contract exchange without exporting authority

- The visible System CSV and Excel share headers and preserve canonical contractor names, exact versus month-only payment, and multiple road spans. A new file uses flat columns for one span or business-only JSON for multiple spans. Older headers still read; unchanged legacy flat rows keep all incumbent spans, ambiguous flat edits must use JSON, and imported internal links or people IDs cannot confer authority. A structured blank preserves direction or note on a uniquely matched span; ambiguous matches stop. An existing ID Code cannot rename a contract through import. Use the same System workbook writer when browser Worker setup fails, without retrying any download or swallowing worksheet errors. Keep ก-3, ก-3 งบฉุกเฉิน and ก-4 unchanged. Existing contract/Weekly links stay in place; no database migration, production data rewrite or new payment dates. Roll back by reverting the system-format source, generated bundles and tests together.

## 2026-12-18 - Paint opaque surfaces behind pinned Weekly and Registry body cells

- The shared cell reset cleared pinned backgrounds, so horizontal scrolling showed text through frozen identity cells and the active selection column. Keep the reset for ordinary cells but apply the themed base, stripe, hover and selected colors to the pinned body cells at 641px and wider. No changes to geometry, headers, mobile cards, other tables or data. Revert the scoped CSS, generated bundles and regression together.

## 2026-12-18 - Keep highway link notices out of edit-contract rows

- Remove repeated linked badges from the edit table. Only the active segment subform shows a waiting hint after the operator chooses a route without a section. A missing raw section ID does not signal pending status: the #313 normalized projection can already have a link. Preserve all hidden fields, validation, read-only detail and the database contract. Revert the dialog, generated bundle and browser test together to restore the edit presentation.

## 2026-12-18 - Keep contract child actions inside the edit table

- Reuse committee controls for supervision and word-wrap long child cells rather than allowing the right-edge controls to overflow. Keep the desktop/tablet ordinal label and sort indicator on one line while preserving real text wrapping and the existing mobile cards. Keep row-count selection, add and manage commands in the existing native controls. This is UI-only; no data or access changes. Revert the popup source, generated assets and focused browser regressions together to roll back.

## 2026-12-18 - Match imported contractor names against the register

- Reuse registered names and aliases plus legal-form-aware abbreviation matching. Unknown or conflicting names require explicit selection or skip, rather than creating a new contractor or changing an existing assignment. Keep file spelling for audit and learn an alias only with opt-in. Preserve whole-file confirmation and revision checks. No schema or access changes. Revert the import source, generated bundle and tests together to roll back.

## 2026-12-17 - Check for PN Weekly updates when an active tab comes back

- A WebKit test with a tab left open showed no update notice after reconnecting until an explicit Service Worker update check. Reuse the existing registration and notice: check when the browser reconnects or the tab becomes visible, without forcing activation, navigation, or reload. Keep the old cache in use until all PN Weekly tabs are closed; do not change draft persistence or production data. Require the two-version PWA test to discover the waiting worker on reconnect without calling update from the test. Revert the listener, generated bundle and regression expectation together to roll back.

## 2026-12-17 - Keep keyboard focus with the active PN Weekly panel

- Restore the notification bell on dismissal only; follow action focus to the destination instead. Contain keyboard navigation inside the open mobile drawer, restore the opener on cancellation, and use 44px mobile touch targets. Keep archive action assertions in required CI with the current renderer. Verify with isolated Chromium/WebKit fixtures. No production writes, schema, access model or dependencies change. Roll back by reverting the code, generated bundles and checks together.

## 2026-12-17 - Keep the OpenBot QA skill in PN Weekly

- Track the reusable read-only QA instructions in `.agents/skills/openbot-pn-weekly/SKILL.md`. Do not add a runtime dependency, GitHub connection or automation: skill activation is separate in OpenBot, and test work stays on synthetic fixtures with production read-only. Roll back by reverting the documentation changes; remove the personal copy separately if one was created in OpenBot.

## 2026-12-15 - Share the pavement account table presentation with Asset History

- Keep one set of pavement headers, row cells and responsive table styles. Under the diagram, display the selected control section’s exact scoped read only and keep the recorded lane surfaces and dimensions as secondary text. Keep map, editing and management separate; a rollback only restores the old presentation.

## 2026-12-15 - Load pavement details only where used

- The registry reads a versioned distance-only projection; Asset History reads only the selected section and the pavement tab/editor still requests the full canonical ledger. Missing projection capability falls back to the existing full read. Scope checks and invalidation keep partial or stale results out of the full ledger. The additive RPC only reads; no table, data, or existing-policy changes. Roll back by reverting the client first, then optionally dropping the unused projection.

## 2026-12-15 - Draw only explicitly classified main-road pavement on the map

- The pavement map uses confirmed main-road records with available geometry, preferring the existing official section centerline. Parallel, U-turn, and unclassified records remain in the ledger and CSV but have no map action. Registry overview, right-of-way and Asset History diagram are unchanged. No schema or access changes. Revert the map selector and pavement controls together to roll back.

## 2026-12-15 - Match the Asset History pavement table to the highway ledger

- The table under the virtual diagram uses the same active, section-scoped pavement records, normalization, and order as the highway pavement ledger. It no longer collapses same-kilometre records into drawing spans. The existing drawing and two-lane calculations are unchanged; no new reads or schema changes. Revert the table and binding changes together to roll back.


## 2026-12-14 - Derive control-section lane equivalent from pavement

- Both section register and asset history derive the same value by exact section ID and exclusive chainage intervals. Keep explicitly absent lanes distinct from missing counts; disregard single-lane lengths for the lane-equivalent total, and flag gaps and overlaps. On successful form save, reload and replace only that section’s pavement rows; leave the displayed value unknown if refresh cannot be verified. No schema, persistence, or access change. Revert the view bindings, selector and scoped refresh together to roll back.

## 2026-12-14 - Verify standalone management surfaces

- The native highway import dialog needs the same mobile open-column rule as contract dialogs. The Dashboard pending table has no dedicated management heading and retains its inline contract links. Covered independent personnel/work-span disclosures, quality action placement and import history in local browser fixtures.

## 2026-12-14 - Reconcile per-table management disclosure

- Reconciled draft #240 onto the deployed main after #247. Carry only per-table disclosure for contract editing, pending items and import batches, plus shared catalog and quality action placement. Preserve each selection toolbar and the later mobile card and theme patches. No mutation, schema, auth or release changes. Revert the disclosure module and callers to roll back.

## 2026-12-14 - Highway controller and pavement ledger split

- The verified main app bundle contained 7,466 physical lines. Move highway/ledger operations into a central controller with live shell bindings, and give pavement form/review code its own generated module. Preserve the public app API, original RPC behavior and service-worker versioned cache; the split does not, by itself, reduce the overall startup download. Require the app entry to stay below 5,000 lines and retain generated-source, route, form and offline checks. Roll back by reverting the split and its test changes together.

## 2026-12-14 - Mobile contract card command layout

- Center each shared bulk-selection command as one icon and label group. On mobile contract cards, keep the existing 44px checkbox beside the number, align row actions to the right, and put the work code above the job title. Keep desktop table placement and actual commands unchanged. Revert this change to restore the previous layout.

## 2026-12-14 — Light mobile navigation contrast

- Keep the light drawer on an opaque theme surface and use the active light palette for text, icons and selection. This prevents light-on-light text and protects contrast regardless of what sits behind the drawer. Desktop, dark mode and the bottom dock keep their existing styles. Revert this CSS and its regression test to restore the prior drawer.

## 2026-12-14 — Highway file action menus

- Keep separate Import and Export controls with dataset-specific choices, and keep Add visible. Replace the standalone import-review tab with a dialog without changing preview and confirmation, source records, or database access. Revert this change to restore the previous toolbar and review tab.

## 2026-12-14 — One-sided pavement entries and main-road map

- Zero indicates no lanes on that side; at least one lane is required. Only existing lanes expose surface and shoulder fields. A one-lane entry shows actual km only in the editor. Keep the database and existing distance formula. The pavement map omits frontage lines but keeps their table records. Revert this patch to restore the previous presentation.

## 2026-12-14 — Defer the report archive renderer

- Load the archive renderer only when the archive route opens, keeping precache, report selection, search, preview, and edit behavior unchanged. No RPC, data, or deployment workflow changes. Revert this change to restore eager loading.

## 2026-12-14 — Defer the P.3-01 asset registry renderer

- Keep the existing renderer, report/export handlers and business data unchanged. Load the renderer on /p301 and retain the existing offline precache. Verify initial-route isolation, direct navigation, offline entry, and asset-registry controls. Roll back by reverting this change.

## 2026-12-11 — Publish the packaging-only change on the verified main

- After confirming protected release `3ff1e7ce` served the expected app, retest only the exclusion of prototype files against current main. Keep the production workflow, offline shell, data, and authorization unchanged. The build still includes all operational assets.

## 2026-12-11 — Exclude design prototypes from Pages package

- Keep the design explorer and historical preview sources in the repository only. The existing Pages workflow uploads `dist/`; its build no longer copies the preview tree and clears that obsolete generated directory on a rebuild. Live JS, data, permissions and the PWA entry files are unchanged.
- Reproduce on a protected review commit with `node --test tests/production-build-preview.test.mjs`. The test seeds a stale generated preview, rebuilds, checks it is absent, and confirms the normal app and the source design explorer still exist.

## 2026-12-10 — Executive paper preview remains readable on narrow screens

- Preserve the renderer’s default 1100px executive paper width inside a labeled, focusable screen-only pan region instead of compressing twelve columns into the mobile viewport. Existing custom or automatically sized reports keep their width. The printable table, PDF/Excel/JPG renderer and data lifecycle remain unchanged.
- Browser QA inspects the real fixture renderer at 320/375/768px, checks that only the paper area overflows, uses Arrow Right to pan, and records screenshots. Live release requires separately verified web deployment.

## 2026-12-10 — Separate report preview from weekly work

- Live UX audit: the archive's “ดูรายงาน” redirected to weekly work. The archive now directly previews the exact stored week and gives weekly work its own labeled button. The preview uses existing scoped reads and skips automatic membership writes; official PDF/XLSX renderers and normal weekly synchronization are unchanged.
- Contract registry: provide a visible view action in the always-visible contract number cell on both pointer and touch. Existing edit/delete handlers remain in management mode and the contract dossier; no change to write authorization.
- Regression coverage: isolated browser QA checks archive URL, exact report date, print/Excel actions, lack of report mutations, weekly navigation, and opening contract detail by touch/keyboard. CI and visual review are required before release.

## 2026-12-08 — Sync Highway Registry (`doh_highway_*`) as Single Source of Truth for Catalog `ทางหลวงและตอนควบคุม`

**Context**
- Needed `ข้อมูลพื้นฐาน` → `ทางหลวงและตอนควบคุม` (`/catalog`, `tab === 'roadSections'`) and `mergedAssetCatalog()` to read directly from the live Highway Registry (`doh_highway_routes` + `doh_highway_control_sections`) instead of legacy `state.settings.roadSections`, while eliminating legacy `settings.roadSections` regeneration and dead edit/import dialogs.

**Decision**
- **Pure Selectors & State Normalization (`src/highway-selectors.js`, `src/dashboard-selectors.js`, `src/data-rules.js`):** Added `selectSyncedRoadCatalogRows(registryData)` returning active sections joined with active routes (preserving leading zeros such as `0042` / `0201` and KM range labels), updated `selectCatalogReferenceMetrics(state, registryData)` to count active sections from `registryData` when supplied, and stopped regenerating `s.settings.roadSections` in `normalizeState(s)` (clearing non-empty legacy arrays to `[]`) while keeping `syncRoadMasters(s)` and `reportSettingsSnapshot(settings)` intact for unit contracts.
- **Catalog & Asset History UI Wiring (`src/master-data.js`, `src/operations.js`, `src/registry-dialogs.js`):** Wired `catalogManager` (`getRoadCatalog`, `editRoad: openHighwaySectionDialog`, `deleteRoad: toggleHighwayActiveRecord('section', id, false)`, `importRoads` -> `/highways` `ตรวจนำเข้า` tab, `exportRoads`) and `exportSelection` / `deleteSelection` / `rowDetailDialog` to `selectSyncedRoadCatalogRows(highwayState.registryData)`. Added leading-zero-tolerant search (`highwayCodeMatches`), KM range hint under `sectionName`, `loadHighwayRegistry({ silent: false })` loading/re-render on `/catalog`, active section sync in `mergedAssetCatalog()`, and removed legacy `roadSections` writes/dialogs (`roadMasterImport`, `roadMasterEdit`, `roadLibraryDialog`, `removeBasicRecords` `roadSections` branch).

**Files**
- `src/highway-selectors.js`, `src/dashboard-selectors.js`, `src/data-rules.js`, `src/master-data.js`, `src/operations.js`, `src/registry-dialogs.js`, `tests/highway-rules.test.mjs`, `app.js`, `styles.css`, `docs/AI-ENTRY-MAP.md`, `docs/decision-log.md`.

**Rollback**
- Revert commits and rebuild bundles via `node tools.mjs source`; `doh_highway_*` tables and `pn2_*` workspace contracts remain non-destructive.

---

## 2026-12-08 — Real-Format Highway Import UI & Live DB Empty-Ready State (/highways)

**Context**
- Needed `/highways` to reflect live Supabase state faithfully even when `doh_highway_routes` and `doh_highway_control_sections` contain 0 rows (without falling back to or mixing synthetic sample rows), and to support real Department of Highways agency files (`roadnet_section_(4).csv`, `roadnet_shape*.zip`, real Thai pavement CSV, and real Thai ROW CSV) directly in the `ตรวจนำเข้า` tab.

**Decision**
- **Live DB Empty-Ready Behavior (`src/operations.js`, `src/highway-selectors.js`, `src/pages/highways.js`):** Updated `loadHighwayRegistry` and `loadHighwayPhase2Cloud` so valid HTTP 200 `{ routes, sections }` responses from Supabase keep `highwayState.isSyntheticFallback = false` and real DB arrays (including `[]`), restricting `createPhase1SyntheticFixtures()` / `createPhase2SyntheticSegments()` strictly to offline/no-cloud/error fallbacks. Added `isSyntheticFallback` to `selectHighwayWorkspaceViewModel` and rendered a tokenized `.hw-empty-ready-card` with shortcuts to `ตรวจนำเข้า` and `+ เพิ่มสายทางหลวง` when live DB has 0 routes and 0 sections.
- **3-Kind Real-Format Import UI (`src/pages/highways.js`, `src/operations.js`, `src/reference-shell.css`):** Added `'registry_bundle'` (`ทะเบียนสายทางและตอนควบคุม — Roadnet CSV / Shapefile .zip`) wired to `parseRegistryCsv`, `parseShapefileZip`, and `mergeRegistrySources`, previewing merged routes/sections/GeoJSON geometries (explicitly flagging discontinuous sections such as `4157` `0101`) and committing idempotently via `upsertHighwayRouteCloud` and `upsertHighwaySectionCloud` matched on `(route_id, section_code, km_start_m, km_end_m)`. For `'pavement_xml'` and `'row_csv'`, added explicit `ตอนควบคุมเป้าหมาย` (`defaultSectionId`, blank by default, never guessed from filename) and `ปีสำรวจ` (`surveyYear`) selectors passed into `parseRowCsv`, `normalizeImportBatch`, and `stageHighwayImportCloud`, plus clean `width_m` `null` (`–`) and extra metadata column rendering (`ประเภททาง`, `ช่องจราจร`, `สถานะต้นทาง`).

**Files**
- `src/operations.js`, `src/pages/highways.js`, `src/highway-selectors.js`, `src/reference-shell.css`, `app.js`, `styles.css`, `docs/AI-ENTRY-MAP.md`, `docs/decision-log.md`.

**Rollback**
- Revert commit and rebuild bundles via `node tools.mjs source`; additive UI/import state changes do not alter database schema or existing `pn2_*` contracts.

---

## 2026-12-08 — Phase 3 Read-First HDMS Integration: Non-Destructive Control Section Linking & Asset History Context

**Context**
- Needed Phase 3 Read-First HDMS integration across contract segments (`#contract-form` Sec 7), contract dossier (`registryDetailHTML`), and highway asset history (`assetHistory`) so users can verify and reversibly link contract segments to `doh_highway_control_sections` without ever overwriting original text fields (`routeNumber`, `controlSection`, `sectionName`, `kmStart`, `kmEnd`), modifying official P.3-01 / Executive reports, altering Straight-Line SVG / `settings.surfaceLedgers`, or touching public pages.

**Decision**
- **Pure Linking Rules & View Selectors (`src/highway-rules.js`, `src/highway-selectors.js`, `tests/highway-rules.test.mjs`):** Added `HIGHWAY_SEGMENT_LINK_FIELDS`, `suggestControlSectionsForSegment` (leading-zero normalization `43` ↔ `0043` / `0302` ↔ `302`, explicit `ambiguous` multi-candidate prompting, non-blocking `km_outside_section` / `km_reversed_or_invalid` warnings), `computeReversibleSectionLink`, `unlinkReversibleSection`, `formatSegmentLinkSummary`, and `selectAssetHighwayContext`.
- **Non-Destructive Segment Form & Dossier Badge (`src/local-storage.js`, `src/registry-dialogs.js`):** Preserved optional `highwaySectionId`, `highwayRouteId`, `highwaySectionLabel`, `highwayLinkedAt` in `segmentsFromForm(form)` and hidden inputs `seg_<i>_highway*`; rendered subtle `.hw-link-pill` in `registryDetailHTML` route rows; added read-only `"แนะนำตอนควบคุมจากทะเบียน HDMS"` panel inside `#contract-form` Sec 7 with lazy `loadHighwayRegistry({ silent: true })` fallback, exact/ambiguous radio choices, non-blocking KM warnings, `"ยืนยันเชื่อมตอนควบคุม"` (writes link fields only), separate explicit `"คัดลอกรหัส/ชื่อตอนจากทะเบียน"`, and reversible `"ยกเลิกการเชื่อม"`.
- **Asset History Context Chip & Theme Tokens (`src/pages/asset-history.js`, `src/operations.js`, `src/reference-shell.css`):** Added read-only `.ah-hdms-context-strip` with jump button (`[data-jump-highways]`) to `/highways` when selected asset matches a control section, silent `loadHighwayRegistry({ silent: true, force })` support, and tokenized Light/Dark × Emerald/Ocean/Slate CSS with mobile `<= 640px` zero-overflow and 44px+ touch targets.

**Files**
- `src/highway-rules.js`, `src/highway-selectors.js`, `tests/highway-rules.test.mjs`, `src/local-storage.js`, `src/registry-dialogs.js`, `src/pages/asset-history.js`, `src/operations.js`, `src/reference-shell.css`, `app.js`, `styles.css`, `docs/AI-ENTRY-MAP.md`, `docs/decision-log.md`.

**Rollback**
- Revert Phase 3 commits and rebuild bundles via `node tools.mjs source`; optional `highway*` segment properties are additive and ignored by legacy code/reports.

---

## 2026-12-08 — Phase 2 Highway Registry UI (/highways): บัญชีผิวทาง, เขตทาง, ตรวจนำเข้า & ส่งออก CSV/GeoJSON

**Context**
- Needed to enable the 3 Phase 2 tabs in `/highways` (`บัญชีผิวทาง`, `เขตทาง`, `ตรวจนำเข้า`) backed by `src/highway-import.js` (CSV/GML parser, configurable mapping, SHA-256, CSV/GeoJSON builders) and Phase 2 Postgres RPCs (`pn2_highway_stage_import`, `pn2_highway_list_import_batch`, `pn2_highway_commit_import`, `pn2_highway_discard_import`, `pn2_highway_list_segments`), while preserving offline/no-Supabase synthetic fallback without writing mock data to live DB and keeping 6 theme modes (Light/Dark × Emerald/Ocean/Slate) and zero horizontal overflow.

**Decision**
- **Pure Phase 2 View Models & Synthetic Fallback (`src/highway-selectors.js`):** Added `classifySurfaceTone`, `createPhase2SyntheticSegments`, `selectPavementViewModel`, and `selectRowViewModel` (supporting filtering by section/survey_year/surface_type/side and ROW side/width range, plus semantic token variable mapping `--hw-surf-*-fg` / `--hw-row-*-fg`).
- **Semantic Map Layers (`src/highway-map.js`):** Extended `mountHighwayMap` and `updateHighwayMap` with `layerMode` (`'sections' | 'pavement' | 'row'`), runtime `getComputedStyle` token color resolution synced on `data-ui-effective-mode` / `data-ui-theme` changes, halo selection strokes, and `zoomToHighwaySection` support for segment `geometry`.
- **Phase 2 Tabs, Import Wizard & Exports (`src/pages/highways.js`, `src/operations.js`, `src/manifest.json`, `src/reference-shell.css`):** Registered `src/highway-import.js` before `src/pages/highways.js`, enabled `บัญชีผิวทาง` / `เขตทาง` split table+map views with CSV/GeoJSON export, built the `ตรวจนำเข้า` wizard (file picker -> SHA-256 -> CSV/GML parse -> mapping config & unmapped/error preview -> Stage/Commit/Discard RPCs or local fallback), and added tokenized responsive CSS with `min-width: 0` / `overflow-x: clip` guards for mobile viewports.

**Files**
- `src/manifest.json`, `src/highway-selectors.js`, `src/highway-map.js`, `src/pages/highways.js`, `src/operations.js`, `src/reference-shell.css`, `app.js`, `styles.css`, `docs/AI-ENTRY-MAP.md`, `docs/decision-log.md`.

**Rollback**
- Revert Phase 2 UI commits and regenerate bundles via `node tools.mjs source`.

---

## 2026-12-08 — Phase 1 Highway Registry (/highways): Routes, Control Sections, Longdo Map & Additive Postgres RPCs

**Context**
- Needed a dedicated `/highways` (`ทะเบียนทางหลวง`) workspace for Phase 1 supporting route & control-section management, leading-zero-preserving code search (`43` ↔ `0043`, `0302`), strict integer-metre KM intervals `[km_start_m, km_end_m)`, Thailand-bounded GeoJSON LineString/MultiLineString validation, Longdo Map v3 visualization with graceful offline/no-geometry fallback, and soft deactivation with audit history—without altering `pn2_*` workspace tables, P.3-01, or official reports.

**Decision**
- **Additive Database Layer (`supabase/migrations/20261208112158_highway_registry.sql`, `src/cloud-client.js`):** Added `doh_highway_routes`, `doh_highway_control_sections`, `doh_highway_audit_log` with shared-access read RLS and `SECURITY DEFINER` RPCs (`pn2_highway_list_registry`, `pn2_highway_upsert_route`, `pn2_highway_upsert_control_section`, `pn2_highway_toggle_active`) isolated from `pn2_workspaces.document` (30 MB cap).
- **Pure Rules & View Model Selectors (`src/highway-rules.js`, `src/highway-selectors.js`, `src/data-rules.js`):** Implemented `DEFAULT_HIGHWAY_CONFIG` + `validateHighwayConfig`, leading-zero code matchers, `parseKmMetresStrict`, `kmIntervalsOverlap`, `validateGeoJsonLineGeometry` (rejecting swapped `[lat, lon]`), `createPhase1SyntheticFixtures`, and `selectHighwayWorkspaceViewModel`; appended `'ทางอื่นๆ'` to `DOH_ROAD_TYPES`.
- **Longdo Map Adapter & `/highways` UI (`src/highway-map.js`, `src/pages/highways.js`, `src/operations.js`, `src/router.js`, `index.html`, `src/sidebar.js`, `src/manifest.json`, `src/reference-shell.css`):** Added lazy-loaded Longdo Map v3 (`LIGHT`/`NIGHT` theme-synced via `resolveUiMode()`), `overlayClick` row selection, explicit-sized HTML pins (`offset: {x:0,y:0}`), desktop `1fr|1fr` split / mobile table-map toggle, Add/Edit/Soft-Deactivate dialogs, Audit History drawer, disabled `เฟส 2` tab badges, and synthetic/local offline fallback.

**Files**
- `supabase/migrations/20261208112158_highway_registry.sql`, `supabase/schema.sql`, `src/cloud-client.js`, `src/highway-rules.js`, `src/highway-selectors.js`, `src/highway-map.js`, `src/pages/highways.js`, `src/data-rules.js`, `src/operations.js`, `src/router.js`, `src/sidebar.js`, `src/manifest.json`, `src/reference-shell.css`, `index.html`, `tests/highway-rules.test.mjs`, `docs/AI-ENTRY-MAP.md`, `docs/decision-log.md`.

**Rollback**
- Disable `features.highwayRegistry` or revert Phase 1 commits and rebuild bundles via `node tools.mjs source`; additive `doh_highway_*` tables/RPCs do not modify existing `pn2_*` tables.

---

## 2026-12-08 — 100% 10-Page Light/Dark UX/UI Parity & Engineering Highway Asset History (v27.4.1)

**Context**
- User instructed exact visual and UX/UI alignment across all 10 application pages (`dashboard`, `weekly`, `projects`, `p301`, `assetHistory`, `reports`, `catalog`, `audit`, `quality`, `settings`) in both Light Mode and Dark Mode against the approved reference (`plannet_doh_(2).html`), while keeping 100% live Supabase/IndexedDB data, clean Path URLs, PWA offline/outbox behavior, and all interactive functionality.
- In particular, `ประวัติทรัพย์สิน` (`assetHistory`) needed full interactive Department of Highways Straight-Line engineering diagrams, per-lane surface ledger management (`L1..Ln`/`R1..Rn`, 6 DOH medians, frontage roads, U-turns), `RoadNet CSV` import, zoom/pan/side filtering, and clickable SVG contract pills backed by live persisted state (`settings.surfaceLedgers`).

**Decision**
- **Pure DOH Highway Surface Ledger Helpers (`src/data-rules.js`, `src/registry-import.js`, `tests/dashboard-contract.mjs`):** Added immutable pure functions (`DOH_MEDIAN_TYPES`, `DOH_SURFACE_TYPES`, `DOH_ROAD_TYPES`, `parseKmText`, `fmtKmPlus`, `normalizeSurfaceToken`, `ensureLaneSurfaces`, `summarizeLaneSurfaces`, `highwayLedgerKey`, `inferSegmentDirectionSide`, `resolveAssetSurfaceSegments`, `parseRoadNetCSV`) plus `settings.surfaceLedgers` initialization in `normalizeState` and audit label `surfaceLedgers: 'บัญชีลักษณะผิวทาง'`.
- **Interactive Asset History Engineering Screen & Modal (`src/pages/asset-history.js`, `src/operations.js`, `src/registry-dialogs.js`):** Rebuilt `assetHistory` with 4-column filters (`funding`, `year`, `highway`, `side`), 4 engineering KPIs, Straight-Line SVG canvas (KM stones, 100m ruler ticks, per-lane `AC.`/`Conc.`/`DST.`, 6 DOH medians, taper transitions, frontage slip-ramps with non-blocking pointer-events, U-turn loops, clickable contract pills `.ah-contract-pill`, admin strip, 1x–5x zoom & drag-pan), live `openSurfaceLedgerModal()` editor persisting to `state.settings.surfaceLedgers[ledgerKey]` via `mutate()`, `handleRoadNetCSVFile()` importer, and synchronous same-scope navigation render for mobile QA reliability.
- **10-Page Light/Dark Token & Subpage Polish (`src/pages/*.js`, `src/dashboard-selectors.js`, `src/reference-layout.js`, `src/reference-shell.css`):** Aligned Light/Dark CSS variables (keeping deep emerald sidebar & gold primary CTAs while matching crisp `#ffffff` cards + `#047857` active tabs in Light Mode and dark `#131c24` cards + gold active tabs in Dark Mode), added `.v282-top-accent` KPI stripes, `.ref-budget-ribbon`, flat `.catalog-tabs`, single-row `.settings-stack`, and compact dark-themed table headers across all subpages and modals without altering `.main-report`, `.p301-accessible`, or `supabase/schema.sql`.

**Files**
- `src/data-rules.js`, `src/registry-import.js`, `src/dashboard-selectors.js`, `src/reference-layout.js`, `src/pages/*.js`, `src/operations.js`, `src/registry-dialogs.js`, `src/reference-shell.css`, `app.js`, `styles.css`, `tests/dashboard-contract.mjs`, `docs/AI-ENTRY-MAP.md`, `docs/decision-log.md`.

**Validation (Local, 2026-12-08)**
- `node tools.mjs source && npm run build && node tools.mjs verify-source && node tools.mjs verify-schema`: passed.
- `node tests/p301-export-dto.mjs`, `node tests/ui-layout-contract.mjs`, `node tests/sidebar-interactions.mjs`: all passed.
- `node --test tests/dashboard-contract.mjs tests/agent-workflow.mjs`: 17/17 passed.
- `npm test`: 171/171 runtime tests + all unit suites passed.
- `npm run qa:audit` (`1500px`, `375px`): passed (`errors: []`).
- `npm run qa` (`1500px`, `900px`, `640px`, `375px`): passed (`errors: []`).

**Rollback**
- Revert this commit and regenerate runtime bundles via `node tools.mjs source && npm run build`. No SQL migration was added (`settings.surfaceLedgers` stores inside existing `pn2_workspaces.document->'settings'`).

---

## 2026-12-07 — Clean Path URL Router, Page Modularization, PWA Mobile App Shell & Live-Data Executive UI Alignment (v27.4)

**Context**
- Needed clean Path URL routing (`/dashboard`, `/weekly`, `/projects`, `/p301`, `/asset-history`, `/reports`, `/catalog`, `/audit`, `/settings`, `/quality` and `/pn-weekly/*` subpath on GitHub Pages) without 404 on direct load or refresh, modular per-page files compiled into single `app.js`, AI entry navigation map to reduce token usage, installable PWA + mobile bottom navigation dock, and executive visual alignment (`plannet_doh_(2).html` SVG KPI rings, 4-card live budget overview strip, conic status donut, emerald-gold hero gradient) backed 100% by live database selectors.

**Decision**
- Add `src/router.js` (`PN_PAGES`, `ROUTE_SLUGS`, `detectBasePath`, `appBaseHref`, `viewToPath`, `pathToView`, `syncBrowserRoute`) + `404.html` GitHub Pages subpath fallback + early `sessionStorage['pn-spa-redirect']` restoration in `index.html`, and update HTTP servers in `tools.mjs` (`qa`, `build`, `serve`) and `tests/audit-regressions.mjs` for clean SPA/PWA serving.
- Modularize all 10 page templates into `src/pages/{dashboard,weekly,projects,p301,asset-history,reports,catalog,audit,settings,quality}.js` via `src/manifest.json` while keeping `app.js` as a single vanilla JS output bundle.
- Add `docs/AI-ENTRY-MAP.md` and link it from `AGENTS.md` and `docs/AGENT-EFFICIENCY.md` as the rapid lookup index (`URL → page module → shared core → CSS → targeted test`).
- Add Installable PWA manifest/assets (`manifest.webmanifest`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png`), `#mobile-bottom-nav` (`.mobile-dock` at `<= 640px` with `safe-area-inset-bottom`, `48px` touch targets), and Service Worker `pn-weekly-shell-v27-4-0` navigation fallback (`src/registry-dialogs.js`).
- Add pure live-data selectors in `src/dashboard-selectors.js` (`selectScopeBudgetSummary`, `selectP301ReferenceMetrics`, `selectAssetHistoryReferenceMetrics`, `selectReportsReferenceMetrics`, `selectCatalogReferenceMetrics`, `selectManagementReferenceMetrics`), render helpers in `src/reference-layout.js` (`kpiRingSVG`, `renderScopeBudgetStrip`), live weekly SVG progress trend panel `renderDashboardTrendPanel` in `src/operations.js`, and `@media screen` tokenized styles in `src/reference-shell.css` Section 12 (dark Emerald default matching `plannet_doh_(2).html` with Emerald/Ocean/Slate + Light/Dark toggle `#executiveTheme`, unified `.executive-header` highway hero, notification drawer `#notificationPanel` with z-index 9995 above header, `.v282-kpi` right-aligned SVG rings, `.k4` warning highlight, vertical budget bars `.v282-vertical-bars`, dark/light themed `.table-density` / `.save-status-bar` / `.batch-mode-label` / `.record-actions-dock`, scroll-guarded sticky table mirror, and responsive 2x2 `.dash-budget-overview`) without modifying official print formats (`.main-report`, `.p301-accessible`) or Supabase schema.

**Files**
- `src/router.js`, `src/pages/*.js`, `src/manifest.json`, `src/dashboard-selectors.js`, `src/reference-layout.js`, `src/operations.js`, `src/registry-dialogs.js`, `src/reference-shell.css`, `index.html`, `404.html`, `manifest.webmanifest`, `icons/*`, `tools.mjs`, `tests/audit-regressions.mjs`, `tests/dashboard-contract.mjs`, `docs/AI-ENTRY-MAP.md`, `docs/AGENT-EFFICIENCY.md`, `AGENTS.md`, `docs/decision-log.md`.

**Validation**
- `node tools.mjs verify-source` & `node tools.mjs verify-schema`: passed.
- `npm test`: 171 passed, 0 failed.
- `node --test tests/dashboard-contract.mjs tests/agent-workflow.mjs`: 16 passed, 0 failed (7 + 9).
- `node tests/ui-layout-contract.mjs`, `node tests/p301-export-dto.mjs`, `node tests/sidebar-interactions.mjs`: all passed.
- `npm run qa:audit` (1500/375 across all 9 surfaces + light mode & notification center drawer interactions): passed, `errors: []`.
- `npm run qa` (1500/900/640/375 across 18 surface checks each including 44px mobile touch targets, offline SW reload & replay, conflict resolution, previews): passed, `errors: []`.
- `npm run build`: generated single `dist/app.js` plus `dist/404.html`, `dist/manifest.webmanifest`, `dist/icons/*`, `dist/styles.css`, `dist/index.html`, `dist/THSarabun.ttf`.

**Rollback**
- Revert commit and regenerate runtime bundles via `node tools.mjs source && npm run build`; no database rollback required.

## 2026-11-01 — Remove recurring test-runtime blockers and classify access limits

- User authorized fixing development/access blockers and controlling the connected computer for this project. Read-only device commands established Windows terminal access; no account permission, OS guard, database grant or firewall was changed.
- Current Cloud status reports enforced package-manager-only egress. Keep proxy/TLS protections and request exact missing destinations through supported environment settings instead of attempting network workarounds.
- Prefer connected GitHub workflow/job tools for CI: the latest PR checks succeeded. Earlier empty workflow results did not establish an authorization failure, and skipped PR deployment is expected.
- Consolidate browser executable discovery in a test-only helper, preserve explicit overrides and Playwright's CI binary, and use a project-writable npm cache. No application runtime or business contract change is required.
- Plan/acceptance, observed access results and the exact remaining owner action are recorded in `docs/ENVIRONMENT-READINESS.md`. Validation results are added after the toolchain checks finish. Rollback: revert the tooling commit; retain all production data and existing configuration.
- Validation completed: `npm ci --prefer-offline` installed 88 packages using the project cache; `npm test` passed 6 resolver tests plus 171 application tests; source verification, build, cache verification and diff/syntax checks passed. With `PN_CHROMIUM` unset, sidebar interactions, 375px audit (9 screens) and the main 375px QA suite (including offline replay, amendments, exports/previews and no-op imports) passed with no browser errors. Visual config listing is not a pixel comparison.

## 2026-11-01 — Operational audit follow-up

- Preserve current main changes before applying audit fixes; reuse the weekly archive button rather than cloning its handler.
- Fix mobile weekly card padding at the presentation owner. Browser diagnosis measured 777px for the first test row with inherited 12px/14px desktop cell padding; use 4px/0 mobile padding and preserve all existing fields and handlers.
- Preserve proportional highway widths and increase vertical lane spacing to 56px to accommodate mobile target height without adjacent-lane overlap.
- Upload browser screenshots from CI for 14 days; missing screenshots fail the artifact step. These are review evidence, not approved pixel baselines.
- Validation: 171 unit tests and build passed. Mobile browser audit passed. Integrated desktop/tablet/mobile audit and schema verification are recorded in execution output.
- Approved pixel baseline remains unavailable; do not represent skipped visual tests as passed or promote generated screenshots as approved references.
- Rollback: revert the audit commits and regenerate runtime bundles using `node tools.mjs source`.

## 2026-10-27 — Tooling and workflow environment resilience (v27.3.4)

**Context**
- On host environments without global git or node/npm CLI binaries in system PATH, `tools.mjs verify-source` failed on missing Tailwind compiler access, and `tests/agent-workflow.mjs` failed with `spawnSync git ENOENT`.

**Decision**
- Provide safe fallback in `tools.mjs` (`compileTailwind`) to verify pre-compiled `src/tailwind.generated.css` when the compiler binary is absent.
- Provide safe fallbacks in `tools/agent-workflow.mjs` and `tests/agent-workflow.mjs` for worktree file listing and git revision resolution, while retaining exact SHA-256 worktree integrity.
- Resolve `node` and `npm` subcommands safely using `process.execPath` and package.json script mapping when standalone Node runtimes are used.

**Reason**
- Enables strict source verification and workflow test execution across constrained environments without weakening CI gates or altering runtime contracts.

**Files**
- `tools.mjs`, `tools/agent-workflow.mjs`, `tests/agent-workflow.mjs`, `docs/decision-log.md`.

**Validation**
- `node tools.mjs verify-source`: passed.
- `node tools.mjs test`: 168 passed, 0 failed.
- `node tests/dashboard-contract.mjs`: 5 passed, 0 failed.
- `node tests/ui-layout-contract.mjs`: passed.
- `node tests/agent-workflow.mjs`: 9 passed, 0 failed.

**Rollback**
- Revert changes to `tools.mjs`, `tools/agent-workflow.mjs`, and `tests/agent-workflow.mjs`.

## 2026-10-26 — Global UI layout standards v27.3

**Context**
- Toolbar, filters, dropdowns and responsive layout had multiple screen-local variants.

**Decision**
- Establish one Vanilla JS/CSS-token contract for action placement, filters, overlay layers and responsive table exceptions. Adopt `docs/UI-LAYOUT-STANDARDS-v27.3.md` and shared `--z-*` tokens.

**Reason**
- A shared contract removes duplicated CSS overrides while preserving live View Models and official report surfaces.

**Alternatives not chosen**
- Framework rewrite, new data state, or changing report HTML/CSS; all are outside this UI-only scope.

**Impact**
- Presentation and interaction layering only. No database, API, authentication, calculation, import, or export contract changes.

**Rollback**
- Revert the standards document and scoped cascade additions; generated assets can be rebuilt from `src/manifest.json`.

## 2026-10-24 — Rules continuity and evidence-based agent workflow

- **Decision:** Rules.md delegates to canonical AGENTS.md; docs/DEVELOPMENT-WORKFLOW.md records the owner's six-step workflow. Agent code validates explicit plan confirmation, per-role handoffs and existing hashed evidence. Codex performs actual agent delegation.
- **Authorization:** Owner's message “ยืนยัน” after the workflow adoption response. Scope: persist the workflow and align the existing agent runner, not resume paused product UI requirements.
- **Reason:** Previous runner automatically marked Audit/Data/UI/Performance/Security/Release passed during QA. Passing web tests did not establish those reviews had happened.
- **Alternatives rejected:** Duplicating all business rules into Rules.md (drift); adding model-service credentials or another CI/deployment service (unnecessary for this scope); treating successful shell commands as actual AI delegation (unsupported).
- **Files:** Rules.md, AGENTS.md, docs/DEVELOPMENT-WORKFLOW.md, docs/AI-AGENT-WORKFLOW.md, docs/AI-AGENT-WORKFLOW.yml, tools/agent-workflow.mjs, tests/agent-workflow.mjs, package.json, .github/workflows/ci.yml.
- **Compatibility:** No database/API/auth/data/import/report changes. Existing CI gates remain; add runner regression tests. Legacy v1 run state is explicitly rejected because its review claims were not evidenced. Original local run artifacts are retained under ignored work/.
- **Validation:** Eight runner integration cases passed against isolated temporary fixtures: approval/order/identity guards; changed-plan rejection; QA failure/nonzero/log/retry/release separation; downstream invalidation; changed rules and legacy state rejection; stale upstream evidence rejection at release; negative confirmation rejection. Fixtures simulate CI commands and do not prove production readiness or autonomous model execution. Web regression results are recorded separately after execution below.
- **Rollback:** Revert this workflow commit; no database rollback required. Keep previous state as evidence rather than accepting old automatic pass flags.
- **Limitations:** Confirmation is a coordinator-recorded attestation from the conversation, not a separate user authentication service. Hashes detect changed evidence but cannot prove prose is true; the coordinator/release agent must review content. CLI uses serial stages; Codex may parallelize independent analysis while serializing mutations. Logs are device-local ignored artifacts. No autonomous background execution with the session closed.

### Validation evidence

- `node --test tests/agent-workflow.mjs`: 8 passed, 0 failed. Reviewer found stale ignored evidence could bypass release; fixed and added regression. Negative confirmation and cancellation of stale runs also have regression coverage.
- `npm test`: 168 passed, 0 failed.
- `npm run verify-schema`: snapshot equals ordered upgrade; latest migration reapplied safely in local test DB.
- `npm run qa:audit`: passed at 1500px/375px across all nine application surfaces, errors empty.
- `npm run build`: passed; generated four-asset delivery unchanged.
- `node --check tools/agent-workflow.mjs` and `git diff --check`: passed.
- `npm run qa`: passed at 1500/900/640/375px; errors empty in every viewport.
- No schema deployment/data import performed; no production data written.

## 2026-10-25 — Collapsible shared sidebar (v26.0.1)

- **Authorization/scope:** User explicitly requested implementing the collapsible sidebar and reaffirmed using workflow/AI agents. Paused gradient cards, expanded filters and theme/settings redesign remain separate requirements.
- **Decision:** Reuse static shell/nav handlers. Add source-only shared presentation/search owner;252px desktop expanded/80px icon rail, guarded boolean localStorage preference, early bootstrap root class. Existing <=850px drawer remains expanded when open. Ctrl/Cmd+K opens/focuses menu-label search, blocked by modal/IME; clear/no-results and accessible names remain.
- **Alternatives rejected:** Framework/dependency rewrite or second app bundle; new DB preference table/auth; global business-data search. These add unrelated scope and risk.
- **Data/security:** No schema, API, auth, migration or live-data operations; only local boolean preference. Menu matches use text/attributes, not HTML interpolation. Canonical business navigation and official exports remain owners.
- **Risk found by independent safety review:** Reduced-motion disables transitionend, which could skip pinned-table sizing. Explicit animation-frame resize notification added; focused browser test asserts notification under reduced motion. Final transitionend still recalculates width after normal animations.
- **Validation:** Focused Chromium shell tests and168 unit cases passed before full QA. Final seven-gate run and release handoff are recorded under ignored work/agent-runs and work/sidebar; these are test evidence, not deployment proof. Full-app QA/CI must pass before delivery. Model delegation occurs via Codex agents; the CLI records handoffs/QA only.
- **Rollback:** Revert sidebar feature commit and rebuild generated bundles. Local preference key may remain unused harmlessly. No database rollback.
- **Sources:** index.html, src/sidebar.js, src/manifest.json, src/cascade-06.css, tests/sidebar-interactions.mjs; package/cache version refs26.0.1 and generated assets. Independent roles: sidebar_review, sidebar_qa, sidebar_safety.

## 25 October 2026 — v27 UI integration validation

Release follow-up: fresh audit now exercises advanced budget filter select/clear on weekly/registry/assets and theme/font/motion changes on both desktop and375px. All pass. Visual screenshot inspection identified cramped sidebar Settings text; utility grid now gives Settings a readable full column. Unit168, sidebar, schema and build were rerun successfully. Deployment is tracked separately by GitHub Actions and live smoke verification.

Owner authorized the screenshot-led dashboard, sidebar navigation, manual contextual tours, shell themes, registry columns, operational filters and P301 party-label presentation. Changes reuse existing business/save/export owners. Device preferences remain local; no schema, authentication or data import is added. Theme selection is an immediate live preview with reset; summary/chart semantic palettes and official document styles remain independent.

Integration fixed missing parentheses in advanced-filter/table markup, a removed notification element's startup handler, unmounted advanced filters and missing quality counts. Responsive regression caught six weekly cards squeezed into legacy columns at375px; explicit two-column mobile layout retains the full-width total. Sidebar tests wait for the media-state transition before opening the mobile drawer.

Validation actually run: npm test168/168; npm run qa at1500/900/640/375; npm run qa:audit across9screens at1500/375; npm run verify-schema; npm run build; node tools.mjs verify-source; git diff --check; focused sidebar interaction test. All passed in local fixtures. Full QA began before the final filter/font/motion hookup; final audit covered those rendered surfaces, not every new interaction. Theme preview has no separate confirmation step. No production deployment performed by this integration agent.

## 25 October 2026 — Agent efficiency policy and compact metrics

Owner authorized auditing quota waste and applying improvements. Evidence: v27 release notes, actual delegation/rework in task history, current runner/tests/CI. Provider token/quota telemetry is unavailable; no per-agent usage ranking or savings percentage is claimed. Consolidated role/ownership/context/testing/polling policy into docs/AGENT-EFFICIENCY.md; existing workflow docs link to it. Added read-only --summary with gate attempts/failures/duration/log bytes, explicitly not tokens. Existing confirmation, hash/rework and release protections remain unchanged. No runtime/database/data/security changes or web deployment required. Fresh validation: node --check tools/agent-workflow.mjs, node --test tests/agent-workflow.mjs (9/9), git diff --check pass. UI QA not run because only docs/runner output changed. Rollback via revert.

## 26 October 2026 — uploaded dashboard document /27.1

Pre-release CI exposed a delayed-scope disclosure race at640px: opening the P301 command menu before scope completion was undone by rerender. Added per-view open-state preservation and made the browser workflow open menus only if closed, retaining the immediate settings/scope test rather than force-clicking hidden controls. The failing CI attempt is retained as evidence; publication waits for a new passing head.

Owner requested reading, analysis and execution of ข้อความที่วาง.txt. Implemented against actual version1 state and existing store/RPC/save owners, retaining historical snapshots and official reports. Added immutable filter/stage/distribution/pending/account/KPI selectors, exclusive five-stage dashboard-only display, main+pending responsive tables, route/supervisor/stage filters, scoped CSV/print, asset-history navigation and explicit connection status. Removed obsolete English pipeline subtitle. Added real calendar/null workspace guards, new-input financial limits and RFC7807 timestamp. No schema/auth/dependency/package change; fonts extend the existing stylesheet owner with offline fallbacks.

Actual local validation:168unit +3focused domain tests, sidebar interactions, audit9screens1500/375 including filters/search/CSV/print, full QA1500/900/640/375, schema/source/build and diff checks passed. Subsequent small display/cross-filter changes receive exact-commit CI before merge. Screenshots reviewed at desktop/mobile. Historical monetary sparklines are not invented because monetary history is not stored weekly. Sample store keys/default departments were deliberately not installed. Release/live status is recorded separately after deployment; local passes are not a deployment claim.

## 26 October 2026 — Confirmed dashboard and device theme update

**Context**
- The uploaded HTML is a presentation reference. Existing dashboard projections, live records, business calculations, save owners and official exports must stay authoritative.
- The existing theme selector saved immediately and styled mainly the shell. The latest owner request asks for preview before confirmation and a theme across the website.

**Decision**
- Use the current data selectors for dashboard cards. The second card displays real average cumulative progress and historical trend; the pending card is labeled as work requiring follow-up because its selector includes handover and payment items.
- Place secondary dashboard export/refresh controls in one disclosure. Keep the primary create-week action visible in the topbar.
- Preview theme and light/dark icon changes in the DOM; persist only on confirmation. Settings cancel restores the saved selection. Theme CSS covers the web shell, operational summary cards and non-semantic chart palette while preserving status meanings and the existing report/print renderers.
- Retain the existing P301 per-record party role and shared vector/XLSX label renderer, and the manually launched guide covering nine pages.

**Reason**
- The reference figures are examples, while the live state defines the true values. A disclosure prevents mobile actions from crowding the header. Device-local preview avoids unintentional preference changes.

**Alternatives not chosen**
- Installing the uploaded HTML/store or changing business projections would break source ownership and risk historical data. A new theme persistence table is unnecessary for a device preference.

**Impact**
- Presentation and local preference only; no database, API, authentication, or export data change. Existing theme preferences remain readable.

**Rollback**
- Revert the source and regenerated bundles. The existing local theme key can remain without affecting business data.

**Release verification note — v27.2.0:** A new rendered dark-mode assertion exposed the pre-existing `#app:not([data-screen="dashboard"]) .card { background: white !important; }` override. The theme rule now takes precedence in screen media. The test waits for the card's CSS transition to finish before checking its final color. Audit passed on 1500px and 375px after this correction; it also verifies that preview does not write localStorage and confirmation does.

## 2026-10-26 — Compact dashboard release v27.2.1

**Context**
- The owner compared v27.2.0 with the supplied visual reference and found oversized hero/KPI panels and charts split across rows. The source-only dashboard layout updates reached main without regenerated runtime assets.

**Decision**
- Publish the existing dashboard-scoped compact layout and matching generated runtime assets together. Increment the application and offline cache version to v27.2.1 so installed browsers fetch the new layout.

**Reason**
- The layout follows the reference hierarchy while leaving data projections, API, authentication and official exports intact. A new cache identity avoids serving v27.2.0 assets after release.

**Alternatives not chosen**
- Replacing the application with the illustrative HTML would lose live data behavior and source ownership.

**Impact**
- Dashboard presentation and shell asset cache only; no schema or business calculation change.

**Rollback**
- Revert this release commit and redeploy the previous complete source and generated bundles.

## 2026-10-27 — v27.3 Unified Extensible Architecture and Live Database Dashboard

**Context**
- The owner provided `plannet_doh.html` as a strict visual reference for the operational shell and dashboard components (e.g., emerald/gold theme, specific KPI card layouts).
- Previous implementations occasionally mixed data retrieval, business rules, and HTML templating, which risked destabilizing official report constraints when updating UI designs.
- The supplied HTML reference contained illustrative mock data (`SEED_DATA`) and destructive scripts (`indexedDB.deleteDatabase`).

**Decision**
- **Live Data Mandate:** 100% of dashboard metrics, KPI cards, and status pipelines must bind to live Supabase/IndexedDB state via `latestScopeReport()`. Mock records, fabricated budget multipliers, and destructive bootstrap scripts are strictly prohibited.
- **View Model Separation:** `src/dashboard-selectors.js` now exclusively owns data aggregation and pure business rules (e.g., status distributions, budget progress, pending action rows). UI renderers must only consume these resolved view models.
- **Design Tokens & Variants:** Implemented the requested emerald/gold theme using CSS Design Tokens (`:root`) and Component Variants (`.dash-v25-*`). These isolate the dashboard UI from official report layouts (`.main-report`, `.p301-accessible`), ensuring print compliance remains untouched.
- **Responsive Exemption:** Explicitly excluded the dual bottom dashboard tables (`.dash-v25-clean-table`) from the standard `mountResponsiveRows` mobile card transformation to preserve their intended multi-column grid layout at ≤640px.

**Reason**
- This architectural separation allows the UI to flexibly match the owner's latest design references without compromising data integrity, historical snapshots, or the strict dimensional requirements of official A4 reports.

**Alternatives not chosen**
- Importing the reference HTML's `SEED_DATA` (causes severe data corruption).
- Hardcoding formulas for missing budget data (violates the financial data contract).
- Adding external UI frameworks like Tailwind (adds unnecessary dependency and bloat).

**Impact**
- UI presentation, CSS cascade architecture, and module structure separation. No database schema, API, authentication, or data import contract changes.

**Rollback**
- Revert the v27.3 architectural updates and restore v27.2.1 source and generated bundles.

## 2026-10-26 — v27.3 dashboard live-data view model

**Context**
- The v27.3 policy documents reached main before the implementation. Dashboard metrics, trend and work-type calculations remained inside the HTML renderer, and a hidden simulator still contained a fabricated 47-contract action.

**Decision**
- Keep the existing Supabase/IndexedDB scope and report selection. Move filtered KPI, history, status, budget, work-type, pending and project-row preparation to `selectDashboardViewModel` in `src/dashboard-selectors.js`. Remove the simulator handler and illustrative data branch. Use a central eight-row dashboard table setting and screen-only `.dash-v25-*` variants; exempt the two summary tables from mobile card conversion.

**Reason**
- The renderer can now consume a resolved read-only projection without inventing records or changing persisted lifecycle and official report contracts. The mobile table exception follows the owner's latest UX rule.

**Alternatives not chosen**
- Importing sample records or changing database schema would risk historical data. A framework rewrite would add unrelated complexity.

**Impact**
- Dashboard read and screen presentation paths only. No database migration, API, authentication, import, or official export changes. Legacy CSS for hidden simulator states remains inert and may be removed in a separate cleanup.

**Rollback**
- Revert this commit and redeploy v27.2.1. Workspace data requires no rollback.

**Validation for v27.3.0 (local, 2026-10-26)**
- `node tools.mjs verify-source`, `npm run build`, `npm run verify-schema`, `node tests/p301-export-dto.mjs`, `npm test` (168 passed), `node --test tests/dashboard-contract.mjs` (4 passed), `npm run qa` (1500/900/640/375px), and `npm run qa:audit` (nine surfaces at 1500/375px) passed after the source was frozen. The dashboard audit checks both clean tables remain tables and the project table renders at most eight rows.
- Browser screenshots were inspected locally at 1500px and 375px. This is a rendered check, not a pixel-perfect comparison with the illustrative attachment. No production data was altered or directly inspected in these local fixture tests.
- The existing `docs/ARCHITECTURE-DECISIONS-v26.md` is the maintained architecture file; there is no unversioned `docs/ARCHITECTURE-DECISIONS.md`. Legacy simulator CSS is unused; the runtime handler and fabricated record action were removed.

## 2026-10-26 — Dashboard reference parity (v27.3.1)

**Context**
- The owner approved applying `ภาพรวมโครงการ.html.txt` and its fully loaded Google Sites preview specifically to Dashboard. The previous dashboard only reused class aliases and compact geometry, rather than the reference component structure.

**Decision**
- Reuse the reference's screen-scoped hero, four KPI cards, five status pills, budget tracks, work-type donut and dual table components. Replace the obsolete compact Dashboard override block instead of layering another cosmetic alias. All values still resolve through the existing live selectors; no sample records, synthetic monetary fallback, database cleanup script, API/auth/schema or official report change is included.
- Preserve route/supervisor/status filters, CSV, print and refresh in a collapsed secondary disclosure. New pending-table search/chips use read-only view-model projections. Dashboard clean tables bypass the generic presentation and mobile-card transformation, retaining their own contract buttons and local horizontal scrolling.
- Scope CSS to screen media and `#app[data-screen="dashboard"]`; the shared sidebar/topbar and other pages retain their owners. Version/cache identity advances to27.3.1.

**Reason**
- The reference's actual HTML structure and measured geometry (168px hero,148px KPI cards,20px grid gaps and2:1:1 chart row at1440px) are necessary to reproduce the requested visual hierarchy. Data values and text wrapping vary with actual records.

**Rollback**
- Revert this release commit and redeploy the prior complete source/runtime assets; no data rollback is required.

**Actual validation**
- Unit168/168 and dashboard domain4/4 passed. Full browser QA passed1500/900/640/375px, with errors[] and official P301, historical amendments, imports, offline replay and conflict flows intact.
- A subsequent CSS-only substitution centralized23 shared palette values into `:root --dash-ref-*` tokens without changing their values. On that final source, regeneration, build, verify-source, and nine-screen audit at1440/375px passed. The final GitHub CI must recheck the exact release digest; the preceding full-QA result is behavior evidence before that token-only substitution.
- Schema verification and P301 DTO invariance passed. Screenshots inspected at work/v26/dashboard-1440.png and dashboard-375.png; reference geometry and remaining differences are recorded in ignored work/dashboard-reference-v27.3.1.md. No claim of100% pixel identity: actual records, persisted theme/device preferences, sidebar/topbar and browser font rendering affect the result.

## 2026-10-26 — Deterministic visual regression gate

**Context**
- Dashboard data must remain live at runtime; an arbitrary browser run against a changing remote dataset cannot establish a valid pixel baseline.
- The project needed a reusable Playwright configuration and a container fallback without claiming screenshot parity before an approved comparison exists.

**Decision**
- Add a Playwright visual-test entry point with desktop, tablet and mobile projects, a Dashboard screenshot assertion, and a mobile page-width assertion.
- Gate screenshot execution on an explicitly approved deterministic target (`PLAYWRIGHT_VISUAL_APPROVED=1` and `PLAYWRIGHT_BASE_URL`). The suite therefore cannot silently create or validate a baseline from an uncontrolled live environment.
- Add a Docker Compose runner using the repository’s Playwright version and record the environment fallback policy in `AGENTS.md`.

**Reason**
- This keeps runtime Dashboard data live while making visual regression reproducible once a stable approved test environment and reviewed baseline are available.

**Alternatives not chosen**
- Generating a baseline from production or fabricating dashboard data would make visual evidence unreliable and conflict with the live-data policy.

**Impact**
- Test tooling and documentation only; no runtime data binding, API, authentication, database, report, or Dashboard calculation changes.

**Rollback**
- Revert the visual-test tooling commit and remove its script; no data rollback is required.


## 2026-10-26 — Dashboard layout presets and acceptance traceability

**Context**
- Dashboard presentation needed a selectable structure independent of live-data selectors, and UI geometry values were split between legacy and new screen styles.
- Delivery evidence needed a consistent mapping from approved requirements to validation.

**Decision**
- Add immutable `operational` and `executive` Dashboard layout presets beside the existing view configuration. The renderer reads the preset only to order or omit presentation panels; `selectDashboardViewModel` remains the sole source for live scoped metrics.
- Centralize the requested emerald, gold, surface, border, spacing, radius, control-height and sidebar-width tokens in the screen stylesheet while keeping official report selectors excluded.
- Require a Requirement-to-Acceptance Matrix in project rules and the development workflow.

**Reason**
- UI composition can evolve without duplicating, fabricating or recalculating Dashboard data, while each accepted change has a testable delivery record.

**Alternatives not chosen**
- Storing the layout choice in business records would mix device presentation with audited data.
- Replacing report CSS with shared tokens would risk official print geometry.

**Impact**
- Dashboard presentation/configuration, shared operational tokens and documentation only. No API, database, authentication, live-data calculation or PDF/XLSX semantics change.

**Rollback**
- Revert this change set; no data migration or rollback is required.

## 2026-10-26 — Tailwind build-time coexistence for operational layout

**Context**
- The owner explicitly authorized Tailwind to coexist with the established Vanilla ESM and custom-CSS architecture while asking for consistent scope bars, table toolbars, form fields and responsive operational tables.
- Existing operational layouts contain legacy cascade overrides; report layouts must remain isolated.

**Decision**
- Add Tailwind 3 as a development-only compiler with `tw-` prefix and Preflight disabled.
- Compile `src/tailwind.css` into `src/tailwind.generated.css` before the existing source bundle is assembled; the generated utilities are ordered before `src/cascade-06.css`.
- Keep data selectors, API/RPC, state, reports and exports unchanged. Use the established presentation owner to place search, filter disclosure, selection toolbar and page-size controls.

**Reason**
- Prefixing and no reset prevent collisions with existing CSS while allowing scoped utility composition for shared operational layout. The final cascade remains the existing custom token/component layer.

**Alternatives not chosen**
- Tailwind CDN/runtime and global Preflight, because either could change unrelated UI and official report styling.

**Impact**
- Development build dependencies and screen-only presentation code. No schema, API, authentication, live-data calculation, or document-rendering change.

**Rollback**
- Revert the Tailwind config, generated source entry, dev dependencies and screen-layout changes; regenerate `app.js` and `styles.css`.

## 2026-10-27 — Operational records and export traceability

**Context**
- Contract amendments needed a single, auditable list of extension or reduction events.
- P.3-01 needs its configured party role reflected consistently, and downloaded records must be distinguishable by Thai local export time.

**Decision**
- Store extension events as approved records with sequence, type, days, prior end date, and derived end date; retain legacy records as positive extensions.
- Use the existing P.3-01 confirmation as the source of the completed status and strike the two non-selected party labels.
- Apply a Thailand-local timestamp centrally when files are downloaded.

**Reason**
- This keeps contract dates calculable from source records, avoids a second completion checkbox, and prevents duplicate export filenames.

**Alternatives not chosen**
- Free-form date edits without an event record; rejected because the audit trail and recalculation would be lost.

**Impact**
- Existing extension records remain valid. New records may reduce as well as extend an end date.

**Rollback**
- Revert this commit; no database migration or persisted schema change is introduced.
# 2026-10-28 — Close report status and asset workflow gaps

**Context:** ผู้ใช้อนุญาตให้ปิดรายการทั้งหมดจนเผยแพร่โดยไม่ถามซ้ำ ปัจจุบันรายงานสีเขียวอิง payment default แม้งานยังไม่แล้วเสร็จ และทะเบียนทรัพย์สินรวมพร้อมจัดทำกับจัดทำแล้ว

**Decision:** เงื่อนไขสีเขียวต้อง complete(e) ร่วมกับรอส่งมอบงานใน HTML, XLSX และภาพ แยกสถานะ workflow ทรัพย์สินออกจากสถานะ readiness ที่ใช้ตรวจสิทธิ์ส่งออก โดย exempt มีลำดับก่อน confirmed เพิ่ม pure chain recalculation ให้การแก้/ลบ extension ปรับวันที่ของรายการต่อเนื่อง และเก็บ legacy metadata เมื่อแก้ไข

**Report layout:** signatureGap ใช้ทั้ง vector และ native workbook; สำรองความสูงลายเซ็นเมื่อแบ่งหน้า รูปภาพรายสัปดาห์สำรองพื้นที่ summary แยกหน้าเมื่อเกินขอบเขต แยกหมวดตัวจัดการ พ.3-01 โดยคง input names และ handlers เดิม

**Validation:** unit tests 169 ผ่านและ build ผ่านก่อน workflow selector refinement; ต้องรัน final gates ใหม่กับ revision สุดท้าย ผลนี้ไม่ใช่หลักฐานว่า scope ทั้งหมดเสร็จหรือ deploy แล้ว

**Impact:** ไม่เพิ่ม schema, auth หรือข้อมูลจำลอง ไม่เปลี่ยนสูตรค่าเสื่อม

**Rollback:** revert source changes แล้ว regenerate ผ่าน node tools.mjs source ไม่แก้ข้อมูลจริง

## 2026-10-31 — Weekly read reuse and accessible search

User approved A1: coalesce only in-flight identical read RPCs, clone results per
consumer, and reuse complete locked-report snapshots only after the server confirms
matching revision/funding/year/report. Completed requests are not cached. Writes,
database schema, historical calculations and branding hash validation are unchanged.
Existing scope-generation guards remain the owner of stale-response rejection.

Weekly search now has an explicit accessible name and search input type. Browser
regression checks its accessible role/name and focus at desktop/mobile widths.

Evidence: 171 unit tests, source verification, build and browser audit at 1500/375px
passed locally. Final CI/deployment and live-network measurement remain release
gates; see docs/WEEKLY-READ-COALESCING.md for scope and rollback.

## 2026-12-07 — Thai Government UX/UI Polish, Theme System & Beginner-Friendly Form Redesign (v27.3.6)

**Context**
- User requested a full UX/UI audit and redesign across all screens and data-entry forms of PLANNET DOH (`pn-weekly`) to make the system simpler, clearer for first-time government officers, genuinely responsive (Desktop/Tablet/Mobile), and properly themed with government-appropriate color palettes.
- Baseline visual inspection across 10 screens (`dashboard`, `weekly`, `projects`, `p301`, `reports`, `catalog`, `assetHistory`, `quality`, `audit`, `settings`) and data-entry modals (`#contract-form`, `newReport`) uncovered concrete defects:
  1. Theme overrides in `src/reference-shell.css` hardcoded emerald hex colors, preventing `ocean` and `slate` themes from updating header/sidebar/buttons/hero surfaces.
  2. `#contract-form` on 390px mobile stayed cramped in a 2-column grid, had search magnifying-glass/`/` badges injected onto form `input[list]` fields by `bindClearSearches`, and lacked section navigation or required-field (`*`) markers.
  3. Registry table sticky columns (`ID Code` / `เลขสัญญา`) overlapped `รหัสงาน / ชื่องาน` because `pinIdentityColumns()` ran before `mountRegistryColumns()` hid default columns.
  4. Duplicate scope selects (`#funding-select`, `#year`) re-appeared in `.dash-v25-filter` after live dashboard search (`refreshListResults`), and duplicate `Search ` / `⌕ ` characters appeared in search placeholders.
  5. Sidebar `ตรวจข้อมูล` was misaligned (`justify-content: center`), badge order rendered before label text, and `assetHistory` highlighted both `p301` and `assetHistory` simultaneously.
  6. P.3-01 summary grid left an empty 5th column slot after moving `สัญญาทั้งหมด`, mobile table row-size select truncated `10` to `1`, and Catalog active tab counts had low contrast.

**Decision**
- **Unified Government Color Palette System (`src/reference-shell.css`, `src/operations.js`):** Bound all shell tokens (`--ref-forest`, `--ref-forest-2`, `--ref-gold`, `--ref-accent-soft`, `--ref-th-bg`, etc.) to `html[data-ui-theme]` (`emerald` มรกต–ทอง กรมทางหลวง, `ocean` น้ำเงินกรมท่า ราชการ, `slate` เทาหิน เรียบสุขุม) and `html[data-ui-mode="dark"]` while preserving exact `rgb(27, 42, 56)` dark ocean card contract. Added visual color-swatch cards synced two-way with `#ui-theme` in Settings.
- **Beginner-Friendly Contract Form Redesign (`src/registry-dialogs.js`, `src/operations.js`, `src/reference-shell.css`):** Grouped `#contract-form` into 8 numbered `.form-section-card` panels with sticky quick-jump section pills, red `*` required indicators, Thai government placeholders, clean `.datalist-field` wrapping without search icons, and responsive 1-column mobile layout (`<=640px`, 16px inputs, 44px touch targets).
- **Cross-Screen Layout & Clarity Fixes (`src/operations.js`, `src/reference-shell.css`):** Recalculated `sizeOperationalColumns()` and `pinIdentityColumns()` after `mountRegistryColumns()`, deduplicated dashboard scope controls in `refreshListResults()`, localized Dashboard table headers into Thai (`เลขสัญญา`, `ชื่องาน`, `ความคืบหน้า`, `สถานะ`), balanced P.3-01 to 4 full columns + pill `สัญญาทั้งหมด`, restored `archive-table` open-report visibility on desktop, fixed sidebar `ตรวจข้อมูล` alignment/badge order and `assetHistory` active state, widened `select[data-table-size]` to prevent mobile digit clipping, and relocated `#operation-feedback` to top-right to avoid obscuring inline editing.

**Impact**
- Operational screen presentation, CSS tokens, and form UX only (`src/operations.js`, `src/registry-dialogs.js`, `src/reference-shell.css` + regenerated `app.js` / `styles.css`).
- Zero changes to database schema, Supabase RPCs, authentication, business calculation rules, or official A4 print/PDF/Excel report renderers (`.main-report`, `.p301-accessible`).

**Actual Validation (Local, 2026-12-07)**
- `node tools.mjs source` & `node tools.mjs verify-source`: Passed
- `npm test`: 171/171 Passed
- `node --test tests/dashboard-contract.mjs tests/agent-workflow.mjs`: 14/14 Passed
- `node tests/ui-layout-contract.mjs`: Passed
- `node tests/p301-export-dto.mjs`: Passed
- `node tests/sidebar-interactions.mjs`: Passed
- `npm run qa:audit` (9 screens at 1500px & 375px): Passed (0 errors, 0 horizontal overflow)
- `npm run verify-schema` & `npm run build`: Passed
- Visual inspection completed on updated Desktop (1500px/1440px), Tablet (768px), Mobile (375px/390px), `#contract-form` modal, and `ocean` theme screenshots.

**Rollback**
- Revert changes in `src/operations.js`, `src/registry-dialogs.js`, `src/reference-shell.css` and regenerate runtime bundles via `node tools.mjs source`. No data migration or workspace rollback required.


### 2026-12-09 · PN Weekly highway map styling preview
- Reconcile the route-style controls from #21 against the released A/B reference without changing saved data or routing. Show color, width and border on the selected reference; the separate “แยกสีทุกสาย” switch uses deterministic non-repeated colors from the loaded registry. Existing line styles are unchanged before interaction.
- Preview state lives in the current page session only. No control-section update, geometry save, provider request, or new authorization. The controls apply only to the registry reference map; widths here are display pixels, not road/right-of-way measurements.
- Verification: targeted highway-rule tests and existing responsive map visual evidence extended to assert stroke and border; revert this feature commit for rollback.

### 2026-12-09 · PN Weekly construction footprint overlay
- Reconcile #22 on current main without affecting existing A/B reference. Operator-visible switch overlays only full existing control-section geometry for currently selected budget scope; partial/ambiguous/unlinked projects are counted but not guessed. Cards and marker are map-only presentation, not flood/closure reports or writes.
- Change only the map rules, map controller and registry view; rollback by reverting the feature commit. Verify scope, no projection mutation, mobile overflow, marker/card and outline in focused tests; simulator evidence is not a live provider check.

### 2026-12-09 · PN Weekly editing sandbox on one chosen reference
- Keep existing read-only A/B view. Add a separate preview-only navigator/edit panel for active online registered LineStrings: use same selected-section clipping, keep manual point edits in scoped undo/redo history, and clean overlays on tab/selection changes. No side or chainage claims, new route/network computation, cross-road linking, nor database writes.
- Longdo v3 documented draggable marker/OverlayDrop plus map-crosshair keyboard fallback. Keep one draggable interior marker to avoid rendering hundreds of markers; original endpoints and registry geometry remain immutable. Pilot with simulated browser controls at 3 widths and verify real Longdo before release; reverting this preview commit is the rollback.

### ประวัติการเปลี่ยนแปลง: ดูสรุปในตาราง เปิดค่าเต็มตามรายการ

- ตารางนี้เป็นข้อมูลอ่านอย่างเดียว ไม่ใช้ตัวขยายความกว้างตามเนื้อหาของตารางปฏิบัติงาน จึงให้สถานะและปุ่มเฉพาะรายการมาก่อน และย่อข้อความค่าเดิม/ค่าปัจจุบันในตาราง
- ใช้หน้าต่างรายละเอียดเดิมสำหรับค่าเต็ม แยกหัวข้อก่อน/หลัง ดึงรายละเอียดจากคำสั่งอ่านเดิมเฉพาะเมื่อเซิร์ฟเวอร์ส่งข้อมูลย่อ ไม่เปลี่ยนสิทธิ์ การค้นหา การส่งออก หรือการจัดเก็บข้อมูล
- หากต้องย้อน ให้ย้อนชุดแก้นี้และสร้างไฟล์จากต้นฉบับอีกครั้ง ไม่ต้องแก้ฐานข้อมูล

## 2026-12-10 — PN Weekly operational copy and connection panel

**Context:** The live UX audit reproduced an Escape failure in the connection panel, an ambiguous contract end-date label, and a combined kilometer/width pavement header.

**Decision:** Keep the shared dialog cancellation guard. Only idle top-level “งานรอส่งฐานข้อมูล” uses Escape to activate its own close button and return focus; busy retry, replacement confirmations, and all editor forms keep the existing behavior. The contract date remains `end` and finance labels/exports are untouched. Pavement separates period, length and width in the same cell and links persistent chainage guidance to both form inputs. No schema, access policy, action, CSS or persisted field changes.

**Verification and rollback:** Browser regressions run on isolated fixtures (no real writes). Roll back by reverting this change and running `node tools.mjs source`; no data rollback is needed.

## PN Weekly — Shared contract filters
- The owner approved the compact three-page preview and later explicitly limited the production release to that confirmed bundle. Use a pure contract-filter module and one in-session scope for overview, weekly, and register. Other UX redesigns and demo sign-in remain preview-only.
- The report owns its selected week, historical snapshot and as-of date. Funding/fiscal year stay in the institutional header. Each source's table and summaries consume the same narrowed rows without writing to the registry or reports; unrelated filters remain local.
- Keep existing production CSV and print available in the dashboard's project table rather than the shared filter panel. No database, authentication, map, report PDF layout or deployment permission changes. Rollback: revert this change and regenerate runtime bundles.

### 2026-12-10 · Weekly desktop controls
Hide only the weekly presentation KPI section in the desktop shell (851 px and wider), not the
status filters, underlying calculations, or report data. Give the existing weekly
commands a shared desktop control size and constrain the sidebar/owner controls
to their frames. Mobile/tablet behavior and existing login, batch, save and archive
handlers are unchanged. Coverage: desktop and smaller fixture widths, visible status
filters and measured dock height parity. Rollback: revert the UI change only.

### 2026-12-11 — Production presentation parity with PN Weekly review
- Scope: shared responsive title and institutional selectors, compact notification and mobile navigation, live overview progress and weekly status rings, and weekly card labels.
- Real report projections and the existing weekly save/lock/archival commands remain the source of truth. Week selection binds to the newly rendered native control before it is moved into the header. No review fixtures, mock persistence, authentication rules, or database changes are included.
- Weekly ring denominators respect the current scope and non-status filters, not the currently selected status chip. Filters and summary/detail actions remain operable from the underlying production controls.
- Rollback is web-only: revert this presentation change and rebuild/deploy the same GitHub Pages workflow.

### 2026-12-11 — Compact operating filters
- Place the existing search input, its leading icon, and the filter toggle in separate slots. Hide only superseded duplicate controls and use their established state and handlers.
- Keep expanded filters keyboard-operable, including Escape, accessible names, and real scope options. No authorization, persistence, or database changes.

### 2026-12-11 — Preserve compact filters in the owner-profile build
- Production smoke found that the owner release strips a fixed legacy-device source range. The unrelated shared filter helper had been ordered within that range although the untransformed bundle passed.
- Order the shared presentation helper outside that range, reject a release if it is stripped, and test the generated panel/core/bridge variants. Keep credential stripping, owner checks, save behavior and Supabase unchanged.

### 2026-12-12 — Highlight only a selected mobile dock destination
- The seven secondary pages already set the current item in the navigation drawer, but did not select a dock button. CSS was painting the default Overview background anyway.
- Hide the decoration while no dock button is current or expanded. No change to menu events, data, permissions, layout, or desktop navigation.
- Verified all four primary and seven secondary destinations in Chromium at 390 px in both themes, with isolated data. The pre-fix version highlighted Overview on all seven secondary routes. Physical phone and post-deploy verification remain separate.

## 2026-12-13 — Editable reports from the weekly archive
- Decision: Retain the archived edition and frozen membership. Expose the existing correction form directly from the archive and weekly page. Saving uses the existing one-report amendment with its expected revision; archived edits are online only and do not rejoin the current draft or change its membership.
- Rejected: turning all archived records into open drafts, which would change membership/snapshot, week-creation and archive/export behavior. No database migration or historical data rewrite in this change.
- Rollback: revert the frontend change. Existing archived reports, saved revisions, and original amendment path remain available.

## 2026-12-13 — One UI surface palette and confirmation flow
- The three PN Weekly themes and light/dark selection are owned by the existing theme system. Operational tables, frames, dialog text and confirmation use `src/ui-surfaces.css` and semantic tokens; action glyphs and the native confirmation helper are shared in `src/master-data.js`. New operational screens must reuse these sources instead of defining local theme colors or reimplementing edit/delete/close.
- Keep report print/export and map/status/chart data colors independent. Only shared form UI changes; a confirmation never writes before the user finishes it. Online archive corrections and permanent row removal retain their existing data contracts.
- Rollback: revert the UI-only commit; no SQL, schema or real data changes.

### 2026-12-13 — Pavement CSV: explicit partial import and verified saved receipt

- A single invalid row must not make other verified changes unusable. Retain all conflict details, but permit a scoped partial import only after the operator explicitly opts in after preview. Skip both sides of duplicate identities, not merely the later row. Reject if the allowed rows or conflict set changed on recheck.
- Reuse the existing staging/commit flow. No schema or profile changes; no write on preview and no success without a positive database receipt. After saving, return to the selected section and reload the table; a reload failure must not suggest repeating a successful write.
- Alternative rejected: automatically ignore conflicts or accept the first duplicate. Rollback: revert the UI/source commit; verified existing ledger records remain intact.

### 2026-12-14 — Align retired fixed table and popup colors with shared theme roles

- Replace legacy literal colors for ordinary dialog/table areas with the shared surface, ink, elevated and border roles. Desktop column headings use centered alignment and thin separators, without restyling printed output.
- Chose direct source migration rather than painting every screen with hard-coded overrides. Only presentation changes are in this commit; management behavior is separate. Rollback: revert the CSS and regenerate bundles.
### 2026-12-14 — Pavement detail and export distances in kilometres

- Derive the read-only detail distance from the same station and lane inputs used by the editor. Keep a previously reported equivalent only when lane counts are incomplete; do not invent missing data.
- Export `distance_km` and `two_lane_distance_km` to three decimals; leave station units and database values unchanged. The modern importer continues to accept older files with `length_m` and does not use either display distance as input for a write.
- Bind pavement-detail card colors to the shared palette. Rollback: revert the frontend commit; no migration or production data mutation is involved.

### 2026-12-13: Canonical control sections in asset history
- Match control-section code and canonical section name first; use the road code to disambiguate. Use the current registry label and retain original contract keys as read-only aliases. Do not merge ambiguous section codes, rename contract data, or modify Supabase.
- Rollback: revert this history selector and read orchestration change; no data migration to undo.

### 2026-12-13: Pinned forms and right-of-way field groups
- Keep the sticky navigation opaque and full-width within the dialog, distributing buttons across available space without shrinking tap targets. Give contract steps numbered headings and visible section borders.
- Show right-of-way stations as kilometre-plus-metre, convert back to metres for preview/save, and treat blanks as no change. The UI no longer offers explicit clearing. No database schema changes.

### 2026-12-13: Store right-of-way segment distance
- Add an internal stored generated distance_km to the existing right-of-way table (end minus start in kilometres, to three decimals); no form, CSV, grants, or legacy fields change. The table rewrites under a bounded lock, so apply through the reviewed migration after a backup.
- Rollback: through a follow-up migration, drop only distance_km; the original kilometre endpoints remain and the value can be regenerated. Check row count and values before and after release.

### 2026-12-13: Scope highway import, export and add controls to their active dataset
- Keep the existing preview, export and add handlers; present those controls together in the route, control-section, pavement and right-of-way tabs. Keep the import review tab for existing links.
- No database or CSV schema changed. Roll back the layout commit to restore the previous control placement.


### 2026-12-13: Link new contract spans directly and mark coverage
- New spans choose the current section ID and a separate work-side dropdown. Existing unlinked text remains editable without guessing its direction; remove the obsolete suggestion panel.
- Store an explicit coverage marker, render dashed without implying continuous work, and exclude coverage-only ranges from actual distance. No schema or existing record rewrites; rollback the UI/read projection only.


### 2026-12-13: Gate weekly draft row actions behind Manage
- Move draft row detail, edit and remove into the shared management column. Keep the desktop controls split and group both controls at the right on phones.
- Reuse explicit confirmation, binding removal to the current draft ID and revision; do not remove paid rows or registry records. Revert this change to restore the prior UI; no schema changes.




### 2026-12-13: Highway directory row commands
- Keep a single management cell with history, map, details, edit and soft deactivate in this order. Only the shared view/edit/remove commands depend on management mode. No duplicate eye or geometry-status label, and no geometry/storage changes.


### 2026-12-13: Contracts table management placement
- A single shared eye action lives in the centered management column, hidden until management mode. Keep one toolbar frame with rows on the left and columns before management on the right. Use the existing theme green for contract progress only. No access, export, or write-path changes.

### 2026-12-14: Load contract registry presentation on demand
- Keep the contract page, table and budget summary in its route module; the shell still owns scope, pagination, filters, events and persistence. Preserve direct navigation and precached offline access.
- Reuse the weekly import pattern rather than changing the release pipeline or fetching new data. Roll back by reverting the route loader, source map and generated files together.

### 2026-12-14: Defer loading the asset-history diagram
- Keep the route data loader, filters, map controls and dialog actions in the shell. Request the existing asset history renderer only when that view opens.
- Retain the same precache, direct links and registry lookup. Roll back by reverting the lazy registration and regenerating the bundle; no storage or deployment workflow changes.

### 2026-12-14 — Oil UI: startup navigation, read-only dialogs, and mobile Manage
- Decision: keep the last explicit startup menu click until the first render binds normal navigation; do not bypass the existing view handlers or change what is read or written.
- Decision: catalog detail and reference dialogs opt in to Escape and close through the normal close control, with focus restored to the opener when it is still usable. Forms, busy operations and nested confirmation keep their existing protection.
- Decision: use one mobile grid adjustment for the Quality and Asset History selection bars, so Manage is at the right edge. Leave desktop layout and existing management behavior alone.
- Rejected: global Escape-to-close, desktop-wide toolbar reordering, or changing the Supabase screen/RPC contract to solve UI timing. No deployment or database change.
- Review follow-up: honor the current browser history route if Back/Forward occurs during startup; Back from the work-budget form carries the original catalog opener without submitting the form.
- Verify: delayed-read browser test, catalog and archive focus/cancel checks, and mobile geometry under both themes. Roll back by reverting this patch and regenerating the app and stylesheet with the normal build process.

### 2026-12-14 — Keep the road manager close control visible on mobile
- Decision: in the mobile road manager only, keep the header above the dialog's independently scrolling content rather than pinning a button over the map. Keep the existing Close/Escape handling, modal semantics, map instance and desktop layout.
- Verification: focus and exact map element return to the opener on Close/Escape; end scroll still exposes the complete map and a clickable Close control. Cover 320/390px and desktop layouts in light and dark modes; adapt historical map tests to the already shipped Manage and CSV disclosure patterns, not the production behavior.
- Impact: only dialog layout and regression fixtures, no data, import or access change. Roll back by reverting this PR; no database rollback needed.

### 2026-12-14 — Explain an overlapping ROW import without losing the review
- Decision: keep the reviewed comparison and kilometre range visible after a proven ROW overlap. Show a Thai recovery message and invalidate only the failed batch; a fresh review remains available. Do not expose database constraint names, individual internal identifiers, or server detail.
- Verification: a synthetic staged receipt and exact mocked 23P01 exercise the real ROW import studio. Block a duplicate confirmation and allow clear/review again; existing validation, network, other datasets and normal commit behavior remain unchanged.
- Impact: app error presentation only. No production data, extension, permission or migration change. A revert restores the previous UI; the database is unaffected.

### 2026-12-14 — Seal the common sticky rail against the dialog header
- Decision: keep existing top breathing room inside the contract and pavement forms, not as uncovered scrollport space. This independently fixes the 14px content leak without adding or changing contract draft functionality.
- Validation: focused synthetic 523px contract edit and 538px pavement add, both modes and Chromium/WebKit; no production writes. This release split avoids waiting for the independent contract child workflow review. Revert this CSS-only patch to roll back.

### 2026-12-14 — Keep the ROW transfer menu independent of table styling
- Decision: opt the ROW ledger into the existing anchored transfer menu so CSV import, CSV export, and GeoJSON export remain distinct actions under one button. Keep Add separate, fixed-size, and clickable while the menu is open. Other data sets and the existing CSV confirmation/overlap behavior are unchanged.
- Release: regenerate matching bundles on the exact current main. Revert this isolated UI PR if the menu interferes with controls on mobile. No database, access, or write changes.

### 2026-12-14 — Keep shared table borders and commands aligned
- Decision: match the width of a table's scroll frame to its shared density toolbar, not the intrinsic width of a wide table. Stop reserving an empty scrollbar gutter only on eligible table wrappers while preserving horizontal scrolling and the existing dashboard/Weekly-specific layout where intentional.
- Keep row count at the start and Manage at the end; retain search and current table capabilities. Regression samples actual pavement/ROW/control sections, contractors, and a dialog in both Chromium and WebKit. No business logic or access change; revert just this PR to undo the layout.

- The operational table shell owns the responsive inset and column gap in `src/ui-surfaces.css`: desktop 16px inset / 12px gap; mobile at 640px and below 8px / 8px. Page-specific grids may position search or column settings but must not define separate inline padding. Weekly Update is the behavioral reference for management disclosure, not a page layout to duplicate. Row actions (center desktop, right inside mobile cards) and mobile checkboxes before the primary identifier belong to their shared renderers and are not changed by this shell patch.
- Compact toolbars with full-width search reserve its own first row; the row count and inactive Manage stay together immediately below, including Reports and P.3-01.

### 2026-12-14 — Preserve exact unchanged ROW rows on CSV round trips
- Decision: a matching section, side and exact station range is skipped if the supplied values equal those already stored. Blank cells retain existing data and a missing geometry object must not clear a registered line. The new range is inserted separately; explicit changed attributes remain auditable.
- Test: export ten synthetic ROW records, insert one range between existing records, then compare the complete ten original database rows and remove only the inserted fixture. Test an explicit width edit with omitted geometry and blanks. Pavement imports, access grants, and user permissions are unchanged.
- Rollback: restore the previously reviewed definition of `pn2_highway_commit_import(text)` in a distinct migration, without dropping any data. Keep the native active-overlap constraint work independent.
- Production preflight found a deployed pavement compatibility revision absent from the repository baseline. The new function preserves that deployed pavement branch exactly, including expected ID and revision protection. A body fingerprint blocks unknown baselines; keep the exact pre-change definition and ACL available for rollback. The ROW behavior and Open Access grants remain unchanged except for the deliberate no-op fix.

### 2026-12-14 — Contract child tables are confirmed draft edits
- Decision: use the common per-table Manage disclosure and icon actions in the committee, supervisors, road ranges, and duration-adjustment sections of the contract editor. Put Add before Manage. The child overlay does not submit the parent or update master personnel.
- Confirm each Save/Delete, mutate only the in-memory current draft, and persist via the existing confirmed parent save. Keep extension chain, existing approval behavior, picker validation, and type/role separation. Discarding the parent leaves stored values unchanged.
- Scope: contract editor and focused regressions; no schema, access, or release mechanism change. Revert this PR for UI rollback; no database rollback.
- Responsive amendment: desktop title and Add share the heading; the shared table toolbar owns row count and Manage. In mobile mode Add lives once in the final visible record card (empty-state fallback), and Manage reveals row actions at the bottom right. Use the centralized Add plus glyph and the green/white semantic button tone, existing blue view, amber edit, and red delete icon styles; icons retain accessible names. Confirmation remains shared across a table/card or child overlay; cancel never modifies the draft. No contractor master changes.

### 2026-12-14: weekly details use Manage on every viewport
- Closed and draft weekly tables share the management cell. A closed report gets the existing eye action only; no edit/delete or storage permissions change. Remove the duplicate control from compact read-only cards; keep the contract badge and status.
- Verify both sides of the 640/850px breakpoints and the reported 818px width. Roll back by reverting this focused presentation change.

### 2026-12-14: extension references in draft child saves
- Preserve an existing approval reference. When no reference exists, send an empty string instead of omitting the field, since the normalized database column rejects null. No data migration.

### 2026-12-14: hide personnel detail buttons in the contract dossier
- Committee and supervision read-only tables now use the existing Manage disclosure for the eye icon; keep the heading edit shortcuts and no new mutations. Desktop centers the action; card layout keeps it at lower right. Revert the presentation change to roll back.

### 2026-12-14 — Archive report actions use the shared Manage disclosure
- Decision: keep read, preview, and existing correction behind the archive table management controls instead of inline duplicate actions. Cancel hides the management controls without changing archived records.
- Verification: Chromium and WebKit desktop/mobile synthetic reopen-and-edit and Escape checks. No new deletion capability, schema, permissions, or production data changes. Revert this PR for UI rollback.

### 2026-12-14: only unpaid entries require weekly review
- Use one saved-status predicate for the counters, unconfirmed filter, manual/bulk confirmation and archive confirmation issues. Paid entries stay unchanged in the full report, no proof request is required to exclude them from repeat confirmation. Keep data-integrity checks for incomplete records and the existing explicit paid correction flow.
- Verify with 42 settled entries plus five pending, with no payment proof available. Publish the single scoped server confirmation and audited amendment guards before the matching UI. Exact server function anchor or fail without change. Roll back UI first and then the exact pre-change function definition; do not edit records or reconciliation history.

- 2026-12-14: Sort pavement display by route, control section and numeric start/end stations before survey year. Re-added ranges return to their station position regardless of insert order. Keep year filtering and database validation unchanged; rollback by reverting this UI-only change.

- 2026-12-14: Retire six unused control-section administration/locality fields from the active schema. Replace the exact existing write/activation functions in the same transaction before dropping columns; preserve route/section IDs, geometry and pavement locality. Before production, retain a restricted rollback checkpoint keyed by section ID only and rehearse restore. Snapshot drift aborts the migration; no CASCADE, data backfill or new access gates.

### 2026-12-15 — Explain pavement lanes in Thai
Lane identifiers remain stable for CSV, database and API. Show the short identifier inside a chip under a Thai side heading, with an accessible side/number label. Lead with the count and side summary in Registry and Asset History, without a duplicate surface line. Render a chip only for a documented material, with no placeholders or inferred values. Make the shared browse table fit the frame so the Area column remains visible, without narrowing the management action rail. Prefer the current route/control registry labels after joining pavement.section_id and section.route_id; historical payload names can be stale. In Asset History use a valid supplied registry section ID, otherwise the unique route/control codes; retain the pre-existing legacy heading fallback only for old records without an ID or exact code match. Roll back the presentation change without migrating data.

### Highway registry: group the remaining route and control-section form fields

- Use native fieldsets and the existing themed highway form card styling for Add/Edit. Keep required fields, hidden legacy metadata handling, GeoJSON and KM validation, payloads and save handlers unchanged.
- Keep keyboard order and a single-column narrow layout; the synthetic browser test exercises both forms in both themes without submitting or connecting to a real database.
- Roll back by reverting this UI commit; no schema or data change to roll back.

### 2026-12-15 — Use the current registry identity for right-of-way display
The ROW ledger joins the same section ID and its owning route ID as pavement. Resolve labels from that registry; use the recorded label only if no registry match is available. Measurements, references, IDs, geometry, and stored CSV data are not rewritten. Revert the projection change only to roll back.

### Mobile navigation: synchronize drawer state without blocking feedback controls

- The same operation-feedback element is temporarily placed inside the open drawer to keep its content and retry/dismiss controls in normal layout. Keep it a popover elsewhere, prioritizing an open application dialog.
- Own drawer class, inert/ARIA, backdrop and focus changes in the sidebar module; route, back and brand actions use that owner instead of removing CSS state directly.
- No request, write, dialog-submit, notification, PWA or desktop layout changes. Roll back by reverting this UI commit.

### PN Weekly Workspace: map Swarm roles to pinned skills

- Put skill entry points in the existing .agents/skills workspace, preserving PN Weekly source-locator, Supabase and Playwright guides and using official guidance for tokens, shell and forms.
- Keep ADK and Impeccable guidance outside the Vanilla JS runtime. Monitor reads exact GitHub evidence; roles do not create production, DB, browser or release permissions.
- Roll back this docs/skill commit without rebuilding or changing data.

### 2026-12-16 — Sync design governance rules with v27.4 centralized token & surface architecture
- Updated `DESIGN.md`, `AGENTS.md`, `docs/UI-LAYOUT-STANDARDS-v27.3.md`, `docs/UI-RELEASE-GATE.md`, and `docs/AI-ENTRY-MAP.md` to reflect the shipped v27.4 Hallmark redesign (`b41e327`, GitHub Actions run `49631414599`).
- Codified `src/theme-tokens.css` as the single `:root` token owner (3 themes x light/dark/system, `4px` spacing grid, `--text-dock`, `--pn-icon-sheen`, semantic `--t-l-*`/`--t-d-*`, and `--z-*` contract), paired with `src/ui-surfaces.css` and `src/reference-shell.css` for the unified hairline surface ladder, zero nested `.card .card`, 0 FAIL / 0 REFLEX token discipline, balanced split-views, mobile `320px` dock/toolbar constraints, and preserved action-color contracts (`#166534` Add, `#D71920` Delete, 6-tone `.weekly-bento-card` gradients, `4px` `[data-pavement-table]` swatches) while keeping `.main-report`, `.p301-accessible`, and live DB data strictly isolated.
- Aligned z-index values in `AGENTS.md` § 11.4 and `docs/UI-LAYOUT-STANDARDS-v27.3.md` with `src/theme-tokens.css:60-79`.
- Roll back by reverting this documentation commit; no runtime code, bundle, or database schema changes included.


2026-12-15: Keep current contract-segment links workspace-bound

- Add only a nullable composite foreign key on the normalized contract-segment projection. Keep existing IDs, raw contract segments, grouped asset identities, settings catalogs and archived snapshots unchanged. Deactivation stays allowed; no cascade into contract data on physical section deletion.
- Read-only PN Weekly check: 252 payload segments and 252 projected rows; no explicit section or route IDs, missing projections, invalid explicit links, or affected parent contracts. Existing code matching found 245 unique, 2 ambiguous, 4 blank and 1 unmatched; unresolved entries stay null. This is point-in-time evidence.
- Keep personnel-only saves from rebuilding segment relations. The existing writer keeps links for exact rows and uniquely matched link identities, validates genuinely changed explicit links, and rejects ambiguous historical remapping instead of guessing. The form and API keep the explicit payload link. The FK protects its workspace-bound projection. Uniquely inferred legacy links are storage-only; do not silently promote them to operator selections or change asset-history grouping.
- Rollout gate: finish #308 separately; replay route retirement then this migration for fresh and upgraded disposable databases, rerun production aggregates immediately before release, and require the full CI and scoped SQL review. If local and remote migration history disagree, stop; do not repair or force it in this change.
- Rollback is a new migration restoring the exact pre-migration parent writer before dropping the new FK, indexes, nullable column and helper, with schema reload. No source payload or historical records need restoring. The fixture exercises this unwind.

- Draft #313 auto-link gate: exact codes/name plus both contained KM endpoints, otherwise leave inferred links unresolved; manual review remains separate.

### Contract file import: strict section matching and boundary proposal

Unreviewed CSV/XLSX link IDs cannot confer operator authority; the import retains only a uniquely identifiable incumbent assignment. A complete source span crossing exactly adjacent, active official sections on one unambiguous route defaults to the displayed split. The existing file-level import action is the sole confirmation; preserving the original unlinked span remains possible. Missing, invalid, or ambiguous evidence never produces a split. The existing database resolver still checks each resulting segment and the existing workspace revision protects contract writes. No persistent review badge or status RPC was added. Roll back by reverting the import-specific frontend and test changes, independently of the #313 schema release.

### 2026-12-18 — Treat month-only final-payment dates as suggestions

- Reuse the existing payment month and exact payment date fields. Day 1 is rendered as a suggestion for review, never written as the actual payment date. An operator can select and save a documented first day in the existing calendar.
- Reject the alternatives of persisting an estimated exact date or changing official export columns: either could imply a false payment date or change downstream reports. A month-only import ignores incoming payment status and preserves the actual date/status already recorded; no database schema, history rewrite or data backfill.
- Regression coverage: month-only versus exact date, calendar confirmation, preserved status, CSV/XLSX preview and one final write on desktop/mobile. Roll back by reverting this app/source/test commit; canonical month and exact-date fields remain compatible.

## ก-3 งบจังหวัด (เฉพาะเมนูนำเข้าจากแหล่งภายนอก)

เพิ่มตัวอ่านหัวตารางแบบกลุ่มเฉพาะงบจังหวัด ตรวจปีจาก A1 กับปีที่เลือก ใช้ช่องชื่องานในหน้าตัวอย่างโดยไม่เดาจากชื่อถนน และไม่แปลงเดือนเบิกจ่ายเป็นวันที่จริง คง ก-3 กลุ่มอื่น งบฉุกเฉิน ก-4 และรูปแบบระบบเดิม ไม่เพิ่มฐานข้อมูล ย้อนด้วยการคืนชุด parser และ preview นี้

## ทะเบียนทางหลวง: ไม่แสดงฟิลด์เดิมหลังปลดจากฐานข้อมูล

นำคอลัมน์และตัวกรองสังกัด/จังหวัด รวมถึงป้ายเจ้าของโครงข่ายเดิมออกจากมุมมองปัจจุบันและตัวอย่างชุดนำเข้า ไม่ให้ค่าคงค้างจากไฟล์เก่ากำหนดผลค้นหา คงรูปแบบอ่านไฟล์เก่า ข้อมูลประวัติ ช่วง กม. ชื่อ/ชื่อเรียกอื่น แนวเส้น และคอลัมน์ที่อยู่ของบัญชีผิวทาง ไม่ต้องรัน migration และย้อนด้วยการคืนแผ่นแสดงผลกับตัวกรองเดิม

## PN Weekly 28.0: refresh a single tab on one verified release

A normal refresh stages the deployed HTML and all manifest assets together, then
pins the tab to verified bytes. An incomplete rollout keeps the last complete
release, other tabs retain their own release, and external or workspace data is
not cached as part of the release. An HTML-only update still stages by document
fingerprint even if the application assets are identical.

Reject a native worker reinstall over an already-complete cache with the same
build ID; an old worker entry plus newer module graph must not erase or change
the active shell after a failed install. Missing known shell members fail closed
with a refresh message, not with mutable network bytes. Online refresh checks
member presence and can re-stage the same release in a separate, bounded cache;
old tabs stay pinned. If every cache slot is still reserved, keep a verified
release and report that the latest is not ready rather than evict those slots.
An offline tab uses a complete retained snapshot or shows the retry message. Unrelated requests keep their own network behavior. No database changes. Roll back through the prior
complete app deployment, keeping ordinary native worker handoff for old tabs.

### 2026-12-18: Show a strictly matched PN Weekly section in an imported contract's editor
- Cause: the import trigger stores the effective control section in the relational projection; the workspace read model returns the parent segment JSON. This affected both provincial and department funding even when a foreign key already existed.
- Decision: display the one eligible match in the current, active authoritative registry without writing hidden IDs. Retain explicit selections, skip ambiguous or incomplete evidence, and do not add direct ACL bypass, a new read endpoint, or a historical write/backfill.
- Rollback: revert the editor fallback and its generated assets together; the existing import trigger and saved records are unaffected.

## 2026-12-18 — Weekly row detail snapshot
- แสดงเลขสัญญาและสถานะงานจากรายงานที่เลือกเพียงชุดเดียว ไม่แสดงป้ายยืนยัน และเรียงความก้าวหน้า → ผู้เกี่ยวข้อง → ส่งมอบ/ตรวจรับ/เบิกจ่าย → หมายเหตุ
- ใช้ปุ่มและสีร่วมกับระบบเดิม ส่วนสิทธิ์และการยืนยันการเขียนยังใช้ตัวจัดการเดิม ไม่แก้สัญญาหรือรายงานจากการเปิดรายละเอียด หากย้อนให้ revert เฉพาะส่วนแสดงผลและ build ใหม่ ไม่ต้องแก้ฐานข้อมูล

## 2026-12-18 — Shared modal actions, lane A
- ใช้ไอคอนและสีปุ่มร่วมในหัวหน้าต่าง ฟอร์มมาตรฐาน และหน้าต่างยืนยัน โดยคงชนิดปุ่ม ตัวระบุ การกันกดซ้ำ และการคืนโฟกัสเดิม
- กำหนดชนิดคำสั่งในโค้ด ไม่อนุมานจากป้ายภาษาไทย และแก้ข้อความผ่าน span ของปุ่มเพื่อไม่ทำไอคอนหาย ปุ่มชนิด native เช่นปฏิทินและตัวเลือกไฟล์ไม่เปลี่ยนพฤติกรรม
- ปุ่มเฉพาะหน้าจะย้ายตามรอบของแต่ละโมดูล ย้อนกลับได้โดย revert งานส่วนแสดงผลและ build ใหม่ ไม่แก้ฐานข้อมูล
- เมื่อรวมปุ่มหน้าต่างทั้งชุด ย้ายเฉพาะการแสดงรายละเอียด พ.3-01 ไปโมดูลหน้าเดิมแบบโหลดตามการเปิดหน้า เพื่อคง app.js ต่ำกว่า 5,000 บรรทัด ส่วนตัวจัดการคำสั่งและเงื่อนไขบันทึก/ลบยังอยู่ที่เดิม

## 2026-12-18 — Contract Smart Choice pilot

- Use one search/listbox interaction for existing general and category work-code controls. Retain both fields, category dependencies and the canonical work-code string; clear query is not a data action.
- Use a dialog-owned popover instead of in-flow list or document portal to avoid pushing adjacent fields or making the list inert. Render the control at normal grid width and allow an edge-clamped, separately scrolling list.
- Roll back by reverting the pilot source and regenerating runtime bundles; no database, deployment or data migration needed. Other selector families are not migrated in this pilot.

### 2026-12-18 — Asset History approved 13-column maintenance report
- Print/PDF, Excel, and PNG pages now use one selected-scope report model and the same filenames; saved register data and unrelated P.3-01 formats are unchanged. A4 landscape keeps all approved columns readable; the sample workbook's portrait metadata is not used as a restriction.
- Actual disbursement is the amount; no fallback to contract value. Unallocated financial totals are marked with a report footnote, not presented as span totals. Remarks show only the persisted contractor name; an estimate is shown only when the delivery date and approved work code are both known. Existing five-column width preferences are not overwritten by viewing and default to the approved 13-column layout until the user explicitly saves.
- Rollback: revert this candidate and rebuild the generated page, report and CSS assets. No database schema or historical records need to be restored.

### 2026-12-18 · Asset History Excel scope
- The existing Excel command defaults to the displayed section and can explicitly export all active verified control sections as one Pattani workbook. Excel alone gains this choice; PDF and PNG continue to use the current report.
- The existing read RPC returns intersection metadata for the current fiscal/funding scope but renders only one section per request. Bulk reads are capped at three concurrent calls, verified against the same revision before packaging, then rows are assigned by stable official section ID only. Empty official sections have a labeled sheet; unmatched legacy spans remain unassigned. A full-contract total is not duplicated across sheets; only amounts attributable under the existing report rules are shown.
- The bulk path respects active selection, side and search. It produces no partial offline/stale/cancelled workbook. Rollback is this source change plus regenerated bundles; no database/schema changes.

### 2026-12-18 · Estimated end of maintenance warranty
- For the Asset History report only, add the most common observed warranty years for an exact work code to the recorded delivery date; use the longer duration for a tied mode. Preserve an empty cell when either input is unsupported. If an anniversary would be February 29 in a non-leap year, use the last day of February.
- Show the estimate label only in the website history table. Outputs show the date without an annotation and Excel keeps the typed date. The optional confirmed ISO date is saved only when explicitly entered through the existing contract editor, in its existing JSON payload. A valid confirmed value takes precedence; clearing it restores estimation. No schema changes or historical backfill.

### 2026-12-18 · Asset History web list
- Replace only the displayed maintenance-record table with compact year groups and labeled row facts on desktop/mobile. Keep the virtual road diagram, pavement ledger, current filters, pagination, export selection and centralized command behavior. Use the shared labeled Details action and show grouped summary facts before recorded date editing. Roll back UI by reverting the scoped web layout while keeping the canonical report projection.

- When a confirmed warranty value changes or is cleared, invalidate the history snapshot after the existing save flow succeeds; the current view or next visit reloads the selected history scope. Regressions also verify that the unchanged road diagram and pavement table still render.

## 2026-12-18 — ROW browse filters use shared Smart Choice

- Scope: ROW browse only. Preserve canonical section ID and side enum in existing selects; use the already shipped touch-safe owner adapter in `src/operations.js` (`compactOperationalLayout`) and preserve trigger focus across `src/highway-controller.js` (`bindHighways / syncSearchInputs`) repaint.
- The adapter handles temporary search and selected label; an explicit choice still runs the existing native change handler and resets page 1. No changes to numeric width/search inputs, actions, ROW editor, pavement, or import behavior.
- Rollback: remove the two opt-ins and their focus handoff, then regenerate the source-built browser files; no data or database migration.

## 2026-12-18 — Smart Choice clear action keeps touch activation

- Only suppress mouse-down focus transfer on Clear; suppressing touch pointerdown in WPE WebKit emitted pointerup/touchend but prevented the click needed to clear the query.
- The same click handler still owns query clearing and focus restoration; native selections, keyboard handling, and modal save boundaries are unchanged. Tests use touch taps in existing dual-engine Registry and ROW browse gates. Revert the pointer-type guard and regenerate if rollback is required.

## 2026-12-18 — ROW Add uses shared Smart Choice

- ROW Add adapts highway, dependent section, and side only. The ROW dataset stays fixed; highway choice still clears the native section and any old preview. Explicit adapter resync follows replacement of native section options.
- ROW Edit is unchanged: fixed disabled section and existing segment ID, no side/legal-reference fields. The generic manual renderer contains a side select, but the real edit path excludes it. Preserve that control boundary.
- Smart Choice search is transient: both input and change events from its search field preserve the existing preview; committed native choices and actual draft fields still invalidate it.
- Existing scope reads and confirm guards are unchanged. Shared pavement dialogs and the ROW CSV staging studio are deliberately not migrated here. Roll back the ROW Add-only mounts/sync and regenerate runtime bundles; no schema or data changes.

## 2026-12-18 — ROW CSV studio uses shared choices for its three draft defaults

- Adapt only fallback section, survey year, and fallback side in the ROW CSV studio. Keep the native values, single native change handler, existing parser precedence, and focus handoff on rerender. Dataset kind and pavement/registry controls remain native.
- A deferred synthetic file repopulated a closed ROW draft on 28.13. Invalidate ROW-started reads after close, clear, kind exit, replacement, staging, or commit; verify identity after I/O. Retain fallback when reopening the same staged/local draft so the picker and preview agree. ROW choices and file input are disabled during stage/commit, with no new network path.
- Rollback: revert these ROW-only mounts and guards, keep base Browse/Add and shared Clear, then regenerate bundles. No schema, server RPC, preview precedence, or ledger policy changes.

## 2026-12-18 — ROW CSV replacement locks the prior preview's actions

- While a replacement file is reading, keep the previous draft recoverable but visibly pause Stage/Commit, including historical Commit. Handler guards enforce that boundary independently of the disabled markup. A failed read restores ordinary availability without staging or confirming; a successful read replaces the preview and requires explicit stage again.
- A newer file, close, clear or kind change supersedes previous ROW reads. Only the matching generation can clear the pending state or publish a result. Other import modes retain the existing path.

## 2026-12-18 — Freeze all ROW CSV draft-mutating actions during replacement

- While a ROW read is pending, freeze active Stage/Commit/Discard, history Open/Commit/Discard, mapping input/apply/reset, dataset version, and scope choices. Read-only history refresh and preview filtering plus intentional close/clear/kind/replace remain available.
- History Open and Discard can otherwise set the busy flag mid-read; Discard also writes. Guard both UI and entrypoints. The matching file generation releases pending state even if another busy path supersedes it; a newer read owns its own pending state.
- Rollback reverts the ROW CSV candidate and regenerates source bundles; no schema, wire payload, or registry/pavement behavior changed.

## 2026-12-19 — ROW anchored transfer panel keeps its entire pointer target

- The panel's old percentage limit was relative to the narrow positioned DETAILS trigger, not the available screen. On 1353px desktop the 67.8px panel clipped 128.8px action buttons; their centers hit the table toolbar. Actual 28.14 mouse depended on this geometry; Enter on the same control bypassed the clipping. Exact 28.13 and 28.14 both reproduce with a synthetic ledger.
- Bound the one opt-in anchored ROW panel by viewport inline width, keeping its intrinsic action width and existing stacking, map/filter/table geometry and pointer behavior of non-anchored pavement/registry menus. Regression covers real mouse/touch hit and local mock-only downloads.
- Rollback: revert the scoped width cap and regenerate CSS/application pins. No data changes.

## 2026-12-18 — Pavement Browse reuses shared data choices

- Adapt only the existing section, survey-year, top-level surface, and exact side Browse selects. The native filter value, data sources, empty defaults, page reset, and ROW path remain unchanged. Restore focus to the live replacement trigger on a committed choice.
- Do not convert Add/Edit, CSV, free-text query or action menus here. No change to map display, road classification, sort order, saved records or transfer behavior.
- Rollback: revert the four Browse mounts/focus opt-in plus their test gate and regenerate runtime; leave shared Smart Choice and ROW intact.

## 2026-12-19 — Keep optional artwork off the main operational startup path

- Scope: clean online initial Weekly Update and Contract Registry only. Required report details, existing repairs, stale work-code catalog, saves and later reads keep their prior path. A prior URL+revision+scope-proven PNG can be used during startup or offline; an explicitly empty logo is never restored from cache.
- Decision: keep the same branding RPC and timeout but settle the optional image independently. Require normalized clean current scope, and apply only to the original state/selection/route/network generation when no pending scope, edit, or save owns the UI. Settings consumes the same read before its first form render without repainting an already open form.
- Alternatives: no broad cached-table-first change, preload, full late workspace cache rewrite, or client-side change to automatic repair.
- Verification: deterministic Chromium/WebKit tests hold the branded read while checking the first Registry table and Settings, and reject any automatic mutation on stale Weekly catalog branding failure. Timing comparisons remain synthetic evidence outside the CI pass threshold.
- Rollback: revert the scoped patch and regenerated app/settings assets. No database, permission, or migration rollback.
- Codex follow-up: evaluate the route again after the base screen response, and if early browser history lands on Settings after a logo read already started, wait for that same promise before first Settings render. An intervening history change can release the wait. Keep the existing screen’s unproved logo omission through normalization and ordinary clones, including export activity, without changing device writers, deliberate empty logos, or workspace metadata.

### 2026-12-19 — Weekly inline QuickEdit eligibility and paid successor guard (28.26 draft; not live)
- Limit new inline progress edits to the two named fields of effective ongoing or expired records, on open and historical reports. Cumulative remains calculated. Existing generic amendment, separate batch, historical outbox policy, and formulas stay unchanged.
- The two opt-in single-save RPCs use the existing report revision lock and calculation paths. For historical weekly changes compare the before/after authoritative paid successor and abort the transaction if any weekly percentage would change. Missing capability/offline leaves the current inline draft unsent. No legacy transport fallback for the new controls.
- New inline drafts are keyed by workspace, report and cell in separate local storage, never read by bulk save or replay. Disk/cache risk on Weekly is actionable only for a dirty unsaved draft (with a dismissible notice); unrelated sync failures and other screens keep their prior behavior.
- An earlier combined edit covering legacy recovery is not part of this change. This source alone requires database capability before use; rollback is to remove the new UI entry and optional callers, leaving the additive RPC functions inert for older clients.

### 2026-12-20 · Contract/Weekly scoped read progress (reconstructed on #359)
- Decision: eligible first Contract/Weekly loads and later owned workspace reads use the existing progress text inside the page. The shell stays interactive during loading, stale result sections are hidden/inert, and the exact newest request or navigation owns the next draw. Do not claim reduced data latency.
- Keep: save and error feedback, existing QuickEdit drafts and authority flags, offline queue and restore, branding/repair, and opt-in Weekly preview. No new schema, provider or network reads/changes.
- Scope: `src/operations.js` cold read, scope ownership, render/bind; `src/cloud-client.js` private option pass-through; `index.html` status only. Reject a blanket removal of global feedback or showing slow target using old rows.
- Rollback: revert this isolated UI/source delta and regenerate runtime; no DB rollback. Local reconstruction is not proof of production behavior.

## 2026-12-21 — Control-section browse table and distance summary
- Show route and control codes, name, kilometer bounds, distinct distance columns and a canonical depot label when the capability is available. Keep the current filters and map/geometry stored data intact.
- Use the same pavement coverage estimator for the row and filtered summary. Show a dash when nothing is usable, flag incomplete scope and retain the confirmed single-lane handling.
- Use the existing details/audit routes. The basic table's delete entry opens an exact-row non-mutating preview. Checking dependencies and enabling eventual deletion belong to a separate compatibility-reviewed patch; no writes are added here.

## 2026-12-21 — Paid Weekly Update rows stay out of ordinary inline editing
- Paid status is independent of lifecycle-date completeness. A canonical paid status, or a valid payment date on or before the viewed report, blocks inline progress, notes and display names, including stale drafts at the write boundary. Keep explicit correction/date repair and historical percentage rules unchanged.
- Regression: test real F2/double-click/touch entry points in current/archive and assert no save, including paid data with missing lifecycle dates; keep the ongoing/expired positive tests. Rollback reverts the narrow Weekly Update client guards without changing records or schema.

## 2026-12-21 — ROW CSV station precision (28.37)
- Preserve ROW station values to a centimetre and derived distance to five decimal places in kilometres; inclusive lower/exclusive upper ranges still allow touching boundaries and reject overlap. Do not widen official control-section, pavement or contract station parsing.
- ROW decimal writes require the database capability. Whole-metre map placement retains its existing behaviour; fractional ledger rows must not enter its integer writer. Existing IDs/geometry/audit stay intact and the data import is executed separately, not in schema migration or CI.
- Exact-input verification uses no rounded values and checks read-back. If the feature must be paused, stop imports and preserve fractional values; do not narrow columns or round existing data as a rollback.

### 2026-12-21 | CI selects independently bundled page checks
- Compare the actual checked-out PR/push diff. An owned page source, its generated bundle, exact bundle hash pins, and that page's visual specs can take the page-only lane. Changes to shared code, entry points, config, databases, or unclassified files keep full CI.
- The page lane retains access and bundle verification, targeted Chromium specs, a shared modal smoke, production build, and PWA/offline and deployment checks. The existing CSS lane is unchanged. No changes to deploy permissions, Supabase, application files, or database.
- Manual workflow runs use the full lane. Revert this CI-only commit to restore the previous routing.
- Full checks keep the required aggregate job and original test commands; independent Roadnet/ROW and contract/CSV jobs run parallel with core. An unexpected skip or failure blocks the aggregate.
- For a same-repository page-only PR, a successful GitHub Actions job records the checked-out tree, base, and affected pages. On the matching main push, CI queries that workflow's latest completed jobs, accepts only the merged PR and exact tree/base/pages, and otherwise runs the selected browser suites normally. The production build, open access and source guards, offline/PWA verification, and release gates always run. Direct pushes, fork PRs, missing evidence and full scope do not reuse checks.

### 2026-12-21 | Align directional editor shell with the approved preview
- Reuse the existing selected-side editor and database gates. Align title, footer actions, map placement, mode/paste/geometry groups, and actual labels to the approved preview; keep the registry and official KM read-only and pavement in read-only mode.
- Keep actual Leaflet, OSM, OSRM, revision and save behavior. This presentation change does not claim a provider fix or add mock-only commands; do not present unimplemented join/export or routing actions as available.

### 2026-12-21 · ROW mapping: functional two-pane area editor
- Adopted the updated desktop reference for the ROW dialog, not the directional-data model: actual ledger values and A/B controls on the left, OpenStreetMap and switchable centre/left/right/previous layers on the right. The left/right strips are visual estimates based on ledger widths only, never surveyed boundaries and never saved as polygons.
- Compare, check width/junction, extend the selected line at B, reset, undo and layer switches are real actions. A shared kilometre is reported without changing the adjoining ledger row. Confirmation, exact readback and all existing RPC/width/station guards remain authoritative; no production data/schema change.
- Kept the existing single centreline instead of copying route-direction storage. Existing fractional-station map editor hold is unchanged. Rollback: revert this commit; persisted ledger and placements are compatible.

- Removed the former single-section preview window and its browser RPC bindings. Kept the historical SQL and stored data unchanged. In affected rows, «แนวเส้น» appears before map display; View/Edit/Delete remain contiguous.

### 2026-12-21 · Preserve contiguous row actions and isolate pavement line writes
- Row utility actions come before the first standard action. When present, View → Edit → Delete stay contiguous (see DESIGN.md). Do not add missing standard actions just to fill the group.
- Pavement selects the saved row and direction, uses the same map editor, and writes to a dedicated append-only row/side history. It cannot write the section-direction history. Source must be approved for the chosen section and side; initial coordinates are clipped by relative reference distance, not survey anchors. Changes must remain inside both the approved side frame and the longitudinal projection of the selected span. Unknown sides are not fabricated.
- Deploy the additive RPC/schema before the website, verify a representative read only, then release. Roll back any UI release independently; retain recorded versions, do not drop tables or rewrite actual rows.

### 2026-12-21 · Highway history and route status switch
- The small history icon opens a page of events for the exact row and type, preserving existing history and reading versioned lines where already captured. Older ledger-import and update events match their actual document IDs, never only the containing section. Only operational values and concise line summaries are exposed through this read; no history is invented for unrecorded edits.
- Record status is a switch in the route status column; it retains the existing confirmation and soft-deactivation RPC. History remains separate from the status/geometry mutation.
- One focused Chromium/PGlite scenario checks four row owners, isolation, pagination, error recovery, focus, and switching. It runs inside the existing highway CI group, not in a separate workflow. Apply the additive read migration before publishing this UI. Rollback via the UI commit without removing the stored history.

### 2026-12-21 | Narrow test profile for the control-section distance cells
- If the diff is confined to the known pure formatter or the two distance cells, text-only changes use exact value/empty assertions on desktop Chromium; an allowlisted alignment or whitespace class change also uses the focused 390 px table layout check.
- Changes to data, map/table interactions, or another panel retain the ordinary page/full gates appropriate to the diff. Shared table styles still use broader coverage; only add representative layout profiles if their affected owners are mapped explicitly. The release checks are unchanged.

## 2026-12-21 - Filter highway ledgers by responsible depot

Use the existing control-section assignment by ID for Control Sections, Pavement and Right of Way. Reuse the searchable choice control and export the filtered dataset in highway, section and start-station order. Keep CSV schemas, existing filename rules, geometries and production data unchanged. Revert the feature commit and rebuild to roll back.

### 2026-12-21 · Shared highway map controls and per-side ROW widths
- Keep the existing ROW centreline and official kilometre stations. Display only the recorded left/right widths as offsets from the direction-verified centreline; these map bands are not surveyed limits. Unknown widths/direction receive no invented side measurements.
- Place Street View and expand above the map with a single shared toolbar. Remove the app's numeric zoom badge and redundant ROW/pavement headers without disabling underlying map navigation. Add high-contrast Longdo layer options.
- Keep ROW orientation display metadata outside the ordered geometry tail of the shared pavement/ROW ledger contract. Rollback is a web-only patch reversal; no data, RPC or migration changes.

## 2026-12-21 - Highway route table sorting and saved desktop widths

Start with Route Registry only. Sort the complete filtered routes before pagination; route codes and section counts use numeric ordering, names use Thai collation, and management actions are not sortable. Separate resize handles from sortable headers. Store desktop widths per table in the browser on completed resize, with a per-table reset in the toolbar. Existing mobile cards, database, exports and managed data are unchanged. Roll back by reverting this feature and rebuilding bundles.

### Noona highway editor parity (2026-12-22 ICT)

- Reuse map controls and the A/B layout for pavement and control sections; preserve exact owner scopes and existing directional writes. File actions are in the shared bottom bar.
- The pavement row baseline uses the dedicated read/save RPCs when available. Unsupported legacy sides are not offered as writable; no geometry is copied into a different record.
- This frontend-only branch does not replay production migrations. Reconcile the deployed baseline SQL and server history independently before any migration dispatch.
- Rollback: revert this frontend commit; the existing registry, ROW and pavement records remain in the database.

### 2026-12-22 ICT · Retain the overview map controls with the Noona editors

- Keep the existing map-local zoom and road/construction manager available on the overview, including the in-memory map preview tools. Do not restore the three removed dashboard toolbar commands. The desktop per-record line editor is separate and still operates on its selected owner.
- Test overview controls, close/focus at 320/390px, and current ROW centerline and zoom-gated side-width labels using synthetic records. Revert this web-only patch and regenerate bundles to roll back; no RPC, geometry or database changes.

### 2026-12-22 — Optional Noona pavement comparison overlay

- Package ten owner-approved main-road directional pairs as exact, individually scoped versioned display assets; no raw upload or source metadata. Fetch only the selected matching pavement scope.
- The comparison is off by default. It does not supply or change the editable line, the saved baseline, the authoritative route/control geometry, ROW, or database writes. Ignore unavailable/unrecognised assets and discard late results for replaced dialog scopes.
- Preserve the private legacy preview fallback only on loopback. If a display issue occurs, roll back this commit or omit the affected display file; the authoritative baseline and editing remain independent.

### 2026-12-22 — Reconcile Highway ledger table controls after the Noona release

- Bring forward #396’s read-only sort and desktop widths for Control Sections, Pavement and ROW using the released Route Registry pattern. Each owner has independent preference storage. Sorting affects visible filtered rows and pagination only.
- Keep current #401/#403 map/overlay actions. Existing table CSV and Pavement GeoJSON retain their original selection and order; ROW still has no bulk GIS button in the table. Touch-sized views do not expose resize handles. No database or RPC changes.
- Roll back this table-controls commit if necessary; no stored highway data or files need to be recovered.

### 2026-12-22 — Shared searchable choice keyboard and lifecycle

- Port only #397 DD-L01–03. Desktop Tab and Shift+Tab reach an enabled Clear button without committing a selection. Retained dialogs keep form values and the native change handler. Detached/replaced popovers release transient global handlers.
- Do not alter native header filters, page rollout, Highway selectors, or database calls. The detach observer exists only while a popover is open. Roll back this commit alone if needed.

### 2026-12-22 — Shared searchable choices in the Dashboard drawer

- Bring forward the Dashboard-only part of #397. The visible filter drawer uses the existing native-select adapter; it preserves the same filtered data, conditional work code and people fields, and one native change per choice.
- Keep header year/funding, separate read-only All scope, hidden aliases, Weekly and all other consumers unchanged. Roll back the Dashboard view guard alone if needed; no data migration or cleanup.

### 2026-12-22 — Shared searchable choices in the Weekly drawer

- Port the Weekly visible, read-only drawer portion of #397 using the same native-select adapter as Dashboard. Preserve the shared budget/type filters and one native event per selection.
- Global year/funding/week controls, hidden legacy aliases, paid visibility/editor locks and writes remain outside the change. Roll back the Weekly view guard alone if needed; no database work.

### 2026-12-22 — Fresh release index for PN Weekly online launch

- Fetch the canonical index with a new cache key and no-store on Service Worker install and online navigation. The unchanged visible version label does not decide build identity; existing app/CSS/member byte validation is the gate.
- Retain the existing completed-build fallback and each open tab's release pin. No forced reload, blanket cache flush, IndexedDB, pending work, or database changes. Revert this commit to return to the previous index revalidation policy if required.

2026-12-22 — Keep Longdo native control glyphs single on touch

- Evidence: live Chromium 390 px with coarse pointer rendered the provider's 29 px SVG more than once inside a 44 px touch control. The shared application minimum sizes apply to the provider button, whose background defaults to repeat.
- Decision: center the native icon and attribution backgrounds once inside the shared highway map wrappers on coarse pointers. Keep the physical hit area and the provider actions. Do not change geometry, layer controls, map sources, or global mobile sizing.
- Alternative: exempt provider controls from 44 px sizing; rejected because it would shrink touch targets.
- Rollback: revert this CSS-only change (and regenerate bundles); no storage or data migration.

## 2026-12-22 — Highway summary and command alignment

- Decision: extend existing Control Section summary fill and alignment to the other Highway tabs; center only labeled filter/table/view commands. Keep action groups and menu option text positions unchanged.
- Remove repeated scope and calculation captions from Highway summaries. Keep useful coverage counts and status notices; no geometry, values, RPCs, or storage change.
- Verification: fixture-only Chromium desktop/mobile light/dark; check all four tabs, card foreground layout and distinct fills, and action alignment.
- Rollback: revert the isolated UI commit and regenerate assets if needed.

### 2026-12-22 · Select disconnected responsibility intervals as one logical control section

- Share the same canonical registry grouping between report and read-only highway selectors. The ledger pickers show one matching, validated control section with its separate kilometre intervals; exact route/section searches and exports use the existing filtered physical rows. Depot, status, kilometre and other data filters still narrow scope. Ambiguous or stale groups never select other rows or fall back to All. Exact pair search validates the canonical group before matching. Exclude ledger rows outside their own official interval only in logical or exact pair scopes, and show the number excluded. Direct single-ID and legacy free-text behavior are unchanged.
- Keep physical stable IDs in rows, CSV/GIS features, imports and mutations, and keep current counters. No interpolated line across a gap or change to stored data, schema, or editor actions. Non-ROW print templates remain a separate task.
- Rollback by reverting the follow-up source changes and regenerating assets, retaining the separate ROW report fix.

### 2026-12-22 — Highway report controls fit touch screens

- Scope: compact an existing report, transfer, and add toolbar rather than introduce new actions. Keep the ROW toolbar equal-width in one row at 320px and 390px, with anchored menus that never cover or move Add; the narrowest four-action toolbars can use two rows. Maintain touch targets, desktop labels, and full accessible action names. Apply existing spacing tokens to inset page size and Manage.
- Report: show the existing Excel/PDF/image controls in three equal touch columns; Roadnet keeps only Excel, and pending report templates keep outputs disabled. Change only the displayed General name to มาตรฐาน. Preserve report preview, file generation, data selection and formats.
- ROW cards: keep the highway/control numbers together and use an inline Thai title on mobile without changing the registry name or desktop layout. Omit decorative map coverage captions while preserving numerators, denominators and actual load errors.
- Rollback: revert only this mobile layout patch and regenerate bundled files; no database or configuration changes.

### 2026-12-22 — Contract registry: single global scope
- Owner requested remove the page-local alternate fiscal-year/funding browse panel from Contract Registry. Keep Top Bar, normal registry operations and exports; no data or schema changes.
- Removed the dedicated read-only panel, its binder and lazy-module export. Other pages retain independent previews. Updated regression to check global scope only. Rollback: revert these scoped source/test changes and regenerate.
- Restore shared native global Top Bar year and funding on Registry like other screens; keep the row-count and business filters.

### 2026-12-22 — P.3-01: use global scope only
- Owner requested removal of the independent alternate year/funding P.3-01 browse panel. Keep the existing Top Bar, official report preview, PDF all years, filters and registry actions.
- Removed view and its data-loading code only; no schema or data changes. Scope regression now checks header-driven reads and no alternate export reads. Rollback: revert these scoped sources/tests and regenerate.
- Renamed the existing P.3-01 report button to พิมพ์ / รายงาน and reused the Highway print icon; no action change. Synthetic scope fixture now includes valid contract dates so normal validation remains enforced.

### 2026-12-22 — Noona local: ปรับแบบรายงานบัญชีเขตทาง
- ตามคำสั่งผู้ใช้: ตั้งค่าความกว้างแต่ละคอลัมน์แยกมาตรฐาน/Roadnet (80–150% ของแม่แบบเดิม) โดยเก็บในเบราว์เซอร์นี้ ไม่เขียนฐานข้อมูล; คืนค่าเริ่มต้นได้. ไม่เปลี่ยนข้อมูล/ลำดับ/ชื่อคอลัมน์; Roadnet ยังคง Excel เท่านั้น; มาตรฐานปรับ Excel + PDF/ภาพให้พอดี A4.
- ปุ่มตั้งค่าแบบฟอร์มใช้ไอคอนเดียวกับ พ.3-01 บนเดสก์ท็อป และเรียกตั้งค่าจากหน้าพิมพ์ได้บนมือถือ. ยังไม่มีแม่แบบของตารางอื่น จึงไม่เดาแบบฟอร์ม. ไม่ push.

- คำสั่งเพิ่มเติม 2026-12-22: Roadnet ต้องมีพิมพ์/PDF และภาพด้วย ใช้โมเดล 8 คอลัมน์เดียวกับ Excel แยกแผ่นตามตอนควบคุมและแบ่งหน้าตามพื้นที่จริง ปุ่มใช้ร่วมกับมาตรฐาน; รายงานที่ไม่มีแม่แบบยังคงปิดใช้งาน.

### 2026-12-22 — Noona local: SmartChoice search spacing
- ภาพผู้ใช้: แว่นขยายทับ placeholder ค้นหา. ใช้กริดกลาง 36px / ช่องข้อความยืดหยุ่น / 44px และสงวน padding ทั้งสองข้างใน component โดยไม่เปลี่ยน logic การค้นหา/ล้าง/เลือก, native select หรือฐานข้อมูล. ทดสอบ geometry ใน popup สัญญา, Dashboard, บัญชีผิวทาง.

### 2026-12-22 — Noona local: ระยะช่องไฟเมนูนำเข้า/ส่งออก
- แก้ที่ shared .file-menu-items และ .file-submenu > div ให้มี gap ของ design token space-2 (8px) คงขอบเมนูและ action เดิม; ตรวจ geometry เปิดเมนูบัญชีเขตทางและข้อมูลพื้นฐานโดยไม่เขียนข้อมูล.

### 2026-12-22 — Noona local: ต้นเหตุรีเฟรชเห็นเว็บรุ่นเก่า
- HTTP localhost ส่งไฟล์ P.3-01 ใหม่แต่ index ใช้ app.js?v=27.3.5 / styles.css?v=27.3.6 คงที่; coherent release router จับ index/entry เดิมได้จึงอาจใช้ native cache เดิม.
- ออก fingerprint ตาม SHA256 ของไฟล์ runtime จริงใน index สำหรับ localhost ปัจจุบัน และใน tools.mjs serve ทุก navigation; production build ใช้ fingerprint อยู่แล้ว. ไม่ลบ Service Worker, IndexedDB, คิวบันทึก, ข้อมูล หรือ settings.
- อัปเดตสอง regression test ที่ยังคาดเมนูแยกหรือ Roadnet ซ่อน PDF/ภาพ ให้ตรวจผลใหม่โดยคง acceptance จริง.

### 2026-12-22 — Noona local: พ.3-01 ค้นหาและตัวกรองแยกจากตาราง
- ลบป้ายสถานะทั้งหมด/จำนวนออกจาก UI เท่านั้น; กดการ์ดสถานะเดิมซ้ำเพื่อคืนทุกสถานะ. แยกการ์ดค้นหาและตัวกรองจาก table-density, คง search/advanced filters เดิม.
- จัดกริดตัวกรอง 2 คอลัมน์ ระยะ 12px และแสดง label เหนือช่อง ตามทะเบียนสัญญา; ไม่แก้ข้อมูลหรือสูตร.

- เพิ่มตัวกรองสถานะสัญญา พ.3-01 ตามคำสั่งผู้ใช้ ใช้ shared registryContractStage และ DASHBOARD_STAGES เดียวกับทะเบียนสัญญา 5 สถานะ; แสดงเต็มแถวสุดท้าย ไม่ผูกสถานะการจัดทำ พ.3-01 และไม่แก้ข้อมูล.

- ตามคำสั่งแก้ให้เหมือนทะเบียนสัญญาจริง: ใช้ renderContractFilterFrame/Field และ pn-contract-controls ร่วมกันทั้งทะเบียนสัญญา พ.3-01 ประวัติทรัพย์สิน; P.3-01 ใช้ mountNativeSmartChoice เดิม กลุ่มผู้รับจ้าง/บุคลากรอยู่ภายใต้ผู้เกี่ยวข้อง; ประวัติทรัพย์สินเก็บตัวเลือกและคำสั่งเดิม ไม่สร้างกรอบหรือขนาดรายหน้าซ้ำ.

### 2026-12-22 — Noona local: รวม Smart Search/Choice และกรอบตัวกรองกลาง
- ย้ายตัวสร้างกรอบและ field พร้อม bindClearSearches ไปที่ compact-filter-layout.js; ใช้ร่วมกับ SmartChoice และ native-select adapter เดิม. คง handler และขอบเขตข้อมูลรายหน้า.
- ทะเบียนทางหลวง 5 แท็บ, ประวัติการเปลี่ยนแปลง, ตรวจคุณภาพและรายงาน ใช้กรอบกลาง; ช่องค้นหาข้อมูลพื้นฐาน/ตารางย่อย/ป๊อปอัปยังใช้ bindClearSearches กลาง. สถานะหน้าค้นหาและสรุปใช้ SmartChoice; ไม่เปลี่ยน topbar ปี/งบ หรือเพิ่มตัวกรองที่ยังไม่อนุมัติ.

- ผู้ใช้สั่งให้ผู้รับจ้าง/ผู้ควบคุมงานแสดงเต็มแผงโดยไม่ต้องกดผู้เกี่ยวข้อง; ใช้ปุ่มล้างมีไอคอนเพียงหนึ่งปุ่มชิดขวาตาม shared frame. คำสั่งงานเฉพาะหน้า (ค้นหา/ซูมแผนที่) ยังอยู่แยกจากปุ่มล้าง.

- ผู้ใช้อนุมัติชุดตัวกรองเพิ่ม: ทะเบียนสัญญา/รายสัปดาห์ ช่วงสิ้นสุดสัญญา+ใกล้ครบกำหนด 7/15/30 วัน (ใช้ as-of ของสัปดาห์และ effectiveEnd จริง); พ.3-01 ประเภทสินทรัพย์จาก p301Record; ประวัติทรัพย์สินรหัสงานและสถานะประกันจาก maintenanceWarranty เดิม วันหมดวันนี้ยังอยู่ในประกัน; ตัวกรองส่งออกตามรายการที่เลือกและ Excel ทุกตอนควบคุมใช้เงื่อนไขเดียวกัน.

- ตัวกรองทางหลวง: เพิ่มหมวดค้นหาสรุป/ทะเบียนสายทาง (สายทางต้องมีตอนใช้งานจริงในหมวด); ผิวทางเพิ่มประเภทถนน, ช่องจราจรจากข้อมูลจริง และพื้นที่จังหวัดปัตตานีแบบสัมพันธ์อำเภอ/ตำบล; เขตทางเพิ่มช่วง กม. overlap แบบไม่ต่อช่วงขาดและคงทศนิยม; ตอนควบคุมใช้พื้นที่ที่บันทึกจริงในบัญชีผิวทางและแสดงแหล่งชัด ไม่เดาจากจังหวัดตั้งต้นหรือระบุเป็นขอบเขตราชการ. โหลดข้อมูลผิวทางเฉพาะเมื่อเปิดตัวกรองตอนควบคุม.

- ประวัติการเปลี่ยนแปลง: แยกตัวกรองช่วงวันที่ไว้ใน Noona ต้นฉบับสำหรับรอบถัดไป เนื่องจากยังไม่ยืนยัน RPC ใหม่ pn2_search_history_date_v1 ในฐานจริง จึงไม่มีฟอร์ม/การเรียก RPC/migration วันที่ใน release นี้ คงการค้นหาและตัวกรองเดิมพร้อมปุ่มล้างกลางไว้

### 2026-12-23 — local review: shared design palette and explicit P.3-01 variant
- User approved new cards and a single table/action/status/identity design system. Shared gradients and row fills in theme tokens, `shared-table-chrome.css` central presentation, and renderer in `master-data.js`. Old per-page calls migrated; retain print and map styles. Future UI changes must pass shared guard.
- P.3-01 confirmed-report and configuration-only reset tested with intercepted synthetic writes; existing contract remains intact. Multi-life work codes require a specific catalog variant before confirmation or report; no implicit highest-life default. No production writes, no GitHub push. Rollback only the affected local source and regenerate output; never reset unrelated local work.

### 2026-12-23 — Weekly archive report action and shared control depth
- Requested: after actual archive acknowledgement show the same compact report action pattern as P.3-01; use exact archived snapshot, existing PDF/print, Excel and JPG paths, without a sample-report title. No production writes.
- Shared control depth/motion uses central theme tokens; passive labels stay still, interaction respects motion settings. Rollback affected source only and rebuild.

- พ.3-01: expense recognition badge uses distinct copper brown semantic token in table and detail; no change to underlying financial classification or data.

- ผู้ใช้ยกเลิกแผงดูปี/กลุ่มงบเฉพาะหน้าภาพรวมโครงการ: ถอด UI และตัวโหลดของแผงนี้เท่านั้น; แถบหัวและตัวกรองสัญญาปกติคงอยู่. ชุดตรวจเดิมที่ทดสอบแผงถูกแทนด้วยการยืนยันการใช้ขอบเขตแถบหัวโดยไม่มีแผง.

- Shared filter layout root cause: selector applied flex-basis 150px to inner SmartChoice label, measured 150px label and 200px field. Constrain legacy label.field selector, keep shared standalone label content sized, apply theme-owned dropdown border/surface/depth; short route entry opacity only.

- คลังรายงาน: เพิ่มตัวกรองสถานะรายงาน (เก็บแล้ว/ฉบับร่าง) ผ่าน SmartChoice กลาง และค้นหา/ล้างด้วยโมดูลกลาง คงปีและกลุ่มงบตามแถบหัว. ถอดปุ่มลอยโหมดสว่าง/มืดทั้งสองขนาดจอ คงหน้าตั้งค่าระบบ.

- ตรวจป๊อปอัปรายละเอียดรายสัปดาห์ วันที่ส่งมอบ/ตรวจรับ/เบิกจ่าย รายละเอียดและแก้ไขสัญญา พ.3-01 และกล่องลูกบุคลากร/ช่วงทาง: ใช้ semantic modal action กลาง, X ไม่มีขอบ, ยกเลิก/ปิดซ้าย. คณะกรรมการ/ผู้ควบคุมงาน ผู้รับจ้าง บัญชีงบ ประเภทและชื่องาน หน่วยนับย้ายจาก datalist เป็น SmartChoice free-text adapter ที่คง native form owner. ไม่แตะข้อมูลจริง.

- จัดรายละเอียดประวัติทรัพย์สินโดยรวมระดับของยอดเงินไว้กับสรุปยอด ลดรายการซ้ำของช่วง กม. และขยายสัญญาอ้างอิงเต็มแถว. ย้ายปุ่มท้ายกล่องนำเข้า/กู้คิวและการยืนยันไปใช้ renderModalAction กลาง.

- ข้อมูลพื้นฐาน: ตัวกรองสถานะ/ติดต่อ ตำแหน่ง การเชื่อมโยงรหัสและประเภท ใช้ frame/SmartChoice กลาง พร้อมค้นหา alias/ตำแหน่ง/ประเภทงาน และผูกปุ่มย้ายผู้รับจ้างซ้ำหลังค้นหา ฟอร์มเพิ่มแก้ไขมี confirm และ SmartChoice ผสมค่าใหม่สำหรับรหัสงาน.

- Release QA: ปรับเฉดไอคอนจัดการสีน้ำเงินและเขียวให้ผ่าน contrast 4.5:1 ขึ้นไป และลดปลายสว่างเฉพาะ action gradient โดยใช้สีตระกูลการ์ดเดิม (ไม่เปลี่ยนการ์ด).


### 2026-12-23 — one-commit release candidate against b57ba3a
- Preserve newer Noona semantic design and shared controls, plus confirmed COM-FEE Weekly mobile metric alignment, single compact outlined numeric field with 44px hit target, contract identity emphasis, full-width personnel lines, and distinct lifecycle record surfaces; retain selection and edit guards. Bring over behavior-specific tests from #419 only; do not import stale color/filter assertions from older design.
- Remove redundant P.3-01 ready/done captions while retaining pending/exempt explanatory text. Date RPC migration and corresponding UI/test changes are deferred independently; no database writes. Rollback is limited to affected source/compiled assets.

- Release candidate mobile QA identified 25px actionable import-review badges (not passive badges) and feedback dismiss temporarily shrinking to 42px during the shared scale entrance. In shared table chrome, actionable review capsule now reserves 44px while the 25px paint and desktop appearance stay unchanged; coarse pointer feedback entrance fades without shrinking controls. Focused Chromium light/dark 640/375 and desktop verifies paint, true top/bottom hit target, cancel/no write, feedback start/end, reduced motion and unchanged desktop animation. No business rule/database change. Rollback only these two CSS owners plus generated bundles.
### 2026-12-23 — PR #423 hosted QA corrective batch
- Hosted Chromium found that the genuine PN Weekly highway registry jump had been unintentionally omitted when Asset History moved into the shared filter frame. Restore the existing matched/ambiguous route/section navigation in the diagram header, outside shared filters, preserving its existing handler and access model. Do not restore the stale HDMS chip. No data or RPC changes.
- Align legacy tests to approved shared operation modes: distinguish checkbox selection from map focus, separately assert selection column and split pavement ledger headers, retain route/KM/locality/lane data and unknown labels, passive archive status tone via actual shared renderer, and exact three consolidated Asset History detail groups while retaining warning, money, scope, focus and no-write assertions. Rollback only affected source/compiled assets and related tests; no database writes.- Local preemptive run of the hosted core steps skipped by the first failure found an existing approved mobile contract layout regression: the new inline-flex identity badge overrode the work-code-above-title rule. Restore block-level flex only on the existing registry mobile work-code layout owner; keep shared semantic color, content width, and desktop behavior. Strengthen geometry test across 320/360/375/390/425 and both themes, maintaining management checkbox, action ordering, and no-write guards.- Frozen-column pixel guard showed nondeterministic raw screenshot differences from paint settling (three of five isolated light Weekly repetitions, selection active: 1,323/3,078 pixels changed by at most one RGB level, zero magenta probe pixels; all ten settled comparisons byte-identical). Wait two animation frames before both screenshots; retain exact byte equality, opaque alpha, column bounds and true scrolling-underneath probe. No sticky source behavior change.
### 2026-12-23 — PR #423 second hosted QA test alignment
- Hosted Core, Weekly, Shared Popup and four standalone evidence workflows passed the same source tree. Remaining older tests incorrectly read legacy budget border colors/single strip on mobile and positional first/nth cells after shared management selection. Verify approved six distinct gradients, exact amount/count per group and total, white/right-aligned metrics, responsive 1600/768/390 tracks, keyboard/click selection; separate checkbox from ROW map/transfer focus and preserve pointer, downloaded CSV/reports, and zero writes. Section distance test uses its business column label and exact numeric value/clip assertions, not a shifted positional cell. These test alignments themselves do not change production data, runtime, or release cache behavior.- Full control-section visual review found two cards shared the same blue gradient and sampled normal amber label contrast reached only 4.388:1. Keep route blue and assign displayed control sections the existing violet semantic metric role; darken only the section-summary amber highlight through an existing-gold-token mix. Measured four distinct gradients and minimum normal text 4.828:1 desktop / 5.645:1 mobile, large text 4.196:1 desktop / 5.352:1 mobile with actual underlying glyph-area samples, right aligned and light ink, both themes. Desktop and mobile exact values/actions/no-write and responsive distances pass. No change to calculations, DB, other card palettes, or release cache policy; regenerate source and assets.
### 2026-12-23 — Consolidate residual UI from PRs #397 and #419 on live b28c270
- #397's central picker keyboard, detached listener cleanup, reattach and nested modal behavior are already present on live 28.38, with current-main Chromium 11 passes and one intentional viewport skip. Preserve the newer picker and existing P.3-01 form/filter, catalog, archive-status and Highway filter adapters; do not cherry-pick old generated files.
- Remaining native selection callers reused mountNativeSmartChoice for section route, manager section, registry direction section (desktop fine-pointer capability retained), depreciation group/rule category, and weekly amendment contract/payment. The original native IDs, dirty lock, confirmation, record scope, backend and read-only geometry capability are unchanged. Search typing cannot lock the contract; actual data edits do. Test the visible trigger, selection, exact backing identity, cancel and no writes before confirmation. Existing search tab no longer exposes add-route/add-section controls; use dedicated registry tab and road manager paths.
- #419's weekly progress/status and P.3-01 caption behavior are already shipped. Current icon precedes Manage; fresh narrow-width regression reproduced visible action spill (button right beyond cell right). Budget the reserved desktop management rail by actual labeled control plus 36px buttons and gaps: routes 256px, control sections 304px, pavement 288px, ROW 336px. Final Chromium proved all four headers align exactly with cells after saved widths and drag/reload, 4/6/5/6 controls within their cells on one line; mobile resize remains absent. Existing widths of data columns, global palettes, existing selection and data untouched.
- No schema/RPC/migration or access profile change. Isolated Windows SQL checkout needed physical LF normalization for PGlite's exact function body patches; tracked SQL blobs remain identical. Rollback: revert this scoped UI/test commit and regenerate bundles. Production writes: none.
- Full local QA at 640px reproduced an existing success notification overlay covering the following Registry view touch target. The unchanged feedback owner expires success after 3.5s. Wait only for successful notification to hide before the real tap; preserve the exact detail heading and confirmation/data assertions. No runtime feedback change.
- Release label increments from live 28.38 to 28.39 in authoritative index.html only; generated dist shells carry this label, package/schema version and cache policy unchanged.

### 2026-12-23 — Native offline cache install atomicity (28.39 / PR #397)

Hosted CI 51214939584 job 158190681114 failed after reconnect: an incomplete 503 native build cache remained beside the previous sealed build and the complete waiting build. The existing source opened the candidate cache before validating all dependency responses, showing an incomplete key during the deliberately paused failed dependency. Keep the existing release labels, full CI and native/staged cache versioning. `src/offline-app-precache.js` checks a sealed marker without creating a cache; settles all 39 dependency validations before opening the candidate key, then performs sequential awaited writes and seals the marker last. On error it deletes only an incomplete candidate, never a previously sealed cache. Runtime `app.js` regenerated. Current dependencies total 2,513,534 bytes; no expanded fetch count. Previous exact head 23c017dd failed the strengthened paused-503 assertion while the fixed Chromium lifecycle, coherent-refresh unit 8/8, source and build passed. Test `tests/offline-app-precache.browser.mjs` requires no unverified native key while paused or after failure/refresh, retains old-tab/draft/update/print/offline assertions. No data changes, UI version label changes or test relaxation. Rollback via reverting this isolated hotfix commit; preserve active cache and old clients during any later release.

### 2026-12-23 — NOONA-R05 shared Highway KPI visual semantics
- Read-only current published b28c270 snapshot showed overview, Route Registry, and ROW each had 3 distinct paints for 4 metrics because forest and blue share the same blue token. Control Sections had 4 paints from a page-only special case; pavement intentionally has 2 metrics with 2 paints.
- Shared selector now assigns existing violet semantic role to displayed control-section count and ROW side-width range; remove obsolete tab-specific render override. Preserve route/count blue, distance green, geometry amber. No CSS/palette, number, unit, formula, scope, access, or database changes.
- Actual synthetic Chromium desktop 2048/mobile 390, light/dark, five views: 20/20 combinations, distinct colors 4/4 (overview/routes/sections/ROW), 2/2 pavement; all values right aligned, exact fixture values unchanged, no writes. Pixel samples underneath actual rendered normal text minimum contrast 5.451:1 desktop, 5.494:1 mobile; large text 5.075:1 desktop, 5.417:1 mobile. Existing focused guard/math suite 45/45. Source generation, verify-source and build pass.
- Isolated local worktree only; no deploy or push. Rollback the 2 selector metadata changes and restore no longer needed page override, then regenerate bundles. Rebase onto latest verified main before eventual combined release.

## 2026-12-23 — Release-only automatic visible version (local tooling candidate)

- Goal: remove manual sidebar-number edits and count exactly one intended product release. Source of truth remains the existing index.html label, with a unique adjacent committed release intent. Integer minor increments are not decimal arithmetic; explicit major resets minor. Re-running prepare uses the same intent; CI/build/deploy and data imports never write version metadata.
- Decision: preflight exact current origin/main, run release:prepare before staging the final product release, and check the immutable transition read-only in CI. Alternatives rejected: CI/deploy-side auto-commit (different tested tree, write loop), run number/time/tag-derived labels (rerun or external mutable input), package/DB version bump (wrong scope). Product scope is published assets and manifest-owned source, real shell or source/build changes; docs/tests/diagnostics/DB-only edits do not bump the web label.
- Parallel release collision: adjacent unique marker verifies previous version and previous intent, not just number. A stale candidate fails on the current base. A marker-free legacy 28.38 → 28.39 transition is the only bootstrap exception for the already-prepared release. Adopt after 28.39 deployment; first managed product release requires 28.40 or explicitly approved major. Rerun/dispatch and docs-only commits verify first-parent release anchor, so a previously failed unversioned product commit cannot be published via dispatch.
- CI efficiency: only a managed, valid label/marker delta with every remaining index byte identical is removed from scope classification; real shell/pin/markup or malformed/stale metadata retains full testing. The release guard itself remains required; changed release helper invalidates exact-tree proof reuse.
- Rollback: keep existing 28.39 route unchanged, publish this tooling only after rebasing to verified deployed main, and never deploy an older commit or mutate a tested release's label. No changes to existing PWA digest/member pin strategy, package version, database or runtime data.

## 2026-12-23 — Static cleanup of retired overview presentation helpers (CLEAN-01)
- Goal: remove unreachable frontend code and redundant inner copies without changing user behavior. Scope: only src/operations.js and src/reference-layout.js, generated app.js via source tool; no database, flags, legacy import/report compatibility, GIS, CSS or historical migrations. Base b28c270e8b1d0a5e7ea800756e0ed570f0d6fd1c.
- Evidence: parsed 31 non-vendor manifest JS outputs on current main, pending 28.39 candidate 75f2440, and Noona original using local Node Acorn. No parse errors or dynamic eval/Function use. Removed retired presentation functions ovSpark, ovBadge, ovMillions, ovPercent, renderDashboardProjectsTable, renderBudgetAccountChart, renderScopeBudgetStrip; nested stat, OV_COLORS, miniSparklineSVG, deltaBadge each declaration-only inside initializeUI. Canonical module-level exports miniSparklineSVG and deltaBadge in src/registry-dialogs.js remain and are tested. Removed one duplicate comment. Kept editReportName due to historical edit semantics, and actively called side-label helpers because they own separate lazy-module contracts.
- Options: (recommended) remove only proven unreachable declarations; keep all (no simplification); broader merge/delete (not justified without caller/compatibility proof). After source generation, AST after dropping those 11 declarations and normalizing only PN_OFFLINE_ID is byte-equivalent serialized AST SHA-256 d4f7290c41671033767a0ece6fc7a57b07b29da05f6a3135510e7c8742ce9f39. Generated offline identity correctly changes 648db68683c44b21 to 73d71796543bfab0.
- Validation: source verification/build passed; 34 focused contract/cache/runtime/guard tests and 171 core assertions passed. No browser visual changes intended; no production or deployment tests executed. Isolated candidate only; re-evaluate exact base against pending release before integration. Rollback: revert this scoped change and regenerate source/pins, never restore unrelated legacy files.

### 2026-12-23 — 28.40 ready-only integration
- Reconcile the three previously sealed local work packages (059880e highway KPI tones, bab437f release-version tooling, ae99f02 exact CLEAN-01 retired declarations) on verified live 16b00e8. Regenerate current bundles; preserve 28.39 dropdown, PWA and data behavior. No ongoing cleanup, app split, source mapping, GIS preview, Audit date, CSV/schema or database changes. Rollback: revert this single scoped release tree; leave previously sealed releases and live data intact.

### 2026-12-25 — Pavement ledger report (General + Roadnet) & shared responsive dialog
- Goal: wire live `บัญชีผิวทาง` report preview/export (`มาตรฐาน` 22-col and `Roadnet` 18-col A4 landscape XLSX/PDF/PNG/ZIP) alongside `บัญชีเขตทาง` using the existing shared report modal (`openHighwayReportDialog`) and separate browser width persistence (`pn-weekly:pavement-report-widths:v1`).
- Decision: register `src/pavement-report-model.js`, `src/pavement-roadnet-workbook.js`, `src/pavement-general-workbook.js`, and `src/pavement-report-renderer.js` in `src/manifest.json` inside `highway-controller.js` before `src/highway-controller.js` (zero extra imports, preserving lazy loading in `highway-controller.js` and keeping `app.js` lean). Generalize `getRowReportWidths`/`saveRowReportWidths`/`bindRowReportSettings`/`openFormSettingsDialog` with `scope='row'|'pavement'` while preserving `openRowReport()`/`openRowFormSettings()` behaviors. Exclude `.hw-row-form-settings-desktop` from the `<=360px` `:has(> :nth-child(4))` wrap rule so pavement toolbar stays single-row on narrow phones. Enrich `vm.filteredSegments` from raw `highwayState.pavementSegments` inside `openPavementReport()` to retain `eq`, `mission`, and `lane_details` without changing `selectPavementViewModel`.
- Rollback: revert the pavement report source files, manifest entry, controller/page/CSS/test changes, and regenerate bundles via `node tools.mjs source`. No SQL/schema/RLS changes or `.main-report`/`.p301-accessible` edits.

### 2026-12-25 — พ.3-01 ค่าเสื่อมราคาวิธีเส้นตรง (อัตรามาตรฐาน)
- Owner-approved scope: PN Weekly และ PN-HMS. เปลี่ยนเฉพาะตัวคำนวณกลาง `calculateP301Schedule` เมื่ออัตราที่บันทึกตรงกับอัตรามาตรฐาน 2 ตำแหน่งของอายุการใช้งาน หรือไม่ระบุอัตรา ใช้ราคาทุนหารอายุการใช้งาน คำนวณเศษปีตามจำนวนวันและปัดเป็นสตางค์ในแต่ละงวดอย่างแม่นยำ ไม่ใช้เปอร์เซ็นต์ที่ปัดแล้วคูณราคาทุน อัตราที่แสดงและ rate override ที่แตกต่างจากมาตรฐานยังคงเดิม
- ข้ออ้างอิง: หนังสือกรมบัญชีกลาง กค 0410.3/ว 43 ลงวันที่ 29 มกราคม 2562 คู่มือการบัญชีภาครัฐ เรื่อง ที่ดิน อาคาร และอุปกรณ์ บท 5 (ราคาทุนหารอายุใช้งาน และคงราคาตามบัญชี 1 บาทปีสุดท้าย) และคำสั่งเจ้าของระบบ 25 ธันวาคม 2569
- ผลตัวอย่าง: ราคาทุน 861,000 บาท, อายุ 15 ปี, วันได้มา 4 ก.ย. 2569, อัตราแสดง 6.67%, ปีละ 365 วัน: งวดแรก 27 วัน 4,246.03 บาท, 57,400.00 บาท/ปีเต็ม, งวดสุดท้าย 338 วัน 53,152.97 บาท, มูลค่าสุทธิ 1.00 บาท
- ไม่เปลี่ยนวันเริ่มคิดค่าเสื่อม วิธีนับวันเดิม วันสิ้นสุด สูตรอัตรา override ข้อมูลสัญญา การตั้งค่า หรือรูปแบบรายงาน; ไม่เปลี่ยนฐานข้อมูล / รายงานที่บันทึกแล้ว. การสร้างรายงานใหม่จากข้อมูลเดิมจะใช้เครื่องคำนวณมาตรฐานที่แก้แล้วตามคำสั่ง. ประเด็นเดิมของวันเริ่ม 2 ต.ค. ในปีงบที่มี leap day และเลือก fixed 365 แยกจากงานแก้สูตรนี้ ไม่เปลี่ยนโดยพลการ
- ทดสอบ `tests/p301-rate-basis-correction.test.mjs` (แบบจำลองสตางค์แบบ rational 30,000 ชุด, ตัวอย่างจริงโดยไม่อ่านฐานจริง, explicit override, document/HTML/XLSX, annual/partial/final) และ source/generated bundle parity. ไม่มี schema/grant/migration หรือแก้รายงานที่บันทึกไว้
