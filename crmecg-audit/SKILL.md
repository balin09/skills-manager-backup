---
name: crmecg-audit
description: 'Concise audit skill for CRMECG backend and frontend files. Produces a categorized summary report (3 tiers: Security & Data, Convention & Correctness, Quality & Performance) with issue-to-fix links. Lightweight front-end to the backend-conventions principal skill — scans fast, reports concisely, links to the full rule for each finding. Use when auditing a file or module before a PR, after a refactor, or to get a quick overview before a deeper audit.'
---

# CRMECG Concise Audit

Quick, categorized audit of a file or module. Produces a **scannable summary report** that links
each finding to the corresponding rule in the principal skill and suggests a fix.

> **Principal skill:** [`backend-conventions`](../backend-conventions/SKILL.md) — all rules,
> checklists, false-positive workflows, and suppression handling live there. This skill is a
> **lightweight front-end** that scans fast and reports concisely. When a finding needs deeper
> analysis (caller-count sequencing, signature change risk, suppression tracking), escalate to
> `backend-conventions` — do not try to replicate that logic here.

## When to Use

- Quick security/correctness review before a PR
- Post-refactor spot-check on changed files
- Auditing a small-to-medium module (1-5 files)
- Getting a fast overview before deciding if a deeper `backend-conventions` audit is needed

## When NOT to Use (→ use `backend-conventions` instead)

- Deep audit of a large module
- Audit requiring suppression tracking (`audit/pipeline/suppressions.json`)
- Audit requiring caller-count analysis before signature changes
- Finding is ambiguous and needs the full confirmation/suppression workflow (rule 8-9)

## Process

### 1. Read the target file(s) in full

Do not audit from snippets. Read the full file to understand context, callers, and patterns.

### 2. Scan against the checklist

Work through each code in the 3-tier checklist below. For each one, ask:
"Does this pattern exist in the file?"

### 3. For each finding, note the fix

Every finding must include a **one-line fix suggestion** — what to change and how. This is what
links the report to action. The fix should reference the backend-conventions rule that defines
the correct behavior.

### 4. Output the categorized report

Use the output format below. Three tiers, ordered by severity. Each finding links to a fix.

### 5. Present for confirmation

Per `backend-conventions` rule 8: present each finding to the developer and wait for confirmation
before treating it as confirmed. If false positive, add an explanatory comment in code.

## 3-Tier Checklist

### Tier 1 — Security & Data Integrity (must fix before merge)

These findings represent vulnerabilities, data loss risks, or production-breaking bugs.

| Code | What to look for | Fix reference |
|------|-----------------|---------------|
| SEC-AUTHZ | Action reachable with no permission or ownership check | Add route middleware `permissions:slug` + Policy check |
| SEC-IDOR | Request-supplied ID used without scope tying it to the caller | Load model via server-side auth, not `$request->id` |
| SEC-SQLI | `DB::raw` / `whereRaw` with request-derived value interpolated | Use parameterized queries or whitelist input |
| SEC-XSS | `v-html`, `innerHTML`, `dangerouslySetInnerHTML` with user content | Sanitize with DOMPurify or use text interpolation |
| SEC-UPLOAD | File saved without mime/size/extension validation | Add `mimes`, `max`, `file` rules in FormRequest |
| SEC-SECRETS | Hardcoded API keys or secrets exposed to client | Move to `.env`, never `NEXT_PUBLIC_*SECRET*` |
| DATA-MASSASSIGN | `fillable`/`guarded` gap allowing unintended mass assignment | Explicitly define `$fillable` or `$guarded` |
| DATA-TX | Multiple related writes not in `DB::transaction()` | Wrap in `DB::transaction(function () { ... })` |
| DATA-N1 | DB call inside a `foreach` — should be batched | Use `whereIn()` or eager-load with `with()` |

### Tier 2 — Convention & Correctness (fix in same sprint)

CRMECG-specific convention violations and correctness bugs that won't exploit but will break
or create maintenance debt.

| Code | What to look for | Fix reference |
|------|-----------------|---------------|
| CONV-REQ | `Request` fabricated (`new Request(...)`) past entry boundary | Pass explicit scalar args or DTO (backend-conventions rule 1, 4) |
| CONV-TENANT | `Auth::user()` called below boundary for business logic | Take `User $user` as explicit parameter (rule 3) |
| CONV-HARDTENANT | Tenant resolved by guessing (`Courtier::where('active',1)->first()`) | Use explicit `$courtierId` from caller (CLAUDE.md Database) |
| CONV-RAW | `DB::raw` / `whereRaw` with request input (convention + security) | Whitelist allowed values, use bindings |
| QUAL-NULLDEREF | `->prop` or `->method()` on potentially null value | Add null guard or use `findOrFail()` |
| QUAL-SWALLOW | `catch` block silently discards the exception | Log error + return proper error response |

### Tier 3 — Quality & Performance (plan for later)

Readability, dead code, performance improvements. Not blocking.

| Code | What to look for | Fix reference |
|------|-----------------|---------------|
| PERF-UNBOUND | Query on large table without `limit()` or pagination | Add `->limit()` or paginate |
| PERF-LONG | Method too long to review (~50+ lines of logic) | Extract into smaller methods |
| QUAL-NEST | Deep `if`/`foreach` nesting (3+ levels) | Extract guard clauses, flatten |
| QUAL-GOD | Class doing too many unrelated things | Split responsibilities |
| QUAL-DEAD | Dead or unreachable code | Remove |
| QUAL-DEBUG | `dd()`, `dump()`, `var_dump()` left in code | Remove |

## Output Format

```markdown
# Audit: {Module/File} — {date}
**Scope**: {N files, ~N lines}
**Principal skill**: backend-conventions

## 🔴 Tier 1 — Security & Data Integrity ({count})

| # | Code | File:Line | Finding | Fix |
|---|------|-----------|---------|-----|
| 1 | SEC-IDOR | UserController:412 | `$request->user['id']` used without ownership check | Change to `$user->id` after auth load (rule: SEC-IDOR) |
| 2 | DATA-TX | UserService:150 | `save()` x3 without transaction | Wrap in `DB::transaction()` (rule: DATA-TX) |

## 🟡 Tier 2 — Convention & Correctness ({count})

| # | Code | File:Line | Finding | Fix |
|---|------|-----------|---------|-----|
| 1 | CONV-REQ | TicketService:89 | `new Request($data)` fabricated to call service | Pass named args instead (backend-conventions rule 1) |
| 2 | QUAL-SWALLOW | UserService:200 | Empty catch block | `Log::error($e)` + return 500 response |

## 🟢 Tier 3 — Quality & Performance ({count})

| # | Code | File:Line | Finding | Fix |
|---|------|-----------|---------|-----|
| 1 | QUAL-DEAD | UserController:556 | Unreachable method after route removal | Delete method |
| 2 | PERF-LONG | UserService:120 | 180-line method | Extract helpers |

## Convention Gaps (systemic — same pattern at multiple sites)
- CONV-REQ: 8 sites fabricate `new Request()` past boundary → see backend-conventions rule 1
- CONV-TENANT: 4 sites re-derive tenant from `Auth::user()` inside transactions → see rule 3
```

### Rules for the output

- **3 tiers only** — no flat bullet lists for suggestions. Everything goes in a table with a Fix column.
- **Fix column is mandatory** — every finding must link to a concrete action and the corresponding rule.
- **"Convention Gaps"** lists systemic issues with a count, not per-site. One line per pattern.
- **Max 1 line per finding** in the table. The Fix column is the fix, not an essay.
- **File:Line** is mandatory for all tiers.

## After the Report

1. Present the report to the developer.
2. For each Tier 1/Tier 2 finding, wait for confirmation before treating it as confirmed.
3. If confirmed false positive: add an explanatory comment in code (per `backend-conventions` rule 8).
4. If the issue is systemic: add to "Convention Gaps" with a count.
5. If a finding needs deeper analysis (caller-count, signature risk): escalate to `backend-conventions` skill.
