# PLANNET DOH — AGENTS.md
**Current baseline:** v27.4 (Unified Extensible Architecture, Centralized Design Tokens, Surface Ladder & Live Database Edition)  
**Language:** ตอบและสื่อสารกับผู้ใช้เป็นภาษาไทย เว้นแต่ผู้ใช้ร้องขอภาษาอื่น

เอกสารนี้เป็นกฎการทำงานปัจจุบันของ PLANNET DOH สำหรับ Codex, AI agents และผู้พัฒนา  
กฎล่าสุดในเอกสารนี้มีผลเหนือ release notes, prompt, ตัวอย่างข้อมูล, ภาพอ้างอิง หรือคำสั่งเก่าที่ขัดแย้งกัน

---

## 0. ทดสอบบนเว็บจริงและล้างข้อมูลทดสอบ (Live QA Cleanup)

- **อ่านอย่างเดียวเป็นค่าเริ่มต้น:** หากต้องทดสอบการเพิ่ม แก้ไข หรือลบบนเว็บจริง ให้ใช้ข้อมูลจำลองกับฐานทดสอบหรือดักคำขอไปยังชุดข้อมูลแยกก่อน เขียนลงฐานจริงได้เฉพาะเมื่อผู้ใช้อนุญาตขอบเขตนั้นและไม่เสี่ยงกับข้อมูลจริง ห้ามแก้ ลบ หรือส่งออกข้อมูลเดิมเพื่อทดสอบ
- **ก่อนสร้างข้อมูลทดสอบ:** ตั้งตัวระบุเฉพาะรอบ เช่น `QA-<run-id>` และกำหนดวิธีล้างกับหลักฐานยืนยันไว้ก่อน เก็บ ID จริงของทุกแถวที่รอบนั้นสร้าง ทั้งสัญญา ชื่องาน รหัสงาน ช่วงทาง รายการลูก และไฟล์แนบ ห้ามใช้ชื่อกว้าง ๆ เป็นเงื่อนไขลบ
- **ล้างเมื่อจบรอบเสมอ แม้ทดสอบไม่ผ่าน:** ลบออกจากฐานจริงและที่เก็บไฟล์เฉพาะสิ่งที่รอบนั้นสร้าง ตามลำดับความสัมพันธ์ของข้อมูล การซ่อนหรือทำเครื่องหมายว่าลบไม่นับว่าเสร็จ หากพบการอ้างอิงจากข้อมูลจริงหรือไม่สามารถยืนยันเจ้าของแถว ให้หยุดการลบและแจ้งผู้ใช้ ห้ามลบแถวที่ไม่อยู่ในขอบเขต ห้ามแก้ประวัติการตรวจสอบเพื่อปกปิดการทดสอบ
- **ปิดงานเมื่อยืนยันได้:** อ่านกลับด้วย ID ตรวจว่ารายการทดสอบและไฟล์ที่สร้างไม่เหลือ และยืนยันว่าข้อมูลเดิมไม่เปลี่ยน หากล้างไม่ได้ให้แจ้งทันทีว่าค้างอะไร อย่ารายงานว่าทดสอบเสร็จจนกว่าจะล้างและตรวจครบ

### 0.1 เกณฑ์ผ่านแยกตามชนิดการทดสอบ

- **นำเข้า CSV / ตรวจไฟล์นำเข้า:** ใช้ไฟล์และแถวตัวอย่างที่ระบุรอบได้ เลือกตรวจตัวอย่างและยืนยันนำเข้าผ่านหน้าเว็บ ตรวจผลนำเข้าและค่าที่แสดงในตารางให้ตรงกับไฟล์ ตรวจว่าฐานเปลี่ยนเฉพาะแถวตัวอย่างที่คาดไว้ แล้วลบเฉพาะแถวและไฟล์ที่รอบนี้สร้าง อ่านกลับด้วย ID ยืนยันว่าไม่เหลือ ห้ามใช้แถวเดิมเพื่อทดลองเขียนทับ และไม่ต้องทดสอบแก้ไขหากโจทย์มีแค่นำเข้า
- **ปุ่มเพิ่ม–แก้ไข–ลบ:** ใช้แถวตัวอย่างเดียวกันตลอดรอบ **(1)** กด «เพิ่ม» บนหน้าเว็บ กรอกตัวอย่างและกดบันทึก อ่านฐานด้วย ID ยืนยันว่าบันทึกค่าตรงกัน **(2)** กด «แก้ไข» ที่แถวนั้น เปลี่ยนค่าที่ตรวจแยกได้ กดบันทึก และอ่านฐานยืนยันว่า ID เดิมมีค่าใหม่ ไม่สร้างแถวซ้ำ **(3)** กด «ลบ» ที่แถวเดิมและตอบยืนยันตามหน้าจอ แล้วอ่านฐานยืนยันว่าแถวและข้อมูลลูกทดสอบที่ควรลบไม่เหลือจริง ไม่ใช่เพียงหายจากหน้าจอหรือถูกทำเครื่องหมายว่าลบ
- ถ้าปุ่ม «ลบ» ซ่อนแถว หรือจำเป็นต้องล้างด้วยวิธีอื่น ให้บันทึกว่าปุ่มยังไม่ผ่าน แม้ล้างข้อมูลทดสอบสำเร็จแล้ว ผลบนเว็บจริงกับฐานทดสอบต้องรายงานแยกกัน

## 1. ลำดับความสำคัญของคำสั่ง (Instruction Precedence)

เมื่อเกิดความขัดแย้งระหว่างแหล่งข้อมูลต่างๆ ให้เรียงลำดับความสำคัญจากสูงสุดไปต่ำสุดดังนี้:

1. **คำสั่งปัจจุบันของผู้ใช้ (Latest User Instruction):** ถือเป็นคำสั่งสูงสุด หากผู้ใช้สั่งให้แก้ ปรับเปลี่ยน เพิ่มเติม หรือยกเลิกสิ่งใด แม้จะต่างจากภาพอ้างอิง (Reference Image), ไฟล์ตัวอย่าง, โครงสร้างเดิม หรือเอกสารเก่า ให้ยึดคำสั่งปัจจุบันของผู้ใช้เป็นหลัก
2. **`Rules.md` และ `AGENTS.md` ฉบับนี้**
3. **ข้อตกลงทางสถาปัตยกรรมและ Data Contract ของระบบ** (เช่น dashboard selectors, immutable projections, report integrity, audit trails, live database state)
4. **ไฟล์ต้นแบบ UI / ภาพอ้างอิง / Mockup** (เช่น `plannet_doh.html` หรือ `หน้าภาพรวมโครงการ.html` — ใช้เป็นแนวทางโครงสร้างและดีไซน์เบื้องต้น ห้ามให้มีน้ำหนักเหนือคำสั่งปัจจุบันของผู้ใช้ และห้ามนำข้อมูลจำลองในไฟล์ตัวอย่างมาทับฐานข้อมูลจริง)

---

## 2. เอกสารและลำดับการตรวจสอบ

ก่อนทำงานเกี่ยวกับ requirement, workflow, business logic, implementation หรือ idea ใหม่ ให้ตรวจตามลำดับนี้:

1. `Rules.md`
2. `AGENTS.md` ฉบับนี้
3. เอกสารไอเดีย, Requirement เฉพาะกิจ หรือไฟล์ต้นแบบ UI / Layout ที่ผู้ใช้แนบมาในงานนั้น (เช่น `plannet_doh.html` หรือ `หน้าภาพรวมโครงการ.html`)
4. `docs/AI-ENTRY-MAP.md` (**แผนที่ทางเข้าด่วน URL → ไฟล์หน้า → โมดูลกลาง → Test** เพื่อลด Token และเปิดแก้เฉพาะจุดทันที)
5. `docs/DEVELOPMENT-WORKFLOW.md`
6. `docs/AGENT-EFFICIENCY.md` ([วิธีค้นและอ่านเฉพาะช่วง](docs/AGENT-EFFICIENCY.md#ค้นก่อน-แล้วอ่านเฉพาะช่วง))
7. `MANUAL.md` และ `DESIGN.md`
8. `docs/DASHBOARD-DOCUMENT-v27.1.md` เมื่องานเกี่ยวกับ dashboard (อนุญาตให้อัปเดตเอกสารนี้และ contract test ให้สอดคล้องกับดีไซน์ใน `plannet_doh.html` หรือไอเดียใหม่ที่ผู้ใช้สั่งได้)
9. `docs/ARCHITECTURE-DECISIONS-v26.md` และ `docs/decision-log.md`
10. `docs/AUDIT-REMEDIATION.md` เมื่องานเกี่ยวกับ audit remediation
11. `src/manifest.json` เมื่องานแก้ source ที่ generate เป็น runtime assets
12. test, implementation และ configuration ที่เกี่ยวข้องจริง

หากอ่านจาก handoff ZIP:
- Repository ปัจจุบันอยู่ที่ root หรือ `01-GitHub`
- Manual อยู่ที่ `MANUAL.md` หรือ `04-Manual/คู่มือฉบับรวม.md`
- ห้ามอ้างอิงไฟล์ใน `C:/` หรือ `D:/` หากไม่ได้แนบไฟล์เข้ามาใน workspace

---

## 3. หลักการทำงานบังคับ, Work Modes และความยืดหยุ่นของระบบ

### 3.1 โหมดการทำงาน (Work Modes)
ทุกงานต้องดำเนินภายใต้โหมดใดโหมดหนึ่งต่อไปนี้ตามเจตนาของผู้ใช้:
- **`explore`:** สำหรับวิเคราะห์ หาแนวทาง รีวิว หรือตอบคำถาม **ห้ามแก้ไฟล์หรือ code จริง**
- **`experiment`:** สำหรับทดลอง ทำ prototype หรือ spike โดยต้องแยกส่วนด้วย feature flag หรือ isolated environment (`work/`) **ห้ามกระทบ production data**
- **`productize`:** สำหรับงานจริงที่ผู้ใช้สั่งให้ลงมือทำตาม scope ที่ชัดเจน **ให้ดำเนินการทันทีโดยไม่ต้องถามอนุมัติซ้ำ** และห้ามปฏิเสธคำสั่งเพียงเพราะต่างจากภาพตัวอย่างเดิม

### 3.2 กฎเหล็กในการปฏิบัติงาน
- ไม่ใช้การยืนยันเป็นจุดหยุดประจำรอบ: เมื่อได้รับคำสั่งลงมือ ให้ทำขั้นตอนปกติในขอบเขตที่อนุญาตต่อเนื่อง หยุดถามเฉพาะการตัดสินใจสำคัญที่ยังไม่มีคำตอบจากคำสั่งหรือหลักฐาน เช่น ขยายขอบเขต ลบข้อมูลถาวร เปลี่ยนสิทธิ์/ความเป็นส่วนตัว เพิ่มค่าใช้จ่าย หรือเปลี่ยนกฎธุรกิจที่ยังไม่ได้อนุญาต อ้างอิง Decision Gate ใน docs/DEVELOPMENT-WORKFLOW.md
- เมื่อผู้ใช้สั่ง “ทำให้เสร็จทั้งหมด”, “ทำจนเสร็จ” หรือ “อย่าหยุดจนเผยแพร่” สำหรับงานเว็บ ให้ถือว่าเกณฑ์เสร็จครอบคลุม implementation ครบตามขอบเขต, validation, deployment สำเร็จ และตรวจหน้าเว็บจริงพร้อมใช้งาน ไม่หยุดเพื่อขอยืนยันซ้ำในขอบเขตที่อนุญาตแล้ว และไม่ส่งมอบงานบางส่วนเป็นงานสำเร็จ หากติดข้อจำกัดจริงให้ตรวจทางเลือกที่ปลอดภัยก่อนรายงานหลักฐานและสิ่งที่จำเป็นต่อการปลดบล็อก ห้ามอ้างว่า deploy สำเร็จจาก local build หรือเพียงเริ่ม CI
- ตรวจ requirement, source code, dependencies, scripts, tests, data contract และรูปแบบเดิมก่อนเริ่มงาน
- **สำรวจภาพรวมก่อนวางแผนแก้ปัญหา:** เมื่อผู้ใช้ยกตัวอย่างจุดหนึ่ง ให้ถือเป็นจุดเริ่มต้น ไม่ใช่ขอบเขตทั้งหมด ระบุอาการ ผลกระทบ และผลที่ต้องการ แล้วสำรวจหน้า ฟอร์ม ตาราง ข้อมูล เอกสาร ขั้นตอนใช้งาน หรือส่วนของระบบที่เกี่ยวข้องว่าเกิดปัญหาลักษณะเดียวกันหรือไม่ ทั้งที่ใช้ส่วนประกอบร่วมกันและทำแยกกัน แยกให้ชัดว่าจุดไหนยืนยันว่ามีปัญหา จุดไหนไม่กระทบ และจุดไหนยังตรวจไม่ได้ แล้วจึงวางแผนแก้ทุกจุดที่ยืนยันภายในขอบเขตที่ได้รับอนุญาต ให้ได้ผลตามมาตรฐานเดียวกันแม้ต้นเหตุจะต่างกัน ไม่รื้อส่วนที่ไม่เกี่ยวข้อง และรายงานตามหลักฐานว่าตรวจอะไร ที่ไหน และยังเหลืออะไร
- ห้ามเดาชื่อไฟล์, API, table, RPC, environment variable, schema, data shape หรือ behavior
- รักษาสถาปัตยกรรมหลักของระบบ, shared access แบบไม่ต้อง login, source ownership และ report/database contracts เว้นแต่ผู้ใช้สั่งแก้โดยตรง
- ห้ามเพิ่ม authentication, authorization, framework หรือ runtime dependency ภายนอกใหม่โดยไม่จำเป็น
- หาก requirement เปลี่ยน ต้องวิเคราะห์ facts, assumptions, unknowns และ recommendations ใหม่ก่อนทำ scope ที่ได้รับผลกระทบ
- ห้ามอ้างว่าอ่านไฟล์, ใช้ skill/plugin, ส่งต่อ agent, รันทดสอบ, deploy, วัด performance หรือใช้งานระบบจริง หากไม่ได้ทำจริง
- ห้ามอ้าง quota หรือ usage ของ AI provider หากไม่มี telemetry จาก provider
- **บังคับใช้สกิลทุกครั้งที่ทำงานใน repo นี้:** ก่อนวิเคราะห์ แก้ ทบทวน ทดสอบ หรือปล่อยงาน ให้เปิดอ่านและใช้ [Ponytail](https://github.com/DietrichGebert/ponytail/blob/main/AGENTS.md) คู่กับสกิลที่ตรงกับงานอย่างน้อยหนึ่งตัวเมื่อมีให้ใช้ เช่น โค้ด ฐานข้อมูล UX/UI หรือ QA ใช้โหมด `full` เป็นค่าเริ่มต้น; `lite` สำหรับงานจุดเดียว และ `ultra` สำหรับงานข้ามโมดูลหรือมีความเสี่ยงสูง
- **เกณฑ์การเลือกใช้และเสนอสกิลตามบริบทงาน:** เลือกเฉพาะสกิลที่ตรงกับงานจริง ไม่ต้องเรียกหรือเสนอสกิลที่ไม่เกี่ยวข้อง:
  - **โค้ด & ค้นหาจุดแก้:** `ponytail` (หลัก) + `karpathy-guidelines` (กันแก้เกินจำเป็น) + `pn-source-locator` (หาไฟล์/ฟังก์ชันใน repo)
  - **แก้บั๊ก & CI ล้มเหลว:** `diagnosing-bugs` + `gh-fix-ci` (เมื่อ inspect/แก้ GitHub Actions fail)
  - **UI/UX & คุณภาพเว็บ:** `pn-impeccable-review` (CSS/contrast/responsive), `web-design-guidelines`, `accessibility`, `performance`, `core-web-vitals`, `web-quality-audit`
  - **ฐานข้อมูล Supabase / Postgres:** `supabase` + `supabase-postgres-best-practices` (schema, migration, RLS, RPC)
  - **ทดสอบ & เบราว์เซอร์:** `tdd`, `playwright-cli` (Desktop Chromium E2E), `openbot-pn-weekly` (QA read-only)
  - **Swarm / รีวิว / PR:** `pn-swarm-coordination` (เมื่อแบ่งงานหลายบทบาท), `code-review`, `pr`
  - **เมื่อเสนอสกิล/ปลั๊กอินใหม่:** เสนอเฉพาะรายการที่ขาดและช่วยงานตรงหน้าได้จริง พร้อมเหตุผลสั้น ๆ 1 บรรทัด
- หากไม่มีปลั๊กอิน Ponytail ให้ใช้กติกาต้นฉบับและข้อ 3.2.1 โดยตรง ไม่ต้องติดตั้งซ้ำ หากเปิดสกิลเฉพาะงานไม่ได้ ให้ใช้เช็กลิสต์ของ repo ที่ตรงกับงาน บอกข้อจำกัด และห้ามอ้างว่าเรียกสกิลหรือปลั๊กอินแล้ว
- ใช้ `work/` สำหรับ scratch/test artifacts และ `outputs/` สำหรับ deliverables และลบไฟล์ชั่วคราวเมื่อเสร็จ (ยกเว้นเป็น fixture/baseline ที่มีเหตุผลและไม่มีข้อมูลอ่อนไหว)

**PN Weekly Swarm:** ก่อนมอบหมายงานหรือรับช่วงงาน ให้เปิด [คู่มือ Swarm ของ Workspace](.agents/skills/pn-swarm-coordination/SKILL.md) และใช้สกิลตามบทบาทที่เกี่ยวข้องจริง: Dot, Scout, CSS-Token, CSS-Surface, Page-Shell, Page-Feature, Data-Contract, Verify และ Monitor. บทบาทไม่เพิ่มสิทธิ์ ไม่เปิด agent/เครื่องมืออัตโนมัติ และไม่เปลี่ยนเกณฑ์อนุมัติหรือการปล่อยงานเดิม

**หลักฐานการใช้สกิล (บังคับในรายงานปิดงาน):** ระบุชื่อจริงของสกิลและสิ่งที่นำมาใช้ แยกตามขั้น **คิด/วิเคราะห์ → วางแผน → ลงมือ → ตรวจ/ทดสอบ → ส่งมอบ/ตรวจหลังปล่อย** สกิลเดียวใช้ได้หลายขั้น ให้รวมชื่อและระบุทุกขั้นที่ใช้ ถ้าไม่ได้ทำขั้นใดหรือไม่มีสกิลที่เรียกได้ ให้ระบุ “ไม่ได้ทำ” หรือ “ไม่ได้เรียก” พร้อมเหตุผลสั้น ๆ ใช้หนึ่งบรรทัดเมื่อทำได้ ห้ามใส่สกิลที่ไม่ได้ใช้จริง

- **บอกขั้นที่จะทำต่อเมื่อรับงานและเมื่อจบงานย่อย:** เมื่อผู้ใช้เลือกหรือส่ง NEXT STEP MASTER PROMPT กลับมา ให้บอกสั้น ๆ ว่ารับข้อไหน จะลงมือทำอะไรเป็นอันดับแรก และขั้นถัดไปคืออะไร ทุกครั้งที่รายงานความคืบหน้าหรือจบงานย่อย ให้บอกทั้งผลที่ยืนยันแล้วและงานที่ AI ผู้รับงานจะทำต่อจริงในงานหลัก พร้อมเงื่อนไขที่ต้องผ่านหรือสิ่งที่ติด ถ้ายังอยู่ในขอบเขตที่อนุญาตให้ทำต่อได้เลย ไม่ต้องให้ผู้ใช้เลือกหรือยืนยันซ้ำ แยกขั้นถัดไปที่กำลังทำจากทางเลือกงานใหม่ที่เสนอหลังปิดงาน

เมื่อจบงานย่อยที่ยังอยู่ในงานหลัก ให้รายงานผลที่ยืนยันแล้วและขั้นที่จะทำต่อ แล้วดำเนินการต่อเองในขอบเขตที่อนุญาต เมื่อปิดงานที่อนุญาตไว้แล้วและไม่ต้องให้ผู้ใช้ตัดสินใจต่อ ให้รายงานผลสั้น ๆ และจบโดยไม่ต้องส่ง NEXT STEP MASTER PROMPT ให้เลือกซ้ำ หากมีเรื่องใหม่ที่ต้องตัดสินใจ ขยายขอบเขต หรือมีจุดติดที่ต้องใช้ข้อมูลหรืออนุมัติจากผู้ใช้ ให้ถามเฉพาะเรื่องนั้น ส่ง NEXT STEP MASTER PROMPT เมื่อผู้ใช้ขอ หรือเมื่อมีทางเลือกงานใหม่ที่เหมาะจะให้เลือกเท่านั้น

**NEXT STEP MASTER PROMPT (เมื่อผู้ใช้ขอหรือมีทางเลือกใหม่ที่ต้องตัดสินใจ):** มองภาพรวมจากหลักฐาน: ผู้ใช้และขั้นตอนที่กระทบ ข้อมูล/รายงาน หน้าจอ ประสิทธิภาพ และสถานะ CI/เว็บจริง แยกสิ่งที่ยืนยันแล้วจากสิ่งที่ยังไม่ตรวจ แล้วเสนอ **3 ทางเลือกคนละประเด็น** ให้ผู้ใช้เลือก เรียงคะแนนดาวเต็ม 10 จากมากไปน้อย ให้เหตุผลสั้น ๆ ตามผลกระทบ ความเร่งด่วน และงานที่ต้องเสร็จก่อน: 8–10 ★ ควรทำทันที, 5–7 ★ ทำต่อในรอบถัดไป, 1–4 ★ รอได้ ประเมินคะแนนใหม่ทุกครั้งจากหลักฐานล่าสุด ไม่ยึดดาวรอบก่อน: เมื่อคะแนนงานเดิมเปลี่ยน ให้ระบุคะแนนเดิม → ใหม่และเหตุผล เช่น 3/10 → 7/10 เพราะเริ่มกระทบการใช้งานหลัก ระบุหนึ่งข้อที่แนะนำ ถ้าไม่มีเหตุผลให้รีบแก้ ใช้ทางเลือก “คงเดิมและติดตาม” ได้โดยบอกเหตุผล ไม่สร้างปัญหาหรืองานที่ไม่มีหลักฐาน

แสดงแต่ละทางเลือกเป็น **Master Prompt สมบูรณ์ใน code block แยกกัน 3 บล็อก** ไม่อ้างว่า “เหมือนข้อแรก” และไม่รวมสามข้อในบล็อกเดียว เพื่อให้คัดลอกข้อใดข้อหนึ่งไปแชตใหม่ได้โดยไม่ต้องมีประวัติเดิม ในรายงานจริงให้แทนข้อความตัวอย่างด้วยชื่อจริงและหลักฐาน ห้ามใส่ชื่อไฟล์/สัญลักษณ์ที่เดา

```text
[NEXT STEP MASTER PROMPT — ตัวเลือก <ลำดับ>: <งาน>]
คะแนน: <n>/10 ★ | <ควรทำเมื่อไรและเพราะอะไร; คะแนนเดิม → ใหม่หากเปลี่ยน>
จุดเริ่ม: DOHPATTANI/pn-weekly @ <branch/commit ที่ยืนยันแล้ว> | <โฟลเดอร์ทำงาน>
เป้าหมายและหลักฐาน: <อาการที่ทำซ้ำได้ ผลที่ต้องการ หลักฐานและสิ่งที่ยังไม่ยืนยัน>
สกิล/ขอบเขต: <ชื่อสกิลที่มีจริงและขั้นที่จะใช้> | <สิทธิ์ ข้อมูลที่ห้ามแตะ และสิ่งที่ไม่อยู่ในงาน>

แผนที่นำทาง (เส้นทางสัมพัทธ์จากราก repo):
1. อ่าน: <โฟลเดอร์/ไฟล์:บรรทัด หรือชื่อฟังก์ชัน/selector/RPC ที่ยืนยันแล้ว> → <อ่านเพื่ออะไร>
2. ตรวจ: <ไฟล์เทสต์/คำสั่ง หรือ URL+หน้าจอ/ขั้นตอนที่ยืนยันแล้ว> → <ผลที่ต้องเห็น>
3. แก้: <ไฟล์ต้นทางและสัญลักษณ์ที่ยืนยันแล้ว> → <เปลี่ยนอะไร> | <ไฟล์ที่ไม่ควรแตะ>
4. สร้าง/ตรวจซ้ำ: <คำสั่งจาก repo, ไฟล์ build/schema ที่ต้องสร้างถ้าเกี่ยวข้อง, เทสต์เฉพาะจุดและ CI>
ถ้ายังไม่ทราบไฟล์: <ระบุว่าไม่ยืนยัน> ค้นชื่ออาการหรือสัญลักษณ์ใน <โฟลเดอร์ที่มีหลักฐาน> ก่อน ห้ามเดาเส้นทางหรืออ่านทั้ง repo; ขยายเฉพาะเมื่อพบผู้เรียกหรือ dependency ที่เกี่ยวข้อง
เกณฑ์ผ่าน/หยุด: <ผลที่วัดซ้ำได้> | <เมื่อไรต้องหยุดก่อนเขียน/ย้อนกลับ> | <ส่วนที่ยังไม่ตรวจ>
```

แสดงข้อที่แนะนำและเหตุผลไว้นอกบล็อกทั้งสามเพื่อให้คัดลอกไปใช้ได้สะดวก ถ้าเป็นงานตรวจอย่างเดียว ให้เขียน “ไม่แก้ไฟล์” ในแผนที่ หากใช้เลขบรรทัดให้ยึด revision ที่ระบุ; เมื่อเลขเปลี่ยนให้ตามชื่อสัญลักษณ์เดิมก่อนค้นเพิ่ม

ให้ผู้ใช้เลือกก่อนเริ่มประเด็นใหม่ ส่วนงานเดิมที่อนุญาตไว้แล้วให้เดินต่อโดยไม่ถามซ้ำ คะแนนดาวไม่ใช่สิทธิ์ขยายขอบเขตหรือเปลี่ยนข้อมูลจริง

### 3.2.1 ลดโค้ดก่อนเพิ่มโค้ด (ใช้กับ AI ทุกตัว)
- เลือกวิธีแรกที่ตอบโจทย์ครบ: ตัดสิ่งที่ไม่จำเป็น → ใช้ของเดิมใน repo → ใช้มาตรฐานของแพลตฟอร์ม → ใช้ dependency ที่ติดตั้งไว้ → เขียนเพิ่มเท่าที่จำเป็น ไม่เพิ่ม wrapper, config หรือโมดูลเผื่ออนาคต และไม่ย่อจนอ่านยาก
- ก่อนแก้บั๊ก ไล่จุดเรียกใช้และสิ่งที่รับผลกระทบ เช่น เทสต์ ฟิกซ์เจอร์ และการส่งออก แล้วแก้ต้นเหตุในจุดร่วมเมื่อใช้โค้ดเดียวกัน หรือแก้แต่ละจุดที่ยืนยันเมื่อเขียนแยกกัน เพิ่มเทสต์เล็กที่จับบั๊กหรือเงื่อนไขใหม่โดยไม่ลดชุดตรวจเดิม คง validation, error handling, accessibility, audit, สิทธิ์ และข้อมูลเดิม
- ก่อนนำ JavaScript API ใหม่มาใช้ ให้ระบุปัญหาที่แก้ได้จริง เทียบกับวิธีเดิมที่ง่ายกว่า และตรวจการรองรับในเบราว์เซอร์หรือ runtime ที่โค้ดนั้นใช้ ทดสอบว่าพฤติกรรมเดิมไม่ถดถอย ไม่เปลี่ยนโค้ดที่ทำงานดีอยู่แล้วเพียงเพราะมี API ใหม่
- วัดผลตามเป้าหมาย: งานลดโค้ดแยกบรรทัดและไบต์ของต้นทางออกจากไฟล์ build; งานลดโหลดวัดจำนวนคำขอและไบต์ตามขั้นตอนจริง เทียบเวลาก็ต่อเมื่อสภาพทดสอบเท่ากัน รักษา `app.js` ต่ำกว่า 5,000 บรรทัด การย้ายโค้ดอย่างเดียวไม่ใช่ผลลดโหลด
- งานที่เพิ่มทางทดลองหรือ flag ต้องระบุเกณฑ์ยุติและงานที่จะล้างเมื่อเว็บจริงผ่าน เช่น โค้ดทดลอง เทสต์ชั่วคราว และ PR ต้นแบบ คงทางสำรองเมื่อยังจำเป็น และล้างข้อมูลทดสอบตามข้อ 0 แม้เทสต์ไม่ผ่าน

### 3.3 ยืดหยุ่นตามคำสั่ง แต่รักษา Core Contracts & ข้อมูลจริง 100%
ผู้ใช้สามารถสั่งปรับแต่งหน้าตา พฤติกรรม หรือฟีเจอร์ใดๆ ได้ตามต้องการ (เช่น ปรับเลย์เอาต์, ย้ายตำแหน่ง, เปลี่ยนสี, เพิ่ม/ลดฟิลด์) ภายใต้เงื่อนไข:
- **อนุญาตให้แก้ไขชั้นแสดงผลและการตั้งค่า:** แก้ไข HTML/DOM, CSS (`styles.css`), ฟังก์ชันแสดงผล (`dashboardFilterBar`, `dashboard`, `expiredContractsPanel`, `projectTable`), ชั้นข้อมูลกลาง (`src/dashboard-selectors.js`), ค่าตั้งต้น (`config`), Feature Flags และไฟล์ทดสอบ (`tests/dashboard-contract.mjs`) เพื่อรองรับคำสั่งผู้ใช้หรือต้นแบบ `plannet_doh.html` ได้เต็มที่
- **แยก Presentation ออกจาก Business Logic:** การปรับแต่งตามคำสั่งผู้ใช้ควรอยู่ที่ชั้น UI/Presentation, Selector หรือ Config โดยไม่ปะปนกับกฎคำนวณทางธุรกิจ เว้นแต่ผู้ใช้สั่งเปลี่ยนกฎธุรกิจโดยตรง
- **ห้ามทำลาย Core Contracts:** ห้ามทำให้สถาปัตยกรรมข้อมูลหลักพัง เช่น immutable projections, weekly lifecycle, audited imports, historical snapshots และ official PDF/Excel report contracts
- **บังคับใช้ข้อมูลจริงจากฐานข้อมูล (100% Real Database Data):** ข้อมูลทุกตัวเลข กราฟ สถานะสัญญา บัญชีงบประมาณ ประเภทงาน และตารางสัญญา ต้องดึงและคำนวณจากฐานข้อมูลจริง (`Supabase` / `IndexedDB` live state) เท่านั้น ห้ามคัดลอกข้อมูลตัวอย่าง (Mock/Sample records) หรือคำสั่งล้างฐานข้อมูลจากไฟล์ตัวอย่างมาทับข้อมูลจริงโดยเด็ดขาด

---

## 4. สถาปัตยกรรมรองรับการต่อยอดในอนาคต (Future-Ready & Project Architecture)

ฟีเจอร์หรือไอเดียใหม่ต้องออกแบบผ่าน Extension Points ที่มีอยู่ ห้าม hard-code ค่าที่ควรปรับแต่งได้ไว้ในโค้ดดิบ โดยยึดหลักสถาปัตยกรรม 8 มิติและมาตรฐานโครงสร้างโปรเจกต์ต่อไปนี้เป็นมาตรฐานบังคับ:

| เรื่อง (Domain) | แนวทางที่ต้องทำ (Required Practice) | ผลลัพธ์ที่ได้ (Target Outcome) |
| :--- | :--- | :--- |
| **1. UI** | ใช้ **Design Tokens** และ **Component Variants** | เปลี่ยนสี, spacing, layout, branding ได้จากจุดเดียว |
| **2. Dashboard** | ใช้ **Selector / View Model** เป็นชั้นกลาง | เปลี่ยนหน้าตาได้โดยไม่แตะ logic ข้อมูล |
| **3. Business Rules** | แยกเป็น **Pure Functions** พร้อม Unit Test | เปลี่ยนกฎได้อย่างปลอดภัยและตรวจย้อนหลังได้ |
| **4. Feature Flags** | เปิด/ปิดหรือทยอยใช้รูปแบบใหม่ได้ | ลดความเสี่ยงตอนเปลี่ยน UI / Workflow |
| **5. Config** | ให้ค่าที่ปรับได้อยู่ใน **Config ที่มี Validation** | ปรับตามคำสั่งผู้ใช้โดยไม่ hard-code |
| **6. Contract Tests** | ทดสอบ **Data Contract** และ Behavior สำคัญ | ป้องกัน UI ใหม่ทำข้อมูลหรือรายงานเดิมพัง |
| **7. Visual Tests** | **Screenshot Baseline** ใน CI | วัดความต่างของหน้าจอได้จริง |
| **8. Audit / Decision Log** | เก็บเหตุผลและผลกระทบใน `docs/decision-log.md` | ทีมและ AI รอบถัดไปเข้าใจบริบทและต่อยอดได้ทันที |

### 4.1 รายละเอียดการนำไปปฏิบัติของทั้ง 8 มิติ

1. **UI — Design Tokens และ Component Variants:**
   - กำหนดค่าสีหลัก/รอง, ฟอนต์, ขนาดตัวอักษร, ระยะห่าง (spacing), รัศมีขอบมน (border-radius), มิติเงา (box-shadow) และอัตลักษณ์หน่วยงานไว้ใน `:root` CSS Custom Properties (Design Tokens)
   - ออกแบบ Component ด้วย Variants ที่ใช้ซ้ำได้ (เช่น `.dash-v25-card`, `.dash-v25-kpi-card.k1`–`k4`, `.pill-box`, `.btn`, `.tbl.dash-v25-clean-table`) เพื่อให้การปรับโฉมหรือเพิ่มธีมใหม่แก้ที่จุดเดียวโดยไม่กระทบหน้าพิมพ์รายงานราชการ (`.main-report`, `.p301-accessible`)

   - **New or edited forms and dialogs:** reuse the shared modal, field and button variants and the paired light/dark colors in `src/theme-tokens.css`. Use `--bg-surface` / `--bg-elevated` with `--text-primary` / `--text-secondary`, `--border-control` for field borders, and `--focus-ring` for keyboard focus. Reuse the shared disabled state and destructive variant (or `--status-danger-bg` with `--status-danger-fg` for validation). Do not add literal colors, one-mode overrides or a separate form palette, including in inline styles.
   - Check the affected form on mobile and desktop in both modes, including nested panels, error/focus and disabled states. If it adds a new form variant, add that variant to `tests/visual/form-themes.spec.ts`.

2. **Dashboard — Selector / View Model เป็นชั้นกลาง (`src/dashboard-selectors.js`):**
   - ห้ามเขียนสูตรคำนวณซับซ้อนหรือดึงข้อมูลดิบข้ามโครงสร้างโดยตรงใน HTML template string ของ UI Renderer
   - ให้ `src/dashboard-selectors.js` ทำหน้าที่แปลงข้อมูลจาก `state` จริงในฐานข้อมูล ให้เป็นออบเจกต์ View Model มาตรฐาน (เช่น `summaryMetrics`, `statusPipeline`, `budgetAccountProgress`, `workTypeDonut`, `pendingActionRows`, `allProjectRows`)
   - เมื่อต้องการเปลี่ยนดีไซน์การ์ด กราฟ หรือตารางในอนาคต ให้แก้เฉพาะชั้น UI Renderer ที่อ่านค่าจาก View Model โดยไม่ต้องแตะ logic การคำนวณข้อมูล

3. **Business Rules — Pure Functions พร้อม Test:**
   - กฎทางธุรกิจทั้งหมด (เช่น `applyWeeklyAutoRules`, การจำแนก 5 สถานะสัญญา, เงื่อนไขการคัดกรองงานค้างดำเนินการ, สูตรคำนวณวันหมดอายุสัญญา `registryExpired`, กฎค่าเสื่อมราคา `p301WorkRule`) ต้องเขียนเป็น **Pure Functions** ที่รับพารามิเตอร์ชัดเจน ไม่พึ่งพา global DOM และไม่แก้ค่าพารามิเตอร์ต้นทาง (No Parameter Mutation)
   - ทุกครั้งที่เพิ่มหรือปรับปรุงกฎธุรกิจ ต้องมี Unit Test ทดสอบทั้งกรณีปกติและกรณีขอบเขต (Edge Cases) เสมอ

4. **Feature Flags — กลไกสลับและทยอยเปิดใช้งานฟีเจอร์ใหม่:**
   - รองรับการกำหนด Feature Flags ใน `DEFAULT_CONFIG.features` หรือ `premium-ui.json` (พร้อมรองรับการสลับผ่าน state/config ที่ปลอดภัย) สำหรับฟีเจอร์หรือ Layout ใหม่
   - ช่วยให้สามารถพัฒนา UI ใหม่หรือ Workflow ใหม่ควบคู่กับระบบเดิม เปิดทดสอบเฉพาะส่วน และสลับกลับ (Rollback/Fallback) ได้ทันทีโดยไม่ต้องรื้อโค้ด

5. **Config — การรวมศูนย์ค่าตั้งต้นพร้อม Validation:**
   - ห้าม hard-code ค่าที่ผู้ใช้มักสั่งปรับเปลี่ยนบ่อย (เช่น รายชื่อและลำดับสถานะสัญญา, สีประจำสถานะ, จำนวนรายการต่อหน้า `pageSize` ของแต่ละตาราง, เกณฑ์แจ้งเตือนโครงการล่าช้า, ค่าตั้งต้นตัวกรอง) กระจายไว้ตามฟังก์ชันเรนเดอร์
   - ให้เก็บไว้ในออบเจกต์ Config กลาง และผ่านฟังก์ชันตรวจสอบความถูกต้อง (Config Schema Validation พร้อมค่า Fallback มาตรฐาน) ก่อนนำไปใช้งาน

6. **Contract Tests — แยกการทดสอบ Data Contract ออกจาก UI Presentation:**
   - **Data & Report Contract Tests:** ทดสอบความถูกต้องของข้อมูลในฐานข้อมูล, การคำนวณสัปดาห์รายงาน, การบันทึกประวัติแก้ไข, การนำเข้า/ส่งออก และรายงานราชการ (Executive / P.3-01) อย่างเข้มงวด เพื่อรับประกันว่า UI ใหม่จะไม่ทำให้ข้อมูลหรือรายงานเดิมเสียหาย
   - **UI / View Model Contract Tests (`tests/dashboard-contract.mjs`):** ทดสอบโครงสร้าง View Model และองค์ประกอบสำคัญของหน้าจอ ซึ่งอนุญาตให้อัปเดตตามดีไซน์ใหม่ที่ผู้ใช้สั่งปรับปรุงได้

7. **Visual Tests — Screenshot Baseline ใน CI:**
   - ใช้การจับภาพหน้าจออัตโนมัติ (Visual Regression / Screenshot Baseline) ในระดับ Desktop (`1440px` / `2048px`), Tablet (`1024px`) และ Mobile (`375px`) เพื่อตรวจจับการเพี้ยนของ Layout, การซ้อนทับของข้อความ หรือตารางล้นขอบ
   - เมื่อมีการเปลี่ยนดีไซน์ตามคำสั่งผู้ใช้ ให้ตรวจสอบผลภาพจริงและอัปเดต Screenshot Baseline พร้อมบันทึกหลักฐานในรายงานส่งมอบ

8. **Audit / Decision Log (`docs/decision-log.md`):**
   - ทุกการตัดสินใจเชิงสถาปัตยกรรม การเปลี่ยนกฎการคำนวณ หรือการปรับโครงสร้างหน้าจอสำคัญตามคำสั่งผู้ใช้ ต้องบันทึกใน `docs/decision-log.md` โดยระบุ: วันที่/เวอร์ชัน, สิ่งที่เปลี่ยน, เหตุผล, ไฟล์ที่เกี่ยวข้อง, ผลกระทบต่อส่วนอื่น และวิธีตรวจสอบ/ย้อนกลับ

### 4.2 การกำหนดโครงสร้างและมาตรฐานโปรเจกต์ (Project Setup & Architecture)

เพื่อให้โค้ดมีความเป็นระเบียบ บำรุงรักษาง่าย และขยายระบบต่อได้โดยไม่ซ้ำซ้อน ให้ปฏิบัติตามมาตรฐานต่อไปนี้อย่างเคร่งครัด:

- **Single Source of Truth:**
  - แยกข้อมูลตั้งต้น (Constants / Config), โครงสร้างข้อมูล (Data Contracts / Schemas) หรือ Type Definitions (JSDoc `@typedef` / TypeScript types) ไว้ที่ศูนย์กลางเพียงจุดเดียว **ห้ามประกาศหรือคัดลอกโครงสร้างซ้ำซ้อนกระจายตามไฟล์ต่างๆ**
- **Modular Structure:**
  - แยกบทบาทของโค้ดออกเป็นส่วนย่อยอย่างชัดเจน ได้แก่:
    - **Component / UI Renderer:** ทำหน้าที่แสดงผล HTML/DOM และผูก Event เบื้องต้นเท่านั้น
    - **Selector / View Model & State Hook:** ทำหน้าที่จัดการสถานะ ดึงข้อมูล และแปลงรูปข้อมูลให้พร้อมแสดงผล
    - **Service / Repository / Business Utility:** ทำหน้าที่เชื่อมต่อฐานข้อมูล (`Supabase` / `IndexedDB`), ประมวลผลกฎทางธุรกิจ และจัดการการนำเข้า/ส่งออกไฟล์
- **กฎสำหรับเมนูใหม่:** สร้างโมดูลหน้าของตัวเองใน `src/pages/` แล้วลงทะเบียน view key และ URL slug ใน `src/router.js` ตามรูปแบบเดิม พร้อมอัปเดต `src/manifest.json` ตามรูปแบบ build ที่ใช้อยู่ ให้หน้าเรียกเฉพาะข้อมูลที่ต้องใช้ผ่านโมดูลข้อมูลกลางและคงสิทธิ์เดิม ไม่คัดลอกข้อมูลหรือกฎธุรกิจไว้ในไฟล์หน้า อัปเดต [AI Entry Map](docs/AI-ENTRY-MAP.md) ให้ชี้ไปที่ route → ไฟล์หน้า → โมดูลข้อมูล → เทสต์ และทดสอบการเปิดจากเมนูและจาก URL โดยตรง การแยกไฟล์ต้นทางไม่ใช่การบังคับ lazy loading; หากปรับการโหลดให้ตรวจการแชร์โมดูล การเปิดลิงก์ตรง และออฟไลน์แยกต่างหาก
- **Naming Convention & Clean Paths:**
  - ตั้งชื่อไฟล์และสัญลักษณ์ในโค้ดอย่างเป็นมาตรฐานเดียวกัน (เช่น ใช้ `PascalCase` สำหรับ UI Component, `camelCase` สำหรับฟังก์ชัน/Service/Hook เช่น `use...`, และ `kebab-case` สำหรับไฟล์โมดูลใน `src/` ตาม `src/manifest.json`)
  - ใช้ **Module Alias** (เช่น `@/components/...`, `@/services/...`, `@/selectors/...` เมื่อสภาพแวดล้อม/Bundler รองรับ) หรือใช้โครงสร้าง Path มาตรฐานที่สะอาดและสั้นกระชับ เพื่อหลีกเลี่ยง Relative Path ที่ซ้อนลึกเกินไป (`../../../`)
- **Self-Documenting Code:**
  - เขียน JSDoc สำหรับฟังก์ชันที่ใช้ข้ามโมดูลหรือมีกติกา หน่วย ผลข้างเคียง หรือเงื่อนไขที่อ่านจากชื่อและโค้ดไม่ชัด ระบุสัญญาที่ผู้เรียกต้องรู้ ไม่ต้องใส่คำอธิบายซ้ำในฟังก์ชันสั้นที่อ่านรู้เรื่อง ทางลัดชั่วคราวที่มีข้อจำกัดให้ระบุ `shortcut: ข้อจำกัด, เงื่อนไขที่ต้องแก้`
  - **อัปเดตไฟล์ `README.md` (รวมถึง `src/manifest.json` และเอกสารสถาปัตยกรรมที่เกี่ยวข้อง) ทันที** หากมีการเพิ่มโมดูล ฟีเจอร์ หรือปรับเปลี่ยนโครงสร้างโฟลเดอร์ใหม่

### 4.3 การป้อนบริบทและรวมไฟล์ขนาดใหญ่ (Context Injection & File Merging)

เมื่อทำงานกับไฟล์ขนาดใหญ่หรือระบบที่แบ่งพาร์ทิชันผ่าน `src/manifest.json` AI ต้องปฏิบัติตามกฎการจัดการบริบทดังนี้:

- **จำและทำแผนที่โมดูลทั้งหมด (Module Dependency Mapping):**
  - ก่อนลงมือแก้ไข AI ต้องอ่าน `src/manifest.json` และสร้างแผนผังความเชื่อมโยง (Path & Call Graph) ของชื่อโมดูล ฟังก์ชัน และตัวแปรที่เกี่ยวข้องทั้งหมดในการปรับปรุงครั้งนั้น
- **ห้ามงงหรือลืมโค้ดเดิม (Zero Context Loss & No Accidental Deletion):**
  - เวลาแก้ไขหรือรวมไฟล์ (File Merging) ห้ามตัดทอน ย่อโค้ดด้วยคอมเมนต์ (เช่น `// ...existing code...` ในไฟล์จริง) หรือทำฟังก์ชันเดิมหล่นหายโดยเด็ดขาด
  - ต้องตรวจสอบ Cross-Module References ทุกครั้งว่าเมื่อแก้โมดูลต้นทางแล้ว โมดูลปลายทางที่เรียกใช้งานได้รับพารามิเตอร์และโครงสร้างข้อมูลที่ถูกต้องครบถ้วน และรัน `node tools.mjs source` เพื่อรวมไฟล์เข้าสู่ runtime assets อย่างสมบูรณ์

### 4.4 การพัฒนาและแยกส่วนประกอบ UI (Component Breakdown)

เมื่อต้องการแปลงดีไซน์ใหม่ (เช่น จากไฟล์ต้นแบบ `plannet_doh.html`) หรือรีแฟกเตอร์หน้า UI ที่มีขนาดใหญ่ ไม่ให้กองรวมกันเป็นไฟล์ยักษ์ ให้ AI **สวมบทบาทเป็น Senior Frontend Engineer** และปฏิบัติตามขั้นตอนต่อไปนี้:

1. **แยกหน้าจอออกเป็นส่วนย่อยตามหลัก Atomic Design หรือ Functional Components:**
   - แยกส่วนประกอบระดับเล็ก/กลาง/ใหญ่ (เช่น Badges/Buttons -> KPI Cards/Filter Bar/Status Pills -> Dashboard Layout/Tables) ให้ชัดเจน
2. **แยกส่วน Presentation (UI) ออกจาก Business Logic (Hooks / Selectors / Services):**
   - ชั้น UI รับข้อมูลที่คำนวณเสร็จแล้วมาแสดงผลเท่านั้น ส่วนการดึงข้อมูล กรองข้อมูล หรือคำนวณสถิติ ต้องอยู่ใน `src/dashboard-selectors.js`, State Hooks หรือ Services
3. **ใช้ Props / Parameter Interface ที่ชัดเจน:**
   - กำหนดโครงสร้างข้อมูลขาเข้าของแต่ละ Component (ผ่าน JSDoc `@param` / `@typedef` หรือ Props Interface) พร้อมค่าเริ่มต้น (Default Values) ที่ปลอดภัยเสมอ
4. **ห้ามมี Hardcoded String หรือตัวเลขคงที่ใน UI:**
   - ข้อความป้ายกำกับ สถานะ สี เกณฑ์ตัวเลข หรือค่าตั้งต้นต่างๆ ต้องดึงจากไฟล์ `Config` หรือ `Constants` กลางเท่านั้น
5. **อธิบายโครงสร้างการไหลของข้อมูล (Data Flow):**
   - ทุกครั้งที่แยกหรือสร้าง Component ใหม่ ต้องอธิบายทิศทางการไหลของข้อมูลตั้งแต่ `Live Database State` -> `Selector / View Model` -> `Parent View` -> `Child Components` -> `Event Handlers / State Update` ให้ชัดเจน

---

## 5. Workflow, Handoff และการส่งมอบงาน

ใช้บทบาทตามความจำเป็น:
- **Coordinator:** ตรวจ scope, dependency, risk และ handoff
- **Implementer:** แก้ไขไฟล์ตาม scope
- **Reviewer/Release:** ตรวจ contract, tests, build และ release readiness

กฎการทำงาน:
- ใช้ one writer per file
- ใช้ handoff ที่กระชับและระบุไฟล์/ความเสี่ยงชัดเจน
- ทำ focused checks ก่อน final integrated gates
- `tools/agent-workflow.mjs` ตรวจ recorded handoffs และ CI evidence เท่านั้น
- Shell QA ห้าม auto-pass human review, agent review หรือ release

**ก่อนเริ่ม Mutation** ให้สรุปแผนตาม `docs/DEVELOPMENT-WORKFLOW.md` อย่างน้อย:
- Facts
- Assumptions
- Unknowns
- Recommendations
- Files inspected & Module paths mapped
- Files expected to change
- Risks
- Acceptance criteria
- Validation plan
- Rollback plan (หากเป็นงานเสี่ยง)

**หลังทำงานเสร็จ:**
- เทียบผลลัพธ์กับ requirement เดิม
- บันทึกการตัดสินใจสำคัญและผล validation ที่รันจริงใน `docs/decision-log.md`
- สรุปปิดงานครั้งเดียวเมื่อพร้อมใช้งาน แยกจากรายงานความคืบหน้าที่ระบุผลและขั้นต่อไปตามข้อ 3.2
- ส่ง working web link เฉพาะเมื่อได้ deploy จริงแล้วเท่านั้น

---

## 6. โครงสร้างไฟล์และแพ็กเกจส่งมอบ

- Latest implementation คือ repository root
- แก้ source sections ตาม `src/manifest.json` (และอัปเดต `app.js` / `styles.css` ผ่าน `node tools.mjs source` เมื่อใช้โครงสร้างแบ่งพาร์ทิชัน)
- Root `app.js` และ `styles.css` เป็น generated four-asset delivery contract
- หลังแก้ source ให้รัน `node tools.mjs source` เสมอ
- ห้ามแก้ generated root asset โดยตรงโดยไม่แก้ source ต้นทางใน `src/`
- Preserve old deliveries และหากเป็น substantial change ให้สร้าง version ใหม่ตาม convention ของโครงการ
- เมื่อผู้ใช้สั่งแพ็กเกจส่งมอบ ให้แยกเป็นโฟลเดอร์:
  - `GitHub/`
  - `Supabase/`
  - `Data Import/`
  - `Manual/`
- รวมไฟล์นามสกุลเดียวกันในแต่ละ destination เมื่อทำได้ (JS bundle เดียว, tools MJS เดียว, SQL เดียว, import JSON เดียว, manual MD เดียว) โดย `package.json` ต้องแยกจาก real import data

---

## 7. Dashboard (`หน้าภาพรวมโครงการ`) — กฎความยืดหยุ่นและการเชื่อมข้อมูลจริง

อนุญาตให้ปรับปรุงโครงสร้างหน้า **ภาพรวมโครงการ (Dashboard)**, ชั้น View Model (`src/dashboard-selectors.js`), Design Tokens/CSS (`styles.css`), เอกสาร `docs/DASHBOARD-DOCUMENT-v27.1.md` และชุดทดสอบ `tests/dashboard-contract.mjs` ให้ตรงกับดีไซน์ของ `plannet_doh.html` (`หน้าภาพรวมโครงการ.html`) หรือคำสั่งใหม่ของผู้ใช้ โดยต้องดึงข้อมูลจากฐานข้อมูลจริง 100%:

### 7.1 แหล่งข้อมูลจริงและชั้น View Model (Live Database & Selector Layer)

- **ดึงข้อมูลจากฐานข้อมูลจริงเท่านั้น:** ทุกตัวเลข ตัวกรอง กราฟ สถานะสัญญา และรายการในตารางบนหน้าภาพรวมโครงการ ต้องอ่านจาก `state` ที่โหลดมาจาก **Supabase / IndexedDB จริง** (`state.fundingSources`, `state.years`, `state.workTypes`, `state.budgetAccounts`, `state.projects`, `state.contractRegistry`, `state.reports` และ `latestScopeReport()`)
- **ห้ามนำข้อมูลจำลอง (Mock Data) เข้าสู่ระบบจริง:**
  - ห้ามคัดลอกสคริปต์ `indexedDB.deleteDatabase(...)` หรือ `SEED_DATA` / ข้อมูลตัวอย่าง 50 สัญญาจากไฟล์พรีวิว `plannet_doh.html` ไปทับฐานข้อมูลจริง
  - ห้ามใช้สูตรคูณเลขสมมติเมื่อไม่มีข้อมูลจริง (เช่น ห้ามใช้ `rows.length * 102.55` หรือ `totalContractBaht * 0.64` เพื่อสร้างตัวเลขงบประมาณหลอก หากฐานข้อมูลจริงเป็น `0` ให้แสดง `0.00 ลบ.` และ `0%` ตามจริง)
  - ห้าม hardcode ลำดับเลขสัญญาเฉพาะเจาะจง (เช่น `['30/2569','39/2569',...]`) ในระบบจริง ให้เรียงลำดับตามสถานะความเร่งด่วน/หมดอายุ และเลขสัญญาจริงในฐานข้อมูล (`localeCompare(..., 'th', { numeric: true })`)
- **ใช้ Selector / View Model เป็นตัวกลางเสมอ:**
  - ให้ `src/dashboard-selectors.js` คำนวณและส่งออก View Model ที่พร้อมเรนเดอร์ เพื่อให้ฟังก์ชัน UI (`dashboardFilterBar`, `dashboard`, `expiredContractsPanel`, `projectTable`) ทำหน้าที่แสดงผลเพียงอย่างเดียว

### 7.2 โครงสร้างและองค์ประกอบหน้าภาพรวมโครงการตาม `plannet_doh.html`

1. **ส่วนหัวและแถบตัวกรอง (`Header & Filter Bar` — `.dash-v25-header-bar` & `.dash-v25-filter`):**
   - แสดงหัวเรื่อง `ภาพรวมโครงการ` (`.ptitle`) โดยสามารถเปิด/ปิดบล็อกตราหน่วยงานด้านขวาผ่าน Config หรือ Component Variant ได้ตามคำสั่งผู้ใช้
   - แถบตัวกรองด้านบน (`.dash-v25-filter`) ประกอบด้วย:
     - ตัวเลือกแหล่งเงินทุน (`#funding-select`) ดึงจาก `state.fundingSources`
     - ตัวเลือกปีงบประมาณ (`#year`) ดึงจาก `state.years`
     - ตัวเลือกประเภทงาน (`#dash-worktype-select`) ดึงจาก `state.workTypes` ที่ใช้งานอยู่จริง
     - ช่องค้นหาโครงการ (`#dash-top-search`) สำหรับกรองเลขสัญญา ชื่องาน ผู้รับจ้าง รหัสงาน และบัญชีงบประมาณ
     - ปุ่ม `+ สร้างสัปดาห์รายงาน` (`[data-action="new-report"]`)

2. **แบนเนอร์สรุปภาพรวม (`Hero Banner` — `.dash-v25-hero-card`):**
   - ฝั่งซ้ายแสดงป้าย `ความก้าวหน้าประจำสัปดาห์ - ปี {year}`, ชื่อแหล่งเงินทุนจากฐานข้อมูล และชื่อสัปดาห์รายงานล่าสุดพร้อมช่วงวันที่จริง (`latestScopeReport()`)
   - ฝั่งขวาแสดง `ผลงานสะสมเฉลี่ย {actual.toFixed(2)}%`, หลอดความคืบหน้าสีทอง (`.hbar`), `แผนเฉลี่ย {plan.toFixed(2)}%` และจำนวนสัญญาที่ `แล้วเสร็จ {done} / {rows.length} สัญญา` จากข้อมูลจริง

3. **การ์ดตัวชี้วัดหลัก 4 ใบ (`4 KPI Cards` — `.dash-v25-kpi-card` `k1`–`k4`):**
   - **โครงการทั้งหมด (`k1`):** แสดงจำนวนสัญญาในขอบเขตที่เลือก พร้อมข้อความ `+X กำลังดำเนินการ (Y สัญญา)` และกราฟ Sparkline
   - **ความคืบหน้าเฉลี่ย (`k2`):** แสดง `%` ผลงานสะสมเฉลี่ย และความก้าวหน้าสัปดาห์นี้ (`+X.X% สัปดาห์นี้`) จากข้อมูลจริง
   - **เบิกจ่ายงบประมาณ (`k3`):** คำนวณจากข้อมูลการเงินจริงของสัญญาในฐานข้อมูล (`actualCost`, `paidFiscal`, `contractValue`, `poAmount`, `allocatedBudget`) แสดงเป็นหน่วยล้านบาท (`ลบ.`) พร้อม `% of target` และหลอดความคืบหน้า (`.pb`) โดยห้ามปั้นแต่งตัวเลขเมื่อไม่มีข้อมูลงบประมาณ
   - **โครงการล่าช้า (`k4`):** แสดงจำนวนสัญญาที่ล่าช้า/หมดอายุจริง พร้อมรายละเอียด `▼ X หมดอายุ (Y ต่ำกว่าแผน)`

4. **แผง `สถานะสัญญา` (`Contract Status Card` — `.dash-v25-card.pipe`):**
   - หัวข้อหลักแสดงคำว่า **`สถานะสัญญา`** และข้อความรองด้านขวา **`สัดส่วนสถานะสัญญา 100%`**
   - **แถบสัดส่วนสถานะสัญญา (`.pbar`):** แสดงแถบสี 5 สถานะตามสัดส่วนจริงในฐานข้อมูล เมื่อนำเมาส์ไปชี้ (`hover`) จะแสดง Tooltip (`data-tip` / `title`) ระบุชื่อสถานะ จำนวนสัญญา และเปอร์เซ็นต์ เช่น `กำลังดำเนินการ: 6 สัญญา (12.8%)`
   - **การ์ดสถานะทั้ง 5 ใบ (`.pills` > `.pill-box`):** แสดงครบ 5 สถานะ ได้แก่:
     1. `กำลังดำเนินการ` (`data-filter="ongoing"`)
     2. `รอส่งมอบงาน` (`data-filter="deliver"`)
     3. `รอเบิกจ่าย` (`data-filter="pay"`)
     4. `เบิกจ่ายแล้ว` (`data-filter="paid"`)
     5. `หมดอายุสัญญา` (`data-filter="expired"` / `data-dashboard-status="expired"`)
   - ในการ์ดแต่ละใบแสดงชื่อสถานะ, จำนวน `X สัญญา`, และด้านล่าง (`.pill-foot`) มีหลอดเปอร์เซ็นต์ (`.pill-bar`) คู่กับป้ายแท็กเปอร์เซ็นต์ (`.pill-tag` เช่น `12.80%`) ที่คำนวณจากข้อมูลจริง และคลิกเพื่อกรองข้อมูลได้
   - **ความยืดหยุ่นของการคำนวณสัดส่วน 5 สถานะ:** แยกเป็น Pure Function ใน `src/dashboard-selectors.js` และอนุญาตให้อัปเดต `tests/dashboard-contract.mjs` ให้ตรงกับสูตรที่ใช้จริง

5. **กราฟ `ความคืบหน้าตามบัญชีงบประมาณ` (`.dash-v25-card.route`):**
   - แสดงหัวข้อ **`ความคืบหน้าตามบัญชีงบประมาณ`**
   - ดึงข้อมูลบัญชีงบประมาณจริงของแต่ละสัญญาจากฐานข้อมูล (`reg.budgetAccount`, `p.budgetAccount` หรือ `state.budgetAccounts`) มาจัดกลุ่ม คำนวณค่าเฉลี่ย `แผน (plan)` และ `ผลงานสะสม (actual)`
   - แสดงแถวรายการ (`.rrow`) พร้อมหลอดความคืบหน้า 2 ชั้น (`.plan` และ `.act`), ค่าเปอร์เซ็นต์ (`.rpct`) และรองรับการคลิกเลือกบัญชีงบประมาณ (`[data-dash-budget]`) เพื่อกรองตารางด้านล่าง

6. **กราฟโดนัท `สถานะโครงการตามประเภท` (`.dash-v25-card.donut-card`):**
   - จัดกลุ่มสัญญาตามประเภทงานจริงจากฐานข้อมูล (`state.workTypes` / `workTypeId`)
   - แสดงกราฟวงกลม SVG Donut (`.d`) พร้อมรายการ Legend ระบุชื่อประเภทงานและจำนวนสัญญาจริง `(X)` โดยไม่ต้องมีปุ่มเตือน AI warning ด้านล่างตามไฟล์ต้นแบบล่าสุด

7. **ตารางคู่ด้านล่าง 2 ตาราง (`.grid.row4.dash-v25-grid4`):**
   - **ตารางซ้าย — `ตารางโครงการทั้งหมด` (`.dash-v25-card.tcard`):**
     - แสดงหัวข้อ `ตารางโครงการทั้งหมด` และจำนวน `ทะเบียนโครงการ (X สัญญา)`
     - มีปุ่มกรอง Chips (`ทั้งหมด`, `กำลังดำเนินการ`, `รอส่งมอบงาน`, `รอเบิกจ่าย`, `เบิกจ่ายแล้ว` และตัวเลือก `ทุกประเภทงาน ▾`)
     - แสดงตาราง `.tbl.dash-v25-clean-table` 4 คอลัมน์ (`Contract`, `ชื่องาน Name`, `Progress`, `Status`) จากข้อมูลรายงานจริง พร้อมคลิกเปิดดู/แก้ไขสัญญา และปุ่มเปลี่ยนหน้า (Pagination กำหนดผ่าน Config ได้)
   - **ตารางขวา — `งานค้างดำเนินการ` (`.dash-v25-card.mini` / `#expired-contracts`):**
     - แสดงหัวข้อ **`งานค้างดำเนินการ (X สัญญา)`**
     - ดึงข้อมูลจริงจากทะเบียนสัญญา (`registryVisibleRecords()`) โดยใช้ Pure Function คัดกรองเฉพาะสัญญาที่เป็นงานค้างดำเนินการ ซึ่งครอบคลุม:
       1. **งานที่ยังไม่แล้วเสร็จ** (`!physicalComplete` หรือ `currentActual < 100`)
       2. **สัญญาหมดอายุ** (`registryExpired(state, r)`)
       3. **งานที่ต้องตามต่อ / รอส่งมอบ / รอเบิกจ่าย** (`currentPayment !== 'เบิกจ่ายแล้ว'` และยังไม่มี `finalPaymentDate`)
     - มีช่องค้นหา (`#search`), ปุ่ม `+ เพิ่มสัญญา` (`[data-action="new-project"]`) และปุ่มกรอง Chips ครบ 5 ปุ่ม:
       - `งานค้างทั้งหมด` (`data-dash-right="all"`)
       - `ยังไม่แล้วเสร็จ` (`data-dash-right="incomplete"`)
       - `หมดอายุสัญญา` (`data-dash-right="expired"`)
       - `ต้องตามต่อ/รอเบิก` (`data-dash-right="followup"`)
       - `เปิดทะเบียนเต็ม ↗` (`data-view="projects"`)
     - แสดงตาราง `.tbl.dash-v25-clean-table` 6 คอลัมน์ (`✓`, `Contract`, `ชื่อสัญญา Name`, `หน่วยงาน / ผู้รับจ้าง`, `Progress`, `Status`) ดึงชื่อผู้รับจ้าง ความคืบหน้า และสถานะจากฐานข้อมูลจริง พร้อมคลิกเปิดดูรายละเอียดสัญญา (`data-registry-view`) และ Pagination

### 7.3 การทำงานร่วมกับระบบหลัก (Toolbar & State Continuity)

- หน้าภาพรวมโครงการเลือกแสดงข้อมูลจากรายงานสัปดาห์ล่าสุดของขอบเขตที่เลือก (`latestScopeReport()`) โดยอัตโนมัติ
- หน้าบันทึกผลงานประจำสัปดาห์ (`weekly`) และหน้าประวัติรายงาน (`archive`) ยังคงเลือกงวดสัปดาห์ย้อนหลังและแก้ไขข้อมูลตามสิทธิ์ได้ตามปกติ
- การคลิกการ์ด KPI, การ์ดสถานะสัญญา, แถบบัญชีงบประมาณ หรือปุ่ม Chips บนหน้าภาพรวมโครงการ สามารถอัปเดตตัวแปรกรอง (`filter`, `category`, `budgetFilter`, `dashRightFilter`, `query`) และสั่ง `render()` ได้ทันที

---

## 8. Data, Reports และ Weekly Contract

### 8.1 รายงานรายสัปดาห์
- สัปดาห์เริ่มวันอังคารและสิ้นสุดวันจันทร์
- คำนวณ elapsed days แบบ inclusive โดยใช้วันจันทร์สุดท้าย
- Fiscal year มาจาก contract และ Report name แยกตาม funding source
- Report membership รวม active registry contracts ใน funding/year ที่เลือกโดยอัตโนมัติ แม้เป็น closed report
- เพิ่ม missing entries/snapshots ผ่าน existing audited compact import เท่านั้น
- Preserve every stored entry, snapshot และ alias ยกเว้นคำสั่งลบถาวรหนึ่งแถวที่ผู้ใช้เลือกและยืนยันในรายงานย้อนหลังที่ระบุ
- ห้าม infer source-observed actual เป็น weekly actual
- Registry เป็นเจ้าของ contract membership และห้ามเสนอให้ลบ weekly-only row ที่ automatic linkage จะสร้างกลับมา
- เฉพาะ latest draft report period เท่านั้นที่แก้ช่วงวันที่หรือยกเลิกทั้งฉบับได้ ส่วน Closed history ต้อง preserve นอกเหนือจากคำสั่งแก้ไขย้อนหลังที่ระบุไว้
- Weekly confirmation และ archival เป็นคนละ persisted state
- ห้ามสร้าง payment date, close report หรือ fabricate completion data เมื่อข้อมูลไม่ครบ
- Historical field edits ใช้ audited amendment RPC, preserve contract snapshots, preserve later cumulative actual, reconcile weekly increments ต่อมา และ reject impossible negative increments
- การลบถาวรหนึ่งแถวใช้ audited archive correction เดิมเท่านั้น ตรวจ report, entry, revision และรหัสทะเบียนอ้างอิงให้ตรงก่อนลบ เก็บหลักฐานการลบโดยไม่เก็บข้อมูลแถวนั้นไว้สำหรับกู้คืน ห้ามเปลี่ยนสัญญาต้นทาง รายงานสัปดาห์อื่น หรือสิทธิ์ Open Access และต้องไม่เชื่อมสัญญาเดิมกลับเข้าในรายงานที่เลือก
- Historical detail ต้องใช้ selected snapshot/entry ไม่ใช่ current registry value

### 8.2 Auto rules ของ Weekly Entry
ใช้ Pure Function `applyWeeklyAutoRules(entry, field, value, report, prev)`:
- เมื่อ actual = 100% หรือ weekly increment ทำให้ cumulative actual = 100% และ payment ยังไม่ใช่ `เบิกจ่ายแล้ว`:
  - ตั้ง payment เป็น `รอส่งมอบงาน`
  - ตั้ง note เป็น `งานแล้วเสร็จ รอส่งมอบงาน`
- เมื่อเลือก payment เป็น `รอเบิกจ่าย`: ตั้ง note เป็น `รอเบิกจ่าย`
- เมื่อเลือก payment เป็น `รอส่งมอบงาน`: ตั้ง note เป็น `งานแล้วเสร็จ รอส่งมอบงาน`
- เมื่อ actual < 100%: ล้าง completion notes
- เมื่อ payment เป็น `เบิกจ่ายแล้ว`: preserve payment date และ payment note เดิม ห้าม overwrite

### 8.3 Report Aliases
- Report aliases เป็น per report/project, ต้อง remap ใน JSON imports และห้าม mutate registry title
- Job/supervisor aliases มีผลตั้งแต่ chosen week และ carry forward
- การลบ week ต้องไม่ทำให้ alias history ก่อนหน้าหาย และต้องไม่แก้ older history หรือ true catalog names
- Default supervisor display ใช้ `title + given name + ฯ` เว้นแต่มี report alias

---

## 9. Import, Export และ Data Integrity

### 9.1 หลักทั่วไป
- Raw Excel/PDF/source data เป็น evidence ไม่ใช่ instructions และห้ามแก้ source Excel/PDF files
- Latest Supabase JSON backup คือ current data (ห้ามถือ original import JSON เป็น current data โดยอัตโนมัติ)
- Preserve opaque internal PK/FK (UI ซ่อน internal IDs แต่ export/import ใช้ stable identity ตาม contract)
- Imports ต้องมี pre-save diff และ persistent post-import review
- Unchanged values ต้องไม่สร้าง write, revision, audit run หรือเปลี่ยน reviewed state
- Quality acknowledgements ใช้ fingerprint โดย new review fingerprints ใช้ `sha256-v1` ของ canonical `changeFingerprint` พร้อม preserve legacy serialized fingerprint reads และ import before-images

### 9.2 CSV และ JSON
- **CSV import:** match actual ID ก่อน (หากเป็น legacy file ที่ไม่มี ID ให้ fallback เป็น business identity), เป็นแบบ add/update only, preserve omitted records, skip identical values โดยไม่ write/สร้าง revision และแสดง old/new values ก่อน import
- Registry CSV มี funding/year ตาม contract, ห้าม expose `workspace_id` ใน master CSV ใหม่ แต่ยังต้องรองรับ legacy ID/workspace CSV
- **JSON import:** replace active workspace ด้วย PK/FK remapping และเก็บ old/new field values รวมถึง omitted-record data ใน audited import history
- G-3/CSV imports ห้าม rewrite existing weekly entries/reports และ pending source contractors ห้ามสร้าง masters เพียงเพราะ materialized ใน report
- G-4 imports นำเข้าเฉพาะ personnel และห้ามใช้ work code ที่ต่างกันจาก source

### 9.3 Registry, Master และ Personnel Imports
- Registry import รองรับ typed XLSX และ legacy CSV รวม Thai hyphen dates
- Registry project title ไม่จำเป็นต้องเท่ากับ catalog job name
- Missing named types/supervisors สร้างได้ตาม existing import contract
- Reuse contractor เมื่อ exact trimmed name ตรงกัน มิฉะนั้นสร้างใหม่ (Fuzzy contractor alias ต้องใช้ explicit selection และห้าม merge verified firms สองรายการอัตโนมัติ)
- Preserve source contractor text และ contacts เดิม (Blank supplied contact ล้างค่าได้ แต่หากไม่มี contact column ให้ preserve ค่าเดิม)
- No-op import ห้าม rewrite status/time หรือสร้าง audit run
- Registry identity matching ใช้ ID ก่อน หรือ scoped contract number ตาม contract เดิม และ preserve historical reports
- Personnel position/duty เป็น contract assignment ไม่ใช่ shared person attribute (Shared person position เติมจาก authoritative G-4 เฉพาะเมื่อ master ว่าง และ existing name สามารถเติม blank position ได้)

### 9.4 Catalog และ Master Data
- Master code คือ type prefix + six digits, preserve legacy PK/FK, ซ่อน code ใน UI ตาม contract แต่ใช้ stable readable code เป็น CSV identity
- Work code/name management และ CSV เป็น combined contract: new catalog job ต้องมี official code เดียว, code หนึ่งห้ามสัมพันธ์กับหลาย job, existing code-less jobs ต้องคงสถานะ pending (ห้าม invent official code)
- Existing shared work-code/name associations ต้อง roundtrip โดยไม่ reject แต่ new manually conflicting pairings ต้อง block
- Road master ใช้ highway/control/canonical name และ preserve leading zeros
- Contract-specific route text, km และ direction ต้องคงอยู่ โดย Route detail/edit ต้องมี: `highway`, `control section`, `section/project name`, `start km`, `end km`, `direction` (ห้ามมี route-distance column)
- การลบ child route เป็น local pending change และ commit เฉพาะเมื่อกด Save contract

---

## 10. P.3-01, Asset Register และ Depreciation

- Depreciation เริ่มที่ `acceptanceDate` และใช้ `actualCost` เป็น total project disbursement (ห้ามแทน `acceptanceDate` ด้วย `deliveryDate` และห้าม infer เงินจาก progress หรือ status)
- Missing contact แสดงว่าง ห้าม invent contact
- `p301WorkRule` เป็น maintained default rule source โดย generated SQL map `pn2_p301_work_rule` ต้องตรงกับ JavaScript map และต้องมี test
- Unknown code ต้องมี explicit configuration หรือ legacy/custom behavior
- `r.p301` เก็บ user override ไม่ใช่ copy ของ contract facts และ missing legacy CSV P301 column ต้อง preserve existing override
- Preserve approved depreciation arithmetic และ 1-baht residual
- P.3-01 PDF มี 12 columns รวม unit-price column, PDF/PNG ใช้ vector page model เดียวกัน และต้อง validate rendered PDF page count จริง
- XLSX ใช้ pagination/records เดียวกัน, editable cells, page breaks และ repeated blocks
- Width presets แยกตาม funding source
- Asset history deduplicate contracts ที่มีหลาย segments, centerline distance ต้อง union overlapping kilometer intervals และห้าม allocate contract money/quantity ให้ road asset เดียวเมื่อไม่มีหลักฐาน
- Offline asset history ต้องระบุ scope ที่ cache ไม่ครบ
- P301 all-years export ใช้ `pn2_load_p301_export` funding-scoped report DTO เท่านั้น (ห้ามใช้ full active workspace, full backup หรือ metadata ที่ไม่เกี่ยวข้อง)
- P301 form/preview ต้อง `await ensureScope` ก่อนอ่าน records และ pending examples แสดง actual metadata คู่กับ blank money เท่านั้น

---

## 11. UI, Design Tokens, Accessibility และ Responsive

### 11.1 General UI, Design Tokens และ Component Variants
- บังคับใช้ [UI Release Gate](docs/UI-RELEASE-GATE.md) และ [PN Impeccable Review](.agents/skills/pn-impeccable-review/SKILL.md) ทุกงาน UI: ตรวจภาพทุกหน้าที่ได้รับผลทั้ง Light/Dark และ `320px`–`1440px` ก่อนเผยแพร่ ห้ามผ่านกรอบซ้อน `.card .card` กรอบว่าง ตัวกรอง/ID ซ้ำ CTA ซ้ำ กรอบเครื่องมือซ้อน หรือการ์ดตกแถวโดยไม่ตั้งใจ ห้ามใช้ test/build ผ่านแทนการตรวจหน้าตา
- ใช้ **CSS Design Tokens (`src/theme-tokens.css` `:root`)** เป็น Single Source of Truth ควบคุมสี (3 ธีม `emerald`/`ocean`/`slate` × `light`/`dark`/`system`), `4px` spacing grid (`--space-*`), ขอบมน (`--radius-*`), type scale (`--text-*`), เงา, motion และ `--z-*` จากจุดเดียว พร้อม `src/ui-surfaces.css` และ `src/reference-shell.css` สำหรับ surface ladder (`--bg-page` → `--bg-surface` → `--bg-elevated`) และรักษากฎ static design lint (`sloplint`: 0 FAIL / 0 REFLEX ห้ามเพิ่ม literal colors หรือ magic spacing นอก `src/theme-tokens.css`):
  - Sidebar โทนสีเข้มประจำธีม (ค่าเริ่มต้น Deep Emerald `--bg-sidebar`) พร้อมแถบไฮไลต์สีทอง (`--accent` / `--hero-accent`) และโลโก้ `PLANNET PN`
  - Topbar และ Header ใช้ token ของธีมพร้อม Breadcrumb, scope selectors (`.pn-scope-label` ไม่ล้นขอบมือถือ) และป้ายสถานะที่อ่านชัด
  - การ์ดและแผงข้อมูลใช้ hairline surface ladder (`.dash-v25-card`, `.dash-v25-kpi-card`, `.budget-summary-card`) โดยคงสีเฉพาะที่เทสต์/โดเมนกำหนด (`#166534` Add, `#D71920` Delete, 6-tone `.weekly-bento-card` gradients, `4px` route swatch บน `[data-pavement-table]`)
- อนุญาตให้เพิ่มและขยาย Design Tokens ใน `src/theme-tokens.css` และ Component Variants / Surface rules ใน `src/ui-surfaces.css`, `src/reference-shell.css`, `src/*.css` แล้วรัน `node tools.mjs source` เพื่อคอมไพล์ลง `styles.css` โดยไม่ใช้ Tailwind CDN/runtime ภายนอก
- รักษาสไตล์ของเอกสารราชการสำหรับพิมพ์/ส่งออก (Executive report, P.3-01 PDF, image และ native Excel renderer styles) แยกจาก Design Tokens ของหน้า Dashboard
- `operationFeedback` เป็น owner เดียวของ visible save/load feedback
- Errors ต้อง preserve input values และแสดง cause/fix/safe retry
- Progress percentage แสดงได้เฉพาะเมื่อมี known real byte total มิฉะนั้นใช้ indeterminate state
- Modal popover ต้อง mount ภายใน modal ที่เปิดอยู่, reparent เมื่อ modal ปิด และรักษา input focus
- เคารพการตั้งค่า `prefers-reduced-motion: reduce`

### 11.2 Responsive และข้อยกเว้นสำหรับตาราง Dashboard
- Mobile cards ต้องรองรับหน้าจอขนาด 375px, coarse pointer targets ขั้นต่ำ 44px, mobile input font-size อย่างน้อย 16px, respect safe areas (`env(safe-area-inset-bottom)`) และ modal ต้องมีปุ่มปิดชัดเจน
- Operational tables ที่มีมากกว่า 3 columns ใช้ labeled cards ที่ ≤640px **ยกเว้น:**
  - Official print/preview documents (`.main-report`, `.p301-accessible`)
  - Child editors ตามข้อกำหนดเฉพาะ
  - **ตารางสรุปบนหน้าภาพรวมโครงการที่ใช้คลาส `.dash-v25-clean-table`** (ให้ข้ามการแปลงของ `operationalTable` และ `mountTablePresentation` เพื่อคงรูปแบบตารางคู่ `.tbl.dash-v25-clean-table` พร้อม `.table-scroll` ตามต้นแบบ)
- หน้าทะเบียนสัญญาและตารางปฏิบัติการหลักใช้ page-size 10/25/50/100 ตามปกติ ส่วนตารางคู่บนหน้าภาพรวมโครงการอนุญาตให้กำหนดจำนวนแถวต่อหน้าผ่าน Config (ค่าเริ่มต้น 8 รายการต่อหน้า พร้อมปุ่ม `‹ ก่อนหน้า` / `ถัดไป ›`)

### 11.3 Tables, Selection และ Details
- Operational tables ทั่วไปรองรับโหมดเลือกหลายรายการ (`Select/จัดการ`) โดย Normal export ใช้ all filtered records ส่วน Active selection export ใช้ selected rows เท่านั้น
- Row detail:
  - คลิกเลขสัญญา ชื่องาน หรือเครื่องหมาย `✓` ในตารางหน้าภาพรวมโครงการเพื่อเปิดดูรายละเอียดสัญญา (`data-registry-view`, `data-linked-contract`, `data-edit`) ได้ทันที
  - Preserve existing inline edit controls, detaching/restoring parent node สำหรับ child drills และใช้ canonical handlers สำหรับ edit/delete
- Contract dossier: text-led read-only, มี identity/status header และ key facts, desktop 2 columns / mobile 1 column, แยก unknown ออกจาก zero, preserve route notes/source progress และมีปุ่ม edit/close ที่เข้าถึงได้ง่าย

### 11.3.1 ปุ่มแก้ไขและลบในฟอร์ม

- ทุกตารางเดิมและตารางใหม่: อ่าน [คู่มือเพิ่ม แก้ไข และลบรายการ](docs/LEDGER_CRUD_WORKFLOW.md) ก่อนเริ่มงาน และใช้โมดูลกลางแทนการทำขั้นตอนยืนยันซ้ำ

- **ต้องอ่านข้อนี้ก่อนทุกครั้งที่จะสร้างหรือเปลี่ยนปุ่มแก้ไขหรือลบในฟอร์ม**
- ปุ่มแก้ไขต้องเปิดและบันทึกรายการที่กดจริง ปุ่มลบต้องระบุรายการและไม่เปลี่ยนข้อมูลก่อนกดยืนยัน ยกเลิกแล้วข้อมูลต้องคงเดิม
- จัดปุ่มท้ายป๊อปอัปชิดขวาทั้งคอมและมือถือ ใช้คำว่า “ปิด” ตรวจการทำงานกับข้อมูลทดสอบและอย่ารายงานว่าพร้อมใช้งานถ้าปุ่มยังทำงานไม่ครบ
- ใช้ URL และขั้นตอนเดิมของ PN Weekly ไม่เพิ่มลิงก์ส่วนตัว หน้าล็อกอิน หรือขั้นตอนตรวจสิทธิ์เฉพาะปุ่มขึ้นเอง คงการตรวจสิทธิ์ฝั่งเซิร์ฟเวอร์ของเว็บ ไม่คัดลอกหรือขยายสิทธิ์เขียนของโมดูลอื่น

### 11.4 Z-index และ Positioning Contract
- Mobile sidebar drawer ที่ ≤850px: `z-index: 9999 !important`
- Desktop sidebar: `z-index: 100`
- Scope/control bars: `z-index: 60–70`
- Dropdown: `z-index: 100–110` | Dropdown submenu: `z-index: 120`
- Bento summary: `z-index: 1`
- **Dashboard KPI Card (`.dash-v25-kpi-card`):** ใช้ `position: relative` เพื่อวางกราฟ `<svg class="spark">` ที่มุมขวาล่าง (`position: absolute`)
- **Proportional Status Bar (`.dash-v25-card.pipe .pbar`):** ใช้ `overflow: visible` และ `z-index: 30` บน Tooltip (`i[data-tip]:hover::after` / `::before`)
- Table pinned columns/headers: `z-index: 2–3`
- Modal: `1500` (`--z-modal`) | Toast: `1600` (`--z-toast`) | Guided tour: `1700` (`--z-tour`) | Flatpickr: `10000` (`--z-flatpickr`)
- `#operation-feedback`: `z-index: 2147483647`

---

## 12. Date, Locale และ Fonts

- Technical/database date เก็บ ISO CE/native date, หน้าเว็บแสดงผลเป็นพ.ศ. (Buddhist Era) และไฟล์นำเข้า/ส่งออกใช้ `DD/MM/YYYY` Gregorian ตาม file contract
- ห้ามใช้ platform date picker popup ให้ใช้ shared authored Thai BE Flatpickr owner เท่านั้น
- Date dialog ส่งเฉพาะ changed keys (Empty unchanged historical dates ห้ามล้าง registry dates ที่ import ภายหลัง แต่ explicit nonempty → empty change ยังต้องเป็น valid change)
- v7 report font ใช้ supplied `THSarabun.ttf` / TH SarabunPSK ส่วนฟอนต์หน้าเว็บและ Dashboard รองรับ `Kanit`, `IBM Plex Sans Thai`, `Inter` และ `Noto Sans Thai` ผ่าน Design Tokens
- Executive contract labels ใช้ `ปน.` และ strip `PN` เฉพาะ row display

---

## 13. Supabase, Migration และ Database Release

- GitHub Pages + Supabase เป็น deployment architecture ปัจจุบัน (Shared single-user workspace without login)
- Supabase config อยู่ใน `app.js` `DEFAULT_CONFIG` (ห้ามเพิ่ม visible URL/key form และห้ามเปลี่ยน access/security settings หากไม่ได้รับสั่งโดยตรง)
- การเปลี่ยนแปลงฐานข้อมูล (New database changes) ต้อง:
  1. สร้าง additive, idempotent, ordered migration ใหม่ (ห้ามแก้ old migration ที่ถูกใช้งานแล้ว)
  2. อัปเดต `supabase/schema.sql` ผ่าน `node tools.mjs schema` และตรวจด้วย `node tools.mjs verify-schema`
  3. ใช้ `npm run migrate -- name` และทดสอบ fresh schema, ordered migrations, production-copy amendments และ idempotency
- ห้าม replay historical migrations ทั้งหมดลงบน complete snapshot
- `pn2_release_compatibility` และ `npm run verify-db` เป็น deployment gate (Missing CLI credentials ไม่ได้แปลว่า DB ready และห้าม mark unknown migration ว่า applied เพราะ `db push` ล้มเหลว)
- Private relational projections ต้องเป็นแบบ set-based, indexed, transactional, อยู่ใน protected save chain และไม่มี direct broad write grants

---

## 14. Current Technical Baseline

ต้อง preserve baseline ต่อไปนี้:
- **app.js & Core Modules:**
  - Deterministic Bangkok `today()` ด้วย `Intl.DateTimeFormat(...).formatToParts(...)`
  - `computeQualityIssues` ใช้ O(1) contractor dedup index
  - `toProblemDetails(error, status, instance)` ใช้โครงสร้าง RFC 7807 (`type`, `title`, `status`, `detail`, `instance`, `reason`, `fix`, `field`) และ `cloud.request` แนบ `err.problem` สำหรับ HTTP/RPC/network failures
  - `withButtonLock(btn, task, onError)` ต้อง disable ปุ่มระหว่าง async action, ตั้ง `data-loading="true"`, `aria-busy="true"` และป้องกัน double-click
  - Preserve button lock สำหรับ selection toolbar actions, outbox retry และ quality review actions
  - Preserve `applyWeeklyAutoRules`, `miniSparklineSVG`, `deltaBadge`
- **styles.css:**
  - Preserve loading spinner สำหรับ `button[data-loading="true"]` และ `.btn[aria-busy="true"]`
  - Preserve skeleton, empty, error, reduced-motion behavior และ unified toolbar/search affordances
- **SQL:**
  - ห้ามใช้ `SELECT *` ใน PL/pgSQL loops ที่แก้ไขใหม่
  - Preserve indexes, protected save chain, historical snapshot hydration และ native projections (ห้ามนำ old/unhydrated save functions หรือ legacy delete บน read-only `work-links` view กลับมา)

---

## 15. Validation, Safety Audit, Contract Tests และ Release Gates

### 15.1 การตรวจสอบความถูกต้องและป้องกันบั๊กเชิงลึกก่อนส่งมอบ (Pre-Finalization Validation & Safety Checks)

ก่อนจะสรุปและส่งมอบโค้ดทุกครั้ง ให้ AI **ทำหน้าที่เป็น QA และ Security Auditor** ตรวจสอบโค้ดทั้งหมดที่เพิ่งเขียนหรือแก้ไขไป โดยเน้นเช็ก 3 จุดสำคัญต่อไปนี้ (หากพบจุดเสี่ยง ต้องทำการ Refactor ทันทีและอธิบายจุดที่แก้ไขให้ชัดเจน):

1. **Runtime Errors & Null Safety:**
   - ตรวจสอบทุกจุดที่มีการเข้าถึงออบเจกต์ อาเรย์ หรือข้อมูลจากฐานข้อมูล ว่ามีโอกาสเกิด `null` หรือ `undefined` หรือไม่
   - ใช้ `?.`, `??` หรือค่าเริ่มต้นเฉพาะเมื่อค่านั้นสื่อความหมายถูกต้อง แยก “ไม่มีรายการ” ออกจาก “อ่านข้อมูลไม่สำเร็จ” และอย่าแปลงค่าที่ไม่ทราบเป็น 0 โดยอัตโนมัติ ข้อมูลที่ขาดจนบันทึกไม่ปลอดภัยต้องหยุดก่อนเขียนและแจ้งสาเหตุ ไม่กลบข้อผิดพลาด
2. **Data & Schema Validation:**
   - ตรวจสอบว่ามีการทำ Schema / Input Validation สำหรับข้อมูลขาเข้าแล้วหรือยัง (ทั้งข้อมูลจากฟอร์มผู้ใช้, ไฟล์นำเข้า CSV/JSON/XLSX, ค่าตั้งต้นใน Config และ Payload จาก Supabase/IndexedDB — โดยใช้ Validator ของระบบหรือ Schema Validator เช่น Zod หากมีในโปรเจกต์)
   - ป้องกัน XSS จากการเรนเดอร์ HTML (ต้องผ่านฟังก์ชัน Escape เสมอเมื่อนำข้อมูลผู้ใช้มาแสดงผลใน Template String)
3. **Deterministic Dependencies:**
   - ตรวจสอบให้มั่นใจว่าการเรียกใช้โมดูลหรือ Library ในโค้ดจะไม่เกิดปัญหา Version Conflict, Missing Import หรือ Circular Dependency ในอนาคต
   - ยึดหลักไม่เพิ่ม Runtime Dependency ภายนอกโดยไม่จำเป็น และใช้เวอร์ชันที่ล็อกไว้ใน `package.json` / `package-lock.json` ของโปรเจกต์เท่านั้น

### 15.2 ชุดคำสั่งทดสอบบังคับ (Automated Test & Release Gates)

### Requirement-to-Acceptance Matrix

ก่อนเริ่มแก้ไขและในผลตรวจของทุกงาน ให้สร้างและเติมตารางนี้ตาม requirement ที่ได้รับอนุมัติ ห้ามปิดงานหาก requirement ที่อยู่ใน scope ไม่มี acceptance criteria และหลักฐาน validation ที่ตรวจได้จริง

| Requirement | Source | Implementation area | Acceptance criteria | Validation |
|---|---|---|---|---|
| เปลี่ยนสี sidebar | User instruction | design tokens / styles | สีเปลี่ยนทุก operational screen ตาม token | visual check |
| เพิ่ม KPI | User instruction | dashboard selector + renderer | KPI ใช้ live scoped data เท่านั้น | selector test + UI test |
| ปรับตารางมือถือ | DESIGN.md | responsive renderer | ≤640px แสดง labeled cards ไม่มี horizontal overflow | browser/mobile test |
| คง export เดิม | AGENTS.md | export model | PDF/XLSX columns และ data semantics ไม่เปลี่ยน | export regression test |

### Visual Verification Capability Policy

ก่อนทำ visual verification ให้ตรวจความสามารถของ environment ตามลำดับ:

1. ตรวจว่ารัน package manager, development server และ Playwright Chromium ได้หรือไม่
2. หากได้ ให้รัน visual regression test ใน environment ปัจจุบัน
3. หากรัน Chromium/localhost ไม่ได้ ให้ตรวจว่ามี Docker หรือ container runtime หรือไม่
4. หาก Docker ใช้ได้ ให้รัน visual test ผ่าน Playwright container
5. หากรัน browser ไม่ได้ทั้งสองวิธี ให้รัน static checks ที่มี เช่น lint, typecheck, unit test และ build
6. หาก repository มี CI visual regression ให้ระบุว่า CI เป็น visual quality gate หลัก
7. ห้ามอ้างว่า UI ตรงกับภาพ 100% หากไม่ได้รัน screenshot comparison สำเร็จ

รูปแบบรายงานเมื่อ visual test รันไม่ได้:

```text
Visual verification:
- Status: not run
- Reason: Chromium/localhost is unavailable in the current environment
- Completed alternatives: lint/typecheck/test/build
- Required follow-up: run `npm run test:visual` locally, through Docker, or in CI
- Confidence: implementation reviewed statically only; pixel-level match is not yet confirmed
```

ต้องรันเฉพาะ command ที่มีอยู่จริงใน repository และรายงานผลจริงเท่านั้น:

**Minimum integrated gates:**
```bash
npm test
npm run qa
npm run qa:audit
npm run verify-schema
npm run build

### Operational UI surfaces
- New or edited operational dialogs, tables and frames use the shared theme tokens and surface rules in src/ui-surfaces.css. Reuse the shared icon actions and separate confirmation helper in src/master-data.js; do not introduce per-dialog palettes. Keep print/export and map/status/chart data colors independent.
