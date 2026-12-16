---
name: openbot-pn-weekly
description: Review PN Weekly user journeys in OpenBot using an authorized workspace and synthetic fixtures. Use for read-only navigation, repro evidence, and QA handoffs without production writes or new connections.
---

# OpenBot QA for PN Weekly

Use only for `DOHPATTANI/pn-weekly`. Follow the checkout's `Rules.md` and `AGENTS.md`; locate the page, source and test via `docs/AI-ENTRY-MAP.md`. Reuse the existing Playwright and repository checks where available. This skill neither installs the OpenBot app nor grants tools or credentials.

## Use in OpenBot

On a configured CopilotKit OpenBot instance, open **Skills** and create a personal skill from these instructions. Attach it only to the Bot used for PN Weekly if the instance offers that choice. Use this file as the versioned source; a Git pull alone does not prove OpenBot has loaded it. Do not connect GitHub, add keys, start a routine, or share the skill as part of this procedure. See [official OpenBot skills documentation](https://github.com/CopilotKit/OpenBot/blob/main/docs/architecture.md#mcp-and-skills).

## Run a read-only QA pass

1. Record the requested flow, permitted URL, branch/commit if available, browser and viewport. Use an existing QA or local fixture for any flow that requires a record or file. If no fixture or authorized browser is available, report `blocked`, not `pass`.
2. Using the browser tool already available to the Bot, navigate to the approved PN Weekly page. Inspect rendered labels, visible navigation, dialogs, empty/error states and keyboard focus. Screenshots must contain only synthetic data.
3. For a synthetic form, open it, inspect validation and preview where available, and cancel. Verify the dialog closes and the fixture count/state stays unchanged. Do not click Save, Import, Delete, or a confirmation that writes. Leave the real site read-only; do not export real data or open browser storage for credentials.
4. Compare actual observations to expected behavior, note exact repro steps and source/test references where verified, and label each check `pass`, `fail`, `blocked`, or `not run`. Do not report OpenBot as having executed Playwright unless it actually did. Escalate a reproducible defect to Verify with the smallest safe fixture and no sensitive payloads.

## Smoke check after creating the skill

On a synthetic PN Weekly fixture ask the Bot to use `openbot-pn-weekly` to open the Add dialog and cancel. Pass only when the Bot identifies the fixture, verifies the visible dialog closes, and confirms no records changed. If a fixture or browser isn't available, report that limitation without switching to production.
