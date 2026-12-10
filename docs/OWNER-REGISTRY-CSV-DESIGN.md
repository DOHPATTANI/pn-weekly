# Owner-only highway-registry CSV review and confirm

Status: design draft. Independent of pavement/ROW, road-manager action parity, and the date UI. No new release setting or role, no database change in this draft.

## What exists now

- The generated restricted Pages build intentionally keeps the legacy registry CSV and import tab unavailable. The core owner release adapter makes existing individual registry mutations use the same verified site-owner session, not an anonymous endpoint.
- The existing registry CSV handler loops through route and control-section saves one at a time. Reusing that loop would not provide an atomic, audited review/confirm batch and can leave partial results.
- The similarly named `pn2_highway_stage_import` / `pn2_highway_commit_import` functions operate on ledger kinds `pavement_xml` and `row_csv` only. Their allowlisting in the owner writer does not authorize a registry CSV batch. Do not repurpose them or toggle the global read-only marker.

## Proposed owner contract

1. From both Registry and Catalog, open one shared action, **นำเข้า CSV ทะเบียนทางหลวง**. Under the restricted profile, only the existing verified site-owner session can submit review and confirmation. Unverified users see a concrete disabled reason and retain the same read-only view. Open the form with no upload or data write until the owner chooses a CSV and checks it.
2. Reuse the existing registry CSV parser and the reviewed-import UI pattern. The server independently validates the typed allowlisted parsed input, including file and row bounds, one registry scope, exact header/profile, ownership, integer station ranges, and contiguous vs discontinuous section keys. Do not send CSV to the ledger endpoints or add new dependencies. CSV cannot update geometry, statuses, arbitrary columns or other scopes; ZIP remains outside this feature.
3. Add exact owner actions `pn2_highway_review_registry_csv` and `pn2_highway_confirm_registry_csv` to the existing canonical request allowlist. Each backend entry verifies the current same-site owner, derives workspace and actor on the server, uses private state not exposed via direct/public tables, and never falls back to an old anonymous or browser-device writer. The owner-request normal session is sufficient; no client credentials or ceremony added.
4. Review matches a route by workspace/network owner/normalized route code, then a section by workspace/route/exact section code/start and end metres. Existing duplicate section keys are possible; ambiguous matches are errors, not first-row matches. Deduplicate exact in-file duplicates and reject conflicting duplicate keys. A differing range is not silently assigned to the nearest section. Return `new`, `changed`, `unchanged`, and invalid/ambiguous statuses plus old/new field differences. The review is bounded, owner/workspace-bound and short-lived, with a canonical digest and the touched-record before state, not browser-supplied IDs or before values. Review does not mutate registry rows.
5. Explicit Confirm submits only the review identifier/digest. In one database transaction, validate owner/expiry, serialize against the existing registry advisory lock, lock the review record, recompute target identities/before state, and fail stale reviews before writes. Then call the existing canonical `pn2_highway_upsert_route` and `pn2_highway_upsert_control_section` functions for *only* new/changed rows. Build full canonical values from existing fields plus the approved allowlisted delta because these writers update the full supported metadata. Do not send `reference_geom` for CSV, preserving previous geometry and revision. Preserve omitted values and activation; blank is not an intentional clear. Store one audit summary linked to route/section before-and-after audit and the returned counts. Confirm replay returns the same committed result without running writes or audit twice; error or cancel never reports success. On confirmed success refresh canonical registry and separately report a refresh failure without claiming data was not saved. Retry only by the same review ID, never by blindly re-uploading.
6. Cancel before Confirm closes/discards the review and changes no registry row. No production seeding, local-only success, hard deletes, activation changes, broader table privileges, or unrelated ledger behavior.

Expected UI sequence: เลือกไฟล์ → ตรวจข้อมูล → ดูรายการเดิม/ใหม่และจำนวน → ยืนยันและบันทึก (or ยกเลิก) → ตรวจผลจากทะเบียนจริง.

## Implementation gates

- Add a scoped private migration, update the generated authoritative schema, add both exact connection actions in owner transport/SQL dispatch, and keep old writer and read paths unchanged. Run database tests in disposable PGlite/Postgres with synthetic records only. Do not open UI until these are green.
- Add an isolated core-profile UI test for both Catalog and Highways entry points, device-token-free verified owner, anonymous denied, and no writes until Confirm. Add mobile Chromium and WebKit smoke for file/review/cancel and buttons.
- Merge and deployment are separate: no changes to the production database or legacy grants as part of this design.

### Regression acceptance

| Case | Expected result |
| --- | --- |
| Review only, cancel, or expiry | Existing tables/audit unchanged; confirm after expiry denied |
| Mixed new/changed/unchanged with exact repeated CSV row | Exact count; duplicate skipped; only new/changed written; readback in canonical registry |
| Conflicting repeated input or more than one existing exact-key section | Flag conflict; no guessing or partial writes |
| Near but nonmatching intervals and distinct discontinuous sections | No approximate update; preserved separate matching |
| Revoked/wrong/no owner, cross-workspace input, malformed body | Denied; owner-only RPC and private review state fail closed |
| Concurrent manual edit after review, or route collision | Review stale; no changed target overwritten |
| Forced later row failure and concurrent same-batch confirmation | Whole batch rolls back; duplicate confirmation writes/audits once |
| Existing geometry, names/area not represented in CSV, inactive row | Unchanged on CSV update; no scope/geometry/activation override |
| Retried confirm after response loss | Same canonical summary, no duplicate records or audit |
| Ledger stage/commit, report/source, public and restricted read | Existing contracts unchanged |
