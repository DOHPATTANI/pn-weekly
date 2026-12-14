# Local source-only Pages release pilot

The production workflow and checked-in bundles are unchanged. This is a local proof against the current strict builder, not a deploy command. It requires the repository's locked dependencies installed and writes only to a temporary fixture.

    node tests/source-only-release-parity.mjs

The test builds the current checked-in outputs, then deletes **all** runtime bundles and the generated Tailwind CSS from its fixture before running the existing source generator and builder. Their Pages path sets and SHA-256 hashes must match. It also checks every service-worker member digest and both HTML versioned entry points. Stale output or missing required input must exit nonzero without producing a release directory. No browser, database, GitHub token, or network traffic is required.

For a future opt-in job, install dependencies with the existing lockfile and pinned Node version, then run in a fresh trusted checkout of the same tested commit:

    npm ci --prefer-offline
    node tools.mjs source
    node tools.mjs verify-source
    npm run build

Regenerate **before** suites that import app.js or serve the root assets. Preserve the existing CI data/release guards, permission checks, and build-artifact handoff. The ship input is the job's exact **dist/**, not repository-root files. Do not fetch/build untrusted fork inputs on a production job, use its artifacts for deployment, or let a later job rebuild from a drifting checkout. Keep the current production workflow unchanged until isolated Node 22 Linux/Windows runs and the mobile offline mixed-version browser checks are green.

For rollout, run the alternate build in shadow mode first. Compare against the existing builder in CI at the same commit. Keep order: verify source and offline payload, upload dist-build, run existing release guards, then send that same payload through the Pages artifact/deploy steps. Validate loaded asset hashes and a cold offline navigation; do not advertise the switch until they pass. Retain the previous known-good **dist/**. Roll back by restoring that complete artifact through the normal release controls, or by reverting and rebuilding that exact release; never combine an old index/app with new module digests or delete workers/caches from users' devices. Existing service workers can continue serving a valid old shell until the replacement becomes active.

## Mobile mixed-release rehearsal

Run from the repository with Playwright engines already installed:

    $env:PN_SOURCE_BUILD_OFFLINE_ENGINE='chromium'; node tests/source-only-release-parity.mjs
    $env:PN_SOURCE_BUILD_OFFLINE_ENGINE='webkit'; node tests/source-only-release-parity.mjs

Use one browser process at a time. The 390x844 touch simulation serves the actual conventional build A and source-generated build B from a loopback-only server. B differs only by synthetic source comments in both extracted highway modules; the build still verifies all required assets. During the first B installation the server intentionally serves A bytes for the controller, including on retry. The test requires that the incomplete cache disappears, A stays functional offline, a clean B waits behind two A tabs, B serves an unvisited highway page offline with exact cached bytes, and restoring the complete A artifact recovers the same offline behavior. All external browser requests are mocked or aborted; no real data or deployment involved. This does not certify physical devices or CDN behavior.
