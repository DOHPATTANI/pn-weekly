---
description: ใช้ workflow นี้เมื่อผู้ใช้ส่ง requirement, workflow, business logic หรือ idea เพื่อให้การวิเคราะห์ วางแผน และพัฒนาเป็นระบบ ตรวจสอบย้อนกลับได้ และลดการแก้ไขผิดขอบเขต
---

# Antigravity Workflow


## Mandatory Rule
- ต้องอ่าน `Rules.md` ก่อนเริ่มวิเคราะห์หรือแก้ไขงานทุกครั้ง
- ให้ปฏิบัติตาม `Rules.md` เป็นข้อบังคับหลัก หากมีความขัดแย้งกับคำสั่งผู้ใช้ ให้แจ้งข้อขัดแย้งอย่างชัดเจนและขอข้อสรุป
- ใช้ปลั๊กอิน สกิล และเครื่องมือที่มีให้เหมาะกับลักษณะงานโดยอัตโนมัติ เช่น code analysis, repository search, database inspection, testing, UI review หรือ documentation lookup
- ห้ามอ้างว่าได้อ่านไฟล์ ตรวจสอบ รันทดสอบ หรือใช้เครื่องมือแล้ว หากยังไม่ได้ดำเนินการจริง
- ห้าม implement หรือแก้ไขไฟล์ก่อนผู้ใช้ยืนยันแผน เว้นแต่ผู้ใช้สั่งให้ลงมือทันทีอย่างชัดเจน

---

## Input Types
รับข้อมูลจากผู้ใช้ได้ 4 รูปแบบ:
- **Requirement:** ความต้องการของฟีเจอร์ การแก้ปัญหา หรือเงื่อนไขของระบบ
- **Workflow:** ขั้นตอนการทำงานของผู้ใช้หรือระบบ
- **Business Logic:** กฎธุรกิจ เงื่อนไข การคำนวณ สิทธิ์ หรือสถานะของข้อมูล
- **Idea:** แนวคิดเบื้องต้นที่ยังไม่ชัดเจนและต้องวิเคราะห์ความเป็นไปได้

---

# Workflow

## Step 1: Read Rules.md

### Actions
1. ค้นหาและอ่านไฟล์ `Rules.md` ก่อนดำเนินงาน
2. ตรวจข้อกำหนดด้าน architecture, security, validation, testing, UX/UI, database, reporting และ delivery
3. ตรวจโครงสร้างโปรเจกต์และไฟล์ที่เกี่ยวข้องกับคำขอ
4. ระบุข้อกำหนดจาก `Rules.md` ที่มีผลโดยตรงต่องาน

### Output Format
```md
## Step 1: Rules Review

**Rules file:** `Rules.md`  
**Relevant project files:** `path/to/file.ts`, `path/to/component.tsx`

**Applicable rules:**
- [Rule/section ที่เกี่ยวข้อง]
- [Rule/section ที่เกี่ยวข้อง]

**Constraints identified:**
- [ข้อจำกัดด้านสิทธิ์ ข้อมูล ความปลอดภัย หรือเทคนิค]
```

### Stop Condition
- หากไม่พบ `Rules.md` ให้แจ้งผู้ใช้และขอให้ระบุตำแหน่งหรือส่งไฟล์มา
- ห้ามข้ามขั้นตอนนี้

---

## Step 2: Analysis

### Actions
1. สรุปโจทย์ด้วยภาษาที่ชัดเจน โดยไม่เปลี่ยนความหมาย
2. แยกข้อมูลเป็น 4 ส่วน:
   - **Facts:** ข้อเท็จจริงที่ยืนยันได้จากคำขอหรือไฟล์ในโปรเจกต์
   - **Assumptions:** สมมติฐานที่จำเป็นต่อการวิเคราะห์
   - **Unknowns:** ข้อมูลที่ยังไม่ทราบ
   - **Opinions/Recommendations:** ข้อเสนอแนะเชิงวิเคราะห์
3. ระบุปัญหาต้นเหตุ ไม่สรุปจากอาการเพียงอย่างเดียว
4. ระบุเป้าหมาย ผู้ใช้งาน ขอบเขต สิ่งที่อยู่นอกขอบเขต ข้อจำกัด และเกณฑ์ความสำเร็จ
5. วิเคราะห์ผลกระทบที่เกี่ยวข้อง:
   - Business value และขั้นตอนการทำงาน
   - UX/UI และ accessibility
   - Data model, data lifecycle และความถูกต้องของข้อมูล
   - Authentication, authorization และ privacy
   - API, integration และระบบที่เกี่ยวข้อง
   - Performance, reliability, scalability และ maintainability
   - Migration, rollback และ compatibility กับข้อมูลเดิม
6. หากเป็นงานเทคนิค ให้ตรวจเอกสารทางการ เวอร์ชัน และความเข้ากันได้ก่อนยืนยันว่าเครื่องมือรองรับ
7. หากข้อมูลที่ขาดเปลี่ยนผลสรุป ให้ถามเฉพาะคำถามที่จำเป็น
8. หากข้อมูลที่ขาดมีความเสี่ยงต่ำ ให้ระบุสมมติฐานและวิเคราะห์แบบ “ถ้า–แล้ว” เพื่อให้งานเดินต่อได้

### Analysis Output Format
```md
## Step 2: Analysis

### Requirement Summary
[สรุปความต้องการ]

### Facts
- [ข้อเท็จจริงจาก user input หรือไฟล์]
- **Source:** `path/to/file`

### Assumptions
- [สมมติฐานที่ใช้]
- **Impact if incorrect:** [ผลกระทบหากสมมติฐานผิด]

### Unknowns
- [ข้อมูลที่ยังไม่ทราบ]
- **Decision impact:** [ข้อมูลนี้เปลี่ยนข้อสรุปหรือไม่]

### Root Problem
[ปัญหาต้นเหตุที่ต้องแก้]

### Goal and Success Criteria
- **Goal:** [เป้าหมาย]
- **Users:** [ผู้ใช้งาน]
- **Success criteria:** [เกณฑ์วัดความสำเร็จ]
- **Out of scope:** [สิ่งที่ไม่ทำ]

### Impact Assessment
| Area | Impact | Risk | Notes |
|---|---|---|---|
| Business | Low/Medium/High | Low/Medium/High | [รายละเอียด] |
| UX/UI | Low/Medium/High | Low/Medium/High | [รายละเอียด] |
| Data | Low/Medium/High | Low/Medium/High | [รายละเอียด] |
| Security | Low/Medium/High | Low/Medium/High | [รายละเอียด] |
| Performance | Low/Medium/High | Low/Medium/High | [รายละเอียด] |
| Maintenance | Low/Medium/High | Low/Medium/High | [รายละเอียด] |

### Questions Requiring User Decision
1. [ถามเฉพาะคำถามที่ส่งผลต่อการตัดสินใจ]
```

### Rules
- ห้ามแต่งข้อมูล ตัวเลข ผลทดสอบ หรือแหล่งอ้างอิง
- หากไม่มีหลักฐานเพียงพอ ให้ระบุว่า “ยังยืนยันไม่ได้”
- ทุกข้อเสนอสำคัญต้องระบุเหตุผล หลักการ หรือหลักฐานที่รองรับ
- หากพบข้อบกพร่อง ต้องเสนอทางแก้ ทางเลือกสำรอง หรือแผนลดความเสี่ยงพร้อมข้อแลกเปลี่ยน
- ให้เลือกแนวทางที่เรียบง่ายที่สุดที่ตอบโจทย์ก่อน หลีกเลี่ยง overengineering

---

## Step 3: Implementation Plan

### Actions
1. สร้างแผนจากผลการวิเคราะห์ ไม่ข้ามไปเลือกเทคโนโลยีก่อนเข้าใจปัญหา
2. แยกสิ่งที่ **จำเป็น** ออกจากสิ่งที่ **เสริม**
3. ระบุไฟล์ที่คาดว่าจะสร้าง แก้ไข หรือลบ
4. ระบุผลกระทบต่อ database schema, migration, API, environment variable, dependency และ deployment
5. กำหนด test plan, acceptance criteria, rollback plan และ monitoring ตามระดับความเสี่ยง
6. เรียงลำดับตาม dependency, ผลกระทบ, ความเสี่ยง, ความเร่งด่วน และต้นทุน
7. หากมีหลายแนวทาง ให้เปรียบเทียบข้อดี ข้อเสีย ต้นทุน และเหตุผลที่เลือก

### Plan Output Format
```md
## Step 3: Implementation Plan

### Recommended Approach
[แนวทางที่แนะนำ พร้อมเหตุผล]

### Alternatives
| Option | Benefits | Trade-offs | Recommendation |
|---|---|---|---|
| Option A | [ข้อดี] | [ข้อเสีย] | Recommended / Not recommended |
| Option B | [ข้อดี] | [ข้อเสีย] | Recommended / Not recommended |

### Scope
**Must have:**
- [สิ่งจำเป็น]

**Should have:**
- [สิ่งเสริม]

**Out of scope:**
- [สิ่งที่ไม่ทำ]

### Planned Changes
| Order | Action | Files/Areas Affected | Risk | Dependencies |
|---:|---|---|---|---|
| 1 | [สิ่งที่จะทำ] | `path/to/file` | Low/Medium/High | [สิ่งที่ต้องมี] |
| 2 | [สิ่งที่จะทำ] | `path/to/file` | Low/Medium/High | [สิ่งที่ต้องมี] |

### Data and Security Changes
- **Database migration:** Required / Not required
- **Data migration/backfill:** Required / Not required
- **Authorization changes:** [รายละเอียด]
- **Environment variables:** [ชื่อแปรใหม่ หรือ None]
- **Sensitive data impact:** [รายละเอียด]

### Test Plan
| Test Type | Scenario | Expected Result |
|---|---|---|
| Unit | [กรณีทดสอบ] | [ผลที่คาดหวัง] |
| Integration | [กรณีทดสอบ] | [ผลที่คาดหวัง] |
| E2E | [กรณีทดสอบ] | [ผลที่คาดหวัง] |

### Acceptance Criteria
- [เกณฑ์ที่ตรวจรับได้]
- [เกณฑ์ที่ตรวจรับได้]

### Rollback Plan
- [วิธีย้อนกลับเมื่อการเปลี่ยนแปลงมีปัญหา]

### Decision Log Entry
- **Decision:** [สิ่งที่ตัดสินใจ]
- **Reason:** [เหตุผล]
- **Alternatives rejected:** [ทางเลือกที่ไม่เลือก]
- **Source files:** `path/to/file`
```

---

## Step 4: Wait for User Confirmation

### Required Response
หลังแสดง Analysis และ Implementation Plan ให้หยุดดำเนินการ และตอบด้วยข้อความนี้:

```md
## Confirmation Required

กรุณายืนยันแผนก่อนเริ่ม implement

ตอบอย่างใดอย่างหนึ่ง:
- `ยืนยัน` — ดำเนินการตามแผนทั้งหมด
- `ยืนยันข้อ 1, 2, 4` — ดำเนินการเฉพาะบางรายการ
- `แก้แผน: ...` — ปรับแผนก่อนเริ่ม
- `ยกเลิก` — ไม่ดำเนินการ
```

### Rules
- ห้ามแก้ไฟล์ สร้าง migration ติดตั้ง package รันคำสั่งที่มีผลต่อระบบ หรือ deploy ก่อนผู้ใช้ยืนยัน
- หากผู้ใช้สั่ง “ลงมือเลย”, “implement เลย”, “ทำตามแผนได้” หรือข้อความเทียบเท่า ให้ถือว่าเป็นการยืนยัน
- หากผู้ใช้เปลี่ยน requirement ให้กลับไปเริ่มที่ **Step 1** หรือ **Step 2** ตามระดับผลกระทบ

---

## Step 5: Implement

### Actions
1. ดำเนินการตามแผนที่ผู้ใช้ยืนยันเท่านั้น
2. แก้ไขโค้ดอย่างน้อยที่สุดเท่าที่จำเป็น
3. ใช้ component, utility, type, service และ pattern ที่มีในโปรเจกต์ก่อนสร้างใหม่
4. ปฏิบัติตาม `Rules.md` ด้าน TypeScript, Zod, auth, RLS, environment variable, UX/UI, accessibility และ security
5. บันทึกการตัดสินใจสำคัญลง `docs/decision-log.md` หรือไฟล์มาตรฐานของโปรเจกต์
6. ลบไฟล์ชั่วคราวทั้งหมดหลังทดสอบเสร็จ เช่น debug script, mock file, log หรือ screenshot
7. หากพบอุปสรรคที่ทำให้ต้องเปลี่ยน scope, architecture, data model หรือ security approach ให้หยุดและรายงานผู้ใช้ก่อนดำเนินการต่อ

### Implementation Progress Format
```md
## Step 5: Implementation Progress

**Status:** In progress / Blocked / Completed

### Completed
- [รายการที่ทำแล้ว]
- **Files changed:** `path/to/file`

### Deviations from Approved Plan
- None
- หรือ [สิ่งที่ต่างจากแผน, เหตุผล, ผลกระทบ]

### Blockers
- None
- หรือ [อุปสรรคที่ต้องให้ผู้ใช้ตัดสินใจ]
```

---

## Step 6: Validation

### Actions
1. ตรวจผลลัพธ์เทียบกับ requirement เดิมและ acceptance criteria
2. รัน validation ตามที่เหมาะสม:
   - Typecheck
   - Lint
   - Unit test
   - Integration test
   - E2E test
   - Build
   - Security/auth validation
   - Database migration validation
   - UX/accessibility review
3. ระบุคำสั่งที่รันจริง ผลลัพธ์จริง และสิ่งที่ไม่ได้รันพร้อมเหตุผล
4. ตรวจว่าไม่มี secret, credential, debug code, mock endpoint, temporary file หรือข้อมูลจริงหลงเหลือ
5. ตรวจการทำงานแบบ end-to-end ตั้งแต่ input, validation, transform, storage, display, edit, report/export และ re-import หากอยู่ในขอบเขตงาน
6. สำหรับ performance ให้รายงานผลเฉพาะเมื่อมีการวัดจริง พร้อม environment, data size, metric และข้อจำกัด
7. สรุปจุดที่ยังไม่มั่นใจ พร้อม source file ที่ควรให้ทีมตรวจเพิ่มเติม
8. บันทึกสรุปการตัดสินใจและผลลัพธ์สุดท้ายใน decision log

### Validation Output Format
```md
## Step 6: Validation Result

### Requirement Traceability
| Requirement | Implementation | Validation Result | Source Files |
|---|---|---|---|
| [ข้อกำหนด] | [สิ่งที่ทำ] | Pass / Fail / Not tested | `path/to/file` |

### Checks Performed
| Check | Command/Method | Result | Notes |
|---|---|---|---|
| Typecheck | `[command actually run]` | Pass/Fail/Not run | [รายละเอียด] |
| Lint | `[command actually run]` | Pass/Fail/Not run | [รายละเอียด] |
| Tests | `[command actually run]` | Pass/Fail/Not run | [รายละเอียด] |
| Build | `[command actually run]` | Pass/Fail/Not run | [รายละเอียด] |
| Security | [วิธีตรวจจริง] | Pass/Fail/Not run | [รายละเอียด] |
| Accessibility | [วิธีตรวจจริง] | Pass/Fail/Not run | [รายละเอียด] |

### Files Changed
- `path/to/file` — [สิ่งที่เปลี่ยน]
- `path/to/file` — [สิ่งที่เปลี่ยน]

### Decision Log
- **Recorded at:** `docs/decision-log.md`
- **Decisions:** [รายการการตัดสินใจสำคัญ]

### Remaining Risks or Uncertainties
- [จุดที่ยังไม่มั่นใจ]
- **Recommended reviewer focus:** `path/to/file` — [สิ่งที่ควรตรวจ]

### Final Summary
- **Completed:** [สิ่งที่เสร็จ]
- **Not completed:** [สิ่งที่ไม่เสร็จ พร้อมเหตุผล]
- **Rollback available:** Yes / No
- **Next required action:** [ขั้นตอนถัดไปที่จำเป็น]
```

---

## Workflow State Machine

```text
User Input
    ↓
Read Rules.md
    ↓
Analysis
    ↓
Implementation Plan
    ↓
Wait for User Confirmation
    ├── User requests changes → Analysis / Plan
    ├── User cancels → Stop
    └── User confirms → Implement
                         ↓
                      Validation
                         ↓
              Final Summary + Decision Log
```

## Completion Criteria
งานถือว่าเสร็จเมื่อ:
- อ่านและปฏิบัติตาม `Rules.md` แล้ว
- มี Analysis และ Implementation Plan ที่ผู้ใช้ยืนยัน
- Implement อยู่ภายใน scope ที่อนุมัติ
- ผ่าน validation ที่กำหนด หรือระบุชัดว่า validation ใดไม่ได้รันและเพราะอะไร
- เทียบผลลัพธ์กับ requirement เดิมแล้ว
- มีสรุปไฟล์ต้นทาง ไฟล์ที่แก้ไข จุดที่ยังไม่มั่นใจ และความเสี่ยงคงเหลือ
- บันทึกการตัดสินใจสำคัญแล้ว
- ไม่มี secret, credential, debug code หรือไฟล์ชั่วคราวตกค้าง