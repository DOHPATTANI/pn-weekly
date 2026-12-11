# Private display profile for every signed-in PN Weekly account

Draft pending review. Do not deploy or apply the migration as part of this PR. Separate from OAuth setup, Google/LINE activation, CSV, and managed writes.

The release sidebar has one sign-in action as guest, then an editable account card plus a separate sign-out action after the existing Supabase user verification. Profile editing uses a private relational profile keyed by the same active account session. Secure RPCs pin active session identity; the expected-user argument rejects stale-account saves and never specifies the row to update. This does not update account roles, identity links, credentials, email, owner access, or legacy/operational tables. Ordinary signed-in accounts do not gain edit access to operational PN Weekly data.

The canonical confirmed email is read-only and hidden when absent. Avatar/name fallback uses the most recently signed supported linked Google/Facebook/LINE identity if available; custom display name/avatar override it. Unsuitable provider avatar URLs use initials. PNG handling is limited and local; Cancel/close does not upload, and replacement/logout revokes blob URLs. Profile RPC not installed: show the verified account and sign-out, without enabling profile edits.

Local evidence: npm build, pinned core/bridge generated bundles, owner unit suite (including disposable PGlite). Exact release browser tests use mocked users/network, including LINE without email, compact sidebar, and light/dark. Run the existing PN owner staging CI browser test before approval. No real provider login test was performed.
