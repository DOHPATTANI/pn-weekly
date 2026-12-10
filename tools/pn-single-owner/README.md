# PN Weekly: one owner account across the existing website

This stage adds an isolated ownership check, a same-site verification panel, an exact workspace/registry mutation router and a short-lived, server-only bridge to the existing ledger intake. It does **not** install SQL, create an account, send email, change public grants, or mount the site login. Do not treat it as a completed authentication rollout.

## Existing writers to preserve

| Workflow | Existing write path |
| --- | --- |
| Contracts, core project data, assets, settings and other workspace updates | revision-checked workspace patch/snapshot and existing record-action handlers |
| Weekly entries and archived reports | entry save and report-amend RPCs, authoritative revision preserved |
| CSV, import and restore | existing reviewed diffs, writes, revision guards and conflict handling |
| Registry routes/control sections | scoped route/section save and deactivate, never replace with hard DELETE |
| Pavement and right of way | per-section reviewed plan, one-use confirmation, and the existing archive where implemented |
| Background activity | treat existing telemetry separately from operator actions |

## Staged files

- `access-v1.sql`: authorized, confirmed login and immutable owner UUID only.
- `session-client.mjs` and `owner-panel.mjs`: existing URL, no auto-registration, one session for the full app.
- `mutation-router-v1.sql` and `owner-transport.mjs`: exact original RPC signatures, fixed canonical scope, no legacy retry after denial.
- `ledger-bridge.mjs` and `ledger-lease-v1.sql`: keep review/confirmation, verify live Auth session before a short lease, never send the internal bearer to the browser.
- Isolated fixtures are runnable with `node --test tools/pn-single-owner/*.test.mjs`; the draft CI does not access a production project.

## Central module for management buttons

Bind buttons and row forms to the existing controller, then call
`owner-runtime.mjs`: use `registryRequest` for routes/sections and their
existing soft-deactivate action, `request` for the named workspace
commands, and `ledgerRequest` for the existing review/confirm workflow.
Do not add button-local login checks, a new data writer, or a direct table
fallback after denial. Import paths that mutate records have the same
requirement. New actions must map to a fixed server-side operation with
their current validation and a representative add/edit/readback/remove
test. Browser state controls presentation; Supabase independently
authorizes every write. Public reads and background jobs remain separate.

## Commissioning checklist

1. Verify owner chooses the mailbox, invite only that account, confirm it, and bind its immutable Auth UUID to the single owner record. Do not store secret keys or trust user-editable profile fields. Sign-in must not auto-register users.
2. Mount one same-URL owner session via the approved Supabase SDK. The read-only owner-status RPC is not a write grant. Route each production writer through a server-checked exact owner session, keeping existing action validation, affected-row IDs, and audit. Do not allow arbitrary RPCs, workspaces, or payload role overrides.
3. Migrate the existing write paths gradually. Prove scoped Add→Edit→readback→cancel delete→archive for each domain in isolated data; verify wrong and revoked users fail closed and public reads do not change. Check mobile and desktop, session refresh, link behavior and offline queue semantics. Keep the existing verified owner path until the replacement is proven.
4. Cut over the legacy writers only after the owner can use the exact build on the real URL. Review the legacy write exposures and revoke only superseded grants with a scoped rollback. Owner-only revocation must not become anonymous writes or an irreversible bulk delete. Document exact revisions, test results, and rollback separately.
