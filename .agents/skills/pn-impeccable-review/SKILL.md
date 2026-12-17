---
name: pn-impeccable-review
description: Use PN Weekly's documented subset of Impeccable design guidance to review shared CSS surfaces, contrast, accessibility and responsive workflows without installing an engine or changing the design system.
---

# PN Impeccable Review

This is a PN Weekly review skill using selected genuine Impeccable references, not the complete upstream plugin. Read only the relevant parts of the [audit guide](reference/audit.md), [critique rubric](reference/critique-rubric.md) or [responsive adaptation guide](reference/adapt.md). The referenced optional Impeccable commands, automation agents, packages and browser helpers are not installed in this workspace; skip their setup and use the existing in-repo inspection and Playwright tooling. The source and permission boundaries in [AGENTS.md](../../../AGENTS.md) override vendor examples.

1. Locate the component and proven analogues using the existing source locator. Preserve established tokens, layout conventions, shared APIs, Thai labels and scopes.
2. Review actual browser evidence: grouping, text/control contrast, touch hit targets, overflow, keyboard/focus, loading/empty/error states and both themes where relevant. Prefer a shared fit-for-purpose fix over parallel overrides.
3. Identify exact affected files, sizes/theme/engine, before/after proof and uncovered states; never claim an upstream command or browser run that did not execute.
