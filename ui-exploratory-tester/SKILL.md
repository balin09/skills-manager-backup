---
name: ui-exploratory-tester
description: >
  Use this skill whenever the user wants agentic exploratory testing of a page or flow in their
  locally running web app — as opposed to writing scripted/deterministic tests. Triggers include:
  "test this page for bugs", "explore [page] and find issues", "check the [flow] for regressions",
  "stress test this form", "find broken things on [page]", or any request to have Claude click
  through a locally hosted interface and report problems rather than document behavior.
  Always use this skill when the user mentions a localhost URL, a custom local domain (like
  http://crmecg.test/), or a page/flow name in the context of finding bugs, regressions, or broken
  behavior — even if they don't say "skill" or "test".
  Do NOT use this for writing Pest/PHPUnit/Vitest test files (scripted, deterministic tests) —
  this skill is for live, agent-driven exploration that produces a bug report, not test code.
---

# UI Exploratory Tester Skill

Have Claude act as an exploratory QA tester: navigate a locally running page or flow, interact
with it the way a real user (including an adversarial/careless one) would, and report anything
that looks broken, inconsistent, or unexpected. Output is a **bug/regression report**, not
documentation and not a Playwright test file.

---

## Workflow

### Step 1 — Gather inputs

Ask the user for (if not already provided):
- The URL(s) or flow to explore (e.g. `http://crmecg.test/fiche-360/123`)
- The main component file(s), if known (e.g. `resources/js/pages/Fiche360.vue`) — optional but improves accuracy
- Any known "should never happen" rules worth checking (e.g. "Modifier button must be hidden for Responsable société")
- Whether this is against real data or safe test/sandbox data (see Safety, below)

If not provided and the request is ambiguous, ask a single clarifying question rather than guessing scope.

---

### Step 2 — Read source code first (context, not verification)

Same principle as `ui-documenter`: reading code before poking at the UI tells you what
**should** happen, so you can recognize when something doesn't.

```bash
cat resources/js/pages/Fiche360.vue
grep -r "import" resources/js/pages/Fiche360.vue
cat resources/js/components/QuickActions.vue
# recurse into children
```

Extract:
- Validation rules on forms (required fields, formats, min/max)
- Permission/role-gated elements
- API endpoints called and expected responses
- Business rules stated in comments or conditionals

This step can be skipped only if source isn't available — note this in the final report as
"screenshot-only exploration, no source cross-check."

---

### Step 3 — Explore systematically

Use Chrome browser tools (`claude-in-chrome` when in claude.ai, or Playwright when running via
Claude Code terminal). For each page/flow in scope:

**A. Happy path**
Walk through the primary intended use once, confirming it behaves as source/spec implies.

**B. Edge cases on every input field found**
- Empty submission on required fields
- Max-length / overly long strings
- Special characters, unicode, emoji
- Leading/trailing whitespace
- Invalid formats (bad email, negative numbers where positive expected, future dates where past expected, etc.)
- Rapid double-submit (double-click a submit button)

**C. Permission/role checks**
If roles are visible in source, and the user has access to different accounts, verify
role-gated elements actually hide/disable as expected. Otherwise, note it as unverified.

**D. Navigation & state**
- Browser back/forward after a form submit
- Refresh mid-flow (e.g. after opening a modal)
- Direct URL access to a step that should require prior steps

**E. Passive monitoring throughout**
- `read_console_messages` after every significant interaction — flag any error/warning
- `read_network_requests` — flag any 4xx/5xx response, or requests that never resolve
- Visual check — layout breaks, overlapping elements, missing images/icons

---

### Step 4 — Capture evidence only for findings

Don't screenshot everything — only capture what's needed to document a problem:
- Screenshot at the moment of failure
- The exact input that triggered it
- Console error text / network response body if relevant
- Steps to reproduce, numbered, starting from a clean state

---

### Step 5 — Classify each finding

| Severity | Meaning |
|---|---|
| Blocker | Core flow cannot be completed |
| Major | Wrong data shown/saved, or a rule from source code is violated |
| Minor | Confusing UX, inconsistent behavior, non-blocking error |
| Cosmetic | Visual glitch only, no functional impact |

---

### Step 6 — Write the report

Save as markdown (not HTML — this is an internal working doc, not an end-user deliverable).
Suggested location: alongside your other project docs, e.g. `docs/testing/reports/<page>-<date>.md`,
so it sits next to `CLAUDE.md` the way your automation-detection spec does.

Structure:
```markdown
# Exploratory Test Report — <Page/Flow name>
Date: <date>
Scope: <URL(s) tested>
Source cross-checked: yes/no

## Summary
X findings — Y blocker, Y major, Y minor, Y cosmetic

## Findings

### [Blocker] <short title>
- Steps to reproduce: 1. ... 2. ... 3. ...
- Expected: ...
- Actual: ...
- Evidence: <screenshot ref / console error / network response>

...

## Not tested / out of scope
- <anything skipped, e.g. a role you didn't have credentials for>
```

---

## Safety rules (important — do not skip)

- **Never** perform destructive actions (delete, permanently remove, send real emails/notifications)
  against what might be real production-like data unless the user explicitly confirms it's safe
  test/sandbox data.
- If a form action looks irreversible (delete client, send policy email, etc.), stop and ask
  before submitting it, even mid-exploration.
- Don't submit real payment forms or anything touching real financial/personal data.
- If unsure whether data is real, ask before Step 3.

---

## Tips & edge cases

- **Login wall**: ask the user to log in manually first, then continue
- **Async data**: wait for loading spinners to resolve before judging a page "broken"
- **False positives**: a console warning isn't automatically a bug — note it, but don't inflate severity
- **Flaky timing**: if something fails once, retry once before reporting, and note if it's intermittent
- **Scope creep**: stick to the requested page/flow; note tangential issues briefly under "Not tested" rather than chasing them

---

## Output checklist

Before presenting the report, verify:
- [ ] Source code was read (or explicitly noted as skipped)
- [ ] Happy path + edge cases + console/network were all checked
- [ ] Every finding has clear repro steps, expected vs actual, and severity
- [ ] No destructive actions were taken without explicit confirmation
- [ ] Report saved as markdown in the project's testing/docs location
