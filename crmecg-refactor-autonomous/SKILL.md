---
name: crmecg-refactor-autonomous
description: 'Use when refactoring focused, small-to-medium, or isolated CRMECG modules and services (1–3 files, <500 total lines to change) where rapid execution with a single approval gate is desired. Automates pre-flight discovery, characterization testing, and audit before executing via subagents.'
---

# CRMECG Fast Semi-Autonomous Refactoring Pipeline

A streamlined refactoring pipeline designed for rapid, low-ceremony execution on bounded CRMECG modules and services (1–3 files). Automates the pre-flight phase (discovery, characterization tests, and audit scan) and gathers all findings into a **single unified approval gate** before executing continuously via subagents.

```mermaid
flowchart TD
    S1["Stage 1: Automated Pre-Flight Batch<br/>• Module map check/synthesis<br/>• Characterization tests (laravel-tdd)<br/>• Quick audit scan (crmecg-audit)"] --> S2["Stage 2: Plan Generation<br/>• Task decomposition (writing-plans)"]
    S2 --> UG{"UNIFIED GATE: Approve Pre-flight & Plan"}
    UG -- Approved --> S3["Stage 3: Continuous SDD Execution<br/>• subagent-driven-development<br/>• Rule 9 post-audit<br/>• Handoff file creation"]
    UG -- Revise --> S2
    S3 --> V["Final Summary & Verification Report"]
```

---

## When to Use

* Refactoring small-to-medium controllers or services (1–3 files, $\le 500$ total lines to modify).
* Extracting methods from large classes where boundaries and contracts are clear.
* De-duplicating logic across a limited set of sibling methods.
* Fast-track refactoring where a single pre-flight confirmation is preferred over 4 separate gates.

## When NOT to Use (→ Use `crmecg-refactor-pipeline` instead)

* Major monolithic modules (>5 files or cross-cutting subsystems like Dispatching or Portefeuille).
* High-risk signature alterations touching dozens of unknown call sites.
* Tasks requiring deep architectural discussions and section-by-section human reviews.

---

## Stage 1: Automated Pre-Flight Batch

The agent executes three automated preparation tasks without pausing:

### 1. Module Reconnaissance
* Checks `docs/modules/<module-slug>.md`. If present, loads it.
* If missing, quickly maps the entry points, routes, models, and DB connections (`mysql` vs `mysql2`).

### 2. Automated Characterization Testing (`laravel-tdd`)
* Identifies public seams for the target file(s).
* Writes baseline characterization tests on `TenantTestCase` capturing current behavior, status codes, and DB records:
  ```php
  // tests/Feature/<Module>/<Target>CharacterizationTest.php
  class TargetCharacterizationTest extends TenantTestCase
  {
      private const COURTIER_ID = 1;
      protected function setUp(): void
      {
          parent::setUp();
          (new \ReflectionProperty(TenantConnectionService::class, 'memorizedConfigs'))
              ->setValue(null, [self::COURTIER_ID => true]);
          $this->actingAs(User::query()->where('courtier_id', self::COURTIER_ID)->firstOrFail());
          Event::fake();
          Mail::fake();
          Queue::fake();
      }
      // Characterization test methods...
  }
  ```
* Runs `php artisan test --filter=<TargetTest>` to ensure 100% green status.

### 3. Rapid Audit Scan (`crmecg-audit`)
* Scans the target file(s) for Tier 1 (Security/Data), Tier 2 (Conventions/Correctness), and Tier 3 (Quality) violations.

---

## Stage 2: Plan Generation & The Unified Gate

1. Formulates the implementation plan via `writing-plans`:
   * Parameter DTOs $\rightarrow$ Service extraction $\rightarrow$ Controller thinning $\rightarrow$ Caller sync.
2. 🛑 **THE UNIFIED APPROVAL GATE:** Presents a single consolidated dashboard:

```markdown
### 🚀 Refactor Pre-Flight Summary: [ModuleName]

* **Scope:** `app/Http/Controllers/TargetController.php` (450 lines) → extracting to `app/Services/TargetService.php`.
* **Database Connections:** `mysql2` (tenant data).
* **Characterization Test:** `tests/Feature/TargetCharacterizationTest.php` (4 tests, 9 assertions — 100% GREEN).
* **Audit Findings:**
  - 🔴 Tier 1: 1 finding (`DATA-TX` missing transaction on lines 120-145).
  - 🟡 Tier 2: 2 findings (`CONV-REQ` on line 85, `CONV-TENANT` on line 110).
  - 🟢 Tier 3: `PERF-LONG` method `processData` (115 lines).

### Proposed Execution Plan:
- [ ] **Task 1:** Create DTO `App\DTO\TargetData` & extract `TargetService::execute()` with `DB::transaction()`.
- [ ] **Task 2:** Refactor `TargetController::action()` to validate request and call `TargetService`.
- [ ] **Task 3:** Update sibling callers & clean up dead private helpers.
```

**Wait for the user's single approval before executing.**

---

## Stage 3: Continuous SDD Execution & Automated Closeout

Once approved, the skill runs continuously:

1. **Subagent Execution (`subagent-driven-development`):**
   * Dispatches isolated subagents per task without pausing between tasks.
   * Enforces `crmecg-refactor` constraints:
     * Never type-hint `Request` past boundary.
     * Pass explicit `User $user` and validated parameters.
     * Multi-DB connection safety (`mysql2`).
     * Strict Babel v6 compliance for any Vue files (NO `?.` or `??`).
     * English code, French user-facing messages.
   * Automatically executes tests after each task.
2. **Automated Second-Pass Audit (`backend-conventions` Rule 9):**
   * Re-scans the resulting code to ensure no new defects were created.
3. **Automated Handoff Logging:**
   * Writes the handoff document at `handoffs/<ModuleName>/YYYY-MM-DD-refactor-<slug>.md` with before/after metrics and test commands.
4. **Final Summary:**
   * Reports test suite results, LOC delta, and links to the handoff file.

---

## ⛔ Prohibited Commands (CLAUDE.md)

* **❌ NEVER execute `git push`:** Pushing to remote branches (`git push`, `git push origin`, `git push --force`) is strictly forbidden. The agent creates local commits only; the human developer handles all remote pushes.
* **❌ Never run destructive or migration commands directly:**
  * ❌ `php artisan migrate` / `migrate:fresh` / `courtier:migrate`
  * ❌ `php artisan db:seed` / `courtier:seed`
  * ❌ `npm run dev` / `npm run watch` / `npm run prod`
  * ❌ `composer update` / `npm update`
* **✅ Test database command:** The only permitted test schema command is `php artisan tests:migrate-dbs --env=testing`.
