# Upstream and project usage

Unmodified Microsoft Playwright CLI skill and references, pinned to [v0.1.26](https://github.com/microsoft/playwright-cli/releases/tag/v0.1.26), commit [9d4d8e9a9070b2cb3438e64477b2f2674f52bce0](https://github.com/microsoft/playwright-cli/commit/9d4d8e9a9070b2cb3438e64477b2f2674f52bce0). See Apache-2.0 LICENSE. This directory includes documentation only; it does not install a CLI executable, browser, or npm dependency.

For PN Weekly, Verify may read this skill for focused browser inspection. Use a fresh disposable QA context with synthetic fixtures. Do not attach to a person's browser, export its credentials/storage, or use real write operations for tests; follow the repository AGENTS.md and tool permissions. If the optional CLI is absent, keep using the existing Playwright runner and do not install tools implicitly. Keep release checks on exact CI and published assets.
