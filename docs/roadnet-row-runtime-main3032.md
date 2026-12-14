# ROW-only lazy-loading candidate on released main

This branch ports only the actual controller/page and synthetic integration tests from the old #253 stack to 3032eec. It does not change the released combined ROW transfer menu or hosted workflows, schema, access model, or bundle. The ordinary shell does not set the controller's fixture option: production pavement and ROW behavior therefore still remains eager.

Under synthetic opt-in:
- Pavement always loads alongside the registry; ROW is skipped on cold load and cold forced refresh until the ROW tab or an explicit ROW form/preview requests it. A previously requested ROW scope or open ROW tab refreshes with the same connection.
- The opaque, observed cloud configuration epoch and accepted registry token/sample exclusion scope guard against stale or cross-connection responses. Malformed envelopes never publish a current count. A same-scope verified cache can remain read-only offline, even after a failed offline refresh, with the badge unknown.
- CSV preview fetches fresh ROW evidence through the existing review flow and refuses to show a confirmation-ready preview when the scope/evidence is unverified.

Focused Node coverage exercises the actual controller. The isolated Playwright browser smoke uses the controller and real manual/CSV preview flows with mock registry/ledger responses and fails when any write function is called. It does not exercise the production shell or persist data.

Before enabling: verify actual cloud-client scope and revision transitions through the main shell, first tab/re-entry/deep-link, active/warm save/import refresh, and exact #271 matching behavior in disposable fixtures. Confirm current badge/empty state and offline cache with Chromium and WebKit on the full hosted-equivalent bundle. Keep the gate off if the existing ROW RPC does not provide a complete, validated matching envelope. Do not add a database endpoint or infer zero to work around incomplete evidence.
