---
name: pn-swarm-coordination
description: Assign, coordinate and verify PN Weekly Swarm roles for repository planning, CSS, page, data-contract, verification and CI work. Use when starting, delegating, handing off, reviewing or releasing work in DOHPATTANI/pn-weekly.
---

# PN Weekly Swarm

1. Dot opens [AGENTS.md](../../../AGENTS.md), the applicable rules and this guide before assigning a role. Identify the user goal, exact base and approval scope, mode, files, acceptance criteria and no-write/cleanup restrictions. Use the smallest set of roles; record skipped roles rather than delegating for its own sake.
2. Each assigned role opens the local skill or official reference in its row before acting. When a skill is not exposed as an invocation but its workspace file exists, read the entry directly and report that distinction. Keep layout, tokens, page behavior and attached data contracts separate. The same agent may cover more than one role if useful; report exactly which roles and tools were used.
3. Dot combines non-overlapping results; serialize overlapping files, shared bundles, DB changes and actual releases. Verify the exact combined tree, not just each role's independent result. The role guide is not authorization to create background agents, change production, install dependencies, contact anyone or access another computer.

## Skill resolution by execution environment

- On the authorized Noona worktree, open a matching Noona-installed skill first when it is discoverable, then apply the repository rules and role boundaries below. On cloud work, when Noona is unavailable, or when the machine copy is missing, use the checked-in Workspace skill and pinned project references. Do not read or depend on a sleeping or offline machine.
- Keep one scope and acceptance contract across environments. Verify the selected checkout and installed skill before acting; report which environment, skill and edition were actually used. Do not replace a missing skill with an unreviewed global install. The full Impeccable installation is optional; the checked-in PN Impeccable review edition is the dependency-free Workspace fallback for visual critique. No optional engines or browser bridges are enabled automatically.

| Role | Open before acting | Owns |
| --- | --- | --- |
| Dot | This guide, [Ponytail](https://github.com/DietrichGebert/ponytail/blob/main/AGENTS.md). Use [ADK Agent Builder](../adk-agent-builder/SKILL.md) reference guidance for requested agent architecture specifically. | Scope, exact base, dependency order, evidence and handoff. PN Weekly itself remains Vanilla JS, not an ADK application. |
| Scout | [pn-source-locator](../pn-source-locator/SKILL.md), [AI Entry Map](../../../docs/AI-ENTRY-MAP.md) | Reproduce and locate sources and all equivalent call sites. Report exact paths/lines/selectors, evidence and unknowns before edits. |
| CSS-Token | [Primer Primitives guidance](https://primer.style/product/primitives/) and the existing PN Weekly token files | Existing semantic tokens and contrast across themes; Primer is design guidance, not a CSS or npm dependency. |
| CSS-Surface | [PN Impeccable Review](../pn-impeccable-review/SKILL.md) | Review and correct responsive layout, density, visual hierarchy, contrast and target size using existing APIs and styles. |
| Page-Shell | [WAI-ARIA Authoring Practices patterns](https://www.w3.org/WAI/ARIA/apg/patterns/) | Navigation, drawers, focus, keyboard behavior and dialog boundaries. Prefer native HTML where it provides the behavior. |
| Page-Feature | [GOV.UK Design System form structure](https://design-system.service.gov.uk/patterns/structuring-forms/) | Workflows, grouping, labels, errors, empty states and confirmation. Adapt to existing Thai PN Weekly UI; don't import GOV.UK styling. |
| Data-Contract | [Supabase](../supabase/SKILL.md), [Postgres best practices](../supabase-postgres-best-practices/SKILL.md) | Existing data/RPC contracts and validation, with fixtures and isolated DB tests where needed. Preserve Profile C and current access rules. |
| Verify | [Playwright CLI](../playwright-cli/SKILL.md), [project usage limits](../playwright-cli/UPSTREAM.md) | Behavioral regression with synthetic fixtures, Chromium/WebKit, actual viewport, exact build/Pages evidence where authorized. Use repository Playwright runner if optional CLI is unavailable. |
| Monitor | [gh-fix-ci](../gh-fix-ci/SKILL.md), [project usage limits](../gh-fix-ci/UPSTREAM.md) | Read exact SHA checks, first relevant error, review/deploy evidence and blockers. Do not rerun, edit, merge or deploy on Monitor role alone. |

Handoff: exact SHA/tree and role + skill actually opened; source files; reproduction and tests proved; remaining unknowns and risks; branches/release/deployment/production evidence reported separately. Keep production writes, real data, secrets, authenticated user sessions, cache changes, browser installs and tool approvals out of tests unless explicitly authorized under repository and platform rules.
