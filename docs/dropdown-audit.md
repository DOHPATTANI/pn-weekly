# บัญชี Dropdown ของ PN Weekly

ฐานก่อนแก้: commit `a3ed8f9f74f8251d443bc7ce2d5f40c024824879` / tree `97da5c963be88b3f6dcf6eab9a68758f412eea60`.

## วิธีนับและข้อจำกัด

บัญชีตรวจจาก source ของแอปที่ build จริง, index และเจ้าของที่สร้าง/ติดตั้ง control ตอนรัน ไม่รวม generated bundle สำเนาอีกชุด ไม่ถือว่าจำนวน match ใน grep คือจำนวน Dropdown. นับหนึ่งรหัสต่อหน้าที่และบริบท ไม่แยกทุกตัวที่เกิดจากการเพิ่มแถวช่องจราจร, ไม่รวม backing select ซ้ำกับ widget. บัญชีรวม Dropdown ที่พบและกรณีเปรียบเทียบ (เช่น native ที่อนุญาต, command, hidden, lock และ alias ที่ไม่แสดง); จึงไม่ใช่จำนวน visible controls พร้อมกัน และไม่ได้อ้างว่าเปิดตรวจ runtime ครบทุกเงื่อนไข.

| การนับ | รายการ |
|---|---:|
| ทะเบียนทางหลวงและฟอร์มที่เกี่ยวข้อง | 80 |
| หน้าอื่น ตัวเลือกใน shell และ modal | 111 |
| รวมรายการบัญชี | 191 |
| สอดคล้องอยู่แล้วจากซอร์ส | 81 |
| ปรับในชุดนี้ (รวมคืน native สำหรับแถบหัว) | 38 |
| ข้อยกเว้น/คนละชนิด รวม hidden และ alias | 66 |
| ยังต้องตัดสินหรือทดสอบเพิ่ม | 6 |

## กติกาและการเลือกวิธี
- Mandatory preflight: `Rules.md`, `AGENTS.md` ที่ราก (ตรวจรายการไฟล์แล้วไม่พบ `AGENTS.md` เฉพาะใต้ source/test ที่ตรวจ), `DESIGN.md`, `docs/DEVELOPMENT-WORKFLOW.md`, `docs/ARCHITECTURE-DECISIONS-v26.md`, `docs/AI-ENTRY-MAP.md`, `docs/UI-RELEASE-GATE.md`, `src/manifest.json`, และ `.github/workflows/ci.yml`. ใช้ Ponytail, PN Swarm, Understand Repository, Implement Feature, Design and Run Tests และ pn-impeccable-review เป็นคู่มือเฉพาะจุด.
- 9/10 ใช้ `smartChoiceField` / `bindSmartChoice` ใน `src/contract-work-code-picker.js` ผ่าน `mountNativeSmartChoice` ใน `src/contract-native-choices.js` ที่เจ้าของจุดใช้งาน: คงค่าฟอร์ม ตัวกรอง เงื่อนไขการล็อก และช่องค้นหาที่รับพิมพ์อิสระ. ไม่มีโมดูล Dropdown ใหม่.
- 5/10 ตรวจซอร์สอย่างเดียว: เสี่ยงไม่เจอค่าเก่าหลังตัวเลือกพึ่งกันเปลี่ยน จึงไม่พอสำหรับจุดที่แก้.
- 2/10 แปลง `<select>` ทั้งหมดจากตัวเรียกกลาง: ไม่เลือกเพราะทำลายข้อยกเว้นแถบหัว, selector ควบคุมขอบเขต, datalist เพิ่มค่าจากข้อความ, แบบฟอร์มที่ล็อก และตัวสลับชนิดไฟล์.
- ข้อยกเว้นที่มีหลักฐาน: แถบหัวปีงบ/กลุ่มงบคง native ตามคำสั่งเดิม; รายการ Archive ที่ซ่อนอยู่และเขียน global scope ไม่ใช่ตัวกรองแยก; คำสั่ง/ตัวเลือกขนาดหน้า/format, เวลา/วันที่/ไฟล์, ค่าควบคุมเรขาคณิตสั้นและค่าที่ล็อกอยู่ต้องไม่ถูกบังคับให้เป็นช่องค้นหา.
- Guard อยู่ในชุดจำลอง Dashboard, Weekly และ Contract Registry เดิม: ตรวจว่า select ใน drawer ถูกผูกกับตัวเลือกกลางทุกรายการ และแถบบนยัง native. ไม่ตั้ง CI workflow ใหม่หรือ merge/deploy. เก็บชื่อไฟล์และข้อมูลทดสอบจำลอง ไม่แตะฐานจริง.
- ติดตามการแก้โมดูลกลาง (ไม่เปลี่ยนจำนวนรายการในบัญชี): DD-L01 Tab/Shift+Tab ไปกลับระหว่างคำค้นกับปุ่มล้างและไม่เปลี่ยนค่าที่เลือก; DD-L02 แทนที่หน้าแล้วคืนตัวดัก viewport/scroll/pointer ที่ติดตั้งตอนเปิด; DD-L03 ถอดและคืนฟอร์มแม่แล้ว draft, native select และ handler ยังอยู่. โค้ดอยู่ใน `src/contract-work-code-picker.js`; Regression อยู่ใน `tests/visual/contract-work-code-picker.spec.ts`. Safari บนอุปกรณ์จริงต่างจาก WebKit WPE จำลอง.

### ติดตาม 11 รายการจาก Draft #397
- DD-F01/02: แบบฟอร์ม พ.3-01 ใช้ตัวเลือกกลางสำหรับประเภทเงินและวิธีได้มา; เทสต์ค้นหา เลือก ปิดโดยไม่เขียน เปิดใหม่ แล้วบันทึกใน fixture ยืนยัน scope และรหัสงานเดิม. ไม่เปลี่ยนข้อมูลในฐานจริง.
- DD-F03–05: Dashboard/Weekly มี 3 ตัวเลือกเดิมที่ซ่อนอยู่. เพิ่ม guard ตรวจ DOM ทั้งสองหน้าและยืนยันว่า Weekly มีเฉพาะตัวกรองกลางที่ทำหน้าที่เดียวกัน.
- DD-F06–11: การกู้คืน workspace และงานนำเข้า GIS/CSV 5 รายการยังพัก; ไม่เปลี่ยน preview/confirm หรือออกนอกขอบเขต #394. ไม่อ้างว่าตรวจครบทุกเงื่อนไข runtime.
- DD-L02: แยก fixture วัดตัวดักเหตุการณ์จาก app startup ที่ติดตั้งตัวดักของหน้าอื่น. ยังคงตรวจ 5 ตัวเดิมและตรวจสถานะปิด/ค่า draft/การเลือกหลัง reattach ครบ.

## ผังหลักฐานก่อน–หลัง

| จุดรับงาน | ฐานก่อนแก้ | ตำแหน่งหลังแก้ในชุดนี้ |
|---|---|---|
| DD-01/DD-02: preflight และสำรวจทั้ง repo | owner map ใน `docs/AI-ENTRY-MAP.md`, สแกนแท็ก/ตัวสร้างแบบไดนามิก และไล่เจ้าของการ bind | บัญชีด้านล่าง; ตัด generated files, controls ที่ไม่แสดง และ aliases ออกจากการอ้างจำนวนที่เห็น |
| Dashboard, Weekly และหัวทะเบียนสัญญา | `src/operations.js:1218,1631` Dashboard mount เฉพาะงบ, Weekly ใช้ native และทะเบียนสัญญา mount หัวเว็บ | `src/operations.js:1207–1223` อัปเกรด drawer เดิม และ registry browse ยังคงแยกจากหัวเว็บ; guard อยู่ใน 3 spec ที่เกี่ยวข้อง |
| ผิวทาง/เขตทาง/ตอนควบคุมที่ตรวจพบ | `src/highway-controller.js:1245,2511`, `src/highway-direction-dialog.js:31`, `src/pages/highways.js:715` | `src/highway-controller.js:1287,1492,1507,2254,2515`; `src/highway-direction-dialog.js:142,449,559,575`; `src/pages/highways.js:714–719` |
| ตัวกรองบัญชี พ.3-01, ตัวเลือกทรัพย์สิน, โครงการ/กิจกรรม, แก้ย้อนหลัง | `src/registry-dialogs.js:18–19`, `src/operations.js:920,1131,1137,1867,2020` | `src/registry-dialogs.js:19–46`, `src/operations.js:924,1137,1875–1877,2081`; ใช้ native value และซิงก์ตัวเลือกเมื่อข้อมูลพึ่งกันเปลี่ยน |
| ชื่องานในข้อมูลพื้นฐาน | `src/master-data.js:118` ช่องประเภทงาน native และรหัสงานเป็น free text | ใช้ adapter เฉพาะช่องประเภทงาน; รหัสงานยังเป็น input+datalist และ FormData เท่าเดิม |

หลักฐานที่ไม่ควรใช้แทนกัน: ไม่มีการทดสอบ Safari บนอุปกรณ์จริง ไม่มีการปล่อยเว็บ ไม่มีการแก้ production. ชุด Node `pavement-roadnet-choices.test.mjs` มี 3 เคสตกทั้ง main ตรงรุ่นและชุดนี้ด้วยค่ารายการตัวเลือกเดิม จึงไม่แก้สัญญาข้อมูลผิวทางนอกขอบเขต ห้ามนับเป็นผลผ่าน. ตามกฎ UI ของ repo ยังไม่รับรอง visual ทุกธีม/ทุกช่วงจอหรือพร้อมปล่อยจากงานรอบนี้.

## รายจุด
ตำแหน่งในตารางเป็นของฐานก่อนแก้ เพื่อให้ค้น diff จากรหัสได้ตรง. สถานะหลังแก้เป็นข้อเท็จจริงในรุ่นที่เสนอ ไม่ใช่ผล deploy.

| รหัส | บริบท | ต้นทาง:บรรทัด | เจ้าของเดิม | ก่อนแก้ | หลังแก้ | เหตุผล / การตรวจที่เหลือ |
|---|---|---|---|---|---|---|
| all.globalFunding | Header | src/operations.js:1140,1631 | periodBar; mountNativeSmartChoice on projects | gap-exception | ปรับในชุดนี้ | คืน native บนหัวทะเบียนสัญญา โดยไม่แตะตัวกรองขอบเขตเฉพาะหน้า |
| all.globalYear | Header | src/operations.js:1140,1631 | periodBar; mountNativeSmartChoice on projects | gap-exception | ปรับในชุดนี้ | คืน native บนหัวทะเบียนสัญญา โดยไม่แตะตัวกรองขอบเขตเฉพาะหน้า |
| weekly.report-select | Weekly header | src/operations.js:1140; pages/weekly.js:11,17 | periodBar native | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกสัปดาห์ที่เปลี่ยน scope/ร่างและยืนยันข้อมูล ไม่ใช่ตัวกรองย่อยทั่วไป |
| dashboard.budget | Dashboard filters | src/operations.js:1186,1218 | shared tools + mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Reference matcher with clear and native-value bridge |
| dashboard.plan | Dashboard filters | src/operations.js:1187,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| dashboard.stage | Dashboard filters | src/operations.js:1189,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| dashboard.route | Dashboard filters | src/operations.js:1190,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| dashboard.work-code | Dashboard filters | src/operations.js:1191,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| dashboard.contractor | Dashboard filters | src/operations.js:1193,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| dashboard.supervisor | Dashboard filters | src/operations.js:1194,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| dashboard.category-filter | Dashboard work type | src/pages/dashboard.js:106; src/operations.js:863–874 | CSS-hidden legacy alias | exclude | ข้อยกเว้น/คนละชนิด | ไม่แสดงใน Dashboard ปัจจุบันตาม src/contract-filters.css:3; renderer ปัจจุบันข้ามสาขาสำรอง; ไม่ mount ซ้ำ |
| dashboard.browse.year | Dashboard read-only browse | src/pages/dashboard.js:150–159 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Independent page-local scope |
| dashboard.browse.funding | Dashboard read-only browse | src/pages/dashboard.js:150–159 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Independent page-local scope |
| weekly.budget | Weekly filters | src/operations.js:1186,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.plan | Weekly filters | src/operations.js:1187,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.category | Weekly filters | src/operations.js:1188,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.stage | Weekly filters | src/operations.js:1189,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.route | Weekly filters | src/operations.js:1190,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.work-code | Weekly filters | src/operations.js:1191,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.contractor | Weekly filters | src/operations.js:1193,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.supervisor | Weekly filters | src/operations.js:1194,1218 | shared tools; native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.weekly-status | Weekly legacy budget selector | src/pages/weekly-table.js:16; src/operations.js:884 | CSS-hidden legacy alias | exclude | ข้อยกเว้น/คนละชนิด | drawer หลักใช้ registry-filter-budget; ซ่อน disclosure เดิมตาม src/compact-filter-layout.css:273–275 ไม่ mount ซ้ำ |
| weekly.category-filter | Weekly legacy work-type selector | src/pages/weekly-table.js:16; src/operations.js:884 | CSS-hidden legacy alias | exclude | ข้อยกเว้น/คนละชนิด | drawer หลักใช้ registry-filter-category; ซ่อน disclosure เดิมตาม src/compact-filter-layout.css:273–275 ไม่ mount ซ้ำ |
| weekly.amend.contractId | Weekly amendment | src/operations.js:2020 | selectField native | gap-conditional | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| weekly.amend.payment | Weekly amendment | src/operations.js:2025 | selectField native | review | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| contracts.budget | Contract Registry filters | src/operations.js:1186,1218 | shared tools + mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | No rework |
| contracts.plan | Contract Registry filters | src/operations.js:1187,1218 | shared tools + mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | No rework |
| contracts.stage | Contract Registry filters | src/operations.js:1189,1218 | shared tools + mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | No rework |
| contracts.route | Contract Registry filters | src/operations.js:1190,1218 | shared tools + mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | No rework |
| contracts.work-code | Contract Registry filters | src/operations.js:1191,1218 | shared tools + mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Conditional |
| contracts.contractor | Contract Registry filters | src/operations.js:1193,1218 | shared tools + mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | No rework |
| contracts.supervisor | Contract Registry filters | src/operations.js:1194,1218 | shared tools + mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | No rework |
| contracts.browse.year | Contract browse | src/pages/projects.js:57–58 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Not top header |
| contracts.browse.funding | Contract browse | src/pages/projects.js:57–58 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Not top header |
| contracts.rowCount | Contract table | src/operations.js:805,1631 | mountNativeSmartChoice | smart-utility | สอดคล้องอยู่แล้ว | Do not change in same patch |
| contract.funding | Contract parent | src/registry-dialogs.js:177,185; operations.js:1876 | mountContractNativeChoices parent | smart | สอดคล้องอยู่แล้ว | Validate form value preservation |
| contract.year | Contract parent | src/registry-dialogs.js:177,185; operations.js:1876 | mountContractNativeChoices parent | smart | สอดคล้องอยู่แล้ว | Not top header |
| contract.payment | Contract parent | src/registry-dialogs.js:177,185; operations.js:1876 | mountContractNativeChoices parent | smart | สอดคล้องอยู่แล้ว | Existing |
| contract.classificationBudget | Contract parent | src/operations.js:1873–1876 | mountContractNativeChoices parent | smart | สอดคล้องอยู่แล้ว | Dependent account |
| contract.classificationProject | Contract parent | src/operations.js:1873–1876 | mountContractNativeChoices parent | smart | สอดคล้องอยู่แล้ว | Dependent project |
| contract.classificationActivity | Contract parent | src/operations.js:1873–1876 | mountContractNativeChoices parent | smart | สอดคล้องอยู่แล้ว | Dependent activity |
| contract.classificationCode | Contract parent | src/operations.js:1873–1876 | smartChoiceField + bindSmartChoice | smart | สอดคล้องอยู่แล้ว | Dependent classification lookup |
| contract.workCode | Contract parent | src/registry-dialogs.js:175; contract-work-code-picker.js:101 | smartChoiceField + bindSmartChoice | smart | สอดคล้องอยู่แล้ว | Existing normalized code |
| contract.workTypeName | Contract parent | src/registry-dialogs.js:172,177,187 | datalist + add-to-master | mixed | ข้อยกเว้น/คนละชนิด | Free text and Add supported; don't migrate as strict select |
| contract.title | Contract parent | src/registry-dialogs.js:172,177,187 | datalist + add-to-master | mixed | ข้อยกเว้น/คนละชนิด | Dependent name/type/code and free text |
| contract.budgetAccount | Contract parent | src/registry-dialogs.js:172,177,187 | datalist + add-to-master | mixed | ข้อยกเว้น/คนละชนิด | Free text and Add supported |
| contract.contractorName | Contract parent | src/registry-dialogs.js:172,177,187 | datalist + add-to-master | mixed | ข้อยกเว้น/คนละชนิด | Free text and Add supported |
| contract.unit | Contract parent | src/registry-dialogs.js:177 | datalist | mixed | ข้อยกเว้น/คนละชนิด | Editable suggestions and custom value |
| contract.span.route | Contract child span | src/registry-dialogs.js:87–89 | mountContractNativeChoices span | smart | สอดคล้องอยู่แล้ว | Official route reference |
| contract.span.section | Contract child span | src/registry-dialogs.js:87–89 | mountContractNativeChoices span | smart | สอดคล้องอยู่แล้ว | Dependent section; hidden backing link fields aren't dropdowns |
| contract.span.side | Contract child span | src/registry-dialogs.js:39,89 | mountContractNativeChoices span | smart | สอดคล้องอยู่แล้ว | Legacy values preserved |
| contract.span.extent | Contract child span | src/registry-dialogs.js:35,89 | mountContractNativeChoices span | smart | สอดคล้องอยู่แล้ว | Dependent KM behavior |
| contract.person.group | Contract child personnel | src/registry-dialogs.js:112 | mountContractNativeChoices person | smart | สอดคล้องอยู่แล้ว | Existing |
| contract.person.duty | Contract child personnel | src/registry-dialogs.js:112 | mountContractNativeChoices person | smart | สอดคล้องอยู่แล้ว | Existing |
| contract.person.name | Contract child personnel | src/registry-dialogs.js:60,112 | datalist | mixed | ข้อยกเว้น/คนละชนิด | Editable full name and agency/role behavior |
| contract.extension.type | Contract child extension | src/registry-dialogs.js:122 | mountContractNativeChoices extension | smart | สอดคล้องอยู่แล้ว | Existing |
| contract.transfer.target | Contract transfer | src/operations.js:898–901 | searchableContractorField + bindContractorChoice | mixed | ข้อยกเว้น/คนละชนิด | Searchable bespoke exact-ID target; migration only if keyboard/resolution retained |
| contractImport.funding | Contract external/system import | src/registry-dialogs.js:222 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Applies to CSV/system and Excel G-3/emergency branches |
| contractImport.year | Contract external/system import | src/registry-dialogs.js:222,230 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Parser updates from fiscal year; sync must remain |
| contractImport.contractorMatch | Contract import preview | src/registry-dialogs.js:221–222 | mountNativeSmartChoice dynamic | smart | สอดคล้องอยู่แล้ว | Regenerated by row after preview |
| contractImport.highwayMatch | Contract import preview | src/registry-dialogs.js:222 | mountNativeSmartChoice dynamic | smart | สอดคล้องอยู่แล้ว | Regenerated by row after preview and choice |
| contractImport.highwaySplit | Contract import preview | src/contract-import-review.js:107; registry-dialogs.js:222 | mountNativeSmartChoice dynamic | smart | สอดคล้องอยู่แล้ว | Row and part identifiers distinct; report findings separate from highway-tab controls |
| personnelImport.funding | G-4 personnel import | src/registry-dialogs.js:151 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Already central |
| personnelImport.year | G-4 personnel import | src/registry-dialogs.js:151 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Already central |
| p301.preview.year | P.3-01 preview | src/pages/p301.js:22,60 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Independent page-local |
| p301.preview.funding | P.3-01 preview | src/pages/p301.js:22,61 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Independent page-local |
| p301.advanced.budget | P.3-01 advanced filters | src/registry-dialogs.js:6,18–19 | advancedFilterHTML native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.advanced.workType | P.3-01 advanced filters | src/registry-dialogs.js:6,18–19 | advancedFilterHTML native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.advanced.workCode | P.3-01 advanced filters | src/registry-dialogs.js:6,18–19 | advancedFilterHTML native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.advanced.route | P.3-01 advanced filters | src/registry-dialogs.js:6,18–19 | advancedFilterHTML native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.advanced.contractor | P.3-01 advanced filters | src/registry-dialogs.js:6,18–19 | advancedFilterHTML native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.advanced.personnel | P.3-01 advanced filters | src/registry-dialogs.js:6,18–19 | advancedFilterHTML native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.override.workCode | P.3-01 asset form | src/operations.js:920; p301-province-code.js:9 | smartChoiceField + bindSmartChoice | smart | สอดคล้องอยู่แล้ว | Provincial override |
| p301.override.variant | P.3-01 asset form | src/operations.js:920 | selectField native | review | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.override.recognitionOverride | P.3-01 asset form | src/operations.js:920 | selectField native | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| p301.override.assetCategory | P.3-01 asset form | src/operations.js:920 | selectField native | gap-candidate | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.override.dayCountMethod | P.3-01 asset form | src/operations.js:920 | selectField native | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| p301.override.fundType | P.3-01 asset form | src/operations.js:920,926 | mountNativeSmartChoice | smart | ปรับแล้ว | เก็บค่า select เดิมและไม่เปลี่ยนกลุ่มงบของสัญญา |
| p301.override.procurementMethod | P.3-01 asset form | src/operations.js:920,927 | mountNativeSmartChoice | smart | ปรับแล้ว | เก็บค่า select เดิมและกติกาละเว้นค่าเริ่มต้นในผลบันทึก |
| p301.override.partyRole | P.3-01 asset form | src/operations.js:920 | selectField native | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| p301.override.unit | P.3-01 asset form | src/operations.js:920 | datalist | mixed | ข้อยกเว้น/คนละชนิด | Free text suggestions |
| p301.defaults.defaultFundType | P.3-01 form layout | src/operations.js:931 | selectField native | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| p301.defaults.defaultProcurementMethod | P.3-01 form layout | src/operations.js:931 | selectField native | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| p301.depreciation.group | P.3-01 depreciation | src/operations.js:1131 | selectField native | gap-candidate | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| p301.rule.recognitionType | P.3-01 rule editor | src/operations.js:1137 | selectField native | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| p301.rule.assetCategory | P.3-01 rule editor | src/operations.js:1137 | selectField native | gap-candidate | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| assetHistory.historyFunding | Asset history | src/pages/asset-history.js:543; operations.js:1002 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Page-local, must stay smart |
| assetHistory.historyYear | Asset history | src/pages/asset-history.js:543; operations.js:1002 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Page-local, must stay smart |
| assetHistory.historyAsset | Asset history | src/pages/asset-history.js:543; operations.js:1002 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Stable road/section value; page-local |
| assetHistory.historySide | Asset history | src/pages/asset-history.js:543; operations.js:1002 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Already central |
| assetHistory.historyExcelScope | Asset history preview | src/operations.js:985 | mountNativeSmartChoice | smart | สอดคล้องอยู่แล้ว | Already central |
| archive.funding | Archive | src/operations.js:1412–1413,1625–1626; pages/reports.js:24 | archiveFilters native | exclude-legacy | ข้อยกเว้น/คนละชนิด | Hidden in final reference layout; aliases shared global scope, no independent filter |
| archive.year | Archive | src/operations.js:1412–1413,1625–1626; pages/reports.js:24 | archiveFilters native | exclude-legacy | ข้อยกเว้น/คนละชนิด | Hidden in final reference layout; aliases shared global scope, no independent filter |
| master.workName.typeId | Basic data editor | src/master-data.js:118 | selectField native | gap-candidate | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| master.workName.workCodeOptions | Basic data editor | src/master-data.js:118 | datalist | mixed | ข้อยกเว้น/คนละชนิด | Retain existing multi-code/add validation |
| master.import.duplicatePolicy | Basic data import | src/master-data.js:120 | native enum | review | ข้อยกเว้น/คนละชนิด | ข้อตกลงเรื่องข้อมูลซ้ำและการยืนยัน ไม่ใช่การค้นหา entity |
| basic.catalog.budget | Basic data work-code browse | src/operations.js:1867 | selectField native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| basic.catalog.project | Basic data work-code browse | src/operations.js:1867 | selectField native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| basic.catalog.activity | Basic data work-code browse | src/operations.js:1867 | selectField native | gap | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงค่าและ handler เดิม |
| report.layout.week | Report layout studio | src/operations.js:1700 | selectField native | review | ข้อยกเว้น/คนละชนิด | เลือกขอบเขตรอบรายงานเพื่อแสดงตัวอย่าง ไม่เปลี่ยนชนิดคำสั่ง/ข้อมูล |
| report.layout.format | Report layout studio | src/operations.js:1702 | native command | exclude | ข้อยกเว้น/คนละชนิด | Command/export format choice; not searchable business record |
| restore.targetFunding | State restore studio | src/operations.js:1789 | selectField native | review | ยังค้าง | ยังไม่ได้พิสูจน์ flow แบบ preview/cancel จำลองของการนำเข้าทับทั้ง workspace; รักษาพฤติกรรมเดิม |
| restore.mergeMode | State restore studio | src/operations.js:1789 | native workflow policy | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกนโยบายรวมประวัติที่มีผลต่อข้อมูลทั้งหมด ไม่ใช่การค้นหา entity |
| settings.fontSize | Settings | src/operations.js:1443 | native preference | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| settings.motion | Settings | src/operations.js:1443 | native preference | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| settings.theme | Settings | src/operations.js:1444 | native preference | review | ข้อยกเว้น/คนละชนิด | ตัวเลือกค่าคงที่ของวิธีคำนวณ/รายงาน/การแสดงผล ไม่ใช่ค้นหารายการธุรกิจ; คงผลเดิม |
| table.pageSize | Navigation/utility | src/operations.js:389,805 | native utility | exclude | ข้อยกเว้น/คนละชนิด | Except existing Contract customization, not business filter; generic owner |
| settings.logoFile + import files | Settings/Import | src/pages/settings.js:9; registry-dialogs.js:151,222; master-data.js:120 | native file chooser | exclude | ข้อยกเว้น/คนละชนิด | File control and native type validation |
| date fields | Forms / calendar | src/operations.js:210–211 | Flatpickr + Thai-date binder | exclude | ข้อยกเว้น/คนละชนิด | Date control, not generic dropdown |
| archive/timeline action menus | Reports / menus | src/pages/reports.js:23–24; pages/audit.js:15 | button/details/command | exclude | ข้อยกเว้น/คนละชนิด | Action or disclosure; no option data model |
| work/status/section tabs | Quality/Catalog/Audit | src/pages/quality.js:24; pages/catalog.js; pages/audit.js | button tabs / text search | exclude | ข้อยกเว้น/คนละชนิด | No authored data-model dropdown in these page bodies; helpers listed separately |
| HW-BROWSE-SEARCH-STATUS | Search/Summary | src/pages/highways.js:543 | src/highway-controller.js:2511 | CANDIDATE | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงตัวระบุ การอ่าน/ล็อกตาม editor และเงื่อนไข desktop |
| HW-BROWSE-ROUTE-STATUS | Route Registry | src/pages/highways.js:767 | src/highway-controller.js:2518–2535 | SMART | สอดคล้องอยู่แล้ว | None; pavement year is page-local survey scope, not global fiscal year |
| HW-BROWSE-SECTION-ROUTE | Control Sections | src/pages/highways.js:837 | src/highway-controller.js:2519–2535 | SMART | สอดคล้องอยู่แล้ว | None; pavement year is page-local survey scope, not global fiscal year |
| HW-BROWSE-SECTION-STATUS | Control Sections | src/pages/highways.js:848 | src/highway-controller.js:2520–2535 | SMART | สอดคล้องอยู่แล้ว | None; pavement year is page-local survey scope, not global fiscal year |
| HW-BROWSE-PAV-SECTION | Pavement | src/pages/highways.js:929 | src/highway-controller.js:2529–2535 | SMART | สอดคล้องอยู่แล้ว | None; pavement year is page-local survey scope, not global fiscal year |
| HW-BROWSE-PAV-YEAR | Pavement | src/pages/highways.js:936 | src/highway-controller.js:2529–2535 | SMART | สอดคล้องอยู่แล้ว | None; pavement year is page-local survey scope, not global fiscal year |
| HW-BROWSE-PAV-SURFACE | Pavement | src/pages/highways.js:942 | src/highway-controller.js:2530–2535 | SMART | สอดคล้องอยู่แล้ว | None; pavement year is page-local survey scope, not global fiscal year |
| HW-BROWSE-SECTION-DEPOT | Control Sections | src/pages/highways.js:846 → src/pages/highways.js:385–391 | src/highway-controller.js:2542–2550 | SMART | สอดคล้องอยู่แล้ว | None; preserve all/unassigned and selected-result invalidation |
| HW-BROWSE-PAV-DEPOT | Pavement | src/pages/highways.js:934 → src/pages/highways.js:385–391 | src/highway-controller.js:2543–2550 | SMART | สอดคล้องอยู่แล้ว | None; preserve all/unassigned and selected-result invalidation |
| HW-BROWSE-ROW-DEPOT | Right-of-way | src/pages/highways.js:1064 → src/pages/highways.js:385–391 | src/highway-controller.js:2544–2550 | SMART | สอดคล้องอยู่แล้ว | None; preserve all/unassigned and selected-result invalidation |
| HW-BROWSE-ROW-SECTION | Right-of-way | src/pages/highways.js:1059 | src/operations.js:1631; src/highway-controller.js:2538 | SMART | สอดคล้องอยู่แล้ว | None; never mount a second wrapper |
| HW-BROWSE-ROW-SIDE-NONRENDERED | Right-of-way | No markup on exact main | src/operations.js:1631 | ABSENT | ข้อยกเว้น/คนละชนิด | Optional mount guard exists but exact ROW filter bar no longer emits side Do not reintroduce a retired filter |
| HW-SECTION-FORM-ROUTE | Control Section Add/Edit | src/highway-controller.js:1245; src/operations.js:216 | src/highway-controller.js:1248,1259 | CANDIDATE | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงตัวระบุ การอ่าน/ล็อกตาม editor และเงื่อนไข desktop |
| HW-SECTION-FORM-DIRECTION | Control Section Add/Edit | src/highway-controller.js:1245; src/operations.js:216 | src/highway-controller.js:1255,1259 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Small geometry orientation enum, not free or a browse filter Keep native unless user asks for all form enums; preserve existing meanings/default |
| HW-ROUTE-FORM-NONE | Route Add/Edit | src/highway-controller.js:1202–1234 | src/highway-controller.js:1202–1234 | ABSENT | ข้อยกเว้น/คนละชนิด | Route identity/aliases are inputs, no dropdown None |
| HW-ROW-ADD-ROUTE | ROW Add | src/highway-controller.js:572,587–589 | src/highway-controller.js:643 | SMART | สอดคล้องอยู่แล้ว | None |
| HW-ROW-ADD-SECTION | ROW Add | src/highway-controller.js:573,587–589 | src/highway-controller.js:613–622,644 | SMART | สอดคล้องอยู่แล้ว | None; preserve invalidation and current selection |
| HW-ROW-ADD-KIND | ROW Add | src/highway-controller.js:571,588 | src/highway-controller.js:566 | LOCKED | ข้อยกเว้น/คนละชนิด | Hidden and disabled to keep selected dataset typed Do not expose or mount |
| HW-ROW-EDIT-SECTION | ROW Edit | src/highway-controller.js:386 | src/highway-controller.js:368–378,396–409 | LOCKED | ข้อยกเว้น/คนละชนิด | Edit identity deliberately disabled Do not expose or remount as interactive |
| HW-ROW-EDIT-DATASET | ROW Edit | src/highway-controller.js:385 | src/highway-controller.js:367–398 | LOCKED | ข้อยกเว้น/คนละชนิด | Hidden alternate legacy fields; not accessible data choice for this branch Keep hidden |
| HW-ROW-EDIT-SEGMENT | ROW Edit | src/highway-controller.js:387 | src/highway-controller.js:367–398 | LOCKED | ข้อยกเว้น/คนละชนิด | Hidden alternate legacy fields; not accessible data choice for this branch Keep hidden |
| HW-PAV-LEGACY-DATASET | Pavement manual compatibility branch | src/highway-controller.js:385 | src/highway-controller.js:2697 | LEGACY | ข้อยกเว้น/คนละชนิด | Only fallback when modern pavement form disabled; retain existing dispatch/load Do not touch while independent form/compat PR is frozen |
| HW-PAV-LEGACY-SECTION | Pavement manual compatibility branch | src/highway-controller.js:386 | src/highway-controller.js:2697 | LEGACY | ข้อยกเว้น/คนละชนิด | Only fallback when modern pavement form disabled; retain existing dispatch/load Do not touch while independent form/compat PR is frozen |
| HW-PAV-LEGACY-SEGMENT | Pavement manual compatibility branch | src/highway-controller.js:387 | src/highway-controller.js:2697 | LEGACY | ข้อยกเว้น/คนละชนิด | Only fallback when modern pavement form disabled; retain existing dispatch/load Do not touch while independent form/compat PR is frozen |
| HW-PAV-LEGACY-SIDE | Pavement manual compatibility branch | src/highway-controller.js:156,427 | src/highway-controller.js:2697 | LEGACY | ข้อยกเว้น/คนละชนิด | Generated only if legacy values include side, not current ROW editor Do not reintroduce ROW side |
| HW-PAV-FORM-ADD-SECTION | Pavement Add | src/pavement-roadnet-dialog.js:108 | src/pavement-roadnet-dialog.js:327–330 | SMART | สอดคล้องอยู่แล้ว | None |
| HW-PAV-FORM-EDIT-SECTION | Pavement Edit | src/pavement-roadnet-dialog.js:108 | src/pavement-roadnet-dialog.js:244–245,329 | LOCKED | ข้อยกเว้น/คนละชนิด | Identity disabled in edit; no mount in edit mode Keep native disabled |
| HW-PAV-FORM-MEDIAN-TYPE | Pavement Add/Edit | src/pavement-roadnet-dialog.js:40–42,82,121–123 | src/pavement-roadnet-dialog.js:137–140,159–180 | SMART | สอดคล้องอยู่แล้ว | None; keep underlying choice value and sync, do not replace input fallback |
| HW-PAV-FORM-MISSION | Pavement Add/Edit | src/pavement-roadnet-dialog.js:40–42,82,121–123 | src/pavement-roadnet-dialog.js:137–140,159–180 | SMART | สอดคล้องอยู่แล้ว | None; keep underlying choice value and sync, do not replace input fallback |
| HW-PAV-FORM-ROAD-TYPE | Pavement Add/Edit | src/pavement-roadnet-dialog.js:40–42,82,121–123 | src/pavement-roadnet-dialog.js:137–140,159–180 | SMART | สอดคล้องอยู่แล้ว | None; keep underlying choice value and sync, do not replace input fallback |
| HW-PAV-FORM-PROVINCE-NAME | Pavement Add/Edit | src/pavement-roadnet-dialog.js:40–42,82,121–123 | src/pavement-roadnet-dialog.js:137–140,159–180 | SMART | สอดคล้องอยู่แล้ว | None; keep underlying choice value and sync, do not replace input fallback |
| HW-PAV-FORM-AMPHOE-NAME | Pavement Add/Edit | src/pavement-roadnet-dialog.js:40–42,82,121–123 | src/pavement-roadnet-dialog.js:137–140,159–180 | SMART | สอดคล้องอยู่แล้ว | None; keep underlying choice value and sync, do not replace input fallback |
| HW-PAV-FORM-TAMBON-NAME | Pavement Add/Edit | src/pavement-roadnet-dialog.js:40–42,82,121–123 | src/pavement-roadnet-dialog.js:137–140,159–180 | SMART | สอดคล้องอยู่แล้ว | None; keep underlying choice value and sync, do not replace input fallback |
| HW-PAV-FORM-LANES-LEFT | Pavement Add/Edit | src/pavement-roadnet-dialog.js:97,120 | src/pavement-roadnet-dialog.js:142–146 | SMART | สอดคล้องอยู่แล้ว | None; keep underlying choice value and sync, do not replace input fallback |
| HW-PAV-FORM-LANES-RIGHT | Pavement Add/Edit | src/pavement-roadnet-dialog.js:97,120 | src/pavement-roadnet-dialog.js:142–146 | SMART | สอดคล้องอยู่แล้ว | None; keep underlying choice value and sync, do not replace input fallback |
| HW-PAV-FORM-L1-SURFACE | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-L1-SHOULDER | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-L2-SURFACE | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-L2-SHOULDER | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-L3-SURFACE | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-L3-SHOULDER | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-L4-SURFACE | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-L4-SHOULDER | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-R1-SURFACE | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-R1-SHOULDER | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-R2-SURFACE | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-R2-SHOULDER | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-R3-SURFACE | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-R3-SHOULDER | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-R4-SURFACE | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-R4-SHOULDER | Pavement Add/Edit conditional lane | src/pavement-roadnet-dialog.js:216–228 | src/pavement-roadnet-dialog.js:217–239 | SMART-DYNAMIC | สอดคล้องอยู่แล้ว | None; preserve row ID/scope and focus after resize/rebuild |
| HW-PAV-FORM-ROAD-FORM-NONSELECT | Pavement Add/Edit | src/pavement-roadnet-dialog.js:42,98–104,122 | src/pavement-roadnet-dialog.js:313–318 | EXCLUDED | ข้อยกเว้น/คนละชนิด | Actual free-text input, not dropdown Do not invent constrained catalog |
| HW-PAV-CSV-ROUTE | Pavement CSV upload | src/highway-controller.js:572 | src/highway-controller.js:613–645,2291 | CONFLICT-DEFER | ยังค้าง | After #394 resolves, re-audit surviving route/section controls; do not patch frozen imports |
| HW-PAV-CSV-SECTION | Pavement CSV upload | src/highway-controller.js:573 | src/highway-controller.js:613–645,2291 | CONFLICT-DEFER | ยังค้าง | After #394 resolves, re-audit surviving route/section controls; do not patch frozen imports |
| HW-PAV-CSV-KIND | Pavement CSV upload | src/highway-controller.js:566,571,587–589 | src/highway-controller.js:2291 | LOCKED | ข้อยกเว้น/คนละชนิด | Visible while disabled to keep tab-specific dataset Keep locked; optional cosmetic static text separate |
| HW-STUDIO-KIND | Generic Registry/ROW/Pavement XML Import studio | src/pages/highways.js:1243–1247 | src/highway-controller.js:2554–2567 | CONFLICT-DEFER | ยังค้าง | Retain separate workflow; no dropdown-wide batch change |
| HW-STUDIO-ROW-SECTION | ROW CSV studio | src/pages/highways.js:1255 | src/highway-controller.js:2569–2590 | SMART | สอดคล้องอยู่แล้ว | Keep or defer to narrow import scope; never convert global year |
| HW-STUDIO-ROW-YEAR | ROW CSV studio | src/pages/highways.js:1261 | src/highway-controller.js:2569–2590 | CONFLICT-DEFER | ยังค้าง | Keep or defer to narrow import scope; never convert global year |
| HW-STUDIO-XML-SECTION | Pavement XML/GML studio | src/pages/highways.js:1255 | src/highway-controller.js:2569–2590 | CONFLICT-DEFER | ยังค้าง | Review later as long list; preserve authoritative parser default and exact identity |
| HW-STUDIO-XML-YEAR | Pavement XML/GML studio | src/pages/highways.js:1261 | src/highway-controller.js:2569–2590 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Adapter guarded by rowCsvStudio, not mounted here; import defaults are not browse filters Keep or defer to narrow import scope; never convert global year |
| HW-STUDIO-XML-SIDE | Pavement XML/GML studio | src/pages/highways.js:1266 | src/highway-controller.js:2569–2590 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Adapter guarded by rowCsvStudio, not mounted here; import defaults are not browse filters Keep or defer to narrow import scope; never convert global year |
| HW-STUDIO-ROW-SIDE-NONRENDERED | ROW CSV studio | src/pages/highways.js:1265 | src/highway-controller.js:2573 | ABSENT | ข้อยกเว้น/คนละชนิด | Template explicitly omits side when kind=row_csv Do not reintroduce |
| HW-ROAD-MANAGER-SECTION | Road Manager search-map popup | src/pages/highways.js:715 | src/highway-controller.js:1490,1502–1516 | CANDIDATE | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงตัวระบุ การอ่าน/ล็อกตาม editor และเงื่อนไข desktop |
| HW-ROAD-MANAGER-CONSTRUCTION-OUTLINE | Construction style command | src/pages/highways.js:651 | src/highway-controller.js:2880 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Three style commands; custom opens colour picker; not a data filter Keep native/colour semantics |
| HW-REFERENCE-EDGE | Longdo legacy reference preview editor | src/pages/highways.js:690 | src/highway-map.js:173,190–208 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Geometry index tool rebuilt/disabled directly; no persistence Do not replace in dropdown audit; no accidental vertex edits |
| HW-REFERENCE-VERTEX | Longdo legacy reference preview editor | src/pages/highways.js:695 | src/highway-map.js:173,190–208 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Geometry index tool rebuilt/disabled directly; no persistence Do not replace in dropdown audit; no accidental vertex edits |
| HW-DIRECTION-SECTION | Directional line popup | src/highway-direction-dialog.js:31 | src/highway-direction-dialog.js:140–141,435–466,555–570 | CANDIDATE | ปรับในชุดนี้ | ใช้โมดูลกลางผ่าน native bridge; คงตัวระบุ การอ่าน/ล็อกตาม editor และเงื่อนไข desktop |
| HW-DIRECTION-SIDE | Directional line popup | src/highway-direction-dialog.js:32 | src/highway-direction-dialog.js:140–141,435–466,555–570 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Two scoped direction commands and blank; switch invalidates in-flight session Keep native unless specifically asked; preserve side/session invariants |
| HW-ROW-MAP-EDITOR-NONE | ROW map editor V2 | src/row-map-editor-v2.js:143–146,213–216,586 | Native inputs, radios and layer buttons | ABSENT | ข้อยกเว้น/คนละชนิด | No select on exact main; GIS format choices in pending branch are not baseline None |
| HW-DENSITY-SEARCH | Shared table mechanics, SEARCH | src/pages/highways.js:578 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-ROUTES | Shared table mechanics, ROUTES | src/pages/highways.js:784 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-SECTIONS | Shared table mechanics, SECTIONS | src/pages/highways.js:863 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-PAVEMENT | Shared table mechanics, PAVEMENT | src/pages/highways.js:977 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-ROW | Shared table mechanics, ROW | src/pages/highways.js:1100 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-MAPPING | Shared table mechanics, MAPPING | src/pages/highways.js:1322 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-BUNDLE-ROUTES | Shared table mechanics, BUNDLE-ROUTES | src/pages/highways.js:1406 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-BUNDLE-SECTIONS | Shared table mechanics, BUNDLE-SECTIONS | src/pages/highways.js:1427 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-IMPORT-PREVIEW | Shared table mechanics, IMPORT-PREVIEW | src/pages/highways.js:1509 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-DENSITY-IMPORT-BATCHES | Shared table mechanics, IMPORT-BATCHES | src/pages/highways.js:1583 | src/operations.js:798–805 | PROPOSED-EXCEPTION | ข้อยกเว้น/คนละชนิด | Runtime-generated four-option pagination density; mount is guarded by table class, header and scroll context Not a domain filter; preserve stored per-table density; report/probe preview mounts separately |
| HW-NONOWNER-HEADER | Global period controls | src/operations.js:1140 | Other audit lane | OUT-OF-SCOPE | ข้อยกเว้น/คนละชนิด | No change here |
