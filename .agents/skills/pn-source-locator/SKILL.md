---
name: pn-source-locator
description: Locate likely PN Weekly source files, line numbers, and focused test candidates from a view key and a literal UI label, function name, or CSS selector. Use for code navigation, not for gates, database work, or releases.
---

# Find PN Weekly source

From the repo root, after the required rule review, use the view key from [AI Entry Map](../../../docs/AI-ENTRY-MAP.md).

```sh
node .agents/skills/pn-source-locator/scripts/locate.mjs weekly 'saveAllWeeklyDrafts'
node .agents/skills/pn-source-locator/scripts/locate.mjs highways '.table-density .filter-toggle'
```

The locator prints at most six exact locations from sources mapped to that view, plus mapped test candidates. It does not establish that a test covers the requested behavior. Inspect the match in a bounded line range; if it is a caller or override, follow the handler or preceding CSS scope. If nothing matches, try a spelling, label, or selector that actually appears in the DOM/source, or inspect the mapped page entry first. Do not include generated bundles in the default search.

The locator is read-only. Use the existing [development workflow](../../../docs/DEVELOPMENT-WORKFLOW.md) for changes and verification.
